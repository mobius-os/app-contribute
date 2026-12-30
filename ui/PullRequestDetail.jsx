import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { conversationReads, loadPullChecks, loadPullCommitFiles, loadPullCommits, loadPullDescription, loadPullFiles, loadPullReviewers, safeDetailLink } from '../pull-details.js'
import { createPullPage, versionKey } from '../pull-parts.js'
import { fetchRepoFile } from '../api.js'
import { createImageReader } from '../image-source.js'
import { MarkdownView } from './MarkdownView.jsx'
import { RepoImageContext } from './MarkdownPictures.jsx'
import { ClampedMarkdown } from './ClampedMarkdown.jsx'
import { CopyId, commentReference } from './CopyId.jsx'
import { Icon } from './Icons.jsx'
import { PullHead, PullVerdict, TabIcon, commitWords } from './PullHead.jsx'
import { ActionsMenu } from './ActionsMenu.jsx'
import { requestReviewButton, reviewRequested } from '../actions-menu.js'
import { useTipDismiss } from './useTipDismiss.js'
import { useKeepOnScreen } from './useKeepOnScreen.js'
import { useDismissableMenu } from './useDismissableMenu.js'
import { useFailingCheckSearch } from './useFailingCheckSearch.js'
import { Avatar, ChangeTotal, STATE_ICON, STATE_TEXT, TimeAgo, labelsOf, pullState } from './GithubParts.jsx'
import { checkSummary, conversationCount, prKey } from '../collaboration.js'
import { openAgentConversation } from './BatchAction.jsx'
import { ReviewTab, reviewContent } from './ReviewTab.jsx'
import { frameOf } from '../pr-standing.js'
import { ROLE_TITLES, jobChatId, workingChatId } from '../provenance.js'
import { NAMES } from '../names.js'
import { showOpenTab } from './stripScroll.js'
import { NextStep } from './NextStep.jsx'
import { nextStepModel, readTarget, stageWord } from '../next-step.js'
import { CommitChangesHead, PullCommits } from './PullCommits.jsx'
import { PullFiles, useFilesLooks } from './PullFiles.jsx'
import { PullChecks } from './PullChecks.jsx'
import { PullEscalation } from './PullEscalation.jsx'
import { feedbackFlagOf } from '../feedback-flag.js'
import { useReadFeedback } from './useReadFeedback.js'
import { FollowLine } from './FollowLine.jsx'
import { Shine } from './Shine.jsx'
import { Skeleton } from './Skeleton.jsx'
export { PullFiles }

// Each comment box carries its review verdict on its border: red for a
// requested change, green for an approval, the accent for a plain review
// note, grey for a dismissed verdict. Ordinary comments keep the quiet border.
const REVIEW_TONES = { APPROVED: ' is-approved', CHANGES_REQUESTED: ' is-changes', DISMISSED: ' is-dismissed' }
function reviewTone(item) {
  if (item?.kind !== 'review') return ''
  return REVIEW_TONES[item.state] ?? ' is-reviewed'
}

// What a comment's author did. A verdict is a filled word with its mark, so an approval is found while scrolling past.
const SAID = { APPROVED: ['is-approved', 'check', 'approved'], CHANGES_REQUESTED: ['is-changes', 'x', 'asked for changes'] }
function Said({ item }) {
  const [tone, icon, words] = (item.kind === 'review' && SAID[item.state]) || []
  if (tone) return <span className={'co-pr-verdict ' + tone}><Icon name={icon} size={12} />{words}</span>
  return item.kind === 'review' ? (item.state === 'DISMISSED' ? 'reviewed, since dismissed' : 'reviewed') : 'commented'
}

function threadLocation(thread) {
  const side = thread.diffSide === 'LEFT' ? 'old' : thread.diffSide === 'RIGHT' ? 'new' : 'unknown-side'
  if (thread.subjectType === 'FILE') return 'file discussion'
  if (Number.isInteger(thread.line)) {
    const range = Number.isInteger(thread.startLine) && thread.startLine !== thread.line
    if (range && thread.startDiffSide && thread.startDiffSide !== thread.diffSide) return `${thread.startDiffSide === 'LEFT' ? 'old' : 'new'} line ${thread.startLine} → ${side} line ${thread.line}`
    return `${side} line ${range ? `${thread.startLine}–` : ''}${thread.line}`
  }
  if (Number.isInteger(thread.originalLine)) return `original line ${thread.originalStartLine && thread.originalStartLine !== thread.originalLine ? `${thread.originalStartLine}–` : ''}${thread.originalLine}`
  return 'line unavailable'
}
// Whether the newest feedback is an approving review, or the all-clear review an agent run posted: good news, not a task. A run's all-clear speaks only for the review it posted: any other event
// (a later comment reporting a problem) keeps its New feedback warning.
function approvingFeedback(attention, status, activity) {
  const reference = commentReference(attention?.url)
  const flagged = reference ? (activity?.items || []).find(item => String(item.id) === reference) : null
  const anchor = url => String(url || '').split('#')[1] || ''
  const posted = status?.item?.public_review
  const runPostedIt = status?.item?.state === 'all_clear' && posted?.state === 'posted'
    && !!anchor(attention?.url) && anchor(attention.url) === anchor(posted.url)
  return flagged?.state === 'APPROVED' || runPostedIt
}

// Whether the comments read so far (their first page) are enough to say what the newest feedback is: it is among them, or they are all there are.
function knowsFeedback(attention, activity) {
  const reference = commentReference(attention?.url)
  return !!activity && (activity.items.some(item => String(item.id) === reference) || (!activity.hasMore && !activity.errors?.length))
}

// Where this PR came from, as buttons beside Agent, Assign and Open: the saved
// contribution behind it and the chats that wrote, reviewed or fixed it. Short
// role labels keep the row tidy; the chat's own title is the tooltip.
// The Review tab's label: a spinner while an agent works, then a dot for what
// the review needs from you or found.
// The Review tab's mark: an arc while an agent works and an amber dot while it waits on
// you (the PR machine's decision); otherwise what the saved review itself ended in.
const CONTENT_MARK = { clear: 'success', changes: 'failure', halted: 'failure' }
function ReviewMark({ standing, status, ctx }) {
  const frame = standing ? frameOf(standing) : 'idle'
  if (frame === 'reviewing') return <span className="co-arc" role="status" aria-label="Review running" />
  if (frame === 'verdict') return <span className="co-tab-dot is-waiting" title={standing.headline} aria-label={standing.headline} />
  const content = reviewContent(status, ctx)
  return CONTENT_MARK[content.key] ? <span className={'co-tab-dot is-' + CONTENT_MARK[content.key]} title={content.title} aria-label={content.title} /> : null
}

// Phone only (the bar is hidden above 680px): once the full title has
// scrolled off, a one-line bar keeps the number, the state colour and the start
// of the title in view, and a tap brings the whole title back.
function PullStickyTitle({ pr, targetRef, tone }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const target = targetRef.current
    if (!target || typeof IntersectionObserver !== 'function') return undefined
    const watch = new IntersectionObserver(([entry]) => setShown(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    watch.observe(target)
    return () => watch.disconnect()
  }, [targetRef, pr.number])
  const back = () => targetRef.current?.closest('.co-pr-detail')?.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  return <div className="co-pr-sticky" data-shown={shown ? 'true' : 'false'}>
    <button type="button" tabIndex={shown ? 0 : -1} aria-hidden={shown ? undefined : 'true'} onClick={back} aria-label={`Show the full title of PR ${pr.number}`}>
      <Icon name="feedback" size={16} className={'co-icon co-sticky-mark' + (tone ? ' is-' + tone : '')} />
      <span className="co-sticky-text"><i>#{pr.number}</i>{pr.title}</span>
      <Icon name="chevron" size={16} />
    </button>
  </div>
}

const COMMENT_PREVIEW = 4
// A commit with this many files or fewer opens its diffs already unfolded.
const COMMIT_OPEN_FILES = 5

// Which job a chat belongs to: the Chats list is grouped under these names.
const PROVENANCE_KINDS = { source: 'Where it started', review: 'Review', fix: 'Fix', respond: 'Feedback' }

// An icon-only button says its word beside the icon on a touch screen, where no hover shows its tooltip (workspace-theme.js, @media (hover:none));
// with a mouse it stays an icon with its tooltip. The button's own accessible name is unchanged.
const ButtonWord = ({ children }) => <span className="co-btn-word">{children}</span>

// One row of the Chats list: the chat's own title (a role's stand-in title would only repeat the group's name), and the
// arc on the one an agent is working in.
function ChatRow({ link, index, working, onPick }) {
  const title = link.title === ROLE_TITLES[link.role] ? `Chat ${index + 1}` : link.title
  return <button type="button" role="menuitem" onClick={() => onPick(link.chat_id)}>
    <span className="co-agent-menu-tile"><Icon name="feedback" size={17} /></span>
    <span className="co-chat-row-text"><strong>{title}</strong>{working ? <small>An agent is working here</small> : null}</span>
    {working ? <span className="co-arc" aria-hidden="true" /> : null}
  </button>
}

// Every chat of a PR behind one button, whatever their number: a list grouped by kind (where it started, review, fix,
// feedback). It is the Actions menu's own popup, so on a phone it is the same sheet from the bottom edge with Cancel.
function ChatsMenu({ conversations, workingChat }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const list = useRef(null)
  useDismissableMenu(root, open, setOpen)
  useKeepOnScreen(list, open)
  function close() {
    setOpen(false)
    root.current?.querySelector('button')?.focus({ preventScroll: true })
  }
  function pick(chatId) {
    close()
    openAgentConversation(chatId)
  }
  const name = `${NAMES.chats} ${conversations.length}`
  const roles = [...new Set(conversations.map(link => link.role))]
  return <div className="co-agent-menu is-align-start" ref={root}>
    <button type="button" className="co-btn co-gh-chat-link co-chats-button" aria-haspopup="menu" aria-expanded={open} aria-label={name} onClick={() => setOpen(value => !value)}>
      <Icon name="feedback" size={15} /><span>{name}</span><Icon name="chevron" size={14} />
    </button>
    {open ? <>
      <div className="co-agent-menu-scrim" aria-hidden="true" onClick={close} />
      <div className="co-agent-menu-list" ref={list} role="menu" aria-label={name} tabIndex={-1}>
        <div className="co-agent-menu-rows">
          {roles.map(role => <div key={role} role="group" aria-label={PROVENANCE_KINDS[role]}>
            <p className="co-agent-menu-group">{PROVENANCE_KINDS[role]}</p>
            {conversations.filter(link => link.role === role).map((link, index) => <ChatRow key={link.chat_id} link={link} index={index} working={link.chat_id === workingChat} onPick={pick} />)}
          </div>)}
        </div>
        <button type="button" className="co-btn co-agent-menu-cancel" onClick={close}>{NAMES.cancel}</button>
      </div>
    </> : null}
  </div>
}

// A PR with one chat opens it straight from an icon button, that chat's own title in the tooltip.
function OneChat({ link }) {
  const title = link.title === ROLE_TITLES[link.role] ? '' : link.title
  return <button type="button" className="co-btn co-tip co-gh-chat-link" onClick={() => openAgentConversation(link.chat_id)} aria-label={NAMES.openChat} data-tip={title ? `${NAMES.openChat} · ${title}` : NAMES.openChat}><Icon name="feedback" size={15} /><ButtonWord>{NAMES.chat}</ButtonWord></button>
}

function PullProvenance({ record, onRecord, conversations, workingChat }) {
  const local = record && onRecord
  if (!local && !conversations.length) return null
  return <span className="co-gh-provenance" role="group" aria-label="Where this PR came from">
    {local ? <button type="button" className="co-btn co-tip co-gh-chat-link" onClick={() => onRecord(record)} aria-label="Open prepared PR" data-tip="Open prepared PR"><Icon name="draft" size={15} /><ButtonWord>{NAMES.preparedPr}</ButtonWord></button> : null}
    {conversations.length === 1 ? <OneChat link={conversations[0]} /> : null}
    {conversations.length > 1 ? <ChatsMenu conversations={conversations} workingChat={workingChat} /> : null}
  </span>
}

function ReadErrors({ errors, onRetry }) {
  return errors?.map(message => <p key={message} role="alert">{message} <button className="co-btn" onClick={onRetry}>Retry</button></p>)
}
// One boxed row per related item, a pull-request or issue icon telling them
// apart at a glance; the whole box opens the item on GitHub.
function RelatedRow({ item }) {
  const pull = item.__typename === 'PullRequest'
  const safe = safeDetailLink(item.url)
  const body = <>
    <Icon name={pull ? 'pull' : 'issue'} size={16} className={'co-related-icon ' + (pull ? 'is-pull' : 'is-issue')} />
    <span className="co-related-main">
      <strong>{item.title}</strong>
      <small>{pull ? 'PR' : 'Issue'} {item.repository?.nameWithOwner}#{item.number}{item.relationships?.length ? ` · ${item.relationships.join(' · ')}` : ''}</small>
    </span>
  </>
  if (!safe) return <span className="co-related-row">{body}</span>
  return <a className="co-related-row" href={safe} target="_blank" rel="noopener noreferrer">{body}</a>
}

export function PullRelated({ data }) {
  if (!data?.items?.length) return null
  return <section className="co-related-section" aria-label="Related issues and pull requests"><h4>Related issues & PRs</h4>
    <div className="co-related-list">{data.items.map(item => <RelatedRow key={item.url} item={item} />)}</div>
    {data?.truncated ? <p>Showing the first 50 closing issues and first 50 cross-reference events. More references remain on GitHub.</p> : null}
  </section>
}
export function PullThreads({ data }) {
  if (!data?.threads?.length) return null
  return <section className="co-related-section" aria-label="Inline review discussions"><h4>Inline discussions</h4>
    {data?.threads?.map(thread => <article className="co-activity-item" key={thread.id}>
      <header style={{ overflowWrap: 'anywhere' }}><strong>{thread.path || 'File not provided'}</strong> · {threadLocation(thread)} · {thread.isResolved === true ? 'Resolved' : thread.isResolved === false ? 'Unresolved' : 'Resolution unknown'}{thread.isOutdated ? ' · Outdated location' : ''}</header>
      {thread.comments?.nodes?.filter(Boolean).map(comment => <div key={comment.id} style={{ padding: '12px 0' }}><div className="co-detail-stats"><span className="co-who"><Avatar login={comment.author?.login} />{comment.author?.login || 'Contributor'}</span><TimeAgo value={comment.createdAt} /></div><MarkdownView markdown={comment.body || 'No written comment.'} /></div>)}
      {thread.comments?.pageInfo?.hasNextPage ? <p className="co-pr-note">First 50 of {thread.comments.totalCount} comments shown in this thread. More replies remain on GitHub.</p> : null}
      {!thread.comments ? <p role="alert">Thread comments are unavailable.</p> : null}
    </article>)}
  </section>
}
// What the open tab shows is out of date and its new answer is on the way. The words float over the top of the tab, in sight while the
// reader scrolls, so nothing moves when they come and go. Another version of the code, a read the reader asked for and a tab that was out
// of date when they came to it say so at once; what moves while they read, only when its answer takes more than a moment
// (workspace-theme.js), so a busy PR does not blink at every comment.
function PartUpdating({ age }) {
  const cameTo = useRef(!!age)
  if (!age) cameTo.current = false
  if (!age) return null
  const now = age !== 'moved' || cameTo.current
  return <p className={'co-part-updating' + (now ? ' is-now' : '')} role={now ? 'status' : undefined}><span><Shine>{age === 'other' ? 'New version. Updating…' : 'Updating…'}</Shine></span></p>
}
// Which of the parts on the screen is furthest from the PR's own version (pull-parts.js age).
const oldest = ages => ['other', 'asked', 'moved'].find(age => ages.includes(age)) || ''

// One page per PR, whatever version it comes to: a push that brings a new version leaves the reader's tab, place and open parts as they
// are. Another PR is another page, though both may have the same commits.
export function PullRequestDetail(props) {
  const pr = props.pr
  const identity = `${pr.repository?.nameWithOwner}#${pr.number}:${pr.headRefOid}:${pr.baseRefOid}:${pr.baseRefName}`
  // The description, comments and discussions share one picture reader, so one page version has one picture budget.
  const readPicture = useMemo(() => createImageReader(source => fetchRepoFile(props.token, source)), [identity, props.token])
  return <RepoImageContext.Provider value={readPicture}><PullRequestDetailView key={prKey(pr)} {...props} /></RepoImageContext.Provider>
}
// `review` carries what the Review tab needs from the run list: whether the
// viewer wrote the PR, busy and error state, the run actions, and the loaded PRs.
function PullRequestDetailView({ cacheStore, pr, token, appId, onReview, assignMenu, onRefresh, canAssign, status, onProgress, onRecord, record, capabilities = null, onSetAutopilot = null, readOnly = false, provenance = [], initialTab, review = {} }) {
  const tips = useTipDismiss()
  const [tab, setTab] = useState(initialTab || 'conversation')
  // A very narrow screen can still overflow; the open tab is always brought into view.
  const tabStrip = useRef(null)
  const checksTab = useRef(null)
  const titleRef = useRef(null)
  useEffect(() => { showOpenTab(tabStrip.current, tabStrip.current?.querySelector('[aria-pressed="true"]')) }, [tab])
  // A review that starts while this page is open takes you to its tab; one that a new version of the PR came with does not.
  const code = versionKey(pr, ['code'])
  const before = useRef({ code, status })
  useEffect(() => {
    if (status && !before.current.status && before.current.code === code) setTab('review')
    before.current = { code, status }
  }, [status, code])
  // The parts of this page, kept for the PR while the app is open (pull-parts.js). A page shown on its own keeps its own.
  const [ownParts] = useState(createPullPage)
  const parts = cacheStore || ownParts
  const cache = useSyncExternalStore(parts.subscribe, parts.entries, parts.entries)
  const [page, setPage] = useState({ files: 1, checks: 1, conversation: 1 })
  // The conversation reads top-down: the first four comments show, and Show
  // all reveals the rest in the same chronological order. The page pager joins
  // the full list, so a folded view never mixes "all" with "page 2".
  const [allComments, setAllComments] = useState(false)
  const commentsOpen = items => allComments || (items?.length || 0) <= COMMENT_PREVIEW
  const shownComments = items => commentsOpen(items) ? (items || []) : items.slice(0, COMMENT_PREVIEW)
  const [threadCursors, setThreadCursors] = useState([null])
  const [commitCursors, setCommitCursors] = useState([null])
  // The commit whose own diff is open in the Commits tab; Back hands focus to that commit's row.
  const [openCommit, setOpenCommit] = useState(null)
  const returnFocus = useRef('')
  const filesLook = useFilesLooks()
  const threadCursor = threadCursors[threadCursors.length - 1]
  const commitCursor = commitCursors[commitCursors.length - 1]
  const number = page[tab] || 1
  // Conversation is GitHub's first tab: the description plus its comments,
  // reviews, inline discussions and links. Each is an independent read so one
  // failure never blanks the others.
  const keys = {
    description: 'description:1',
    ...(tab === 'conversation'
      ? { activity: `activity:${number}`, threads: `threads:${threadCursor || ''}`, related: 'related' }
      : tab === 'review' ? { reviewers: 'reviewers' } : tab === 'commits' ? { view: openCommit ? `commit:${openCommit.oid}` : `commits:${commitCursor || ''}` } : { view: `${tab}:${number}` }),
  }
  const open = Object.values(keys)
  const readView = {
    files: signal => loadPullFiles(token, pr, number, signal),
    checks: signal => loadPullChecks(token, pr, number, signal),
    commits: signal => (openCommit ? loadPullCommitFiles(token, pr, openCommit.oid, signal) : loadPullCommits(token, pr, commitCursor, signal)),
    review: signal => loadPullReviewers(token, pr, signal),
  }[tab]
  const reads = readView
    ? { [keys.description]: signal => loadPullDescription(token, pr, signal), [keys.view || keys.reviewers]: readView }
    : conversationReads(token, pr, number, threadCursor)
  // The one place the page reads: what the open tab shows, when it was never read, the PR has moved on from it or the owner asked GitHub
  // again. The comments are kept current behind the other tabs too, once they were read: their number is on every tab. What is shown stays
  // until its new answer is in. A failure takes the place of an older answer, which is never left standing as the current one, but not of
  // one that is still this version's.
  useEffect(() => {
    for (const [key, load] of Object.entries({ ...reads, ...conversationReads(token, pr) })) {
      if ((open.includes(key) || cache[key]) && parts.needs(key, pr)) void parts.read(key, pr, load)
    }
  }, [parts, cache, token, open.join('|'), versionKey(pr)])
  // What failed of a read the owner asked for is said beside the answer that was kept, as for a read that got only a part.
  const entry = key => {
    const value = cache[key] || { loading: true }
    return value.failed ? { ...value, data: { ...value.data, errors: [...new Set([...(value.data.errors || []), ...value.failed])] } } : value
  }
  // GitHub answered with another version than this one: nothing of the page is shown as the PR, and nothing can be done from it, until that
  // part has been read again (one of a closed tab: until the PR has moved or was synced).
  const stale = Object.entries(cache).some(([key, value]) => value.stale && (open.includes(key) || !parts.needs(key, pr)))
  // Nothing is decided about this version beside the files or comments of another one: the actions wait the moment their read takes. So
  // they do on a page that opens on parts the PR has moved on from, which was a placeholder until now.
  const openAge = oldest(open.map(key => parts.age(key, pr)))
  const opening = useRef(true)
  if (!openAge) opening.current = false
  const waiting = stale || openAge === 'other' || (opening.current && !!openAge)
  const failed = value => value.error || value.data?.errors?.length
  const tryAgain = () => parts.again(open.filter(key => failed(entry(key))))
  const checkAgain = () => parts.again([keys.view])
  const retryRelated = () => parts.again([keys.related])
  const retryReviewers = () => parts.again([keys.reviewers])
  function readState(value, label, onRetry = tryAgain) {
    return <>{value.loading ? <Skeleton rows={3} label={`Loading ${label}`} /> : null}{value.error ? <div role="alert"><p>{value.error}</p><button className="co-btn" onClick={value.stale ? onRefresh : onRetry}>{value.stale ? NAMES.sync : 'Try again'}</button></div> : null}<ReadErrors errors={value.data?.errors} onRetry={onRetry} /></>
  }
  const ready = value => !value.loading && !value.error && !stale
  const description = entry(keys.description || '')
  const activity = entry(keys.activity || '')
  const threads = entry(keys.threads || '')
  const related = entry(keys.related || '')
  const view = entry(keys.view || '')
  // A page of checks that is out of date, or was kept because its read failed, is searched when its new answer is in, not in what it still shows.
  const searched = parts.age(keys.view, pr) || view.failed ? { loading: true } : view
  const searchForFailure = useFailingCheckSearch({ onChecks: tab === 'checks', view: searched, onPage: next => setPage(old => ({ ...old, checks: next })) })
  // "See failing checks" must not end on something kept from an earlier visit that hides the failure: the checks are read
  // again from page 1, with All chosen whatever chip was left there (`checksLook`).
  const [checksLook, setChecksLook] = useState(0)
  function showChecks() {
    parts.again(Object.keys(cache).filter(key => key.startsWith('checks:')))
    setPage(old => ({ ...old, checks: 1 }))
    setChecksLook(look => look + 1)
    searchForFailure()
    setTab('checks')
    checksTab.current?.focus()
  }
  const pager = (current, hasMore, unknown, set) => current > 1 || hasMore ? <div className="co-board-actions">
    {current > 1 ? <button className="co-btn" onClick={() => set(current - 1)}>Previous page</button> : null}
    {hasMore ? <button className="co-btn" onClick={() => set(current + 1)}>{unknown ? 'Check next page' : 'Next page'}</button> : null}
  </div> : null
  // The owner's order (2026-12-30): what is said, what changed, what the review found, then how it got here and whether it passes.
  const tabs = [['conversation', 'Conversation', 'comment'], ['files', 'Files changed', 'file'], ['review', 'Review', 'review'], ['commits', 'Commits', 'commit'], ['checks', 'Checks', 'check-pass']]
  // GitHub-style tab badges: one neutral count pill per tab. Conversation counts
  // the loaded conversation (comments and reviews); until it loads, GitHub's
  // issue-comment total stands in. Checks add a pass/fail dot before the pill;
  // the +added −removed totals live inside the Files tab, not on it.
  const checks = checkSummary(pr)
  // The conversation count reads its cached first page directly: switching to
  // Files or Checks must not drop it back to GitHub's issue-comment total.
  const loadedConversation = cache['activity:1']
  const tabCounts = {
    conversation: !loadedConversation?.loading && loadedConversation?.data?.items
      ? loadedConversation.data.items.length : (pr.comments?.totalCount == null ? null : conversationCount(pr)),
    commits: Number.isInteger(pr.commits?.totalCount) ? pr.commits.totalCount : null,
    files: Number.isInteger(pr.changedFiles) ? pr.changedFiles : null,
  }
  const githubUrl = safeDetailLink(pr.url)
  const requestOffer = requestReviewButton(review?.standing, { capabilities })
  const workingChat = workingChatId(review?.standing, status?.run, provenance, review?.respondChat)
  const jobChat = jobChatId(review?.standing, status?.run, provenance, review?.respondChat)
  const openJobChat = jobChat ? () => openAgentConversation(jobChat) : null
  // A question of the conversation that answers feedback, while the machine's state is about something more urgent and does not say it.
  const question = review?.respondChat?.state === 'needs_answer' && review.standing?.jobKind === 'respond' && review.standing.state !== 'needs_answer' ? review.respondChat.chat_id : ''
  const answerQuestion = question ? () => openAgentConversation(question) : null
  // The machine's own review action, offered again on the Commits tab when the PR has commits the last review did not see.
  const againAction = readOnly ? null : review?.standing?.actions?.find(action => ['review', 'check_my_pr'].includes(action.id) && action.enabled) || null
  // The page is drawn at once from what the list knows; a skeleton stands in only for the text of the open tab. What the status box says of new
  // feedback can depend on the conversation, so until that is read its place is kept but its words are not shown.
  const askedAt = review?.response?.status === 'ready' ? review.response.result.asked_at : ''
  const feedbackFlag = feedbackFlagOf({ attention: record?.attention, decision: review?.standing, approvedInFeedback: approvingFeedback(record?.attention, status, loadedConversation?.data),
    sure: knowsFeedback(record?.attention, loadedConversation?.data), askedAt })
  const conversationLoading = tab === 'conversation'
    && [description, activity, threads, related].some(value => value.loading)
  const readFeedback = useReadFeedback({
    page: titleRef, ...readTarget(review?.standing, feedbackFlag, { pr, askedAt, reference: commentReference(record?.attention?.url) }), onComments: tab === 'conversation',
    items: conversationLoading || !ready(activity) ? null : activity.data?.items || [], number, hasMore: !!activity.data?.hasMore,
    openPage: next => { setAllComments(true); setPage(old => ({ ...old, conversation: next })); setTab('conversation') },
  })
  // Only what is on the screen can be out of date: a placeholder says enough.
  const own = keys.view || keys.reviewers
  const shownAge = tab === 'conversation' ? (conversationLoading ? '' : openAge) : entry(own).loading ? '' : parts.age(own, pr)
  const state = pullState(pr)
  const assignees = pr.assignees?.nodes || []
  const author = pr.author?.login || 'Someone'
  const branches = <><code>{pr.baseRefName}</code>{pr.headRefName ? <> from <code>{pr.headRefName}</code></> : null}</>
  const size = Number.isInteger(pr.additions) ? <button type="button" className="co-size-link" onClick={() => setTab('files')} aria-label={`${pr.additions} lines added, ${pr.deletions} removed. See the files`}><ChangeTotal pr={pr} exact />{Number.isInteger(pr.changedFiles) ? <span>{pr.changedFiles} {pr.changedFiles === 1 ? 'file' : 'files'}</span> : null}</button> : null
  return <div className="co-pr-detail" aria-label={`Details for PR ${pr.number}`}>
    <PullStickyTitle pr={pr} targetRef={titleRef} tone={feedbackFlag?.tone} />
    <PullHead title={pr.title} number={pr.number} titleRef={titleRef} state={state} icon={STATE_ICON[state]} word={STATE_TEXT[state]} note={<PullVerdict pr={pr} standing={review?.standing} words={stageWord(pr, review?.standing)} />} size={size} labels={labelsOf(pr)}>
      {state === 'merged' ? <><Avatar login={pr.mergedBy?.login || author} size={18} /> <b>{pr.mergedBy?.login || author}</b> merged {commitWords(pr.commits?.totalCount)}into {branches}{pr.mergedAt ? <> <TimeAgo value={pr.mergedAt} /></> : null}</> : <><Avatar login={author} size={18} /> <b>{author}</b> wants to merge {commitWords(pr.commits?.totalCount)}into {branches}</>}
    </PullHead>
    <div className={'co-pr-detail-actions' + tips.className} onPointerOut={tips.onPointerOut} onBlur={tips.onBlur}>
      {!readOnly ? <ActionsMenu key={code} variant="button" align="start" brief pulls={[pr]} decisions={review?.standing ? [review.standing] : []} record={record} capabilities={capabilities} disabled={waiting} onChoose={mode => onReview?.(mode)} ariaLabel={`Choose an action for PR ${pr.number}`} /> : null}
      {!readOnly && requestOffer && !reviewRequested(pr) ? <button className="co-btn co-request-review" disabled={waiting || requestOffer.off} title={requestOffer.off ? requestOffer.reason : undefined} onClick={() => onReview?.('request_review')}><Icon name="plus" size={16} />{NAMES.requestReview}</button> : null}
      {!readOnly && canAssign ? assignMenu?.([pr], { align: 'start', disabled: waiting, button: { className: 'co-btn co-tip', 'aria-label': 'Assign', 'data-tip': 'Assign',
        children: <>{assignees.length ? <span className="co-gh-avatars">{assignees.slice(0, 3).map(user => <Avatar key={user.login} login={user.login} />)}</span> : <Icon name="person" />}<ButtonWord>{NAMES.assign}</ButtonWord></> } }) : null}
      {status && onProgress ? <button className="co-btn" onClick={onProgress}>Agent progress</button> : null}
      {githubUrl ? <span className="co-detail-actions-rule" aria-hidden="true" /> : null}
      {githubUrl ? <a className="co-btn co-tip" href={githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`View on GitHub: PR ${pr.number}`} data-tip="View on GitHub"><Icon name="github" /><ButtonWord>{NAMES.github}</ButtonWord></a> : null}
      <PullProvenance record={record} onRecord={onRecord} conversations={provenance} workingChat={workingChat} />
    </div>
    {/* Only where this Möbius can switch following on after Send: elsewhere the page stays as it was. */}
    {capabilities?.follow_after_send === true ? <FollowLine record={record} onSetAutopilot={onSetAutopilot} readOnly={readOnly} /> : null}
    <NextStep decision={review?.standing} pr={pr} flag={feedbackFlag} askedAt={askedAt} pending={conversationLoading} onRead={() => readFeedback()} onAnswer={answerQuestion} record={record} capabilities={capabilities} disabled={waiting || readOnly} onChoose={mode => onReview?.(mode)} onReviewTab={() => setTab('review')} failedChecks={checks?.failed} onChecksTab={showChecks} onSync={onRefresh} onOpenChat={openJobChat} />
    <PullEscalation key={record?.attention?.key || ''} record={record} onSetAutopilot={onSetAutopilot} capabilities={capabilities} readOnly={readOnly} />
    <nav className="co-tabs co-detail-tabs" aria-label="Pull request details" ref={tabStrip}>{tabs.map(([key, label, icon]) => <button key={key} data-tab={key} ref={key === 'checks' ? checksTab : undefined} aria-pressed={tab === key} onClick={() => { setTab(key); if (key === 'commits') setOpenCommit(null) }}><TabIcon name={icon} /><span className="co-tab-word">{label}</span>
      {key === 'checks' && checks?.total ? <><span className={'co-tab-dot is-' + checks.state} title={`${checks.passed} of ${checks.total} checks passed or skipped`} aria-label={{ success: 'checks passed', failure: 'checks failing', pending: 'checks running' }[checks.state]} /><span className="co-tab-count">{checks.failed ? <>{checks.failed}<span className="co-tab-more"> failing</span></> : `${checks.passed}/${checks.total}`}</span></> : null}
      {key === 'review' ? <ReviewMark standing={review?.standing} status={status} ctx={{ own: review?.own, ignored: review?.ignored }} /> : null}
      {Number.isInteger(tabCounts[key]) ? <span className="co-tab-count">{tabCounts[key]}</span> : null}</button>)}</nav>
    <div className="co-pr-detail-body" role="region" aria-label="Pull request context" data-tab={tab}>
    <PartUpdating key={open.join('|')} age={shownAge} />
    {stale ? <p role="alert">This PR changed since the list was loaded. <button className="co-btn" onClick={onRefresh}>{NAMES.sync}</button></p> : null}
    {tab === 'conversation' ? <article className="co-gh-comment co-gh-description" aria-label="Description">
      <header><Avatar login={author} size={24} /><b>{author}</b> opened this <TimeAgo value={pr.createdAt} /></header>
      <div className="co-desc-content">
        {readState(description, 'the conversation')}
        {ready(description) ? <ClampedMarkdown markdown={description.data?.body || '_No description provided._'} /> : null}
      </div>
    </article> : null}
    {tab === 'conversation' && conversationLoading && !description.loading ? <Skeleton rows={4} label="Loading the conversation" /> : null}
    {tab === 'conversation' && !conversationLoading ? <>
      {ready(activity) && !activity.data?.items?.length && !activity.data?.errors?.length && number === 1 ? <p className="co-pr-note">No comments yet.</p> : null}
      {ready(activity) ? shownComments(activity.data?.items).map(item => <article className={'co-gh-comment' + reviewTone(item)} key={`${item.kind}:${item.id}`} data-comment={item.id} tabIndex={-1}><header><Avatar login={item.user?.login} size={24} /><b>{item.user?.login || 'Contributor'}</b> <Said item={item} /> <TimeAgo value={item.date} /><CopyId id={item.id} label={item.kind === 'review' ? 'review id' : 'comment id'} /></header>{item.body ? <div className="co-comment-body"><ClampedMarkdown markdown={item.body} /></div> : null}</article>) : null}
      {ready(activity) && (activity.data?.items?.length || 0) > COMMENT_PREVIEW ? <button type="button" className="co-btn co-comments-toggle" onClick={() => setAllComments(value => !value)}>
        {allComments ? 'Show less' : `Show all ${activity.data.items.length} comments`}
      </button> : null}
      {readState(activity, 'comments')}
      {ready(activity) && commentsOpen(activity.data?.items) ? pager(number, activity.data?.hasMore, false, value => setPage(old => ({ ...old, conversation: value }))) : null}
      {readState(threads, 'inline discussions')}
      {ready(threads) ? <><PullThreads data={threads.data} />{threadCursors.length > 1 || threads.data?.hasMore ? <div className="co-board-actions">{threadCursors.length > 1 ? <button className="co-btn" onClick={() => setThreadCursors(old => old.slice(0, -1))}>Previous discussions</button> : null}{threads.data.hasMore && threads.data.nextCursor ? <button className="co-btn" onClick={() => setThreadCursors(old => [...old, threads.data.nextCursor])}>More discussions</button> : null}</div> : null}</> : null}
      {readState(related, 'related issues', retryRelated)}
      {ready(related) ? <PullRelated data={related.data} /> : null}
    </> : null}
    {tab === 'review' ? <ReviewTab pr={pr} status={status} readOnly={readOnly} {...review} reviewers={entry(keys.reviewers || '')} onRetryReviewers={retryReviewers} onReadReview={readFeedback} /> : null}
    {tab === 'commits' && openCommit ? <CommitChangesHead commit={openCommit} onBack={() => { returnFocus.current = openCommit.oid; setOpenCommit(null) }} /> : null}
    {tab === 'files' || tab === 'checks' || tab === 'commits' ? readState(view, tab) : null}
    {tab === 'commits' && openCommit && ready(view) ? <PullFiles data={view.data} startOpen={view.data.files.length <= COMMIT_OPEN_FILES} look={filesLook(openCommit.oid)} /> : null}
    {tab === 'commits' && !openCommit && ready(view) ? <>
      <PullCommits data={view.data} reviewedHead={status?.item?.head_sha || review?.earlier?.item?.head_sha || ''} again={againAction} pinned={!!againAction && !stale && !readOnly && nextStepModel(review.standing, { record, capabilities })?.primary?.intent === againAction.id} waiting={waiting} onAgain={intent => onReview?.(intent)}
        onOpen={setOpenCommit} returnFocus={returnFocus} />
      {commitCursors.length > 1 || view.data?.hasMore ? <div className="co-board-actions">
        {commitCursors.length > 1 ? <button className="co-btn" onClick={() => setCommitCursors(old => old.slice(0, -1))}>Previous commits</button> : null}
        {view.data?.hasMore && view.data.nextCursor ? <button className="co-btn" onClick={() => setCommitCursors(old => [...old, view.data.nextCursor])}>Show more commits</button> : null}
      </div> : null}
    </> : null}
    {tab === 'files' && ready(view) ? <PullFiles data={view.data} look={filesLook('files')} /> : null}
    {tab === 'checks' && ready(view) ? <PullChecks key={checksLook} data={view.data} onCheckAgain={checkAgain} /> : null}
    {(tab === 'files' || tab === 'checks') && ready(view) ? pager(number, view.data?.hasMore, view.data?.paginationUnknown, value => setPage(old => ({ ...old, [tab]: value }))) : null}
    </div>
    {review?.standing ? <NextStep bar decision={review.standing} pr={pr} record={record} capabilities={capabilities} disabled={waiting || readOnly} onChoose={mode => onReview?.(mode)} onReviewTab={() => setTab('review')} failedChecks={checks?.failed} onChecksTab={showChecks} onSync={onRefresh} onOpenChat={openJobChat} /> : null}
  </div>
}
