import { prKey } from './collaboration.js'

// One identity boundary for the PR list. The PRs are the app's one copy of each
// (pull-store.js: the newest-asked read wins, whichever reader produced it and
// whenever it completes); a list keeps which of them it shows.
// An assignment acknowledgement is an overlay on top of that observation: a
// read issued before the acknowledgement may still carry the old assignees,
// while a read issued after it is authoritative and retires the overlay.

export const isOpenPull = pr => !pr?.state || pr.state === 'OPEN'

// A PR that GitHub lists as asking for the owner's review, flagged for what is decided from that (pr-facts.js). One flagged copy per PR, so
// what is worked out for it once (pr-standing.js) holds on every screen until the PR itself is another.
const asked = new WeakMap()
export function asRequested(pr) {
  if (pr.reviewRequested) return pr
  if (!asked.has(pr)) asked.set(pr, { ...pr, reviewRequested: true })
  return asked.get(pr)
}

export const emptyPullView = () => ({ inventory: [], rows: new Map(), assigned: new Map() })

const IDENTITY = ['headRefOid', 'baseRefOid', 'baseRefName']

// `pinned` is a key, or the keys several screens hold, as a list.
const pinnedKeys = pinned => [pinned].flat().filter(Boolean)

// The view as `pulls` (the store) holds its PRs now. `inventory` is the open-list
// membership and order; `pinned` keeps exact destinations (a focused closed or
// later-page PR) outside that membership.
export function observePulls(view, pulls, { inventory = view.inventory, pinned = '' } = {}) {
  const rows = new Map(), assigned = new Map()
  for (const key of new Set([...inventory, ...pinnedKeys(pinned)])) {
    const pr = pulls.get(key)
    if (!pr) continue
    const generation = pulls.issuedOf(key)
    rows.set(key, { pr, generation })
    const overlay = (view.assigned.get(key) || []).filter(receipt => receipt.generation > generation)
    if (overlay.length) assigned.set(key, overlay)
  }
  return { inventory, rows, assigned }
}

export function acknowledgeAssignment(view, keys, login, generation) {
  const assigned = new Map(view.assigned)
  for (const key of keys) {
    if (!view.rows.has(key)) continue
    const others = (assigned.get(key) || []).filter(receipt => receipt.login.toLowerCase() !== login.toLowerCase())
    assigned.set(key, [...others, { login, generation }])
  }
  return { ...view, assigned }
}

function withAssignees(pr, receipts) {
  if (!receipts?.length) return pr
  const users = new Map((pr.assignees?.nodes || []).map(user => [user.login.toLowerCase(), user]))
  for (const { login } of receipts) if (!users.has(login.toLowerCase())) users.set(login.toLowerCase(), { login })
  return { ...pr, assignees: { nodes: [...users.values()] } }
}

// Inventory order first; pinned destinations outside it are appended.
export function pullsInView(view, pinned = '') {
  const keys = [...view.inventory, ...pinnedKeys(pinned).filter(key => !view.inventory.includes(key))]
  return keys.filter(key => view.rows.has(key)).map(key => withAssignees(view.rows.get(key).pr, view.assigned.get(key)))
}

// Selected keys whose exact version changed, closed, or left the view. A
// selection is consent input for one version and never moves to another.
export function invalidatedSelection(selected, before, after) {
  const previous = new Map(before.map(pr => [prKey(pr), pr]))
  const current = new Map(after.map(pr => [prKey(pr), pr]))
  return [...selected].filter(key => {
    const old = previous.get(key), next = current.get(key)
    return !old || !next || !isOpenPull(next) || IDENTITY.some(field => old[field] !== next[field])
  })
}

// Whether the signed-in owner wrote this PR. GitHub refuses a verdict from a
// PR's author, so reviews of one's own PRs read and act differently.
export const isOwnPull = (pr, login) => !!login && !!pr?.author?.login && pr.author.login.toLowerCase() === login.toLowerCase()
