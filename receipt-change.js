// What a confirmed action of the owner changes on the PR itself, so every screen shows it before GitHub is read again: pull-store.js
// `settle` applies it to the one copy of the PR. (The PR's contribution record is written beside it, by pull-receipt.js.)
//
// A receipt is what was confirmed, by the state it names:
//   merged, queued, closed, ready, draft   the receipts of collaboration.js mergePull and pullAction
//   requested   a review was asked of `people` (a first one or another)
//   assigned    `login` was made responsible for the PR
//   posted      a review of the owner's reached GitHub, on the commit `head`: their verdict (`event`), or a review's findings (COMMENT)
// An outcome that is pending, refused or cancelled names no state, so it changes nothing. Neither does a note that asks for approval
// (`asked`): whether it answers the feedback that waits depends on who spoke last, which only a read says.
// Pure: no DOM, no network.
import { REVIEW_STATE } from './pr-facts.js'
import { isOpenPull } from './pull-view.js'

// The receipt does not carry GitHub's id of the queue entry. This one never equals it, so a list's probe finds the row behind and reads it.
const QUEUED = Object.freeze({ id: 'confirmed' })

// Assigning adds to whoever GitHub lists already.
function assigned(pr, { login }) {
  const nodes = pr.assignees?.nodes || []
  return nodes.some(user => user.login.toLowerCase() === login.toLowerCase()) ? {} : { assignees: { ...pr.assignees, nodes: [...nodes, { login }] } }
}

// The receipt does not say how many are asked now (some of these people may have been asked before), only that it is at least them.
const requested = (pr, { people = [] }) => ((pr.reviewRequests?.totalCount || 0) >= people.length ? {} : { reviewRequests: { totalCount: people.length } })

// The owner's newest review is this one, and the conversation is one review longer. GitHub's own decision depends on the repository's
// writers and rules, so it is left to the read; the PR machine knows the verdict from the run that posted it (pr-facts.js sentReview).
function posted(pr, { event, head }) {
  const state = REVIEW_STATE[event] || 'COMMENTED', newest = pr.viewerLatestReview, count = pr.reviews?.totalCount
  if (newest?.state === state && newest.commit?.oid === head) return {}
  return { viewerLatestReview: { state, commit: { oid: head } }, ...(Number.isInteger(count) ? { reviews: { ...pr.reviews, totalCount: count + 1 } } : {}) }
}

const CHANGES = {
  merged: pr => (pr.state === 'MERGED' ? {} : { state: 'MERGED' }),
  closed: () => ({ state: 'CLOSED' }),
  ready: pr => (pr.isDraft === false ? {} : { isDraft: false }),
  draft: pr => (pr.isDraft === true ? {} : { isDraft: true }),
  queued: pr => (pr.mergeQueueEntry?.id ? {} : { mergeQueueEntry: QUEUED }),
  requested, assigned, posted,
}

// The fields the receipt changes on this copy of the PR, or null when it changes none: the outcome confirms nothing, the copy already says
// so, or the PR is over, which stands above every receipt but a merge (one that was queued and has merged since is merged).
export function receiptChange(pr, receipt) {
  const state = receipt?.state
  if (!Object.hasOwn(CHANGES, state || '') || (state !== 'merged' && !isOpenPull(pr))) return null
  const fields = CHANGES[state](pr, receipt)
  return Object.keys(fields).length ? fields : null
}
