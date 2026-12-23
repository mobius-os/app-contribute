// How a PR's machine decision (pr-machine.js) shows on a row: the comet frame
// and the chip. Pure, so rows, the desk and the PR page cannot disagree.
import { reviewOfPull, reviewReading } from './collaboration.js'
import { prFacts } from './pr-facts.js'
import { decide } from './pr-machine.js'
import { isOwnPull } from './pull-view.js'
import { responseView } from './respond-result.js'
import { NAMES } from './names.js'

// A saved answer makes Respond to feedback a second pass: the action says so and what it replaces. The machine's own decision is
// otherwise untouched; this only words the one action, so the menu and the panel stay in agreement.
function secondPass(decision, view) {
  if (!['ready', 'choosing', 'stale'].includes(view?.status)) return decision
  const again = { title: NAMES.respondAgain, detail: 'Replaces the waiting answer. It does not review again.' }
  return { ...decision, actions: decision.actions.map(action => (action.id === 'respond' ? { ...action, ...again } : action)) }
}

// A review that ran at this version and did not finish is no review of it: the machine leaves the PR to review (#187). The step that
// starts another is the Review tab's own "Review again", so the action says so here too, wherever the machine's decision is shown.
function afterObstacle(decision, { pr, login, runs, ignored }) {
  const review = reviewOfPull(runs, pr)
  if (!review || review.item.head_sha !== pr?.headRefOid) return decision
  if (reviewReading(review.run, review.item, { own: isOwnPull(pr, login), ignored }).state !== 'NOT_FINISHED') return decision
  return { ...decision, actions: decision.actions.map(action => (['review', 'check_my_pr'].includes(action.id) ? { ...action, title: NAMES.reviewAgain } : action)) }
}

const NONE = []
function settle(pr, login, runs, ignored, chats, responses) {
  const facts = prFacts({ pr, login, runs, ignored, chats, responses })
  const decision = decide(facts)
  // The PR detail can offer a read-only shortcut when there is no feedback or conflict to address.
  // This is presentation only: the machine and Actions still offer Respond.
  const checksOnly = decision.state === 'author.blocked' && facts.checks === 'fail' && facts.mergeable === 'yes'
    && !facts.gate && !facts.openThreads && !decision.changesFrom.length && facts.participants !== null
  return afterObstacle(secondPass({ ...decision, checksOnly }, responseView(responses, pr)), { pr, login, runs, ignored })
}

// Counts, chips, badges and rows all ask about the same PR in one render, and every tap asks again. The answer depends on nothing but
// these objects, which are replaced and never edited, so a PR keeps its last answer until one of them is another object.
const settled = new WeakMap()
export function standingFor({ pr, login, runs = NONE, ignored = null, chats = NONE, responses = NONE }) {
  const from = [login, runs, ignored, chats, responses]
  const kept = pr && settled.get(pr)
  if (kept?.from.every((value, index) => value === from[index])) return kept.decision
  const decision = settle(pr, ...from)
  if (pr) settled.set(pr, { from, decision })
  return decision
}

// What the machine says about change requests on your own PR, for the one flag that used to read the server's saved note.
// `{ tone: 'blocker', who }` while someone's request stands (of this version or an older one), `{ tone: 'clear', who }`
// when none stands and someone approved this version, `null` when none stands and nobody approved (a dismissed request).
// `undefined` is "the machine cannot say" (reviews not read completely, or not your PR): the saved note keeps speaking.
export function changeRequestFlagOf(decision) {
  if (!decision || decision.state === 'unknown' || decision.role !== 'author') return undefined
  if (decision.changesFrom.length) return { tone: 'blocker', who: decision.changesFrom }
  return decision.approvedBy.length ? { tone: 'clear', who: decision.approvedBy } : null
}

// States that exist because of a Contribute review: they hold the amber frame.
const REVIEW_MOVES = new Set(['to_confirm', 'to_choose', 'unconfirmed', 'needs_answer', 'stalled', 'author.findings', 'reviewer.result_ready', 'reviewer.re_review'])
// A PR's ordinary resting states say nothing a row needs to repeat.
const QUIET = new Set(['reviewer.to_review', 'reviewer.draft', 'author.draft', 'author.waiting_review', 'merged', 'closed', 'working'])
const TONE = { you: 'owner', other: 'waiting', none: 'plain', agent: 'plain' }

export function frameOf(decision) {
  if (decision.turn === 'agent') return 'reviewing'
  return REVIEW_MOVES.has(decision.state) ? 'verdict' : 'idle'
}

// A resting state has no step for anyone here and no agent at work: the PR page says it in the state badge and draws no panel.
export const isResting = decision => QUIET.has(decision.state) && (decision.turn === 'other' || decision.turn === 'none')

// Your own PR that has gone to its reviewers (a first review, a look at fixes, a look at an approval that is old): what the
// Waiting on others block under Needs you lists. A first review nobody was asked for is the owner's own step, not a wait on others.
// Only that state reads "no pending request" as "never asked": after a review has been given, the request is spent by that review, so
// zero pending requests there (fixes pushed, an old approval) still means the PR waits on the reviewer to look again.
const WAITS_ON_REVIEWERS = new Set(['author.waiting_review', 'author.waiting_rereview', 'author.approval_stale'])
export const waitsOnReviewers = decision => WAITS_ON_REVIEWERS.has(decision.state) && !(decision.state === 'author.waiting_review' && decision.nobodyAsked)

// The one state whose row says more than its chip: the owner has to open the PR to pick, and the row tells them what they will find there.
export const rowReason = decision => (decision.state === 'to_choose' ? `${decision.headline} Open it to choose.` : '')

export const chipOf = decision => (QUIET.has(decision.state) ? null : { label: decision.label, tone: TONE[decision.turn] })
