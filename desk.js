// The Desk home: pure logic for the side views, their counts, and the
// per-project grouping the envelopes render. UI stays in ui/Desk.jsx and
// ui/DeskViews.jsx; everything here is testable without a DOM.
import { runningHead } from './github-pulse.js'
import { attentionListItems, feedbackCards, handedBack } from './run.js'
import { sameLogin } from './domain.js'
import { NAMES } from './names.js'
import { checkSummary } from './collaboration.js'
import { standingFor, waitsOnReviewers } from './pr-standing.js'
import { isAhead } from './pull-store.js'
import { isOpenPull } from './pull-view.js'
import { projectCycleIdentity, projectIsQuiet } from './source-map.js'
import { DESK_HISTORY_DAYS } from './storage.js'
import { storedVector } from './lifecycle-record.js'

// The four views (finding 2). Every other place a PR can be lives inside one of them.
// `short` is the word under the count on the phone's four-segment bar.
export const DESK_VIEWS = [
  { key: 'needs', label: NAMES.needsYou, short: NAMES.needsYou, icon: 'review' },
  { key: 'requests', label: NAMES.reviewRequests, short: 'Requests', icon: 'feedback' },
  { key: 'mine', label: NAMES.myPrs, short: NAMES.myPrs, icon: 'pull' },
  { key: 'runs', label: NAMES.agentRuns, short: NAMES.agentRuns, icon: 'cycle' },
]

// The views that were folded in, by the view that holds their rows now. A saved
// place or an older link to one of them lands there.
export const FOLDED_VIEWS = { confirm: 'needs', edits: 'needs', merged: 'mine', work: 'runs', reviews: 'runs' }
export const deskViewKey = key => FOLDED_VIEWS[key] || key

// The one decision (pr-standing.js) the repository list and the PR page read for a PR, so a desk row says what they say.
// `facts` are what it is decided from besides the PR: the saved reviews, live conversations, answers and set-aside notes.
export const deskStanding = (pr, login, facts = {}) => standingFor({ pr, login, ...facts })

// PRs the owner authored and that are still open, out of everything GitHub says involves them. GitHub's search lags a merge, so a read can
// still list a PR its own node says is merged or closed: that one is over, and is no row, no count and no wait. A PR of the owner's own
// that GitHub also lists as a review request (a team they belong to was asked) is still their own PR, under My PRs; it is no request to them.
export function authoredPulls(incoming, login) {
  return (incoming || []).filter(pr => sameLogin(pr?.author?.login, login) && isOpenPull(pr))
}

// The Desk's open PRs (the owner's own and the ones that ask for their review) as the change probe watches them (api.js fetchChangeProbe:
// { repo, number }; `head` while its checks run, github-pulse.js), so what happens to one on GitHub reaches the Desk within the probe's seconds and not at the next full read.
export const deskPullRefs = incoming => (incoming || []).filter(isOpenPull).map(pr => {
  const head = runningHead(pr)
  return { repo: pr.repository.nameWithOwner, number: pr.number, ...(head ? { head } : {}) }
})

// The quiet "Waiting on others" block under Needs you: your own PRs that have gone to their reviewers and sat there this long.
// It is a reminder, never a number: no badge, chip or sentence counts it (The One Count Rule).
export const WAITING_ON_OTHERS_DAYS = 2
const DAY_MS = 24 * 60 * 60 * 1000

// The PRs a row of Needs you already stands for (a PR, a feedback card or a review run): the quiet block never repeats one of them.
const needsRowKey = row => row.pr ? pullKey(row.pr) : row.item ? [...feedbackPullKeys([row.item])][0] : row.run ? `run:${row.run.key}` : `${String(row.entry.item.repo).toLowerCase()}#${row.entry.item.number}`

// Those PRs of one repository, longest wait first, as { pr, decision, days }. Which ones wait on reviewers is the PR machine's word
// (waitsOnReviewers). "Since" is GitHub's updatedAt, the one date the desk already holds that every way a PR goes back to its reviewers
// moves (opened for review, a push, a review request or an ask), so on fresh data the days fall short of the true wait and never run over
// it. No date, no row, and none for a PR that shows what the owner just did to it (a review asked for): its date is from before that, and the
// row would leave again with GitHub's answer.
export function waitingOnOthers(project, decisions, login, reviewEntries = [], facts = {}, now = Date.now()) {
  const listed = new Set(projectNeedsRows(project, decisions, login, reviewEntries, facts).map(needsRowKey))
  return authoredPulls(project.incomingReviews, login)
    .filter(pr => !listed.has(pullKey(pr)) && !isAhead(pr))
    .map(pr => ({ pr, decision: deskStanding(pr, login, facts), days: Math.floor((now - (Date.parse(pr.updatedAt || '') || now)) / DAY_MS) }))
    .filter(({ decision, days }) => waitsOnReviewers(decision) && days >= WAITING_ON_OTHERS_DAYS)
}

// Group one repository's PRs into base→head chains (a stack) so related work
// reads as one unit. Order inside a chain follows merge order: the PR whose
// base no other PR provides merges first.
export function chainPulls(pulls) {
  const list = (pulls || []).filter(pr => pr?.headRefName)
  const byHead = new Map(list.map(pr => [pr.headRefName, pr]))
  const roots = list.filter(pr => !byHead.has(pr.baseRefName))
  const chained = new Set()
  const groups = []
  for (const root of roots) {
    const chain = [root]
    chained.add(root.headRefName)
    let next = list.find(pr => pr.baseRefName === chain[chain.length - 1].headRefName && !chained.has(pr.headRefName))
    while (next) {
      chain.push(next)
      chained.add(next.headRefName)
      next = list.find(pr => pr.baseRefName === chain[chain.length - 1].headRefName && !chained.has(pr.headRefName))
    }
    groups.push(chain)
  }
  // A cycle (never expected from GitHub) or missing data falls back to singles.
  for (const pr of list) if (!chained.has(pr.headRefName)) groups.push([pr])
  return groups
}

// What merged this recently is the Merged list; storage.js keeps that much history in the desk's own set.
export const MERGED_WINDOW_DAYS = DESK_HISTORY_DAYS

// When the PR landed: the moment the lifecycle saw it merge or be superseded, which a later write to
// the record does not move. A record without that clock falls back to its last change.
const LANDED_STATES = ['MERGED', 'MERGED_ELSEWHERE', 'SUPERSEDED']
export function landedAt(record) {
  const publication = storedVector(record)?.regions?.publication
  if (LANDED_STATES.includes(publication?.state) && Number.isFinite(publication.since)) return publication.since * 1000
  return Date.parse(record?.updated_at || record?.created_at || '') || 0
}

export function mergedRecently(records, now = Date.now()) {
  const cutoff = now - MERGED_WINDOW_DAYS * 24 * 60 * 60 * 1000
  return (records || []).filter(record => ['merged', 'superseded'].includes(record?.status) && landedAt(record) >= cutoff)
}

// A PR's identity across feedback records and the authored-PR list.
export const pullKey = pr => `${String(pr?.repository?.nameWithOwner || '').toLowerCase()}#${pr?.number}`

// PRs that already have a feedback card, so the PR is not listed a second time.
export function feedbackPullKeys(items) {
  return new Set((items || []).map(feedbackPull).filter(Boolean).map(pullKey))
}

export const sameRepo = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()

// A review run that waits on you (its result, a draft to send, a question, a stop)
// and is not already a row of its own in Needs you.
const AGENT_WAITS = new Set(['waiting', 'stalled'])
export const agentRunsWaiting = (entries, shownKeys) => (entries || [])
  .filter(entry => runNeedsYou(entry) && !shownKeys.has(entry.id))

// Drafts are a quiet line, not a number (deskCounts). A PR GitHub could not be read completely has no step to act on yet.
const QUIET_DRAFTS = new Set(['author.draft', 'author.draft_ready'])
const waitsOnYou = decision => decision.turn === 'you' && !QUIET_DRAFTS.has(decision.state) && decision.state !== 'unknown'

// A run whose PR GitHub did not answer for, or only in part: where it stands is not known, so it is neither over nor yours to act on.
export const isUnreadRun = entry => entry.bucket === 'unknown' || entry.decision?.state === 'unknown'

// A run's own decision, read from the newer PR, is held to the same rule as a PR's: a draft ready to open is a quiet line, not a row.
// Needs you lists exactly these runs, so Agent runs does not list them again.
export const runNeedsYou = entry => AGENT_WAITS.has(entry.bucket) && (!entry.decision || waitsOnYou(entry.decision))

// Whether what a saved card reported is over, by the PR as GitHub returns it now: a conflict that is gone, checks that no longer fail.
const OVER = {
  merge_conflict: pr => pr.mergeable === 'MERGEABLE',
  checks_failed: pr => ['success', 'pending'].includes(checkSummary(pr)?.state),
}
export const reasonIsOver = (item, pr) => !!OVER[item.record?.attention?.type]?.(pr)

// Whether a saved feedback card still leaves something to do. Not while an agent has its PR or the merge queue holds it, and not once the
// next move is somebody else's and what the card reported is dealt with (the fixes are pushed, the conflict is gone). New feedback stays:
// only you can read it. So does a card whose PR is not known, and one an agent handed back to you.
function stillNeedsYou(item, { pr, decision }) {
  if (handedBack(item) || decision.turn === 'you') return true
  if (decision.turn === 'agent' || decision.state === 'in_merge_queue') return false
  return item.record?.attention?.type !== 'changes_requested' && !reasonIsOver(item, pr)
}

// The card as it stands now, or null when nothing on it needs you. The PRs of a stack share one card that names one of them: when that one
// needs nothing more, the card moves to the next that does, so an agent's hand-back on one never leaves with another.
function cardNow(item, mine) {
  const others = item.unit ? feedbackCards(item.unit).filter(({ record }) => record !== item.record) : []
  return [item, ...others.map(card => ({ ...item, ...card }))].find(card => {
    const target = feedbackPull(card)
    const known = target && mine.get(pullKey(target))
    return !known || stillNeedsYou(card, known)
  }) || null
}

// The PRs that ask for your review and are yours to move, by the PR machine's turn and not by GitHub's request list: a draft (their move),
// one you reviewed and kept private (nobody's) or one in the merge queue are asked of you on GitHub and wait on nothing you can do.
// ONE function for everything that says how many requests there are: Needs you, the Requests view, a project's tab badge and its body.
// A PR that could not be read stays: its next step, Try again, is yours. So does one whose review the agent is at work on, or whose verdict is
// on its way: it is still your request, and its row wears the working frame until the review ends (pr-standing.js frameOf).
const REQUEST_TURNS = new Set(['you', 'agent'])
export const requestsWaiting = (requests, login, facts = {}) => (requests || []).filter(pr => !sameLogin(pr?.author?.login, login) && REQUEST_TURNS.has(deskStanding(pr, login, facts).turn))

// The Needs you step (the key of a NEEDS_CHIPS chip) a PR's shared decision puts it under: Merge when merging is the next
// step, otherwise Fix on your own PR and Review again on someone else's that you reviewed.
export const stepOf = decision => (decision.next === 'merge' ? 'merge' : decision.role === 'author' ? 'fix' : 'again')

// A project's agent run that waits on you (the lifecycle's `run` region, cycle-lifecycle.js: stopped, failed, asks you, never started).
// `facts.projectRuns` is what ui/useProjectRuns.js read: [{ key, name, rows }], each row an engine waitingOn row. Each is a row under To check.
// `k` is the cycle the row was read from: Dismiss records itself against it (storage.js dismissProjectRun), so a newer run is never dismissed by an old row.
const projectRunRows = (runs = []) => runs.flatMap(run => (run.rows || []).filter(row => row.waits === 'owner').map(row => ({ step: 'look', run: { key: run.key, name: run.name, k: run.record?.k ?? 0, ...row } })))

// Everything Needs you lists, as one definition for a project's card and the chips (deskCounts), so they cannot
// disagree; it also keeps a repository that waits on the owner in sight in the rail (railRepositories). One row per PR or saved decision, in the first of these that holds it:
// a review request whose turn is yours (Review), a saved feedback card (To check), your own PR whose decision waits on you, then a review
// run that waits on you, then a project run that stopped (To check). Your own PRs and the runs sit under the step of their shared decision (stepOf).
export function needsRows({ requests = [], pulls = [], decisions = [], entries = [], login = '', facts = {} }) {
  const mine = new Map(authoredPulls(pulls, login).map(pr => [pullKey(pr), { pr, decision: deskStanding(pr, login, facts) }]))
  const items = attentionListItems(decisions).map(item => cardNow(item, mine)).filter(Boolean)
  const covered = feedbackPullKeys(items)
  const decided = [...mine.values()].filter(({ pr, decision }) => !covered.has(pullKey(pr)) && waitsOnYou(decision))
  // A run is left out only when its PR already is a row. The incoming PRs and the review list read GitHub separately, so a PR can
  // read as "waiting on reviewers" here (no row) while the review list's newer read says its review waits on you: that run stays.
  const asked = requestsWaiting(requests, login, facts)
  const listed = new Set([...covered, ...asked.map(pullKey), ...decided.map(({ pr }) => pullKey(pr))])
  const runs = agentRunsWaiting(entries, listed)
  return [
    ...asked.map(pr => ({ step: 'review', pr })),
    ...items.map(item => ({ step: 'look', item })),
    ...decided.map(({ pr, decision }) => ({ step: stepOf(decision), pr, decision })),
    // A Respond conversation has no decision of its own here, and it is always on your own PR.
    ...runs.map(entry => ({ step: entry.decision ? stepOf(entry.decision) : 'fix', entry })),
    ...projectRunRows(facts.projectRuns),
  ]
}

// A repository's Needs you rows (finding 4); its card on Needs you counts them.
export function projectNeedsRows(project, decisions, login, reviewEntries = [], facts = {}) {
  const identity = projectCycleIdentity(project)
  return needsRows({
    requests: project.reviewRequests || [], pulls: project.incomingReviews || [], decisions, login,
    facts: facts.projectRuns ? { ...facts, projectRuns: facts.projectRuns.filter(run => run.key === identity) } : facts,
    entries: (reviewEntries || []).filter(entry => sameRepo(entry.item.repo, project.canonical_repo)),
  })
}

export const projectNeedsCount = (...args) => projectNeedsRows(...args).length

// The counts of the Needs you chips: one per next step. The rail badge is their sum
// (needsCount), so the two can never disagree. A PR counts once, under the step of its
// shared decision (needsRows). Drafts ready to open and local files are not urgent:
// they get a quiet line under the list and the project banner, never a number here.
export function deskCounts({ decisions = [], incoming = [], records = [], login = '', reviews = null, reviewEntries = [], runs, chats, responses, ignored, projectRuns } = {}) {
  const facts = { runs, chats, responses, ignored, projectRuns }
  const rows = needsRows({ requests: (incoming || []).filter(pr => pr.reviewRequested), pulls: incoming || [], decisions, entries: reviewEntries, login, facts })
  const inStep = step => rows.filter(row => row.step === step).length
  const pulls = authoredPulls(incoming, login)
  return {
    questions: inStep('look'),
    requests: inStep('review'),
    merge: inStep('merge'),
    fix: inStep('fix'),
    again: inStep('again'),
    drafts: pulls.filter(pr => deskStanding(pr, login, facts).state === 'author.draft_ready').length,
    mine: pulls.length,
    merged: mergedRecently(records).length,
    reviewsRunning: reviews?.running || 0,
    reviewsFinished: reviews?.done || 0,
  }
}

// The Needs you chips, in order; each filters the list below it to its rows.
export const NEEDS_CHIPS = [
  { key: 'look', label: 'To check', count: counts => counts.questions },
  { key: 'review', label: 'To review', count: counts => counts.requests },
  { key: 'merge', label: 'To merge', count: counts => counts.merge },
  { key: 'fix', label: 'To fix', count: counts => counts.fix },
  { key: 'again', label: NAMES.reviewAgain, count: counts => counts.again || 0 },
]

export const needsCount = counts => NEEDS_CHIPS.reduce((total, chip) => total + chip.count(counts), 0)

// A badge on a view that waits on you is purple and is the sum of that page's
// chips; the others are a quiet total of what the page holds.
export function railBadge(view, counts) {
  switch (view) {
    case 'needs': return needsCount(counts)
    case 'requests': return counts.requests
    case 'mine': return counts.mine
    case 'runs': return counts.reviewsRunning || 0
    default: return 0
  }
}

// A quiet dot on anything that changed since the owner last opened Contribute.
// The timestamp lives in app settings, written once per visit.
export const DESK_LAST_LOOKED_KEY = 'desk_last_looked'

export function newSince(value, lastLooked) {
  const seen = Date.parse(lastLooked || '') || 0
  if (!seen) return false
  const changed = Date.parse(value || '') || 0
  return changed > seen
}

// Feedback about a published PR reads best on the PR itself: its page shows
// the review text in Conversation. Publication decisions keep their card.
export function feedbackPull(item) {
  if (!['public_attention', 'private_review'].includes(item?.kind)) return null
  const record = item?.record
  const repo = record?.plan?.repo || record?.repo
  const number = Number(record?.number)
  if (!repo || !Number.isSafeInteger(number) || number <= 0) return null
  return { number, repository: { nameWithOwner: repo } }
}

// The project groups, in the directory's own order: the repositories the owner works with first, the other installed ones
// folded, repositories nothing is installed of last. Worked with is what has something going on, then what they contributed to
// before, the latest first (lastWorkedAt, source-map.js): finished work does not make a repository "nothing to do", and a
// repository that lives only on GitHub is worked with exactly like an installed one: installed or not says nothing about the work.
export function splitProjects(projects, attention = {}) {
  const tracked = (projects || []).filter(project => !project.builtHere)
  const isQuiet = project => projectIsQuiet(project) && !attention[project.key]
  const quiet = tracked.filter(isQuiet)
  const workedBefore = quiet.filter(project => project.lastWorkedAt != null).sort((a, b) => b.lastWorkedAt - a.lastWorkedAt)
  const neverWorked = quiet.filter(project => project.lastWorkedAt == null)
  return {
    workedWith: [...tracked.filter(project => !isQuiet(project)), ...workedBefore],
    other: neverWorked.filter(project => project.kind !== 'external'),
    builtHere: (projects || []).filter(project => project.builtHere),
    external: neverWorked.filter(project => project.kind === 'external'),
  }
}

// The side list's repositories (owner's choice, 2026-11-24): the ones the owner worked in or has PRs on, or that wait on them, latest activity first,
// the first RAIL_TOP of them and every one that waits on the owner however far down; everything else sits behind one fold in the same
// list: the rest of the worked-in ones, local-only apps, installed ones never worked in, repositories only on GitHub.
export const RAIL_TOP = 10
export function railRepositories(projects, attention = {}, cap = RAIL_TOP) {
  const groups = splitProjects(projects, attention)
  // Worked in: the ledger remembers work there, the owner has PRs on it (opened, reviewed, assigned) or something there waits on them.
  const inWork = project => project.lastWorkedAt != null || !!project.incomingReviews?.length || !!attention[project.key]
  const tracked = [...groups.workedWith, ...groups.other, ...groups.external]
  const latestFirst = tracked.filter(inWork).sort((a, b) => (b.lastWorkedAt ?? -1) - (a.lastWorkedAt ?? -1))
  const shown = (project, index) => index < cap || !!attention[project.key]
  return {
    top: latestFirst.filter(shown),
    rest: [...latestFirst.filter((project, index) => !shown(project, index)), ...groups.builtHere, ...tracked.filter(project => !inWork(project))],
  }
}

const plain = text => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// The side list's search: words match a repository's name (shown or the repository's own), never its owner, so typing "mobi" does
// not match every repository of an owner called mobius-os. A slash searches owner/name.
export function repositoryMatches(project, query) {
  const wanted = plain(query).trim()
  if (!wanted) return true
  if (wanted.includes('/')) return plain(project.canonical_repo).includes(wanted)
  const own = String(project.canonical_repo || '').split('/')[1]
  return [String(project.name || '').split('/').pop(), own].some(text => plain(text).includes(wanted))
}

// The list of review runs is paged: say so when it is cut, never present it as the whole. Older finished runs are the only ones missing from a
// paged list (everything unfinished is in it), so only the Agent runs view says it, with the way to read more; an older Möbius cuts a full page of
// 100 and may be missing a run that waits on you, so Needs you says that too, and there is nothing more to read there.
export const runsCutWords = ({ cut, onMore }, view) => {
  if (cut === 'finished' && view === 'runs') return { text: 'Older finished reviews are not shown here. Everything that is still working is here, and what waits on you is in Needs you.', action: onMore ? 'Show older reviews' : '' }
  if (cut === 'any' && ['runs', 'needs'].includes(view)) return { text: 'This Möbius lists only the newest 100 review runs, so an older one, even one waiting on you, may be missing here.', action: '' }
  return null
}

// GitHub's search answers one page of at most 50 PRs for the PRs that involve you and 50 for the review requests (api.js readViewerPulls), and does not
// say when it stopped there. A full page is read as "there may be more" (the same rule collaboration.js applies to the runs), so the Desk never presents it as
// the whole. '' when nothing is hidden, otherwise which search was full.
export const INCOMING_PAGE = 50
export function incomingCutOf(incoming) {
  const rows = incoming || []
  const requested = rows.filter(pr => pr.reviewRequested).length
  if (requested >= INCOMING_PAGE) return 'requests'
  return rows.length - requested >= INCOMING_PAGE ? 'involved' : ''
}

// The note a cut read of the owner's PRs wears, on the views that list them: Needs you, Review requests and My PRs.
export function incomingCutWords(cut, view) {
  if (cut === 'requests' && ['needs', 'requests'].includes(view)) return 'GitHub lists only the first 50 PRs that ask for your review, so some may be missing here.'
  if (cut === 'involved' && ['needs', 'mine'].includes(view)) return 'GitHub lists only the first 50 PRs that involve you, so some of yours may be missing here.'
  return ''
}

