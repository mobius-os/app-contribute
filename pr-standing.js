// How a PR's machine decision (pr-machine.js) shows on a row: the comet frame
// and the chip. Pure, so rows, the desk and the PR page cannot disagree.
import { checkSummary, reviewOfPull, reviewReading } from './collaboration.js'
import { prFacts } from './pr-facts.js'
import { STATES, decide } from './pr-machine.js'
import { isOwnPull } from './pull-view.js'
import { responseView } from './respond-result.js'
import { answeredFor } from './answered.js'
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
// `unfinished` is that review on a PR with nothing more urgent to say (a draft to send, an unconfirmed push, merged): its badge says so.
const OBSTACLE_OVER = new Set(['reviewer.to_review', 'reviewer.draft', 'author.draft', 'author.waiting_review'])
function afterObstacle(decision, { pr, login, runs, ignored }) {
  const review = reviewOfPull(runs, pr)
  if (!review || review.item.head_sha !== pr?.headRefOid) return decision
  if (reviewReading(review.run, review.item, { own: isOwnPull(pr, login), ignored }).state !== 'NOT_FINISHED') return decision
  return { ...decision, unfinished: OBSTACLE_OVER.has(decision.state), actions: decision.actions.map(action => (['review', 'check_my_pr'].includes(action.id) ? { ...action, title: NAMES.reviewAgain } : action)) }
}

// A saved answer outranks its conversation in the machine, because the answer is what may be sent. While that conversation writes the next
// one, or asks you something, that is what is happening, and Post is held back: every screen says so. Presentation only, like checksOnly.
function rewriting(decision, { job, outbox }) {
  if (job?.kind !== 'respond' || outbox?.kind !== 'answer' || !['to_confirm', 'to_choose'].includes(decision.state)) return decision
  const state = job.state === 'needs_answer' ? 'needs_answer' : 'working'
  return { ...decision, state, turn: STATES[state].turn, label: STATES[state].label, headline: STATES[state].headline, next: STATES[state].next || '' }
}

// GitHub keeps a change request and a failing check standing after you answered them, so the machine still says they wait for you. Where the
// answer you posted covers them, the PR waits on the reviewer, or on the checks to run again. Presentation only: Respond stays in Actions.
const ANSWERED = 'Answered'
// The latest a person's standing request can have been made. GitHub gives only their newest review: where that is a comment sent after the
// request, the request is no newer than it, so an answer that read the comment had read the request too.
const requestedBy = (pr, name) => (pr?.latestReviews?.nodes || [])
  .find(node => ['CHANGES_REQUESTED', 'COMMENTED'].includes(node?.state) && node.author?.login?.toLowerCase() === name.toLowerCase())?.submittedAt
function alreadyAnswered(decision, { pr, facts, responses }) {
  if (decision.role !== 'author') return decision
  const answer = answeredFor(responses, pr)
  const answered = decision.changesFrom.filter(name => answer.covers('changes', name, requestedBy(pr, name)))
  const open = decision.changesFrom.some(name => !answered.includes(name) && !decision.rereviewFrom.includes(name))
  const said = { ...decision, answered, answeredChecks: false }
  if (open || facts.openThreads) return said
  const quiet = decision.actions.map(action => (action.id === 'respond' ? { ...action, highlighted: false } : action))
  if (decision.state === 'author.blocked' && facts.mergeable === 'yes' && answer.checks) return { ...said, answeredChecks: true, actions: quiet }
  if (decision.state !== 'author.feedback') return said
  const who = decision.changesFrom.join(', ')
  return { ...said, state: 'author.waiting_rereview', turn: STATES['author.waiting_rereview'].turn, label: ANSWERED, headline: `Your PR · answered. Waiting on ${who} to review again`, next: '', waitingOn: who, actions: quiet }
}

// An agent that began and waits for something else holds the PR (no second review starts), but nobody is at work on it: no light, and words
// that say so (owner's question, 2026-12-30).
const WORKING_REASON = 'An agent is already working on this PR.'
const PARKED_REASON = 'An agent has this PR and is waiting to go on. Open its chat to continue or stop it.'
const parked = (decision, { job }) => (job?.state === 'parked' && decision.state === 'working'
  ? { ...decision, parked: true, label: NAMES.agentWaiting, headline: 'An agent began a review here and is waiting to go on. Its chat says why',
    actions: decision.actions.map(action => (action.reason === WORKING_REASON ? { ...action, reason: PARKED_REASON } : action)) } : decision)

const NONE = []
function settle(pr, login, runs, ignored, chats, responses) {
  const facts = prFacts({ pr, login, runs, ignored, chats, responses })
  const decision = decide(facts)
  // The PR detail can offer a read-only shortcut when there is no feedback or conflict to address.
  // This is presentation only: the machine and Actions still offer Respond.
  const checksOnly = decision.state === 'author.blocked' && facts.checks === 'fail' && facts.mergeable === 'yes'
    && !facts.gate && !facts.openThreads && !decision.changesFrom.length && facts.participants !== null
  return afterObstacle(alreadyAnswered(secondPass({ ...parked(rewriting(decision, facts), facts), checksOnly }, responseView(responses, pr)), { pr, facts, responses }), { pr, login, runs, ignored })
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

// What the machine says about change requests on your own PR, where the page used to read the server's saved note.
// `{ tone: 'blocker', who }` while someone's request stands (of this version or an older one), `{ tone: 'answered', who }` when the answer you
// posted covers every one that stands, `{ tone: 'clear', who }`
// when none stands and someone approved this version, `null` when none stands and nobody approved (a dismissed request).
// `undefined` is "the machine cannot say" (reviews not read completely, or not your PR): the saved note keeps speaking.
export function changeRequestFlagOf(decision) {
  if (!decision || decision.state === 'unknown' || decision.role !== 'author') return undefined
  const open = decision.changesFrom.filter(name => !decision.answered?.includes(name))
  if (open.length) return { tone: 'blocker', who: open }
  if (decision.changesFrom.length) return { tone: 'answered', who: decision.changesFrom }
  return decision.approvedBy.length ? { tone: 'clear', who: decision.approvedBy } : null
}

// States that exist because of a Contribute review: they hold the amber frame.
const REVIEW_MOVES = new Set(['to_confirm', 'to_choose', 'unconfirmed', 'needs_answer', 'stalled', 'author.findings', 'reviewer.result_ready', 'reviewer.re_review'])
// A PR's ordinary resting states say nothing a row needs to repeat.
const QUIET = new Set(['reviewer.to_review', 'reviewer.draft', 'author.draft', 'author.waiting_review', 'merged', 'closed', 'working'])
const TONE = { you: 'owner', other: 'waiting', none: 'plain', agent: 'plain' }

export function frameOf(decision) {
  if (decision.turn === 'agent') return decision.parked ? 'idle' : 'reviewing'
  return REVIEW_MOVES.has(decision.state) ? 'verdict' : 'idle'
}

// A resting state has no step for anyone here and no agent at work: the PR page says it in the state badge and draws no panel.
export const isResting = decision => QUIET.has(decision.state) && (decision.turn === 'other' || decision.turn === 'none')

// Your own PR that has gone to its reviewers (a first review, a look at fixes, a look at an approval that is old): what the
// Waiting on others block under the Inbox lists. A first review nobody was asked for is the owner's own step, not a wait on others.
// Only that state reads "no pending request" as "never asked": after a review has been given, the request is spent by that review, so
// zero pending requests there (fixes pushed, an old approval) still means the PR waits on the reviewer to look again.
export const neverAsked = decision => decision.state === 'author.waiting_review' && decision.nobodyAsked
const WAITS_ON_REVIEWERS = new Set(['author.waiting_review', 'author.waiting_rereview', 'author.approval_stale'])
export const waitsOnReviewers = decision => WAITS_ON_REVIEWERS.has(decision.state) && !neverAsked(decision)

// The words a row, the PR page and the Actions menu use for a decision. The machine's own label is shared with the platform, so the two
// that read as an instruction are worded here.
export function decisionWords(decision) {
  if (decision.state === 'reviewer.to_review') return NAMES.waitingForYourReview
  return neverAsked(decision) ? NAMES.noReviewer : decision.label
}

// The machine's sentence without whose PR it is: the page or the row beside it already says that.
export function decisionHint(decision) {
  if (decision.state === 'reviewer.to_review' || neverAsked(decision)) return decisionWords(decision)
  const hint = decision.headline.replace(/^(Your|Their) PR · /, '')
  // A sentence that opens with a person's login keeps it as GitHub writes it.
  return STATES[decision.state]?.headline.includes('· {who}') ? hint : hint.charAt(0).toUpperCase() + hint.slice(1)
}

// What is wrong with an open PR, named exactly; empty when nothing is. It holds whoever's PR it is and whatever an agent is doing.
export function pullProblem(pr) {
  if (!pr || pr.mergedAt || (pr.state && pr.state !== 'OPEN')) return ''
  if (pr.mergeable === 'CONFLICTING') return 'Conflict'
  const failed = checkSummary(pr)?.failed || 0
  return failed ? `${failed} ${failed === 1 ? 'check' : 'checks'} failing` : ''
}

// The states in which the work itself is stuck: they are the row's badge, in the machine's own words.
const STUCK = new Set(['stalled', 'unconfirmed', 'unknown'])
export function problemOf(decision, pr) {
  if (STUCK.has(decision.state)) return decision.label
  return pullProblem(pr) || (decision.state === 'author.blocked' ? decision.label : decision.unfinished ? NAMES.reviewNotFinished : '')
}

export const chipOf = decision => (QUIET.has(decision.state) ? null : { label: decision.label, tone: TONE[decision.turn] })
