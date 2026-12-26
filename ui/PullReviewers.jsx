import { Avatar, DateLabel } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { NAMES } from '../names.js'
import { countedRows } from '../reviewers.js'

// GitHub did not answer, or only in part: said above whatever was read, because a list with people missing would pass for the whole.
export const reviewersUnread = entry => !!entry?.error || !!entry?.data?.errors?.length

// Who reviews this PR and where each review stands: the person, the day they answered or were asked, and one current badge (reviewers.js
// words the rows). Assigning someone is a different thing and is never shown here. It stays out of the way until there is something to
// show: nothing while it reads, and nothing when no one was asked and no one reviewed. A row whose person has written a review opens it in the
// comments (`onRead`).
export function PullReviewers({ entry, standing = null, onRetry, onRead }) {
  if (!entry || entry.loading) return null
  const rows = entry.data?.reviewers || []
  return <>
    {reviewersUnread(entry) ? <p className="co-reviewers-error" role="alert">Could not read who reviewed this. <button className="co-btn" onClick={onRetry}>Try again</button></p> : null}
    {rows.length ? <ReviewerList rows={countedRows(rows, standing)} onRead={onRead} /> : null}
  </>
}

function ReviewerList({ rows, onRead }) {
  return <section className="co-reviewers" aria-labelledby="co-reviewers-title">
    <header>
      <h4 id="co-reviewers-title">Reviews <span className="co-tab-count">{rows.length}</span></h4>
    </header>
    <ul>
      {rows.map(row => <li key={row.key}>{row.reviewId
        ? <button type="button" className="co-reviewer" onClick={() => onRead(row.reviewId)}><ReviewerFacts row={row} /><Icon name="right" size={14} /><span className="co-visually-hidden">{NAMES.readReview}</span></button>
        : <div className="co-reviewer"><ReviewerFacts row={row} /></div>}</li>)}
    </ul>
  </section>
}

function ReviewerFacts({ row }) {
  return <>
    <Avatar login={row.name} size={28} />
    <span className="co-reviewer-who"><strong>{row.name}</strong><ReviewerDate row={row} /></span>
    <span className={('co-row-status ' + row.tone).trim()}>{row.label}</span>
  </>
}

function ReviewerDate({ row }) {
  if (row.reviewedAt) return <small><DateLabel value={row.reviewedAt} time /></small>
  return row.requestedAt ? <small>{row.again ? 'Requested again ' : 'Requested '}<DateLabel value={row.requestedAt} time /></small> : null
}
