import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { awaitsGithub, earlierReviewForPull, loadReviewPeople, pullAction, requestReviewMany, mergePull, offersDraft, reviewIntent, settleDraftDefault, collaborationRequest, liveSelection, conversationCount, matchingPulls, mayAssign, prKey, reviewForPull, reviewItemProgress, reviewRunRequest, reviewRunTitle, runDetailsElsewhere, notOursToObserve, assignPulls, TAKEOVER_SCOPE } from '../collaboration.js'
import { asRequested, invalidatedSelection, isOpenPull, isOwnPull, pullsInView } from '../pull-view.js'
import { frameOf, standingFor } from '../pr-standing.js'
import { rowStep } from '../next-step.js'
import { FixAndMerge } from './FixAndMerge.jsx'
import { findingsAnswered, respondChatOf } from '../pr-facts.js'
import { hasActiveReview } from '../review-frame.js'
import { SYNC_POLICY } from '../refresh.js'
import { ReviewFrame } from './ReviewFrame.jsx'
import { pullConversations, recordsForPull } from '../provenance.js'
import { RunDetail, savedVersion } from './RunDetail.jsx'
import { PullRequestDetail } from './PullRequestDetail.jsx'
import { Skeleton } from './Skeleton.jsx'
import { Avatar, ChangeTotal, ChecksBadge, PullLabels, PullStateIcon, TimeAgo, githubVerdict } from './GithubParts.jsx'
import { FilterLine } from './FilterLine.jsx'
import { DotLine, RowProblem, RowStatus, whoOf } from './DeskRow.jsx'
import { TaskPane, useProjectTask, focusActionRegion } from './TaskPane.jsx'
import { WindowHead } from './WindowHead.jsx'
import { useFocusLease } from './useFocusLease.js'
import { useCapabilities } from './useCapabilities.js'
import { pullPage, useRepositoryList } from './useRepositoryList.js'
import { useSyncHub } from './useReviewList.js'
import { Icon } from './Icons.jsx'
import { requestsWaiting } from '../desk.js'
import { ActionsMenu } from './ActionsMenu.jsx'
import { ReviewDialog } from './ReviewDialog.jsx'
import { AddressFeedbackWindow } from './AddressFeedback.jsx'
import { wholeSavedFindings } from '../address-feedback.js'
import { responseView } from '../respond-result.js'
import { answeredFor } from '../answered.js'
import { askOwner, ownerConfirmOffered, publishConfirm, publishConfirmOffered } from '../owner-grant.js'
import { approveResponse, continueResponse, discardResponse, withdrawResponse } from '../respond-flow.js'
import { ReviewConfirmation } from './ReviewConfirmation.jsx'
import { ActionConfirm } from './ActionConfirm.jsx'
import { useHeldWindow } from './useHeldWindow.js'
import { IgnoreReview } from './IgnoreReview.jsx'
import { PostFindings } from './PostFindings.jsx'
import { isPersonalDraft } from '../domain.js'
import { rowChips } from '../review-list.js'
import { RunOnce } from './RunOnce.jsx'
import { FIX_AND_MERGE, FOLLOW, MERGE_OPTIONS, YOUR_INTENTS, requestReviewButton, requestReviewForMany } from '../actions-menu.js'
import { followChange } from '../autopilot.js'
import { loadPullReviewers } from '../pull-details.js'
import { pendingReviewers } from '../reviewers.js'
import { ACTION_COPY, methodToSend } from '../action-copy.js'
import { projectUpdater } from '../updates.js'
import { NAMES } from '../names.js'
import { SearchField } from './SearchField.jsx'
import { Shine } from './Shine.jsx'

// A takeover's one scope: repairs to the named PR, each push approved by the owner.
const scopeFor = mode => mode === 'review_fix_merge' ? { confirmation_scope: TAKEOVER_SCOPE } : {}

// The sheets that make the owner choose first (how a merge lands, whom to ask), so a tap on their menu row cannot also be the press that
// Möbius's own sheet confirms: this app's sheet comes first, and Möbius's confirms what was chosen.
const CHOOSES_FIRST = new Set([MERGE_OPTIONS, 'request_review', FOLLOW])

// The confirmed actions that change who reviews a PR or where a review stands (receipt-change.js).
const ANSWERS_REVIEWERS = new Set(['requested', 'posted'])

// How long a card waits for the refreshed saved answers after Post or Discard before it is pressable again.
const REFRESH_WAIT_MS = 4000

// What a row of a repository's list says about its PR: the shared words, and on someone else's PR GitHub's own review decision beside them.
// A row that holds only its titles knows no more than that decision.
function listChips(pr, standing, requested) {
  const verdict = standing?.role === 'author' ? null : githubVerdict(pr)
  // Nearly every PR of someone else's could be reviewed, so a row says it only where the owner was asked.
  const unasked = standing?.state === 'reviewer.to_review' && !requested
  const chips = standing ? rowChips(standing, pr, { requested }).filter(chip => !unasked || chip.tone === 'problem') : []
  return verdict && !chips.some(chip => chip.label === verdict.label) ? [verdict, ...chips] : chips
}

const FILTERS = [['all', 'All'], ['authored', 'Opened by me'], ['drafts', 'Drafts'], ['failing', 'Failing checks'], ['bots', 'Bots'], ['unassigned', 'Unassigned'], ['assigned', 'Assigned to me']]

// Saved agent review conversations for this project, shown in My work.
function AgentReviewHistory({ runs, pulls, listState, onOpen }) {
  if (!runs.length) return <p className="co-pr-note co-mywork-empty">No agent runs in this project yet.</p>
  return <details className="co-run-fold co-review-history">
    <summary><span>{NAMES.agentRuns}</span><b>{runs.length}</b><Icon name="chevron" size={14} /></summary>
    <div>{runs.map(run => <button key={run.id} type="button" className="co-review-history-entry" data-review-run={run.id} onClick={() => onOpen(run)}>
      <strong>{reviewRunTitle(run)}</strong>
      {run.items?.map(item => <span key={`${item.repo}:${item.number}`}>{item.repo} #{item.number} · Recorded: {reviewItemProgress(run, item).label}<small>{savedVersion(item, pulls, listState)}</small></span>)}
    </button>)}</div>
  </details>
}

// The tab badge counts every request, but this list filters only the loaded
// pages: with more pages left, never claim the inbox is empty.
function EmptyRequests({ query, hasNextPage, waiting }) {
  if (!hasNextPage) return <div className="co-pr-empty"><strong>No review requests{query ? ' match' : ' right now'}</strong><p>When someone asks for your review, the PR appears here.</p></div>
  const known = waiting && !query ? `You have ${waiting === 1 ? '1 review request' : `${waiting} review requests`} in this project. ` : ''
  return <div className="co-pr-empty"><strong>No review requests{query ? ' match' : ''} in the PRs loaded so far</strong><p>{known}Load more PRs to check the rest.</p></div>
}

export function EmptyPulls({ scope, filter, query, hasNextPage, waiting = 0 }) {
  if (scope === 'requests') return <EmptyRequests query={query} hasNextPage={hasNextPage} waiting={waiting} />
  const kind = { unassigned: 'unassigned ', assigned: 'assigned ', drafts: 'draft ', failing: 'failing ', bots: 'bot ', authored: 'your ' }[filter] || ''
  const hint = hasNextPage ? 'Load more to search the remaining results.' : filter === 'all' ? 'When work is shared on GitHub, it appears here.' : 'Choose All to see the project’s other pull requests.'
  return <div className="co-pr-empty"><strong>No {kind}pull requests{query ? ' match' : ''}</strong><p>{hint}</p></div>
}

// GitHub-style list header: the count when nothing is selected, bulk actions
// once something is. Selection never moves focus or interrupts browsing.
function SelectionTray({ selection, decisions, capabilities, busy, onClear, onReview, onAssign, onRequestReview, visible, shown = visible.length, loading = false, onSelectVisible }) {
  const selected = selection.length
  const allVisible = visible.length > 0 && visible.every(pr => selection.some(item => prKey(item) === prKey(pr)))
  const requestOffer = selected ? requestReviewForMany(decisions, selection, { capabilities }) : null
  return <div className="co-pr-box-head" role="group" aria-label="Pull request actions">
    <label className="co-pr-select"><input type="checkbox" checked={allVisible} onChange={onSelectVisible} aria-label="Select all visible pull requests" /></label>
    <strong className="co-pr-box-count">{selected ? `${selected} selected` : <><Icon name="pull" size={16} />{loading && !shown ? 'Open pull requests' : `${shown} open`}</>}</strong>
    {selected ? <div className="co-pr-box-actions">
      {requestOffer ? <button className="co-btn" disabled={busy || selected > 20 || requestOffer.off} title={requestOffer.off ? requestOffer.reason : undefined} onClick={onRequestReview} aria-label="Request review on the selected PRs"><Icon name="plus" size={16} /><span>Request review</span></button> : null}
      <button className="co-btn" disabled={busy || selected > 20 || !selection.every(pr => mayAssign(pr.repository.viewerPermission))} onClick={onAssign} aria-label="Assign selected PRs to a person"><Icon name="person" size={16} /><span>Assign</span></button>
      <ActionsMenu variant="button" pulls={selection} decisions={decisions} disabled={selected > 20 || busy} onChoose={mode => onReview(selection, mode)} ariaLabel="Choose an action for the selected PRs" />
      <button className="co-btn co-btn-quiet co-btn-icon" aria-label="Clear selection" onClick={onClear}><Icon name="close" size={16} /></button>
    </div> : null}
    {selected > 20 ? <p role="status">Choose up to 20 PRs per run.</p> : null}
  </div>
}

// One person in the assignment grid: name on top, GitHub login underneath.
function PersonOption({ label, login, hint = login, ariaLabel, disabled, onPick }) {
  return <button className="co-person-option" disabled={disabled} onClick={() => onPick(login)} aria-label={ariaLabel}>
    <b className="co-avatar">{login[0].toUpperCase()}</b>
    <span className="co-person-text"><span>{label}</span>{hint ? <small>{hint}</small> : null}</span>
  </button>
}

function AssigneePicker({ pulls, token, appId, store, ownLogin, shellConfirm, onAssigned, onStale, onClose }) {
  const picker = useRef(null)
  useEffect(() => {
    focusActionRegion(picker.current, picker.current?.querySelector('input[type=search]'))
  }, [])
  const pr = pulls[0]
  const [outcomes, setOutcomes] = useState([])
  const pending = pulls.filter(item => !outcomes.some(result => result.ok && result.key === prKey(item)))
  const [people, setPeople] = useState({ assignees: [], loading: true })
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function load(page = 1) {
    setError('')
    try {
      const next = await collaborationRequest(token, appId, `assignees?repo=${encodeURIComponent(pr.repository.nameWithOwner)}&page=${page}`)
      setPeople(old => ({ ...next, loading: false, assignees: page === 1 ? next.assignees : [...old.assignees, ...next.assignees] }))
    } catch (error) { setError(error.message); setPeople(old => ({ ...old, loading: false })) }
  }
  useEffect(() => { void load() }, [])
  async function assign(login) {
    if (busy) return
    setBusy(true); setError('')
    try {
      // The PRs are read as GitHub has them now, not from the list's last-known copy: one that changed is not assigned.
      await liveSelection(token, pending, store)
      const results = await assignPulls(token, appId, pending, login, { shellConfirm })
      setOutcomes(old => [...old.filter(item => !results.some(result => result.key === item.key)), ...results])
      onAssigned(login, pending.filter(item => results.some(result => result.ok && result.key === prKey(item))))
      if (results.every(result => result.ok)) onClose()
    } catch (error) {
      setError(error.message)
      if (error.code === 'changed') onStale()
    } finally { setBusy(false) }
  }

  const matching = people.assignees.filter(person => [person.login, person.name].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())))
  const own = people.assignees.find(person => person.login.toLowerCase() === ownLogin?.toLowerCase())
  return <div ref={picker} tabIndex={-1} className="co-pr-assignment" role="region" aria-label="Assign selected PRs">
    <WindowHead title="Assign" pulls={pulls} />
    <SearchField className="co-person-search" label="Find a person" value={query} onChange={setQuery} disabled={busy} />
    {people.loading ? <Skeleton rows={3} label="Loading people" /> : null}
    <div className="co-person-list">
      {own && !query ? <PersonOption label="Assign to me" login={own.login} ariaLabel="Assign to me" disabled={busy || !people.can_assign} onPick={assign} /> : null}
      {matching.filter(person => query || person.login !== own?.login).map(person => <PersonOption key={person.login} label={person.name || person.login} login={person.login} hint={person.name ? person.login : ''} ariaLabel={`Assign to ${person.login}`} disabled={busy || !people.can_assign} onPick={assign} />)}
    </div>
    {!people.loading && !matching.length ? <p>No matching people in the loaded results.</p> : null}
    {busy ? <p role="status"><Shine>Assigning…</Shine></p> : null}
    {people.next_page ? <button className="co-btn" disabled={busy || people.loading} onClick={() => load(people.next_page)}>Load more people</button> : null}
    {outcomes.filter(result => !result.ok).map(result => <p key={result.key} role="alert" className="co-run-error">{result.key}: {result.error}</p>)}
    {outcomes.some(result => result.ok) ? <p role="status">{outcomes.filter(result => result.ok).length} assigned. Only remaining PRs will be retried.</p> : null}
    {error ? <div className="co-alert" role="alert"><p className="co-alert-text">{error}</p><button className="co-btn" disabled={busy} onClick={() => load()}>Retry</button></div> : null}
  </div>
}

const NO_LIST = []

// The PR an action's window is about, with GitHub's word on whether it merges as it stands now: none while GitHub works that out.
function withMergeWord(pr, store) {
  const key = prKey(pr), held = store.get(key)
  if (held?.headRefOid !== pr.headRefOid) return pr
  return { ...pr, mergeable: store.isWorkingOut(key) ? 'UNKNOWN' : held.mergeable }
}

// `focusPull` is a navigation lease from a chat link: while it is held, that
// exact PR stays in view (even when closed or on a later page) and its detail
// is open. Leaving the detail or the project hands the lease back.
// A run opens beside its PR when it covers one; batches open under the header.
const runAnchor = run => run.items?.length === 1 ? `${run.items[0].repo.toLowerCase()}#${run.items[0].number}` : ''

// `scope` follows the project tabs: 'all' (every open PR), 'requests' (PRs that
// ask for the owner's review) or 'mine' (the saved agent reviews only).
// The review runs and the live Respond conversations are the app's one shared copy
// (`runs`, `respondChats`; index.jsx useDeskReviewRuns), kept fresh by the sync hub:
// this page holds no copy, timer or focus handler of its own. `onRunPatched(run)`
// shows the answer of an action here (a start, a stop, a verdict) in that copy, and
// `onRunsChanged` asks the hub to read it again, so every screen shows the change.
// `onReceipt(pr, receipt)` tells it what the owner did to a PR, once confirmed (receipt-change.js), beside
// what every screen already shows of it.
export function PullRequests({ appId, token, project, conn, capabilities: knownCapabilities = null, onChanged, runs = NO_LIST, respondChats = NO_LIST, responses = NO_LIST, runsError = '', onRunsChanged, onResponsesChanged, onRunPatched, records = [], onRecord, refreshKey, focusPull, focusRun, onFocusRelease, scope = 'all', onScope, onTotal, presentation = 'list', onOpenPage = null, onStartAgent = null, onRespondStarted = null, onOpenForReview = null, ignoredReviews = null, onIgnoreReview = null, onUndoIgnore = null, defaultAgent = null, onSetAutopilot = null, onReceipt = null }) {
  const repo = project?.canonical_repo || ''
  const publicRevision = records.filter(record => record.url).map(record => `${record.id}:${record.status}:${record.number}:${record.last_updated_pr_at || ''}`).sort().join('|')
  const task = useProjectTask()
  const focusKey = focusPull && conn.state === 'connected' && focusPull.repo?.toLowerCase() === repo.toLowerCase()
    ? `${focusPull.repo.toLowerCase()}#${focusPull.number}` : ''
  const focusRef = useRef(null)
  focusRef.current = focusKey ? { key: focusKey, nonce: focusPull.nonce, repo: focusPull.repo, number: focusPull.number, pr: focusPull.pr } : null
  const [focusError, setFocusError] = useState(null)
  // Three sources of the one "agent progress unavailable" note: an action's own
  // failure (cleared by the next action), a failed read of the runs (`runsError`,
  // cleared by the next read) and a failed read of the linked run (likewise).
  const [ownRunError, setOwnRunError] = useState('')
  const [linkedError, setLinkedError] = useState('')
  const runError = ownRunError || runsError || linkedError
  // What an action did that is not a failure, such as an approval whose merge did not carry on.
  const [runNotice, setRunNotice] = useState('')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const searchField = useRef(null)
  useEffect(() => { if (searchOpen) searchField.current?.focus() }, [searchOpen])
  const [opened, setOpened] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [selectionNotice, setSelectionNotice] = useState('')
  const openedRef = useRef(opened)
  openedRef.current = opened
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  // What this screen holds of the repository's list, so a read from anywhere (the background, Sync, another screen) keeps the PR
  // it is on and the PRs ticked, and the selection follows: a ticked PR whose version changed or that closed is no longer ticked.
  const held = useMemo(() => ({
    focus: () => focusRef.current?.key || '',
    opened: () => openedRef.current,
    selected: () => selectedRef.current,
    published: ({ before, after, announce }) => {
      const pinned = focusRef.current?.key || ''
      const removed = invalidatedSelection(selectedRef.current, pullsInView(before, pinned), pullsInView(after, pinned))
      if (removed.length) {
        selectedRef.current = new Set([...selectedRef.current].filter(key => !removed.includes(key)))
        setSelected(selectedRef.current)
      }
      if (removed.length || announce) setSelectionNotice(removed.length ? `Selection updated: ${removed.join(', ')} changed or is no longer open. Select its current version again if needed.` : '')
    },
  }), [])
  const { view, data, read, load, readFocus, restOn, pageOf, lists } = useRepositoryList({
    repo, token, connected: conn.state === 'connected', refreshKey, publicRevision, focusRef, held, onFocusError: setFocusError, presentation,
  })
  const pulls = pullsInView(view, focusKey)
  const detailPr = pulls.find(pr => prKey(pr) === opened)
  const detailSnapshot = detailPr ? pageOf(detailPr) : null
  const [assigning, setAssigning] = useState(null)
  // Address feedback has its own window: it starts an agent conversation, not a review run.
  const [addressing, setAddressing] = useState(null)
  // The ticked PRs of the open Review, fix and merge window.
  const [cycling, setCycling] = useState(null)
  // Post and Discard on a saved answer: the PR it is working on, and the failure the card of that PR shows.
  const [respondBusy, setRespondBusy] = useState('')
  const [respondFailure, setRespondFailure] = useState(null)
  // One of the owner's own actions (Open for review, Merge) waiting on its confirm sheet.
  const [acting, setActing] = useState(null)
  // Request review's sheet reads, as it opens, who can be asked: the repository's people and who already was asked.
  const [candidates, setCandidates] = useState(null)
  // The PRs a Request review over several already asked, so a retry after a partial failure skips them.
  const askedPulls = useRef(new Set())
  useEffect(() => {
    askedPulls.current = new Set()
    if (acting?.intent !== 'request_review') { setCandidates(null); return undefined }
    let alive = true
    async function read() {
      try {
        const [people, asked] = await Promise.all([loadReviewPeople(token, appId, acting.pr), acting.pulls ? null : loadPullReviewers(token, acting.pr)])
        if (alive) setCandidates({ people, pending: asked ? pendingReviewers(asked.reviewers) : [] })
      } catch (error) {
        if (alive) setCandidates({ error: error.message || 'Could not load the people. Try again.' })
      }
    }
    setCandidates({ loading: true })
    void read()
    return () => { alive = false }
  }, [acting?.intent, acting?.pr?.number, acting?.pr?.repository?.nameWithOwner])
  const [posting, setPosting] = useState(null)
  // A review's findings waiting on the owner's reason to set them aside.
  const [ignoring, setIgnoring] = useState(null)
  const [choice, setChoice] = useState(null)
  const [resolved, setResolved] = useState(null)
  // The platform's advertised workflows, remembered across launches.
  const [capabilities, setCapabilities, learnCapabilities] = useCapabilities(token, appId, conn.state === 'connected', knownCapabilities)
  // Where Möbius confirms the owner's sensitive taps on its own sheet (owner-grant.js), the writes below ask it first; elsewhere null.
  const shellConfirm = ownerConfirmOffered(capabilities) ? askOwner : null
  const [busy, setBusy] = useState(false)
  // The review start that has no answer yet: which window sent it (`opened`) and for which PRs (`name`). Only that window stays until the
  // review started or did not; one opened after it was let go says that an answer is still out.
  const [sent, setSent] = useState(null)
  const startingHere = !!sent && sent.opened === choice?.opened
  const starting = useHeldWindow(startingHere ? 'starting' : '')
  const reviewWindow = useRef('')
  reviewWindow.current = choice?.opened || ''
  const [reviewReadError, setReviewReadError] = useState('')
  const [error, setError] = useState('')
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  // A linked run older than the capped recent list is kept as its own exact
  // record: every refresh rereads it (observing an unsettled public outcome)
  // so a list refresh can never fall back to the navigation-time snapshot.
  const [linked, setLinked] = useState(null)
  const linkedRef = useRef(null)
  linkedRef.current = linked
  const runFocusRef = useRef(null)
  const runsRef = useRef(runs)
  runsRef.current = runs
  const runsChangedRef = useRef(onRunsChanged)
  runsChangedRef.current = onRunsChanged
  // One ordering boundary for the linked run's exact read: it applies only if
  // nothing newer was issued or confirmed since it began. A Stop advances it, a
  // newer read advances it, and exact reads also match their lease nonce, so an
  // older response can never overwrite a confirmed newer state.
  const linkedEpoch = useRef(0)
  const readLinked = useCallback(async list => {
    const epoch = ++linkedEpoch.current
    const current = () => alive.current && linkedEpoch.current === epoch
    const focus = runFocusRef.current
    if (!focus || list.some(run => run.id === focus.runId)) return
    const path = `review-runs/${encodeURIComponent(focus.runId)}`
    try {
      if (linkedRef.current && !runDetailsElsewhere(linkedRef.current) && awaitsGithub(linkedRef.current)) {
        // A run the core owns is reconciled there; its refusal is not an error.
        try { await collaborationRequest(token, appId, `${path}/observe`, {}) }
        catch (error) { if (!notOursToObserve(error)) throw error }
      }
      const exact = (await collaborationRequest(token, appId, path)).run
      if (current() && runFocusRef.current?.nonce === focus.nonce && exact) { setLinked(exact); setLinkedError('') }
    } catch (error) { if (current()) setLinkedError(`This run's latest status is unavailable: ${error.message}`) }
  }, [token, appId])
  // A Review tapped before the capabilities arrived opens on "Only me"; the draft default follows once they are known.
  useEffect(() => {
    const settled = settleDraftDefault(choice, capabilities)
    if (settled === choice) return
    setResolved(null)
    setChoice(settled)
  }, [capabilities, choice])
  // Opening a project's list or a PR page shows the runs as they are now, not as the last cadence read had them.
  useEffect(() => {
    if (conn.state === 'connected') void runsChangedRef.current?.()
  }, [conn.state, publicRevision, refreshKey])
  // An answer the chat has just posted left new commits, replies and a re-review request on GitHub: read the PR again, so this page
  // does not keep saying "Feedback to answer" beside a card that says Posted. Answers already posted when the page opened are history.
  const postedKey = responses.filter(entry => entry.result.state === 'posted').map(entry => entry.result.id).sort().join('|')
  const postedSeen = useRef(postedKey)
  useEffect(() => {
    if (postedKey === postedSeen.current) return
    postedSeen.current = postedKey
    void load()
    void onChanged?.()
  }, [postedKey, load, onChanged])
  // Which PRs this list shows, for the project page's saved public work. While the first read of the open PRs is pending that is not
  // known (null), so a saved open PR is not offered as Shared work only to move into its row a moment later. Only the first read waits:
  // a reload (Refresh, changed records) of a list that has been read, even an empty one, keeps its answer.
  const unread = conn.state === 'connected' && !read
  useEffect(() => {
    task?.setPublicKeys(unread ? null : new Set(view.inventory))
    return () => task?.setPublicKeys(null)
  }, [unread, view.inventory, task?.setPublicKeys])
  useEffect(() => {
    setFocusError(null)
    const focus = focusRef.current
    if (!focus) return
    setFilter('all'); setQuery('')
    void readFocus(focus)
  }, [focusKey, focusPull?.nonce, readFocus])
  // Open the destination once it is observed; hand the lease back when its
  // detail closes, another PR opens, or this project view unmounts.
  const focusOpened = useRef('')
  const focusRow = focusKey && view.rows.has(focusKey) && !view.rows.get(focusKey).pr.titlesOnly
  useEffect(() => {
    if (!focusRow || focusOpened.current === focusPull.nonce) return
    focusOpened.current = focusPull.nonce
    setOpened(focusKey)
    task?.open('task:detail')
  }, [focusRow, focusKey, focusPull?.nonce])
  // A run link opens that run's detail once runs are read, under the same lease.
  const runFocusId = focusRun?.runId && conn.state === 'connected' && focusRun.repo?.toLowerCase() === repo.toLowerCase() ? focusRun.runId : ''
  runFocusRef.current = runFocusId ? focusRun : null
  // The lease brings its exact read; it is kept and refreshed only while held.
  // An exact read lands only on the lease (nonce) it was issued for.
  useEffect(() => { setLinked(runFocusId && focusRun?.run?.id === runFocusId ? focusRun.run : null) }, [runFocusId, focusRun?.nonce])
  // The linked run is read again when the runs change, on Sync, and as often as the runs themselves are: a run that is not in their list
  // moves without the list changing.
  useEffect(() => { if (conn.state === 'connected' && runFocusId) void readLinked(runs) }, [runs, refreshKey, runFocusId, focusRun?.nonce, conn.state, readLinked])
  const hub = useSyncHub()
  const linkedRunning = !!linked && hasActiveReview([linked])
  useEffect(() => (hub && conn.state === 'connected' && runFocusId ? hub.every(() => readLinked(runsRef.current), linkedRunning ? SYNC_POLICY.runsLiveMs : SYNC_POLICY.runsIdleMs) : undefined), [hub, runFocusId, conn.state, linkedRunning, readLinked])
  const runOpened = useRef('')
  const runPresent = !!runFocusId && (runs.some(run => run.id === runFocusId) || linked?.id === runFocusId)
  useEffect(() => {
    if (!runPresent || runOpened.current === focusRun.nonce) return
    runOpened.current = focusRun.nonce
    task?.open(`task:run:${runFocusId}`)
  }, [runPresent, runFocusId, focusRun?.nonce])
  const runDetailOpen = !!runFocusId && runOpened.current === focusRun?.nonce && task?.activeId === `task:run:${runFocusId}`
  // The PR lease is held while the owner works on that PR: its detail, or a
  // review or run pane anchored to its row, or the window assigning it. Releasing earlier
  // would drop a later-page PR's row, and the pane rendered inside it.
  const activeRunId = task?.activeId?.startsWith('task:run:') ? task.activeId.slice('task:run:'.length) : ''
  const activeRun = activeRunId ? runs.find(run => run.id === activeRunId) || (linked?.id === activeRunId ? linked : null) : null
  const focusWorking = !!focusKey && focusOpened.current === focusPull?.nonce && (
    (task?.activeId === 'task:detail' && opened === focusKey)
    || (task?.activeId === 'task:review' && choice?.anchor === focusKey)
    || (task?.activeId === 'task:assign' && !!assigning?.some(pr => prKey(pr) === focusKey))
    || (activeRun && runAnchor(activeRun) === focusKey))
  const connected = conn.state === 'connected'
  const linkedHere = focusPull && focusPull.repo?.toLowerCase() === repo.toLowerCase() ? focusPull.nonce : ''
  useFocusLease({ nonce: linkedHere, held: focusWorking, connected, release: onFocusRelease })
  // A run link's lease is held while that run's detail is open.
  const runLinkedHere = focusRun?.runId && focusRun.repo?.toLowerCase() === repo.toLowerCase() ? focusRun.nonce : ''
  useFocusLease({ nonce: runLinkedHere, held: runDetailOpen, connected, release: onFocusRelease })
  // A PR of your own that GitHub lists beside the requests (a team of yours was asked) is no request to you.
  const requestedKeys = new Set((project?.reviewRequests || []).filter(pr => !isOwnPull(pr, conn.login)).map(prKey))
  // The Review requests tab lists what its badge counts: the requests that are your move (desk.js requestsWaiting, one list for both). A request the
  // repository's list has not read yet is shown from the review requests' own read, so a counted PR is never missing from the tab.
  const asked = requestsWaiting(project?.reviewRequests, conn.login, { runs, chats: respondChats, responses, ignored: ignoredReviews })
  const askedKeys = new Set(asked.map(prKey))
  const scoped = scope === 'requests'
    ? [...pulls.filter(pr => askedKeys.has(prKey(pr)) || prKey(pr) === focusKey), ...asked.filter(pr => !pulls.some(item => prKey(item) === prKey(pr)))]
    : matchingPulls(pulls, filter, conn.login)
  const visible = scope === 'mine' ? [] : scoped.filter(pr => !query.trim() || `${pr.number} ${pr.title} ${pr.author?.login || ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  // The All PRs tab shows this count; a chat link to a PR always lands on All PRs.
  const openTotal = data.loading && !pulls.length ? null : data.hasNextPage ? data.total || pulls.length : pulls.filter(isOpenPull).length
  useEffect(() => { onTotal?.(openTotal) }, [openTotal, onTotal])
  useEffect(() => { if (focusKey && scope !== 'all') onScope?.('all') }, [focusKey, focusPull?.nonce])
  const selectableVisible = visible.filter(pr => isOpenPull(pr) && !pr.titlesOnly)
  const selection = pulls.filter(pr => isOpenPull(pr) && selected.has(prKey(pr)))
  const detailVisible = visible.some(pr => prKey(pr) === opened)
  const focusRead = focusError && focusError.key === focusKey && focusError.nonce === focusPull?.nonce
    && focusError.issued >= (view.rows.get(focusKey)?.generation ?? -Infinity) ? focusError : null
  useEffect(() => {
    // Inline detail belongs to its visible row. When filtering or a successful
    // refresh removes that row, retire the task as well as its local identity;
    // clearing the filter must not silently reopen an orphaned action.
    if (task?.activeId === 'task:detail' && opened && !detailVisible) {
      setOpened('')
      task.close()
    }
  }, [opened, detailVisible, task?.activeId, task?.close])
  // A linked run is shown from its exact read while its lease is held, even
  // when it is older than the capped recent list; a refresh cannot evict it.
  const linkedRun = runFocusId && linked?.id === runFocusId && !runs.some(run => run.id === runFocusId) ? linked : null
  // Without one these are the very runs the Desk decides from, so a PR's decision is worked out once for both (pr-standing.js).
  const knownRuns = useMemo(() => (linkedRun ? [linkedRun, ...runs] : runs), [linkedRun, runs])
  if (conn.state !== 'connected' || !project || !repo) return null
  const relevantRuns = knownRuns.filter(run => !repo || run.items?.some(item => item.repo.toLowerCase() === repo.toLowerCase()))
  const statusFor = pr => reviewForPull(relevantRuns, pr)
  // Where each PR stands and what may happen next: the PR machine's decision.
  // The lists the Desk reads say which PRs GitHub lists as asking for your review; this screen's own reads do not, so a request that was made again
  // after your review of this version is marked here too (`requestedKeys`, above), and the row, the page and the Desk say the same.
  const standingOf = pr => standingFor({ pr: requestedKeys.has(prKey(pr)) ? asRequested(pr) : pr, login: conn.login, runs: knownRuns, chats: respondChats, responses, ignored: ignoredReviews })
  function inspect(pr) {
    // A PR whose review runs, or waits on you, opens on its Review tab.
    if (onOpenPage) { onOpenPage(pr, frameOf(standingOf(pr)) === 'idle' ? 'conversation' : 'review'); return }
    setOpened(prKey(pr))
    task?.open('task:detail')
  }
  // The Respond window opens with the whole saved review (address-feedback.js wholeSavedFindings).
  async function openRespond(source) {
    setReviewReadError('')
    let findings
    try {
      const status = statusFor(source)
      findings = await wholeSavedFindings(status, ignoredReviews, async id => (await collaborationRequest(token, appId, `review-runs/${encodeURIComponent(id)}`)).run, { answered: findingsAnswered(responses, source, status) })
    } catch { if (alive.current) setReviewReadError('The saved review could not be read just now, so Respond to feedback did not open. Try again.'); return }
    if (alive.current) setAddressing({ pr: { ...source, repository: { ...source.repository } }, findings, response: responseView(responses, source), answered: answeredFor(responses, source) })
  }
  // A launch or assignment opened from one PR stays beside that PR; a batch
  // opens under the list header. `anchor` is only placement, never scope.
  function choose(pulls, job, anchor = '') {
    if (job === 'respond') { setAssigning(null); void openRespond(pulls[0]); return }
    if (job === FIX_AND_MERGE) { setAssigning(null); setCycling(pulls); return }
    if (YOUR_INTENTS.has(job) || job === MERGE_OPTIONS || job === FOLLOW) {
      setAssigning(null)
      const record = recordsForPull(records, pulls[0])[0]
      // Möbius's own sheet is the one confirm; a personal draft opens through the app's own record, which only a Möbius that confirms publications covers. The tap on the
      // action is the whole press (oneTap) unless the owner is to choose first (how it lands, or who to ask, or how a PR is followed), which only this app's sheet offers.
      const viaShell = !!shellConfirm && (publishConfirmOffered(capabilities) || !(job === 'open_for_review' && isPersonalDraft(record)))
      setActing({ intent: job === MERGE_OPTIONS ? 'merge' : job, pr: { ...pulls[0], repository: { ...pulls[0].repository } }, record, viaShell, oneTap: viaShell && !CHOOSES_FIRST.has(job) })
      return
    }
    // Someone else's PR opens on "Draft for me" where this Möbius offers it; your own PRs only ever get the private check.
    const others = !pulls.every(pr => isOwnPull(pr, conn.login))
    const draftFirst = offersDraft(capabilities) && others
    const { mode, intent, options } = reviewIntent(job, draftFirst)
    setResolved(null)
    task?.open('task:review')
    setAssigning(null)
    setChoice({ pulls: pulls.map(pr => ({ ...pr, repository: { ...pr.repository } })), mode, intent, ...(options ? { options } : {}), ...(job === 'review' && !capabilities && others ? { draftPending: true } : {}), ...reviewHistory(pulls, job), ...(defaultAgent?.model ? { agent: defaultAgent } : {}), anchor, ...scopeFor(mode), opened: crypto.randomUUID(), request_id: crypto.randomUUID() })
    setError('')
  }
  // What the review window says about one PR's earlier review: the machine's own name for the action (Review again),
  // and which review it was when the PR has changed since.
  function reviewHistory(pulls, job) {
    if (pulls.length !== 1 || !['review', 'check_my_pr'].includes(job)) return {}
    const [pr] = pulls
    const title = standingOf(pr).actions.find(action => action.id === job)?.title
    const earlier = statusFor(pr) ? null : earlierReviewForPull(relevantRuns, pr)
    return { ...(title ? { title } : {}), ...(earlier ? { since: { head: earlier.item.head_sha, at: earlier.run.created_at } } : {}) }
  }
  async function start() {
    const { opened } = choice, name = choice.pulls.map(pr => `#${pr.number}`).join(', ')
    const stillOpen = () => reviewWindow.current === opened
    setSent({ opened, name }); setError(''); setReviewReadError('')
    try {
      if (!resolved) throw new Error('The selected workflow is still being checked. Try again shortly.')
      const pulls = await liveSelection(token, choice.pulls)
      const result = await collaborationRequest(token, appId, 'review-runs', reviewRunRequest({ ...choice, pulls, options:resolved.options, agent:resolved.agent, preview_sha256:resolved.preview.preview_sha256 }))
      onRunPatched?.(result.run)
      void onRunsChanged?.()
      if (stillOpen()) { closeReview(); setSelected(new Set()) }
    } catch (error) {
      // Once the owner has left the window the page says it. Only the platform's own refusal means that nothing started.
      if (stillOpen()) setError(error.message)
      else setReviewReadError(error.status < 500 && !error.unreadable ? `The review of ${name} did not start: ${error.message}` : `The review of ${name} may have started. Look at ${NAMES.agentRuns} before you start it again.`)
      if (error.code === 'changed') void load()
    }
    finally { setSent(null) }
  }
  // One owner action on a run: ask the platform, then show the run it returns
  // instead of any older read. Null when it failed (the error is shown). `confirmAs` names the
  // action Möbius's own sheet confirms first, for exactly this body: a cancel sends nothing, a refusal is shown.
  async function runAction(run, action, body = {}, confirmAs = null) {
    if (busy) return null
    setBusy(true); setOwnRunError(''); setRunNotice('')
    linkedEpoch.current++ // a linked read issued before the action cannot land after it
    try {
      const stopped = confirmAs && shellConfirm ? await shellConfirm(confirmAs, { run_id: run.id }, body) : null
      if (stopped?.error) { setOwnRunError(stopped.error); return null }
      if (stopped) return null
      const result = await collaborationRequest(token, appId, `review-runs/${encodeURIComponent(run.id)}/${action}`, body)
      linkedEpoch.current++
      if (linkedRef.current?.id === run.id) setLinked(result.run)
      onRunPatched?.(result.run)
      void onRunsChanged?.()
      return result
    } catch (error) { setOwnRunError(error.message); return null }
    finally { setBusy(false) }
  }
  const stopRun = run => runAction(run, 'stop')
  // Read-only: asks GitHub again whether a public action it never confirmed is there.
  const checkRun = run => runAction(run, 'observe')
  // The one way a confirmed action of the owner's reaches the screens: the PR shows it on all of them now, and the reads that follow confirm
  // it behind what is shown.
  const confirmed = (pr, receipt) => {
    lists.confirm(pr, receipt)
    // Who was asked, and what the owner's own review said, stand on the Review tab: it reads them at once and not after the list.
    if (ANSWERS_REVIEWERS.has(receipt?.state)) pullPage(lists, pr).again(['reviewers'])
    void onReceipt?.(pr, receipt)
  }
  // The owner's own submit or discard of one proposed verdict. The server
  // posts exactly the saved proposal, once; an agent can never do this.
  async function decideVerdict(run, item, proposal, decision, extra = {}) {
    const result = await runAction(run, 'verdict', { repo: item.repo, number: item.number, head_sha: item.head_sha, proposal_id: proposal.id, decision, ...extra }, 'verdict')
    if (result?.verdict?.state === 'posted') confirmed({ number: item.number, repository: { nameWithOwner: item.repo } },
      { state: 'posted', event: result.verdict.event || extra.event || proposal.event, head: proposal.head_sha || item.head_sha })
    // The approval itself went through: it is a notice, not an error, and says the one thing left to do.
    if (result?.merge_resumed === false) setRunNotice('Approved on GitHub. The merge did not continue by itself. Merge it yourself from Actions.')
  }
  // The owner's own Push or Don't push for fixes an agent prepared. The platform pushes exactly
  // that commit, once, and only if the branch has not moved; the agent never pushes by itself.
  const decideRepair = (run, item, attempt, decision) => runAction(run, 'repairs/decision', { repo: item.repo, number: item.number, head_sha: item.head_sha, attempt_id: attempt.id, decision }, 'repair')
  // The owner's own Post it anyway for a review the platform held back because the PR moved: it only saves the exact verdict
  // proposal (worded with the commit it covered); sending it is the ordinary confirmed submit above.
  const proposeHeld = ({ run, item }) => runAction(run, 'held-verdict', { repo: item.repo, number: item.number, head_sha: item.head_sha })
  function toggle(pr) {
    setSelected(old => { const next = new Set(old); const key = prKey(pr); next.has(key) ? next.delete(key) : next.add(key); return next })
  }
  // Request review over the PRs ticked in the list: one sheet, and each PR gets its own request.
  function requestReviewSelection(pulls = selection) {
    setAssigning(null)
    const copies = pulls.map(pr => ({ ...pr, repository: { ...pr.repository } }))
    setActing({ intent: 'request_review', pr: copies[0], pulls: copies.length > 1 ? copies : undefined, viaShell: !!shellConfirm })
  }
  function assignSelection(pulls = selection) {
    setChoice(null)
    setAssigning(pulls.map(pr => ({ ...pr, repository: { ...pr.repository } })))
    task?.open('task:assign')
  }
  // A stopped or failed run can be started again on the PRs' current versions;
  // the new launch is a fresh consent with its own model choice.
  // A retry reopens the same job by its machine name, so its window reads right for whose PR it is.
  const RETRY_JOBS = { author: { review_fix_merge: 'finish_it' }, reviewer: { review_fix_merge: 'take_over' } }
  const retryJob = (run, pr) => RETRY_JOBS[standingOf(pr).role]?.[run.mode] || (standingOf(pr).role === 'author' ? 'check_my_pr' : 'review')
  const retryPulls = run => (run.items || []).map(item => pulls.find(pr => prKey(pr) === `${item.repo.toLowerCase()}#${item.number}`)).filter(pr => pr && isOpenPull(pr) && !pr.titlesOnly)
  // Post and Discard act on the answer on screen, one at a time. Either way the saved answers and the runs are read again: an approval
  // may be written even when the chat could not be told, and the card must say where things stand. The card stays busy until the
  // refreshed answers are on screen (for at most REFRESH_WAIT_MS), so Post cannot be pressed again while the old state still shows.
  async function answerAction(pr, act) {
    const key = prKey(pr)
    setRespondBusy(key)
    setRespondFailure(null)
    const outcome = await act().catch(() => ({ ok: false, error: 'This did not go through. Try again.' }))
    if (!alive.current) return
    if (!outcome.ok) setRespondFailure({ key, message: outcome.error })
    void onRunsChanged?.()
    await Promise.race([Promise.resolve(onResponsesChanged?.()), new Promise(resolve => setTimeout(resolve, REFRESH_WAIT_MS))])
    if (alive.current) setRespondBusy('')
  }
  // What a PR's Review tab needs: the run's own actions and whether you wrote the PR.
  const reviewProps = pr => {
    const run = statusFor(pr)?.run
    const earlier = run ? null : earlierReviewForPull(relevantRuns, pr)
    // The run whose outcome a check reads: the current one, or the earlier held review this card is about when no current run exists.
    const observed = run || earlier?.run
    const answer = responseView(responses, pr)
    return {
      token, appId, own: isOwnPull(pr, conn.login), standing: standingOf(pr), respondChat: respondChatOf(respondChats, pr), earlier, busy, error: runError, pulls, listState: data,
      ignored: ignoredReviews,
      canPost: capabilities?.post_findings_now === true,
      onPost: ({ run: postRun, item }) => setPosting({ pr, run: postRun, item, own: isOwnPull(pr, conn.login) }),
      onStart: job => choose([pr], job, prKey(pr)),
      onFix: onStartAgent ? () => choose([pr], 'respond', prKey(pr)) : undefined,
      response: answer,
      ownerGrant: ownerConfirmOffered(capabilities),
      respondBusy: respondBusy === prKey(pr),
      respondError: respondFailure?.key === prKey(pr) ? respondFailure.message : '',
      onPostResponse: answer && (again => answerAction(pr, () => approveResponse({ slug: answer.slug, digest: answer.result.digest, pr, chat: respondChatOf(respondChats, pr), token, capabilities, again }))),
      onDiscardResponse: answer && (() => answerAction(pr, () => discardResponse({ slug: answer.slug, digest: answer.result.digest }))),
      onWithdrawResponse: answer && (() => answerAction(pr, () => withdrawResponse({ slug: answer.slug, digest: answer.result.digest }))),
      // The picks are saved and the conversation that asked is told once to continue (respond-flow.js); nothing goes to GitHub.
      onContinueChoices: answer && onStartAgent && (({ picks = null, again = false }) => answerAction(pr, () => continueResponse({ slug: answer.slug, digest: answer.result.digest, picks, again, pr, chat: respondChatOf(respondChats, pr), appId, send: action => sendPicks(pr, action) }))),
      onRespondAgain: onStartAgent ? () => choose([pr], 'respond', prKey(pr)) : undefined,
      onIgnore: onIgnoreReview ? item => setIgnoring({ pr, item }) : undefined,
      onUndoIgnore: onUndoIgnore || undefined,
      onStop: run ? () => stopRun(run) : undefined,
      onRetry: run ? () => choose(retryPulls(run), retryJob(run, pr), runAnchor(run)) : undefined,
      onVerdict: observed ? (item, proposal, decision, extra) => decideVerdict(observed, item, proposal, decision, extra) : undefined,
      onHeld: earlier ? () => proposeHeld(earlier) : undefined,
      onRepair: run && capabilities?.push_approval === true ? (item, attempt, decision) => decideRepair(run, item, attempt, decision) : undefined,
      onCheck: observed && !runDetailsElsewhere(observed) ? () => checkRun(observed) : undefined,
    }
  }
  const runPane = run => <TaskPane key={run.id} dock={false} id={`task:run:${run.id}`}>
      <RunDetail token={token} appId={appId} run={run} pulls={pulls} listState={data} busy={busy} error={runError}
        onStop={() => stopRun(run)} onVerdict={(item, proposal, decision, extra) => decideVerdict(run, item, proposal, decision, extra)} onRepair={capabilities?.push_approval === true ? (item, attempt, decision) => decideRepair(run, item, attempt, decision) : null} onCheck={() => checkRun(run)} retryPulls={retryPulls(run)} onRetry={retry => choose(retry, retry[0] ? retryJob(run, retry[0]) : 'review', runAnchor(run))}
        updater={projectUpdater(project)} />
    </TaskPane>
  const closeReview = () => { setChoice(null); task?.close() }
  const reviewDialog = task?.activeId === 'task:review' && choice ? <ReviewDialog onClose={() => { if (!starting.held) closeReview() }}><ReviewConfirmation appId={appId} token={token} ownLogin={conn.login} defaultAgent={defaultAgent} bindCurrentTarget onResolved={value => { setResolved(value); if (value?.capabilities) setCapabilities(value.capabilities) }} disabled={!resolved || busy || !!sent} onOptionsChange={options => { setResolved(null); setChoice(old => ({ ...old, options, request_id:crypto.randomUUID() })) }} onAgentChange={agent => { setResolved(null); setChoice(old => ({ ...old, agent, request_id:crypto.randomUUID() })) }} choice={choice} busy={startingHere} unanswered={sent && (starting.overdue || !startingHere) ? sent.name : ''} error={error} onConfirm={start} onCancel={closeReview} onModeChange={mode => { setError(''); setResolved(null); setChoice(old => ({ ...old, mode, confirmation_scope: undefined, ...scopeFor(mode), request_id: crypto.randomUUID() })) }} onReasonChange={takeover_reason => setChoice(old => ({ ...old, takeover_reason }))} capabilities={capabilities} /></ReviewDialog> : null
  // A started Respond conversation holds its PR from now on: every screen shows it at work (and the old answer's Post held back)
  // at once, instead of after the next read of the runs.
  async function startRespond(pr, action) {
    // The agent's brief names the PR's head and branch: it starts from the PR as GitHub has it now, not from the row.
    const stale = await staleOutcome([pr])
    if (stale) return { ok: false, error: stale.error }
    const started = await onStartAgent(action)
    if (started?.ok && started.chatId) onRespondStarted?.({ repo: pr.repository.nameWithOwner.toLowerCase(), number: pr.number, chat_id: started.chatId })
    return started
  }
  // The owner's picks go to the conversation that asked: from then on every screen shows it at work, as after a second pass.
  async function sendPicks(pr, action) {
    const sent = await onStartAgent(action)
    if (sent?.ok && sent.chatId) onRespondStarted?.({ repo: pr.repository.nameWithOwner.toLowerCase(), number: pr.number, chat_id: sent.chatId })
    return sent
  }
  const cycleDialog = cycling ? <FixAndMerge pulls={cycling} decisions={cycling.map(standingOf)} capabilities={capabilities} onClose={() => setCycling(null)} onOpened={() => { setCycling(null); setSelected(new Set()) }} /> : null
  const addressDialog = addressing && onStartAgent ? <ReviewDialog onClose={() => setAddressing(null)}><AddressFeedbackWindow pr={addressing.pr} findings={addressing.findings} response={addressing.response} answered={addressing.answered} token={token} appId={appId} defaultAgent={defaultAgent} ownerGrant={ownerConfirmOffered(capabilities)} onStart={action => startRespond(addressing.pr, action)} onClose={() => setAddressing(null)} /></ReviewDialog> : null
  const closeIgnore = () => setIgnoring(null)
  // A posted review changes what the run shows (a link to it, and whose turn it is), so the runs are read again.
  const refreshRuns = () => onRunsChanged?.()
  const closePost = () => setPosting(null)
  // The posted findings are a review of the PR, which answers a request for it.
  const findingsPosted = outcome => {
    void refreshRuns()
    if (outcome?.ok) confirmed(posting.pr, { ...outcome, event: 'COMMENT', head: posting.item.head_sha })
  }
  const postDialog = posting ? <PostFindings pr={posting.pr} run={posting.run} item={posting.item} own={posting.own} token={token} appId={appId} shellConfirm={shellConfirm} onDone={findingsPosted} onClose={closePost} /> : null
  const ignoreDialog = ignoring ? <ReviewDialog onClose={closeIgnore}><IgnoreReview pr={ignoring.pr} onPick={reason => { onIgnoreReview(ignoring.item, reason); closeIgnore() }} onClose={closeIgnore} /></ReviewDialog> : null
  // Whom a request asked is the sheet's to say: the platform's receipt names the PR only.
  const asking = async (people, request) => ({ ...await request, people })
  // Each of your own actions runs the app's one guarded handler for it.
  const actionHandlers = {
    // A draft this app sent is marked ready through its saved record; any other draft of yours, by the platform's own action.
    open_for_review: ({ pr, record, shell }) => isPersonalDraft(record) ? (onOpenForReview ? onOpenForReview(record, { onAsking: asking => asking ? shell?.onAsking?.() : shell?.onConfirmed?.() }) : { error: 'Opening for review is not available here.' }) : pullAction(token, appId, pr, 'ready', {}, shell),
    merge: ({ pr, choice, shell }) => mergePull(token, appId, pr, { method: methodToSend(pr.repository, choice), ...shell }),
    back_to_draft: ({ pr, shell }) => pullAction(token, appId, pr, 'draft', {}, shell),
    close: ({ pr, shell }) => pullAction(token, appId, pr, 'close', {}, shell),
    request_review: ({ pr, pulls, people, shell }) => pulls
      ? requestReviewMany(token, appId, pulls, people, { approvedBy: item => standingOf(item).approvedBy, done: askedPulls.current, shell, onAsked: confirmed })
      : asking(people, pullAction(token, appId, pr, 'request-review', { reviewers: people }, shell)),
    ask_rereview: ({ pr, people, shell }) => asking(people, pullAction(token, appId, pr, 'request-reviewers', { reviewers: people }, shell)),
    // The note is the one the sheet showed for the ticked people, so it is posted exactly as it was read.
    ask_approval: ({ pr, people, note, shell }) => pullAction(token, appId, pr, 'ask-approval', { people, note }, shell),
    // The PR is named in the record's own spelling: the record was matched to this PR without regard to letter case, and the
    // platform compares the name exactly.
    [FOLLOW]: ({ pr, record, choice, shell }) => {
      const change = followChange(record, choice)
      return onSetAutopilot(record, change.enabled, { pushMode: change.pushMode, repo: record.plan?.repo || record.repo, number: pr.number, head: pr.headRefOid, ...shell })
    },
  }
  // What the owner confirms acts on the PR as GitHub has it at that moment, never on the list's last-known copy: a PR that
  // changed since the list showed it (a push, a draft, closed) is refused, and the list is read again.
  async function staleOutcome(pulls) {
    try { await liveSelection(token, pulls, lists.pulls) } catch (error) {
      if (error.code === 'changed') void load()
      return { error: error.message }
    }
    return null
  }
  const closeAction = () => setActing(null)
  // A merge changes the list (the PR leaves it), so it reads again once done. A write GitHub may have
  // taken reads it again too, and the sheet waits for that read before it lets the owner back to the list.
  const readAgain = () => Promise.allSettled([load(), onChanged?.()])
  const actionDialog = acting ? <ActionConfirm pr={acting.pr} pulls={acting.pulls} copy={ACTION_COPY[acting.intent](withMergeWord(acting.pr, lists.pulls), { status: statusFor(acting.pr), ignored: ignoredReviews, standing: standingOf(acting.pr), candidates, pulls: acting.pulls, record: acting.record, capabilities })} onConfirm={async ({ choice, people, note, onAsking, onConfirmed }) => (await staleOutcome(acting.pulls || [acting.pr])) || actionHandlers[acting.intent]({ ...acting, choice, people, note, shell: { shellConfirm, onAsking, onConfirmed } })} onDone={outcome => { if (!acting.pulls) confirmed(acting.pr, outcome); if (acting.intent !== FOLLOW && (acting.intent !== 'open_for_review' || !isPersonalDraft(acting.record))) void readAgain() }} onUnconfirmed={readAgain} onClose={closeAction} viaShell={acting.viaShell} autoConfirm={acting.oneTap} /> : null
  const assignPane = <TaskPane id="task:assign">{assigning ? <AssigneePicker key={assigning.map(prKey).join(',')} pulls={assigning} appId={appId} token={token} store={lists.pulls} ownLogin={conn.login} shellConfirm={publishConfirm(capabilities, learnCapabilities)} onStale={() => void load()} onClose={() => { setAssigning(null); task?.close() }} onAssigned={(login, assigned) => {
      assigned.forEach(pr => confirmed(pr, { state: 'assigned', login }))
      void onChanged?.()
    }} /> : null}</TaskPane>
  const visibleKeys = new Set(visible.map(prKey))
  const openRun = run => task?.open(`task:run:${run.id}`)
  // Saved reviews compare with the loaded PRs, so a failed read shows on every tab.
  const loadError = data.error ? <div className="co-alert" role="alert"><strong>Couldn’t load pull requests</strong><p className="co-alert-text">{data.error}</p><button className="co-btn" disabled={data.loading || data.updating} onClick={() => { void load(); void onRunsChanged?.() }}>Try again</button></div> : null
  if (scope === 'edits' || scope === 'prepared') return null
  const runNotes = <>
    {runNotice ? <p className="co-pr-note" role="status">{runNotice}</p> : null}
    {runError ? <p className="co-pr-note" role="status">Agent progress unavailable: {runError}</p> : null}
    {reviewReadError ? <p className="co-pr-note" role="alert">{reviewReadError}</p> : null}
  </>
  if (scope === 'mine') return <section className="co-public-work is-mine" aria-label={NAMES.agentRuns}>
    {runNotes}
    {loadError}
    {relevantRuns.map(runPane)}
    {reviewDialog}
    {addressDialog}
    {actionDialog}
    {ignoreDialog}
    {postDialog}
    <AgentReviewHistory runs={relevantRuns} pulls={pulls} listState={data} onOpen={openRun} />
  </section>
  if (presentation === 'page') {
    return <section className="co-public-work is-page" aria-label="Pull request">
      {focusRead ? <div className="co-alert" role="alert"><strong>Could not read that pull request</strong><p className="co-alert-text">{focusRead.message}</p><button className="co-btn" onClick={() => { setFocusError(null); void readFocus(focusRef.current) }}>Try again</button></div> : null}
      {runNotes}
      {loadError}
      {assignPane}
      {/* The saved agent-review record never leads the page: its outcome shows
          as the flag under the description, and My work keeps the full run. */}
      {detailPr ? (
        // The detail is the page itself, not a swappable pane: the review
        // and assignment windows open over it.
        <PullRequestDetail key={prKey(detailPr)} cacheStore={detailSnapshot} pr={detailPr} token={token} appId={appId} initialTab={focusPull?.tab === 'review' ? 'review' : 'conversation'} review={reviewProps(detailPr)} onReview={mode => choose([detailPr], mode, opened || prKey(detailPr))} onAssign={() => assignSelection([detailPr])} onRefresh={() => load()} readOnly={!isOpenPull(detailPr)} canAssign={mayAssign(detailPr.repository.viewerPermission)} status={statusFor(detailPr)} onProgress={null} record={recordsForPull(records, detailPr)[0]} capabilities={capabilities} onSetAutopilot={onSetAutopilot} onRecord={onRecord} provenance={pullConversations(records, relevantRuns, detailPr, respondChats)} />
      ) : focusRead || (data.error && !focusKey) ? null : data.loading || focusKey ? <Skeleton rows={4} label="Loading the pull request" /> : <p className="co-pr-note" role="status">This pull request is not in the open list. It may be closed. {NAMES.sync} to check.</p>}
      {/* A desk row (its Fix these findings, a swipe to its next step, Ask again) opens the PR straight into the window or sheet of the job
          it names. One of your own sheets waits for what this Möbius can do, which it learns a moment after the page opens. */}
      {focusPull?.intent && onStartAgent ? <RunOnce ready={!!detailPr && (!!capabilities || !YOUR_INTENTS.has(focusPull.intent))} nonce={focusPull.nonce} run={() => choose([detailPr], focusPull.intent, prKey(detailPr))} /> : null}
      {reviewDialog}
    {addressDialog}
    {actionDialog}
    {ignoreDialog}
    {postDialog}
    </section>
  }
  return <section className="co-public-work" aria-label="Pull requests">
    <div className={'co-pr-list-controls' + (searchOpen ? ' is-searching' : '')}>
      <SearchField className="co-pr-search" label="Find a pull request" placeholder="Search pull requests" value={query} onChange={setQuery} inputRef={searchField} />
      <button type="button" className="co-btn co-btn-quiet co-btn-icon co-pr-search-toggle" aria-label={query ? `Search PRs: ${query}` : 'Search pull requests'} aria-expanded={searchOpen} onClick={() => setSearchOpen(value => !value)}><Icon name="search" size={18} /></button>
    </div>
    {scope === 'all' ? <FilterLine label="Filter pull requests" items={FILTERS.map(([key, label]) => ({
      key, label, count: key !== 'all' && !data.hasNextPage && !data.loading && !data.partial ? matchingPulls(pulls.filter(isOpenPull), key, conn.login).length : null,
    }))} active={filter} onPick={setFilter} /> : null}
    {selectionNotice ? <p className="co-pr-note" role="status">{selectionNotice}</p> : null}
    {focusRead ? <p className="co-pr-note" role="alert">Could not read that pull request: {focusRead.message}{focusRow ? ' Showing the previous snapshot.' : ''}</p> : null}
    {runNotes}
    {loadError}
    <div className={'co-pr-box' + (selection.length ? ' has-selection' : '')}>
    <SelectionTray selection={selection} decisions={selection.map(standingOf)} capabilities={capabilities} onRequestReview={() => requestReviewSelection(selection)} visible={selectableVisible} shown={data.hasNextPage ? data.total || visible.length : visible.length} loading={data.loading} busy={busy} onClear={() => setSelected(new Set())} onSelectVisible={() => setSelected(old => { const next = new Set(old); const all = selectableVisible.every(pr => next.has(prKey(pr))); selectableVisible.forEach(pr => all ? next.delete(prKey(pr)) : next.add(prKey(pr))); return next })} onReview={choose} onAssign={() => assignSelection()} />
    {assignPane}
    {relevantRuns.filter(run => !visibleKeys.has(runAnchor(run))).map(runPane)}
    {data.loading && !pulls.length ? <Skeleton rows={6} label="Loading pull requests" /> : null}
    {!data.loading && !data.error && !visible.length ? (data.partial && filter !== 'all' ? <p className="co-pr-note" role="status">The details of these pull requests are still arriving.</p> : <EmptyPulls scope={scope} filter={filter} query={query} hasNextPage={data.hasNextPage} waiting={askedKeys.size} />) : null}
    <div className="co-pr-list">{visible.map(pr => {
      const key = prKey(pr)
      // A row that holds only its titles shows what it knows (who, when, GitHub's review decision) and offers nothing that needs
      // more than that: its checks, labels, reviewers and actions arrive in the same row.
      const whole = !pr.titlesOnly
      const status = whole ? statusFor(pr) : null
      const standing = whole ? standingOf(pr) : null
      const frame = standing ? frameOf(standing) : 'idle'
      const chips = listChips(pr, standing, requestedKeys.has(key))
      // A run that broke off offers its way out in the row.
      const rerun = standing?.state === 'stalled' ? rowStep(standing, { capabilities }) : null
      const assignees = pr.assignees?.nodes || []
      const comments = conversationCount(pr)
      const open = isOpenPull(pr)
      const requestOffer = open && whole ? requestReviewButton(standing, { capabilities }) : null
      return <ReviewFrame key={key} state={frame} inset={4} radius={10} look="wave"><article className={'co-pr-row' + (selected.has(key) ? ' is-selected' : '') + (focusKey === key ? ' is-highlighted' : '')} data-pr={key} onPointerEnter={() => restOn(pr)} onPointerLeave={() => restOn(null)}>
        <label className="co-pr-select"><input type="checkbox" checked={open && selected.has(key)} disabled={!open || !whole} onChange={() => toggle(pr)} aria-label={`Select ${pr.repository.nameWithOwner} #${pr.number}`} /></label>
        <PullStateIcon pr={pr} />
        <div className="co-pr-content">
          <div className="co-pr-headline">
            <button className="co-pr-open" aria-expanded={task?.activeId === 'task:detail' && opened === key} disabled={!whole && !onOpenPage} onClick={() => {
              if (window.getSelection?.()?.toString().trim()) return
              inspect(pr)
            }}>
              <span className="co-pr-title">{pr.title}</span>
            </button>
          </div>
          <div className="co-row-facts">
            <span><DotLine parts={[`#${pr.number}`, whoOf(pr.author?.login, conn.login) || 'Contributor', <TimeAgo value={pr.createdAt} short />]} /></span>
            <ChecksBadge pr={pr} />
            <ChangeTotal pr={pr} />
            <RowStatus chips={chips} />
            <PullLabels pr={pr} />
          </div>
        </div>
        <div className="co-pr-aside">
          <RowProblem chips={chips} />
          {rerun
            ? <button className="co-btn co-btn-quiet co-pr-assign" disabled={busy} onClick={() => choose([pr], rerun.intent, key)} aria-label={`${rerun.title}: PR ${pr.number}`}>{rerun.title}</button>
            : open && requestOffer && !requestOffer.off
            ? <>
              {assignees.length ? <span className="co-gh-avatars" title={`Assigned to ${assignees.map(user => user.login).join(', ')}`}>{assignees.slice(0, 3).map(user => <Avatar key={user.login} login={user.login} />)}</span> : null}
              <button className="co-btn co-btn-quiet co-pr-assign co-pr-request is-quiet" onClick={() => requestReviewSelection([pr])} aria-label={`Request review on PR ${pr.number}`}><Icon name="plus" size={15} /><span>Request review</span></button>
            </>
            : open && whole && mayAssign(pr.repository.viewerPermission)
            ? <button className={'co-btn co-btn-quiet co-pr-assign' + (assignees.length ? '' : ' is-quiet')} onClick={() => assignSelection([pr])} aria-label={assignees.length ? `Assigned to ${assignees.map(user => user.login).join(', ')}. Change assignment for PR ${pr.number}` : `Assign PR ${pr.number}`} title={assignees.length ? assignees.map(user => user.login).join(', ') : undefined}>{assignees.length ? <span className="co-gh-avatars">{assignees.slice(0, 3).map(user => <Avatar key={user.login} login={user.login} />)}</span> : <><Icon name="person" size={15} /><span>Assign</span></>}</button>
            : assignees.length ? <span className="co-gh-avatars" title={assignees.map(user => user.login).join(', ')}>{assignees.slice(0, 3).map(user => <Avatar key={user.login} login={user.login} />)}</span> : null}
          {/* Last before Actions, so the count holds one place down the list whichever button a row offers before it. */}
          {comments ? <span className="co-pr-comments" title={`${comments} in the conversation: comments and reviews`}><Icon name="comment" size={16} />{comments}</span> : null}
          {open && whole ? <ActionsMenu pulls={[pr]} decisions={[standing]} record={recordsForPull(records, pr)[0]} capabilities={capabilities} disabled={busy} onChoose={mode => choose([pr], mode, key)} ariaLabel={`Choose an action for PR ${pr.number}`} /> : null}
        </div>
        {relevantRuns.filter(run => runAnchor(run) === key).map(runPane)}
        {opened === key ? <TaskPane id="task:detail" dock={false}>{detailPr ? <PullRequestDetail key={prKey(detailPr)} cacheStore={detailSnapshot} pr={detailPr} token={token} appId={appId} review={reviewProps(detailPr)} onReview={mode => choose([detailPr], mode, key)} onAssign={() => assignSelection([detailPr])} onRefresh={() => load()} readOnly={!isOpenPull(detailPr)} canAssign={mayAssign(detailPr.repository.viewerPermission)} status={statusFor(detailPr)} onProgress={() => task?.open(`task:run:${statusFor(detailPr)?.run.id}`)} record={recordsForPull(records, detailPr)[0]} capabilities={capabilities} onSetAutopilot={onSetAutopilot} onRecord={onRecord} provenance={pullConversations(records, relevantRuns, detailPr, respondChats)} /> : <p>This pull request is no longer in the current list. Refresh to see its latest status.</p>}</TaskPane> : null}
      </article></ReviewFrame>
    })}</div>
    </div>
    {data.hasNextPage ? <button className="co-btn" disabled={data.loading || data.updating} onClick={() => load(data.endCursor)}>Load more PRs</button> : null}
    {reviewDialog}
    {cycleDialog}
    {addressDialog}
    {actionDialog}
    {ignoreDialog}
    {postDialog}
  </section>
}
