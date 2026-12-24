/** GitHub-style pieces shared by the PR list, detail and launch views. */
import { Icon } from './Icons.jsx'
import { checkSummary, isBotAuthor } from '../collaboration.js'
import { compactTimeAgo, onDate, timeAgo } from '../domain.js'

// The header keeps the last successful sync visible, even after a failed retry. It sits inside
// the Sync button, so the button names it with aria-describedby (SYNC_NOTE_ID) instead of a live region.
export const SYNC_NOTE_ID = 'co-sync-note'
export function SyncNote({ note }) {
  if (!note?.at && !note?.failed && !note?.updating) return null
  // The app opened from its last-known copy and is reading what moved: one quiet line, and how old the copy is.
  if (note.updating) return <span id={SYNC_NOTE_ID} className="co-sync-note">Updating…{note.at ? <span className="co-sync-last"><TimeAgo compact prefix=" · last synced " value={note.at} /></span> : null}</span>
  // After a failure the last good time follows on a wide header; a phone keeps only the failure, so the note never grows past the button.
  return <span id={SYNC_NOTE_ID} className={'co-sync-note' + (note.failed ? ' is-failed' : '')}>{note.failed ? 'Couldn’t sync' : null}{note.at ? <span className={note.failed ? 'co-sync-last' : undefined}><TimeAgo compact prefix={note.failed ? ' · last synced ' : 'Last synced '} value={note.at} /></span> : null}</span>
}

// A PR's GitHub labels are plain words, "area: " dropped: a badge is kept for what is wrong. In a list, a bot's PR says "bot"
// instead (its labels say nothing a person would use).
const labelNames = pr => (pr?.labels?.nodes || []).map(label => label.name.replace(/^area:\s*/i, ''))
export function PullLabels({ pr }) {
  const words = (isBotAuthor(pr?.author?.login) ? ['bot'] : labelNames(pr)).join(', ')
  return words ? <span className="co-row-labels" title={words}>{words}</span> : null
}

// GitHub's own review decision, for someone else's PR. On your own PR the machine's words are the verdict: GitHub's raw decision cannot
// know that a reviewer only commented, or that an approval carries over.
const GITHUB_VERDICT = { CHANGES_REQUESTED: { label: 'Changes requested', tone: 'quiet' }, APPROVED: { label: 'Approved', tone: 'good' } }
export const githubVerdict = pr => GITHUB_VERDICT[pr?.reviewDecision] || null

export function pullState(pr) {
  if (pr?.mergedAt || pr?.state === 'MERGED') return 'merged'
  if (pr?.state === 'CLOSED') return 'closed'
  return pr?.isDraft ? 'draft' : 'open'
}
const STATE_TEXT = { open: 'Open', draft: 'Draft', merged: 'Merged', closed: 'Closed' }

// `named` is off where the state's word stands right beside the icon, so it is read once.
export function PullStateIcon({ pr, size = 16, named = true }) {
  const state = pullState(pr)
  return <span className={`co-gh-state is-${state}`} title={named ? STATE_TEXT[state] : undefined}>
    <Icon name={state === 'draft' ? 'draft' : state === 'merged' ? 'merge' : 'pull'} size={size} />
    {named ? <span className="co-visually-hidden">{STATE_TEXT[state]}</span> : null}
  </span>
}

// The PR page's state, as words beside GitHub's icon. `note` is what an open PR adds after the state ("Open · Approved").
export function PullStateLine({ pr, note = '' }) {
  return <span className="co-pr-state"><PullStateIcon pr={pr} named={false} />{STATE_TEXT[pullState(pr)]}{note ? ` · ${note}` : ''}</span>
}

/** "✓ 18/18" as on GitHub's PR list. Counts are GitHub's rollup, not a review. */
export function ChecksBadge({ pr }) {
  const checks = checkSummary(pr)
  if (!checks?.total) return null
  const icon = { success: 'check', failure: 'x', pending: 'dot' }[checks.state]
  const words = { success: 'checks passed', failure: `${checks.failed} failing`, pending: 'checks running' }[checks.state]
  return <span className={`co-gh-checks is-${checks.state}`} title={`${checks.passed} of ${checks.total} checks passed or skipped${checks.failed ? `, ${checks.failed} failing` : ''}`}>
    <Icon name={icon} size={14} />{checks.passed}/{checks.total}<span className="co-visually-hidden"> {words}</span>
  </span>
}

export function ChangeTotal({ pr }) {
  return Number.isInteger(pr.additions) ? <span className="co-change-total"><b>+{pr.additions}</b><em>−{pr.deletions}</em></span> : null
}

export function Avatar({ login, size = 20 }) {
  return <span className="co-gh-avatar" style={{ width: size, height: size }} aria-hidden="true">{(login || '?').charAt(0).toUpperCase()}</span>
}

export const REVIEW_DECISION = { CHANGES_REQUESTED: 'Changes requested', APPROVED: 'Approved', REVIEW_REQUIRED: 'Review required' }

// Building one of these costs far more than using it, and a list writes dozens of moments each time it is drawn: all of them share these.
const FULL_MOMENT = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' })
const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const RELATIVE_SHORT = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' })

// A moment as "9 Nov" or, with `time`, "9 Nov · 12:20": the app's one way to write a date.
export function DateLabel({ value, prefix = '', time = false }) {
  if (!value || !Number.isFinite(Date.parse(value))) return null
  const at = new Date(value)
  const day = at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  const text = time ? `${day} · ${at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}` : day
  return <time dateTime={value} title={FULL_MOMENT.format(at)}>{prefix}{text}</time>
}

// A moment in the room a phone's facts line has: domain.js timeAgo without its "ago" ("4m", "2h", "5d"). Beyond a month there is no short form and the date stands.
function shortAgo(value) {
  const ago = timeAgo(value)
  if (ago === 'just now') return 'now'
  return ago.endsWith(' ago') ? ago.slice(0, -4) : null
}

const UNITS = [[3600, 60, 'minute'], [86400, 3600, 'hour'], [7 * 86400, 86400, 'day'], [30 * 86400, 7 * 86400, 'week']]
function relativeTime(time, seconds, format) {
  if (seconds < 60) return 'just now'
  const unit = UNITS.find(([below]) => seconds < below)
  // The short style writes "19 min. ago" in English: a list needs no full stop in the middle of a line.
  return unit ? format.format(-Math.round(seconds / unit[1]), unit[2]).replace('.', '') : onDate(time, seconds)
}

/** GitHub's relative time: "3 hours ago", "yesterday", "last week", then a date. With `compact`, the sync note's "3m ago" (domain.js compactTimeAgo).
 *  With `short`, a list row's "19 min ago", which a phone reads as "19m": both are in the page and CSS shows one (the longer one stays readable to
 *  a screen reader). */
export function TimeAgo({ value, prefix = '', short = false, compact = false }) {
  const time = Date.parse(value)
  if (!Number.isFinite(time)) return null
  if (compact) return <time dateTime={value} title={FULL_MOMENT.format(time)}>{prefix}{compactTimeAgo(value)}</time>
  const text = relativeTime(time, Math.max(0, (Date.now() - time) / 1000), short ? RELATIVE_SHORT : RELATIVE)
  const brief = short ? shortAgo(value) : null
  return <time dateTime={value} title={FULL_MOMENT.format(time)}>
    {brief ? <><span className="co-time-long">{prefix}{text}</span><span className="co-time-short" aria-hidden="true">{brief}</span></> : <>{prefix}{text}</>}
  </time>
}
