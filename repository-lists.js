// The lists of open PRs of the repositories, kept in one place: the screen of a repository opens from what is
// known of its list (the last visit's copy, an earlier read, or a background read) and updates it in place, and the
// background reads (ui/useBackgroundLists.js) fill the same lists before anyone asks. Each entry is what the PR list
// screen used to keep for itself while the app was open: the rows and paging (`view`, `data`) and the PRs' pages
// (`details`, one for each PR: pull-parts.js). The PRs of its rows are the app's one copy of each (pull-store.js), so what any other screen learns of one shows on
// its row too, and what a list learns shows everywhere. A list is read one way at a time per repository:
//   refresh    the first page in full, in place; with no list yet, the titles first and the details behind them
//   reconcile  ask which PRs moved (a point), read only those, drop the ones that closed, take in the new ones
import { PAGE_SIZE, baseTip, discoverPulls, mergeSelection, prKey } from './collaboration.js'
import { readListProbe, readPullGroups, readTitles, unanswered } from './list-reads.js'
import { isAsProbed, moveSignature, openThreads } from './api.js'
import { onceLanded } from './pull-reads.js'
import { SAVED, createPullStore } from './pull-store.js'
import { emptyPullView, isNearMergeQueue, isOpenPull, observePulls } from './pull-view.js'
import { receiptChange } from './receipt-change.js'

const NO_ANSWER = 'GitHub did not answer. Sync to try again.'
const NO_SELECTION = new Set()

// `loading` is a read with nothing to show (the skeleton); `updating` one that changes a list already shown; `partial`
// that some rows still hold only their titles.
const settledData = (page = {}) => ({ total: page.total || 0, hasNextPage: !!page.hasNextPage, endCursor: page.endCursor || null, loading: false, updating: false, partial: false, error: '' })

// A list nothing is known of is waiting to be read: a screen shows placeholders for it, never an empty list.
const unknownData = () => ({ ...settledData(), loading: true })
const NO_FIRST = Object.freeze({ keys: [], total: 0, hasNextPage: false, endCursor: null })

const newEntry = repo => ({
  repo, version: 0,
  view: emptyPullView(), data: unknownData(), first: NO_FIRST,
  details: new Map(), requestId: 0, holds: new Set(),
  // `listed`: there is a list to show (restored, or read). `settled`: a read has finished, with an answer or an error.
  // `sessionRead`: a read of this visit answered in full, so what the list shows is no older than the open. `counted`: it is
  // empty only because a count said so (applyCounts): that is asked again at every open, so the copy does not keep it.
  listed: false, settled: false, sessionRead: false, counted: false, syncedAt: '', openedAt: '',
})

export function createRepositoryLists({ now = () => Date.now(), pulls: store = createPullStore() } = {}) {
  const entries = new Map()
  const listeners = new Set()
  const flights = new Map()
  const stamp = () => new Date(now()).toISOString()

  function entry(repo) {
    const key = repo.toLowerCase()
    if (!entries.has(key)) entries.set(key, newEntry(key))
    return entries.get(key)
  }
  // `confirmed`: only the time the list was last known current moved, so nothing needs saving.
  function notify(list, { confirmed = false } = {}) {
    list.version += 1
    for (const listener of listeners) listener(list.repo, { confirmed })
  }
  function setData(list, patch) {
    list.data = { ...list.data, ...patch }
    notify(list)
  }
  const issue = () => store.issue()

  // What GitHub shows of a PR now is told to its page, which forgets as current the parts the PR has moved on from (pull-parts.js moved).
  function forgetPages(list, pulls) {
    for (const pr of pulls.filter(pr => !pr.titlesOnly)) list.details.get(prKey(pr))?.moved(pr)
  }

  // Whether the app knows the PR merged or closed: it is no row of an open list then, and no part of its count, whoever learned it and
  // however long GitHub's search goes on naming it. A page that has it open keeps it (`pinned`).
  const isOver = key => { const pr = store.get(key); return !!pr && !isOpenPull(pr) }

  // Shows the PRs as the store holds them now, so the screens holding this list (selection, a focused PR) hear the
  // change as it lands. `inventory` is the list's membership and order; `data` is what the read leaves.
  function show(list, { inventory = list.view.inventory, announce = false, data = null } = {}) {
    const before = list.view
    const pinned = [...list.holds].map(hold => hold.focus()).filter(Boolean)
    const open = inventory.filter(key => !isOver(key)), left = inventory.length - open.length
    list.view = observePulls(before, store, { inventory: open, pinned })
    if (data) list.data = { ...list.data, ...data }
    if (left) {
      list.data = { ...list.data, total: list.data.total - left }
      list.first = { ...list.first, keys: list.first.keys.filter(key => !isOver(key)), total: list.first.total - left }
    }
    for (const hold of list.holds) hold.published?.({ before, after: list.view, announce })
    notify(list)
  }

  // Every writer of a list gives its answer through here: the PRs to the store, and the list shows what that leaves.
  let publishing = null
  function publish(list, pulls, issued, showing) {
    publishing = list
    try { store.take(pulls, issued) } finally { publishing = null }
    show(list, showing)
  }

  // A PR moved for whoever read it (the Desk, a review, a page, another list): every list that has it shows it in place, and the page
  // kept of it hears of it, on a list or not.
  store.subscribe(moved => {
    for (const list of entries.values()) {
      forgetPages(list, [...moved].map(store.get))
      if (list !== publishing && [...moved].some(key => list.view.rows.has(key))) show(list)
    }
  })

  // What the owner did to a PR, once confirmed (receipt-change.js), shows at once in every list and on every other screen that has it.
  const confirm = (pr, receipt) => store.settle(prKey(pr), held => receiptChange(held, receipt))

  // The screens that hold this list say which PR they focus and which they have ticked: a read keeps those rows.
  function hold(repo, held) {
    const list = entry(repo)
    list.holds.add(held)
    return () => { list.holds.delete(held) }
  }
  const selectedKeys = list => new Set([...list.holds].flatMap(held => [...(held.selected?.() || NO_SELECTION)]))

  // The first page in full. A first-page refresh must not discard selections from later pages: they are read too.
  async function readFirstPage(list, token, id) {
    const first = await discoverPulls(token, list.repo)
    let page = first
    while (page.hasNextPage && [...selectedKeys(list)].some(key => !page.pulls.some(pr => prKey(pr) === key))) {
      if (id !== list.requestId) return null
      const more = await discoverPulls(token, list.repo, page.endCursor)
      page = { ...more, pulls: mergeSelection(page.pulls, more.pulls) }
    }
    return id === list.requestId ? { first, page } : null
  }

  function settle(list) {
    Object.assign(list, { listed: true, settled: true, sessionRead: true, counted: false, syncedAt: stamp() })
  }

  // `announce`: the owner asked for this read, so a notice the screen still shows about an earlier change is cleared by it.
  async function refreshPage(list, token, id, announce) {
    const issued = issue()
    const read = await readFirstPage(list, token, id)
    if (!read) return
    const { first, page } = read
    list.first = { keys: first.pulls.map(prKey), total: first.total, hasNextPage: first.hasNextPage, endCursor: first.endCursor }
    settle(list)
    publish(list, page.pulls, issued, { inventory: page.pulls.map(prKey), announce, data: settledData(page) })
  }

  // A repository with no list yet: the titles at once (about a second), then the details in groups behind them.
  async function readTitlesFirst(list, token, id, announce) {
    const issued = issue()
    const light = await readTitles(token, list.repo)
    if (id !== list.requestId) return
    const keys = light.pulls.map(prKey)
    list.first = { keys, total: light.total, hasNextPage: light.hasNextPage, endCursor: light.endCursor }
    Object.assign(list, { listed: true, settled: true })
    // A row that is already whole (the last visit's, restored while this read was out) is not replaced by one with less in it (pull-store.js).
    publish(list, light.pulls, issued, { inventory: keys, announce, data: { ...settledData(light), updating: true, partial: true } })
    await readPullGroups(token, light.pulls.map(pr => ({ repo: list.repo, number: pr.number })), { store })
    if (id !== list.requestId) return
    settle(list)
    setData(list, { updating: false, partial: false })
  }

  // A list whose rows are whole can be brought up to date from what moved, the last visit's copy too.
  const canReconcile = list => list.listed && !list.data.partial

  // Asks what moved in these lists, their open discussions too: Map(repo -> probe). Each probe carries its question's number (`issued`), so a
  // PR read after it is known to be newer than what it says.
  async function probe(token, repos) {
    const issued = issue()
    return new Map([...await readListProbe(token, repos, { threads: true })].map(([repo, answer]) => [repo, { ...answer, issued }]))
  }

  // What a probe says of a list's page: the PRs in the order GitHub lists them (`inventory`) and how many there are (`total`), those the app does
  // not hold as GitHub does (`moved`: they changed, came, or hold only their titles), the others under their base's tip as it is now
  // (`standing`; `rebased` when one of those moved, which moves nothing else of the PR) and whether the list shows exactly that. A PR that is
  // over, as the probe has it too, is only still named by GitHub's search: it is left out, so nothing is read for it.
  const keyIn = (list, number) => `${list.repo}#${number}`
  function compare(list, { pulls: named, issued, ...found }) {
    for (const { number, signature } of named) store.probed(keyIn(list, number), signature, moveSignature, issued)
    const isBehind = ({ number, signature, waiting }) => {
      const key = keyIn(list, number), known = store.get(key)
      if (!known || known.titlesOnly) return true
      if (store.issuedOf(key) > issued) return false
      return !isAsProbed(known, signature, moveSignature) || (Number.isInteger(waiting) && waiting !== openThreads(known)) || (!list.sessionRead && unanswered(known))
    }
    const moved = named.filter(isBehind)
    const pulls = named.filter(one => moved.includes(one) || !isOver(keyIn(list, one.number)))
    const total = found.total - named.length + pulls.length
    const inventory = pulls.map(found => keyIn(list, found.number))
    const sameMembers = inventory.length === list.view.inventory.length && inventory.every((key, index) => key === list.view.inventory[index])
    const stood = pulls.filter(found => !moved.includes(found)).map(({ number, base }) => ({ base, known: store.get(keyIn(list, number)) }))
    return {
      inventory, moved, total, current: !moved.length && sameMembers && total === list.first.total,
      standing: stood.map(({ base, known }) => ({ ...known, ...base })),
      rebased: stood.some(({ base, known }) => baseTip(base) !== baseTip(known) || base.baseRefOid !== known.baseRefOid),
    }
  }

  // What a probe says of a list read in full this visit and not paged past its first page: `current` (its time moves, and
  // nothing needs saving), `behind` GitHub (a row of the first page moved, a PR came or went, or the total changed, so a
  // repository above a page is found too), or `unchecked` (a list read some other way, or one the owner paged past, is not the
  // probe's to settle: another read would collapse the pages they opened).
  function checkAgainst(repo, asked) {
    const list = entry(repo)
    if (!list.listed || !list.sessionRead || list.data.partial || pagedPast(list)) return 'unchecked'
    if (!compare(list, asked).current) return 'behind'
    list.syncedAt = stamp()
    notify(list, { confirmed: true })
    return 'current'
  }

  async function reconcile(list, token, id, announce, asked = null) {
    const found = asked || (await probe(token, [list.repo])).get(list.repo)
    if (!found) throw new Error(NO_ANSWER)
    if (id !== list.requestId) return undefined
    // A list that grows past a page, or shrinks to one, has another paging: that is read, not worked out from a probe.
    const more = found.total > PAGE_SIZE
    if (more !== list.first.hasNextPage || pagedPast(list)) return refreshPage(list, token, id, announce)
    return onceLanded(store, () => compare(list, found), ({ moved }) => moved.map(({ number }) => keyIn(list, number)), difference => (id === list.requestId ? bringUpToDate(list, token, id, found, difference) : undefined), announce ? found.issued : undefined)
  }

  async function bringUpToDate(list, token, id, found, { inventory, moved, total, standing, rebased, current }) {
    if (current && !rebased && list.sessionRead) { list.syncedAt = stamp(); list.data = { ...list.data, updating: false }; return notify(list, { confirmed: true }) }
    const read = await readPullGroups(token, moved.map(({ number }) => ({ repo: list.repo, number })), { store })
    if (id !== list.requestId) return
    // A PR GitHub no longer returns, or returns closed since the probe (it moved away, was deleted, merged), leaves the list.
    const readAgain = new Set(moved.map(({ number }) => keyIn(list, number))), got = new Set(read.filter(isOpenPull).map(prKey))
    const kept = inventory.filter(key => !readAgain.has(key) || got.has(key))
    // GitHub's cursor names a place in the list, so the page after this one still begins there.
    const more = found.total > PAGE_SIZE
    list.first = { keys: kept, total: total - inventory.length + kept.length, hasNextPage: more, endCursor: more ? list.first.endCursor : null }
    settle(list)
    publish(list, standing, found.issued, { inventory: kept, data: settledData(list.first) })
  }

  async function perform(list, token, how, announce, asked) {
    const id = ++list.requestId
    setData(list, { loading: !list.listed, updating: list.listed, error: '' })
    try {
      if (how === 'reconcile' && canReconcile(list)) await reconcile(list, token, id, announce, asked)
      else if (list.listed) await refreshPage(list, token, id, announce)
      else await readTitlesFirst(list, token, id, announce)
    } catch (error) {
      if (id === list.requestId) { list.settled = true; setData(list, { loading: false, updating: false, error: error.message }) }
      throw error
    }
  }

  // A list the owner has paged past its first page is theirs until they ask for a read (Sync, an action): another read would
  // collapse the pages they opened, and the PR they have open with them.
  const pagedPast = list => list.view.inventory.length > list.first.keys.length

  // Reads the list of a repository: `refresh` or `reconcile` (see the top). A read already running is joined, not
  // repeated: a refresh covers a reconcile, and a refresh asked for while a reconcile runs follows it. A read the owner
  // asks for after what they just did (`fresh`: an action, Sync) never joins one that began before it, and the answer of
  // that older read is dropped, so a list from before the action never shows again.
  function read(repo, { token, how = 'refresh', fresh = false, probe: asked = null }) {
    const list = entry(repo)
    if (!fresh && list.listed && pagedPast(list)) return Promise.resolve()
    const running = flights.get(list.repo)
    if (running && !fresh && (running.how === how || how === 'reconcile')) return running.promise
    if (running && fresh) list.requestId += 1
    const promise = (async () => {
      if (running) await running.promise.catch(() => {})
      // What was asked before the read this one follows is older than what that read showed: it asks again.
      await perform(list, token, how, fresh, running ? null : asked)
    })().finally(() => { if (flights.get(list.repo)?.promise === promise) flights.delete(list.repo) })
    flights.set(list.repo, { how, promise })
    return promise
  }

  // The next page, when the owner asks for it.
  async function loadMore(repo, token) {
    const list = entry(repo)
    if (!list.data.hasNextPage) return
    const id = ++list.requestId, issued = issue()
    setData(list, { loading: true, error: '' })
    try {
      const next = await discoverPulls(token, list.repo, list.data.endCursor)
      if (id !== list.requestId) return
      publish(list, next.pulls, issued, { inventory: [...new Set([...list.view.inventory, ...next.pulls.map(prKey)])], data: { ...settledData(next), partial: list.data.partial } })
    } catch (error) {
      if (id === list.requestId) setData(list, { loading: false, error: error.message })
    }
  }

  const onScreen = () => [...entries.values()].filter(list => list.holds.size).map(list => list.repo)

  // The rows whose PR page is open, for the change probe: the lists' own probe asks for no discussions.
  const openRows = () => [...entries.values()].flatMap(list => [...list.holds].map(held => list.view.rows.get(held.opened?.())?.pr)).filter(pr => pr && !pr.titlesOnly)

  // The rows of the lists on screen that the merge queue can take or let go, for the change probe too: the lists' own is made less often.
  const queueRows = () => [...entries.values()].filter(list => list.holds.size).flatMap(list => [...list.view.rows.values()].map(({ pr }) => pr)).filter(pr => !pr.titlesOnly && isNearMergeQueue(pr))

  // Whether GitHub is still working out if a PR of these lists merges, so the next probe comes soon.
  const asksAgainSoon = repos => repos.some(repo => store.asksAgainSoon(entry(repo).view.inventory))

  // Whether the list was confirmed current within `ms`.
  const confirmedWithin = (repo, ms) => !!entry(repo).syncedAt && now() - Date.parse(entry(repo).syncedAt) < ms

  function opened(repo) {
    const list = entry(repo)
    list.openedAt = stamp()
    notify(list)
  }

  // The counts of open PRs of repositories nothing has read: none shows its empty list at once, and a saved empty list
  // that GitHub now says is not empty is no longer known, so opening it reads instead of saying there is nothing.
  function applyCounts(counts) {
    for (const [repo, total] of counts) {
      const list = entry(repo)
      if (total === 0 && !list.sessionRead) {
        list.view = emptyPullView()
        list.first = NO_FIRST
        Object.assign(list, { listed: true, settled: true, counted: true, syncedAt: stamp() })
        setData(list, settledData())
      } else if (total > 0 && list.listed && !list.sessionRead && !list.view.inventory.length) {
        Object.assign(list, { listed: false, counted: false, syncedAt: '' })
        setData(list, unknownData())
      }
    }
  }

  // The lists restored from the last visit. Anything a read has already answered is newer than the copy.
  function restore(saved) {
    for (const copy of saved) {
      const list = entry(copy.repo)
      list.openedAt ||= copy.openedAt
      if (list.listed) continue
      const keys = copy.pulls.map(prKey)
      store.take(copy.pulls, SAVED)
      list.view = observePulls(emptyPullView(), store, { inventory: keys })
      list.first = { keys, total: copy.total, hasNextPage: copy.hasNextPage, endCursor: copy.endCursor }
      Object.assign(list, { listed: true, settled: true, counted: false, syncedAt: copy.syncedAt })
      setData(list, settledData(copy))
    }
  }

  // The lists of another account are not this one's: what was only restored, not read, goes.
  function forgetRestored() {
    store.forgetSaved()
    for (const list of entries.values()) {
      if (list.sessionRead || !list.listed) continue
      Object.assign(list, { view: emptyPullView(), first: NO_FIRST, listed: false, settled: false, syncedAt: '', openedAt: '' })
      setData(list, unknownData())
    }
  }

  // What the next visit opens from: the first page of every list that is whole (its titles-only rows are not) and read,
  // not just counted.
  function listsToSave() {
    return [...entries.values()].filter(list => list.listed && list.syncedAt && !list.data.partial && !list.counted).map(list => ({
      repo: list.repo, syncedAt: list.syncedAt, openedAt: list.openedAt,
      total: list.first.total, hasNextPage: list.first.hasNextPage, endCursor: list.first.endCursor,
      pulls: list.first.keys.map(key => list.view.rows.get(key)?.pr).filter(pr => pr && !pr.titlesOnly),
    }))
  }

  return {
    pulls: store, entry, hold, onScreen, openRows, queueRows, asksAgainSoon, issue, publish, show, probe, read, loadMore, confirm, checkAgainst, confirmedWithin, opened, applyCounts, restore, forgetRestored, listsToSave,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
  }
}
