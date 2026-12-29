// The one copy of each PR the app holds. The Desk, the repositories' lists, the reviewed PRs and an open PR page keep which
// PRs they show and read the PRs themselves here, so what any of them learns shows on all of them at once.
//   order      a read takes its number when it is asked (`issue`), not when it answers: an older answer that lands late never
//              replaces a newer one, so no screen goes back to what a PR looked like before. GitHub itself can answer a later question
//              from an older copy (its servers do not all learn of a change at once): the PR's own update time tells, and never goes back
//   receipts   what the owner did, once confirmed, shows at once (`settle`) and stays until an answer knows of it: GitHub can answer a
//              read asked just after an action as if nothing had happened
//   merging    while GitHub works out whether a PR merges it answers UNKNOWN: that is no news, so its last word on the same commits stands
//   identity   an answer that says what is already held keeps the object held, so nothing that shows it is drawn again
//   wholeness  a row that holds only its titles never replaces a whole PR, and a whole PR always replaces such a row
import { isAsProbed, isWorkingOut } from './api.js'
import { prKey } from './collaboration.js'

// The number of what a saved copy held: older than any read of this visit.
export const SAVED = 0
// How long GitHub's answers may go without what the owner just did before they are believed over the receipt.
export const RECEIPT_MS = 60000
// How long a PR that GitHub is working out is asked about again soon: a few seconds is the usual, and some are never worked out.
const WORKING_OUT_MS = 60000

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

const updatedAt = pr => Date.parse(pr.updatedAt || '')
// Whether an answer is from an older copy of the PR than the one held, whatever its number. A missing update time says nothing. What a read
// says stands above any saved copy; of two saved ones, which carry no order of their own, the one that saw the later change is the newer. A
// row with its titles only never stands in the way of a whole PR.
function isOlder(pr, before, issued) {
  if (before.issued === SAVED) return issued === SAVED && !(updatedAt(pr) > updatedAt(before.pr))
  return !before.pr.titlesOnly && updatedAt(pr) < updatedAt(before.pr)
}

// `pr` as GitHub answered it, with its last word on whether these commits merge into this branch while it works that out again (after every
// change of the branch). The store remembers that it does (`isWorkingOut`), so the probes ask again soon and no window vouches for that word.
function withLastWord(pr, before) {
  const same = before?.mergeable && before.headRefOid === pr.headRefOid && before.baseRefName === pr.baseRefName
  return pr.state === 'OPEN' && pr.mergeable === 'UNKNOWN' && same ? { ...pr, mergeable: before.mergeable } : pr
}

// The copies that say what the owner did before GitHub's answer does. Their update time is still the one from before it.
const ahead = new WeakSet()
export const isAhead = pr => ahead.has(pr)

function changed(pr, change) {
  const fields = change(pr)
  if (!fields) return pr
  const next = { ...pr, ...fields }
  ahead.add(next)
  return next
}

export function createPullStore({ now = () => Date.now() } = {}) {
  const held = new Map()
  const receipts = new Map()
  const listeners = new Set()
  // Since when GitHub has been working out whether a PR merges, by key.
  const workingOut = new Map()
  const out = new Map()
  let last = SAVED

  const tell = moved => { if (moved.size) for (const listener of [...listeners]) listener(moved) }

  // What a read answered of a PR, with what the owner did to it since. An answer does not know of an action when it was asked before the
  // action was confirmed, or when the PR in it was last updated no later than the copy the owner acted on (`seen`). One that does know
  // ends the receipt, whatever it says: someone may have undone the action.
  function withReceipts(key, pr, issued) {
    const standing = (receipts.get(key) || []).filter(receipt => now() < receipt.until && (issued < receipt.issued || !(updatedAt(pr) > receipt.seen)))
    if (!standing.length) { receipts.delete(key); return pr }
    receipts.set(key, standing)
    return standing.reduce((copy, receipt) => {
      const next = changed(copy, receipt.change)
      // Asked before the action and still without it, but updated after the copy the owner acted on: a later answer may be that old too.
      if (next !== copy && updatedAt(pr) > receipt.seen) receipt.seen = updatedAt(pr)
      return next
    }, pr)
  }

  function hears(key, unknown) {
    if (!unknown) workingOut.delete(key)
    else if (!workingOut.has(key)) workingOut.set(key, now())
  }

  function takeOne(pr, issued) {
    const key = prKey(pr), before = held.get(key)
    const completes = before?.pr.titlesOnly && !pr.titlesOnly
    if (before && !completes && (issued < before.issued || (pr.titlesOnly && !before.pr.titlesOnly) || isOlder(pr, before, issued))) {
      // What is held also stands above this later question, so nobody takes it for behind and throws the rest of the answer away.
      if (issued > before.issued && !pr.titlesOnly) held.set(key, { ...before, issued })
      return { key, pr: before.pr, moved: false }
    }
    if (!pr.titlesOnly) hears(key, pr.state === 'OPEN' && pr.mergeable === 'UNKNOWN')
    const next = withReceipts(key, withLastWord(ownFacts(pr), before?.pr), issued)
    const kept = before && sameValue(before.pr, next) ? before.pr : next
    held.set(key, { pr: kept, issued })
    return { key, pr: kept, moved: kept !== before?.pr }
  }

  return {
    // The number of a read about to be asked.
    issue: () => ++last,
    // Takes what a read answered (`issued`: its number). Answers the same PRs as the app holds them now, in the same order, and tells the
    // listeners which moved (their keys, in one call) once all of them are in.
    take(pulls, issued) {
      const taken = pulls.map(pr => takeOne(pr, issued))
      tell(new Set(taken.filter(one => one.moved).map(one => one.key)))
      return taken.map(one => one.pr)
    },
    // Shows what a confirmed action did to a PR the app holds. `change(pr)` answers the fields it changes on a copy of the PR, or null when
    // that copy already says so (receipt-change.js receiptChange): it is asked again of every answer that does not know of the action yet.
    // The update time stays GitHub's own, so whatever compares it still finds the PR moved, and reads it.
    settle(key, change) {
      const before = held.get(key)
      if (!before) return undefined
      const pr = changed(before.pr, change)
      if (pr === before.pr) return pr
      receipts.set(key, [...(receipts.get(key) || []), { change, issued: ++last, seen: updatedAt(before.pr), until: now() + RECEIPT_MS }])
      held.set(key, { ...before, pr })
      tell(new Set([key]))
      return pr
    },
    get: key => held.get(key)?.pr,
    // What a probe numbered `issued` saw of a PR (its `signature`, made by `signatureOf`). A word that differs from the one held says nothing
    // here: the read that follows brings it.
    probed(key, signature, signatureOf, issued) {
      const before = held.get(key)
      if (!before || before.issued > issued) return
      if (isWorkingOut(signature)) hears(key, true)
      else if (isAsProbed(before.pr, signature, signatureOf)) hears(key, false)
    },
    isWorkingOut: key => workingOut.has(key),
    // Whether one of these PRs is worth asking about again soon, since GitHub should know in a moment whether it merges.
    asksAgainSoon: keys => keys.some(key => now() - workingOut.get(key) < WORKING_OUT_MS),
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
