import React, { useEffect, useState } from 'react'
import {
  ATTENTION_DETAIL,
  ATTENTION_HEADLINE,
  STATUS_LABELS,
  TYPE_LABELS,
  problemHeadline,
  screenshotCountText,
  statusNarration,
  timeAgo,
} from '../domain.js'
import { parseDiffStat } from '../diff.js'
import { ConfirmWindow } from './ConfirmWindow.jsx'
import { contributionLabelOutcome } from '../labels.js'
import { contributionTitle } from '../run.js'
import {
  contributionFailureOwner,
  qualityReviewFor,
  recoveryReviewAction,
  reviewAllAction,
} from '../review.js'
import {
  autopilotState,
  autopilotNarration,
  autopilotRounds,
  isAutopilotResponding,
  needsHuman,
} from '../autopilot.js'
import { discardKeepsPull, settleExits } from '../lifecycle-write.js'
import { ownerHeld } from '../lifecycle-record.js'
import { clearReconciliationHint, lifecycleWriterOf, loadAppSettings } from '../storage.js'
import { FileDiffList } from './FileDiffList.jsx'
import { MarkdownView } from './MarkdownView.jsx'
import { TabIcon } from './PullHead.jsx'
import { useScreenshots } from './useScreenshots.js'
import { Icon } from './Icons.jsx'
import { AgentHandoffButton } from './BatchAction.jsx'
import { NAMES } from '../names.js'
import { Shine } from './Shine.jsx'
import { PauseResume } from './FollowLine.jsx'

// One ledger row. Cards deliberately expose explicit targets only — the title
// is the link on a linked PR/issue card, and prepared cards use their
// Send/Drop/Details controls; there is no whole-card click (removed for
// stability, so narration copy must not promise a tap). The status chip
// carries the group's identity in color, and the meta line reads
// type · repo#number · updated-time.
// Every field is optional-tolerant — the ledger is written by the agent and
// cron, so a missing summary or repo just drops that piece rather than breaking
// layout.
//
// Prepared records grow a review flow when the feed passes the handlers:
//   - with a `plan`, the collapsed card shows only high-level context; Review
//     expands the exact markdown body and an on-demand structured diff.
//   - without one (a record staged by a v1-skill agent), the card keeps the
//     plain fallback and Send returns a re-stage error from the platform.
// Send calls the platform submit endpoint directly for PR plans; Chat returns
// to the source conversation; Dismiss CAS-flips to abandoned via storage.js.

const ACTION_LABELS = {
  pr: 'Pull request',
  pr_update: 'Pull request update',
  issue: 'Issue',
  issue_comment: 'Issue comment',
  discussion_comment: 'Discussion reply',
}

const PREPARED_ACTION_LABELS = {
  pr: 'New PR',
  pr_update: 'Update PR',
  issue: 'New issue',
  issue_comment: 'New issue comment',
  discussion_comment: 'New discussion reply',
}

// The collapsed prepared card's one meta line: repo · branch · timeAgo. Kept to
// a single row — the branch (usually the longest, least critical char-by-char)
// is the piece that truncates, so repo and recency always stay legible.
function PlanMeta({ rec }) {
  const plan = rec.plan || {}
  const repo = plan.repo || rec.repo || ''
  const branch = plan.branch || rec.branch || ''
  const when = timeAgo(rec.updated_at || rec.created_at)
  const parts = [
    repo ? { cls: 'co-plan-meta-repo', value: repo } : null,
    branch ? { cls: 'co-plan-meta-branch', value: branch } : null,
    when ? { cls: 'co-plan-meta-time', value: when } : null,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <div className={'co-plan-meta' + (branch ? ' has-branch' : '')}>
      {parts.map((part, i) => (
        <React.Fragment key={part.cls}>
          {i > 0 ? (
            <span className="co-plan-meta-sep" aria-hidden="true">·</span>
          ) : null}
          <span className={part.cls}>{part.value}</span>
        </React.Fragment>
      ))}
    </div>
  )
}

// The compact mono "N files +A −B" line, parsed from plan.diff_stat's summary
// (diff_stat is always stored). + green, − red; nothing renders if unparseable.
function DiffLine({ stat }) {
  const parsed = parseDiffStat(stat)
  if (!parsed || parsed.totalFiles === 0) return null
  const n = parsed.totalFiles
  return (
    <div className="co-diffline">
      <span className="co-diffline-files">{n} {n === 1 ? 'file' : 'files'}</span>
      <span className="co-diffline-add">+{parsed.additions}</span>
      <span className="co-diffline-del">{'−'}{parsed.deletions}</span>
    </div>
  )
}

function PlanSummary({ rec }) {
  const quality = qualityReviewFor(rec)
  const isPr = rec.plan?.action === 'pr' || rec.type === 'pr'
  const showReadiness = isPr || rec.status === 'prepared'
  return (
    <div className="co-technical-summary">
      <PlanMeta rec={rec} />
      <DiffLine stat={rec.plan?.diff_stat} />
      {showReadiness ? (
        <span className={isPr ? 'co-quality-pill is-' + quality.state : 'co-quality-pill'}>
          <Icon name={isPr ? (quality.state === 'all_clear' ? 'check' : quality.state === 'changes_needed' ? 'fix' : 'review') : 'feedback'} size={13} />
          {isPr ? quality.label : 'Draft ready'}
        </span>
      ) : null}
    </div>
  )
}

const PRIOR_WORK_DECISIONS = {
  none: 'No overlapping work found',
  comment: 'The existing discussion is the right place to contribute',
  collaborate: 'Build on the active pull request',
  distinct_pr: 'A distinct pull request is justified after comparison',
}

function PriorWorkEvidence({ priorWork }) {
  if (!priorWork || typeof priorWork !== 'object') return null
  const query = typeof priorWork.query === 'string' ? priorWork.query.trim() : ''
  const summary = typeof priorWork.summary === 'string' ? priorWork.summary.trim() : ''
  const decision = PRIOR_WORK_DECISIONS[priorWork.decision] || 'Related work was checked'
  const matches = (Array.isArray(priorWork.matches) ? priorWork.matches : [])
    .map((item) => typeof item === 'string' ? { url: item } : item)
    .filter((item) => item && typeof item.url === 'string' &&
      item.url.startsWith('https://github.com/'))
  if (!query && !summary && matches.length === 0 && !priorWork.decision) return null

  return (
    <section className="co-prior-work" aria-label="Existing GitHub work checked">
      <div className="co-prior-work-head">
        <span className="co-prior-work-check" aria-hidden="true">✓</span>
        <div>
          <strong>Existing work checked</strong>
          <span>{decision}</span>
        </div>
      </div>
      {summary ? <p>{summary}</p> : null}
      {query || matches.length > 0 ? (
        <details className="co-prior-work-details">
          <summary>
            Search details
            {matches.length > 0 ? ` · ${matches.length} relevant ${matches.length === 1 ? 'match' : 'matches'}` : ''}
            <Icon name="right" className="co-prior-work-chevron" />
          </summary>
          <div>
            {query ? (
              <div className="co-prior-work-query">
                <span>Search</span>
                <code>{query}</code>
              </div>
            ) : null}
            {matches.length > 0 ? (
              <ul className="co-prior-work-links">
                {matches.slice(0, 5).map((item, index) => (
                  <li key={item.url + index}>
                    <a href={item.url} target="_blank" rel="noopener noreferrer">
                      {typeof item.title === 'string' && item.title.trim()
                        ? item.title.trim()
                        : `Related GitHub work ${index + 1}`}
                    </a>
                    {typeof item.note === 'string' && item.note.trim()
                      ? <span>{item.note.trim()}</span>
                      : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {matches.length > 5 ? (
              <span className="co-prior-work-more">+{matches.length - 5} more relevant links recorded</span>
            ) : null}
          </div>
        </details>
      ) : null}
    </section>
  )
}

function PlanLabels({ rec, outcome = contributionLabelOutcome(rec) }) {
  if (outcome.empty) return null
  const githubUrl = typeof rec.url === 'string' && rec.url.startsWith('https://github.com/')
    ? rec.url
    : null

  if (!outcome.published || !outcome.hasOutcome) {
    if (outcome.requested.length === 0) return null
    return (
      <section className="co-plan-labels" aria-label="Reviewed GitHub labels">
        <div className="co-plan-labels-row">
          <span>{outcome.published ? 'Reviewed labels' : 'Labels'}</span>
          <div>
            {outcome.requested.map((label) => (
              <span className="co-plan-label" key={label}>{label}</span>
            ))}
          </div>
        </div>
      </section>
    )
  }

  if (!outcome.needsAttention) {
    return (
      <section className="co-plan-labels" aria-label="Published GitHub labels">
        <div className="co-plan-labels-row">
          <span>Labels applied</span>
          <div>
            {outcome.applied.map((label) => (
              <span className="co-plan-label" key={label}>{label}</span>
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className={'co-label-outcome' + (outcome.needsAttention ? ' needs-attention' : '')}
      aria-label="Published GitHub label outcome"
    >
      <strong>{outcome.needsAttention ? 'Labels need attention' : 'Labels applied on GitHub'}</strong>
      {outcome.requested.length > 0 ? (
        <LabelOutcomeRow label="Requested" labels={outcome.requested} tone="muted" />
      ) : null}
      {outcome.applied.length > 0 ? (
        <LabelOutcomeRow label="Applied" labels={outcome.applied} />
      ) : null}
      {outcome.missing.length > 0 ? (
        <LabelOutcomeRow label="Not available" labels={outcome.missing} tone="muted" />
      ) : null}
      {outcome.unconfirmed.length > 0 ? (
        <LabelOutcomeRow label="Not confirmed" labels={outcome.unconfirmed} tone="muted" />
      ) : null}
      {outcome.note ? <p className="co-label-outcome-note">{outcome.note}</p> : null}
      {outcome.needsAttention ? (
        <p className="co-label-outcome-guidance">
          This pull request is already published. Adjust its labels on GitHub if needed;
          do not send it again.
        </p>
      ) : null}
      {outcome.needsAttention && githubUrl ? (
        <a className="co-review-link" href={githubUrl} target="_blank" rel="noopener noreferrer">
          Review labels on GitHub
        </a>
      ) : null}
    </section>
  )
}

function LabelOutcomeRow({ label, labels, tone = '' }) {
  return (
    <div className="co-label-outcome-row">
      <span>{label}</span>
      <div>
        {labels.map((value) => (
          <span className={'co-plan-label' + (tone ? ` is-${tone}` : '')} key={value}>
            {value}
          </span>
        ))}
      </div>
    </div>
  )
}

// A persisted submit failure, shown as a real alert strip (not stray red text)
// on the prepared card in both the collapsed and expanded states, so the reason
// a Send bounced stays visible while the partner fixes it.
function SubmitErrorAlert({ rec, reviewState, onReview }) {
  const blocked = reviewState?.state === 'needs_refresh'
  if (!blocked && !rec.last_submit_error) return null
  const message = blocked
    ? (reviewState.message || 'The staged source no longer matches this review.')
    : rec.last_submit_error
  // The backend tags each blocking problem with a stable `code`; lead with its
  // human headline and tuck the raw Git message behind Details. A persisted
  // last_submit_error carries no fresh code, so name it as one. An unmapped code
  // returns '' and the raw message becomes the headline (lenient fallback).
  // Only a source change's code describes this alert; any other check's code
  // (an unavailable check, say) is not why the last send failed.
  const code = (blocked && reviewState.code) || (rec.last_submit_error ? 'previous_submit_failure' : '')
  const headline = problemHeadline(code)
  const displayHeadline = headline || (blocked ? 'Fresh review needed' : 'Review needs refreshing')
  const reviewedHead = String(rec.plan?.head_sha || '')
  const branchWasPushed = (
    rec.last_submit_stage === 'pushed' &&
    reviewedHead &&
    String(rec.last_submit_push_sha || '') === reviewedHead &&
    typeof rec.last_pushed_branch_url === 'string' &&
    rec.last_pushed_branch_url.startsWith('https://github.com/')
  )

  return (
    <div className={'co-alert' + (blocked ? ' is-follow-up' : '')} role="status">
      <strong>{displayHeadline}</strong>
      <p className="co-alert-reassurance">
        {branchWasPushed
          ? 'The reviewed branch reached GitHub, but Contribute could not confirm the pull request.'
          : 'This review needs a quick check before it can continue.'}
      </p>
      <details className="co-alert-details">
        <summary>Technical details</summary>
        <p className="co-alert-text">{message}</p>
      </details>
      {branchWasPushed ? (
        <a
          className="co-review-link"
          href={rec.last_pushed_branch_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          View pushed branch
        </a>
      ) : null}
      {typeof onReview === 'function' ? (
        <AgentHandoffButton
          action={recoveryReviewAction(rec)}
          onStart={onReview}
          className="co-btn co-btn-primary"
          icon="review"
        />
      ) : null}
    </div>
  )
}

function attentionTitle(attention) {
  return attention?.title || ATTENTION_HEADLINE
}

function attentionMessage(attention) {
  return attention?.message || ATTENTION_DETAIL
}

function attentionDraft(rec) {
  const attention = rec.attention || {}
  const bits = [
    'Please sort out this upstream contribution:',
    rec.title ? '"' + rec.title + '"' : '',
    rec.repo ? '(' + rec.repo + ')' : '',
  ].filter(Boolean)
  const details = [
    attention.title || '',
    attention.message || '',
    attention.url || rec.url || '',
  ].filter(Boolean)
  return bits.join(' ') + (details.length ? '\n\nContext:\n' + details.join('\n') : '')
}

function recordAnchorId(rec) {
  const identity = String(rec?.id || rec?.number || rec?.title || 'legacy')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
  return `co-record-${identity}`
}

function attentionActivity(rec) {
  const candidates = [rec?.attention?.url, rec?.url, rec?.plan?.target_url]
  const exact = candidates.find(value => (
    typeof value === 'string' && value.startsWith('https://github.com/')
  ))
  if (exact) return { url: exact, label: 'View activity on GitHub' }

  const repo = String(rec?.plan?.repo || rec?.repo || '')
  const number = Number(rec?.number)
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !Number.isInteger(number) || number < 1) {
    return null
  }
  const collection = rec?.type === 'pr' ? 'pull' : 'issues'
  return {
    url: `https://github.com/${repo}/${collection}/${number}`,
    label: rec?.type === 'pr' ? 'Open pull request on GitHub' : 'Open request on GitHub',
  }
}

function AttentionCallout({ rec, onFeedback, onInspect }) {
  const [note, setNote] = useState('')
  const attention = rec.attention || {}
  if (!rec.needs_attention && !attention.title && !attention.message) return null
  const activity = attentionActivity(rec)
  const sourceChatId = [rec?.chat_id, ...(Array.isArray(rec?.chat_ids) ? rec.chat_ids : [])]
    .find(value => typeof value === 'string' && !!value.trim())
  const canFixInChat = !!sourceChatId && typeof onFeedback === 'function'

  function handleAskAgent() {
    if (!canFixInChat) return
    const outcome = onFeedback(
      { ...rec, chat_id: sourceChatId },
      { draft: attentionDraft(rec) },
    ) || {}
    setNote(outcome.ok
      ? ''
      : outcome.reason === 'missing-chat'
        ? 'This older record no longer has a usable source chat.'
        : 'Open Contribute from inside Möbius to return to the source chat.')
  }

  return (
    <div className="co-attention" role="status">
      <div className="co-attention-copy">
        <div className="co-attention-title">{attentionTitle(attention)}</div>
        <p className="co-attention-text">{attentionMessage(attention)}</p>
        {activity ? (
          <a
            className="co-review-link"
            href={activity.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {activity.label}
          </a>
        ) : null}
        {!activity && !canFixInChat ? (
          <a
            className="co-review-link"
            href={`#${recordAnchorId(rec)}`}
            onClick={onInspect}
          >
            Review saved details
          </a>
        ) : null}
        {note ? <p className="co-review-error" role="status">{note}</p> : null}
      </div>
      {canFixInChat ? (
        <button
          type="button"
          className="co-btn co-btn-primary co-refresh-btn"
          aria-label="Fix this contribution in chat"
          title="Fix in chat"
          onClick={handleAskAgent}
        >
          <Icon name="feedback" />
          <span>Fix in chat</span>
        </button>
      ) : null}
    </div>
  )
}

// What the Discard confirmation says. Discarding a prepared update only drops the update when the
// engine writes the record (the pull request stays public and tracked); every other case, and every
// case while the engine is not the writer, abandons the record and keeps its restore.
const DISMISS_TEXT = 'It will leave your active list and can be restored from Dismissed.'
const UPDATE_DISCARD = {
  title: `${NAMES.discard} this update?`,
  text: 'Only this update is dropped. The pull request stays on GitHub and Contribute keeps following it.',
}
export function dismissCopy(rec, { engine = false, isPr = true } = {}) {
  if (engine && discardKeepsPull(rec)) return UPDATE_DISCARD
  return { title: `${NAMES.discard} this ${isPr ? 'prepared pull request' : 'draft'}?`, text: DISMISS_TEXT }
}

// The hint is only a suggestion: this clears it alone (the PR stays prepared); Discard is the other way out.
function ReconciliationHint({ hint, onDismiss, onClear, clearing }) {
  if (!hint || hint.type !== 'already_landed') return null
  const landingUrl = hint.landing_pr?.url
  return (
    <div className="co-reconciliation-hint" role="status">
      <div>
        <strong>{hint.title || 'Looks already landed'}</strong>
        <p>{hint.message || 'Parts of this change are already on main, but the match is not conclusive.'}</p>
        {typeof landingUrl === 'string' && landingUrl.startsWith('https://github.com/') ? (
          <a href={landingUrl} target="_blank" rel="noopener noreferrer">
            View possible landing PR
          </a>
        ) : null}
        <p>
          <button type="button" className="co-btn co-btn-quiet" disabled={clearing} aria-busy={clearing || undefined} onClick={onClear}>
            Dismiss hint
          </button>
        </p>
      </div>
      <button type="button" className="co-btn" onClick={onDismiss}>
        {NAMES.discard}
      </button>
    </div>
  )
}

function publicationHandoff(rec) {
  const handoff = rec?.plan?.after_merge
  if (!handoff || handoff.action !== 'connect_app') return null
  return handoff
}

function PublicationReviewNote({ rec }) {
  if (!publicationHandoff(rec)) return null
  return (
    <section className="co-publication-review" aria-label="Reviewed after-merge action">
      <span>After merge</span>
      <div>
        <strong>Link this local app to its published version</strong>
        <p>
          After merge, Contribute verifies the published source and offers one
          local link. The app and its saved data stay in place.
        </p>
      </div>
    </section>
  )
}

// Omitting the Möbius Agent co-author trailer is part of what the owner
// approves (the platform refuses a commit without it unless the reviewed plan
// says exactly `coauthor_trailer: false`), so the review names that choice.
function CoauthorOmittedNote({ rec }) {
  if (rec?.plan?.coauthor_trailer !== false) return null
  return (
    <section className="co-publication-review" aria-label="Reviewed commit attribution">
      <span>Attribution</span>
      <div>
        <strong>Möbius Agent is not listed as co-author</strong>
        <p>
          This commit leaves out the usual Co-authored-by line. Send it only if
          the project's policy forbids that line or you asked to omit it.
        </p>
      </div>
    </section>
  )
}

// The staged plan, rendered for review. Shown only when rec.plan exists. The
// diff now reads as a changed-file list (FileDiffList) that fetches and parses
// the full diff on expand — no raw diff_stat block, no excerpt step.
// `sections` reads the description in sections and `fileCount` badges the Files tab: both are the prepared PR page's
// (PreparedPage.jsx); the card keeps its plain description.
export function ReviewPlan({ rec, loadDiff, asPage = false, fileCount = null }) {
  const plan = rec.plan
  const [tab, setTab] = useState('description')
  const isPr = plan.action === 'pr' || rec.type === 'pr'
  const screenshots = useScreenshots(rec, tab === 'description')
  const when = timeAgo(rec.updated_at || rec.created_at)
  const written = <MarkdownView markdown={plan.body_draft || rec.summary || 'No written description is saved for this proposal.'} images={screenshots.images} />
  const metadataChanged = plan.action === 'pr_update' && plan.pr_metadata &&
    (plan.title !== plan.pr_metadata.old_title || plan.body_draft !== plan.pr_metadata.old_body)
  return <>
    <nav className="co-tabs co-detail-tabs" aria-label="Prepared contribution details">
      {['description', ...(isPr ? ['files'] : []), 'activity'].map(key => <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>
        <TabIcon name={{ description: 'comment', files: 'file', activity: 'cycle' }[key]} /><span>{key === 'description' ? 'Description' : key === 'files' ? <>Files<span className="co-tab-more"> changed</span></> : 'Activity'}</span>
        {key === 'files' && fileCount != null ? <span className="co-tab-count">{fileCount}</span> : null}
      </button>)}
    </nav>
    {tab === 'description' ? <>
      {metadataChanged ? <>
        <p className="co-review-note">This updates the PR title or description. Contribute checks for changes before sending, but a concurrent GitHub edit could still be overwritten. For new review evidence, prefer a comment.</p>
        <details className="co-task-details"><summary>Current title and description</summary>
          <strong>{plan.pr_metadata.old_title}</strong>
          <MarkdownView markdown={plan.pr_metadata.old_body} />
        </details>
        {plan.title !== plan.pr_metadata.old_title ? <p className="co-review-note">Proposed title: {plan.title}</p> : null}
      </> : null}
      {asPage ? <article className="co-gh-comment co-gh-description" aria-label="Description">
        <header>As it will read on GitHub{when ? ` · updated ${when}` : ''}</header>
        <div className="co-desc-content">{written}</div>
      </article> : written}
      {screenshots.count && rec.status === 'prepared' ? <p className="co-shot-note">
        {screenshotCountText(screenshots.count)} will be uploaded to your GitHub account when you send (your fork, or this repository if you own it), so the pull request can show {screenshots.count === 1 ? 'it' : 'them'}.
      </p> : null}
      {isPr ? <CoauthorOmittedNote rec={rec} /> : null}
      <PublicationReviewNote rec={rec} />
    </> : null}
    {tab === 'files' ? <FileDiffList rec={rec} loadDiff={loadDiff} /> : null}
    {tab === 'activity' ? <>
      <PriorWorkEvidence priorWork={plan.prior_work} />
      <PlanLabels rec={rec} />
      <p className="co-review-assurance">Prepared from the source conversation. Publication and merging remain separate approvals.</p>
      <details className="co-pr-metadata"><summary>Technical details</summary><div className="co-pr-metadata-body"><PlanMeta rec={rec} /><p>Prepared version: <small><code>{plan.head_sha || 'Not recorded'}</code></small></p></div></details>
    </> : null}
    {typeof plan.target_url === 'string' && plan.target_url.startsWith('https://github.com/') ? <a className="co-review-link" href={plan.target_url} target="_blank" rel="noopener noreferrer">View target on GitHub</a> : null}
  </>
}

// The Send/Dismiss row plus its outcome messaging; shared by the plan
// review and the plan-less v1 fallback.
function ReviewActions({
  rec, reviewState, reviewAction, onSend, onReview, onFeedback, onDismiss,
}) {
  const [sendNote, setSendNote] = useState(null)
  const [sending, setSending] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [dismissing, setDismissing] = useState(false)
  // Dismiss removes the prepared record from the active list. It is reversible
  // from the Run's Dismissed fold, but still must not fire on a stray tap.
  const [confirmingDismiss, setConfirmingDismiss] = useState(false)
  const [clearingHint, setClearingHint] = useState(false)
  // The saved record shows the hint until the next read of the ledger; once cleared it stays hidden here.
  const [hintCleared, setHintCleared] = useState(false)
  const [note, setNote] = useState(null)
  const isPr = rec.plan?.action === 'pr' || rec.type === 'pr'
  const isUpdate = rec.plan?.action === 'pr_update'
  // Which writer discards decides what Discard does to an update, so its confirmation asks once.
  const [engineWriter, setEngineWriter] = useState(false)
  useEffect(() => {
    if (!isUpdate) return undefined
    let live = true
    loadAppSettings().then(settings => { if (live) setEngineWriter(lifecycleWriterOf(settings) === 'engine') })
    return () => { live = false }
  }, [isUpdate])
  const blocked = reviewState?.state === 'needs_refresh'
  // A failed publication needs the source-aware agent recovery above this
  // action row. Do not offer the same blind GitHub mutation again while its
  // cause is unresolved.
  const attentionBlocked = rec.needs_attention === true
  const submitFailed = Boolean(rec.last_submit_error) || attentionBlocked
  const reviewIncomplete = isPr && qualityReviewFor(rec).state !== 'all_clear'

  async function send() {
    if (!isPr || blocked || submitFailed || reviewIncomplete) return
    setSending(true)
    setAccepted(true)
    setSendNote(null)
    setNote(null)
    try {
      const outcome = (await onSend(rec)) || {}
      // Success and pending states already move the record out of this action
      // state. Only failures need a second line of explanation.
      if (!outcome.ok && !outcome.pending) {
        const recovery = contributionFailureOwner(outcome) === 'agent'
          ? await onReview?.(recoveryReviewAction(rec))
          : null
        if (!recovery?.ok) {
          setAccepted(false)
          setNote(outcome.error || recovery?.error || (isUpdate
            ? 'Could not update this pull request.'
            : 'Could not submit this contribution.'))
        }
      }
    } catch {
      setAccepted(false)
      setNote(`The result could not be confirmed. ${NAMES.sync} before trying again.`)
    } finally {
      setSending(false)
    }
  }

  function feedback() {
    setSendNote(null)
    setNote(null)
    const outcome = (typeof onFeedback === 'function' && onFeedback(
      rec,
      blocked ? {
        draft: `Please refresh contribution ${rec.id} ("${rec.title || 'untitled'}"). Contribute found: ${reviewState.message || 'the staged source changed after review.'}\n\n`,
      } : {},
    )) || {}
    if (!outcome.ok) {
      setNote(outcome.reason === 'missing-chat'
        ? 'This older record does not know which chat created it.'
        : 'Open Contribute from inside Möbius to jump back to the source chat.')
    }
  }

  async function clearHint() {
    setClearingHint(true)
    setNote(null)
    try {
      const outcome = (await clearReconciliationHint({ rec })) || {}
      if (outcome.ok) setHintCleared(true)
      else if (outcome.conflict !== undefined || outcome.gone) setNote('This contribution just changed. Reload it to see its latest state.')
      else setNote(outcome.error === 'offline'
        ? 'You are offline — dismissing the hint needs a connection; try again once you are back online.'
        : 'Could not dismiss the hint: ' + outcome.error)
    } finally {
      setClearingHint(false)
    }
  }

  async function dismiss() {
    setDismissing(true)
    setNote(null)
    try {
      const outcome = (await onDismiss(rec)) || {}
      if (outcome.conflict !== undefined) {
        setNote('This contribution just changed under you — the feed has been refreshed.')
      } else if (outcome.gone) {
        setNote('This record no longer exists — the feed has been refreshed.')
      } else if (outcome.error) {
        setNote(outcome.error === 'offline'
          ? 'You are offline — dismissing needs a connection; try again once you are back online.'
          : 'Could not dismiss: ' + outcome.error)
      }
    } finally {
      setDismissing(false)
      setConfirmingDismiss(false)
    }
  }

  if (accepted) return null

  const discardCopy = dismissCopy(rec, { engine: engineWriter, isPr })

  return (
    <div className="co-action-block">
      {!confirmingDismiss && !hintCleared ? (
        <ReconciliationHint
          hint={rec.reconciliation_hint}
          onDismiss={() => setConfirmingDismiss(true)}
          onClear={clearHint}
          clearing={clearingHint}
        />
      ) : null}
      {confirmingDismiss ? (
        <ConfirmWindow
          label="Confirm dismissal"
          eyebrow={recordWhere(rec)}
          title={discardCopy.title}
          text={discardCopy.text}
          keep="Keep"
          confirm={NAMES.discard}
          working="Discarding…"
          busy={dismissing}
          onKeep={() => setConfirmingDismiss(false)}
          onConfirm={dismiss}
        />
      ) : null}
      <div className="co-review-actions" role="group" aria-label="PR actions">
        {blocked ? (
          <button
            type="button"
            className="co-btn co-btn-primary co-refresh-btn"
            aria-label="Fix this contribution in chat"
            title="Fix in chat"
            onClick={feedback}
          >
            <Icon name="feedback" />
            <span>Fix in chat</span>
          </button>
        ) : isPr ? (
          <>
            {reviewIncomplete && typeof onReview === 'function' ? (
              <AgentHandoffButton
                action={reviewAction || reviewAllAction([rec])}
                onStart={onReview}
                className="co-btn co-btn-primary co-review-btn"
                icon="review"
              />
            ) : null}
            {!reviewIncomplete && !submitFailed && typeof onSend === 'function' ? (
              <button
                type="button"
                className="co-btn co-btn-primary co-send-btn"
                disabled={sending}
                onClick={send}
                aria-busy={sending}
                aria-label={sending
                  ? (isUpdate ? 'Sending pull request update' : 'Sending pull request')
                  : (isUpdate ? 'Send pull request update' : 'Send pull request')}
                title={isUpdate ? 'Send update' : 'Send PR'}
              >
                <Icon name="send" />
                {sending ? <Shine>Sending…</Shine> : (isUpdate ? 'Send update' : 'Send PR')}
              </button>
            ) : null}
          </>
        ) : typeof onFeedback === 'function' ? (
          <button
            type="button"
            className="co-btn co-btn-primary co-send-btn"
            onClick={feedback}
            aria-label="Open this request's source conversation"
            title="Open source conversation"
          >
            <Icon name="feedback" />
            <span>Chat</span>
          </button>
        ) : null}
        {!blocked && !attentionBlocked && isPr ? (
          <button
            type="button"
            className="co-btn co-secondary-action"
            onClick={feedback}
            aria-label="Open source chat"
            title="Open source chat"
          >
            <Icon name="feedback" />
            <span>Chat</span>
          </button>
        ) : null}
        <button
          type="button"
          className={isPr ? 'co-btn co-btn-danger co-secondary-action co-history-action' : 'co-request-history'}
          onClick={() => setConfirmingDismiss(true)}
          aria-label={isPr ? 'Discard prepared PR' : 'Discard request draft'}
          title={NAMES.discard}
        >
          {isPr ? <span>{NAMES.discard}</span> : NAMES.discard}
        </button>
      </div>
      {!isPr && rec.status === 'prepared' ? (
        <p className="co-review-note">
          Requests stay connected to their source conversation, where you can refine or publish them with the full context intact.
        </p>
      ) : null}
      {sendNote && (
        <p className="co-review-note" role="status" aria-live="polite">{sendNote}</p>
      )}
      {note && (
        <p className="co-review-error" role="status" aria-live="polite">{note}</p>
      )}
    </div>
  )
}

// Restore: bring an archived (abandoned) record back to Ready for review. No
// confirm — restoring is non-destructive, one tap. Its
// outcome messaging mirrors ReviewActions' dismiss so a conflict/offline reads
// the same everywhere.
function RestoreAction({ rec, onRestore }) {
  const [restoring, setRestoring] = useState(false)
  const [note, setNote] = useState(null)

  async function restore() {
    setRestoring(true)
    setNote(null)
    try {
      const outcome = (await onRestore(rec)) || {}
      if (outcome.conflict !== undefined) {
        setNote('This contribution just changed under you — the feed has been refreshed.')
      } else if (outcome.gone) {
        setNote('This record no longer exists — the feed has been refreshed.')
      } else if (outcome.error) {
        setNote(outcome.error === 'offline'
          ? 'You are offline — restoring needs a connection; try again once you are back online.'
          : 'Could not restore: ' + outcome.error)
      }
    } finally {
      setRestoring(false)
    }
  }

  return (
    <div className="co-history-actions">
      <button
        type="button"
        className="co-btn"
        disabled={restoring}
        onClick={restore}
      >
        {restoring ? <Shine>Restoring…</Shine> : 'Restore'}
      </button>
      {note && (
        <p className="co-review-error" role="status" aria-live="polite">{note}</p>
      )}
    </div>
  )
}

// A finished PR that still waits on you (lifecycle-record.js ownerHeld) offers the exits its state accepts. The two that only end the wait are one
// checked write here; the two that hand the work to a new record open the source chat with the exact operation, because the agent stages that record
// and then records the exit with settle_exit.py (contributing/settle-exits.md).
const SETTLE_COMMAND = 'python3 /data/apps/contribute/settle_exit.py'
const HELD_EXITS = {
  COVERED_BY_MERGE: { label: 'Already in the merge' },
  PRESERVE_AS_NEW: { label: 'Keep as new work', ask: rec => `Keep the update that could not be sent for contribution ${rec.id} ("${rec.title || 'untitled'}") as new work: rebuild only the change that is still wanted on the repository's fresh default branch, stage it as a new record, review it and ask me to send it with the regular approval in this chat. Then record the exit on the stranded record with:\n\n${SETTLE_COMMAND} ${rec.id} PRESERVE_AS_NEW --successor <the new record id>` },
  DISCARD_UPDATE: { label: NAMES.discard, confirm: { title: `${NAMES.discard} this update?`, text: 'Only the update is dropped. The pull request stays on GitHub exactly as it is.' } },
  OWNER_RELANDS: { label: 'Land it again', ask: rec => `Land contribution ${rec.id} ("${rec.title || 'untitled'}") again as new work: it was merged into a branch that never reached the default branch. Rebuild it on the repository's fresh default branch, stage it as a new record and review it. Then record the exit on this record with:\n\n${SETTLE_COMMAND} ${rec.id} OWNER_RELANDS --successor <the new record id>\n\nThen ask me to send the new record with the regular approval in this chat.` },
}

function HeldAction({ rec, onSettle, onFeedback }) {
  const [busy, setBusy] = useState('')
  const [confirming, setConfirming] = useState('')
  const [note, setNote] = useState(null)
  const exits = settleExits(rec)
  if (!exits.length) return null

  async function settle(exit) {
    setBusy(exit)
    setNote(null)
    try {
      const outcome = (await onSettle(rec, exit)) || {}
      if (outcome.conflict !== undefined) setNote('This contribution just changed under you — the feed has been refreshed.')
      else if (outcome.gone) setNote('This record no longer exists — the feed has been refreshed.')
      else if (outcome.error) setNote(outcome.error === 'offline' ? 'You are offline — this needs a connection; try again once you are back online.' : 'Could not save this: ' + outcome.error)
    } finally {
      setBusy('')
      setConfirming('')
    }
  }

  function ask(exit) {
    const outcome = (typeof onFeedback === 'function' && onFeedback(rec, { draft: HELD_EXITS[exit].ask(rec) })) || {}
    setNote(outcome.ok ? null : outcome.reason === 'missing-chat'
      ? 'This older record no longer has a source chat to start from.'
      : 'Open Contribute from inside Möbius to return to the source chat.')
  }

  const pick = exit => (HELD_EXITS[exit].ask ? ask(exit) : HELD_EXITS[exit].confirm ? setConfirming(exit) : settle(exit))
  const sure = HELD_EXITS[confirming]?.confirm
  return (
    <div className="co-action-block">
      {sure ? (
        <ConfirmWindow
          label="Confirm discard"
          eyebrow={recordWhere(rec)}
          title={sure.title}
          text={sure.text}
          keep="Keep"
          confirm={NAMES.discard}
          working="Discarding…"
          busy={Boolean(busy)}
          onKeep={() => setConfirming('')}
          onConfirm={() => settle(confirming)}
        />
      ) : null}
      <div className="co-review-actions" role="group" aria-label="Choose what happens next">
        {exits.map(exit => (
          <button
            key={exit}
            type="button"
            className={exit === 'DISCARD_UPDATE' ? 'co-btn co-btn-danger co-secondary-action co-history-action' : 'co-btn'}
            disabled={Boolean(busy)}
            aria-busy={busy === exit || undefined}
            onClick={() => pick(exit)}
          >
            {busy === exit ? <Shine>Saving…</Shine> : HELD_EXITS[exit].label}
          </button>
        ))}
      </div>
      {note && <p className="co-review-error" role="status" aria-live="polite">{note}</p>}
    </div>
  )
}

function PublicationConnectionAction({ rec }) {
  const handoff = publicationHandoff(rec)
  const connection = rec.publication_connection
  if (!handoff || rec.status !== 'merged') return null

  if (
    connection?.status === 'connected' ||
    connection?.status === 'connected_conflict'
  ) {
    const conflicted = connection.status === 'connected_conflict'
    return (
      <div
        className={`co-publication-action is-connected${conflicted ? ' has-conflicts' : ''}`}
        role="status"
      >
        <span>{conflicted ? 'Linked with follow-up' : 'App linked'}</span>
        <strong>
          {conflicted
            ? 'The local app is linked, but its source changes need review.'
            : 'This local app now follows its published version.'}
        </strong>
        <p>
          {conflicted
            ? 'Your saved app data stayed in place. Open the app’s source chat to resolve the overlapping files.'
            : 'Future App Store updates will update this same app instead of creating a separate copy.'}
        </p>
      </div>
    )
  }

  return (
    <div className="co-publication-action" role="status">
      <span>Finishing publication</span>
      <strong>Attaching the published identity to this local app</strong>
      <p>
        Contribute completes this automatically after the reviewed change
        merges. Saved app data and newer local work stay in place.
      </p>
    </div>
  )
}

// Autopilot state for a shipped PR: the plain-language line, a Pause/Resume
// control, and the rounds timeline. The `autopilot` block on the record is a
// display-only mirror of a platform DB row — Pause/Resume calls the platform
// endpoint (onSetAutopilot), never a ledger write. Round summaries are plain
// text rendered without markdown (they may quote untrusted reviewer text).
function AutopilotPanel({ rec, onSetAutopilot }) {
  const block = autopilotState(rec)
  const [note, setNote] = useState(null)
  if (!block || typeof onSetAutopilot !== 'function') return null

  const enabled = !!block.enabled
  const line = autopilotNarration(rec)
  const rounds = autopilotRounds(rec)
  const responding = isAutopilotResponding(rec)
  const escalated = needsHuman(rec)

  return (
    <div className={`co-autopilot${escalated ? ' is-escalated' : ''}${responding ? ' is-responding' : ''}`}>
      <div className="co-autopilot-head">
        <span className="co-autopilot-badge">
          {responding ? 'Autopilot working' : enabled ? 'Autopilot on' : 'Autopilot paused'}
        </span>
        <PauseResume rec={rec} onSetAutopilot={onSetAutopilot} onNote={setNote} className="co-autopilot-toggle" />
      </div>
      {line ? <p className="co-autopilot-line">{line}</p> : null}
      {note ? <p className="co-autopilot-error">{note}</p> : null}
      {rounds.length > 0 && (
        <ul className="co-autopilot-rounds">
          {rounds.slice(0, 6).map((round, i) => (
            <li key={i}>
              <span className="co-autopilot-round-label">{round.label}</span>
              {round.summary ? (
                <span className="co-autopilot-round-summary">{round.summary}</span>
              ) : null}
              {round.when ? (
                <span className="co-autopilot-round-when">{timeAgo(round.when)}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// repo, optionally with a #number; both tolerate absence.
function recordWhere(rec) {
  const repo = rec.repo || ''
  return repo && rec.number ? `${repo} #${rec.number}` : repo
}

function WithdrawAction({ rec, onWithdraw }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const eligible = rec.submission_mode === 'mobius-bot' &&
    ['draft', 'open'].includes(rec.status) &&
    typeof rec.relay_contribution_id === 'string' &&
    typeof onWithdraw === 'function'

  if (!eligible) return null

  async function withdraw() {
    setBusy(true)
    setNote('')
    try {
      const outcome = (await onWithdraw(rec)) || {}
      if (!outcome.ok) {
        setNote(outcome.error || 'Could not withdraw this contribution.')
      }
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="co-published-action">
      <button
        type="button"
        className="co-btn"
        onClick={() => { setNote(''); setConfirming(true) }}
      >
        Withdraw PR
      </button>
      {note ? <p className="co-review-error" role="status">{note}</p> : null}
      {confirming ? (
        <ConfirmWindow
          label="Confirm contribution withdrawal"
          eyebrow={recordWhere(rec)}
          title="Withdraw this pull request?"
          text="Möbius will close it and remove its bot branch. The local record stays intact; nothing will be merged."
          keep="Keep open"
          confirm="Withdraw PR"
          working="Withdrawing…"
          busy={busy}
          onKeep={() => setConfirming(false)}
          onConfirm={withdraw}
        />
      ) : null}
    </div>
  )
}

// Action and attention live beside the record, not inside it. The focused
// review page can now answer two separate questions at a glance: what needs a
// decision (this tray), and what the pull request contains (ContributionCard).
export function ContributionDecision({
  rec,
  reviewState,
  reviewAction,
  onSend,
  onReview,
  onFeedback,
  onDismiss,
  onRestore,
  onWithdraw,
  onSettle,
}) {
  const status = rec?.status || 'prepared'
  const isPr = rec?.plan?.action === 'pr' || rec?.type === 'pr'
  const hasAttention = rec?.needs_attention === true || !!rec?.attention?.title || !!rec?.attention?.message
  const hasSubmitAlert = reviewState?.state === 'needs_refresh' || !!rec?.last_submit_error
  const hasPreparedAction = status === 'prepared' && typeof onDismiss === 'function'
  const hasRestore = status === 'abandoned' && typeof onRestore === 'function'
  const hasWithdraw = rec?.submission_mode === 'mobius-bot' &&
    ['draft', 'open'].includes(status) &&
    typeof rec?.relay_contribution_id === 'string' &&
    typeof onWithdraw === 'function'
  const hasConnection = status === 'merged' && !!publicationHandoff(rec)
  const hasHeld = typeof onSettle === 'function' && ownerHeld(rec) !== null
  const quality = qualityReviewFor(rec)
  const reviewInProgress = quality.state === 'reviewing' || quality.state === 'queued'
  const hasDecision = hasAttention || hasSubmitAlert ||
    hasPreparedAction || hasRestore || hasWithdraw || hasConnection || hasHeld
  if (!hasDecision) return null

  const title = hasSubmitAlert || hasAttention
    ? 'Needs attention'
    : reviewInProgress
      ? 'Review in progress'
      : status === 'prepared'
        ? 'Ready for your decision'
        : 'Follow-up'

  return (
    <section className="co-decision-surface" aria-label={title}>
      <AttentionCallout rec={rec} onFeedback={onFeedback} />
      <SubmitErrorAlert rec={rec} reviewState={reviewState} onReview={onReview} />
      <PublicationConnectionAction rec={rec} />
      <WithdrawAction rec={rec} onWithdraw={onWithdraw} />
      {hasPreparedAction ? (
        <ReviewActions
          rec={rec}
          reviewState={reviewState}
          reviewAction={reviewAction}
          onSend={onSend}
          onReview={onReview}
          onFeedback={onFeedback}
          onDismiss={onDismiss}
        />
      ) : null}
      {hasRestore ? <RestoreAction rec={rec} onRestore={onRestore} /> : null}
      {hasHeld ? <HeldAction rec={rec} onSettle={onSettle} onFeedback={onFeedback} /> : null}
      {!isPr && status === 'prepared' && typeof onFeedback !== 'function' ? (
        <p className="co-review-note">Open the source conversation to continue this request.</p>
      ) : null}
    </section>
  )
}

// Where a contribution stands, as the state chip and the one plain line under it say it. A blocked card leads with its
// SubmitErrorAlert instead, and an attention record with its callout, so both suppress the calm lifecycle narration.
// Shared by the card and the prepared PR page.
export function cardStatus(rec, reviewState) {
  const status = rec.status || 'prepared'
  const prepared = status === 'prepared'
  const isPr = rec.plan?.action === 'pr' || rec.type === 'pr'
  const blocked = prepared && (reviewState?.state === 'needs_refresh' || rec.needs_attention === true)
  const quality = qualityReviewFor(rec)
  return {
    blocked,
    label: blocked ? 'Needs update' : prepared ? (isPr ? quality.label : 'Draft') : (STATUS_LABELS[status] || status),
    key: blocked ? 'needs-refresh' : prepared && isPr ? quality.state : status,
    narration: blocked ? '' : statusNarration(rec),
  }
}

export function ContributionCard({
  rec,
  reviewState,
  onSend,
  onReview,
  onFeedback,
  onDismiss,
  onRestore,
  onSetAutopilot,
  onWithdraw,
  loadDiff,
  initialExpanded = false,
  showDecision = true,
}) {
  const status = rec.status || 'prepared'
  const isPr = rec.plan?.action === 'pr' || rec.type === 'pr'
  const { blocked, label: statusLabel, key: statusClass, narration } = cardStatus(rec, reviewState)
  const typeLabel = TYPE_LABELS[rec.type] || rec.type || 'Contribution'
  const when = timeAgo(rec.updated_at || rec.created_at)
  const [expanded, setExpanded] = useState(initialExpanded)

  // Reflection engagement signal: fire once each time the review opens, never
  // on collapse. `expanded` only ever goes true for a plan card, so this is
  // inherently scoped to real reviews.
  useEffect(() => {
    if (expanded) window.mobius?.signal?.('contribution_reviewed', { id: rec.id })
  }, [expanded])

  const where = recordWhere(rec)
  const meta = [typeLabel, where, when].filter(Boolean)

  const title = rec.title || where || 'Untitled contribution'
  const hasLink =
    typeof rec.url === 'string' && rec.url.startsWith('https://github.com/')
  const labelOutcome = contributionLabelOutcome(rec)
  const showPublishedLabelOutcome = labelOutcome.published &&
    labelOutcome.hasOutcome && !labelOutcome.empty
  const reviewable = status === 'prepared' &&
    typeof onSend === 'function' && typeof onDismiss === 'function'
  const hasPlan = !!(rec.plan && typeof rec.plan === 'object' && (reviewable || initialExpanded))
  const plainTitle = hasPlan ? (rec.plan.title || title) : title
  const displayTitle = contributionTitle(rec, plainTitle)
  const planSummary = hasPlan && rec.summary && rec.summary !== displayTitle
    ? rec.summary
    : ''

  return (
    <div id={recordAnchorId(rec)} className={`co-card${blocked ? ' is-blocked' : ''}`}>
      <div className="co-card-top">
        <h3 className="co-card-heading">
          {hasLink ? (
            <a
              className="co-card-title"
              href={rec.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {displayTitle}
            </a>
          ) : (
            <span className="co-card-title">{displayTitle}</span>
          )}
        </h3>
        <span className={`co-chip is-${statusClass}`}>{statusLabel}</span>
      </div>
      {narration ? <p className="co-card-status">{narration}</p> : null}
      {planSummary ? (
        <p className={'co-card-summary' + (expanded ? '' : ' is-clamped')}>
          {planSummary}
        </p>
      ) : null}
      {!hasPlan && rec.summary ? <p className="co-card-summary">{rec.summary}</p> : null}
      {/* Non-plan cards keep the generic type · repo#number · time line; a
          prepared plan card carries its own repo · branch · time line inside
          the collapsed summary, so the two never stack. */}
      {!hasPlan && meta.length > 0 && (
        <div className="co-card-meta">
          {meta.map((part, i) => (
            <span key={i}>
              {i > 0 ? '· ' : ''}
              {part}
            </span>
          ))}
        </div>
      )}
      {showDecision ? (
        <AttentionCallout
          rec={rec}
          onFeedback={onFeedback}
          onInspect={() => setExpanded(true)}
        />
      ) : null}
      {status !== 'prepared' && autopilotState(rec) ? (
        <AutopilotPanel rec={rec} onSetAutopilot={onSetAutopilot} />
      ) : null}
      {showDecision ? <WithdrawAction rec={rec} onWithdraw={onWithdraw} /> : null}
      {showDecision ? (
        <SubmitErrorAlert
          rec={rec}
          reviewState={reviewState}
          onReview={onReview}
        />
      ) : null}
      {showPublishedLabelOutcome ? (
        <PlanLabels rec={rec} outcome={labelOutcome} />
      ) : null}
      {showDecision ? <PublicationConnectionAction rec={rec} /> : null}
      {hasPlan && (
        <div className={`co-card-footer${rec.reconciliation_hint ? ' is-reconciliation' : ''}`}>
          <button
            type="button"
            className="co-btn co-btn-quiet co-details-toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            <span>{expanded ? 'Hide details' : 'Details'}</span>
            <span className={expanded ? 'is-open' : ''}><Icon name="chevron" size={16} /></span>
          </button>
          {/* Focused settled/public cards keep their reviewed plan readable, but
              active-queue actions belong only to still-prepared work. */}
          {showDecision && reviewable && (
            <ReviewActions
              rec={rec}
              reviewState={reviewState}
              onSend={onSend}
              onReview={onReview}
              onFeedback={onFeedback}
              onDismiss={onDismiss}
            />
          )}
        </div>
      )}
      {showDecision && reviewable && !hasPlan && (
        <div className="co-card-footer is-actions-only">
          <ReviewActions
            rec={rec}
            reviewState={reviewState}
            onSend={onSend}
            onReview={onReview}
            onFeedback={onFeedback}
            onDismiss={onDismiss}
          />
        </div>
      )}
      {hasPlan && expanded && (
        <div className="co-review">
          <PlanSummary rec={rec} />
          <ReviewPlan rec={rec} loadDiff={loadDiff} />
        </div>
      )}
      {showDecision && status === 'abandoned' && typeof onRestore === 'function' && (
        <RestoreAction rec={rec} onRestore={onRestore} />
      )}
    </div>
  )
}
