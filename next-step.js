// The PR page's next-step panel and the word beside its state badge (findings 1, 10 and 13), and the same step for a desk row. They only read
// the PR machine's decision (pr-machine.js): the badge says what is wrong, the hint is
// the machine's own sentence, and the one filled button is the next step it names.
// It is the page's one status: a change request or new feedback the sentence leaves out is said here too, never in a second box.
// Pure, so every state's panel is tested without a browser.
import { NAMES } from './names.js'
import { peopleWords } from './feedback-flag.js'
import { STATES } from './pr-machine.js'
import { mayRunYourAction, requestReviewButton, AGENT_INTENTS } from './actions-menu.js'
import { decisionHint, decisionWords, isResting, neverAsked, problemOf, pullProblem } from './pr-standing.js'

// How each next step runs. 'menu' goes through the same handler as the Actions menu
// (its confirm sheet or review window); 'review' opens the Review tab, where the
// verdict card, the draft and the stopped run live; 'sync' reads GitHub again.
const ROUTES = {
  check_my_pr: 'menu', respond: 'menu', review: 'menu', open_for_review: 'menu', merge: 'menu', ask_approval: 'menu',
  rerun_job: 'menu',
  draft_verdict: 'review', send_draft: 'review', check_github: 'review',
  retry: 'sync',
}
// Where the machine's own action title would be a sentence, the button says the job.
const TITLES = { draft_verdict: 'See the review', send_draft: 'Read the draft', retry: NAMES.sync }

// An agent's question is answered in its conversation, so the panel opens that conversation (`answer`). Only when
// the conversation is not known does the panel point to the Review tab, whose card offers it. The pointer is its
// own line: the hint stays the machine's sentence, which its twin in the platform must read the same. Questions that wait for the
// owner's choice (`to_choose`) name no next action of the machine, so their pointer is found by the state.
// A Respond conversation has nothing in the Review tab to point to.
const POINTERS = { open_job: 'Answer it in the Review tab.', to_choose: 'Choose in the Review tab.' }
const pointerOf = decision => (decision.next === 'open_job' && decision.jobKind === 'respond' ? '' : POINTERS[decision.next] || POINTERS[decision.state] || '')

// A stopped job starts over as the same job through the Actions menu's own window: the machine lets
// a stalled job be run again, and nothing else is working on the PR. Which menu action that is depends
// on the job's kind and whose PR it is (review_fix_merge is Finish it for me on yours, Take over on theirs).
const RERUN_ACTION = {
  review: { author: 'check_my_pr', reviewer: 'review' }, review_merge: { author: 'check_my_pr', reviewer: 'review' },
  respond: { author: 'respond', reviewer: 'respond' }, fix: { author: 'respond', reviewer: 'respond' },
  review_fix_merge: { author: 'finish_it', reviewer: 'take_over' },
}
// Your own draft that conflicts or fails its checks is mended before anyone reads it, so its step is Respond like an open PR's.
const isBrokenDraft = (decision, pr) => decision.state === 'author.draft' && !!pullProblem(pr)
const actionToRun = (decision, pr) => (decision.next === 'rerun_job' ? RERUN_ACTION[decision.jobKind]?.[decision.role] || 'review' : isBrokenDraft(decision, pr) ? 'respond' : decision.next)
// Whether the next step mends what is wrong with the PR, which a row's button says in one word: Fix.
export const mends = (decision, pr) => decision.state === 'author.blocked' || isBrokenDraft(decision, pr)

// When the badge already names what is wrong, the machine's sentence would only say it again.
const BADGE_SAYS_IT = new Set(['author.blocked', 'stalled'])

// Your answer to a review, saved and waiting for Post. A prepared fix is the same state in other words (Fix to push).
const isAnswerReady = decision => decision.state === 'to_confirm' && decision.label === STATES.to_confirm.label
const isAnswering = decision => decision.state === 'working' && decision.jobKind === 'respond'

// Who asked for changes on the version the page shows. A request on an older version is one the pushed fixes answer: its reviewer is asked
// to look again, so they are among `rereviewFrom`, or have looked (`lookedAgain`). A request your posted answer covers (`answered`) waits on them too.
const own = decision => (decision?.role === 'author' ? decision : null)
const unanswered = decision => (own(decision)?.changesFrom || []).filter(name => !decision.answered?.includes(name))
export function askedNow(decision) {
  const older = new Set([...own(decision)?.rereviewFrom || [], ...own(decision)?.lookedAgain || []])
  return unanswered(decision).filter(name => !older.has(name))
}

const requestedAt = (pr, name) => Date.parse((pr?.latestReviews?.nodes || [])
  .find(node => node?.state === 'CHANGES_REQUESTED' && node.author?.login?.toLowerCase() === name.toLowerCase())?.submittedAt)

// Who the waiting answer is for (their request was there when it read its points) and whose request came since. Null where that cannot be
// told for everyone: the answer does not say when it read them, or a reviewer's newest review is no longer the request itself.
function answeredSplit(decision, pr, askedAt) {
  if (!decision || !isAnswerReady(decision)) return null
  const asked = askedNow(decision), read = Date.parse(askedAt), times = asked.map(name => requestedAt(pr, name))
  if (!asked.length || [read, ...times].some(Number.isNaN)) return null
  return { answered: asked.filter((_, index) => times[index] <= read), since: asked.filter((_, index) => times[index] > read) }
}

// The panel's sentence. It names the reviewer where the machine's own sentence only says that feedback waits, and leaves
// the instruction to the button. The machine's sentence itself stays as the platform's twin reads it.
function panelHint(decision, split) {
  if (BADGE_SAYS_IT.has(decision.state)) return ''
  const asked = peopleWords(askedNow(decision))
  if (asked && decision.state === 'author.feedback') return `${asked} asked for changes`
  if (split) return split.answered.length ? `Your answer to ${peopleWords(split.answered)} is ready` : 'Your answer is ready'
  if (decision.state === 'in_merge_queue') return 'In the merge queue'
  if (decision.state === 'author.approved') return decisionHint(decision).replace(' at this version', '').replace(/\. Merge it$/, '')
  return decisionHint(decision)
}

// What else is true, after the sentence, each only where the sentence is not already about it: an agent's findings or a conflict never hide
// that a reviewer asked for changes, and neither hides a new comment.
const OVER = new Set(['merged', 'closed'])
const ABOUT_REQUEST = new Set(['author.waiting_rereview', 'author.looked_again', 'to_choose', 'sending'])
const isAboutRequest = decision => ABOUT_REQUEST.has(decision.state) || isAnswering(decision) || isAnswerReady(decision)
  || (decision.state === 'needs_answer' && decision.jobKind === 'respond') || (decision.state === 'author.feedback' && askedNow(decision).length > 0)
// Beside an agent at work or a waiting answer. What a running agent was given is not known here, so the sentence names nobody as answered.
function besideAnswer(decision, split) {
  if (!split) return `${peopleWords(askedNow(decision))} asked for changes`
  return split.since.length ? `${peopleWords(split.since)} asked for changes since` : ''
}
function requestWords(decision, flag, split) {
  if (OVER.has(decision?.state)) return ''
  if (askedNow(decision).length && (isAnswering(decision) || isAnswerReady(decision))) return besideAnswer(decision, split)
  const asked = unanswered(decision)
  if (asked.length && isAboutRequest(decision)) return ''
  if (askedNow(decision).length) return `${peopleWords(askedNow(decision))} also asked for changes`
  // Only requests the pushed fixes answer: they still hold the PR, but there is nothing new to answer.
  if (asked.length) return `${peopleWords(asked)} asked for changes before the last fixes`
  return flag?.tone === 'blocker' ? flag.text : ''
}

// New feedback is said wherever the sentence is not about feedback. Not while an agent has the PR or the merge queue holds it: it comes back
// when they are done. An approval is feedback too, so beside one it is said only once the comments are read and it is known to be another.
const ABOUT_NEWS = new Set(['author.feedback', 'author.commented', 'author.looked_again', 'in_merge_queue'])
// These two states' own sentence says someone left a comment, so no news words are added there, only the way to read it.
export const SAYS_COMMENT = new Set(['author.commented', 'author.looked_again'])
const SAYS_APPROVED = new Set(['author.approved', 'author.approved_checks', 'author.approved_no_rights', 'reviewer.mergeable'])
function newsWords(decision, flag) {
  if (flag?.tone === 'clear') return !decision || isResting(decision) ? flag.text : ''
  if (flag?.tone !== 'news') return ''
  if (!decision) return flag.text
  if (decision.turn === 'agent' || ABOUT_NEWS.has(decision.state) || (SAYS_APPROVED.has(decision.state) && !flag.sure)) return ''
  return flag.text
}

// What Read review looks for: whose change request, or nobody's where the box offers to read the new comment instead, and the comment the
// saved attention names. A request made since the answer may be newer than that comment from the same person, so it is not asked for then.
export function readTarget(decision, flag, { pr = null, askedAt = '', reference = '' } = {}) {
  if (decision?.state === 'author.feedback') return { who: askedNow(decision), reference }
  if (flag?.tone === 'news') return { who: [], reference }
  const since = answeredSplit(decision, pr, askedAt)?.since || []
  return since.length ? { who: since, reference: '' } : { who: own(decision)?.changesFrom || [], reference }
}

// A stopped agent, an unconfirmed send or a PR that could not be read has the badge, so what is wrong with the PR itself is said in words.
function alsoWrong(problem, pr) {
  const wrong = pullProblem(pr)
  if (!wrong || !problem || wrong === problem) return ''
  return wrong === 'Conflict' ? 'It also has a conflict' : `Also ${wrong}`
}

const ASKS = 'The agent has a question for you'
// { more, read }: those words as one line, and whether there is something under Comments to go and read.
function besides(decision, { problem = '', pr, flag, asks, split = null }) {
  const request = requestWords(decision, flag, split), news = newsWords(decision, flag)
  const read = decision?.state === 'author.feedback' || (flag?.tone === 'news' && (!!news || SAYS_COMMENT.has(decision?.state))) || (!!request && (request === flag?.text || isAnswering(decision) || isAnswerReady(decision)))
  return { more: [alsoWrong(problem, pr), request, news, asks ? ASKS : ''].filter(Boolean).join('. '), read }
}

// A resting state has no step for you, so the panel is there only for what is wrong or was said since.
function restingModel(decision, pr, extra) {
  const problem = decision ? problemOf(decision, pr) : pullProblem(pr)
  return problem || extra.more ? { problem, hint: '', ...extra, primary: null } : null
}

// { problem, hint, more, read, pointer, chat, answer, primary } for the panel under the facts line, or null for a resting state, which the
// state line already says. `problem` is the badge, empty when nothing is wrong. `more` is what else is true (`flag` is the saved feedback,
// feedback-flag.js; `asks` a question of an agent that the machine's state leaves out) and `read` offers to go and read it. `primary` is null when the
// next step is not yours to take, cannot run yet (the menu says why), or this Möbius
// cannot run it for you.
// `chat` says an agent is at work, so the panel offers that agent's conversation; `answer` says it waits on your
// answer there, so opening that conversation is the next step.
export function nextStepModel(decision, { pr = null, record = null, capabilities = null, failedChecks = 0, flag = null, asks = false, askedAt = '' } = {}) {
  const split = answeredSplit(decision, pr, askedAt)
  const said = { pr, flag, asks, split }
  if (!decision || isResting(decision)) return restingModel(decision, pr, besides(decision, said))
  // Checks you already answered need another run, not another answer. Only GitHub can run them again, so the step opens its page for them.
  if (decision.answeredChecks) return {
    problem: problemOf(decision, pr),
    hint: decision.answered.length ? `Answered. Waiting on ${peopleWords(decision.answered)} to review again` : 'You already answered these',
    ...besides(decision, said),
    primary: pr?.url ? { intent: 'rerun_checks', route: 'github', title: 'Re-run on GitHub', href: `${pr.url}/checks` } : null,
  }
  if (decision.checksOnly && failedChecks > 0) return {
    problem: `${failedChecks} ${failedChecks === 1 ? 'check' : 'checks'} failing`,
    hint: '',
    ...besides(decision, said),
    primary: { intent: 'see_checks', route: 'checks', title: 'See failing checks' },
  }
  const action = decision.actions.find(item => item.id === actionToRun(decision, pr))
  const route = ROUTES[decision.next]
  const allowed = action?.enabled && route && (route !== 'menu' || AGENT_INTENTS.has(action.id) || mayRunYourAction(action.id, { record, capabilities }))
  // The button keeps the words of the machine's own next step (Review again, Run it again), whichever action runs.
  const title = isBrokenDraft(decision, pr) ? action?.title : TITLES[decision.next] || decision.actions.find(item => item.id === decision.next)?.title || action?.title
  const problem = problemOf(decision, pr)
  return {
    problem,
    hint: isBrokenDraft(decision, pr) ? '' : panelHint(decision, split),
    ...besides(decision, { ...said, problem }),
    pointer: pointerOf(decision),
    chat: decision.state === 'working',
    answer: decision.state === 'needs_answer',
    primary: allowed ? { intent: action.id, route, title } : null,
  }
}

// What the page's state line adds to "Open": Approved is an approval of this exact version by someone other than
// the author (the machine's own count), and a resting state its own words ("Waiting on reviewers"). Anything else is in the
// next-step panel under it, which names the approval itself where merging is next, and a draft, merged or closed PR already says so.
export function stageWord(pr, decision) {
  if (!decision || pr?.isDraft || pr?.mergedAt || (pr?.state && pr.state !== 'OPEN')) return ''
  if (SAYS_APPROVED.has(decision.state)) return ''
  if (decision.approvedBy?.length) return 'Approved'
  return isResting(decision) ? decisionWords(decision) : ''
}

// What a row's button does: the PR page's own next step (its intent and route), where it opens a window, a sheet or a tab. A step that only
// reads GitHub again (Sync) is not worth a button.
export function rowStep(decision, { pr = null, record = null, capabilities = null } = {}) {
  const primary = nextStepModel(decision, { pr, record, capabilities })?.primary
  // A PR nobody was asked to review waits for nothing until someone is, so its row offers that (the page has the same button beside Actions).
  if (!primary && neverAsked(decision) && canAsk(decision, 'request_review', capabilities)) return { intent: 'request_review', route: 'menu', title: NAMES.requestReview }
  return primary && primary.route !== 'sync' ? primary : null
}

// The ask a PR that waits on its reviewers can be given again: the first of these the PR machine offers and this Möbius can run,
// as the intent of the sheet it opens (Ask for re-review, Ask for approval, Request review); null when none, so no button shows.
const ASK_AGAIN = ['ask_rereview', 'ask_approval', 'request_review']
const canAsk = (decision, id, capabilities) => (id === 'request_review'
  ? requestReviewButton(decision, { capabilities })?.off === false
  : !!decision.actions.find(action => action.id === id)?.enabled && mayRunYourAction(id, { capabilities }))
export const askAgainIntent = (decision, { capabilities = null } = {}) => ASK_AGAIN.find(id => canAsk(decision, id, capabilities)) || null
