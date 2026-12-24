// The Desk's PRs: which ones GitHub's search named for the owner, in its order, and which of those ask for their review. The PRs themselves
// are the app's one copy of each (pull-store.js), so a row says what the newest read of its PR said, whichever screen made it, and one
// that is known to be merged or closed is no row, however long the search goes on listing it. The search is behind in two more ways, for some
// seconds after the owner acted: it does not name a PR they just sent, and goes on naming a request they just answered.
import { prKey } from './collaboration.js'
import { refKey } from './pull-reads.js'
import { RECEIPT_MS } from './pull-store.js'
import { asRequested, isOpenPull } from './pull-view.js'

const same = (a, b) => a.length === b.length && a.every((item, index) => item === b[index])

export function createDeskPulls(store, { now = () => Date.now() } = {}) {
  const listeners = new Set()
  // Until when a request the owner answered stays answered, and the PRs they sent ({ repo, number }), by key: each until the search knows.
  const answered = new Map(), sent = new Map()
  let members = []
  let rows = []
  let unread = []
  const rowOf = ({ key, requested }) => {
    const pr = store.get(key)
    return pr && isOpenPull(pr) ? [requested ? asRequested(pr) : pr] : []
  }
  // The search lists the requests, then the owner's own PRs with the newest first: a PR just sent stands where the search will name it.
  function withSent(listed) {
    const first = listed.findIndex(member => !member.requested), at = first < 0 ? listed.length : first
    return [...listed.slice(0, at), ...[...sent.keys()].reverse().map(key => ({ key, requested: false })), ...listed.slice(at)]
  }
  function keep(next) {
    members = next
    for (const listener of [...listeners]) listener()
  }
  return {
    // The rows now: the same array, holding the same PRs, until one of them moves, comes or goes.
    rows() {
      const next = members.flatMap(rowOf)
      if (!same(rows, next)) rows = next
      return rows
    },
    // What a read of the search answered: its PRs, which are in the store, those that ask for the owner's review flagged.
    list(pulls) {
      const asking = new Set(pulls.filter(pr => pr.reviewRequested).map(prKey))
      for (const [key, until] of answered) if (!asking.has(key) || now() >= until) answered.delete(key)
      const named = pulls.map(prKey)
      named.forEach(key => sent.delete(key))
      keep(withSent(named.map(key => ({ key, requested: asking.has(key) && !answered.has(key) }))))
    },
    // Submitting a review answers its request on GitHub, which then stops listing
    // the PR as waiting on the owner. Say so at once instead of at the next read.
    settle(repo, number) {
      const key = refKey({ repo, number })
      if (!members.some(member => member.key === key && member.requested)) return
      answered.set(key, now() + RECEIPT_MS)
      keep(members.map(member => (member.key === key ? { ...member, requested: false } : member)))
    },
    // The owner sent these PRs ({ repo, number }): they are listed from now on. `unread`: the ones no read has brought yet.
    add(refs) {
      refs.filter(ref => !members.some(member => member.key === refKey(ref))).forEach(ref => sent.set(refKey(ref), ref))
      keep(withSent(members.filter(member => !sent.has(member.key))))
    },
    unread() {
      const next = [...sent].filter(([key]) => !store.get(key)).map(([, ref]) => ref)
      if (!same(unread, next)) unread = next
      return unread
    },
    // Without a connected account there is no list.
    clear() { answered.clear(); sent.clear(); keep([]) },
    subscribe(listener) {
      listeners.add(listener)
      const stop = store.subscribe(listener)
      return () => { listeners.delete(listener); stop() }
    },
  }
}
