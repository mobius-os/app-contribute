// Facts for the PR machine (pr-machine.js): what GitHub's PR read says, plus
// what Contribute's own review runs hold for that PR. A fact that could not be
// read is 'unknown' (or readComplete is false), never a guess from older data.
// Pure: no DOM, no network.
import { checkSummary, isBotAccount, isParked, reviewOfPull, reviewReading, waitingRepair } from './collaboration.js'
import { isOwnPull } from './pull-view.js'
import { answeredFor } from './answered.js'
import { pointsAnswering, responseFor, responseOutbox, responseView } from './respond-result.js'

const LIFECYCLE = { MERGED: 'merged', CLOSED: 'closed' }
const MERGEABLE = { MERGEABLE: 'yes', CONFLICTING: 'conflict' }
const CHECKS = { success: 'pass', failure: 'fail', pending: 'pending' }
// GitHub's review events and the review states they leave behind.
export const REVIEW_STATE = { APPROVE: 'APPROVED', REQUEST_CHANGES: 'CHANGES_REQUESTED', COMMENT: 'COMMENTED' }

const samePr = (item, pr) => item.repo?.toLowerCase() === pr.repository?.nameWithOwner?.toLowerCase() && item.number === pr.number
const lower = value => String(value || '').toLowerCase()
const isBot = author => isBotAccount(author?.login, author?.__typename)

// A PR whose state GitHub did not return is unknown, never assumed open.
function lifecycleOf(pr) {
  if (!pr?.headRefOid || !['OPEN', 'CLOSED', 'MERGED'].includes(pr.state)) return 'unknown'
  return LIFECYCLE[pr.state] || (pr.isDraft ? 'draft' : 'open')
}

// 'none' only when GitHub says the commit has no checks; a missing read is 'unknown'.
function checksOf(pr) {
  const commit = pr?.commits?.nodes?.at(-1)?.commit
  if (!commit || !('statusCheckRollup' in commit)) return 'unknown'
  if (commit.statusCheckRollup === null) return 'none'
  return CHECKS[checkSummary(pr)?.state] || 'unknown'
}

// One review as the machine reads it. `sameWork` is the fact reader's proof that an approval of an older commit
// is of the same work (same-work.js marks it on the GitHub answer); absent means nobody asked.
const reviewOf = node => ({
  by: node.author?.login || 'ghost', state: node.state, commit: node.commit?.oid || '', bot: isBot(node.author),
  ...('sameWork' in node ? { sameWork: node.sameWork } : {}),
})

// Every opinion GitHub lists, or null when the list is not the whole of it: a first page of
// a longer list could omit a standing change request (which would enable Merge) or the
// current approval. A deleted account reads as "ghost" and a review whose commit is gone
// (a force-push) keeps an empty commit: it still blocks as a change request and never
// counts as an approval of this version.
function reviewsOf(pr) {
  const connection = pr?.latestOpinionatedReviews
  const nodes = connection?.nodes
  if (!Array.isArray(nodes) || connection.pageInfo?.hasNextPage === true) return null
  return nodes.filter(node => node?.state).map(reviewOf)
}

// The newest review of each person when it was a plain comment: proof they looked at that version,
// never an opinion. GitHub's opinions skip comments, so a reviewer who comments after asking for changes
// keeps their request, and this is the only place that says they came back. Not reading them only
// leaves that unsaid, so they are never a reason to call the PR unread.
const commentsOf = pr => (pr?.latestReviews?.nodes || []).filter(node => node?.state === 'COMMENTED').map(reviewOf)

// Everyone who reviewed or commented, as GitHub's newest review of each person (writers or not: the merge standing
// above counts only writers' opinions, and this is for asking people, not for deciding anything). Null when the list is
// not the whole of it (its pages were not all read), so the Ask sheet never offers part of it. A review still
// pending is not one yet.
function participantsOf(pr) {
  const connection = pr?.latestReviews
  const nodes = connection?.nodes
  if (!Array.isArray(nodes) || connection.pageInfo?.hasNextPage === true) return null
  return nodes.filter(node => node?.state && node.state !== 'PENDING').map(reviewOf)
}

// Threads a person other than you spoke last in (a bot's thread is input, never
// waiting on you). The PR's own conversation counts as one more such thread: a plain
// comment is feedback too, until you answer it. A review with words in it, a change request as much as one that only
// comments, is spoken in that conversation too (its points are no inline thread): a push alone does not answer it.
// Whoever of the newest ten comments and those reviews spoke last among people decides, so a bot's
// update after a reviewer's comment does not hide it. What an answer you posted covers (`answer`, answered.js) is left out: a reply in the
// review threads answers a review's words without a comment on the PR. Null when the threads were not read, or are
// only the last page of a longer list: a missed open thread would hide feedback and disable Respond.
const waitsOnYou = (author, login) => !!author && !isBot(author) && lower(author.login) !== lower(login)
const spokenAt = comment => Date.parse(comment?.createdAt || '') || 0
const REVIEW_KIND = { COMMENTED: 'reviews', CHANGES_REQUESTED: 'changes' }
const conversationOf = pr => [
  ...(pr.comments?.nodes || []).map(node => ({ kind: 'comments', author: node?.author, createdAt: node?.createdAt })),
  ...(pr.latestReviews?.nodes || []).filter(node => REVIEW_KIND[node?.state] && node.body?.trim()).map(node => ({ kind: REVIEW_KIND[node.state], author: node.author, createdAt: node.submittedAt })),
]
// Who wrote last in the conversation, bots too, and when: what a list says beside the number of comments. Null when nobody wrote.
export function lastWord(pr) {
  const last = [...(pr?.comments?.nodes || []).map(node => ({ author: node?.author, createdAt: node?.createdAt })), ...(pr?.latestReviews?.nodes || []).filter(node => node?.state !== 'PENDING').map(node => ({ author: node?.author, createdAt: node?.submittedAt }))]
    .filter(spokenAt).sort((a, b) => spokenAt(a) - spokenAt(b)).at(-1)
  return last?.author?.login ? { who: last.author.login, at: last.createdAt } : null
}
const lastPersonIn = comments => [...(comments || [])].sort((a, b) => spokenAt(a) - spokenAt(b)).filter(comment => !isBot(comment?.author)).at(-1)?.author
function openThreadsOf(pr, login, answer) {
  const connection = pr?.reviewThreads
  const nodes = connection?.nodes
  if (!Array.isArray(nodes) || connection.pageInfo?.hasPreviousPage === true) return null
  const threads = nodes.filter(thread => thread && thread.isResolved === false && waitsOnYou(thread.comments?.nodes?.at(-1)?.author, login)).length
  const said = conversationOf(pr).filter(({ kind, author, createdAt }) => !answer.covers(kind, author?.login, createdAt))
  return threads + (waitsOnYou(lastPersonIn(said), login) ? 1 : 0)
}

// The job a run is on this PR. A run you stopped holds nothing; one that failed or was
// interrupted has stalled. A review whose own turn ended ("completed") while it still says
// "reviewing" is working: it hands the PR to its reviewer helper and sleeps until that
// helper reports. When nothing will wake it any more, the platform reports "interrupted".
// Hours later it is 'parked' (review-reading.js isParked): its conversation waits for something else, and nobody is at work.
function jobOf(run, item, reading) {
  if (run.execution_state === 'stopped') return ''
  if (reading.waiting) return 'needs_answer'
  if (reading.halted) return 'stalled'
  if (reading.turn !== 'agent') return ''
  return isParked(run, item) ? 'parked' : 'running'
}
// What a saved item says is on its way to GitHub, or uncertain there.
// A merge GitHub's queue holds is not on its way to GitHub: it is `queued` (below), which words it and switches Merge off.
const ITEM_OUTBOX = {
  merging: ['merge', 'sending'], merge_unknown: ['merge', 'unconfirmed'],
  pushing: ['push', 'sending'], push_unknown: ['push', 'unconfirmed'],
  marking_ready: ['ready', 'sending'], ready_unknown: ['ready', 'unconfirmed'], ready_unattributable: ['ready', 'unconfirmed'],
  verdict_posting: ['verdict', 'sending'], verdict_unknown: ['verdict', 'unconfirmed'],
}
// A verdict and a fix deal with the findings of their review: while one waits or is on its way it owns them (pr-machine.js).
const COVERING_KINDS = new Set(['verdict', 'push'])
const VERDICT_OUTBOX = { proposed: 'drafted', posting: 'sending', unknown: 'unconfirmed' }
const COMMENT_OUTBOX = { posting: 'sending', unknown: 'unconfirmed' }

function outboxOf(item) {
  const proposal = item.verdict_proposal
  if (VERDICT_OUTBOX[proposal?.state]) return { kind: 'verdict', event: proposal.event, head: proposal.head_sha || item.head_sha, state: VERDICT_OUTBOX[proposal.state], covers: true }
  const repair = waitingRepair(item)
  if (repair) return { kind: 'repair', head: repair.base, state: 'drafted', attempt: repair.id, covers: true }
  if (COMMENT_OUTBOX[item.public_review?.state]) return { kind: 'comment', head: item.head_sha, state: COMMENT_OUTBOX[item.public_review.state] }
  const [kind, state] = ITEM_OUTBOX[item.state] || []
  return kind ? { kind, head: item.head_sha, state, ...(COVERING_KINDS.has(kind) ? { covers: true } : {}) } : null
}

// The review's states (review-reading.js) that hold findings. A review that did not finish (not finished, stalled, stopped,
// asking) found nothing and is no result at all. A verdict GitHub refused (`not_dispatched`) leaves the findings open:
// nothing was decided, and the owner may send it again.
const FINDINGS = new Set(['PROBLEMS', 'SET_ASIDE', 'ANSWERED'])
function resultOf(item, reading) {
  // A clean review has no verdict to send and no finding to set aside, and the Review tab offers
  // neither: it stands as a private review of this version ("kept private"), not as work waiting on you.
  if (item.state === 'all_clear') return { head: item.head_sha, outcome: 'clear', setAside: true }
  if (item.state !== 'needs_you' || !FINDINGS.has(reading.state)) return null
  return { head: item.head_sha, outcome: 'findings', setAside: reading.state !== 'PROBLEMS' || item.verdict_proposal?.state === 'discarded' }
}

// Whether an answer already posted covers this review's findings: Post sent replies to its points at this version (a draft
// answer that has not been posted does not, and neither does one made for another version).
export function findingsAnswered(responses, pr, review) {
  const view = responseView(responses, pr)
  return view?.status === 'posted' && !!review && pointsAnswering(view, review.run, review.item) > 0
}

// Whether GitHub's merge queue holds this PR: a queue entry on the read (`mergeQueueEntry`, null when there is none). GitHub's own
// answer decides; a read that does not carry the field (an older copy of the PR) falls back to the merge this app's review queued
// at this version, and says nothing (null) when neither knows.
function queuedOf(pr, review) {
  if (pr && 'mergeQueueEntry' in pr) return !!pr.mergeQueueEntry?.id
  return review?.item.state === 'queued' && review.item.head_sha === pr?.headRefOid ? true : null
}

// A finished review of another version that the platform held back, unsent, because the PR moved first (it marks the item
// `held_back` only for a run that proposes verdicts, and only while nothing was proposed or sent for it).
const heldOf = (item, pr) => (item.post_findings?.held_back === true && item.head_sha && item.head_sha !== pr?.headRefOid ? { head: item.head_sha } : null)

// A clean private review of an older version. The result itself is only ever of the current
// version, so this remembers that the PR was reviewed and has since moved: it needs another look.
// Findings on an older version are old news and say nothing here.
const earlierOf = (item, pr) => (item.state === 'all_clear' && item.head_sha && item.head_sha !== pr?.headRefOid ? { head: item.head_sha } : null)

// A review this app saw GitHub confirm counts before GitHub's own list catches up.
function sentReview(item) {
  const proposal = item.verdict_proposal
  if (proposal?.state === 'posted') return { state: REVIEW_STATE[proposal.event] || 'COMMENTED', commit: proposal.head_sha || item.head_sha }
  if (item.public_review?.state === 'posted') return { state: 'COMMENTED', commit: item.head_sha }
  return null
}

// Your review that counts: a plain comment never hides an opinion of yours (a change
// request you still owe a re-review on), and a pending review is not one yet.
// An approval of an older commit carries the reader's proof that the work is the same. The viewer's own review is read from two
// lists (the opinions and the viewer's latest review) and the reader marks both; whichever is marked speaks for the same review.
const proofOf = (...nodes) => {
  const marked = nodes.find(node => node && 'sameWork' in node)
  return marked ? { sameWork: marked.sameWork } : {}
}
function myReviewOf(pr, sent, reviews, login) {
  const latest = pr?.viewerLatestReview
  const opinion = (reviews || []).find(review => lower(review.by) === lower(login))
  const same = opinion && opinion.state === latest?.state && opinion.commit === latest?.commit?.oid ? opinion : null
  const github = latest?.commit?.oid && latest.state !== 'PENDING'
    ? (latest.state === 'COMMENTED' && opinion ? opinion : { state: latest.state, commit: latest.commit.oid, ...proofOf(latest, same) })
    : opinion || null
  if (!sent || github?.commit === pr.headRefOid) return github
  return sent.commit === pr.headRefOid ? sent : github || sent
}

// GitHub's opinions, plus a verdict of yours that GitHub confirmed to this app at
// this version but its list does not show yet (a newer opinion replaces the older).
function withSentVerdict(reviews, sent, pr, login) {
  if (!sent || sent.state === 'COMMENTED' || sent.commit !== pr.headRefOid) return reviews
  if (reviews.some(review => lower(review.by) === lower(login) && review.commit === sent.commit)) return reviews
  return [...reviews.filter(review => lower(review.by) !== lower(login)), { by: login, state: sent.state, commit: sent.commit, bot: false }]
}

// A Respond-to-feedback conversation is no review run, yet while it can still move it is
// the PR's one agent job. The platform lists those chats beside the runs; the PR page also
// needs the chat itself (its id) to offer it, so this one finder serves both.
export const respondChatOf = (chats, pr) => (chats || []).find(candidate => samePr(candidate, pr)) || null
const respondJobOf = (chats, pr) => {
  const chat = respondChatOf(chats, pr)
  return chat ? { kind: 'respond', state: chat.state } : null
}

// A stalled run holds nothing, so a live Respond conversation takes the PR before it.
const jobFor = (runJob, chats, pr) => (runJob && runJob.state !== 'stalled' ? runJob : respondJobOf(chats, pr) || runJob)

function runFacts(review, pr, own, ignored, answered) {
  if (!review) return { job: null, result: null, earlier: null, held: null, outbox: null, sent: null }
  const { run, item } = review
  const reading = reviewReading(run, item, { own, ignored, answered })
  const outbox = outboxOf(item)
  const job = jobOf(run, item, reading)
  return {
    job: job && !(job === 'running' && outbox?.state === 'sending') ? { kind: run.mode || 'review', state: job } : null,
    result: resultOf(item, reading),
    earlier: earlierOf(item, pr),
    held: heldOf(item, pr),
    outbox,
    sent: sentReview(item),
  }
}

// Facts for one PR. `runs` are Contribute's review runs and `chats` its live
// Respond-to-feedback conversations ({ repo, number, state }); `ignored` the
// owner's set-aside notes; `login` the connected GitHub account.
export function prFacts({ pr, login, runs = [], ignored = null, chats = [], responses = [] }) {
  const own = isOwnPull(pr, login)
  const reviews = reviewsOf(pr)
  const review = reviewOfPull(runs, pr)
  const fromRuns = runFacts(review, pr, own, ignored, findingsAnswered(responses, pr, review))
  const myReview = own ? null : myReviewOf(pr, fromRuns.sent, reviews, login)
  const threads = own ? openThreadsOf(pr, login, answeredFor(responses, pr)) : 0
  return {
    role: own ? 'author' : 'reviewer',
    author: pr?.author?.login || '',
    head: pr?.headRefOid || '',
    lifecycle: lifecycleOf(pr),
    checks: checksOf(pr),
    mergeable: MERGEABLE[pr?.mergeable] || 'unknown',
    permission: pr?.repository?.viewerPermission || 'unknown',
    // GitHub's own gate: a branch rule that still needs a review no approval here can satisfy.
    gate: pr?.reviewDecision === 'REVIEW_REQUIRED' ? 'review_required' : null,
    // How many review requests GitHub holds, when it was read: an assignee is not one.
    asked: Number.isInteger(pr?.reviewRequests?.totalCount) ? pr.reviewRequests.totalCount : undefined,
    reviews: [...(own ? reviews || [] : withSentVerdict(reviews || [], fromRuns.sent, pr, login)), ...commentsOf(pr)],
    participants: participantsOf(pr),
    myReview,
    openThreads: threads || 0,
    job: jobFor(fromRuns.job, chats, pr),
    result: fromRuns.result,
    earlier: fromRuns.earlier,
    heldReview: fromRuns.held,
    // A review run's own draft comes first; otherwise a saved Respond answer is the draft (or the sending) there is.
    outbox: fromRuns.outbox || responseOutbox(responseFor(responses, pr), pr, review),
    // Without the connected account, whose PR this is cannot be told: nothing is decided.
    readComplete: !!login && reviews !== null && threads !== null,
    queued: queuedOf(pr, review),
    // The lists that read `review-requested:@me` flag the PRs that ask for the connected account's review (api.js). Someone else's PR only:
    // an own PR the account's team was asked about is still the owner's own.
    ...(!own && pr?.reviewRequested === true ? { reviewRequested: true } : {}),
  }
}
