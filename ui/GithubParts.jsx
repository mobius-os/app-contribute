/** GitHub-style pieces shared by the PR list, detail and launch views.
 *  Labels and state pills use GitHub's own colours, softened (see labelColors),
 *  so a PR is recognisable here and on github.com in both shell themes. */
import { Icon } from './Icons.jsx'
import { checkSummary, isBotAuthor } from '../collaboration.js'
import { compactTimeAgo, onDate, timeAgo } from '../domain.js'

// Labels and state pills are filled with their GitHub colour, 30% less intense:
// 70% of the colour mixed into the page surface, then black or white text,
// whichever reads better. Dark and light get their own mix because the surface
// differs; the shell's default surfaces are the two constants below.
const COLOR_SHARE = 0.7
const SURFACE = { dark: [23, 23, 23], light: [255, 255, 255] }
// White first, then GitHub's dark ink, then pure black: for the middle shades neither of the first two reaches 4.5:1.
const TEXT_CHOICES = [[255, 255, 255], [31, 35, 40], [0, 0, 0]]

function relativeLuminance([r, g, b]) {
  const [lr, lg, lb] = [r, g, b].map(channel => {
    const value = channel / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

export function contrastRatio(a, b) {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

function softFill(color, theme) {
  const fill = color.map((channel, at) => Math.round(channel * COLOR_SHARE + SURFACE[theme][at] * (1 - COLOR_SHARE)))
  const text = TEXT_CHOICES.find(choice => contrastRatio(choice, fill) >= 4.5)
  // A fill close to the page itself (a near-black label on dark, a near-white one on light) keeps a hairline.
  const luminance = relativeLuminance(fill)
  const edge = luminance < 0.02 ? 'rgba(255,255,255,0.28)' : luminance > 0.85 ? 'rgba(0,0,0,0.28)' : 'transparent'
  return { fill, text, edge }
}

/** The CSS variables for one GitHub colour ("d73a4a"), for both shell themes. */
export function labelColors(hex) {
  if (!/^[0-9a-f]{6}$/i.test(hex || '')) return null
  const color = [0, 2, 4].map(at => parseInt(hex.slice(at, at + 2), 16))
  const vars = {}
  for (const theme of ['dark', 'light']) {
    const { fill, text, edge } = softFill(color, theme)
    vars[`--co-label-${theme}-bg`] = `rgb(${fill.join(',')})`
    vars[`--co-label-${theme}-fg`] = `rgb(${text.join(',')})`
    vars[`--co-label-${theme}-edge`] = edge
  }
  return vars
}

// The header keeps the last successful sync visible, even after a failed retry. It sits inside
// the Sync button, so the button names it with aria-describedby (SYNC_NOTE_ID) instead of a live region.
export const SYNC_NOTE_ID = 'co-sync-note'
// A repository's list says the same under its filters, with no id of its own (`id={null}`): the header names the one in the button.
export function SyncNote({ note, id = SYNC_NOTE_ID }) {
  if (!note?.at && !note?.failed && !note?.updating) return null
  // The app opened from its last-known copy and is reading what moved: one quiet line, and how old the copy is.
  if (note.updating) return <span id={id} className="co-sync-note">Updating…{note.at ? <span className="co-sync-last"><TimeAgo compact prefix=" · last synced " value={note.at} /></span> : null}</span>
  // After a failure the last good time follows on a wide header; a phone keeps only the failure, so the note never grows past the button.
  return <span id={id} className={'co-sync-note' + (note.failed ? ' is-failed' : '')}>{note.failed ? 'Couldn’t sync' : null}{note.at ? <span className={note.failed ? 'co-sync-last' : undefined}><TimeAgo compact prefix={note.failed ? ' · last synced ' : 'Last synced '} value={note.at} /></span> : null}</span>
}

// Labels in a list are the same filled pills as on the PR page, "area: " dropped,
// two at most. A bot's PR says "bot" instead (its labels say nothing a person
// would use). Every PR has them, so they always get their own line.
export function PullLabels({ pr }) {
  if (isBotAuthor(pr?.author?.login)) return <span className="co-gh-label is-plain">bot</span>
  const labels = pr?.labels?.nodes || []
  const shown = labels.slice(0, 2)
  const more = labels.length - shown.length
  return <>
    {shown.map(label => <GithubLabel key={label.name} name={label.name.replace(/^area:\s*/i, '')} color={label.color} />)}
    {more > 0 ? <span className="co-label-more" title={labels.slice(2).map(label => label.name).join(', ')}>+{more}</span> : null}
  </>
}

// Where the PR stands, at the right of its row: GitHub's review decision (a draft is told by its icon alone). On your own PR a row says one
// thing about where it stands: when the PR machine has a chip for it (pr-standing.js chipOf), that chip is the verdict
// and GitHub's raw decision (which cannot know a reviewer only commented, or that an approval carries over) stays out.
// The caller passes the chip only for your own PRs: on someone else's, GitHub's decision is information the machine's
// "Reviewed" does not replace.
export function PullStateChips({ pr, machineChip = null }) {
  const decision = machineChip ? null : { CHANGES_REQUESTED: ['is-blocker', 'Changes requested'], APPROVED: ['is-ready', 'Approved'] }[pr?.reviewDecision]
  return <>
    {decision ? <span className={'co-desk-chip ' + decision[0]}>{decision[1]}</span> : null}
  </>
}

export function GithubLabel({ name, color }) {
  const style = labelColors(color)
  return <span className={'co-gh-label' + (style ? '' : ' is-plain')} style={style || undefined}>{name}</span>
}

export function pullState(pr) {
  if (pr?.mergedAt || pr?.state === 'MERGED') return 'merged'
  if (pr?.state === 'CLOSED') return 'closed'
  return pr?.isDraft ? 'draft' : 'open'
}
const STATE_TEXT = { open: 'Open', draft: 'Draft', merged: 'Merged', closed: 'Closed' }

export function PullStateIcon({ pr, size = 16 }) {
  const state = pullState(pr)
  return <span className={`co-gh-state is-${state}`} title={STATE_TEXT[state]}>
    <Icon name={state === 'draft' ? 'draft' : state === 'merged' ? 'merge' : 'pull'} size={size} />
    <span className="co-visually-hidden">{STATE_TEXT[state]}</span>
  </span>
}

// GitHub's own state colours: open green, draft grey, merged purple, closed red.
const STATE_COLOR = { open: '238636', draft: '6e7781', merged: '8957e5', closed: 'da3633' }

// `note` is what an open PR's badge adds after the state ("Open · In review").
export function PullStateBadge({ pr, note = '' }) {
  const state = pullState(pr)
  return <span className={`co-gh-badge is-${state}`} style={labelColors(STATE_COLOR[state])}><Icon name={state === 'draft' ? 'draft' : state === 'merged' ? 'merge' : 'pull'} size={14} />{STATE_TEXT[state]}{note ? ` · ${note}` : ''}</span>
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

export function Avatar({ login, size = 20 }) {
  return <span className="co-gh-avatar" style={{ width: size, height: size }} aria-hidden="true">{(login || '?').charAt(0).toUpperCase()}</span>
}

export const REVIEW_DECISION = { CHANGES_REQUESTED: 'Changes requested', APPROVED: 'Approved', REVIEW_REQUIRED: 'Review required' }

// Building one of these costs far more than using it, and a list writes dozens of moments each time it is drawn: all of them share these.
const FULL_MOMENT = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' })
const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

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

/** GitHub's relative time: "3 hours ago", "yesterday", "last week", then a date. With `compact`, the sync note's "3m ago" (domain.js compactTimeAgo). With `short`, a phone reads "3h" in its place:
 *  both are in the page and CSS shows one (the long one stays readable to a screen reader, as single-line-overflow's own markup does). */
export function TimeAgo({ value, prefix = '', short = false, compact = false }) {
  const time = Date.parse(value)
  if (!Number.isFinite(time)) return null
  if (compact) return <time dateTime={value} title={FULL_MOMENT.format(time)}>{prefix}{compactTimeAgo(value)}</time>
  const seconds = Math.max(0, (Date.now() - time) / 1000)
  const text = seconds < 60 ? 'just now'
    : seconds < 3600 ? RELATIVE.format(-Math.round(seconds / 60), 'minute')
      : seconds < 86400 ? RELATIVE.format(-Math.round(seconds / 3600), 'hour')
        : seconds < 7 * 86400 ? RELATIVE.format(-Math.round(seconds / 86400), 'day')
          : seconds < 30 * 86400 ? RELATIVE.format(-Math.round(seconds / (7 * 86400)), 'week')
            : onDate(time, seconds)
  const brief = short ? shortAgo(value) : null
  return <time dateTime={value} title={FULL_MOMENT.format(time)}>
    {brief ? <><span className="co-time-long">{prefix}{text}</span><span className="co-time-short" aria-hidden="true">{brief}</span></> : <>{prefix}{text}</>}
  </time>
}
