// Who reviews a PR, asked or not, and where each of their reviews stands: one row per person, one current status.
// It reads GitHub's own record: the review requests still pending, every "requested" event, and the reviews each person
// submitted. Assigning someone is not asking them, so an assignee never appears here.

// A pending request reads as waiting; one that follows an earlier review of theirs says so, and is never an approval.
export const REVIEWER_STATUS = {
  waiting: { label: 'Waiting', tone: 'is-waiting' },
  waiting_again: { label: 'Waiting for another review', tone: 'is-waiting' },
  approved: { label: 'Approved', tone: 'is-ready' },
  changes: { label: 'Changes requested', tone: 'is-blocker' },
  commented: { label: 'Commented', tone: 'is-tone' },
  dismissed: { label: 'Dismissed', tone: '' },
}
const ANSWERS = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes', COMMENTED: 'commented', DISMISSED: 'dismissed' }
const VERDICTS = new Set(['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'])

// Only people are listed: GitHub shows a team's name only to a token that may read the organisation, which this app's does not.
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

// One person's row, or null when they were asked, never answered and the request was withdrawn. A pending request reads as waiting (again,
// when they reviewed before it); otherwise their standing review is the answer, whether or not anyone asked for it.
function rowOf(person, review, waiting) {
  const again = !!review && (!Number.isFinite(person.at) || review.lastAt < person.at)
  const status = waiting ? (again ? 'waiting_again' : 'waiting') : ANSWERS[review?.review.state]
  if (!status) return null
  const reviewedAt = waiting ? '' : review.review.submittedAt
  return { key: person.key, name: person.name, status, ...REVIEWER_STATUS[status], again: waiting && again, requestedAt: person.requestedAt, reviewedAt, waiting, at: Date.parse(reviewedAt || person.requestedAt) || 0 }
}

// `data` is the PR as GitHub answers the read in pull-details.js (loadPullReviewers), `author` its author, whose own replies GitHub also
// files as reviews. Pending requests come first, then the newest review or request first.
export function reviewersOf(data, author = '') {
  const pending = new Map((data?.reviewRequests?.nodes || []).map(node => personOf(node?.requestedReviewer)).filter(Boolean).map(person => [person.key, person]))
  const people = askedPeople(data, pending)
  const reviews = standingReviews(data?.reviews?.nodes)
  for (const [key, { review }] of reviews) if (!people.has(key) && key !== author.toLowerCase()) people.set(key, { key, name: review.author.login, at: NaN, requestedAt: '' })
  return [...people.values()].map(person => rowOf(person, reviews.get(person.key), pending.has(person.key))).filter(Boolean)
    .sort((a, b) => Number(b.waiting) - Number(a.waiting) || b.at - a.at)
    .map(({ at, waiting, ...row }) => row)
}

// The people with a request still pending: whom a new request need not name again.
export const pendingReviewers = rows => (rows || []).filter(row => row.status.startsWith('waiting')).map(row => row.name)
