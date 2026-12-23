import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { conversationReads, loadPullChecks, loadPullCommitFiles, loadPullCommits, loadPullDescription, loadPullFiles, loadPullReviewers, readLatest, safeDetailLink } from '../pull-details.js'
import { fetchRepoFile, rollupSignature } from '../api.js'
import { createImageReader } from '../image-source.js'
import { MarkdownView } from './MarkdownView.jsx'
import { RepoImageContext } from './MarkdownPictures.jsx'
import { ClampedMarkdown } from './ClampedMarkdown.jsx'
import { CopyId, commentReference } from './CopyId.jsx'
import { Icon } from './Icons.jsx'
import { BranchFlow } from './BranchFlow.jsx'
import { ActionsMenu } from './ActionsMenu.jsx'
import { requestReviewButton, reviewRequested } from '../actions-menu.js'
import { useTipDismiss } from './useTipDismiss.js'
import { useKeepOnScreen } from './useKeepOnScreen.js'
import { useDismissableMenu } from './useDismissableMenu.js'
import { useFailingCheckSearch } from './useFailingCheckSearch.js'
import { DateLabel, GithubLabel, PullStateBadge, REVIEW_DECISION } from './GithubParts.jsx'
import { checkSummary, conversationCount } from '../collaboration.js'
import { openAgentConversation } from './BatchAction.jsx'
import { ReviewTab, reviewContent } from './ReviewTab.jsx'
import { frameOf } from '../pr-standing.js'
import { ROLE_TITLES, jobChatId, workingChatId } from '../provenance.js'
import { NAMES } from '../names.js'
import { showOpenTab } from './stripScroll.js'
import { NextStep } from './NextStep.jsx'
import { nextStepModel, stageWord } from '../next-step.js'
import { CommitChangesHead, PullCommits } from './PullCommits.jsx'
import { PullFiles } from './PullFiles.jsx'
import { PullChecks } from './PullChecks.jsx'
import { PullEscalation } from './PullEscalation.jsx'
import { feedbackFlagOf } from '../feedback-flag.js'
import { FollowLine } from './FollowLine.jsx'
export { DateLabel, PullFiles }

// A quiet placeholder with the rough shape of the incoming text instead of a
// "Loading…" sentence; the label keeps the state readable to assistive tech.
export function Skeleton({ lines = 3, label = 'Loading' }) {
  return <div className="co-skel" role="status" aria-label={label}>
    {Array.from({ length: lines }, (_, index) => <span key={index} style={{ width: `${96 - (index % 3) * 22}%` }} />)}
  </div>
}
// Each comment box carries its review verdict on its border: red for a
// requested change, green for an approval, the accent for a plain review
// note, grey for a dismissed verdict. Ordinary comments keep the quiet border.
const REVIEW_TONES = { APPROVED: ' is-approved', CHANGES_REQUESTED: ' is-changes', DISMISSED: ' is-dismissed' }
function reviewTone(item) {
  if (item?.kind !== 'review') return ''
  return REVIEW_TONES[item.state] ?? ' is-reviewed'
}

function openedLine(login, value) {
  if (!value || !Number.isFinite(Date.parse(value))) return login ? `${login} opened this` : ''
  const at = new Date(value)
  const day = at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  const time = at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return `${login || 'Someone'} opened ${day} · ${time}`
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
// New feedback on a tracked PR, kept visible under the folded description. What it says is feedback-flag.js: the record's
// saved attention names what landed, and the PR machine's live decision says who still holds a change request.
// An approving review, or the all-clear review an agent run posted, is good news not a task: it gets the green box.
// Whether the newest feedback is such an approval. A run's all-clear speaks only for the review it posted: any other event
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
function PullFeedbackFlag({ flag }) {
  if (!flag) return null
  return <p className={'co-pr-feedback-flag is-' + flag.tone} role="status">
    <Icon name={flag.tone === 'clear' ? 'check' : 'feedback'} size={16} />
    <span className="co-flag-text"><b>{flag.label}</b><span>{flag.note}</span></span>
  </p>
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
      {thread.comments?.nodes?.filter(Boolean).map(comment => <div key={comment.id} style={{ padding: '12px 0' }}><div className="co-detail-stats"><span>{comment.author?.login || 'Contributor'}</span><DateLabel value={comment.createdAt} time /></div><MarkdownView markdown={comment.body || 'No written comment.'} /></div>)}
      {thread.comments?.pageInfo?.hasNextPage ? <p className="co-pr-note">First 50 of {thread.comments.totalCount} comments shown in this thread. More replies remain on GitHub.</p> : null}
      {!thread.comments ? <p role="alert">Thread comments are unavailable.</p> : null}
    </article>)}
  </section>
}
// Key the complete local cache to the exact selected identity. Equal SHAs in
// different PRs must not reuse descriptions, pages, or stale-state decisions.
export function PullRequestDetail(props) {
  const pr = props.pr
  const identity = `${pr.repository?.nameWithOwner}#${pr.number}:${pr.headRefOid}:${pr.baseRefOid}:${pr.baseRefName}`
  // The description, comments and discussions share one picture reader, so one page version has one picture budget.
  const readPicture = useMemo(() => createImageReader(source => fetchRepoFile(props.token, source)), [identity, props.token])
  // The tab is the reader's, not the version's: a push that brings a new version of the page leaves them where they are.
  const [tab, setTab] = useState(props.initialTab || 'conversation')
  return <RepoImageContext.Provider value={readPicture}><PullRequestDetailView key={identity} {...props} tab={tab} setTab={setTab} /></RepoImageContext.Provider>
}
// `review` carries what the Review tab needs from the run list: whether the
// viewer wrote the PR, busy and error state, the run actions, and the loaded PRs.
// The PR moved, or one of its checks did, while its page is open: the page takes what was read of the new state (`cacheStore`), the open
// tab is read again behind what it shows, and the other tabs are read when opened. Nothing goes back to a placeholder, and what could
// not be read of the new state says so: an older answer is never left standing as the current one.
function usePageInPlace({ cacheStore, pr, keys, reads, writeCache, startRead, dropRead, onMoved }) {
  const checks = rollupSignature(pr)
  const seen = useRef({ cacheStore, checks })
  useEffect(() => {
    const pageMoved = !!cacheStore && seen.current.cacheStore !== cacheStore
    const checksMoved = seen.current.checks !== checks
    seen.current = { cacheStore, checks }
    if (!pageMoved && !checksMoved) return
    const open = new Set(Object.values(keys))
    const stands = key => open.has(key) || (!pageMoved && !key.startsWith('checks:'))
    writeCache(old => ({ ...Object.fromEntries(Object.entries(old).filter(([key]) => stands(key))), ...(pageMoved ? cacheStore.entries : {}) }))
    if (pageMoved) {
      // A read still out for a tab the new snapshot holds is older than what was just taken.
      Object.keys(cacheStore.entries).forEach(dropRead)
      onMoved()
    }
    const behind = [...open].filter(key => (pageMoved ? !cacheStore.entries[key] : key.startsWith('checks:')))
    behind.forEach(key => startRead(key, reads[key]))
  }, [cacheStore, checks])
}

function PullRequestDetailView({ cacheStore, pr, token, appId, onReview, onAssign, onRefresh, canAssign, status, onProgress, onRecord, record, capabilities = null, onSetAutopilot = null, readOnly = false, provenance = [], holdUntilLoaded = false, tab, setTab, review = {} }) {
  const tips = useTipDismiss()
  // On a phone the four tabs can overflow; the open one is always brought into view.
  const tabStrip = useRef(null)
  const checksTab = useRef(null)
  const titleRef = useRef(null)
  useEffect(() => { showOpenTab(tabStrip.current, tabStrip.current?.querySelector('[aria-pressed="true"]')) }, [tab])
  // A review that starts while this page is open takes you to its tab.
  const hadStatus = useRef(!!status)
  useEffect(() => {
    if (status && !hadStatus.current) setTab('review')
    hadStatus.current = !!status
  }, [status])
  const [cache, setCache] = useState(() => cacheStore?.entries || {})
  const cacheRef = useRef(cache)
  const requests = useRef(new Map())
  // Request admission and cache publication share a synchronous owner. React
  // snapshots alone can still contain a loader whose request was just aborted.
  const writeCache = useCallback(update => {
    const next = update(cacheRef.current)
    if (next === cacheRef.current) return
    cacheRef.current = next
    setCache(next)
  }, [])
  useEffect(() => () => {
    const abandoned = [...requests.current.values()]
    requests.current.clear()
    for (const request of abandoned) request.controller.abort()
  }, [token])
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
  const [versionStale, setVersionStale] = useState(cacheStore?.stale === true)
  // The snapshot this page began with. A PR that moved while the page is open is given a snapshot of its new version (useRepositoryList.js
  // detailKey), and the tabs read before it moved must not be copied into it: the next page of that version reads GitHub again.
  const bornWith = useRef(cacheStore)
  useEffect(() => {
    if (!cacheStore || cacheStore !== bornWith.current) return
    // Incomplete reads are aborted on close and must be retried, not cached
    // as a permanent loader. This snapshot belongs to the project/PR version.
    cacheStore.entries = Object.fromEntries(Object.entries(cache).filter(([,value]) => !value.loading))
    cacheStore.stale = versionStale
  }, [cache, cacheStore, versionStale])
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
  const keySignature = Object.values(keys).join('|')
  const readView = {
    files: signal => loadPullFiles(token, pr, number, signal),
    checks: signal => loadPullChecks(token, pr, number, signal),
    commits: signal => (openCommit ? loadPullCommitFiles(token, pr, openCommit.oid, signal) : loadPullCommits(token, pr, commitCursor, signal)),
    review: signal => loadPullReviewers(token, pr, signal),
  }[tab]
  const reads = readView
    ? { [keys.description]: signal => loadPullDescription(token, pr, signal), [keys.view || keys.reviewers]: readView }
    : conversationReads(token, pr, number, threadCursor)
  const showFailure = (key, error) => {
    if (error.code === 'stale') setVersionStale(true)
    writeCache(old => ({ ...old, [key]: { loading: false, error: error.message, stale: error.code === 'stale' } }))
  }
  const startRead = (key, load) => readLatest(requests.current, key, cacheRef.current[key], load, {
    data: data => writeCache(old => ({ ...old, [key]: { data, loading: false } })),
    error: error => showFailure(key, error),
  })
  const dropRead = key => {
    requests.current.get(key)?.controller.abort()
    requests.current.delete(key)
  }
  usePageInPlace({ cacheStore, pr, keys, reads, writeCache, startRead, dropRead, onMoved: () => setVersionStale(false) })
  useEffect(() => {
    const active = new Set(Object.values(keys))
    // A retry invalidates only its failed cache entries. Navigation cancels
    // reads that leave the visible page, not pending siblings that still belong.
    for (const [key, request] of requests.current) if (!active.has(key)) {
      requests.current.delete(key)
      request.controller.abort()
      writeCache(old => {
        if (old[key] !== request.entry) return old
        const next = { ...old }; delete next[key]; return next
      })
    }
    function read(key, loader) {
      if (requests.current.has(key) || (cacheRef.current[key] && !cacheRef.current[key].loading)) return
      writeCache(old => ({ ...old, [key]: { loading: true } }))
      const ahead = cacheStore?.ahead?.[key]
      startRead(key, signal => (ahead ? ahead.catch(() => loader(signal)) : loader(signal)))
    }
    Object.entries(reads).forEach(([key, loader]) => read(key, loader))
  }, [keySignature, cache, writeCache, token, pr.number, pr.repository?.nameWithOwner, pr.headRefOid, pr.baseRefOid, pr.baseRefName])
  const entry = key => cache[key] || { loading: true }
  const stale = versionStale || Object.values(cache).some(value => value.stale)
  const tryAgain = () => {
    const mine = new Set(Object.values(keys))
    writeCache(old => Object.fromEntries(Object.entries(old).filter(([key, value]) => !mine.has(key) || (!value.error && !value.data?.errors?.length))))
  }
  const checkAgain = () => {
    writeCache(old => { const next = { ...old }; delete next[keys.view]; return next })
  }
  const retryRelated = () => {
    writeCache(old => { const next = { ...old }; delete next[keys.related]; return next })
  }
  const retryReviewers = () => {
    writeCache(old => { const next = { ...old }; delete next[keys.reviewers]; return next })
  }
  function readState(value, label, onRetry = tryAgain) {
    return <>{value.loading ? <Skeleton label={`Loading ${label}`} /> : null}{value.error ? <div role="alert"><p>{value.error}</p><button className="co-btn" onClick={value.stale ? onRefresh : onRetry}>{value.stale ? NAMES.sync : 'Try again'}</button></div> : null}<ReadErrors errors={value.data?.errors} onRetry={onRetry} /></>
  }
  const ready = value => !value.loading && !value.error && !stale
  const description = entry(keys.description || '')
  const activity = entry(keys.activity || '')
  const threads = entry(keys.threads || '')
  const related = entry(keys.related || '')
  const view = entry(keys.view || '')
  const searchForFailure = useFailingCheckSearch({ onChecks: tab === 'checks', view, onPage: next => setPage(old => ({ ...old, checks: next })) })
  // "See failing checks" must not land on something kept from an earlier visit that hides the failure: the checks are read
  // again from page 1, which also drops the chip chosen there (PullChecks leaves the page while it loads).
  function showChecks() {
    writeCache(old => Object.fromEntries(Object.entries(old).filter(([key]) => !key.startsWith('checks:'))))
    setPage(old => ({ ...old, checks: 1 }))
    searchForFailure()
    setTab('checks')
    checksTab.current?.focus()
  }
  const pager = (current, hasMore, unknown, set) => current > 1 || hasMore ? <div className="co-board-actions">
    {current > 1 ? <button className="co-btn" onClick={() => set(current - 1)}>Previous page</button> : null}
    {hasMore ? <button className="co-btn" onClick={() => set(current + 1)}>{unknown ? 'Check next page' : 'Next page'}</button> : null}
  </div> : null
  const labels = pr.labels?.nodes || []
  // Where the PR goes and what it is tagged: beside the facts on a wide screen, in the folded Description's head on a phone (CSS shows one of the two).
  const marks = <><BranchFlow pr={pr} inline />{labels.map(label => <GithubLabel key={label.name} name={label.name} color={label.color} />)}</>
  const tabs = [['conversation', 'Comments'], ['commits', 'Commits'], ['files', <>Files<span className="co-tab-more"> changed</span></>], ['checks', 'Checks'], ['review', 'Review']]
  // GitHub-style tab badges: one neutral count pill per tab. Comments counts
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
  const workingChat = workingChatId(review?.standing, status?.run, provenance)
  const jobChat = jobChatId(review?.standing, status?.run, provenance)
  const openJobChat = jobChat ? () => openAgentConversation(jobChat) : null
  // The machine's own review action, offered again on the Commits tab when the PR has commits the last review did not see.
  const againAction = readOnly ? null : review?.standing?.actions?.find(action => ['review', 'check_my_pr'].includes(action.id) && action.enabled) || null
  // The conversation loads as one unit: a single skeleton stands in for the
  // description, the flag and the comments, and everything appears together.
  // A PR page holds the whole detail back instead of revealing it in parts.
  const feedbackFlag = feedbackFlagOf({ attention: record?.attention, decision: review?.standing, approvedInFeedback: approvingFeedback(record?.attention, status, ready(activity) ? activity.data : null) })
  const conversationLoading = tab === 'conversation'
    && [description, activity, threads, related].some(value => value.loading)
  const head = <header className="co-gh-pr-head">
    <h3 className="co-gh-pr-title" ref={titleRef}><span className="co-pr-title-num">#{pr.number}</span> {pr.title}</h3>
  </header>
  if (holdUntilLoaded && conversationLoading) {
    return <div className="co-pr-detail" aria-label={`Details for PR ${pr.number}`}>
      {head}
      <Skeleton lines={8} label="Loading the pull request" />
    </div>
  }
  return <div className="co-pr-detail" aria-label={`Details for PR ${pr.number}`}>
    <PullStickyTitle pr={pr} targetRef={titleRef} tone={feedbackFlag?.tone} />
    {head}
    <div className="co-gh-pr-sub"><PullStateBadge pr={pr} note={stageWord(pr, review?.standing)} />
      <span><span className="co-pr-sub-num">#{pr.number} · </span>by <b>{pr.author?.login || 'Someone'}</b></span>
      <span className="co-pr-marks">{marks}</span></div>
    <div className={'co-pr-detail-actions' + tips.className} onPointerOut={tips.onPointerOut} onBlur={tips.onBlur}>
      {!readOnly ? <ActionsMenu variant="button" align="start" brief pulls={[pr]} decisions={review?.standing ? [review.standing] : []} record={record} capabilities={capabilities} disabled={stale} onChoose={mode => onReview?.(mode)} ariaLabel={`Choose an action for PR ${pr.number}`} /> : null}
      {!readOnly && requestOffer && !reviewRequested(pr) ? <button className="co-btn co-request-review" disabled={stale || requestOffer.off} title={requestOffer.off ? requestOffer.reason : undefined} onClick={() => onReview?.('request_review')}><Icon name="plus" size={16} />{NAMES.requestReview}</button> : null}
      {!readOnly && canAssign ? <button className="co-btn co-tip" disabled={stale} onClick={onAssign} aria-label="Assign" data-tip="Assign"><Icon name="person" /><ButtonWord>{NAMES.assign}</ButtonWord></button> : null}
      {status && onProgress ? <button className="co-btn" onClick={onProgress}>Agent progress</button> : null}
      {githubUrl ? <span className="co-detail-actions-rule" aria-hidden="true" /> : null}
      {githubUrl ? <a className="co-btn co-tip" href={githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`View on GitHub: PR ${pr.number}`} data-tip="View on GitHub"><Icon name="github" /><ButtonWord>{NAMES.github}</ButtonWord></a> : null}
      <PullProvenance record={record} onRecord={onRecord} conversations={provenance} workingChat={workingChat} />
    </div>
    {/* Only where this Möbius can switch following on after Send: elsewhere the page stays as it was. */}
    {capabilities?.follow_after_send === true ? <FollowLine record={record} onSetAutopilot={onSetAutopilot} readOnly={readOnly} /> : null}
    {review?.standing ? <NextStep decision={review.standing} record={record} capabilities={capabilities} disabled={stale || readOnly} onChoose={mode => onReview?.(mode)} onReviewTab={() => setTab('review')} failedChecks={checks?.failed} onChecksTab={showChecks} onSync={onRefresh} onOpenChat={openJobChat} /> : null}
    {conversationLoading ? null : <>
    <details className="co-gh-description">
      <summary>
        <span className="co-desc-title"><Icon name="chevron" size={14} />Description</span>
        <small>{openedLine(description.data?.user?.login || pr.author?.login, pr.createdAt)}</small>
        <span className="co-desc-marks">{marks}</span>
      </summary>
      <div className="co-desc-content">
        {readState(description, 'description')}
        {ready(description) ? <ClampedMarkdown markdown={description.data?.body || '_No description provided._'} /> : null}
      </div>
    </details>
    <PullEscalation key={record?.attention?.key || ''} record={record} onSetAutopilot={onSetAutopilot} capabilities={capabilities} readOnly={readOnly} />
    <PullFeedbackFlag flag={feedbackFlag} />
    </>}
    <nav className="co-detail-tabs" aria-label="Pull request details" ref={tabStrip}>{tabs.map(([key, label]) => <button key={key} ref={key === 'checks' ? checksTab : undefined} aria-pressed={tab === key} onClick={() => { setTab(key); if (key === 'commits') setOpenCommit(null) }}>{label}
      {key === 'checks' && checks?.total ? <><span className={'co-tab-dot is-' + checks.state} title={`${checks.passed} of ${checks.total} checks passed or skipped`} aria-label={{ success: 'checks passed', failure: 'checks failing', pending: 'checks running' }[checks.state]} /><span className="co-tab-count">{checks.failed ? `${checks.failed} failing` : `${checks.passed}/${checks.total}`}</span></> : null}
      {key === 'review' ? <ReviewMark standing={review?.standing} status={status} ctx={{ own: review?.own, ignored: review?.ignored }} /> : null}
      {Number.isInteger(tabCounts[key]) ? <span className="co-tab-count">{tabCounts[key]}</span> : null}</button>)}</nav>
    <div className="co-pr-detail-body" role="region" aria-label="Pull request context" data-tab={tab}>
    {stale ? <p role="alert">This PR changed since the list was loaded. <button className="co-btn" onClick={onRefresh}>{NAMES.sync}</button></p> : null}
    {tab === 'conversation' && conversationLoading ? <Skeleton lines={7} label="Loading the conversation" /> : null}
    {tab === 'conversation' && !conversationLoading ? <>
      {ready(activity) && !activity.data?.items?.length && number === 1 ? <p className="co-pr-note">No comments yet.</p> : null}
      {ready(activity) ? shownComments(activity.data?.items).map(item => <article className={'co-gh-comment' + reviewTone(item)} key={`${item.kind}:${item.id}`}><header><b>{item.user?.login || 'Contributor'}</b> {item.kind === 'review' ? (item.state || 'reviewed').toLowerCase().replaceAll('_', ' ') : 'commented'} <DateLabel value={item.date} time /><CopyId id={item.id} label={item.kind === 'review' ? 'review id' : 'comment id'} /></header>{item.body ? <div className="co-comment-body"><ClampedMarkdown markdown={item.body} /></div> : null}</article>) : null}
      {ready(activity) && (activity.data?.items?.length || 0) > COMMENT_PREVIEW ? <button type="button" className="co-btn co-comments-toggle" onClick={() => setAllComments(value => !value)}>
        {allComments ? 'Show less' : `Show all ${activity.data.items.length} comments`}
      </button> : null}
      {readState(activity, 'comments')}
      {ready(activity) && commentsOpen(activity.data?.items) ? pager(number, activity.data?.hasMore, false, value => setPage(old => ({ ...old, conversation: value }))) : null}
      {readState(threads, 'inline discussions')}
      {ready(threads) ? <><PullThreads data={threads.data} />{threadCursors.length > 1 || threads.data?.hasMore ? <div className="co-board-actions">{threadCursors.length > 1 ? <button className="co-btn" onClick={() => setThreadCursors(old => old.slice(0, -1))}>Previous discussions</button> : null}{threads.data.hasMore && threads.data.nextCursor ? <button className="co-btn" onClick={() => setThreadCursors(old => [...old, threads.data.nextCursor])}>More discussions</button> : null}</div> : null}</> : null}
      {readState(related, 'related issues', retryRelated)}
      {ready(related) ? <PullRelated data={related.data} /> : null}
      <p className="co-gh-merge-state">{[REVIEW_DECISION[pr.reviewDecision], pr.mergeable === 'CONFLICTING' ? 'Has merge conflicts' : pr.mergeable === 'MERGEABLE' ? 'No conflicts with base branch' : null].filter(Boolean).join(' · ')}</p>
    </> : null}
    {tab === 'review' ? <ReviewTab pr={pr} status={status} readOnly={readOnly} {...review} reviewers={entry(keys.reviewers || '')} onRetryReviewers={retryReviewers} /> : null}
    {tab === 'commits' && openCommit ? <CommitChangesHead commit={openCommit} onBack={() => { returnFocus.current = openCommit.oid; setOpenCommit(null) }} /> : null}
    {tab === 'files' || tab === 'checks' || tab === 'commits' ? readState(view, tab) : null}
    {tab === 'commits' && openCommit && ready(view) ? <PullFiles data={view.data} startOpen={view.data.files.length <= COMMIT_OPEN_FILES} /> : null}
    {tab === 'commits' && !openCommit && ready(view) ? <>
      <PullCommits data={view.data} reviewedHead={status?.item?.head_sha || review?.earlier?.item?.head_sha || ''} again={againAction} pinned={!!againAction && !stale && !readOnly && nextStepModel(review.standing, { record, capabilities })?.primary?.intent === againAction.id} onAgain={intent => onReview?.(intent)}
        onOpen={setOpenCommit} returnFocus={returnFocus} />
      {commitCursors.length > 1 || view.data?.hasMore ? <div className="co-board-actions">
        {commitCursors.length > 1 ? <button className="co-btn" onClick={() => setCommitCursors(old => old.slice(0, -1))}>Previous commits</button> : null}
        {view.data?.hasMore && view.data.nextCursor ? <button className="co-btn" onClick={() => setCommitCursors(old => [...old, view.data.nextCursor])}>Show more commits</button> : null}
      </div> : null}
    </> : null}
    {tab === 'files' && ready(view) ? <PullFiles data={view.data} /> : null}
    {tab === 'checks' && ready(view) ? <PullChecks data={view.data} onCheckAgain={checkAgain} /> : null}
    {(tab === 'files' || tab === 'checks') && ready(view) ? pager(number, view.data?.hasMore, view.data?.paginationUnknown, value => setPage(old => ({ ...old, [tab]: value }))) : null}
    </div>
    {review?.standing ? <NextStep bar decision={review.standing} record={record} capabilities={capabilities} disabled={stale || readOnly} onChoose={mode => onReview?.(mode)} onReviewTab={() => setTab('review')} failedChecks={checks?.failed} onChecksTab={showChecks} onSync={onRefresh} onOpenChat={openJobChat} /> : null}
  </div>
}
