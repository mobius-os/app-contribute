import { Avatar, DateLabel } from './GithubParts.jsx'

// GitHub did not answer, or only in part: said above whatever was read, because a list with people missing would pass for the whole.
export const reviewersUnread = entry => !!entry?.error || !!entry?.data?.errors?.length

// Who reviews this PR and where each review stands: the person, the day they answered or were asked, and one current badge (reviewers.js
// words the rows). Assigning someone is a different thing and is never shown here. It stays out of the way until there is something to
// show: nothing while it reads, and nothing when no one was asked and no one reviewed.
export function PullReviewers({ entry, onRetry }) {
  if (!entry || entry.loading) return null
  const rows = entry.data?.reviewers || []
  return <>
    {reviewersUnread(entry) ? <p className="co-reviewers-error" role="alert">Could not read who reviewed this. <button className="co-btn" onClick={onRetry}>Try again</button></p> : null}
    {rows.length ? <ReviewerList rows={rows} /> : null}
  </>
}

function ReviewerList({ rows }) {
  return <section className="co-reviewers" aria-labelledby="co-reviewers-title">
    <header>
      <h4 id="co-reviewers-title">Reviews <span className="co-tab-count">{rows.length}</span></h4>
    </header>
    <ul>
      {rows.map(row => <li className="co-reviewer" key={row.key}>
        <Avatar login={row.name} size={28} />
        <div><strong>{row.name}</strong><ReviewerDate row={row} /></div>
        <span className={('co-desk-chip ' + row.tone).trim()}>{row.label}</span>
      </li>)}
    </ul>
  </section>
}

function ReviewerDate({ row }) {
  if (row.reviewedAt) return <p><DateLabel value={row.reviewedAt} time /></p>
  return row.requestedAt ? <p>{row.again ? 'Requested again ' : 'Requested '}<DateLabel value={row.requestedAt} time /></p> : null
}
