import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { authorLine, authorNames, checkWords, commitGroups, commitStats, commitWords, copyText, madeWithAgent, reviewMarker } from '../pull-commits.js'
import { NAMES } from '../names.js'
import { safeDetailLink } from '../pull-details.js'
import { DateLabel } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'

// The short hash is the Copy control: pressing it copies the full hash. The icon swaps to a check only after the
// write succeeded; otherwise it says so, and the short hash is on screen to copy by hand. The tooltip and the
// accessible name say what it does, as for every icon-led button.
function CommitHash({ oid, short }) {
  const [result, setResult] = useState('')
  const said = result === 'copied' ? 'Copied' : result === 'failed' ? 'Couldn\u2019t copy' : ''
  return <button type="button" className="co-btn co-btn-quiet co-commit-hash co-tip" data-tip={said || NAMES.copyHash} aria-label={`${NAMES.copyHash} ${short}`}
    onClick={async () => {
      setResult((await copyText(oid)) ? 'copied' : 'failed')
      window.setTimeout(() => setResult(''), 1500)
    }}><code>{short}</code><Icon name={result === 'copied' ? 'check' : 'copy'} size={14} /><span className="co-visually-hidden" role="status">{said}</span></button>
}

function CommitTime({ value }) {
  if (!Number.isFinite(Date.parse(value))) return null
  const at = new Date(value)
  return <time dateTime={value} title={at.toLocaleString(undefined, { hourCycle: 'h23' })}>{at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</time>
}

function CommitStats({ commit }) {
  const stats = commitStats(commit)
  if (!stats) return null
  return <span className="co-commit-stats">{stats.files} {stats.files === 1 ? 'file' : 'files'} <b className="co-file-add">+{stats.additions}</b> <b className="co-file-del">−{stats.deletions}</b></span>
}

const shortHash = commit => commit.abbreviatedOid || commit.oid.slice(0, 7)

// Who, when, how much and whether the checks pass: the facts line under a commit in the list, and under the title of an opened one (there
// with the day, which the list's groups say, and without the size, which the files below say).
function CommitFacts({ commit, opened = false }) {
  const names = authorNames(commit)
  const checks = checkWords(commit)
  return <p className="co-commit-meta">
    {names.length ? <span>{authorLine(names)}</span> : null}
    {madeWithAgent(commit) ? <span className="co-commit-agent" title="Written with the Möbius agent"><Icon name="prepare" size={14} />Agent</span> : null}
    {opened ? <DateLabel value={commit.committedDate} time /> : <CommitTime value={commit.committedDate} />}
    {opened ? null : <CommitStats commit={commit} />}
    {checks ? <span className={'co-commit-checks is-' + checks.tone}>{checks.text}</span> : null}
  </p>
}

// The commit's own controls, at the end of the title's line: the hash that copies itself, GitHub, and what the caller adds.
function CommitSide({ commit, children = null }) {
  const link = safeDetailLink(commit.url)
  const short = shortHash(commit)
  return <div className="co-commit-side">
    <CommitHash oid={commit.oid} short={short} />
    {link ? <a className="co-btn co-btn-quiet co-btn-icon co-tip" href={link} target="_blank" rel="noopener noreferrer" aria-label={`${NAMES.viewOnGitHub}: commit ${short}`} data-tip={NAMES.viewOnGitHub}><Icon name="github" size={16} /></a> : null}
    {children}
  </div>
}

// The whole row opens the commit's changes: the title's button covers it (workspace-theme.js) and the row's controls stand above that. The
// message opens under the title's line, at the row's full width, so the controls stay under the pointer that opened it.
function CommitRow({ commit, onOpen }) {
  const { title, message } = commitWords(commit)
  const [more, setMore] = useState(false)
  const messageId = useId()
  return <li className="co-commit">
    <div className="co-commit-main">
      <button type="button" className="co-commit-title" data-commit={commit.oid} onClick={() => onOpen(commit)}>{title}<span className="co-visually-hidden"> — {NAMES.seeChanges}: commit {shortHash(commit)}</span></button>
      <CommitFacts commit={commit} />
    </div>
    <CommitSide commit={commit}>
      {message ? <button type="button" className="co-btn co-btn-quiet co-btn-icon co-commit-toggle" aria-expanded={more} aria-controls={messageId} aria-label={NAMES.showFullMessage} onClick={() => setMore(value => !value)}><Icon name="chevron" size={16} /></button> : null}
    </CommitSide>
    {message && more ? <div id={messageId} className="co-commit-body">{message}</div> : null}
  </li>
}

// The head of one commit's own diff: the way back to the list, then the commit as the list words it, with its message in full. The diff
// itself is PullFiles, the same viewer as Files changed.
export function CommitChangesHead({ commit, onBack }) {
  const { title, message } = commitWords(commit)
  return <header className="co-commit-open">
    <button type="button" className="co-btn co-btn-quiet co-commit-back" autoFocus onClick={onBack}><Icon name="left" size={16} />Back to commits</button>
    <div className="co-commit-open-line">
      <h4>{title}</h4>
      <CommitSide commit={commit} />
    </div>
    <CommitFacts commit={commit} opened />
    {message ? <div className="co-commit-body">{message}</div> : null}
  </header>
}

// The PR's commits, grouped by day like GitHub, plus two things only Contribute knows: where the
// last review stopped, and a Review again banner when the PR has commits it has not seen.
// `again` is the machine's own review action for this PR (null when it is not yours to run). `pinned` is true
// when the page's one filled button already offers the same step; on a phone the banner then leaves it to the foot bar.
// `waiting`: the page is reading another version, so the review waits like the page's other actions.
export function PullCommits({ data, reviewedHead = '', again = null, pinned = false, waiting = false, onAgain, onOpen, returnFocus = null }) {
  const commits = data?.commits || []
  const list = useRef(null)
  // `returnFocus.current` names the commit whose diff was just closed: its row takes keyboard focus back, once.
  useEffect(() => {
    if (returnFocus?.current) list.current?.querySelector(`[data-commit="${returnFocus.current}"]`)?.focus()
    if (returnFocus) returnFocus.current = ''
  }, [])
  if (!commits.length) return <p className="co-pr-note">No commits yet.</p>
  const marker = reviewMarker(commits, reviewedHead)
  const fresh = marker.newCount > 0
  return <section className="co-commits" aria-label="Commits" ref={list}>
    {fresh ? <div className="co-commits-banner" role="status">
      <span>{marker.newCount}{data.hasMore ? '+' : ''} new {marker.newCount === 1 && !data.hasMore ? 'commit' : 'commits'} since your last review</span>
      {again ? <button type="button" className={'co-btn co-commits-again' + (pinned ? ' is-pinned' : '')} disabled={waiting} onClick={() => onAgain?.(again.id)}>{NAMES.reviewAgain}</button> : null}
    </div> : null}
    {commitGroups(commits).map(group => <div key={group.day} className="co-commit-day">
      <h4>Commits on {group.day}</h4>
      <ul>{group.commits.map(commit => <Fragment key={commit.oid}>
        <CommitRow commit={commit} onOpen={onOpen} />
        {marker.at >= 0 && commit.oid === commits[marker.at].oid ? <li className="co-commit-seen" role="separator"><span>Last review covered up to here</span></li> : null}
      </Fragment>)}</ul>
    </div>)}
  </section>
}
