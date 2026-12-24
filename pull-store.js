// The one copy of each PR the app holds. The Desk, the repositories' lists, the reviewed PRs and an open PR page keep which
// PRs they show and read the PRs themselves here, so what any of them learns shows on all of them at once.
//   order      a read takes its number when it is asked (`issue`), not when it answers: an older answer that lands late never
//              replaces a newer one, so no screen goes back to what a PR looked like before
//   identity   an answer that says what is already held keeps the object held, so nothing that shows it is drawn again
//   wholeness  a row that holds only its titles never replaces a whole PR, and a whole PR always replaces such a row
import { prKey } from './collaboration.js'

// The number of what a saved copy held: older than any read of this visit.
export const SAVED = 0

export function sameValue(a, b) {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => Object.hasOwn(b, key) && sameValue(a[key], b[key]))
}

// What is said of a PR by the list it came in, not by the PR: whether it asks for the owner's review belongs to the Desk's search. And an
// exact read says `mergedAt: null` of a PR that did not merge, which the lists do not ask for: that is no difference.
function ownFacts(pr) {
  if (!('reviewRequested' in pr) && (!('mergedAt' in pr) || pr.mergedAt)) return pr
  const { reviewRequested, mergedAt, ...own } = pr
  return mergedAt ? { ...own, mergedAt } : own
}

// Two saved copies carry no order of their own: the one that saw GitHub's later change is the newer.
const olderCopy = (pr, before, issued) => issued === SAVED && before.issued === SAVED && !(Date.parse(pr.updatedAt || '') > Date.parse(before.pr.updatedAt || ''))

export function createPullStore() {
  const held = new Map()
  const listeners = new Set()
  const out = new Map()
  let last = SAVED

  function takeOne(pr, issued) {
    const key = prKey(pr), before = held.get(key)
    const completes = before?.pr.titlesOnly && !pr.titlesOnly
    if (before && !completes && (issued < before.issued || (pr.titlesOnly && !before.pr.titlesOnly) || olderCopy(pr, before, issued))) return { key, pr: before.pr, moved: false }
    const next = ownFacts(pr)
    const now = before && sameValue(before.pr, next) ? before.pr : next
    held.set(key, { pr: now, issued })
    return { key, pr: now, moved: now !== before?.pr }
  }

  return {
    // The number of a read about to be asked.
    issue: () => ++last,
    // Takes what a read answered (`issued`: its number). Answers the same PRs as the app holds them now, in the same order, and tells the
    // listeners which moved (their keys, in one call) once all of them are in.
    take(pulls, issued) {
      const taken = pulls.map(pr => takeOne(pr, issued))
      const moved = new Set(taken.filter(one => one.moved).map(one => one.key))
      if (moved.size) for (const listener of [...listeners]) listener(moved)
      return taken.map(one => one.pr)
    },
    get: key => held.get(key)?.pr,
    issuedOf: key => held.get(key)?.issued ?? -Infinity,
    // What only a saved copy said (another account's, say) goes: no read of this visit stands behind it.
    forgetSaved() { for (const [key, { issued }] of held) if (issued === SAVED) held.delete(key) },
    // An exact read of these PRs, numbered `issued`, is out; `answer` settles once what it said is in here. Whoever finds one of them behind
    // GitHub waits for that read (`landing`, null when none is out) and compares again, so one move is read once however many screens saw it.
    // `after` waits only for the reads asked after that number.
    reading(keys, issued, answer) {
      const read = { issued }
      read.landed = answer.then(() => {}, () => {}).then(() => { for (const key of keys) if (out.get(key) === read) out.delete(key) })
      for (const key of keys) out.set(key, read)
    },
    landing(keys, after = SAVED) {
      const reads = new Set(keys.map(key => out.get(key)).filter(read => read?.issued > after))
      return reads.size ? Promise.all([...reads].map(read => read.landed)) : null
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
  }
}
