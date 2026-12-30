// Who reviews a PR, asked or not, and where each of their reviews stands: one row per person, one current status.
// It reads GitHub's own record: the review requests still pending, every "requested" event, and the reviews each person
// submitted. Assigning someone is not asking them, so an assignee never appears here.
import { isBotAccount } from './collaboration.js'

// A pending request reads as waiting; one that follows an earlier review of theirs says so, and is never an approval. An approval that does
// not count towards the merge says why, as the PR machine counts them (pr-machine.js): it is of an older version, or of a bot or a person who
// may not write to the repository. The tone is the fill of a list row's status (none is neutral).
export const REVIEWER_STATUS = {
  waiting: { label: 'Waiting', tone: '' },
  waiting_again: { label: 'Waiting for another review', tone: '' },
  approved: { label: 'Approved', tone: 'is-good' },
  approved_older: { label: 'Approved an older version', tone: '' },
  approved_uncounted: { label: 'Approved, does not count', tone: '' },
  changes: { label: 'Changes requested', tone: 'is-problem' },
  commented: { label: 'Commented', tone: '' },
  dismissed: { label: 'Dismissed', tone: '' },
}
const ANSWERS = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes', COMMENTED: 'commented', DISMISSED: 'dismissed' }
const VERDICTS = new Set(['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'])

// Accounts are listed by name, bots included. A team is asked too, but GitHub leaves the reviewer empty for a token that may not read the
// organisation, which this app's may not: an empty one is a team without its name.
const TEAM = 'a team'
const isTeam = node => !!node && !node.requestedReviewer?.login
const personOf = reviewer => (reviewer?.login ? { key: reviewer.login.toLowerCase(), name: reviewer.login } : null)

// Each person's review that stands (their latest verdict if they gave one, else their latest comment) and when they
// last reviewed at all. GitHub's own "latest reviews" leaves out anyone with a request pending again, which is exactly
// who this list is about, so the whole history is read.
function standingReviews(nodes) {
  const submitted = (nodes || []).filter(review => review?.author?.login && Number.isFinite(Date.parse(review.submittedAt)))
    .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt))
  const byPerson = new Map()
  for (const review of submitted) {
    const key = review.author.login.toLowerCase()
    const verdict = VERDICTS.has(review.state) ? review : byPerson.get(key)?.verdict
    byPerson.set(key, { review: verdict || review, verdict, lastAt: Date.parse(review.submittedAt) })
  }
  return byPerson
}

// The one row for the teams with a request still pending, dated by the newest request to any team, or none.
function teamRow(data) {
  const teams = (data?.reviewRequests?.nodes || []).filter(isTeam).length
  if (!teams) return []
  const requestedAt = (data.timelineItems?.nodes || []).filter(event => isTeam(event) && Number.isFinite(Date.parse(event.createdAt)))
    .map(event => event.createdAt).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1) || ''
  return [{ key: TEAM, name: teams === 1 ? 'A team' : `${teams} teams`, team: true, status: 'waiting', ...REVIEWER_STATUS.waiting, again: false, requestedAt, reviewedAt: '', reviewId: '', waiting: true, at: Date.parse(requestedAt) || 0 }]
}

// Everyone who was asked, each with their newest request. A pending request the events no longer reach (a long thread) is listed undated.
function askedPeople(data, pending) {
  const asked = new Map([...pending].map(([key, person]) => [key, { ...person, at: NaN, requestedAt: '' }]))
  for (const event of data?.timelineItems?.nodes || []) {
    const person = personOf(event?.requestedReviewer)
    const at = Date.parse(event?.createdAt)
    if (!person || !Number.isFinite(at)) continue
    const known = asked.get(person.key)
    if (!known || !(known.at >= at)) asked.set(person.key, { ...person, at, requestedAt: event.createdAt })
  }
  return asked
}

function answerOf(review, head) {
  if (review?.state !== 'APPROVED') return ANSWERS[review?.state]
  if (head && review.commit?.oid !== head) return 'approved_older'
  return review.authorCanPushToRepository === false || isBotAccount(review.author.login, review.author.__typename) ? 'approved_uncounted' : 'approved'
}

// One person's row, or null when they were asked, never answered and the request was withdrawn. A pending request reads as waiting (again,
// when they reviewed before it); otherwise their standing review is the answer, whether or not anyone asked for it. `reviewId` is that review
// in the comments, where it can be read.
function rowOf(person, review, waiting, head) {
  const again = !!review && (!Number.isFinite(person.at) || review.lastAt < person.at)
  const status = waiting ? (again ? 'waiting_again' : 'waiting') : answerOf(review?.review, head)
  if (!status) return null
  const reviewedAt = waiting ? '' : review.review.submittedAt
  return { key: person.key, name: person.name, status, ...REVIEWER_STATUS[status], again: waiting && again, requestedAt: person.requestedAt, reviewedAt, reviewId: String(review?.review.fullDatabaseId || ''), waiting, at: Date.parse(reviewedAt || person.requestedAt) || 0 }
}

// `data` is the PR as GitHub answers the read in pull-details.js (loadPullReviewers), `author` its author, whose own replies GitHub also
// files as reviews, and `head` the commit it stands at. Pending requests come first, then the newest review or request first.
export function reviewersOf(data, author = '', head = '') {
  const pending = new Map((data?.reviewRequests?.nodes || []).map(node => personOf(node?.requestedReviewer)).filter(Boolean).map(person => [person.key, person]))
  const people = askedPeople(data, pending)
  const reviews = standingReviews(data?.reviews?.nodes)
  for (const [key, { review }] of reviews) if (!people.has(key) && key !== author.toLowerCase()) people.set(key, { key, name: review.author.login, at: NaN, requestedAt: '' })
  return [...teamRow(data), ...[...people.values()].map(person => rowOf(person, reviews.get(person.key), pending.has(person.key), head)).filter(Boolean)]
    .sort((a, b) => Number(b.waiting) - Number(a.waiting) || b.at - a.at)
    .map(({ at, waiting, ...row }) => row)
}

// The rows as they count on the PR in hand (`standing`, its decision). An approval of an older commit whose changes are proved the same still
// counts, and once the PR is merged or closed nothing is counted any more: both read as the approval they are.
export function countedRows(rows, standing) {
  const over = ['merged', 'closed'].includes(standing?.state)
  const carried = new Set((standing?.carriedFrom || []).map(({ by }) => by.toLowerCase()))
  const counts = row => (over ? row.status.startsWith('approved') : row.status === 'approved_older' && carried.has(row.key))
  return rows.map(row => (counts(row) ? { ...row, status: 'approved', ...REVIEWER_STATUS.approved } : row))
}

// The people with a request still pending: whom a new request need not name again.
export const pendingReviewers = rows => (rows || []).filter(row => row.status.startsWith('waiting') && !row.team).map(row => row.name)

// Who answered or is asked, from what every list already read of a PR: the verdict that stands for each person, then those who only commented,
// then those still asked. `counted` are the approvals the PR machine counts; one it does not (an older version, a bot) reads as a comment.
const FACE_WORDS = { approved: 'approved', changes: 'asked for changes', commented: 'commented', waiting: 'review requested' }
const FACE_ORDER = ['approved', 'changes', 'waiting', 'commented']
export function reviewFaces(pr, standing = null) {
  const faces = new Map()
  const author = pr?.author?.login?.toLowerCase()
  const put = (login, said) => { if (login && login.toLowerCase() !== author) faces.set(login.toLowerCase(), { login, said, words: FACE_WORDS[said] }) }
  for (const review of pr?.latestReviews?.nodes || []) if (ANSWERS[review?.state] === 'commented') put(review.author?.login, 'commented')
  const counted = standing?.approvedBy && new Set(standing.approvedBy.map(name => name.toLowerCase()))
  for (const review of pr?.latestOpinionatedReviews?.nodes || []) {
    const login = review?.author?.login
    if (review?.state === 'CHANGES_REQUESTED') put(login, 'changes')
    if (review?.state === 'APPROVED') put(login, !counted || counted.has(login?.toLowerCase()) ? 'approved' : 'commented')
  }
  for (const request of pr?.reviewRequests?.nodes || []) put(request?.requestedReviewer?.login, 'waiting')
  return [...faces.values()].sort((a, b) => FACE_ORDER.indexOf(a.said) - FACE_ORDER.indexOf(b.said))
}
