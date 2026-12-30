/** GitHub-style pieces shared by the PR list, detail and launch views. */
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import { Icon } from './Icons.jsx'
import { checkSummary, isBotAuthor } from '../collaboration.js'
import { compactTimeAgo, onDate, sameLogin, timeAgo } from '../domain.js'

// The header keeps the last successful sync visible, even after a failed retry. It sits inside
// the Sync button, so the button names it with aria-describedby (SYNC_NOTE_ID) instead of a live region.
export const SYNC_NOTE_ID = 'co-sync-note'
export function SyncNote({ note }) {
  if (!note?.at && !note?.failed && !note?.updating) return null
  // The app opened from its last-known copy and is reading what moved: one quiet line, and how old the copy is.
  if (note.updating) return <span id={SYNC_NOTE_ID} className="co-sync-note">Updating…{note.at ? <span className="co-visually-hidden"><TimeAgo compact prefix=" · last synced " value={note.at} /></span> : null}</span>
  // One short word is drawn, so the button stays small: how long ago, or that it failed. A screen reader hears the whole sentence.
  return <span id={SYNC_NOTE_ID} className={'co-sync-note' + (note.failed ? ' is-failed' : '')}>{note.failed ? 'Couldn’t sync' : null}{note.at ? note.failed ? <span className="co-visually-hidden"><TimeAgo compact prefix=" · last synced " value={note.at} /></span> : <><span className="co-visually-hidden">Last synced </span><TimeAgo compact value={note.at} /></> : null}</span>
}

// A PR's GitHub labels, each with the colour it has on GitHub as a dot and its words in the text colour, "area: " dropped. In a list, a
// bot's PR says "bot" instead (its labels say nothing a person would use).
const HEX = /^[0-9a-f]{6}$/i
export function Labels({ labels }) {
  if (!labels.length) return null
  return <span className="co-row-labels" role="group" aria-label="Labels">{labels.map(({ name, color }) => <span key={name} className="co-label" title={name}>
    <i aria-hidden="true" style={HEX.test(color || '') ? { background: `#${color}` } : undefined} /><span>{name.replace(/^area:\s*/i, '')}</span></span>)}</span>
}

export const labelsOf = pr => (isBotAuthor(pr?.author?.login) ? [{ name: 'bot' }] : (pr?.labels?.nodes || []).map(({ name, color }) => ({ name, color })))
export const PullLabels = ({ pr }) => <Labels labels={labelsOf(pr)} />

export function pullState(pr) {
  if (pr?.mergedAt || pr?.state === 'MERGED') return 'merged'
  if (pr?.state === 'CLOSED') return 'closed'
  return pr?.isDraft ? 'draft' : 'open'
}
export const STATE_TEXT = { open: 'Open', draft: 'Draft', merged: 'Merged', closed: 'Closed' }

export const STATE_ICON = { open: 'pull', draft: 'draft', merged: 'merge', closed: 'pull' }

export function PullStateIcon({ pr, size = 16 }) {
  const state = pullState(pr)
  return <span className={`co-gh-state is-${state}`} title={STATE_TEXT[state]}>
    <Icon name={STATE_ICON[state]} size={size} />
    <span className="co-visually-hidden">{STATE_TEXT[state]}</span>
  </span>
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

// "+195k" from ten thousand up: a list needs how big, the page has the exact number.
const short = count => (count < 10000 ? String(count) : `${Math.round(count / 1000)}k`)
export function ChangeTotal({ pr, exact = false }) {
  const count = exact ? value => value.toLocaleString('en') : short
  return Number.isInteger(pr.additions) && Number.isInteger(pr.deletions) ? <span className="co-change-total" title={`${pr.additions} lines added, ${pr.deletions} removed`}><b>+{count(pr.additions)}</b><em>−{count(pr.deletions)}</em></span> : null
}

// A person: their GitHub picture (avatars.js, given by index.jsx), and the first letter of their login until it is there or when there is
// none. It decorates the name beside it, so a screen reader hears only the name.
export const AvatarContext = createContext(null)
const NOTHING = { get: () => '', want() {}, subscribe: () => () => {} }
export function Avatar({ login, size = 20 }) {
  const photos = useContext(AvatarContext) || NOTHING
  const url = useSyncExternalStore(photos.subscribe, () => photos.get(login), () => '')
  useEffect(() => { photos.want(login) }, [photos, login])
  return <span className={'co-gh-avatar' + (url ? ' is-photo' : '')} style={{ width: size, height: size }} aria-hidden="true">{url ? <img src={url} alt="" /> : (login || '?').charAt(0).toUpperCase()}</span>
}

// Whose something is, in a line of facts: the picture and the name, "you" for the owner.
export function Who({ login, own = '' }) {
  return login ? <span className="co-who"><Avatar login={login} size={16} />{sameLogin(login, own) ? 'you' : login}</span> : 'Contributor'
}

// Who reviewed a PR and who is still asked, one picture each with a mark for what they said (reviewers.js reviewFaces).
const FACE_ICON = { approved: 'check', changes: 'x', waiting: 'dot', commented: 'comment' }
export function ReviewFaces({ faces, size = 22 }) {
  if (!faces.length) return null
  const shown = faces.slice(0, 4)
  return <span className="co-faces">{shown.map(face => <span key={face.login} className={`co-face is-${face.said}`} title={`${face.login}: ${face.words}`}>
    <Avatar login={face.login} size={size} /><Icon name={FACE_ICON[face.said]} size={10} /><span className="co-visually-hidden">{face.login}: {face.words}. </span></span>)}
    {faces.length > shown.length ? <span>+{faces.length - shown.length}</span> : null}</span>
}

// Building one of these costs far more than using it, and a list writes dozens of moments each time it is drawn: all of them share these.
const FULL_MOMENT = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' })
const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const RELATIVE_SHORT = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' })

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
