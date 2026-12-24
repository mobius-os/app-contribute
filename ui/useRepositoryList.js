import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { openThreads } from '../api.js'
import { discoverPull, prKey } from '../collaboration.js'
import { createRepositoryLists } from '../repository-lists.js'
import { readPageAhead } from '../pull-details.js'
import { SYNC_POLICY } from '../refresh.js'

// The app's lists of open PRs (repository-lists.js): index.jsx provides them, background reads fill them, and every
// screen of a repository shows what they hold. A screen rendered on its own keeps its lists in this one, for as long as the page lives.
export const RepositoryListsContext = createContext(null)
const standalone = createRepositoryLists()
export const useRepositoryLists = () => useContext(RepositoryListsContext) || standalone
const OPEN_DWELL_MS = 1000
const POINTER_REST_MS = 120

// The key a PR page's snapshot is kept under: the PR and the version of it that was read. `updatedAt` is in it because anything that happens on GitHub
// moves it (a comment, a review, a label), so a page opened after that reads GitHub again and never shows the tabs of an earlier visit.
// Resolving a discussion moves none of these, so the number still open is part of the key too.
export const detailKey = pr => `${prKey(pr)}:${pr.headRefOid}:${pr.baseRefOid}:${pr.baseRefName}:${pr.updatedAt || ''}:${openThreads(pr)}`

// What the page of a PR starts from: empty, or what an earlier visit or a read made ahead of the page left (pull-details.js readPageAhead).
export function pageSnapshot(lists, pr) {
  const { details } = lists.entry(pr.repository.nameWithOwner)
  const key = detailKey(pr)
  if (!details.has(key)) details.set(key, { entries: {}, stale: false })
  return details.get(key)
}

// What the open page of a PR shows. A PR that moved (a push, a comment) or that the owner asked to read again keeps the page it has
// until the new one has been read, so the page changes in place and never goes blank. `revision` counts the owner's own reads.
export function usePullPage({ pr, token, revision }) {
  const lists = useRepositoryLists()
  const [shown, setShown] = useState(null)
  const key = pr ? `${detailKey(pr)}:${revision}` : ''
  const moved = !!pr && !!shown && shown.key !== key && prKey(shown.pr) === prKey(pr)
  useEffect(() => {
    const next = pr ? { key, pr, snapshot: pageSnapshot(lists, pr) } : null
    if (!moved) { setShown(next); return undefined }
    let current = true
    void readPageAhead(token, pr, next.snapshot).then(() => { if (current) setShown(next) })
    return () => { current = false }
  }, [key])
  if (moved) return shown
  return pr ? { pr, snapshot: pageSnapshot(lists, pr) } : { pr: undefined, snapshot: null }
}

// How old the open repository's list is and whether it is being read, for the header's one sync line: `{ at, updating }`, or null while no
// repository is open or nothing is known of its list.
export function useListNote(repo) {
  const lists = useRepositoryLists()
  const subscribe = useCallback(listener => lists.subscribe(listener), [lists])
  const version = () => (repo ? lists.entry(repo).version : 0)
  useSyncExternalStore(subscribe, version, version)
  const list = repo ? lists.entry(repo) : null
  return list?.syncedAt ? { at: list.syncedAt, updating: list.data.updating } : null
}

// A repository's list on its screen: the rows and paging it holds now (from the last visit, a background read or this
// screen's own), kept up to date in place. A list confirmed current within the probe's cadence is not read
// again when the screen opens. `held` says which PR the screen is on and which it has ticked (repository-lists.js hold);
// `onFocusError(error)` hears a PR that could not be read exactly.
export function useRepositoryList({ repo, token, connected, refreshKey, publicRevision, focusRef, held, onFocusError, presentation }) {
  const lists = useRepositoryLists()
  const list = lists.entry(repo)
  const subscribe = useCallback(listener => lists.subscribe(changed => { if (changed === list.repo) listener() }), [lists, list.repo])
  const getVersion = () => list.version
  useSyncExternalStore(subscribe, getVersion, getVersion)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => (repo ? lists.hold(repo, held) : undefined), [lists, repo, held])
  // The PR pages' snapshots belong to the list, and a first-page read clears them: the page of a PR shows what GitHub says now.
  const [detailRevision, setDetailRevision] = useState(0)
  // A pointer that rests on a row reads that PR's page ahead of the click; one that only crosses it reads nothing.
  const resting = useRef(null)
  const restOn = pr => {
    clearTimeout(resting.current)
    if (pr && !pr.titlesOnly) resting.current = setTimeout(() => void readPageAhead(token, pr, pageSnapshot(lists, pr)), POINTER_REST_MS)
  }
  const readFocus = useCallback(async focus => {
    // A PR opened from the Desk comes with what the Desk knows of it: its page shows that now, and the read below updates it.
    const known = list.view.rows.get(focus.key)?.pr
    if (focus.pr && (!known || known.titlesOnly)) lists.publish(list, [focus.pr], lists.issue(list))
    const issued = lists.issue(list)
    const current = () => alive.current && focusRef.current?.key === focus.key && focusRef.current.nonce === focus.nonce
    try {
      const pr = await discoverPull(token, focus.repo, focus.number)
      if (current()) lists.publish(list, [pr], issued)
    } catch (error) {
      if (current()) onFocusError({ key: focus.key, nonce: focus.nonce, issued, message: error.message })
    }
  }, [lists, list, token, focusRef, onFocusError])
  // The first page, or with a cursor the page after what is shown. The owner's reads (Sync, a changed record, an action's
  // aftermath, Try again) begin now, so what an action did is in the answer; a screen that only opens joins a read running.
  const load = useCallback(async (cursor = null, { fresh = true } = {}) => {
    if (cursor) { await lists.loadMore(list.repo, token); return }
    // A screen that only opens brings the list up to date from what moved (a point) when it can, and joins a read already running.
    try { await lists.read(list.repo, { token, fresh, how: fresh ? 'refresh' : 'reconcile' }) } catch { return } // the list says what failed
    if (!alive.current) return
    // The owner's own reads show the PRs' pages as GitHub says now; a page that is open while the screen only updated is left as it is.
    if (fresh) { list.details.clear(); setDetailRevision(value => value + 1) }
    // Absence from the open list is not closure: re-read a pinned destination.
    const focus = focusRef.current
    if (focus && !list.view.inventory.includes(focus.key)) void readFocus(focus)
  }, [lists, list, token, focusRef, readFocus])
  // Open: the list the app already holds, updated in place unless it was confirmed lately. Sync or a changed record of
  // the owner's own: read again in place, so the rows stay where they are.
  const asked = useRef(null)
  useEffect(() => {
    if (!connected || !repo) return
    const key = `${refreshKey}|${publicRevision}`
    const moved = asked.current !== null && asked.current !== key
    asked.current = key
    if (moved) { void load(null); return undefined }
    if (presentation !== 'page') lists.opened(repo)
    if (lists.confirmedWithin(repo, SYNC_POLICY.probeMs)) return undefined
    // A list that has rows to show waits until the owner has stayed a second, so flicking through repositories reads none of them.
    const timer = setTimeout(() => { void load(null, { fresh: false }) }, list.listed ? OPEN_DWELL_MS : 0)
    return () => clearTimeout(timer)
  }, [lists, connected, repo, token, refreshKey, publicRevision])
  return { view: list.view, data: list.data, read: list.settled, syncedAt: list.syncedAt, load, readFocus, detailRevision, restOn,
    acknowledge: (keys, login) => lists.acknowledge(list.repo, keys, login) }
}
