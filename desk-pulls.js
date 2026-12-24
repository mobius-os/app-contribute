// The Desk's PRs: which ones GitHub's search named for the owner, in its order, and which of those ask for their review. The PRs themselves
// are the app's one copy of each (pull-store.js), so a row says what the newest read of its PR said, whichever screen made it, and one
// that is known to be merged or closed is no row, however long the search goes on listing it.
import { prKey } from './collaboration.js'
import { asRequested, isOpenPull } from './pull-view.js'

const sameRows = (a, b) => a.length === b.length && a.every((pr, index) => pr === b[index])

export function createDeskPulls(store) {
  const listeners = new Set()
  let members = []
  let rows = []
  const rowOf = ({ key, requested }) => {
    const pr = store.get(key)
    return pr && isOpenPull(pr) ? [requested ? asRequested(pr) : pr] : []
  }
  function keep(next) {
    members = next
    for (const listener of [...listeners]) listener()
  }
  return {
    // The rows now: the same array, holding the same PRs, until one of them moves, comes or goes.
    rows() {
      const next = members.flatMap(rowOf)
      if (!sameRows(rows, next)) rows = next
      return rows
    },
    // What a read of the search answered: its PRs, which are in the store, those that ask for the owner's review flagged.
    list: pulls => keep(pulls.map(pr => ({ key: prKey(pr), requested: !!pr.reviewRequested }))),
    // Submitting a review answers its request on GitHub, which then stops listing
    // the PR as waiting on the owner. Say so at once instead of at the next read.
    settle(repo, number) {
      const key = `${repo.toLowerCase()}#${number}`
      if (members.some(member => member.key === key && member.requested)) keep(members.map(member => (member.key === key ? { ...member, requested: false } : member)))
    },
    subscribe(listener) {
      listeners.add(listener)
      const stop = store.subscribe(listener)
      return () => { listeners.delete(listener); stop() }
    },
  }
}
