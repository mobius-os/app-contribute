import { prKey } from './collaboration.js'

// One identity boundary for the PR list. The PRs are the app's one copy of each
// (pull-store.js: the newest-asked read wins, whichever reader produced it and
// whenever it completes, and what the owner did stays until GitHub knows of it);
// a list keeps which of them it shows.

export const isOpenPull = pr => !pr?.state || pr.state === 'OPEN'

// GitHub gives a review decision only where the repository requires reviews; elsewhere the reviews themselves say it.
function isApproved(pr) {
  if (pr.reviewDecision) return pr.reviewDecision === 'APPROVED'
  const opinions = (pr.latestOpinionatedReviews?.nodes || []).map(review => review?.state)
  return opinions.includes('APPROVED') && !opinions.includes('CHANGES_REQUESTED')
}

// Whether the PR is in a merge queue or could join one any moment: nothing else about it moves when it does, not even its update time.
export const isNearMergeQueue = pr => !!pr && isOpenPull(pr) && (!!pr.mergeQueueEntry?.id || (pr.isMergeQueueEnabled === true && !pr.isDraft && isApproved(pr)))

// A PR that GitHub lists as asking for the owner's review, flagged for what is decided from that (pr-facts.js). One flagged copy per PR, so
// what is worked out for it once (pr-standing.js) holds on every screen until the PR itself is another.
const asked = new WeakMap()
export function asRequested(pr) {
  if (pr.reviewRequested) return pr
  if (!asked.has(pr)) asked.set(pr, { ...pr, reviewRequested: true })
  return asked.get(pr)
}

export const emptyPullView = () => ({ inventory: [], rows: new Map() })

const IDENTITY = ['headRefOid', 'baseRefOid', 'baseRefName']

// `pinned` is a key, or the keys several screens hold, as a list.
const pinnedKeys = pinned => [pinned].flat().filter(Boolean)

// The view as `pulls` (the store) holds its PRs now. `inventory` is the open-list
// membership and order; `pinned` keeps exact destinations (a focused closed or
// later-page PR) outside that membership.
export function observePulls(view, pulls, { inventory = view.inventory, pinned = '' } = {}) {
  const rows = new Map()
  for (const key of new Set([...inventory, ...pinnedKeys(pinned)])) {
    const pr = pulls.get(key)
    if (pr) rows.set(key, { pr, generation: pulls.issuedOf(key) })
  }
  return { inventory, rows }
}

// Inventory order first; pinned destinations outside it are appended.
export function pullsInView(view, pinned = '') {
  const keys = [...view.inventory, ...pinnedKeys(pinned).filter(key => !view.inventory.includes(key))]
  return keys.filter(key => view.rows.has(key)).map(key => view.rows.get(key).pr)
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
