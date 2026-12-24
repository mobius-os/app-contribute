// The PR reviews page and its rail badge: every review the owner started, one
// row per PR (its newest review), sorted into what is still going and what is
// done. Where each PR stands is the PR machine's decision (pr-machine.js) on a
// live read of that PR: a saved review cannot say whether its PR moved on, so
// every PR is read, in bounded batches. A PR that could not be read is shown as
// unknown, never classified from older saved data.
import { fetchChangeProbe, pullSignature, readExactPulls, validPullRef } from './api.js'
import { reviewOfPull, reviewReading } from './collaboration.js'
import { NAMES } from './names.js'
import { STATES } from './pr-machine.js'
import { chipOf, decisionWords, problemOf, standingFor } from './pr-standing.js'
import { isOwnPull } from './pull-view.js'

const BATCH = 25
// Batches asked for together: GitHub is not asked for dozens of heavy reads at once.
const BATCHES_AT_ONCE = 4

export const reviewKey = (repo, number) => `${String(repo).toLowerCase()}#${number}`

// The newest review of each PR, by when its run began.
export function reviewEntries(runs) {
  const newest = new Map()
  for (const run of runs || []) {
    for (const item of run.items || []) {
      const id = reviewKey(item.repo, item.number)
      const at = Date.parse(run.created_at || '') || 0
      if (!newest.has(id) || at > newest.get(id).at) newest.set(id, { id, run, item, at })
    }
  }
  return [...newest.values()].sort((a, b) => b.at - a.at)
}

// One run's state as it matters to GitHub: the run and each item with its verdict.
// Not its conversation (execution_state): a review chat ends a turn each time its
// helper takes over, and that moves nothing on the PR.
const runSignature = run => [run.state, ...(run.items || []).map(item => `${item.state}:${item.verdict_proposal?.state || ''}`)].join('|')

// The PRs of the reviews that changed state between two reads of the runs, each
// with whether its verdict was posted: that answers the PR's review request.
// Runs that are new, or from before there was a read to compare with, are not changes.
export function changedReviewRuns(before, after) {
  const known = new Map((before || []).map(run => [run.id, runSignature(run)]))
  return (after || []).filter(run => known.has(run.id) && known.get(run.id) !== runSignature(run))
    .flatMap(run => (run.items || []).map(item => ({ repo: item.repo, number: item.number, verdictPosted: item.verdict_proposal?.state === 'posted' })))
}

// The runs with `run` shown in place of the one it answers (or first, when it is new).
export const withReviewRun = (runs, run) => (runs.some(item => item.id === run.id) ? runs.map(item => (item.id === run.id ? run : item)) : [run, ...runs])

// Respond conversations the owner started that the platform's list does not name yet. The platform lists a conversation only
// once its turn is live, a moment after the start, so until then the started one stands in for it. It stops standing in when a
// read names its PR, or after `graceMs`: a start that never ran must not leave the PR looking busy.
const respondPull = chat => `${String(chat.repo).toLowerCase()}#${chat.number}`
export function pendingRespondStarts(started, listed, now, graceMs) {
  const named = new Set((listed || []).map(respondPull))
  return (started || []).filter(chat => !named.has(respondPull(chat)) && now - chat.at < graceMs)
}

// How long until the first of the started conversations stops standing in for its PR (never
// negative), or null with none started: the one deadline a timer needs, whether reads succeed or not.
export const respondStartsExpireIn = (started, now, graceMs) =>
  (started || []).length ? Math.max(0, Math.min(...started.map(chat => chat.at + graceMs)) - now) : null

// The started conversations with `chat` in place of an earlier start on the same PR.
export const withRespondStart = (started, chat) => [...(started || []).filter(item => respondPull(item) !== respondPull(chat)), chat]

const chip = (label, tone) => ({ label, tone })
const TONE = { you: 'owner', agent: 'running', other: 'quiet', none: 'quiet' }
const GOOD = new Set(['merged', 'reviewer.mergeable', 'author.approved'])

// A PR's resting states (nothing reviewed, or nothing to check yet) leave no review waiting
// on you: a review you stopped is done here, even though the PR is still yours to review.
const RESTING = new Set(['merged', 'closed', 'reviewer.to_review', 'reviewer.draft', 'author.draft', 'author.waiting_review'])
function bucketOf(decision) {
  if (RESTING.has(decision.state)) return 'done'
  if (decision.state === 'stalled') return 'stalled'
  if (decision.turn === 'agent') return 'running'
  return decision.turn === 'you' ? 'waiting' : 'done'
}
// What every list says about a PR, in one place: where it stands, in plain words, and what is wrong with it, if anything.
// A chip of tone 'problem' is the row's badge; badges are for exceptions, so nothing else is one. A draft is said once, by its icon
// (owner's choice, 2026-11-12). `requested` is a PR that asks for the owner's review: it says so unless the decision has words of its own.
export function rowChips(decision, pr, { requested = false } = {}) {
  const problem = problemOf(decision, pr)
  const words = requested && !chipOf(decision) ? NAMES.waitingForYourReview : decisionWords(decision)
  const saidAlready = words === problem || decision.state === 'author.blocked' || (pr?.isDraft && words === 'Draft')
  return [
    ...(saidAlready ? [] : [chip(words, GOOD.has(decision.state) ? 'good' : TONE[decision.turn])]),
    ...(problem ? [chip(problem, 'problem')] : []),
  ]
}
// What a row shows of a decision: its bucket and its chips.
const standingRow = (decision, live) => ({ bucket: bucketOf(decision), chips: rowChips(decision, live) })

// A review that did not finish (it named an obstacle and decided nothing) leaves its PR on a resting state: still "To review", or
// waiting on reviewers. That is true of the PR, and not what this list is about: it lists agent work. The review's own result is the
// same one every screen reads (review-reading.js): Not finished, and the owner's move, like an agent that stopped. A PR that is
// something more urgent (a draft to send, an unconfirmed push, merged) keeps that.
const OBSTACLE_OVER = new Set(['reviewer.to_review', 'reviewer.draft', 'author.draft', 'author.waiting_review'])
function notFinishedRow(decision, live, { runs, login, ignored }) {
  if (!OBSTACLE_OVER.has(decision.state)) return null
  const review = reviewOfPull(runs, live)
  if (!review || review.item.head_sha !== live.headRefOid) return null
  const reading = reviewReading(review.run, review.item, { own: isOwnPull(live, login), ignored })
  return reading.state === 'NOT_FINISHED' ? { bucket: 'stalled', chips: [chip('Not finished', 'problem')] } : null
}

// Where one review's PR stands. `live` is that PR as GitHub returns it now
// (PR_FIELDS); without it the PR is unknown. `runs` are all review runs and
// `chats` the live Respond-to-feedback conversations and `responses` the answers they saved.
// A review saved without its PR's title reads it from the PR, so no row stays "Pull request #n" once the PR is read.
export function classifyReview(entry, { login = '', ignored = null, live = null, runs = [], chats = [], responses = [] } = {}) {
  if (!live) return { bucket: 'unknown', confirm: false, chips: [chip('Couldn’t read', 'problem')] }
  const decision = standingFor({ pr: live, login, runs, ignored, chats, responses })
  const item = entry.item.title || !live.title ? entry.item : { ...entry.item, title: live.title }
  return { ...(notFinishedRow(decision, live, { runs, login, ignored }) || standingRow(decision, live)), confirm: ['to_confirm', 'unconfirmed'].includes(decision.state), decision, pull: live, item }
}

// Respond conversations on a PR that has no review of its own are agent runs too: the PR's frame shows them, so the Agent runs
// page and its badge must as well. A conversation is classified by its job state, worded by the PR machine's own states: at work
// is Running, and one that asks the owner something is a waiting row (it needs them, so it must never drop out). The machine reads a
// live state it does not know as at work, and so does this. The title comes from the PRs already read; a conversation names only its PR.
const RESPOND_STANDING = { running: 'working', needs_answer: 'needs_answer' }
export function respondEntries(chats, reviewed, pulls) {
  const known = new Set((reviewed || []).map(entry => entry.id))
  const read = new Map((pulls || []).map(pr => [reviewKey(pr.repository?.nameWithOwner, pr.number), pr]))
  const live = new Map((chats || []).map(chat => [respondPull(chat), chat]))
  return [...live].filter(([id]) => !known.has(id)).map(([id, chat]) => {
    const state = RESPOND_STANDING[chat.state] || 'working'
    return { id, at: chat.at || 0, ...standingRow({ state, ...STATES[state] }, read.get(id)), pull: read.get(id), item: { repo: chat.repo, number: chat.number, title: read.get(id)?.title || '' } }
  })
}

export function reviewCounts(entries) {
  const count = bucket => entries.filter(entry => entry.bucket === bucket).length
  return { waiting: count('waiting'), confirm: entries.filter(entry => entry.confirm).length, running: count('running'), stalled: count('stalled'), unknown: count('unknown'), done: count('done') }
}

// One batch of PR reads; a PR missing from an answered batch is unknown.
async function readBatch(token, refs) {
  const pulls = await readExactPulls(token, refs)
  return refs.map((ref, index) => [reviewKey(ref.repo, ref.number), pulls[index]])
}

// A batch GitHub did not answer is asked once more before it counts as failed: a long history is many batches,
// and one slow answer should not cost the whole read.
const readBatchTwice = (token, refs) => readBatch(token, refs).catch(() => readBatch(token, refs))

// Every PR a review belongs to, read live in batches (a few at a time: the batches do not depend on each other).
// `pulls` holds only the PRs GitHub returned; the rest stay unknown. A batch that failed twice keeps its PRs out of
// both: they are `failed`, so the caller keeps their last read and asks again later, while every batch that was
// answered still counts (first-use feedback, 8 Dec 2026: one slow batch failed a whole Sync). When nothing was
// answered at all, the read fails.
export async function loadReviewPulls(token, refs) {
  const wanted = refs.filter(validPullRef)
  const batches = []
  for (let from = 0; from < wanted.length; from += BATCH) batches.push(wanted.slice(from, from + BATCH))
  const read = []
  const failed = []
  for (let from = 0; from < batches.length; from += BATCHES_AT_ONCE) {
    const group = batches.slice(from, from + BATCHES_AT_ONCE)
    const answers = await Promise.allSettled(group.map(batch => readBatchTwice(token, batch)))
    answers.forEach((answer, index) => answer.status === 'fulfilled' ? read.push(...answer.value) : failed.push(...group[index]))
  }
  if (failed.length && failed.length === wanted.length) throw new Error('Could not read the pull requests. Try again.')
  return { pulls: new Map(read.filter(([, pr]) => pr)), failed: failed.map(ref => reviewKey(ref.repo, ref.number)) }
}

// One live read of the PRs the reviews belong to: all of `refs`, or only those whose keys are in `keys`.
// What was asked for travels with the answer, so a merge can tell a PR GitHub did not return from one nobody asked about.
// `known` (the PRs read before, by key) lets a PR that is over (merged or closed) keep its read instead of being read
// again. Finished history is finished: with `probe` false (the owner's Sync) such a PR is kept as it was without asking
// GitHub at all; with `probe` (the app opening, at most once a day while it stays open) the cheap change probe confirms
// it first, a point per hundred PRs. Without `known` every PR is read. An open PR is always read: its checks and its
// merge state move without GitHub updating the PR. PRs in a batch that failed are `failed` and left out of `asked`: a read of
// everything stays a read of everything (`everything`), so the caller can tell it answered, and its `failed` PRs keep their last read.
export async function readReviewPulls(token, refs, keys = null, known = null, { probe = true } = {}) {
  const asked = keys ? refs.filter(ref => keys.has(reviewKey(ref.repo, ref.number))) : refs
  const unchanged = await unchangedPulls(token, asked, known, probe)
  const toRead = asked.filter(ref => !unchanged.has(reviewKey(ref.repo, ref.number)))
  const { pulls: read, failed } = await loadReviewPulls(token, toRead)
  const missed = new Set(failed)
  return {
    everything: !keys,
    asked: asked.map(ref => reviewKey(ref.repo, ref.number)).filter(key => !missed.has(key)),
    pulls: new Map([...unchanged, ...read]),
    failed,
  }
}

// The asked PRs that are over and whose last read stands. Without `probe` that is every one of them; with it, only those
// whose last read is still what GitHub has (the probe's signature equals the read's own). A probe GitHub does not answer
// proves nothing, so then nothing is skipped.
const isOver = pr => pr?.state === 'MERGED' || pr?.state === 'CLOSED'
async function unchangedPulls(token, asked, known, probe = true) {
  const remembered = asked.filter(ref => isOver(known?.get(reviewKey(ref.repo, ref.number))))
  if (!remembered.length) return new Map()
  const kept = remembered.map(ref => [reviewKey(ref.repo, ref.number), known.get(reviewKey(ref.repo, ref.number))])
  if (!probe) return new Map(kept)
  const current = await fetchChangeProbe(token, remembered.map(ref => ({ ...ref, key: reviewKey(ref.repo, ref.number) })), { checks: false })
  if (!current) return new Map()
  return new Map(kept.filter(([key, pr]) => current.get(key) === pullSignature(pr)))
}

// The PRs known after a read. A read of everything replaces them; a partial one replaces just the PRs it asked
// for, so one GitHub did not return is unknown again (never kept from an older read) and the rest keep theirs.
// A PR in a batch that failed was not answered either way, so it keeps its last read in both.
export function mergeReviewPulls(known, { everything, asked, pulls, failed = [] }) {
  const kept = failed.filter(key => known.has(key)).map(key => [key, known.get(key)])
  if (everything) return new Map([...kept, ...pulls])
  const next = new Map(known)
  asked.forEach(key => next.delete(key))
  return new Map([...next, ...pulls])
}
