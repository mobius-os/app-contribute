// The one copy of each PR the app holds. The Desk, the repositories' lists, the reviewed PRs and an open PR page keep which
// PRs they show and read the PRs themselves here, so what any of them learns shows on all of them at once.
//   order      a read takes its number when it is asked (`issue`), not when it answers: an older answer that lands late never
//              replaces a newer one, so no screen goes back to what a PR looked like before
//   identity   an answer that says what is already held keeps the object held, so nothing that shows it is drawn again
//   wholeness  a row that holds only its titles never replaces a whole PR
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
function ownFacts({ reviewRequested, mergedAt, ...pr }) {
  return mergedAt ? { ...pr, mergedAt } : pr
}

export function createPullStore() {
  const held = new Map()
  const listeners = new Set()
  let last = SAVED

  function takeOne(pr, issued) {
    const key = prKey(pr), before = held.get(key)
    if (before && (issued < before.issued || (pr.titlesOnly && !before.pr.titlesOnly))) return { key, pr: before.pr, moved: false }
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
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
  }
}
