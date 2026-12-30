import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { failedSuites, fetchChangeProbe, isAsProbed, pullSignature } from '../api.js'
import { loadReviewRuns, moreReviewRuns } from '../collaboration.js'
import { githubPulse, runningHead } from '../github-pulse.js'
import { onceLanded, refKey } from '../pull-reads.js'
import { isNearMergeQueue } from '../pull-view.js'
import { SYNC_POLICY } from '../refresh.js'
import { hasActiveReview } from '../review-frame.js'
import { changedReviewRuns, classifyReview, heldPull, pendingRespondStarts, readReviewPulls, respondEntries, respondStartsExpireIn, reviewCounts, reviewEntries, reviewKey, reviewNotes, reviewedPulls, withRespondStart, withReviewRun } from '../review-list.js'
import { useKeptState } from './useKeptState.js'

// The one sync hub of the open app (refresh.js createSyncHub): index.jsx provides
// it, and every screen asks it to read again instead of keeping a timer of its
// own. Without one (a screen rendered on its own) a screen simply never re-reads.
export const SyncHubContext = createContext(null)
export const useSyncHub = () => useContext(SyncHubContext)

// True while a PR page covers the screen that holds the reader: that screen stays mounted under the page (Back returns to it as it was) but
// nobody sees it, so its own timers (a project's status read every five seconds, a review's clock) rest until the page closes.
export const CoveredContext = createContext(false)
export const useCovered = () => useContext(CoveredContext)

// The set of reviewed PRs changed, or the app opened: read every PR the last read does not already show as current.
const ALL_PULLS = '*'
// The owner's Sync or Retry: read every open PR again; the finished ones keep their last read (readReviewPulls).
const EVERYTHING = '**'
const NONE = []
const NO_PAGES = () => NONE
// The signature of a PR that is over.
const OVER = /\|(MERGED|CLOSED)$/
const PROBE_EVERY_MS = 24 * 60 * 60 * 1000
// GitHub's servers do not all learn of a change at once: a read can still answer with the PR as it was before the change the probe saw. So a PR
// that is still behind is read again at the next probe, this many times for one state, and then left until its state is another.
const MOST_READS = 3
// GitHub charges one point for a probe of up to this many PRs (measured: 74 cost one, 80 two); one whose checks failed is asked one list
// more than the two of any other (api.js failedSuites), so it counts for one and a half. A PR near the merge queue has the probe made
// every time only while it stays at that, the price of an open PR page; above it such a change shows within a minute.
const ONE_POINT_PULLS = 74
const NOTHING_READ = { answered: '', notes: new Map(), failed: false }

// PRs of the store by key, as `read()` picks them. The same map while it holds the same PRs, so another PR moving draws nothing here.
function useHeldPulls(store, read) {
  const shown = useRef(null)
  return useSyncExternalStore(store.subscribe, () => {
    const next = read(), before = shown.current
    if (!before || before.size !== next.size || [...next].some(([key, pr]) => before.get(key) !== pr)) shown.current = next
    return shown.current
  })
}

// The one reader of what moved, for everyone: the PRs a review belongs to, the Desk's own (`own`), those of the open PR pages (`openRows`) and the rows near a merge queue (`queueRows`).
// Every answer goes into the app's one copy of each PR (`store`), so it shows on every screen that has the PR.
// The reviewed PRs are read in full once per change of the set. After that only what is behind is read: a PR the change probe sees otherwise
// than the app holds it, and one whose review changed state (`want`), at once and alone, however many screens show it. The owner's Sync and
// Retry (`readAll`) always read, whatever the budget, every open PR; a quiet catch-up (`readAll({ quiet: true })`) asks as the probe does, so
// it waits out the cooldown, joins a read already due, and leaves the PRs the probe finds unmoved unread.
function useReviewPulls({ hub, enabled, token, store, refs, refsKey, attempt, seed, own, openRows, queueRows }) {
  const [live, setLive] = useState(NOTHING_READ)
  // The PRs that were over at the last visit (desk-copy.js settledPulls) stand as they were while nothing newer is known of them, and
  // the change probe may find them unmoved: what the app has read is never replaced by them.
  const saved = useMemo(() => new Map(seed.map(pr => [reviewKey(pr.repository.nameWithOwner, pr.number), pr])), [seed])
  const keys = useMemo(() => refs.map(refKey), [refs])
  const known = { store, saved, notes: live.notes }
  const reviewed = () => reviewedPulls(keys, known)
  const pulls = useHeldPulls(store, reviewed)
  const latest = useRef(null)
  latest.current = { refs, reviewed, held: key => heldPull(key, known), own, openRows, queueRows, answered: `${refsKey}@${attempt}` }
  // What the next read is asked for: PRs by key ({ repo, number, signature }: what the probe saw of it, none when it is read whatever the app
  // holds), and the reads of everything.
  const wanted = useRef(new Map())
  // The state the probe last saw each PR behind at, by key: { signature, reads: how many reads of it GitHub answered, out: whether one is asked
  // for that has not been answered }.
  const readFor = useRef(new Map())
  // Whether the last probe left nothing to look at again: until then the next one is made, however still the pulse stands.
  const upToDate = useRef(true)
  // Whether the newest read of the PRs failed. The hub swallows a failure into `failed` below, so a Sync that awaits the read
  // would never hear of it: readAll answers it.
  const lastReadFailed = useRef(false)
  // When the probe last confirmed the finished PRs, so it runs at most once a day while the app stays open.
  const lastProbe = useRef(0)
  // Whether the read in flight is one of everything: only then does its failure say anything of the list as a whole.
  const readingAll = useRef(false)
  // `now`: the owner's own action asked for it, so it is read whatever the budget.
  const want = useCallback((moved, { now = false } = {}) => { moved.forEach(ref => wanted.current.set(refKey(ref), ref)); return now ? hub.refresh('pulls') : hub.changed('pulls') }, [hub])
  const wantAll = useCallback(() => { wanted.current.set(ALL_PULLS, null); return hub.changed('pulls') }, [hub])
  const readAll = useCallback(({ quiet = false } = {}) => {
    wanted.current.set(quiet ? ALL_PULLS : EVERYTHING, null)
    return Promise.resolve(quiet ? hub.automatic('pulls') : hub.refresh('pulls')).then(() => !lastReadFailed.current)
  }, [hub])
  useEffect(() => {
    if (!enabled || !token) return undefined
    readFor.current = new Map()
    return hub.fact('pulls', {
      github: true,
      read: async () => {
        const asked = wanted.current
        if (!asked.size) return null
        wanted.current = new Map()
        const { refs: all, reviewed: finished, held, answered } = latest.current
        const forced = asked.has(EVERYTHING)
        const everything = readingAll.current = forced || asked.has(ALL_PULLS)
        // Finished history is finished: a full read keeps the merged and closed PRs it already holds. Only the app's own
        // reads confirm them with the probe, at most once a day; the owner's Sync never waits on them.
        const probe = !forced && Date.now() - lastProbe.current >= PROBE_EVERY_MS
        const shows = ref => { const pr = held(refKey(ref)); return !!pr && isAsProbed(pr, ref.signature) }
        const stillBehind = () => [...asked.values()].filter(ref => ref && !shows(ref))
        try {
          let behind = new Set()
          const result = await onceLanded(store, stillBehind, moved => moved.map(refKey), async moved => {
            behind = new Set(moved.map(refKey))
            if (!everything && !moved.length) return null
            if (!everything) return readReviewPulls(token, moved, behind, null, { store })
            const named = new Set(all.map(refKey)), known = finished()
            behind.forEach(key => known.delete(key)) // finished as the app holds it, and moved since: read, not kept
            return readReviewPulls(token, [...all, ...moved.filter(ref => !named.has(refKey(ref)))], null, known, { probe, store })
          }, forced ? Infinity : undefined)
          // The states asked for are answered, except where the read failed or the probe has asked for another state since.
          asked.forEach((ref, key) => {
            const state = readFor.current.get(key)
            if (!state || wanted.current.has(key) || result?.failed.includes(key)) return
            state.out = false
            if (behind.has(key)) state.reads += 1
          })
          lastReadFailed.current = !!result?.failed.length
          if (!result) return null
          if (everything && probe) lastProbe.current = Date.now()
          // A batch that failed twice keeps its PRs' last read and the read is read again once the cooldown allows: a read of
          // everything asks for everything again (finished PRs are skipped, so it costs only the open ones) and can clear the
          // failure; a partial read asks again for just the PRs that failed.
          if (result.failed.length) {
            if (everything) wanted.current.set(ALL_PULLS, null)
            result.failed.filter(key => asked.get(key)).forEach(key => wanted.current.set(key, asked.get(key)))
            setTimeout(() => void hub.automatic('pulls'), 0)
          }
          return { ...result, answered }
        } catch (error) {
          // The hub keeps a failed GitHub read wanted and reads it again after its cooldown: the PRs asked for go back, or that read finds
          // nothing to read and the failure is never retried.
          asked.forEach((ref, key) => { if (!wanted.current.has(key)) wanted.current.set(key, ref) })
          lastReadFailed.current = true
          throw error
        }
      },
      apply: result => {
        // A read of everything answers the open even when a batch failed: it ends as a failed update (as a failed read did), and
        // the read that follows clears it.
        if (result) setLive(old => {
          const next = { answered: result.everything ? result.answered : old.answered, notes: reviewNotes(old.notes, result), failed: result.everything ? result.failed.length > 0 : old.failed }
          return Object.keys(next).every(key => next[key] === old[key]) ? old : next
        })
      },
      // What the last read said stays; with none yet, the saved rows stand (the open reports the failed update itself).
      failed: () => { if (readingAll.current) setLive(old => (old.answered === latest.current.answered ? old : { ...old, answered: latest.current.answered, failed: true })) },
    })
  }, [hub, enabled, token, store])
  const hasAnswered = useRef(false)
  hasAnswered.current = !!live.answered
  const seenAttempt = useRef(attempt)
  useEffect(() => {
    const retried = attempt !== seenAttempt.current
    seenAttempt.current = attempt
    if (retried) void readAll()
    else if (refsKey) void wantAll()
  }, [refsKey, attempt, enabled, token, wantAll, readAll])
  useEffect(() => {
    if (!enabled || !token) return undefined
    // A reviewed PR that merged is finished history: the full read confirms those, at most once a day. A closed one
    // can be reopened, so it stays watched. One nothing is known of yet is being read in full already: asking what moved it as well took, on a
    // first visit with hundreds of reviews, most of the reads Möbius allows in a minute, and whatever the owner opened next failed.
    const isWatched = pr => (pr ? pr.state !== 'MERGED' : hasAnswered.current)
    const openReviewed = () => latest.current.refs.filter(ref => isWatched(latest.current.held(refKey(ref))))
    // Each PR once, whoever watches it. An open PR page's is asked too, since a resolved discussion is in no list's probe.
    const watchedPulls = () => {
      const watched = new Map()
      const add = (refs, who) => refs.forEach(({ repo, number }) => { const key = refKey({ repo, number }); watched.set(key, { ...watched.get(key), repo, number, key, [who]: true }) })
      add(openReviewed(), 'reviewed')
      add(latest.current.own, 'desk')
      add(latest.current.openRows().map(pr => ({ repo: pr.repository.nameWithOwner, number: pr.number })), 'page')
      add(latest.current.queueRows().map(pr => ({ repo: pr.repository.nameWithOwner, number: pr.number })), 'list')
      return [...watched.values()].map(ref => ({ ...ref, failed: !!failedSuites(latest.current.held(ref.key)) }))
    }
    return hub.watch(
      async () => {
        const issued = store.issue(), watched = watchedPulls()
        const signatures = await fetchChangeProbe(token, watched)
        if (!signatures) return signatures
        watched.forEach(({ key }) => { if (signatures.has(key)) store.probed(key, signatures.get(key), pullSignature, issued) })
        // What the app holds decides what is behind, not the last answer: a change made before the first answer counts, and a PR any screen
        // has read since does not. A PR GitHub does not return is not asked for when only its page shows it.
        const isBehind = ({ key, signature, reviewed, desk }) => {
          const held = latest.current.held(key)
          return !!signature && !(held ? isAsProbed(held, signature) : signature === 'gone') && (signature !== 'gone' || !!reviewed || !!desk)
        }
        const behind = watched.map(ref => ({ ...ref, signature: signatures.get(ref.key) })).filter(isBehind)
        // A read asked after the probe is newer than what the probe says: the next one tells.
        const readSince = ({ key }) => store.issuedOf(key) > issued
        // Not while a read of that state is still out, or waits for the cooldown after it failed.
        const due = behind.filter(ref => {
          const last = readFor.current.get(ref.key)
          return !readSince(ref) && (last?.signature !== ref.signature || (!last.out && last.reads < MOST_READS))
        })
        upToDate.current = !due.length && !behind.some(ref => readSince(ref) || (readFor.current.get(ref.key).out && !wanted.current.has(ref.key)))
        due.forEach(({ key, signature }) => {
          const last = readFor.current.get(key)
          readFor.current.set(key, { signature, reads: last?.signature === signature ? last.reads : 0, out: true })
        })
        if (due.length) void want(due.map(({ repo, number, signature }) => ({ repo, number, signature })))
        // One of the Desk's PRs was merged or closed: the lists are read again too, for the Desk's own list of them.
        if (due.some(({ desk, signature }) => desk && OVER.test(signature))) void hub.changed('incoming')
        return new Map([['requests', signatures.get('requests')]])
      },
      // A review request came or went: read the lists at once. The first answer is only the baseline.
      () => void hub.changed('incoming'),
      undefined,
      // No pulse sees a resolved discussion, so an open page is probed every time; and a PR just read is looked at again, since its read may lag.
      // Nor does it see the merge queue, or GitHub working out whether a PR merges after a push to its base.
      async () => {
        if (latest.current.openRows().length) return null
        const beat = await githubPulse(token, [...latest.current.own, ...openReviewed().map(ref => ({ repo: ref.repo, head: runningHead(latest.current.held(refKey(ref))) }))])
        if (!beat) return beat
        const watched = watchedPulls(), keys = watched.map(({ key }) => key)
        const nearQueue = keys.length + watched.filter(({ failed }) => failed).length / 2 <= ONE_POINT_PULLS && keys.some(key => isNearMergeQueue(latest.current.held(key)))
        return { ...beat, again: !upToDate.current || nearQueue || store.asksAgainSoon(keys) }
      },
    )
  }, [hub, enabled, token, store, want])
  return { live: useMemo(() => ({ ...live, pulls }), [live, pulls]), want, readAll }
}

// The owner's reviews for the PR reviews page and the rail's badge. A review whose PR the live read has not
// answered yet shows where it stood at the last full sync (`lastKnown`, the rows desk-copy.js saved), and
// "checking" only when there is nothing known; a PR GitHub did not return is unknown, so a stale finding
// never shows up as waiting on you once the read has answered. A read that failed keeps the saved rows (`failed`
// says so, for the header). Until the runs themselves are read (`runsReady`), the saved rows are the list.
export function useReviewList({ hub, enabled = true, token, runs, runsReady = true, lastKnown = NONE, knownPulls = NONE, chats = [], responses = [], pulls = [], ownPulls = NONE, store, openRows = NO_PAGES, queueRows = NO_PAGES, ignored, login }) {
  const raw = useMemo(() => reviewEntries(runs), [runs])
  const refs = useMemo(() => raw.map(entry => ({ repo: entry.item.repo, number: entry.item.number })), [raw])
  const refsKey = refs.map(ref => reviewKey(ref.repo, ref.number)).sort().join('|')
  const [attempt, setAttempt] = useState(0)
  const { live, want, readAll } = useReviewPulls({ hub, enabled, token, store, refs, refsKey, attempt, seed: knownPulls, own: ownPulls, openRows, queueRows })
  const pullsMoved = useCallback(pulls => want(pulls.map(({ repo, number }) => ({ repo, number }))), [want])
  const readNow = useCallback(pulls => want(pulls, { now: true }), [want])
  const retry = useCallback(() => setAttempt(value => value + 1), [])
  return useMemo(() => {
    const done = live.answered === `${refsKey}@${attempt}`
    const known = new Map(lastKnown.map(row => [row.id, row]))
    const classified = entry => ({ ...entry, ...classifyReview(entry, { login, ignored, runs, chats, responses, live: live.pulls.get(entry.id) }) })
    const reviews = !runsReady ? lastKnown.map(row => ({ ...row, saved: true })) : raw.map(entry => {
      if (live.pulls.has(entry.id) || (done && !live.failed)) return classified(entry)
      const row = known.get(entry.id)
      if (row) return { ...entry, bucket: row.bucket, confirm: row.confirm, chips: row.chips, decision: row.decision, pull: row.pull, item: entry.item.title ? entry.item : row.item, saved: true }
      return done ? classified(entry) : { ...entry, bucket: 'checking', chips: [] }
    })
    const entries = [...reviews, ...(runsReady ? respondEntries(chats, raw, pulls) : [])]
    return { entries, counts: reviewCounts(entries), checking: entries.some(entry => entry.bucket === 'checking'), settled: raw.length === 0 || done, failed: !!live.failed, livePulls: live.pulls, retry, pullsMoved, readNow, syncPulls: readAll }
  }, [raw, live, refsKey, attempt, login, ignored, runs, runsReady, lastKnown, chats, responses, pulls, retry, pullsMoved, readNow, readAll])
}

// Leaving a PR page re-reads the runs: whatever happened there shows on the Desk at once.
function usePullPageExit(pullPageOpen, refresh) {
  const hadPullPage = useRef(false)
  useEffect(() => {
    if (pullPageOpen) { hadPullPage.current = true; return }
    if (!hadPullPage.current) return
    hadPullPage.current = false
    void refresh()
  }, [pullPageOpen, refresh])
}

// The review runs the Desk's rows wear their frames from, with the live
// Respond-to-feedback conversations that come in the same list (another agent
// job on a PR). The hub's `runs` fact reads them: every 10 s while a review or
// conversation is at work, every 30 s otherwise, at once when the frame is shown
// again, on Sync (the returned `refresh`), and whenever a PR page or the review
// link starts, stops or re-reads a review (`onRunsChanged` in PullRequests and
// ReviewSelection). This is the one copy of the runs: the PR page reads it too,
// and `patch` shows an action's own answer in it. These are reads of the
// platform's review list, not of GitHub, though loadReviewRuns may re-check
// GitHub for a run that still waits on it, at most once a minute per run.
// A Respond conversation the owner just started (`respondStarted`) is shown at
// once and read for at once, so its PR does not keep its old state until the next read.
// It stands in only until a read lists it or its own deadline passes, whether reads succeed or not.
export function useDeskReviewRuns({ hub, token, appId, connState, pullPageOpen, onReviewsMoved }) {
  // The runs last shown (`shown`) also tell which review changed state since (a read of a
  // changed review hands it to onReviewsMoved; the owner's own action does not).
  const [runs, show, shown] = useKeptState(NONE)
  const [listedChats, keepListed] = useKeptState(NONE)
  const [startedChats, keepStarted, started] = useKeptState(NONE)
  const respondChats = useMemo(() => [...listedChats, ...startedChats], [listedChats, startedChats])
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const lastReadFailed = useRef(false)
  const enabled = connState === 'connected'
  // The list is paged (collaboration.js): the first page holds every run that is not finished and the newest finished ones, and says so in `cut` when older
  // finished runs exist. Reading more (readMore) adds older finished runs; they are kept across the reads that follow, which only ever return the first page.
  const firstPage = useRef([])
  const older = useRef({ read: false, runs: [], cursor: null, hasMore: false })
  const meta = useRef({ cut: '', cursor: null })
  const [cut, setCut] = useState('')
  const [more, setMore] = useState({ busy: false, error: '' })
  const withOlder = useCallback(first => { const have = new Set(first.map(run => run.id)); return [...first, ...older.current.runs.filter(run => !have.has(run.id))] }, [])
  const movedRef = useRef(onReviewsMoved)
  movedRef.current = onReviewsMoved
  useEffect(() => {
    if (!enabled) return undefined
    return hub.fact('runs', {
      read: async () => {
        try {
          const list = await loadReviewRuns(token, appId)
          lastReadFailed.current = false
          return list
        } catch (error) {
          lastReadFailed.current = true
          throw error
        }
      },
      apply: list => {
        firstPage.current = list.runs || []
        const merged = withOlder(firstPage.current)
        const moved = changedReviewRuns(shown.current, merged)
        show(merged)
        meta.current = { cut: older.current.read && list.cut !== 'any' ? (older.current.hasMore ? 'finished' : '') : list.cut || '', cursor: older.current.read ? older.current.cursor : list.next_cursor || null }
        setCut(meta.current.cut)
        const listed = list.respond_chats || []
        keepListed(listed)
        keepStarted(pendingRespondStarts(started.current, listed, Date.now(), SYNC_POLICY.respondStartGraceMs))
        setError('')
        if (moved.length) movedRef.current?.(moved)
      },
      failed: failure => setError(failure.message),
      every: { live: SYNC_POLICY.runsLiveMs, idle: SYNC_POLICY.runsIdleMs },
      live: list => started.current.length > 0 || (!!list && (hasActiveReview(list.runs) || (list.respond_chats || []).length > 0)),
    })
  }, [hub, enabled, token, appId, show, shown, keepListed, keepStarted, started, withOlder])
  // A start also ends at its own deadline: when reads fail there is no apply to prune it.
  useEffect(() => {
    const wait = respondStartsExpireIn(startedChats, Date.now(), SYNC_POLICY.respondStartGraceMs)
    if (wait === null) return undefined
    const timer = setTimeout(() => keepStarted(pendingRespondStarts(started.current, [], Date.now(), SYNC_POLICY.respondStartGraceMs)), wait)
    return () => clearTimeout(timer)
  }, [startedChats, keepStarted, started])
  // Answers whether the newest read of the runs went through, so a Sync can say so (the hub keeps a failed read to `failed` above).
  const refresh = useCallback(() => Promise.resolve(hub.refresh('runs')).then(() => !lastReadFailed.current), [hub])
  // The owner asks for the older finished runs: one page more, kept. A page that cannot be read leaves the list as it was and says so.
  const readMore = useCallback(async () => {
    const cursor = meta.current.cursor
    if (!cursor || more.busy) return
    setMore({ busy: true, error: '' })
    try {
      const page = await moreReviewRuns(token, appId, { runs: [], has_more: true, next_cursor: cursor })
      const known = new Set(older.current.runs.map(run => run.id))
      older.current = { read: true, runs: [...older.current.runs, ...(page.runs || []).filter(run => !known.has(run.id))], cursor: page.next_cursor || null, hasMore: page.has_more === true }
      show(withOlder(firstPage.current))
      meta.current = { cut: older.current.hasMore ? 'finished' : '', cursor: older.current.cursor }
      setCut(meta.current.cut)
      setMore({ busy: false, error: '' })
    } catch {
      setMore({ busy: false, error: 'The older reviews could not be read just now. Try again.' })
    }
  }, [token, appId, show, withOlder, more.busy])
  const respondStarted = useCallback(chat => {
    keepStarted(withRespondStart(started.current, { ...chat, state: 'running', at: Date.now() }))
    void refresh()
  }, [keepStarted, started, refresh])
  useEffect(() => {
    if (connState === 'checking') return
    if (connState !== 'connected') { setReady(true); return }
    void refresh().finally(() => setReady(true))
  }, [connState, refresh, token, appId])
  // An owner action's own answer replaces that run in the shared copy; reads begun before it must not land.
  const patch = useCallback(run => {
    hub.supersede('runs')
    show(withReviewRun(shown.current, run))
  }, [hub, show, shown])
  usePullPageExit(pullPageOpen, refresh)
  return { runs, respondChats, error, ready, refresh, patch, respondStarted, runsCut: { cut, busy: more.busy, error: more.error, onMore: cut === 'finished' ? readMore : null } }
}
