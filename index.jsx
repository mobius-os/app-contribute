// Contribute — thin app shell. The module tree is declared in mobius.json's
// source_files; the multi-file installer fetches each path and Rolldown bundles
// from this entry, resolving the relative imports below at compile time.
//
//   theme.js    — the single app stylesheet (CSS)
//   domain.js   — pure logic: grouping, counts, the batched live-refresh query
//   contribution-policy.js — target-aware personal GitHub / Möbius bot routing
//   storage.js  — the window.mobius.storage ledger layer (+ offline cache,
//                 the full-diff read, and the Dismiss CAS flip)
//   api.js      — same-origin /api/github/* transport
//   github-connection.js — open Settings at GitHub
//   ui/*.jsx    — one React component per file (owned copies, not shared imports)
//
// Only App lives here: it owns ledger + connection state, runs the best-effort
// live refresh, wires the review flow (Send calls the platform's direct PR
// submit endpoint; Feedback returns to the source chat; Dismiss CAS-abandons),
// and composes header, tiles, connection card, feed.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CSS } from './theme.js'
import {
  attachSourceProjects,
  localChangeSentence,
  localChangeSummary,
  proposalSourceCommits,
  recordsForProject,
} from './source-map.js'
import {
  applyLiveStates,
  buildRefreshQuery,
  isSubmissionResolutionSettled,
  mergeRecordUpdates,
  reconcileLedgerSnapshot,
  resolveUncertainSubmission,
  summarizeSubmissionResolutions,
  syncSetupCompletion,
  upsertRecord,
} from './domain.js'
import { contributionActionScope, contributionApprovalIsCurrent, contributionPhaseApprovalIsCurrent, contributionReviewTargetFromIntent, focusedContributionNavigationReady, focusedContributionReady, indexReviewStatus, qualityReviewFor } from './review.js'
import { buildContributionRun, findRunItemByRecord, keepPlaces } from './run.js'
import { stackPublicationRecords } from './stack.js'
import { deliverCycleMessage } from './cycle-delivery.js'
import { DEFAULT_STAGE, stageOf } from './publication-stage.js'
import { abandonPrepared, cacheFeed, cacheSourceSnapshot, dismissProjectRun, loadAppSettings, loadCachedFeed, loadCachedSourceSnapshot, loadSavedFeedStamp, loadContributionRecord, loadFreshContributionRecord, loadFreshContributionRecords, loadCycleState, isCurrentRecord, loadFullDiff, loadLedger, restoreAbandoned, settleHeld, settleSetting, updateAppSettings } from './storage.js'
import { SYNC_POLICY, createSyncHub, onShownAgain } from './refresh.js'
import { settledPulls, slimReviewRow } from './desk-copy.js'
import { useDeskCopySave, useSavedDeskCopy } from './ui/useDeskCopy.js'
import { checkUpstream } from './upstream-check.js'
import { fetchIncomingReviews } from './list-reads.js'
import { DESK_LAST_LOOKED_KEY, agentRunsWaiting, deskCounts, incomingCutOf, deskPullRefs, projectNeedsCount, requestsWaiting, settleReviewRequest, withReadPulls } from './desk.js'
import { reviewsOfPr, withIgnoreNote, withoutIgnoreNote } from './collaboration.js'
import { recordsForPull } from './provenance.js'
import { baseIsDefaultOf, writePullReceipt } from './pull-receipt.js'
import { followAfterSend, followAtSend } from './follow-note.js'
import { sharedPublicationObserver } from './publication-observer.js'
import {
  contributionPathDecision,
  contributionStackDecision,
} from './contribution-policy.js'
import {
  searchCutOf,
  fetchGithubStatus,
  githubRemainingPoints,
  fetchLiveStates,
  fetchMobiusContributionStatus,
  fetchContributionScreenshot,
  fetchStoredScreenshot,
  fetchReviewStatus,
  fetchSourceDiff,
  fetchSourceStatus,
  markContributionReady,
  setAutopilot,
  submitContribution,
  submitContributionViaMobius,
  submitContributionStack,
  updateContribution,
  updateContributionStack,
  withdrawMobiusContribution,
} from './api.js'
import { SettingsButton, SettingsWindow } from './ui/ConnectionCard.jsx'
import { openAgentConversation } from './ui/BatchAction.jsx'
import { ContributionRun } from './ui/Feed.jsx'
import { ScreenshotLoaderContext } from './ui/useScreenshots.js'
import { Icon } from './ui/Icons.jsx'
import { SourceMap } from './ui/SourceMap.jsx'
import { SyncHubContext, useDeskReviewRuns, useReviewList } from './ui/useReviewList.js'
import { useProjectRuns } from './ui/useProjectRuns.js'
import { useLedgerChanges } from './ui/useLedgerChanges.js'
import { createLedgerLooks } from './ledger-changes.js'
import { RepositoryListsContext } from './ui/useRepositoryList.js'
import { useBackgroundLists, usePagesAhead } from './ui/useBackgroundLists.js'
import { createRepositoryLists } from './repository-lists.js'
import { AlwaysLoad } from './ui/AlwaysLoad.jsx'
import { useRespondResults } from './ui/useRespondResults.js'
import { SyncNote, SYNC_NOTE_ID } from './ui/GithubParts.jsx'
import { syncFacts } from './sync-summary.js'
import { useDeskSync } from './ui/useDeskSync.js'
import { ProjectEdits } from './ui/ProjectEdits.jsx'
import { NAMES } from './names.js'
import { BootProgress } from './ui/BootProgress.jsx'
import { RepositoryPicker } from './ui/RepositoryPicker.jsx'
import { ReviewSelection } from './ui/ReviewSelection.jsx'
import { reviewSelectionIdFromIntent } from './review-selection.js'
import { FOLLOWED_REPOSITORIES, PINNED_REPOSITORIES, followedRepositories, pinChoices, pinnedRepositories, setRepositoryPinned } from './repositories.js'
import { ProjectControls } from './ui/ProjectControls.jsx'
import { PullRequests } from './ui/PullRequests.jsx'
import { collaborationRequest, discoverRepositories, discoverRepository, repositoryName } from './collaboration.js'
import { chatBlockTarget, validRecordId } from './chat-blocks.js'
import { InlineBlockSession } from './ui/InlineBlockSession.jsx'
import { reviewAddressFor, writeBindingRefusal } from './send-readiness.js'
import { Shine, Words } from './ui/Shine.jsx'
import { RowArrivalContext, useDeskPainted } from './ui/DeskRow.jsx'
import { useCapabilities } from './ui/useCapabilities.js'

// What a setting that could not be saved says: the words of a failed pin (ui/AlwaysLoad.jsx).
const SETTING_NOT_SAVED = 'Could not save this. Try again.'

// The app's own icon, with a lettered fallback for installs whose icon route
// 404s. Mirrors the App Store header pattern.
function Header({ appId, fromCache, checking, onBack, children }) {
  const [iconFailed, setIconFailed] = useState(false)
  return (
    <header className="co-header">
      <div className="co-header-main">
        {onBack ? (
          <button type="button" className="co-header-back" onClick={onBack} aria-label="Back to repositories"><Icon name="left" size={18} /><span>{NAMES.repositories}</span></button>
        ) : (
          <>
            {iconFailed ? (
              <span className="co-brand-fallback" aria-hidden="true">C</span>
            ) : (
              <img
                src={`/api/apps/${appId}/icon?size=64`}
                alt=""
                width={34}
                height={34}
                className="co-brand-icon"
                onError={() => setIconFailed(true)}
              />
            )}
            <div className="co-brand-copy">
              <h1 className="co-title">Contribute</h1>
            </div>
          </>
        )}
      </div>
      <div className="co-toolbar">
        {checking && (
          <span className="co-toolbar-check" role="status" aria-live="polite">
            <span className="ma-spinner is-compact" aria-hidden="true" />
            <span className="co-visually-hidden">Updating contribution state</span>
          </span>
        )}
        {children}
      </div>
      {fromCache && (
        <span className="co-offline-note">
          {window.mobius?.online === false
            ? 'Offline — showing your last synced feed.'
            : 'Not fully up to date — showing your last synced feed.'}
        </span>
      )}
    </header>
  )
}

// The PR list needs a confirmed connection. Only a confirmed disconnect asks
// the owner to connect; a failed or timed-out status read is retryable and
// says so, and the initial check renders nothing rather than a false prompt.
export function GithubPullsUnavailable({ conn, onRetry }) {
  const [retrying, setRetrying] = useState(false)
  if (conn?.state === 'disconnected') {
    return <section className="co-alert" aria-label="GitHub connection"><h3>Pull requests</h3><p>Go to Möbius Settings → Accounts and connect GitHub to see this project’s pull requests, assign work, and run reviews. Your saved contributions remain here.</p></section>
  }
  if (conn?.state !== 'unknown') return null
  return <section className="co-alert" aria-label="GitHub connection"><h3>Pull requests</h3><p>{conn.message || 'Could not reach GitHub.'} Your connection is unchanged.</p>
    <button type="button" className="co-btn" disabled={retrying} onClick={async () => {
      setRetrying(true)
      try { await onRetry?.() } finally { setRetrying(false) }
    }}>{retrying ? <Shine>Checking…</Shine> : NAMES.checkAgain}</button></section>
}

// Preflight rejection did not enter a public write. Keep it distinct from a
// lost response after dispatch, which must retain reconciliation ownership.
// It goes stale whenever the item changes between this window loading it and
// the tap: a reviewer commented, GitHub updated it, or its checks finished.
function stalePublicApproval() {
  return {
    notAttempted: true,
    error: 'This pull request changed after this window loaded it (for example a reviewer commented or GitHub updated it), so you were looking at an older copy. Nothing was sent. The latest version is loaded now: look it over and confirm again. If it keeps happening, press Sync with GitHub to fetch the latest data first.',
    failure: { owner: 'agent', code: 'approval_changed' },
  }
}

// Chat sends only through routes that bind the confirmed snapshot; the
// Möbius relay route does not, so relay contributions are sent from
// Contribute itself.
function relayFromChatRefusal() {
  return {
    notAttempted: true,
    error: 'Möbius sends this contribution from its own account, and chat cannot do that from the copy you confirmed. Open Contribute to send it.',
    failure: { owner: 'owner', code: 'relay_not_inline' },
  }
}

// The longest a card's explicit Try again may take before it settles as failed.
export const CARD_REFRESH_DEADLINE_MS = 20000

// Lets the chat host run this app headless behind a Contribute card.
export const appBlockSessions = true

// A chat card starts with exact record reads and the draft setting only. The ordinary app, with its
// account, ledger and review reads and its guarded Send handlers, mounts only
// once the owner taps the card's action, and stays invisible.
export default function ContributeEntry({ appId, token, blockSession = null }) {
  const [runtime, setRuntime] = useState(null)
  // The records the card's action covers at the owner's tap: the only ones
  // whose source and review are checked. null until the first tap.
  const [addressed, setAddressed] = useState(null)
  const onNeedRuntime = useCallback(ids => {
    const next = (Array.isArray(ids) ? ids : []).filter(validRecordId)
    setAddressed(current => current && current.join('\n') === next.join('\n') ? current : next)
  }, [])
  if (!blockSession) return <ContributeApp appId={appId} token={token} />
  return <>
    <InlineBlockSession blockSession={blockSession} runtime={runtime} onNeedRuntime={onNeedRuntime} appId={appId} token={token} />
    {addressed ? <ContributeApp appId={appId} token={token} addressedRecordIds={addressed} onPublicationRuntime={setRuntime} /> : null}
  </>
}

function ContributeApp({ appId, token, addressedRecordIds = null, onPublicationRuntime = null }) {
  // Behind a chat card the app runs only what inline Send needs: the ledger,
  // the addressed review status, the GitHub connection and the guarded Send
  // handlers. It renders nothing and skips the workspace's other reads.
  const sendOnly = Boolean(onPublicationRuntime)
  const [records, setRecords] = useState([])
  const [fromCache, setFromCache] = useState(false)
  const [conn, setConn] = useState({ state: 'checking' })
  const [loading, setLoading] = useState(true)
  const [ledgerReady, setLedgerReady] = useState(false)
  const [omittedCount, setOmittedCount] = useState(0)
  const [sourceSnapshot, setSourceSnapshot] = useState(null)
  // The last upstream answer per project key; empty until Refresh has asked.
  const [upstreamChecks, setUpstreamChecks] = useState({})
  const [projectFocus, setProjectFocus] = useState(null)
  // A chat PR link leases one exact PR in its project; the PR view hands the
  // lease back when the owner leaves that PR's detail or the project.
  const [pullFocus, setPullFocus] = useState(null)
  const pullFocusRef = useRef(null)
  const sourceProjectsRef = useRef([])
  const tokenRef = useRef(token)
  tokenRef.current = token
  const releasePullFocus = useCallback(nonce => {
    if (pullFocusRef.current?.nonce === nonce) pullFocusRef.current = null
    setPullFocus(old => old?.nonce === nonce ? null : old)
  }, [])
  // Open the project that owns a repository: the local one when known,
  // otherwise the repository as an external project.
  function openRepository(repoName, nonce) {
    const repo = repoName.toLowerCase()
    const project = sourceProjectsRef.current.find(item => item.canonical_repo?.toLowerCase() === repo)
    if (project) { setProjectFocus({ key: project.key, nonce }); return }
    void discoverRepository(tokenRef.current, repoName).then(repository => {
      if (pullFocusRef.current?.nonce !== nonce) return
      setProjectFocus({ key: `external:${repository.nameWithOwner.toLowerCase()}`, repository, nonce })
    }, error => {
      if (pullFocusRef.current?.nonce !== nonce) return
      setSelectionError(error.message)
      releasePullFocus(nonce)
    })
  }
  async function openPullFocus(target, nonce) {
    setSelectionError('')
    // Hold the intent synchronously: discovery may settle after another link.
    pullFocusRef.current = { nonce }
    setPullFocus(null)
    setReviewFocus(null)
    setPullPage(null)
    const project = sourceProjectsRef.current.find(item => item.canonical_repo?.toLowerCase() === target.repo.toLowerCase())
    try {
      const repository = project ? null : await discoverRepository(tokenRef.current, target.repo)
      if (pullFocusRef.current?.nonce !== nonce) return
      const external = repository && {
        key: `external:${repository.nameWithOwner.toLowerCase()}`, kind: 'external',
        name: repository.nameWithOwner, canonical_repo: repository.nameWithOwner,
        viewerPermission: repository.viewerPermission, available: false, state: 'unavailable',
      }
      setPullPage({ key: project?.key || external.key, project: external, repo: target.repo, number: target.number, tab: 'conversation', intent: '', nonce })
    } catch (error) {
      if (pullFocusRef.current?.nonce === nonce) setSelectionError(error.message)
    }
  }
  // A run link opens the run's own project with that run's detail.
  async function openRunFocus(id, nonce) {
    setSelectionError('')
    pullFocusRef.current = { runId: id, nonce }
    setPullPage(null)
    setReviewFocus(null)
    setPullFocus({ runId: id, nonce })
    // Read the exact run: the recent list is capped and would hide older runs.
    let run = null
    try { run = (await collaborationRequest(tokenRef.current, appId, `review-runs/${encodeURIComponent(id)}`)).run || null }
    catch (error) { if (pullFocusRef.current?.nonce === nonce) { setSelectionError(error.message); releasePullFocus(nonce) } return }
    if (pullFocusRef.current?.nonce !== nonce) return
    const repo = run?.items?.[0]?.repo
    if (!repo) { setSelectionError('This review run is not in Contribute’s history.'); releasePullFocus(nonce); return }
    setPullFocus({ runId: id, repo, run, nonce })
    openRepository(repo, nonce)
  }
  const [projectOpen, setProjectOpen] = useState(false)
  const [sourceLoading, setSourceLoading] = useState(true)
  const [sourceError, setSourceError] = useState('')
  const [reviewStatus, setReviewStatus] = useState({
    state: 'loading', byId: {}, checkedAt: '',
  })
  const [reviewFocus, setReviewFocus] = useState(null)
  const [selectionFocus, setSelectionFocus] = useState(null)
  const selectionNav = useRef(null)
  const [selectionError, setSelectionError] = useState('')
  function closeSelection() {
    const handle = selectionNav.current
    selectionNav.current = null
    handle?.close()
    setSelectionFocus(null)
  }
  async function openSelection(id) {
    closeSelection(); setSelectionError('')
    let handle
    handle = window.mobius.nav.open('contribute-approval', {
      onBack: () => { selectionNav.current = null; setSelectionFocus(null) },
      onForward: () => { selectionNav.current = handle; setSelectionFocus(id) },
    })
    selectionNav.current = handle
    const outcome = await handle.outcome
    if (selectionNav.current !== handle) { handle.close(); return }
    if (outcome?.status !== 'owned') { selectionNav.current = null; setSelectionError('Could not open the review link. Try opening it again.'); return }
    setSelectionFocus(id)
  }
  useEffect(() => () => { selectionNav.current?.close() }, [])
  const [focusedRecordLookup, setFocusedRecordLookup] = useState({
    nonce: '', recordId: '', ready: false,
  })
  const [incomingReviews, setIncomingReviews] = useState([])
  const [followedRepos, setFollowedRepos] = useState([])
  useEffect(() => window.mobius.storage.subscribe(FOLLOWED_REPOSITORIES, value => setFollowedRepos(followedRepositories(value))), [])
  // The repositories the owner chose to always load in the background (the platform's by default): a preference of this workspace.
  const [pinChoice, setPinChoice] = useState({})
  useEffect(() => window.mobius.storage.subscribe(PINNED_REPOSITORIES, value => setPinChoice(pinChoices(value))), [])
  const repositoryRequest = useRef(0)
  const repositoriesAnsweredRef = useRef(false)
  const [repositoryAccess, setRepositoryAccess] = useState({ repositories: [], error: '', hasNextPage: false })
  const loadRepositories = useCallback(async (cursor = null) => {
    const requestId = ++repositoryRequest.current
    try {
      const next = await discoverRepositories(token, cursor)
      if (requestId !== repositoryRequest.current) return
      repositoriesAnsweredRef.current = true
      setRepositoryAccess(old => ({ ...next, error: '', repositories: cursor
        ? [...new Map([...old.repositories, ...next.repositories].map(repo => [repo.nameWithOwner, repo])).values()]
        : next.repositories }))
    } catch (error) { if (requestId === repositoryRequest.current) setRepositoryAccess(old => ({ ...old, error: error.message })) }
  }, [token])
  useEffect(() => {
    if (sendOnly) return undefined
    if (conn.state === 'connected') void loadRepositories()
    else { repositoryRequest.current += 1; setRepositoryAccess({ repositories: [], error: '', hasNextPage: false }) }
    return () => { repositoryRequest.current += 1 }
  }, [conn.state, loadRepositories, sendOnly])
  // Whether a new Send grants autopilot. Default on; consulted only at Send
  // time (job.sh keys off each record's stamped grant, never this preference).
  const [autopilotDefault, setAutopilotDefault] = useState(true)
  // How a new PR opens when the owner does not pick for that send (see publication-stage.js).
  const [newPrStage, setNewPrStage] = useState(DEFAULT_STAGE)
  // The agent a Review, Re-review or Fix window starts with; null follows the Möbius agent setting.
  const [reviewAgent, setReviewAgent] = useState(null)
  // Findings the owner set aside, by review version (see ignoreKey). Kept in the app's settings.
  const [ignoredReviews, setIgnoredReviews] = useState({})
  // A setting that could not be saved (offline, an older Möbius): the control goes back to what it showed and this says so.
  const [settingsError, setSettingsError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [deskView, setDeskView] = useState('needs')
  const [lastLooked, setLastLooked] = useState('')
  // The PR page the desk pane shows, over whatever view or project is behind
  // it. Back only clears this, so the place the owner came from is untouched.
  const [pullPage, setPullPage] = useState(null)
  // The PR page is a place of its own, so Back (the shell's or the page's own button) returns to where it was opened from, with what was there as it was
  // (SourceMap keeps that pane mounted): one navigation entry while a page is open, as the repository and the approval link register theirs.
  const pullNav = useRef(null)
  const lastPullPage = useRef(null)
  lastPullPage.current = pullPage || lastPullPage.current
  const pullOpen = !!pullPage
  useEffect(() => {
    if (!pullOpen) {
      const finished = pullNav.current
      pullNav.current = null
      try { finished?.close?.() } catch { /* the entry is gone with the page */ }
      return
    }
    if (pullNav.current || !window.mobius?.nav?.open) return
    let handle
    handle = window.mobius.nav.open('contribute-pull', {
      onBack: () => { if (pullNav.current !== handle) return; pullNav.current = null; pullFocusRef.current = null; setPullPage(null) },
      onForward: () => { pullNav.current = handle; setPullPage(lastPullPage.current) },
    })
    pullNav.current = handle
    void Promise.resolve(handle.outcome).then(outcome => { if (pullNav.current === handle && outcome?.status !== 'owned') pullNav.current = null })
  }, [pullOpen])
  useEffect(() => () => { try { pullNav.current?.close?.() } catch { /* gone */ } }, [])
  const submissionMethod = 'github'
  const [refreshKey, setRefreshKey] = useState(0)
  const [earlierCycle, setEarlierCycle] = useState(null)
  useEffect(() => { if (!sendOnly) void loadCycleState().then(setEarlierCycle) }, [sendOnly])
  const pageRef = useRef(null)
  // Latest records for callbacks (the connect-flow refresh) that must not take
  // a `records` dependency and re-bind on every ledger change.
  const recordsRef = useRef(records)
  useEffect(() => { recordsRef.current = records }, [records])
  const connRef = useRef(conn)
  const connectionRequestRef = useRef(0)
  const reviewStatusRequestRef = useRef(0)
  // The one refresh path: every fact the app shows is read through it (refresh.js).
  const hub = useMemo(() => createSyncHub({ remainingPoints: githubRemainingPoints }), [])
  useEffect(() => hub.start(), [hub])
  // The light looks at the ledger between its full passes, kept in order with everything else that shows records (ledger-changes.js).
  const ledgerLooks = useMemo(() => createLedgerLooks({ hub, shown: () => recordsRef.current }), [hub])
  // The lists of open PRs of the repositories, which every repository screen shows and the background reads fill (repository-lists.js).
  const repositoryLists = useMemo(() => createRepositoryLists(), [])
  const agentStartRef = useRef(false)
  const sourceSnapshotRef = useRef(sourceSnapshot)
  const readySignalRef = useRef(false)
  const ledgerReadyRef = useRef(false)
  // Whether the last ledger read was complete. The manual refresh reports
  // failure from it, so a still-partial feed never reads as "updated".
  const ledgerCurrentRef = useRef(false)
  // The desk opens with current work and recent history. The older settled records are read once a screen that
  // lists them asks (the fold of finished work), and every later pass of the ledger keeps them too.
  const [historyComplete, setHistoryComplete] = useState(false)
  const historyWantedRef = useRef(false)
  // When the owner last contributed to each repository, from the whole ledger index (storage.js workedRepositories); read with
  // the saved feed so the first screen already groups the repositories they worked with.
  const [workedRepos, setWorkedRepos] = useState({})
  const keepWorkedRepos = useCallback(next => setWorkedRepos(old => (JSON.stringify(old) === JSON.stringify(next) ? old : next)), [])
  // Whether the last read of the review requests came back; the hub settles a failed read without throwing.
  const incomingReadOkRef = useRef(true)
  useEffect(() => { connRef.current = conn }, [conn])
  useEffect(() => { sourceSnapshotRef.current = sourceSnapshot }, [sourceSnapshot])

  const signalReady = useCallback((details = {}) => {
    if (readySignalRef.current) return
    readySignalRef.current = true
    window.mobius?.signal?.('app_ready', details)
  }, [])

  // Every app-owned agent handoff uses the durable first-turn primitive. A
  // scoped handoff is admitted atomically by the platform, so two panes or a
  // remounted frame resolve to one exact conversation without a read/create
  // race. The local guard exists only for immediate button feedback.
  const startAgentTask = useCallback(async (action) => {
    if (!action?.title || !action?.draft) {
      return { ok: false, error: 'This agent handoff is incomplete.' }
    }
    if (agentStartRef.current) {
      return { ok: false, error: 'Another agent task is already starting.' }
    }
    if (action.cid) {
      // Project work: one deterministic message in the project's conversation.
      agentStartRef.current = true
      try {
        const delivered = await deliverCycleMessage(tokenRef.current, action)
        if (delivered.ok) window.mobius?.signal?.(action.event || 'contribute_agent_handoff', { item_count: Number(action.count || 0), outcome: delivered.outcome })
        return delivered
      } finally { agentStartRef.current = false }
    }
    if (!window.mobius?.chat?.start) {
      return { ok: false, error: 'Agent handoffs are unavailable in this Möbius version.' }
    }
    agentStartRef.current = true
    try {
      // A launch carries its own model choice; none means the chat default.
      const chosenAgent = action.agent || {}
      const started = await window.mobius.chat.start({
        title: action.title,
        draft: action.draft,
        scope: contributionActionScope(action),
        scopeLabel: action.scopeLabel,
        ...(chosenAgent.model ? {
          provider: chosenAgent.provider,
          model: chosenAgent.model,
          ...(chosenAgent.effort ? { effort: chosenAgent.effort } : {}),
        } : {}),
      })
      if (!started?.chatId) throw new Error('Missing chat id')
      window.mobius?.signal?.(action.event || 'contribute_agent_handoff', {
        item_count: Number(action.count || 0),
        outcome: started.outcome || (started.reused ? 'reused' : 'started'),
      })
      return {
        ok: true,
        chatId: started.chatId,
        reused: started.reused === true,
        outcome: started.outcome || (started.reused ? 'reused' : 'started'),
      }
    } catch {
      return { ok: false, error: 'Could not start the agent. Try again.' }
    } finally {
      agentStartRef.current = false
    }
  }, [])

  // Keep the App Store's "Setup" tag truthful: every settled connection
  // status — initial load, in-app connect, disconnect — lands here via
  // setConn. The frame's virtual localStorage forwards the shared completion
  // key to the shell, which fans it out to every mounted app frame,
  // including the App Store's.
  useEffect(() => {
    const setupState = conn.state
    try { syncSetupCompletion(appId, setupState, window.localStorage) } catch {}
  }, [appId, conn.state])

  // Every local ledger result must update the render, the callback mirror, and
  // the offline cache together. Keeping that write in one place prevents a
  // dismissed/restored card from reappearing when an offline mount reads a
  // stale cache before the next visibility rescan.
  const replaceFeed = useCallback((next) => {
    ledgerLooks.outdated()
    recordsRef.current = next
    setRecords(next)
    if (!sendOnly) cacheFeed(next)
    return next
  }, [sendOnly, ledgerLooks])

  const applyRecordUpdates = useCallback((updates) => {
    ledgerLooks.outdated([updates].flat().filter(Boolean).map(record => record.id))
    return replaceFeed(mergeRecordUpdates(recordsRef.current, updates))
  }, [replaceFeed, ledgerLooks])

  // The owner's own Merge, Close, Open for review or Back to draft is confirmed: the PR's contribution record says so now (pull-receipt.js),
  // not at the job's next pass. A PR with no record of ours has nothing to write; a write that did not go through leaves that pass to settle it.
  const onPullReceipt = useCallback(async (pr, receipt) => {
    const record = recordsForPull(recordsRef.current, pr)[0]
    if (!record) return null
    const written = await writePullReceipt({ rec: record, receipt, baseRef: pr.baseRefName, baseIsDefault: baseIsDefaultOf(pr) })
    if (written?.ok) applyRecordUpdates({ ...written.ok, path: record.path })
    return written
  }, [applyRecordUpdates])

  // The older settled records, asked for by the fold of finished work. One read brings them in; a read that
  // could not list them all is asked again at the next opening of the fold.
  const loadHistory = useCallback(async () => {
    if (historyWantedRef.current) return
    historyWantedRef.current = true
    try {
      await ledgerLooks.alone(async () => {
        const ledger = await loadLedger({ history: true })
        if (ledger.wholeHistory) {
          replaceFeed(reconcileLedgerSnapshot(recordsRef.current, ledger.records))
          setHistoryComplete(true)
        } else historyWantedRef.current = false
        return ledger
      })
    } catch {
      historyWantedRef.current = false
    }
  }, [replaceFeed, ledgerLooks])

  // A send GitHub has not confirmed is settled by observation, not by
  // waiting: after each ledger read, ask the platform to read GitHub for it
  // (read-only, deduped with any chat card in this frame, backed off when
  // unanswered). Not awaited, so a refresh, and a card's Try again, never
  // wait on GitHub. A settled record replaces its row only while the row is
  // still the version that was observed.
  const observeUncertainRef = useRef(() => {})
  observeUncertainRef.current = () => {
    void sharedPublicationObserver(appId, tokenRef.current)
      .sweep(recordsRef.current, record => applyRecordUpdates(record),
        id => recordsRef.current.find(record => record.id === id))
      .catch(() => {})
  }

  // Best-effort live refresh of the open PR/issue records in ONE batched
  // GraphQL round-trip. Returns the refreshed array — a NEW array only when
  // GitHub actually moved a record, the same reference otherwise (nothing to
  // refresh, a null/failed result, or no change), so callers can detect "no
  // change" with ===. A null/failed result leaves stored state untouched
  // (applyLiveStates passes records through), so a flaky network never blanks
  // or downgrades the feed. Pure fetch: the caller owns setRecords/cacheFeed.
  const fetchRefreshed = useCallback(async (recs) => {
    if (sendOnly) return recs
    const refresh = buildRefreshQuery(recs)
    if (!refresh) return recs
    const data = await fetchLiveStates(token, refresh.query)
    return applyLiveStates(recs, refresh.aliases, data)
  }, [token, sendOnly])

  // A chat card's status request names its records and, once the ledger is
  // read, every prepared layer of their stacks.
  const reviewAddressKey = useMemo(() => addressedRecordIds
    ? reviewAddressFor(addressedRecordIds, ledgerReady ? records : []).join('\n') : null, [addressedRecordIds, ledgerReady, records])
  const reviewAddress = useMemo(() => reviewAddressKey === null ? null : reviewAddressKey.split('\n').filter(Boolean), [reviewAddressKey])
  // `unchecked` names the prepared records a light look brings (ui/useLedgerChanges.js), whose version nothing has checked yet. That question is
  // quiet: no card turns to loading for it, and when it is not answered the checks already on screen stand and only those records say theirs
  // could not be made.
  const refreshReviewStatus = useCallback(async ({ unchecked = null } = {}) => {
    const requestId = reviewStatusRequestRef.current + 1
    reviewStatusRequestRef.current = requestId
    if (!unchecked) setReviewStatus((current) => ({ ...current, state: 'loading' }))
    const outcome = await fetchReviewStatus(token, appId, reviewAddress || [])
    if (requestId !== reviewStatusRequestRef.current) return null
    if (outcome.ok) {
      // Tagged with the address it answers, so a status for an older, narrower
      // address is never mistaken for a check of the card's whole stack.
      const indexed = { ...indexReviewStatus(outcome.data), address: reviewAddressKey, fetchedAt: Date.now() }
      setReviewStatus(indexed)
      return indexed
    }
    if (unchecked) {
      setReviewStatus(current => ({ ...current, state: current.state === 'loading' ? 'unavailable' : current.state,
        byId: { ...current.byId, ...Object.fromEntries(unchecked.map(id => [id, { state: 'unavailable', code: '', message: '' }])) } }))
      return null
    }
    const next = {
      state: 'unavailable',
      byId: {},
      checkedAt: '',
      address: reviewAddressKey,
    }
    setReviewStatus(next)
    return next
  }, [token, appId, reviewAddress, reviewAddressKey])

  // Local Sources refresh: fetch-free and safe to repeat after an agent edit.
  // A 404 specifically means this app source arrived before the companion
  // backend route was restarted into the running server, so say that plainly.
  const sourceCommitsKeyRef = useRef(null)
  const sourceRequestRef = useRef(0)
  const refreshSources = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setSourceLoading(true)
    const since = proposalSourceCommits(recordsRef.current)
    sourceCommitsKeyRef.current = since.join(',')
    const requestId = sourceRequestRef.current + 1
    sourceRequestRef.current = requestId
    const result = await fetchSourceStatus(token, since)
    // An older read (for example one made before the feed loaded) must not
    // replace a newer snapshot that compared more proposal sources.
    if (requestId !== sourceRequestRef.current) return result.ok
    if (result.ok) {
      sourceSnapshotRef.current = result.data
      setSourceSnapshot(result.data)
      setSourceError('')
      cacheSourceSnapshot(result.data)
      window.mobius?.signal?.('source_map_viewed', {
        source_count: 1 + (result.data?.apps?.length || 0),
      })
    } else if (!quiet || !sourceSnapshotRef.current) {
      setSourceError(result.unsupported ? 'restart' : 'unavailable')
    }
    setSourceLoading(false)
    return result.ok
  }, [token])

  // The saved project snapshot shows at once. One read of the repositories follows, once the records the
  // owner has are known: it compares those proposals' sources, so asking sooner would only ask again.
  const [feedKnown, setFeedKnown] = useState(false)
  const [sourceCacheRead, setSourceCacheRead] = useState(false)
  useEffect(() => {
    if (sendOnly) return undefined
    let cancelled = false
    loadCachedSourceSnapshot().then(cached => {
      if (cancelled) return
      if (cached) {
        sourceSnapshotRef.current = cached
        setSourceSnapshot(cached)
        setSourceLoading(false)
        signalReady({
          source: 'project-snapshot',
          item_count: 1 + (cached?.apps?.length || 0),
        })
      }
      setSourceCacheRead(true)
    })
    return () => { cancelled = true }
  }, [signalReady, sendOnly])
  useEffect(() => {
    if (sendOnly || !feedKnown || !sourceCacheRead) return
    void refreshSources({ quiet: !!sourceSnapshotRef.current })
  }, [feedKnown, sourceCacheRead, refreshSources, sendOnly])
  useEffect(() => { refreshReviewStatus() }, [refreshReviewStatus])
  // Proposal coverage depends on which recorded sources source status
  // compared. When the active set changes (feed load, staging, dismissal),
  // re-read it quietly rather than leaving covered files counted as local.
  const sourceCommitsKey = useMemo(
    () => proposalSourceCommits(records).join(','), [records],
  )
  useEffect(() => {
    if (!sendOnly && sourceCommitsKeyRef.current !== null && sourceCommitsKey !== sourceCommitsKeyRef.current) refreshSources({ quiet: true })
  }, [sourceCommitsKey, refreshSources, sendOnly])

  // Account reads do not scan the feed; the foreground coordinator owns that.
  const refreshConnection = useCallback(async () => {
    const requestId = connectionRequestRef.current + 1
    connectionRequestRef.current = requestId
    const status = await fetchGithubStatus(token)
    if (requestId !== connectionRequestRef.current) return connRef.current
    connRef.current = status
    setConn(status)
    return status
  }, [token])

  // Opening Settings reads the GitHub account again, as the panel it replaces did.
  const openSettings = useCallback(() => { setSettingsOpen(true); void refreshConnection() }, [refreshConnection])
  const refreshConnectionRef = useRef(null)
  refreshConnectionRef.current = refreshConnection

  // The review requests are a GitHub fact: the hub reads them on open, on Sync, when
  // a review changed state and when its probe saw a change, and on its own at most
  // every five minutes. Each read asks one light question and then reads only the PRs
  // that moved since what the Desk holds, the saved copy included (list-reads.js).
  // Which search GitHub says it stopped short of in the last full read (api.js searchCutOf); null when that read did not say.
  const [incomingMore, setIncomingMore] = useState(null)
  const incomingAnsweredRef = useRef(false)
  const incomingRef = useRef(incomingReviews)
  incomingRef.current = incomingReviews
  useEffect(() => {
    if (sendOnly) return undefined
    return hub.fact('incoming', {
      github: true,
      read: async () => {
        if (connRef.current.state !== 'connected') return []
        const rows = await fetchIncomingReviews(token, () => incomingRef.current)
        // Not an empty list: that would clear every request. A failed read is reported to the hub
        // instead, which keeps it wanted and reads again after the cooldown.
        if (!rows) throw new Error('The review requests could not be read')
        return rows
      },
      apply: rows => {
        incomingAnsweredRef.current = true
        incomingReadOkRef.current = true
        setIncomingMore(searchCutOf(rows.pageInfo))
        setIncomingReviews(connRef.current.state === 'connected' ? rows : [])
      },
      failed: () => { incomingReadOkRef.current = false }, // the list stays as it was
    })
  }, [hub, token, sendOnly])
  const refreshIncomingReviews = useCallback(() => hub.refresh('incoming'), [hub])

  // One of the Desk's open PRs, or of an open PR page, moved without being over (a push, a review, a comment, new checks): the probe says which, and just those PRs are read
  // again at once (their own points), never the lists. A read that failed asks again after the cooldown.
  const movedOwn = useRef(new Map())
  useEffect(() => {
    if (sendOnly) return undefined
    return hub.fact('ownPulls', {
      github: true,
      read: async () => {
        const refs = [...movedOwn.current.values()]
        movedOwn.current = new Map()
        if (!refs.length || connRef.current.state !== 'connected') return []
        try { return await repositoryLists.readMoved(token, refs) } catch (error) {
          refs.forEach(ref => movedOwn.current.set(`${ref.repo.toLowerCase()}#${ref.number}`, ref))
          throw error
        }
      },
      apply: read => { if (read.length) setIncomingReviews(old => withReadPulls(old, read)) },
      failed: () => {},
    })
  }, [hub, token, sendOnly, repositoryLists])
  const onOwnMoved = useCallback(refs => {
    refs.forEach(ref => movedOwn.current.set(`${ref.repo.toLowerCase()}#${ref.number}`, ref))
    void hub.changed('ownPulls')
  }, [hub])

  // A review submitted from a PR page answers its request: the row leaves
  // Review requests now. Reads already in flight are superseded so none can
  // put it back.
  const settleIncomingReview = useCallback((repo, number) => {
    hub.supersede('incoming')
    setIncomingReviews(current => settleReviewRequest(current, repo, number))
  }, [hub])

  // A review the platform reports changed state (it ended, its verdict posted, it
  // merged): its PR may have moved and the request it answered may be gone. A
  // posted verdict answers its request now, as the owner's own post does, because
  // GitHub's search lags; anything else reads the requests again.
  const reviewListRef = useRef(null)
  const onReviewsMoved = useCallback(moved => {
    moved.filter(pull => pull.verdictPosted).forEach(pull => settleIncomingReview(pull.repo, pull.number))
    if (moved.some(pull => !pull.verdictPosted)) void hub.changed('incoming')
    reviewListRef.current?.pullsMoved(moved)
  }, [hub, settleIncomingReview])

  // Review runs for the whole desk: its rows show which PRs are under review.
  const { runs: reviewRuns, respondChats, error: runsError, ready: runsReady, refresh: refreshReviewRuns, patch: patchReviewRun, respondStarted, runsCut } = useDeskReviewRuns({
    hub, token, appId, connState: conn.state, sendOnly, pullPageOpen: !!pullPage, onReviewsMoved,
  })
  // The answers Respond to feedback saved: the Review tab shows them and the PR logic knows a draft is waiting.
  const { responses, ready: responsesReady, refresh: refreshResponses } = useRespondResults({ hub, enabled: !sendOnly && conn.state === 'connected' })
  // Review requests count toward the first full sync, so the workspace never
  // opens with an empty inbox that fills in a beat later.
  const [incomingReady, setIncomingReady] = useState(false)
  useEffect(() => {
    if (sendOnly || conn.state === 'checking') return
    Promise.resolve(refreshIncomingReviews()).finally(() => setIncomingReady(true))
  }, [conn.state, refreshIncomingReviews, sendOnly])

  // The last-known copy of the desk (ui/useDeskCopy.js, with the saved feed and the project snapshot): when all three are
  // saved the app opens from them at once and updates quietly; without them (a first visit) it waits for its first reads.
  const { saved, savedCopy } = useSavedDeskCopy({ enabled: !sendOnly, onCopy: copy => {
    // Anything a read has already answered is newer than the copy.
    if (!incomingAnsweredRef.current) setIncomingReviews(copy.incoming)
    if (!repositoriesAnsweredRef.current) setRepositoryAccess({ ...copy.repositories, error: '' })
  } })
  // Who the desk's rows are for, before GitHub's account answers: the copy's own account.
  const login = conn.login || savedCopy?.login || ''

  // Mount: the cached first screen, GitHub status, and app preferences are all
  // small independent reads. Publish them without holding those controls
  // behind the much larger ledger enumeration. The live refresh still waits
  // for both GitHub and the authoritative ledger.
  useEffect(() => {
    let cancelled = false
    async function load() {
      // Start the single-file snapshot read before the paged authoritative
      // ledger scan. It gives repeat visits a useful queue immediately while
      // the full ledger catches up without ever becoming a second truth.
      const cachedPromise = loadCachedFeed()
      const savedFeedPromise = loadSavedFeedStamp()
      const ledgerPromise = Promise.resolve().then(() => loadLedger())
      const statusPromise = fetchGithubStatus(token)
      const settingsPromise = loadAppSettings()
      const cached = await cachedPromise
      // A saved feed with no rows is still a known feed: the desk has nothing to wait for.
      const savedFeed = await savedFeedPromise
      if (!cancelled && savedFeed) {
        recordsRef.current = cached
        keepWorkedRepos(savedFeed.worked)
        setRecords(cached)
        setLoading(false)
        setFeedKnown(true)
        signalReady({
          item_count: cached.length,
          source: 'snapshot',
        })
      }
      const [status, appSettings] = await Promise.all([
        statusPromise,
        settingsPromise,
      ])
      if (cancelled) return null
      if (typeof appSettings.autopilot_default === 'boolean') {
        setAutopilotDefault(appSettings.autopilot_default)
      }
      setNewPrStage(appSettings.new_pr_stage)
      setReviewAgent(appSettings.review_agent || null)
      if (appSettings.ignored_reviews && typeof appSettings.ignored_reviews === 'object') setIgnoredReviews(appSettings.ignored_reviews)
      // The previous visit's time marks what changed "since you last looked";
      // this visit becomes the next one's mark. One write per app open.
      if (typeof appSettings[DESK_LAST_LOOKED_KEY] === 'string') {
        setLastLooked(appSettings[DESK_LAST_LOOKED_KEY])
      }
      void updateAppSettings(settings => ({ ...settings, [DESK_LAST_LOOKED_KEY]: new Date().toISOString() }))
      connRef.current = status
      setConn(status)

      const ledger = await ledgerPromise
      if (cancelled) return null
      // Laid over what the saved feed showed, as every later pass does, so a status GitHub moved ahead of the file does not flip back.
      const recs = reconcileLedgerSnapshot(recordsRef.current, ledger.records)
      recordsRef.current = recs
      setOmittedCount(ledger.omitted.length)
      keepWorkedRepos(ledger.worked)
      setRecords(recs)
      setFromCache(ledger.fromCache)
      ledgerCurrentRef.current = !ledger.fromCache
      if (ledger.wholeHistory) { historyWantedRef.current = true; setHistoryComplete(true) }
      setFeedKnown(true)
      setLoading(false)
      ledgerReadyRef.current = true
      setLedgerReady(true)
      signalReady({ item_count: recs.length })

      if (ledger.fromCache) return ledger
      observeUncertainRef.current()
      let toCache = recs
      let feedReplaced = false
      if (status.state === 'connected') {
        const next = await fetchRefreshed(recs)
        if (cancelled) return null
        if (next !== recs) {
          // A public action or focused exact read may have advanced one row
          // while the mount-time GitHub overlay was in flight. Reconcile at
          // settlement so that slower startup work cannot overwrite it.
          toCache = replaceFeed(reconcileLedgerSnapshot(recordsRef.current, next, recs))
          feedReplaced = true
        }
      }
      if (!feedReplaced && !sendOnly) cacheFeed(toCache)
      return ledger
    }
    ledgerLooks.alone(load).catch((err) => {
      if (cancelled) return
      setFeedKnown(true)
      setLoading(false)
      ledgerReadyRef.current = true
      setLedgerReady(true)
      signalReady({ item_count: recordsRef.current.length })
      window.mobius?.signal?.('error', {
        message: String(err?.message || err),
        source: 'load',
      })
    })
    return () => { cancelled = true }
  }, [token, fetchRefreshed, replaceFeed, signalReady, sendOnly, ledgerLooks])

  // The hub's `ledger` fact owns every later full pass (the header's Refresh, a
  // chat card's Try again, a focused link's catch-up): concurrent requests dedupe
  // into one run plus at most one trailing run. This heavy pass is synced once
  // when the app opens and has deliberately no timer and no visibility re-sync —
  // the owner refreshes explicitly from the header. The lighter facts (review
  // runs, review requests, reviewed PRs) are the hub's to keep fresh (refresh.js).
  // The one exception is a chat card with an unconfirmed send, which calls the
  // card refresh below on a bounded backoff for ten minutes (inline-session.js).
  // What others write to the ledger in between comes with a light look (ui/useLedgerChanges.js).
  const refreshWorkRef = useRef(null)
  const forceRefreshRef = useRef(false)
  const runRefreshWork = useCallback(async () => {
    // A card's explicit Try again runs even while the frame is not visible.
    const force = forceRefreshRef.current
    forceRefreshRef.current = false
    if (!force && document.visibilityState !== 'visible') return null
    // Mount already owns the first authoritative scan. Startup focus and
    // visibility events must not queue another full pass behind it.
    if (!ledgerReadyRef.current) return null
    // Returning from Settings is the normal way GitHub becomes connected, so
    // every return also re-reads the account before the ledger pass.
    const [ledger] = await Promise.all([
      loadLedger({ history: historyWantedRef.current }),
      refreshReviewStatus(),
      refreshConnectionRef.current?.(),
    ])
    setOmittedCount(ledger.omitted.length)
    keepWorkedRepos(ledger.worked)
    ledgerCurrentRef.current = !ledger.fromCache
    if (ledger.wholeHistory) { historyWantedRef.current = true; setHistoryComplete(true) }
    if (!ledger.fromCache) {
      // Reconcile stored rows before querying so stale ledger lifecycle state
      // cannot erase a live overlay. At settlement keep concurrent local edits.
      const baseline = reconcileLedgerSnapshot(recordsRef.current, ledger.records)
      const next = connRef.current.state === 'connected'
        ? await fetchRefreshed(baseline) : baseline
      replaceFeed(reconcileLedgerSnapshot(recordsRef.current, next, baseline))
      setFromCache(false)
      observeUncertainRef.current()
    }
    return ledger
  }, [fetchRefreshed, refreshReviewStatus, replaceFeed])
  refreshWorkRef.current = () => ledgerLooks.alone(runRefreshWork)
  // The contribution feed's full pass is heavy: it has no timer and runs only on
  // Sync, from a card, or when a chat's focus intent needs the full history.
  useEffect(() => hub.fact('ledger', { read: () => refreshWorkRef.current(), apply: () => {} }), [hub])


  // Shell review cards use the platform's one-shot app-intent rail. The card
  // names only the ledger record; this app resolves the record's current stage
  // and enclosing stack from authoritative storage.
  useEffect(() => {
    function onReviewIntent(event) {
      if (event.origin !== window.location.origin || event.source !== window.parent) return
      if (event.data?.type !== 'moebius:app-intent') return
      const pullTarget = chatBlockTarget(event.data.intent)
      if (pullTarget) {
        closeSelection()
        const nonce = String(event.data.nonce ?? crypto.randomUUID())
        if (pullTarget.kind === 'run') void openRunFocus(pullTarget.id, nonce)
        else openPullFocus(pullTarget, nonce)
        return
      }
      const selectionId = reviewSelectionIdFromIntent(event.data.intent)
      if (selectionId) { pullFocusRef.current = null; setPullFocus(null); setPullPage(null); void openSelection(selectionId); return }
      const target = contributionReviewTargetFromIntent(event.data.intent)
      if (!target) return
      closeSelection()
      pullFocusRef.current = null
      setPullFocus(null)
      setPullPage(null)
      setReviewFocus({
        ...target,
        nonce: String(event.data.nonce ?? Date.now()),
        refreshMountedLedger: ledgerReadyRef.current,
      })
      if (target.queue) setProjectFocus({ key: '', nonce: String(event.data.nonce ?? Date.now()) })
      window.mobius?.signal?.('contribution_review_opened', { id: target.recordId })
    }
    window.addEventListener('message', onReviewIntent)
    return () => window.removeEventListener('message', onReviewIntent)
  }, [])

  // A queue intent has no exact record to fresh-read. If it arrived after the
  // app had already mounted, join the same deduplicated foreground refresh as
  // focus/visibility events before exposing the queue. An intent that arrived
  // during the initial authoritative scan can use that scan when it settles.
  useEffect(() => {
    const nonce = reviewFocus?.nonce
    if (!reviewFocus?.queue || !nonce) return undefined
    let cancelled = false
    let resolving = false
    setFocusedRecordLookup({ nonce, recordId: '', queue: true, ready: false })

    const resolveFocusedQueue = async () => {
      if (cancelled || resolving || !ledgerReadyRef.current) return
      if (!reviewFocus.refreshMountedLedger) {
        setFocusedRecordLookup({ nonce, recordId: '', queue: true, ready: true })
        return
      }
      if (document.visibilityState !== 'visible') return
      resolving = true
      try {
        await hub.refresh('ledger')
        if (!cancelled) {
          setFocusedRecordLookup({ nonce, recordId: '', queue: true, ready: true })
        }
      } finally {
        resolving = false
      }
    }

    resolveFocusedQueue()
    const stopWatching = onShownAgain(resolveFocusedQueue)
    return () => {
      cancelled = true
      stopWatching()
    }
  }, [reviewFocus?.queue, reviewFocus?.nonce, reviewFocus?.refreshMountedLedger, ledgerReady])

  // The full contribution history is intentionally loaded in the background,
  // but it can span hundreds of records. Fetch the exact focused row directly,
  // then render as soon as the active snapshot contains either that standalone
  // record or every layer in its stack. Public actions still fresh-read their
  // exact records, so this fast path changes navigation latency, not authority.
  useEffect(() => {
    const recordId = reviewFocus?.recordId
    const nonce = reviewFocus?.nonce
    if (reviewFocus?.queue || !recordId || !nonce) return undefined
    let cancelled = false
    let resolvingStack = false
    let needsStackRefresh = false
    setFocusedRecordLookup({ nonce, recordId, ready: false })

    const resolveIncompleteStack = async () => {
      if (
        cancelled
        || resolvingStack
        || !needsStackRefresh
        || !ledgerReadyRef.current
        || window.mobius?.online === false
        || document.visibilityState !== 'visible'
      ) return
      resolvingStack = true
      try {
        await hub.refresh('ledger')
        if (!cancelled) setFocusedRecordLookup({ nonce, recordId, ready: true })
      } finally {
        resolvingStack = false
      }
    }

    async function resolveFocusedReview() {
      const record = await loadContributionRecord(recordId)
      if (cancelled) return
      if (!record) {
        if (window.mobius?.online === false) {
          // An absent offline cache entry is not proof that the review was
          // deleted. A complete cached unit may still open safely; otherwise
          // keep waiting for a real foreground read.
          if (focusedContributionReady(recordsRef.current, recordId)) {
            setFocusedRecordLookup({ nonce, recordId, ready: true })
          } else {
            needsStackRefresh = true
          }
          return
        }
        // Both canonical and legacy exact reads settled without a record. This
        // is the only focused path that may truthfully report disappearance
        // without waiting for the larger ledger scan.
        setFocusedRecordLookup({ nonce, recordId, ready: true })
        return
      }

      // A settled record can lie outside the desk's own set; the ledger the passes keep must hold it, or the next pass would drop it.
      if (!isCurrentRecord(record)) await loadHistory()
      if (cancelled) return
      // An instant read, so it may be an older copy than the one shown: the next look reads its file again.
      ledgerLooks.outdated([record.id])
      const next = upsertRecord(recordsRef.current, record)
      recordsRef.current = next
      setRecords(next)
      setLoading(false)
      if (focusedContributionReady(next, recordId)) {
        setFocusedRecordLookup({ nonce, recordId, ready: true })
        return
      }

      // A focused stack record does not name every sibling. If the mounted
      // app's prior ledger predates this stack, join the existing deduplicated
      // foreground refresh rather than creating a third full-history reader.
      // Mount already owns the same scan while the first ledger is loading.
      needsStackRefresh = true
      await resolveIncompleteStack()
    }
    const stopWatching = onShownAgain(resolveIncompleteStack)
    window.addEventListener('online', resolveIncompleteStack)
    resolveFocusedReview().catch(() => {
      // A failed direct read is not proof that the review disappeared. Keep
      // waiting for any foreground ledger refresh instead.
      if (!cancelled) setFocusedRecordLookup({ nonce, recordId, ready: false })
    })
    return () => {
      cancelled = true
      stopWatching()
      window.removeEventListener('online', resolveIncompleteStack)
    }
  }, [reviewFocus?.recordId, reviewFocus?.nonce, ledgerReady])

  const consumeReviewFocus = useCallback((nonce) => {
    setReviewFocus((current) => current?.nonce === nonce ? null : current)
  }, [])

  const focusedReviewReady = focusedContributionNavigationReady(
    reviewFocus,
    focusedRecordLookup,
    records,
  )

  const loadProjectDiff = useCallback(
    (project) => fetchSourceDiff(token, project),
    [token],
  )

  // A chat send needs the platform's binding at the moment of its write, and
  // nothing tells the card the platform stopped binding after its last read, so
  // each write reads the status itself. It cannot go through refreshConnection:
  // that drops a read a newer one overtook, as the reads of parallel units are,
  // and answers with the older status. A read that fails counts as no binding.
  const bindingAtWrite = useCallback(async requireBinding => {
    if (!requireBinding) return connRef.current.frozenBinding === true
    return (await fetchGithubStatus(token)).frozenBinding === true
  }, [token])

  // New PRs use the connected owner's GitHub identity. Existing-PR updates
  // stay on the personal GitHub identity that owns their public branch. Both
  // actions consume one exact reviewed record and remain explicit clicks.
  // `rec` is the exact record the owner confirmed. Where the platform binds
  // it, the server compares it under its publication lock before any write.
  const onSend = useCallback(async (rec, { requireBinding = false, stage = newPrStage } = {}) => {
    let canonical = null
    try {
      canonical = await loadFreshContributionRecord(rec.id)
    } catch { /* handled by the safe refresh error below */ }
    if (!canonical) {
      return {
        notAttempted: true,
        error: 'Contribute could not refresh the saved review. Nothing was sent; try again once it reconnects.',
        failure: { owner: 'automatic' },
      }
    }
    const refreshed = { ...canonical, path: canonical.path || rec.path }
    applyRecordUpdates(refreshed)
    if (!contributionApprovalIsCurrent(rec, refreshed)) {
      return stalePublicApproval()
    }
    if (
      refreshed.status === 'prepared' &&
      qualityReviewFor(refreshed).state !== 'all_clear'
    ) {
      return {
        notAttempted: true,
        reviewNeeded: true,
        record: refreshed,
        error: 'Review this exact version first. The Review action is ready on this card.',
        failure: { owner: 'agent' },
      }
    }
    const updating = refreshed.plan?.action === 'pr_update'
    let viaMobius = false
    let outcome
    if (updating) {
      if (connRef.current.state !== 'connected') {
        return {
          notAttempted: true,
          error: 'Connect GitHub in Möbius Settings → Accounts before updating this pull request.',
          failure: { owner: 'owner', code: 'github_not_connected' },
        }
      }
      const frozenBinding = await bindingAtWrite(requireBinding)
      const unbound = writeBindingRefusal({ requireBinding, frozenBinding })
      if (unbound) return unbound
      outcome = await updateContribution({ appId, token, rec: refreshed, expectedRecord: frozenBinding ? rec : null })
    } else {
      const decision = contributionPathDecision(
        refreshed,
        submissionMethod,
        connRef.current.state,
      )
      if (decision.error) return {
        notAttempted: true,
        error: decision.error,
        failure: { owner: 'owner' },
      }
      viaMobius = decision.method === 'mobius'
      const frozenBinding = await bindingAtWrite(requireBinding)
      const unbound = writeBindingRefusal({ requireBinding, frozenBinding, relay: viaMobius })
      if (unbound) return unbound
      outcome = viaMobius
        ? await submitContributionViaMobius({ appId, token, rec: refreshed, expectedRecord: rec })
        : await submitContribution({
            appId,
            token,
            rec: refreshed,
            autopilot: autopilotDefault && connRef.current.autopilotAvailable === true,
            publicationStage: stage,
            expectedRecord: frozenBinding ? rec : null,
          })
    }
    if (outcome.ok) {
      const next = { ...outcome.ok, path: rec.path }
      applyRecordUpdates(next)
      window.mobius?.signal?.(updating ? 'contribution_updated' : 'contribution_submitted', {
        id: rec.id,
        url: outcome.url || next.url,
        via: viaMobius ? 'mobius' : 'github',
      })
      refreshReviewStatus()
      return {
        ok: true,
        record: next,
        url: outcome.url || next.url,
        viaMobius,
        updated: updating,
        // Whether the platform stamped the follow-up grant: the sent card says so (follow-note.js).
        followed: updating ? undefined : followAfterSend(next),
      }
    }
    if (outcome.pending) {
      const next = { ...outcome.pending, path: rec.path }
      applyRecordUpdates(next)
      return { pending: true, record: next, viaMobius }
    }
    if (outcome.alreadyHandled) {
      try {
        const fresh = await loadFreshContributionRecord(rec.id)
        if (fresh) applyRecordUpdates({ ...fresh, path: rec.path })
      } catch { /* the ordinary refresh below remains authoritative */ }
      refreshReviewStatus()
      return { alreadyHandled: true }
    }
    if (outcome.record) {
      const next = { ...outcome.record, path: rec.path }
      applyRecordUpdates(next)
    }
    if (outcome.uncertain) {
      // The POST may have completed even though its response never reached the
      // browser. Re-read the durable ledger instead of showing a raw network
      // error or enabling a potentially duplicate retry. A short second read
      // covers the common server-restart / connection-recovery boundary.
      let resolution = { state: 'unconfirmed', record: null }
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (attempt > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, 450))
        }
        try {
          const fresh = await loadFreshContributionRecord(rec.id)
          resolution = resolveUncertainSubmission(rec, {
            records: fresh ? [fresh] : [],
            fromCache: window.mobius.online === false,
          })
        } catch {
          resolution = { state: 'unconfirmed', record: null }
        }
        if (isSubmissionResolutionSettled(resolution)) break
      }
      if (resolution.record) {
        const next = { ...resolution.record, path: rec.path }
        applyRecordUpdates(next)
        if (resolution.state === 'published') {
          window.mobius?.signal?.(updating ? 'contribution_updated' : 'contribution_submitted', {
            id: rec.id,
            url: next.url || '',
            reconciled: true,
          })
          refreshReviewStatus()
          return {
            ok: true,
            record: next,
            url: next.url || '',
            viaMobius,
            updated: updating,
          }
        }
        if (resolution.state === 'publishing') {
          refreshReviewStatus()
          return { pending: true, record: next, viaMobius }
        }
        if (resolution.state === 'blocked') {
          refreshReviewStatus()
          return {
            // Only a certified non-attempt may say nothing was sent.
            error: 'This contribution needs an update before you try again.',
            failure: { owner: 'agent', code: 'review_refresh_needed' },
          }
        }
      }
      refreshReviewStatus()
      return {
        error: 'We could not confirm the result. Reopen Contribute to check before trying again; a retry will not create a duplicate.',
        failure: { owner: 'automatic' },
      }
    }
    refreshReviewStatus()
    return {
      ...(outcome.notAttempted ? { notAttempted: true } : {}),
      error: outcome.error || 'Could not submit this PR.',
      failure: outcome.failure,
    }
  }, [
    appId,
    token,
    autopilotDefault,
    newPrStage,
    submissionMethod,
    applyRecordUpdates,
    refreshReviewStatus,
    bindingAtWrite,
  ])

  const onMarkReady = useCallback(async (rec) => {
    let canonical = null
    try {
      canonical = await loadFreshContributionRecord(rec.id)
    } catch { /* handled by the safe error below */ }
    if (!canonical) {
      return {
        notAttempted: true,
        error: 'Contribute could not refresh this draft. Nothing changed; try again once it reconnects.',
        failure: { owner: 'automatic' },
      }
    }
    const current = { ...canonical, path: canonical.path || rec.path }
    applyRecordUpdates(current)
    if (!contributionApprovalIsCurrent(rec, current)) {
      return stalePublicApproval()
    }
    if (current.status === 'open') return { alreadyHandled: true, record: current }
    if (current.status !== 'draft' || current.submission_mode === 'mobius-bot') {
      return {
        notAttempted: true,
        error: current.submission_mode === 'mobius-bot'
          ? 'A draft sent from Möbius’s own account cannot be opened for review from this connection yet.'
          : 'This pull request is no longer a personal draft.',
        failure: { owner: 'owner', code: 'ready_not_available' },
      }
    }

    let outcome = await markContributionReady({ appId, token, rec: current })
    if (outcome.record) {
      applyRecordUpdates({ ...outcome.record, path: current.path })
    }
    if (outcome.ok) {
      const next = { ...outcome.ok, path: current.path }
      applyRecordUpdates(next)
      refreshReviewStatus()
      window.mobius?.signal?.('contribution_ready_for_review', {
        id: next.id,
        url: outcome.url || next.url || '',
      })
      // The PR is no longer a draft on GitHub: the Desk's list of the owner's PRs says so now, not at the next read.
      void refreshIncomingReviews()
      return { ok: true, record: next }
    }

    if (outcome.uncertain) {
      let fresh = null
      try { fresh = await loadFreshContributionRecord(rec.id) } catch { /* keep uncertain */ }
      if (fresh?.status === 'open') {
        const next = { ...fresh, path: current.path }
        applyRecordUpdates(next)
        refreshReviewStatus()
        void refreshIncomingReviews()
        return { ok: true, record: next }
      }
      if (fresh?.readying) {
        // The durable claim proves the earlier owner approval reached Möbius.
        // Repeating this route is read-only reconciliation; it cannot issue a
        // second GitHub mutation.
        outcome = await markContributionReady({ appId, token, rec: fresh })
        if (outcome.record) {
          applyRecordUpdates({ ...outcome.record, path: current.path })
        }
        if (outcome.ok) {
          const next = { ...outcome.ok, path: current.path }
          applyRecordUpdates(next)
          refreshReviewStatus()
          void refreshIncomingReviews()
          return { ok: true, record: next }
        }
      }
      refreshReviewStatus()
      return {
        pending: Boolean(fresh?.readying || outcome.record?.readying),
        error: outcome.error || 'Review-stage confirmation is still being reconciled.',
        failure: outcome.failure || { owner: 'automatic' },
      }
    }

    refreshReviewStatus()
    return {
      error: outcome.error || 'Could not open for review.',
      failure: outcome.failure,
    }
  }, [appId, token, applyRecordUpdates, refreshReviewStatus, refreshIncomingReviews])

  const relaySubmittingIds = useMemo(() => records
    .filter((rec) => (
      rec.submission_mode === 'mobius-bot' &&
      rec.status === 'submitting' &&
      rec.relay_contribution_id
    ))
    .map((rec) => rec.id)
    .sort()
    .join('\0'), [records])

  // The relay may acknowledge before GitHub has opened the draft. Poll only
  // the exact durable ids; remounting resumes from the ledger and never creates
  // another submission.
  useEffect(() => {
    if (!relaySubmittingIds || window.mobius?.online === false) return undefined
    let cancelled = false
    let timer = null
    const poll = async () => {
      const wanted = new Set(relaySubmittingIds.split('\0'))
      const active = recordsRef.current.filter((rec) => wanted.has(rec.id))
      for (const rec of active) {
        const outcome = await fetchMobiusContributionStatus({ appId, token, rec })
        if (cancelled) return
        if (outcome.ok) {
          const next = { ...outcome.ok, path: rec.path }
          applyRecordUpdates(next)
          if (next.url) {
            window.mobius?.signal?.('contribution_submitted', {
              id: next.id,
              url: next.url,
              via: 'mobius',
              reconciled: true,
            })
          }
        }
      }
      if (!cancelled) timer = window.setTimeout(poll, 30000)
    }
    timer = window.setTimeout(poll, 1200)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [relaySubmittingIds, appId, token, applyRecordUpdates])

  const onWithdraw = useCallback(async (rec) => {
    const outcome = await withdrawMobiusContribution({ appId, token, rec })
    if (outcome.ok) {
      const next = { ...outcome.ok, path: rec.path }
      applyRecordUpdates(next)
      window.mobius?.signal?.('contribution_withdrawn', { id: rec.id })
      refreshReviewStatus()
      return { ok: next }
    }
    if (outcome.uncertain) {
      try {
        const fresh = await loadFreshContributionRecord(rec.id)
        if (fresh?.status === 'closed') {
          const next = { ...fresh, path: rec.path }
          applyRecordUpdates(next)
          return { ok: next }
        }
      } catch { /* keep the explicit uncertain result */ }
    }
    return outcome
  }, [appId, token, applyRecordUpdates, refreshReviewStatus])

  // Pause / resume following for one shipped PR, or (with `follow`: see api.js setAutopilot) start it or change how it
  // pushes. Platform endpoint (not a ledger write); on success we re-read that record so the mirrored autopilot block
  // and any cleared human_required flag land in the feed and on the PR page.
  const onSetAutopilot = useCallback(async (rec, enabled, follow = {}) => {
    const outcome = await setAutopilot({
      appId, token, recordId: rec.id, enabled, ...follow,
    })
    if (!outcome.ok) return outcome.cancelled ? outcome : { error: outcome.error || 'Could not update following.' }
    // `stale` tells the caller the change took but the record could not be read again, so its card still shows the old one until the next sync.
    try {
      const fresh = await loadFreshContributionRecord(rec.id)
      if (fresh) {
        applyRecordUpdates({ ...fresh, path: rec.path })
        return outcome
      }
    } catch { /* the next refresh reconciles */ }
    return { ...outcome, stale: true }
  }, [appId, token, applyRecordUpdates])

  // The note that a setting did not save belongs to the moment of the save: it goes when the owner moves to another screen (a view, a repository,
  // a PR page), and at the next save, successful or not.
  const pageKey = pullPage ? `${pullPage.repo}#${pullPage.number}` : ''
  useEffect(() => { setSettingsError('') }, [deskView, projectOpen, pageKey])

  const onChangeNewPrStage = useCallback(async (next) => {
    const stage = stageOf(next)
    const before = newPrStage
    setNewPrStage(stage); setSettingsError('')
    const saved = await updateAppSettings(settings => ({ ...settings, new_pr_stage: stage }))
    if (!settleSetting(saved, setNewPrStage, stage, before)) setSettingsError(SETTING_NOT_SAVED)
  }, [newPrStage])

  // Setting a review's findings aside is the owner's own note: nothing is posted anywhere. It is a checked write
  // (storage.js updateAppSettings): the note is added to the settings as the file holds them now, and the screens
  // show it only once it is saved. Resolves to whether it was; when it was not, the page says so.
  const saveIgnoredReviews = useCallback(async (change) => {
    let notes = null
    setSettingsError('')
    const saved = await updateAppSettings(settings => {
      notes = change(settings.ignored_reviews || {})
      return { ...settings, ignored_reviews: notes }
    })
    if (saved) setIgnoredReviews(notes)
    else setSettingsError(SETTING_NOT_SAVED)
    return saved
  }, [])
  // The note belongs to the review it is made on, so it names that run: a later review of the same version starts without it.
  const onIgnoreReview = useCallback((item, reason) => {
    const run = reviewsOfPr(reviewRuns, item.repo, item.number).find(review => review.item.head_sha === item.head_sha)?.run
    return saveIgnoredReviews(notes => withIgnoreNote(notes, item, reason, undefined, run))
  }, [saveIgnoredReviews, reviewRuns])
  const onUndoIgnore = useCallback(item => saveIgnoredReviews(notes => withoutIgnoreNote(notes, item)), [saveIgnoredReviews])

  // A chosen agent is saved; the Default row clears it, so windows follow the Möbius setting again.
  const onChangeReviewAgent = useCallback(async (next) => {
    const agent = next?.model ? { provider: next.provider, model: next.model, ...(next.effort ? { effort: next.effort } : {}) } : null
    const before = reviewAgent
    setReviewAgent(agent); setSettingsError('')
    const saved = await updateAppSettings(({ review_agent: _replaced, ...settings }) => (agent ? { ...settings, review_agent: agent } : settings))
    if (!settleSetting(saved, setReviewAgent, agent, before)) setSettingsError(SETTING_NOT_SAVED)
  }, [reviewAgent])

  const onToggleAutopilotDefault = useCallback(async (next) => {
    const before = autopilotDefault
    setAutopilotDefault(next); setSettingsError('')
    const saved = await updateAppSettings(settings => ({ ...settings, autopilot_default: next }))
    if (!settleSetting(saved, setAutopilotDefault, next, before)) setSettingsError(SETTING_NOT_SAVED)
  }, [autopilotDefault])


  // One explicit confirmation advances the exact current phase of an already-
  // reviewed chain. The response may contain partial progress, so merge every
  // returned ledger record rather than treating the phase as all-or-nothing.
  const onSendStack = useCallback(async (stackRecords, { requireBinding = false, stage = newPrStage } = {}) => {
    const approvedPublicationRecords = stackPublicationRecords({
      type: 'stack', records: stackRecords, total: stackRecords.length,
    })
    let freshRecords = []
    try {
      freshRecords = await loadFreshContributionRecords(
        stackRecords.map((rec) => rec.id),
      )
    } catch { /* handled by the complete-set check below */ }
    const freshById = new Map(freshRecords.map((rec) => [rec.id, rec]))
    const currentRecords = stackRecords.flatMap((approved) => {
      const current = freshById.get(approved.id)
      return current ? [{ ...current, path: current.path || approved.path }] : []
    })
    if (currentRecords.length !== stackRecords.length) {
      return {
        notAttempted: true,
        error: 'Contribute could not refresh the complete reviewed chain. Nothing was sent; try again once it reconnects.',
        failure: { owner: 'automatic' },
      }
    }
    applyRecordUpdates(currentRecords)
    const publicationRecords = stackPublicationRecords({
      type: 'stack', records: currentRecords, total: currentRecords.length,
    })
    if (!contributionPhaseApprovalIsCurrent(
      approvedPublicationRecords,
      publicationRecords,
    )) {
      return stalePublicApproval()
    }
    const updating = publicationRecords.length > 0 && publicationRecords.every(
      (rec) => rec?.plan?.action === 'pr_update',
    )
    if (updating && connRef.current.state !== 'connected') {
      return {
        notAttempted: true,
        error: 'Connect GitHub in Möbius Settings → Accounts before updating these pull requests.',
        failure: { owner: 'owner', code: 'github_not_connected' },
      }
    }
    if (!updating) {
      const decision = contributionStackDecision(
        currentRecords,
        submissionMethod,
        connRef.current.state,
      )
      if (decision.error) return {
        notAttempted: true,
        error: decision.error,
        failure: { owner: 'owner' },
      }
      if (decision.method === 'mobius') {
        return {
          notAttempted: true,
          error: 'Connect GitHub in Möbius Settings → Accounts to send this related group as your account.',
          failure: { owner: 'owner', code: 'github_not_connected' },
        }
      }
    }
    const frozenBinding = await bindingAtWrite(requireBinding)
    const unbound = writeBindingRefusal({ requireBinding, frozenBinding })
    if (unbound) return unbound
    const writeStack = updating
      ? updateContributionStack
      : submitContributionStack
    const outcome = await writeStack({
      appId,
      token,
      recordIds: currentRecords.map((rec) => rec.id),
      publicationStage: stage,
      // The owner confirmed the whole chain, including public context.
      expectedRecords: frozenBinding
        ? currentRecords.map((current) => stackRecords.find((approved) => approved.id === current.id))
        : null,
    })
    const updates = outcome.ok || outcome.records || []
    if (updates.length > 0) {
      applyRecordUpdates(updates)
    }
    if (outcome.ok) {
      window.mobius?.signal?.(
        updating ? 'contribution_stack_updated' : 'contribution_stack_submitted',
        {
          stack_id: currentRecords[0]?.plan?.stack?.id || '',
          item_count: outcome.submitted?.length || 0,
        },
      )
      refreshReviewStatus()
      return { ok: true, submitted: outcome.submitted?.length || 0 }
    }
    if (outcome.alreadyHandled) {
      try {
        const wanted = new Set(currentRecords.map((rec) => rec.id))
        const fresh = (await loadFreshContributionRecords([...wanted]))
          .filter((rec) => wanted.has(rec.id))
          .map((rec) => ({ ...rec, path: currentRecords.find((item) => item.id === rec.id)?.path }))
        if (fresh.length > 0) applyRecordUpdates(fresh)
      } catch { /* the ordinary refresh below remains authoritative */ }
      refreshReviewStatus()
      return { alreadyHandled: true }
    }
    if (outcome.uncertain) {
      let resolutions = publicationRecords.map(() => ({
        state: 'unconfirmed', record: null,
      }))
      for (let attempt = 0; attempt < 2; attempt += 1) {
        if (attempt > 0) {
          await new Promise((resolve) => window.setTimeout(resolve, 450))
        }
        try {
          const records = await loadFreshContributionRecords(
            publicationRecords.map((rec) => rec.id),
          )
          const ledger = {
            records,
            fromCache: window.mobius.online === false,
          }
          resolutions = publicationRecords.map(
            (rec) => resolveUncertainSubmission(rec, ledger),
          )
        } catch {
          resolutions = publicationRecords.map(() => ({
            state: 'unconfirmed', record: null,
          }))
        }
        if (resolutions.every(isSubmissionResolutionSettled)) break
      }
      const durable = resolutions.flatMap((item, index) => item.record
        ? [{ ...item.record, path: publicationRecords[index].path }]
        : [])
      if (durable.length > 0) applyRecordUpdates(durable)
      const summary = summarizeSubmissionResolutions(resolutions)
      if (summary.state === 'published') {
        window.mobius?.signal?.('contribution_stack_submitted', {
          stack_id: currentRecords[0]?.plan?.stack?.id || '',
          item_count: summary.published,
          reconciled: true,
        })
        refreshReviewStatus()
        return { ok: true, submitted: summary.published }
      }
      if (summary.state === 'publishing') {
        refreshReviewStatus()
        return {
          pending: true,
          publishing: summary.publishing,
          published: summary.published,
        }
      }
      refreshReviewStatus()
      if (summary.blocked > 0) {
        return {
          error: summary.published > 0
            ? 'Saved progress was restored. The remaining changes show what needs updating.'
            : 'These changes need an update before you try again.',
          failure: { owner: 'agent', code: 'review_refresh_needed' },
        }
      }
      return {
        error: 'We could not confirm the result. Reopen Contribute to check before trying again; a retry will not create duplicates.',
        failure: { owner: 'automatic' },
      }
    }
    refreshReviewStatus()
    return {
      ...(outcome.notAttempted ? { notAttempted: true } : {}),
      error: outcome.error || 'Could not submit this PR stack.',
      failure: outcome.failure,
    }
  }, [
    appId,
    token,
    newPrStage,
    submissionMethod,
    applyRecordUpdates,
    refreshReviewStatus,
    bindingAtWrite,
  ])

  // Feedback = return to the chat that created the contribution, with a small
  // draft already pointing at the exact record. Attention follow-ups can pass
  // a more specific draft. Older records may not have
  // chat_id; in that case the card says so rather than opening an ambiguous
  // new chat.
  const onFeedback = useCallback((rec, opts = {}) => {
    if (window.parent === window) {
      return { ok: false, reason: 'standalone' }
    }
    if (!rec.chat_id) {
      return { ok: false, reason: 'missing-chat' }
    }
    const draft = opts.draft || (
      'Feedback on contribution ' + rec.id +
      ' ("' + (rec.title || 'untitled') + '"): '
    )
    // App frames have an opaque origin, so `*` is required for this one hop to
    // the direct parent. AppCanvas accepts it only from the exact mounted live
    // contentWindow and narrows the message before the shell sees chat metadata.
    window.parent.postMessage(
      { type: 'moebius:open-chat', chatId: rec.chat_id, draft },
      '*')
    window.mobius?.signal?.('contribution_feedback_opened', { id: rec.id })
    return { ok: true }
  }, [])

  // Dismiss = CAS flip to abandoned (storage.js owns the If-Match dance). On
  // success the record moves to the Run's Dismissed fold in place; on a conflict the feed is
  // reloaded so the card shows whatever actually happened to it. A public record handed back by a discard (a prepared update whose PR lives on,
  // with `lifecycle_writer` on "engine") is no abandoned work: it leaves the Ready list and stays in the open list, never in Dismissed, because
  // the lists read its status (run.js), which is the PR's own.
  const onDismiss = useCallback(async (rec) => {
    const outcome = await abandonPrepared({ appId, token, rec })
    if (outcome.ok) {
      // Pure updater — the feed cache catches up on the next rescan/mount,
      // and the runtime mirror already holds the flipped record.
      const flipped = { ...outcome.ok, path: rec.path }
      applyRecordUpdates(flipped)
      refreshReviewStatus()
      window.mobius?.signal?.('contribution_dismissed', { id: rec.id })
    } else if (outcome.conflict) {
      applyRecordUpdates({ ...outcome.conflict, path: rec.path })
    } else if (outcome.gone) {
      replaceFeed(recordsRef.current.filter((item) => item.id !== rec.id))
    } else if (outcome.conflict === null) {
      const fresh = await loadFreshContributionRecord(rec.id)
      if (fresh) applyRecordUpdates({ ...fresh, path: rec.path })
    }
    return outcome
  }, [appId, token, applyRecordUpdates, replaceFeed, refreshReviewStatus])

  // Settle = the owner's exit from a finished PR that waits on them (an update that can no longer go out, a merge that never landed): one checked
  // write of the exit and what it derives (storage.js settleHeld). The record leaves Needs you in place; the other outcomes are onDismiss's.
  const onSettle = useCallback(async (rec, exit) => {
    const outcome = await settleHeld({ rec, exit })
    if (outcome.ok) {
      applyRecordUpdates({ ...outcome.ok, path: rec.path })
      window.mobius?.signal?.('contribution_settled', { id: rec.id, exit })
    } else if (outcome.conflict) {
      applyRecordUpdates({ ...outcome.conflict, path: rec.path })
    } else if (outcome.gone) {
      replaceFeed(recordsRef.current.filter((item) => item.id !== rec.id))
    } else if (outcome.conflict === null) {
      const fresh = await loadFreshContributionRecord(rec.id)
      if (fresh) applyRecordUpdates({ ...fresh, path: rec.path })
    }
    return outcome
  }, [applyRecordUpdates, replaceFeed])

  // Restore = CAS flip an archived record back to `prepared`. Mirrors onDismiss:
  // on success it moves from Dismissed back to the current Run in place; on a
  // conflict/gone the feed reloads so the card reflects reality.
  const onRestore = useCallback(async (rec) => {
    const outcome = await restoreAbandoned({ appId, token, rec })
    if (outcome.ok) {
      const flipped = { ...outcome.ok, path: rec.path }
      applyRecordUpdates(flipped)
      refreshReviewStatus()
      window.mobius?.signal?.('contribution_restored', { id: rec.id })
    } else if (outcome.conflict) {
      applyRecordUpdates({ ...outcome.conflict, path: rec.path })
    } else if (outcome.gone) {
      replaceFeed(recordsRef.current.filter((item) => item.id !== rec.id))
    } else if (outcome.conflict === null) {
      const fresh = await loadFreshContributionRecord(rec.id)
      if (fresh) applyRecordUpdates({ ...fresh, path: rec.path })
    }
    return outcome
  }, [appId, token, applyRecordUpdates, replaceFeed, refreshReviewStatus])

  // Reviews you started: one row per PR for the Agent runs page, counted in the rail.
  // The change probe also watches the Desk's open PRs, so what happens to one on GitHub reaches the Desk within its seconds.
  const ownPulls = useMemo(() => deskPullRefs(incomingReviews), [incomingReviews])
  const reviewList = useReviewList({ hub, enabled: !sendOnly && conn.state === 'connected', token, runs: reviewRuns, runsReady, lastKnown: savedCopy?.reviewRows, knownPulls: savedCopy?.reviewPulls, chats: respondChats, responses, pulls: incomingReviews, ownPulls, onOwnMoved, ignored: ignoredReviews, login, openRows: repositoryLists.openRows })
  reviewListRef.current = reviewList

  // A linked repository outside the owner's lists still opens as a project.
  const linkedRepository = projectFocus?.repository
  // A waiting agent run on a repository nothing else involves still gets its card (and so its badge).
  const runReposKey = agentRunsWaiting(reviewList.entries, new Set()).map(entry => String(entry.item.repo)).sort().join('|')
  const runRepos = useMemo(() => (runReposKey ? [...new Set(runReposKey.split('|'))] : []), [runReposKey])
  // Reviews the owner ran count as work in a repository too, though no date comes with them.
  const reviewedReposKey = reviewList.entries.map(entry => repositoryName(entry.item?.repo)).filter(Boolean).sort().join('|')
  const workHistory = useMemo(
    () => ({ ...Object.fromEntries(reviewedReposKey ? [...new Set(reviewedReposKey.split('|'))].map(repo => [repo, 0]) : []), ...workedRepos }),
    [reviewedReposKey, workedRepos],
  )
  const sourceProjects = useMemo(
    () => attachSourceProjects(sourceSnapshot, records, incomingReviews,
      linkedRepository ? [...repositoryAccess.repositories, linkedRepository] : repositoryAccess.repositories,
      linkedRepository ? [...followedRepos, linkedRepository.nameWithOwner] : followedRepos, runRepos, workHistory),
    [sourceSnapshot, records, incomingReviews, repositoryAccess.repositories, followedRepos, linkedRepository, runRepos, workHistory],
  )
  sourceProjectsRef.current = sourceProjects
  const contributionRun = useMemo(() => buildContributionRun({
    records,
    reviewStatus,
    projects: sourceProjects,
  }), [records, reviewStatus, sourceProjects])
  // The order each project's rows were shown in last, so a record that changes keeps its row where it is (run.js keepPlaces).
  const rowPlaces = useRef(new Map())
  const focusedRecord = records.find(record => record.id === reviewFocus?.recordId)
  const focusedProjectKey = sourceProjects.find(project =>
    recordsForProject(focusedRecord ? [focusedRecord] : [], project).length > 0)?.key || ''
  const routedFocusRef = useRef('')
  useEffect(() => {
    if (!reviewFocus?.recordId || !focusedReviewReady || sourceLoading || routedFocusRef.current === reviewFocus.nonce) return
    routedFocusRef.current = reviewFocus.nonce
    setProjectFocus({ key: focusedProjectKey, nonce: reviewFocus.nonce })
  }, [reviewFocus, focusedReviewReady, sourceLoading, focusedProjectKey])

  // What the shared decision of each PR is read from besides the PR itself (pr-standing.js): the desk's
  // counts and its rows decide from the same facts, so the numbers equal the rows.
  // A project's agent run that stopped, failed or asks is Needs you as well (ui/useProjectRuns.js).
  const projectRuns = useProjectRuns({ hub, enabled: !sendOnly, projects: sourceProjects })
  // What an agent or the job writes to the ledger appears by itself.
  useLedgerChanges({ hub, looks: ledgerLooks, enabled: !sendOnly, records, recordsRef, replaceFeed, historyComplete, refreshReviewStatus,
    projectRuns, chats: respondChats, reviews: reviewRuns,
    onRead: ({ worked, whole }) => {
      keepWorkedRepos(worked)
      if (!whole) return
      // Every record of the folder has been read now, also one the last pass had to leave out.
      ledgerCurrentRef.current = true
      setFromCache(false)
      setOmittedCount(0)
    } })
  // Dismissing a run that stopped, failed or never started is recorded on its cycle record; the row leaves with the next read of the runs, asked for now.
  const dismissRun = useCallback(async (key, k) => {
    const done = await dismissProjectRun(key, k)
    if (done) void hub?.refresh('projectRuns')
    return done
  }, [hub])
  const standingFacts = useMemo(() => ({ runs: reviewRuns, chats: respondChats, responses, ignored: ignoredReviews, projectRuns }), [reviewRuns, respondChats, responses, ignoredReviews, projectRuns])
  // What waits on the owner in each project: the same count its Needs you
  // card lists, so the rail and the card never disagree.
  const projectAttention = useMemo(() => Object.fromEntries(sourceProjects
    .map(project => [project.key, projectNeedsCount(project, projectRun(project).decisions, login, reviewList.entries, standingFacts)])), [sourceProjects, records, reviewStatus, login, reviewList.entries, standingFacts])
  // How many of each project's review requests are the owner's move: the number its row says, its tab's badge and Needs you count (desk.js requestsWaiting).
  const projectAsked = useMemo(() => Object.fromEntries(sourceProjects.map(project => [project.key, requestsWaiting(project.reviewRequests, login, standingFacts).length])), [sourceProjects, login, standingFacts])
  // The home's clickable counts: every number names a next step and its view.
  const deskCountsValue = useMemo(() => deskCounts({
    projects: sourceProjects,
    decisions: contributionRun.decisions,
    incoming: incomingReviews,
    records,
    login,
    reviews: reviewList.counts,
    reviewEntries: reviewList.entries,
    ...standingFacts,
  }), [sourceProjects, contributionRun, incomingReviews, records, login, reviewList.counts, reviewList.entries, standingFacts])
  // The desk's rows offer a PR's next step, and the Waiting on others block asks again, only where this Möbius can run them.
  const [capabilities] = useCapabilities(token, appId, conn.state === 'connected')
  const desk = {
    view: deskView,
    onView: setDeskView,
    counts: deskCountsValue,
    capabilities,
    login,
    records,
    runs: reviewRuns,
    respondChats,
    responses,
    ignored: ignoredReviews,
    onDismissRun: dismissRun,
    projectRuns,
    runsCut,
    incomingCut: incomingCutOf(incomingReviews),
    asked: projectAsked,
    reviews: reviewList,
    lastLooked,
    decisionsFor: project => projectRun(project).decisions,
    onOpenPull: openPullPage,
    pull: pullPage,
    onClosePull: () => { pullFocusRef.current = null; setPullPage(null) },
    renderPull: () => {
      if (!pullPage) return null
      const project = sourceProjects.find(item => item.key === pullPage.key)
        || sourceProjects.find(item => item.canonical_repo?.toLowerCase() === pullPage.repo.toLowerCase())
        || pullPage.project || null
      return renderPullRequests(project, null, null, pullPage)
    },
    // GitHub's own answer, when the last full read carried it (api.js searchCutOf), replaces the guess made from the size of a page.
    ...(incomingMore === null ? {} : { incomingCut: incomingMore }),
  }
  function projectRun(project) {
    if (!project) return contributionRun
    const run = buildContributionRun({
      records: recordsForProject(records, project), reviewStatus, projects: [project],
    })
    return { ...run, decisions: keepPlaces(rowPlaces.current, `decisions ${project.key}`, run.decisions), working: keepPlaces(rowPlaces.current, `working ${project.key}`, run.working) }
  }
  // `intent` lets a desk row open the PR straight into the window or sheet of one job (its id: 'respond' is Respond to feedback, 'merge' the Merge sheet).
  function openPullPage(project, pr, tab = 'conversation', intent = '') {
    const repo = pr?.repository?.nameWithOwner || project?.canonical_repo || ''
    if (!repo || !pr?.number) return
    pullFocusRef.current = null
    setPullPage({ key: project?.key || '', repo, number: pr.number, pr: pr.headRefOid && pr.commits ? pr : null, tab, intent, nonce: crypto.randomUUID() })
    return true
  }
  // `view` comes from the project tabs: which PRs to show, how to switch tabs,
  // and where to report the open PR count. Without it the list shows all PRs.
  function renderPullRequests(project, navigation, view = null, page = null) {
    if (page) {
      return <PullRequests key={`page:${page.repo}#${page.number}`} appId={appId} token={token} capabilities={capabilities}
        project={project} conn={conn} refreshKey={refreshKey} onChanged={refreshIncomingReviews} onReviewPosted={settleIncomingReview}
        runs={reviewRuns} respondChats={respondChats} responses={responses} onResponsesChanged={refreshResponses} runsError={runsError} onRunsChanged={refreshReviewRuns} onRunPatched={patchReviewRun} onRespondStarted={respondStarted}
        presentation="page" focusPull={page} onFocusRelease={() => {}} defaultAgent={reviewAgent} onStartAgent={startAgentTask} onOpenForReview={onMarkReady} ignoredReviews={ignoredReviews} onIgnoreReview={onIgnoreReview} onUndoIgnore={onUndoIgnore} onSetAutopilot={onSetAutopilot} onReceipt={onPullReceipt}
        records={recordsForProject(records, project)} />
    }
    return <PullRequests key={`pulls:${project?.key || 'all'}`} appId={appId} token={token} capabilities={capabilities}
      project={project} conn={conn} refreshKey={refreshKey} onChanged={refreshIncomingReviews} onReviewPosted={settleIncomingReview}
      runs={reviewRuns} respondChats={respondChats} responses={responses} onResponsesChanged={refreshResponses} runsError={runsError} onRunsChanged={refreshReviewRuns} onRunPatched={patchReviewRun} onRespondStarted={respondStarted}
      scope={view?.scope || 'all'} onScope={view?.onScope} onTotal={view?.onTotal} defaultAgent={reviewAgent} onStartAgent={startAgentTask} onOpenForReview={onMarkReady} ignoredReviews={ignoredReviews} onIgnoreReview={onIgnoreReview} onUndoIgnore={onUndoIgnore} onSetAutopilot={onSetAutopilot} onReceipt={onPullReceipt}
      onOpenPage={(pr, tab) => navigation.onOpenPull(project, pr, tab)}
      focusPull={pullFocus?.number ? pullFocus : null} focusRun={pullFocus?.runId ? pullFocus : null} onFocusRelease={releasePullFocus}
      records={recordsForProject(records, project)} onRecord={record => {
        const found = findRunItemByRecord(projectRun(project), record.id)
        if (found) navigation.onSelect(found.item.id)
      }} />
  }

  // The reads the header's "Last synced" depends on all came back: a cached ledger or a failed
  // review-request read is not a sync. The first load and every Sync ask this same question.
  const syncReadsCurrent = () => ledgerCurrentRef.current && (connRef.current.state !== 'connected' || incomingReadOkRef.current)

  // The one refresh path after the open-time sync: the header's Refresh and
  // the header's Refresh renews everything on screen — local
  // sources, the contribution feed, review requests, repositories, upstream
  // checks — and bump refreshKey so every cached PR list reloads too.
  // The owner's Sync forces every read. A quiet catch-up (the app shown again) reads GitHub's facts the way the hub's
  // own cadence does: it waits out their cooldown and awaits a read the hub already made on showing (its outcome decides
  // whether the header's time moves), so the review-request read is never queued twice.
  async function refreshEverything({ quiet = false } = {}) {
    const [sourceOk] = await Promise.all([
      refreshSources(),
      hub.refresh('ledger'),
    ])
    let upstream = null
    if (conn.state === 'connected') {
      // Every list read in the background is brought up to date in place; the Sync does not wait for it.
      if (!quiet) void syncLists()
      const incoming = quiet ? hub.catchUp('incoming') : refreshIncomingReviews()
      const [, , checked, runsOk, pullsOk] = await Promise.all([loadRepositories(), incoming, checkUpstream(token, sourceProjects), refreshReviewRuns(), reviewList.syncPulls({ quiet })])
      // `upstream` is how what Sync asked outside the app went: the upstream check, and the reads of the runs and of the reviewed PRs, which the
      // hub keeps to their own `failed` and so only answer here. A read that failed is a failed Sync, as a failed read of the review requests is.
      upstream = { ...checked, ok: checked.ok && runsOk !== false && pullsOk !== false }
      if (checked.ok) setUpstreamChecks(checked.results)
    }
    setRefreshKey(value => value + 1)
    return { ok: sourceOk && syncReadsCurrent(), upstream }
  }
  // Whether the last input was the keyboard or a pointer. A row shows its
  // hover-only controls for keyboard focus, but a mouse user who closed a
  // picker must not be left with them showing (focus returning from a text
  // field counts as focus-visible in every browser).
  useEffect(() => {
    const root = document.documentElement
    const keyboard = () => { root.dataset.input = 'keyboard' }
    const pointer = () => { root.dataset.input = 'pointer' }
    document.addEventListener('keydown', keyboard, true)
    document.addEventListener('pointerdown', pointer, true)
    return () => { document.removeEventListener('keydown', keyboard, true); document.removeEventListener('pointerdown', pointer, true) }
  }, [])
  // The workspace opens at once from the last-known copy (savedCopy, the saved feed and the project snapshot) and
  // updates quietly under a header line that says so. Only a first visit, or an account with nothing saved, waits
  // behind the opening screen, and only for what it cannot do without: the saved ledger, the project snapshot, the
  // GitHub account and the first answer of what concerns the owner (their review requests and own PRs). Latched: a
  // later manual refresh never drops the app back to the opening screen.
  const [booted, setBooted] = useState(false)
  const deskPainted = useDeskPainted(booted)
  // The first successful load and later explicit refreshes share one header history (ui/useDeskSync.js).
  const { refreshingAll, refreshNote, setRefreshNote, syncResult, syncAll, markSynced } = useDeskSync({
    refreshEverything, booted, connected: conn.state === 'connected', enabled: !sendOnly,
    facts: syncFacts({ incoming: incomingReviews, counts: deskCountsValue, projects: sourceProjects, checks: upstreamChecks, login }),
  })
  const refreshAll = () => syncAll()
  const copyReady = !!savedCopy && saved.hasFeed && !!sourceSnapshot && feedKnown
  const firstOpenReady = ledgerReady && !sourceLoading && conn.state !== 'checking' && (incomingReady || conn.state !== 'connected') && runsReady
  useEffect(() => {
    if (booted || !(copyReady || firstOpenReady)) return
    setBooted(true)
    setRefreshNote({ at: copyReady ? savedCopy.syncedAt : null, updating: true })
  }, [booted, copyReady, firstOpenReady, savedCopy])
  // The open's own reads have all answered, so the header can say how it went: they are the facts the desk shows,
  // each read once by its owner, and the quiet update ends with the last of them.
  // The reviewed PRs are read through the hub, which holds that read while the account is low on GitHub points: that is no reason to say
  // Updating… until the owner syncs, so the open ends there, as an update that did not finish.
  const pointsLow = (githubRemainingPoints() ?? Infinity) < SYNC_POLICY.lowPoints
  const openReadsAnswered = ledgerReady && !sourceLoading && conn.state !== 'checking' && (incomingReady || conn.state !== 'connected') && runsReady && (responsesReady || conn.state !== 'connected') && (reviewList.settled || pointsLow)
  const [openSynced, setOpenSynced] = useState(false)
  useEffect(() => {
    if (!booted || !openReadsAnswered || openSynced) return
    setOpenSynced(true)
    // Without a connected GitHub account there is nothing to sync. A GitHub that could not be reached is a failed update.
    if (conn.state === 'disconnected') { setRefreshNote(null); return }
    const synced = conn.state === 'connected' && !sourceError && syncReadsCurrent() && reviewList.settled && !reviewList.failed && !runsError
    setRefreshNote(old => (synced ? { at: new Date().toISOString(), failed: false } : { at: old?.at || null, failed: true }))
    if (synced) markSynced()
  }, [booted, openReadsAnswered, openSynced, conn.state, sourceError])

  const reviewRows = useMemo(() => reviewList.entries.map(slimReviewRow).filter(Boolean), [reviewList.entries])
  const reviewPulls = useMemo(() => settledPulls(reviewList.livePulls), [reviewList.livePulls])
  useDeskCopySave({ enabled: !sendOnly && openSynced, syncedAt: refreshNote?.at, failed: refreshNote?.failed, login: conn.login, incoming: incomingReviews, repositories: repositoryAccess, reviewRows, reviewPulls })
  // The repositories' lists of open PRs, read in the background once the desk's own reads have answered (ui/useBackgroundLists.js).
  const pinned = useMemo(() => pinnedRepositories(pinChoice, sourceSnapshot?.platform?.canonical_repo), [pinChoice, sourceSnapshot])
  const { syncLists } = useBackgroundLists({
    hub, lists: repositoryLists, token, sendOnly, connected: conn.state === 'connected', started: booted && incomingReady, login: conn.login, projects: sourceProjects, pinned, runs: reviewRuns, respondChats,
  })
  // In the order the Desk shows them, so the first ones a reader sees are ready first, and only once the open's own reads have answered.
  const pullsInOrder = useMemo(() => sourceProjects.flatMap(project => project.incomingReviews || []), [sourceProjects])
  usePagesAhead({ hub, lists: repositoryLists, token, enabled: !sendOnly && openSynced && conn.state === 'connected', pulls: pullsInOrder })
  // Pin is the owner's own button: saved, then shown, and the pass that follows reads the repository.
  const setPinned = useCallback(async (repo, on) => { setPinChoice(await setRepositoryPinned(repo, on)) }, [])

  // The toolbar reflects only the app's first connection/feed read. Once that
  // read settles, an unavailable GitHub status is rendered as a retryable
  // content state instead of leaving "Checking…" visible forever.
  const checking = loading && records.length === 0 && !sourceSnapshot

  // A card's Try again, and a card's automatic recheck of an unconfirmed send:
  // once the first ledger read is done, the full pass
  // (ledger, review status, connection) through the refresh coordinator, even
  // while the frame is hidden; before that, the review status on its own. One
  // card refresh runs at a time. The card sees `refreshing` while it runs and
  // `refreshDone` once it has completed, so intermediate reports are not
  // mistaken for its result.
  const [cardRefreshes, setCardRefreshes] = useState({ running: false, done: 0, outcome: '' })
  const cardRefreshRef = useRef(null)
  const cardRefresh = useCallback(() => {
    if (cardRefreshRef.current) return cardRefreshRef.current
    setCardRefreshes(state => ({ ...state, running: true }))
    const run = (async () => {
      // A read whose response never settles (network timeouts end at the
      // headers, not the body) or that fails still completes this refresh, so
      // the card returns to Try again. A late result only updates state; the
      // card's activation has already ended, so it cannot arm Confirm.
      // The completion carries its outcome: done, failed, or timeout.
      let timer, outcome = 'failed'
      const deadline = new Promise(resolve => { timer = setTimeout(() => resolve('timeout'), CARD_REFRESH_DEADLINE_MS) })
      try {
        let work
        if (ledgerReadyRef.current) {
          forceRefreshRef.current = true
          work = hub.refresh('ledger')
        } else {
          work = refreshReviewStatus()
        }
        outcome = await Promise.race([Promise.resolve(work).then(() => 'done', () => 'failed'), deadline])
      } finally {
        clearTimeout(timer)
        cardRefreshRef.current = null
        setCardRefreshes(state => ({ running: false, done: state.done + 1, outcome }))
      }
    })()
    cardRefreshRef.current = run
    return run
  }, [refreshReviewStatus])

  // Behind a chat card, hand the inline session this app's own state and
  // guarded Send handlers; there is no second publication path.
  useEffect(() => {
    onPublicationRuntime?.({
      // The ledger is loading until its first read finishes, then current, or
      // incomplete when that read could not list every contribution.
      records, ledgerReady: ledgerReady && ledgerCurrentRef.current,
      ledger: !ledgerReady ? 'loading' : ledgerCurrentRef.current ? 'current' : 'incomplete',
      reviewStatus: reviewStatus.address === reviewAddressKey ? reviewStatus : { ...reviewStatus, state: 'loading' },
      // When the card's current check was answered; a tap re-checks one older
      // than its reuse window (inline-session.js REVIEW_REUSE_MS).
      reviewCheckedAt: reviewStatus.address === reviewAddressKey && reviewStatus.state === 'ready' ? reviewStatus.fetchedAt ?? null : null,
      connection: conn.state === 'checking' ? 'checking' : conn.state, frozenBinding: conn.frozenBinding === true,
      // The relay route cannot bind a confirmed snapshot, so chat never uses it.
      // Chat sends require the binding at the moment of the write, too.
      stage: newPrStage,
      send: (rec, options) => rec?.submission_mode === 'mobius-bot' ? relayFromChatRefusal() : onSend(rec, { ...options, requireBinding: true }),
      sendStack: (stack, options) => stack?.some(rec => rec?.submission_mode === 'mobius-bot') ? relayFromChatRefusal() : onSendStack(stack, { ...options, requireBinding: true }),
      refresh: cardRefresh, refreshing: cardRefreshes.running, refreshDone: cardRefreshes.done, refreshOutcome: cardRefreshes.outcome,
    })
  }, [onPublicationRuntime, records, ledgerReady, reviewStatus, reviewAddressKey, conn, onSend, onSendStack, newPrStage, cardRefresh, cardRefreshes])

  // Staged screenshots a prepared card shows in its description.
  // A saved Respond answer's screenshots (they carry their storage path) are read from the app's storage; a prepared record's from the platform.
  const loadScreenshot = useCallback((recordId, shot) => (shot.storagePath
    ? fetchStoredScreenshot(token, appId, shot)
    : fetchContributionScreenshot(token, appId, recordId, shot)), [token, appId])

  if (sendOnly) return null
  if (!booted) {
    return (
      <div className="co-root" data-design-seed="ae1883df">
        <style>{CSS}</style>
        <BootProgress ledgerReady={ledgerReady} projectsReady={!sourceLoading} accountReady={conn.state !== 'checking'} accountConnected={conn.state === 'connected'}
          pullsReady={incomingReady} runsReady={runsReady} projectCount={sourceProjects.length} pullCount={incomingReviews.length} />
      </div>
    )
  }
  // One workspace owns project context and the exact contribution beneath it.
  return (
    <SyncHubContext.Provider value={hub}>
    <RepositoryListsContext.Provider value={repositoryLists}>
    <RowArrivalContext.Provider value={deskPainted}>
    <ScreenshotLoaderContext.Provider value={loadScreenshot}>
    <div className="co-root" data-design-seed="ae1883df">
      <style>{CSS}</style>
      {settingsOpen ? <SettingsWindow onClose={() => setSettingsOpen(false)}
        appId={appId} conn={conn} token={token} onChanged={refreshConnection}
        autopilotDefault={autopilotDefault} onToggleAutopilotDefault={onToggleAutopilotDefault}
        newPrStage={newPrStage} onChangeNewPrStage={onChangeNewPrStage}
        reviewAgent={reviewAgent} onChangeReviewAgent={onChangeReviewAgent} /> : null}
      <div className="co-header-shell">
        <Header appId={appId} fromCache={fromCache} checking={checking} onBack={projectOpen && !pullPage ? () => setProjectFocus({ key: '', nonce: crypto.randomUUID() }) : null}>
          <button type="button" className="co-btn co-toolbar-refresh" onClick={refreshAll} disabled={refreshingAll} aria-busy={refreshingAll} aria-label={NAMES.sync} aria-describedby={refreshNote?.at || refreshNote?.failed || refreshNote?.updating ? SYNC_NOTE_ID : undefined}>
            <Icon name={refreshingAll ? 'refresh' : 'github'} size={28} className={'co-icon' + (refreshingAll ? ' is-spinning' : '')} />
            <span className="co-sync-copy"><span className="co-sync-label">{refreshingAll ? <Shine>Syncing…</Shine> : NAMES.syncShort}</span>
              <SyncNote note={refreshNote} />
            </span>
          </button>
          <SettingsButton conn={conn} onOpen={openSettings} className={'co-btn co-toolbar-settings' + (selectionFocus || (sourceLoading && !sourceSnapshot && !sourceProjects.length) ? ' is-always' : '')}><Icon name="settings" size={20} /><span>{NAMES.settings}</span></SettingsButton>
        </Header>
        <div className="co-sync-result-slot" role="status" aria-live="polite">
          {syncResult ? <p key={syncResult.id} className="co-sync-result"><Icon name="check" size={16} className="co-sync-result-check" /><span><Words text={syncResult.text} /></span></p> : null}
        </div>
      </div>
      <main ref={pageRef} className="co-page is-sources">
        {selectionError ? <p className="co-run-error" role="alert">{selectionError}</p> : null}
        {settingsError ? <p className="co-run-error" role="alert">{settingsError}</p> : null}
        {selectionFocus ? <ReviewSelection selectionId={selectionFocus} appId={appId} token={token} onClose={closeSelection} onRunsChanged={refreshReviewRuns} /> : <SourceMap
          snapshot={sourceSnapshot} projects={sourceProjects} focusKey={projectFocus} desk={desk}
          onProjectOpenChange={setProjectOpen}
          renderRepositoryControls={project => (project.canonical_repo && conn.state === 'connected' ? <AlwaysLoad key={project.key} repo={project.canonical_repo} pinned={pinned.has(project.canonical_repo.toLowerCase())} onChange={setPinned} /> : null)}
          conn={conn} loading={sourceLoading} error={sourceError}
          checks={upstreamChecks} attention={projectAttention}
          railFoot={<SettingsButton conn={conn} onOpen={openSettings} className="co-rail-item is-settings"><Icon name="settings" size={15} /><span className="co-rail-label">{NAMES.settings}</span></SettingsButton>}
          addProject={options => <RepositoryPicker {...options} token={token} connected={conn.state === 'connected'} onAdded={(repo, followed) => {
            setFollowedRepos(followed)
            setRepositoryAccess(old => ({ ...old, repositories: [...old.repositories.filter(item => item.nameWithOwner.toLowerCase() !== repo.nameWithOwner.toLowerCase()), repo] }))
            setProjectFocus({ key: sourceProjects.find(project => project.canonical_repo?.toLowerCase() === repo.nameWithOwner.toLowerCase())?.key || 'external:' + repo.nameWithOwner.toLowerCase(), nonce: crypto.randomUUID() })
          }} />}
          renderActivity={(project, navigation) => (
            <>


            {project ? <GithubPullsUnavailable conn={conn} onRetry={refreshConnection} /> : null}
            {project ? <ProjectControls key={`controls:${project.key}`} appId={appId} token={token} project={project} run={projectRun(project)} loading={loading || !ledgerReady || sourceLoading || !!sourceError} onStart={startAgentTask}>
            {({ controls, progress }) => <ContributionRun
              renderPublicWork={project ? view => renderPullRequests(project, navigation, view) : null}
              reviewRequestCount={project ? projectAsked[project.key] ?? requestsWaiting(project.reviewRequests, login, standingFacts).length : 0}
              edits={project && localChangeSentence(project).edits ? <ProjectEdits key={project.key} readAt={sourceSnapshot?.generated_at} project={project} run={projectRun(project)} loadProjectDiff={loadProjectDiff} onRefresh={refreshAll} /> : null}
              editsCount={project && localChangeSentence(project).edits ? localChangeSummary(project).changed : null}
              controls={controls}
              projectProgress={progress}
              run={projectRun(project)} presentation={project ? 'project' : 'overview'}
              projectName={project?.name || 'all projects'}
              selectedId={navigation.selectedId} onSelect={navigation.onSelect} onBack={navigation.onBack}
              loading={loading} omittedCount={fromCache ? 0 : omittedCount}
              historyComplete={historyComplete} onNeedHistory={loadHistory}
              publicationPreference="github" githubState={conn.state} newPrStage={newPrStage}
              reviewStatus={reviewStatus}
              onSend={onSend} onSendStack={onSendStack} onMarkReady={onMarkReady}
              followAtSend={record => followAtSend(record, { autopilotDefault, available: conn.autopilotAvailable === true })}
              onFeedback={onFeedback} onReview={startAgentTask} onDismiss={onDismiss} onRestore={onRestore} onSettle={onSettle}
              onSetAutopilot={onSetAutopilot} onWithdraw={onWithdraw}
              onRefresh={refreshReviewStatus} loadDiff={loadFullDiff}
              focusTarget={(project?.key || '') === focusedProjectKey ? reviewFocus : null}
              focusReady={focusedReviewReady && !sourceLoading}
              onFocusConsumed={consumeReviewFocus}
              onOpenPull={project ? pr => navigation.onOpenPull(project, pr) : null}
            />}
            </ProjectControls> : null}
            </>
          )}
        />}
      </main>
    </div>
    </ScreenshotLoaderContext.Provider>
    </RowArrivalContext.Provider>
    </RepositoryListsContext.Provider>
    </SyncHubContext.Provider>
  )
}
