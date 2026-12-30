import { useState } from 'react'
import { handedBack, runUnitRecords } from '../run.js'
import { Icon } from './Icons.jsx'
import { NAMES } from '../names.js'
import { TimeAgo } from './GithubParts.jsx'

// Why a contribution is in To look at. A blocker stops the PR from merging;
// news is feedback to read. `key` names the colour (see .is-<key> in the
// stylesheet): one general icon, a different colour per reason. Every button
// only opens the saved detail, so its label says what it opens, never that it
// fixes anything.
const ATTENTION_REASONS = {
  merge_conflict: { key: 'conflict', label: 'Conflict', tone: 'blocker', action: 'Review conflict' },
  checks_failed: { key: 'checks', label: 'Checks failing', tone: 'blocker', action: 'Review checks' },
  changes_requested: { key: 'changes', label: 'Changes requested', tone: 'blocker', action: 'View PR' },
  github_activity: { key: 'feedback', label: 'New feedback', tone: 'news', action: 'View PR' },
  outside_activity: { key: 'feedback', label: 'New feedback', tone: 'news', action: 'View PR' },
}
const HANDED_BACK = { key: 'held', label: 'Agent needs you', tone: 'blocker', action: 'View PR' }
// Decisions about publishing itself, whatever the record's GitHub attention.
const KIND_REASONS = {
  ready_attention: { key: 'ready', label: 'Not marked ready', tone: 'blocker', action: 'Review' },
  route_attention: { key: 'route', label: 'Choose where to send', tone: 'blocker', action: 'Choose' },
  // A finished PR whose lifecycle still waits on you (lifecycle-record.js ownerHeld): the row opens the record, where you settle it.
  stranded_update: { key: 'held', label: 'Update not sent', tone: 'blocker', action: 'Choose' },
  orphaned: { key: 'held', label: 'Merged elsewhere', tone: 'blocker', action: 'Choose' },
  // A prepared record of a chain of pull requests, which Contribute no longer sends (run.js PREPARE_AGAIN, DROP_UPDATE).
  prepare_again: { key: 'held', label: 'Prepare again', tone: 'blocker', action: 'Open' },
  drop_update: { key: 'held', label: 'Update not sent', tone: 'blocker', action: 'Open' },
  // A prepared PR waiting for you to send it, and a draft on GitHub waiting for you to open it for review.
  publish: { key: 'decision', label: NAMES.readyToSend, tone: 'blocker', action: 'Open' },
  mark_ready: { key: 'decision', label: NAMES.readyToOpen, tone: 'blocker', action: 'Open' },
  // Reviewed and yours to send, once its source check answers (review.js awaitingSourceCheck).
  checking_source: { key: 'decision', label: NAMES.waitingToSend, tone: 'blocker', action: 'Open' },
  check_attention: { key: 'decision', label: NAMES.waitingToSend, tone: 'blocker', action: 'Open' },
}
// Work an agent prepared that cannot be sent yet, by what it needs (run.js `needs`), where GitHub reported nothing about it.
const PRIVATE_REASONS = {
  review: { key: 'decision', label: NAMES.needsPrivateReview, tone: 'blocker', action: 'Open' },
  fixes: { key: 'decision', label: NAMES.needsFixes, tone: 'blocker', action: 'Open' },
  send: { key: 'held', label: NAMES.notSent, tone: 'blocker', action: 'Open' },
}
const FEEDBACK = ATTENTION_REASONS.github_activity
const DECISION = { key: 'decision', label: 'Needs your decision', tone: 'blocker', action: 'Open' }

export function lookAtReason(item) {
  if (item?.kind === 'request') return { ...DECISION, label: item.record?.type === 'issue' ? 'Draft issue' : 'Draft reply' }
  return KIND_REASONS[item?.kind]
    || (handedBack(item) ? HANDED_BACK : null)
    || ATTENTION_REASONS[item?.record?.attention?.type]
    || PRIVATE_REASONS[item?.needs]
    || (item?.kind === 'private_review' ? FEEDBACK : DECISION)
}

// The same reason as a row's chip (review-list.js rowChips): something broken or stuck is the row's badge, feedback is plain words, and a
// decision that only waits for the owner says no more than the PR's own words do.
const BROKEN = new Set(['conflict', 'checks', 'ready', 'held'])
export function attentionChip(item) {
  const reason = lookAtReason(item)
  const isNews = reason.key === 'feedback' || reason.key === 'changes'
  return { label: reason.label, tone: BROKEN.has(reason.key) ? 'problem' : isNews ? 'you' : 'owner' }
}

// Blockers before news, so newer comments never push an older conflict out
// of view. Within each tone the run's own (newest first) order is kept.
export function byUrgency(items) {
  const rank = item => lookAtReason(item).tone === 'blocker' ? 0 : 1
  return [...items].sort((a, b) => rank(a) - rank(b))
}

// A related group is one row; name its PRs. The row's facts line leads with the PR the reason is about.
export function groupNote(item) {
  const records = runUnitRecords(item)
  if (records.length < 2) return ''
  const numbers = records.map(record => record?.number).filter(Boolean).map(number => `#${number}`)
  return `${records.length} related PRs${numbers.length ? `: ${numbers.join(', ')}` : ''}`
}

// One thing that needs the owner: a colour-coded icon, the PR on one line, why
// on the second. The whole row opens it.
export function AttentionRow({ item, heading, onSelect }) {
  const reason = lookAtReason(item)
  const detectedAt = item.record?.attention?.detected_at
  const group = groupNote(item)
  const why = [group, item.detail].filter(Boolean).join(' · ')
  return (
    <button type="button" className={'co-attention-row is-' + reason.tone + ' is-' + reason.key} onClick={() => onSelect?.(item)}>
      <Icon name="info" size={18} />
      <span className="co-attention-main">
        <strong>{heading(item)}</strong>
        <small><span className="co-attention-reason">{reason.label}</span>{why ? <>{why}</> : null}{detectedAt ? <>{why ? ' · ' : ''}<TimeAgo value={detectedAt} /></> : null}</small>
      </span>
      <Icon name="right" size={16} className="co-attention-go" />
      <span className="co-visually-hidden">{reason.action}</span>
    </button>
  )
}

const VISIBLE_ROWS = 3

// What on the owner's tracked contributions needs them, blockers first. Review
// requests and agent questions keep their own places below.
// What is waiting, counted by reason and ordered by urgency, so the folded bar
// can say "1 changes requested, 4 new feedback" without picking a PR.
function reasonCounts(items) {
  const counts = new Map()
  for (const item of byUrgency(items)) {
    const reason = lookAtReason(item)
    counts.set(reason.key, { reason, count: (counts.get(reason.key)?.count || 0) + 1 })
  }
  return [...counts.values()]
}

// Nothing to look at renders nothing: an empty bar would read as an all-clear
// the app cannot prove (GitHub may be unreachable or partly loaded).
export function AttentionList({ items = [], heading, onSelect }) {
  const [showAll, setShowAll] = useState(false)
  if (!items.length) return null
  const ordered = byUrgency(items)
  const shown = showAll ? ordered : ordered.slice(0, VISIBLE_ROWS)
  const rest = items.length - VISIBLE_ROWS
  return (
    <details className="co-attn co-look-at" aria-label="To look at">
      <summary>
        <b className="co-attn-count">{items.length}</b>
        <span className="co-attn-text">
          <strong>{items.length === 1 ? '1 thing needs you' : `${items.length} things need you`}</strong>
          <span className="co-attn-sum">{reasonCounts(items).map(({ reason, count }) => <span key={reason.key} className={'co-attn-rs is-' + reason.key}><i aria-hidden="true" /><b>{count}</b> {reason.label.toLowerCase()}</span>)}</span>
        </span>
        <span className="co-attn-toggle"><span className="co-attn-show">{items.length === 1 ? 'Show' : `Show ${items.length}`}</span><span className="co-attn-hide">Hide</span><Icon name="chevron" size={14} /></span>
      </summary>
      <div className="co-run-list">{shown.map(item => <AttentionRow key={item.id} item={item} heading={heading} onSelect={onSelect} />)}</div>
      {rest > 0 ? <button type="button" className="co-btn co-btn-quiet co-attn-more" onClick={() => setShowAll(!showAll)}><Icon name="chevron" size={14} />{showAll ? 'Show fewer' : rest === 1 ? 'Show the other one' : `Show the other ${rest}`}</button> : null}
    </details>
  )
}
