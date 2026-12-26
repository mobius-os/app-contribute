import { useEffect, useRef, useState } from 'react'
import { Envelope, EmptyView } from './Envelope.jsx'
import { FilterLine } from './FilterLine.jsx'
import { DeskRow, DotLine, whoOf } from './DeskRow.jsx'
import { PullStateIcon, TimeAgo } from './GithubParts.jsx'
import { NAMES } from '../names.js'
import { isUnreadRun, runNeedsYou } from '../desk.js'
import { Skeleton } from './Skeleton.jsx'

const SHOWN_AT_FIRST = 8
// The tabs, in the order the page opens on the first that has rows. What waits on you is Needs you's to list, never repeated here. Only
// Needs you leaves out private work an agent prepared (a PR to send, a private review), so that has a tab of its own while there is any.
const TABS = [['prepared', NAMES.preparedWork], ['running', 'Running'], ['finished', 'Finished']]
const EMPTY = {
  running: { title: 'No agent is running', hint: 'Start one from a PR’s Actions menu. It shows here while it works.' },
  finished: { title: 'No finished agent runs yet', hint: 'Runs that are over, with their result, collect here.' },
}

const lowerRepo = value => String(value || '').toLowerCase()
const matches = (query, ...parts) => !query.trim() || parts.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())

// One review of a PR as a desk row: the same layout as every other row, its status the shared decision's words.
export function ReviewRow({ entry, project, login = '', onOpenPull }) {
  const { item, run, chips, pull } = entry
  const open = () => onOpenPull(project, { number: item.number, repository: { nameWithOwner: item.repo } }, 'review')
  const facts = [`#${item.number}`, whoOf(pull?.author?.login, login), run ? <>you reviewed <TimeAgo value={run.created_at} short /></> : 'responding to feedback']
  return <DeskRow icon={<PullStateIcon pr={pull} />} title={item.title || `Pull request #${item.number}`} facts={<span><DotLine parts={facts} /></span>}
    chips={chips} onOpen={open} />
}

// One project's rows; a long history folds behind "Show earlier".
function ProjectRows({ rows, project, login, onOpenPull }) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, SHOWN_AT_FIRST)
  return <>
    {shown.map(entry => <ReviewRow key={entry.id} entry={entry} project={project} login={login} onOpenPull={onOpenPull} />)}
    {rows.length > shown.length ? <button type="button" className="co-btn co-comments-toggle" onClick={() => setAll(true)}>{`Show ${rows.length - shown.length} earlier`}</button> : null}
  </>
}

// Projects in the desk's order first; a repository the desk does not know gets
// a card of its own so no review is ever left out.
function groupByProject(entries, projects) {
  const known = new Set(projects.map(project => lowerRepo(project.canonical_repo)))
  const groups = projects.map(project => ({ project, rows: entries.filter(entry => lowerRepo(entry.item.repo) === lowerRepo(project.canonical_repo)) }))
  const strays = [...new Set(entries.map(entry => lowerRepo(entry.item.repo)).filter(repo => !known.has(repo)))]
  return [...groups, ...strays.map(repo => ({ project: { key: `external:${repo}`, name: repo, kind: 'external' }, rows: entries.filter(entry => lowerRepo(entry.item.repo) === repo) }))]
    .filter(group => group.rows.length)
}

// The runs whose PR GitHub did not answer for: which tab they belong to is not known, so they stand above whichever is open.
function UnreadRuns({ entries, retry, ...rowProps }) {
  const count = entries.length
  if (!count) return null
  return <>
    <p className="co-pr-note" role="status">{count === 1 ? 'One pull request' : `${count} pull requests`} could not be read from GitHub, so where {count === 1 ? 'it stands' : 'they stand'} is unknown. {retry ? <button type="button" className="co-btn co-btn-quiet" onClick={retry}>Try again</button> : null}</p>
    <RunGroups entries={entries} {...rowProps} />
  </>
}

function RunGroups({ entries, projects, login, onOpenProject, onOpenPull }) {
  return groupByProject(entries, projects).map(({ project, rows }) => (
    <Envelope key={project.key} project={project} count={rows.length} foldable={rows.length > 1} onOpenProject={onOpenProject}>
      <ProjectRows rows={rows} project={project} login={login} onOpenPull={onOpenPull} />
    </Envelope>))
}

// The runs under each tab, newest first. One whose PR is still being read ('checking') is in none until GitHub answers.
function byTab(entries) {
  const newest = keep => entries.filter(entry => !isUnreadRun(entry) && keep(entry)).sort((a, b) => b.at - a.at)
  return {
    prepared: [],
    running: newest(entry => entry.bucket === 'running'),
    finished: newest(entry => ['waiting', 'stalled', 'done'].includes(entry.bucket) && !runNeedsYou(entry)),
  }
}

// Agent runs: the reviews the owner started and the work an agent prepared, by project, in tabs named for what they hold
// (finding 5): Prepared work, Running (an agent at work now) and Finished (the runs that are over, unless Needs you lists them).
// A run keeps its own status ("Ready to merge", "Agent did not finish"). The page opens on the first tab that has rows, or on the one `openTab` names.
export function AgentRunsView({ openTab = null, reviews, projects, query, login = '', renderTop = filter => filter, renderWork, onOpenProject, onOpenPull }) {
  const entries = reviews?.entries || []
  const inTab = byTab(entries)
  const searched = list => list.filter(entry => matches(query, entry.item.title, String(entry.item.number), entry.item.repo))
  const savedWork = projects.map(project => ({ project, rows: renderWork(project) })).filter(group => group.rows.length)
  // Each tab's number is the rows it opens, searched or not.
  const counts = { prepared: savedWork.reduce((total, group) => total + group.rows.length, 0), running: searched(inTab.running).length, finished: searched(inTab.finished).length }
  const [picked, setPicked] = useState(openTab?.tab || null)
  useEffect(() => { if (openTab?.tab) setPicked(openTab.tab) }, [openTab])
  // Once the list is read, the tab it opened on stays while it has rows: work that arrives in another tab (a PR an agent prepares) moves that tab's number, never the view.
  const opened = useRef(null)
  const stays = !reviews?.checking && counts[opened.current]
  const tabs = TABS.filter(([key]) => key !== 'prepared' || counts.prepared)
  const firstWithRows = tabs.find(([key]) => counts[key])?.[0] || 'running'
  // A search that empties the open tab shows another one only for as long as it is typed.
  if (!stays && !query.trim()) opened.current = firstWithRows
  const chosen = tabs.some(([key]) => key === picked) && picked
  const tab = chosen || (stays ? opened.current : firstWithRows)
  const shown = searched(inTab[tab])
  const work = tab === 'prepared' ? savedWork : []
  const unread = searched(entries.filter(isUnreadRun))
  const empty = !shown.length && !work.length && !unread.length
  const rowProps = { projects, login, onOpenProject, onOpenPull }
  return <>
    {renderTop(<FilterLine label="Agent runs" items={tabs.map(([key, label]) => ({ key, label, count: counts[key] }))} active={tab} onPick={setPicked} />)}
    {reviews?.checking && !shown.length ? <Skeleton rows={3} label="Checking which of these pull requests are still open" /> : null}
    {empty && !reviews?.checking
      ? <EmptyView icon="cycle" title={query.trim() ? 'Nothing matches your search' : EMPTY[tab].title} hint={query.trim() ? 'Try a PR number, a title word or a repository.' : EMPTY[tab].hint} />
      : <div className="co-desk-envelopes">
        <UnreadRuns entries={unread} retry={reviews?.retry} {...rowProps} />
        <RunGroups entries={shown} {...rowProps} />
        {work.map(({ project, rows }) => (
          <Envelope key={`work:${project.key}`} project={project} group={NAMES.preparedWork} count={rows.length} foldable={rows.length > 1} onOpenProject={onOpenProject}>{rows}</Envelope>))}
      </div>}
  </>
}
