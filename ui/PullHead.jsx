import { Icon } from './Icons.jsx'
import { Labels, ReviewFaces } from './GithubParts.jsx'
import { reviewFaces } from '../reviewers.js'
import { githubVerdict } from '../review-list.js'

// The head of every PR's page, in GitHub's order (owner's request, 2026-12-30): the title with its number after it, then the state as a
// filled pill, one sentence saying what goes where, the size of the change and the labels. A PR on GitHub (PullRequestDetail) and work that
// is not there yet (PreparedPage) share it, so a page looks the same before and after it is sent.
export function PullHead({ title, number = null, titleRef, state, icon, word, note = null, children, size = null, labels = [] }) {
  return <>
    <header className="co-gh-pr-head">
      <h3 className="co-gh-pr-title" ref={titleRef}>{title}{number ? <> <span className="co-pr-title-num">#{number}</span></> : null}</h3>
    </header>
    <div className="co-gh-pr-sub">
      <span className={`co-pr-state is-${state}`}><Icon name={icon} size={15} />{word}</span>
      {note}
      <span className="co-pr-merge">{children}</span>
      {size}
      <Labels labels={labels} />
    </div>
  </>
}

// Whether a PR is approved, and by whom, beside its state on every page (owner's request, 2026-12-30): the
// verdict that stands as a pill, then everyone who answered or is still asked. On your own PR the machine's words decide, as in every list.
export function PullVerdict({ pr, standing, words = '' }) {
  const faces = reviewFaces(pr, standing)
  // A closed PR waits for no answer, so a request for changes on it is history; that a merged one was approved still says something.
  const over = pr.state === 'CLOSED'
  const verdict = over ? '' : standing?.role === 'author' ? (standing.approvedBy?.length ? 'APPROVED' : faces.some(face => face.said === 'changes') ? 'CHANGES_REQUESTED' : '') : githubVerdict(pr) ? pr.reviewDecision : ''
  return <>
    {verdict ? <span className={'co-pr-verdict ' + (verdict === 'APPROVED' ? 'is-approved' : 'is-changes')}><Icon name={verdict === 'APPROVED' ? 'check' : 'x'} size={14} />{verdict === 'APPROVED' ? 'Approved' : 'Changes requested'}</span>
      : words ? <span className="co-pr-stands">{words}</span> : null}
    <ReviewFaces faces={faces} />
  </>
}

// "2 commits": the number is left out while GitHub has not said it.
export const commitWords = count => (Number.isInteger(count) ? `${count} ${count === 1 ? 'commit' : 'commits'} ` : '')

// A tab's icon, as GitHub draws it; on a phone it stands over the word with the count beside it (workspace-theme.js).
export const TabIcon = ({ name }) => <Icon name={name} size={16} className="co-icon co-tab-icon" />
