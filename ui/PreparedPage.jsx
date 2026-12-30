import { parseDiffStat } from '../diff.js'
import { contributionTitle } from '../run.js'
import { ContributionCard, ReviewPlan, cardStatus } from './ContributionCard.jsx'
import { ChangeTotal } from './GithubParts.jsx'
import { PullHead } from './PullHead.jsx'

// The page of a prepared contribution, drawn inside the tab that lists it (owner's choice, 2026-11-23). It is a PR's page before it is
// sent, so it is laid out like one (PullRequestDetail; owner's request, 2026-12-30): the shared head, one row of buttons (`publication`,
// Send, then the source chats), what waits on the owner, then the Description / Files changed / Activity tabs. On its repository's page
// publication stays with the send bar above the tabs.
function PreparedPage({ rec, reviewState, chats, publication = null, loadDiff }) {
  const plan = rec.plan
  const { blocked, label: stateLabel, key: stateKey, narration } = cardStatus(rec, reviewState)
  const title = contributionTitle(rec, plan.title || rec.title || 'Untitled contribution')
  const summary = rec.summary && rec.summary !== title ? rec.summary : ''
  const stat = parseDiffStat(plan.diff_stat)
  const files = stat?.totalFiles || null
  const repo = plan.repo || rec.repo || ''
  const branch = plan.branch || rec.branch || ''
  const size = files ? <span className="co-size-link"><ChangeTotal pr={stat} exact /><span>{files} {files === 1 ? 'file' : 'files'}</span></span> : null
  return (
    <article className={'co-pr-detail co-pr-page' + (blocked ? ' is-blocked' : '')} aria-label={title}>
      <PullHead title={title} state="draft" icon="draft" word="Not sent" note={<span className={`co-chip is-${stateKey}`}>{stateLabel}</span>} size={size} labels={(plan.labels || []).map(name => ({ name }))}>
        {repo ? <>{plan.action === 'pr_update' ? 'Updates a PR in' : 'Goes to'} <b>{repo}</b></> : null}{branch ? <> from <code>{branch}</code></> : null}
      </PullHead>
      {publication || chats ? <div className="co-pr-detail-actions">{publication}{chats}</div> : null}
      {narration || summary ? <div className="co-pr-page-next">
        {narration ? <span className="co-pr-page-state">{narration}</span> : null}
        {summary ? <p>{summary}</p> : null}
      </div> : null}
      <ReviewPlan rec={rec} loadDiff={loadDiff} asPage fileCount={files} />
    </article>
  )
}

// A prepared plan is read as a page; any other record (a published PR opened from its history, a draft with no plan)
// keeps the card it has always had, with the source chats above it.
export function FocusedCard({ rec, reviewState, chats = null, publication = null, onSetAutopilot, loadDiff }) {
  if (rec?.status === 'prepared' && rec.plan && typeof rec.plan === 'object') {
    return <PreparedPage rec={rec} reviewState={reviewState} chats={chats} publication={publication} loadDiff={loadDiff} />
  }
  return <>
    {publication}{chats}
    <ContributionCard rec={rec} reviewState={reviewState} onSetAutopilot={onSetAutopilot} loadDiff={loadDiff} initialExpanded showDecision={false} />
  </>
}
