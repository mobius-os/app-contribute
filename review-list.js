// The PR reviews page and its rail badge: every review the owner started, one
// row per PR (its newest review), sorted into what is still going and what is
// done. Where each PR stands is the PR machine's decision (pr-machine.js) on a
// live read of that PR: a saved review cannot say whether its PR moved on, so
// every PR is read, in bounded batches. A PR that could not be read is shown as
// unknown, never classified from older saved data.
import { fetchChangeProbe, pullSignature, validPullRef } from './api.js'
import { prKey } from './collaboration.js'
import { NAMES } from './names.js'
import { STATES } from './pr-machine.js'
import { chipOf, decisionWords, neverAsked, problemOf, standingFor } from './pr-standing.js'
import { GROUP_SIZE, readInto } from './pull-reads.js'
import { SAVED, createPullStore } from './pull-store.js'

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
// Nobody reviews a PR nobody was asked to review: asking is the owner's own step, so its words are not those of a wait.
const toneOf = decision => (GOOD.has(decision.state) ? 'good' : neverAsked(decision) ? 'owner' : TONE[decision.turn])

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
  const place = decision.state === 'in_merge_queue' ? pr?.mergeQueueEntry?.position : null
  const words = requested && !chipOf(decision) ? NAMES.waitingForYourReview : place ? `No. ${place} in merge queue` : decisionWords(decision)
  const saidAlready = words === problem || decision.state === 'author.blocked' || (pr?.isDraft && words === 'Draft')
  return [
    ...(saidAlready ? [] : [chip(words, toneOf(decision))]),
    ...(problem ? [chip(problem, 'problem')] : []),
  ]
}
// GitHub's own review decision, for someone else's PR. On your own PR the machine's words are the verdict: GitHub's raw decision cannot
// know that a reviewer only commented, or that an approval carries over.
const GITHUB_VERDICT = { CHANGES_REQUESTED: { label: 'Changes requested', tone: 'changes' }, APPROVED: { label: 'Approved', tone: 'good' } }
export const githubVerdict = pr => GITHUB_VERDICT[pr?.reviewDecision] || null

// What a row of a repository's list says about its PR: the shared words, and on someone else's PR GitHub's own review decision beside them.
// A row that holds only its titles knows no more than that decision.
export function listChips(pr, standing, requested) {
  const verdict = standing?.role === 'author' ? null : githubVerdict(pr)
  // Nearly every PR of someone else's could be reviewed, so a row says it only where the owner was asked.
  const unasked = standing?.state === 'reviewer.to_review' && !requested
  const chips = standing ? rowChips(standing, pr, { requested }).filter(chip => !unasked || chip.tone === 'problem') : []
  // Your own approved PR says so even while something else is its next step (a conflict, a failing check); "ready to merge" and a place in the
  // merge queue already do.
  const approved = standing?.role === 'author' && standing.approvedBy?.length && standing.state !== 'in_merge_queue' && !chips.some(chip => chip.tone === 'good') ? GITHUB_VERDICT.APPROVED : null
  const said = verdict || approved
  return said && !chips.some(chip => chip.label === said.label || (said === approved && /approv/i.test(chip.label))) ? [said, ...chips] : chips
}
// What a row shows of a decision: its bucket and its chips.
const standingRow = (decision, live) => ({ bucket: bucketOf(decision), chips: rowChips(decision, live) })

// A review that did not finish leaves its PR on a resting state: still "To review", or waiting on reviewers. That is true of the PR, and not
// what this list is about: it lists agent work. So the run counts as one that stopped, with the badge every screen gives its PR
// (pr-standing.js `unfinished`).
const notFinishedRow = decision => (decision.unfinished ? { bucket: 'stalled', chips: [chip(NAMES.reviewNotFinished, 'problem')] } : null)

// Where one review's PR stands. `live` is that PR as GitHub returns it now
// (PR_FIELDS); without it the PR is unknown. `runs` are all review runs and
// `chats` the live Respond-to-feedback conversations and `responses` the answers they saved.
// A review saved without its PR's title reads it from the PR, so no row stays "Pull request #n" once the PR is read.
export function classifyReview(entry, { login = '', ignored = null, live = null, runs = [], chats = [], responses = [] } = {}) {
  if (!live) return { bucket: 'unknown', confirm: false, chips: [chip('Couldn’t read', 'problem')] }
  const decision = standingFor({ pr: live, login, runs, ignored, chats, responses })
  const item = entry.item.title || !live.title ? entry.item : { ...entry.item, title: live.title }
  return { ...(notFinishedRow(decision) || standingRow(decision, live)), confirm: ['to_confirm', 'unconfirmed'].includes(decision.state), decision, pull: live, item }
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

// One batch of PR reads, into the app's one copy of each PR (`store`). A PR missing from an answered batch is unknown: `asOf` is the number
// of the read that said so, and only a read asked after it says otherwise.
async function readBatch(token, refs, store, name) {
  const asOf = store.issue()
  const pulls = await readInto(store, token, refs, name)
  return refs.map((ref, index) => ({ key: reviewKey(ref.repo, ref.number), pr: pulls[index], asOf }))
}

// A batch GitHub did not answer is asked once more before it counts as failed: a long history is many batches,
// and one slow answer should not cost the whole read.
const readBatchTwice = (...read) => readBatch(...read).catch(() => readBatch(...read))

// Every PR a review belongs to, read live in batches (a few at a time: the batches do not depend on each other).
// `pulls` holds only the PRs GitHub returned; the rest stay unknown (`absent`, as of which read). A batch that failed twice keeps its PRs out of
// both: they are `failed`, so the caller keeps their last read and asks again later, while every batch that was
// answered still counts (first-use feedback, 8 Dec 2026: one slow batch failed a whole Sync). When nothing was
// answered at all, the read fails.
export async function loadReviewPulls(token, refs, store = createPullStore(), { name = 'ContributeReviewPulls', size = BATCH } = {}) {
  const wanted = refs.filter(validPullRef)
  const batches = []
  for (let from = 0; from < wanted.length; from += size) batches.push(wanted.slice(from, from + size))
  const read = []
  const failed = []
  for (let from = 0; from < batches.length; from += BATCHES_AT_ONCE) {
    const group = batches.slice(from, from + BATCHES_AT_ONCE)
    const answers = await Promise.allSettled(group.map(batch => readBatchTwice(token, batch, store, name)))
    answers.forEach((answer, index) => answer.status === 'fulfilled' ? read.push(...answer.value) : failed.push(...group[index]))
  }
  if (failed.length && failed.length === wanted.length) throw new Error('Could not read the pull requests. Try again.')
  return { pulls: new Map(read.filter(({ pr }) => pr).map(({ key, pr }) => [key, pr])), absent: new Map(read.filter(({ pr }) => !pr).map(({ key, asOf }) => [key, asOf])), failed: failed.map(ref => reviewKey(ref.repo, ref.number)) }
}

// One live read of the PRs the reviews belong to: all of `refs`, or only those whose keys are in `keys`.
// What was asked for travels with the answer, so a merge can tell a PR GitHub did not return from one nobody asked about.
// Every answer goes into `store` as it lands. `known` (the PRs read before, by key) lets a PR that is over (merged or closed) keep its read instead of being read
// again. Finished history is finished: with `probe` false (the owner's Sync) such a PR is kept as it was without asking
// GitHub at all; with `probe` (the app opening, at most once a day while it stays open) the cheap change probe confirms
// it first, a point per hundred PRs. Without `known` every PR is read. An open PR is always read: its checks and its
// merge state move without GitHub updating the PR. PRs in a batch that failed are `failed` and left out of `asked`: a read of
// everything stays a read of everything (`everything`), so the caller can tell it answered, and its `failed` PRs keep their last read.
export async function readReviewPulls(token, refs, keys = null, known = null, { probe = true, store = createPullStore() } = {}) {
  const asked = keys ? refs.filter(ref => keys.has(reviewKey(ref.repo, ref.number))) : refs
  const unchanged = await unchangedPulls(token, asked, known, probe)
  const toRead = asked.filter(ref => !unchanged.has(reviewKey(ref.repo, ref.number)))
  // The PRs that moved are read in groups, which whoever else finds them behind waits for (pull-reads.js).
  const { pulls: read, absent, failed } = await loadReviewPulls(token, toRead, store, keys ? { name: 'ContributeMovedOwnPulls', size: GROUP_SIZE } : {})
  const missed = new Set(failed)
  return {
    everything: !keys,
    asked: asked.map(ref => reviewKey(ref.repo, ref.number)).filter(key => !missed.has(key)),
    pulls: new Map([...unchanged, ...read]),
    absent,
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

// What the reads of the reviewed PRs say that the one copy of each cannot, by the key a review names it with: GitHub did not return it (`absent`: as
// of which read), or returned it under another name (`name`: its repository was renamed or moved). Every read speaks for the PRs it asked for;
// one in a batch that failed was not answered either way, so what was known of it stands. The same notes when nothing in them changed.
export function reviewNotes(notes, { asked, pulls, absent }) {
  const next = new Map(notes)
  for (const key of asked) {
    const name = pulls.has(key) ? prKey(pulls.get(key)) : key
    if (absent.has(key)) next.set(key, { absent: absent.get(key) })
    else if (name !== key) next.set(key, { name })
    else next.delete(key)
  }
  const same = next.size === notes.size && [...next].every(([key, note]) => notes.get(key)?.absent === note.absent && notes.get(key)?.name === note.name)
  return same ? notes : next
}

// One PR as the app holds it, whichever screen's read brought it, or undefined: GitHub did not return it (until a later read does, so never
// an older copy), or nothing whole is known of it. `saved` holds, by key, the PRs that were over at the last visit (desk-copy.js
// settledPulls): less than a whole PR, so they are not in the store and stand only while it has nothing.
export function heldPull(key, { store, saved, notes }) {
  const note = notes.get(key), name = note?.name || key, pr = store.get(name)
  if (store.issuedOf(name) < note?.absent) return undefined
  return pr && !pr.titlesOnly ? pr : saved.get(key)
}

// The reviewed PRs (`keys`) that a read of this visit stands behind, or that were over at the last one, by key.
export function reviewedPulls(keys, known) {
  const nowRead = key => known.store.issuedOf(known.notes.get(key)?.name || key) !== SAVED
  return new Map(keys.map(key => [key, nowRead(key) ? heldPull(key, known) : known.saved.get(key)]).filter(([, pr]) => pr))
}
