import { useMemo, useState } from 'react'
import { activityEvents, byDay } from '../activity.js'
import { isUnreadRun, runNeedsYou } from '../desk.js'
import { EmptyView, MergesNote, RowList, StepSection, UNREAD, UnreadRepositoriesNote } from './Envelope.jsx'
import { FilterLine } from './FilterLine.jsx'
import { DeskRow, DotLine, whoOf } from './DeskRow.jsx'
import { Avatar, PullStateIcon, TimeAgo, Who } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { PullFacts, RowButton, repositoryLabel } from './DeskPullRow.jsx'
import { Skeleton } from './Skeleton.jsx'
import { useOpenPulls } from './useOpenPulls.js'
import { useRecentMerges } from './useRecentMerges.js'

const EVENTS_AT_FIRST = 40
const FILTERS = [['all', 'All'], ['talk', 'Discussion'], ['merge', 'Merged'], ['agents', 'Agents']]
const EMPTY = {
  all: { title: 'Nothing happened this week', hint: 'Comments, reviews, new PRs and merges of your repositories appear here.' },
  talk: { title: 'No discussion this week', hint: 'Comments and reviews on the open PRs of your repositories appear here.' },
  merge: { title: 'Nothing merged this week', hint: 'PRs that merge in your repositories appear here.' },
  agents: { title: 'No agent runs', hint: 'Start one from a PR’s Actions menu. It shows here while it works, and with its result after.' },
}
const KINDS = { all: () => true, talk: event => ['comment', 'review'].includes(event.kind), merge: event => event.kind === 'merge', agents: () => false }
const EVENT_ICONS = {
  open: { name: 'pull', tone: 'is-open' }, comment: { name: 'comment', tone: '' }, merge: { name: 'merge', tone: 'is-merged' },
  APPROVED: { name: 'check', tone: 'is-open' }, CHANGES_REQUESTED: { name: 'x', tone: 'is-closed' }, COMMENTED: { name: 'comment', tone: '' },
}

const matches = (query, ...parts) => !query.trim() || parts.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())

// One review of a PR as a desk row: the same layout as every other row, its status the shared decision's words.
export function ReviewRow({ entry, project, login = '', step = null, onOpenPull }) {
  const { item, run, chips, pull } = entry
  const open = () => onOpenPull(project, { number: item.number, repository: { nameWithOwner: item.repo } }, 'review')
  const over = [repositoryLabel(project), `#${item.number}`, <Who login={pull?.author?.login} own={login} />, run ? <>you reviewed <TimeAgo value={run.created_at} short /></> : 'responding to feedback']
  return <DeskRow project={project} icon={<PullStateIcon pr={pull} size={14} />} title={item.title || `Pull request #${item.number}`} over={<DotLine parts={over} />} facts={pull ? <PullFacts pr={pull} login={login} /> : null}
    chips={chips} action={step ? <RowButton step={step} of={item.title} /> : null} onOpen={open} />
}

// Who did what, then the PR it was done to. The row opens that PR on its comments.
function EventRow({ event, login, onOpenPull }) {
  const { project, pr, who, verb, times, at } = event
  const icon = EVENT_ICONS[event.state || event.kind]
  const name = whoOf(who, login)
  return <DeskRow project={project} rowKey={`event:${event.key}`}
    icon={<span className={`co-gh-state ${icon.tone}`}><Icon name={icon.name} size={14} /></span>}
    over={<><Avatar login={who} size={16} /> <b>{name === 'you' ? 'You' : name}</b> {verb}{times > 1 ? ` ${times} times` : ''} · {repositoryLabel(project)} #{pr.number} · <TimeAgo value={new Date(at).toISOString()} short /></>}
    title={pr.title}
    onOpen={() => onOpenPull(project, pr, 'conversation')} />
}

function Days({ events, login, onOpenPull }) {
  const [shown, setShown] = useState(EVENTS_AT_FIRST)
  return <>
    {byDay(events.slice(0, shown)).map(day => <section key={day.key} className="co-day" aria-label={day.label}>
      <h3>{day.label}</h3>
      <RowList label={day.label}>{day.events.map(event => <EventRow key={event.key} event={event} login={login} onOpenPull={onOpenPull} />)}</RowList>
    </section>)}
    {events.length > shown ? <button type="button" className="co-btn co-btn-quiet" onClick={() => setShown(shown + EVENTS_AT_FIRST)}>Show more</button> : null}
  </>
}

// What is going on across the repositories (owner's request, 2026-12-29): the agents
// at work first, then who did what, by day. The Agents filter holds every run, also the ones that are over; the ones that wait on the
// owner are the Inbox's to list and are never repeated here.
export function ActivityView({ reviews, projects, repository, onRepository, query, login = '', token, connected = true, refreshKey = 0, renderTop = filter => filter, onOpenPull }) {
  const [filter, setFilter] = useState('all')
  const open = useOpenPulls(projects)
  const merged = useRecentMerges({ projects, login, token, connected, refreshKey })
  const events = useMemo(() => activityEvents([...open.rows, ...merged.rows]), [open.rows, merged.rows])
  const entries = (reviews?.entries || []).map(entry => ({ entry, project: projects.find(project => project.canonical_repo?.toLowerCase() === entry.item.repo.toLowerCase()) || { key: `external:${entry.item.repo}`, name: entry.item.repo } }))
  const running = entries.filter(({ entry }) => !isUnreadRun(entry) && entry.bucket === 'running')
  const finished = entries.filter(({ entry }) => !isUnreadRun(entry) && ['waiting', 'stalled', 'done'].includes(entry.bucket) && !runNeedsYou(entry))
  const unread = entries.filter(({ entry }) => isUnreadRun(entry))
  const here = row => !repository || row.project.key === repository
  const seen = rows => rows.filter(row => here(row) && matches(query, row.entry.item.title, String(row.entry.item.number), row.entry.item.repo))
    .sort((a, b) => b.entry.at - a.entry.at)
    .map(({ entry, project }) => <ReviewRow key={entry.id} entry={entry} project={project} login={login} onOpenPull={onOpenPull} />)
  const shown = events.filter(event => here(event) && KINDS[filter](event) && matches(query, event.pr.title, String(event.pr.number), event.who, event.project.name))
  const isAgents = filter === 'agents'
  const work = isAgents || filter === 'all' ? seen(running) : []
  const over = isAgents ? seen(finished) : []
  const lost = isAgents ? seen(unread) : []
  const options = projects.map(project => ({ project, count: isAgents ? [...running, ...finished].filter(row => row.project.key === project.key).length : events.filter(event => event.project.key === project.key && KINDS[filter](event)).length }))
  const counts = { agents: running.filter(here).length || null }
  const reading = isAgents ? reviews?.checking : open.reading || merged.reading
  // The Merged filter is made of the merges alone, the others also of what each repository has open.
  const unreadLists = isAgents || filter === 'merge' ? 0 : open.failed
  const isUnread = !isAgents && !query.trim() && (unreadLists || merged.failed)
  const empty = !work.length && !over.length && !lost.length && !shown.length
  return <>
    {renderTop(<FilterLine label="What to show" items={FILTERS.map(([key, label]) => ({ key, label, count: counts[key] ?? null }))} active={filter} onPick={setFilter} />, { value: repository, options, onChange: onRepository })}
    {empty ? reading ? <Skeleton desk rows={5} label="Reading what happened" />
      : isUnread ? <EmptyView {...UNREAD} /> : <EmptyView icon="cycle" title={query.trim() ? 'Nothing matches your search' : EMPTY[filter].title} hint={query.trim() ? 'Try a PR number, a title word or a name.' : EMPTY[filter].hint} />
      : <div className="co-desk-envelopes">
        {work.length ? <StepSection label="Agents at work" count={work.length}>{work}</StepSection> : null}
        {over.length ? <StepSection label="Finished" count={over.length}>{over}</StepSection> : null}
        {/* The runs whose PR GitHub did not answer for: whether they are over is not known. An old repository that is gone keeps them here, so they stay folded. */}
        {lost.length ? <StepSection label="GitHub did not answer" count={lost.length} isQuiet>{lost}</StepSection> : null}
        {lost.length && reviews?.retry ? <button type="button" className="co-btn co-btn-quiet" onClick={reviews.retry}>Try reading them again</button> : null}
        <Days key={`${filter}:${repository}`} events={shown} login={login} onOpenPull={onOpenPull} />
      </div>}
    {isAgents ? null : <><MergesNote {...merged} /><UnreadRepositoriesNote count={unreadLists} /></>}
  </>
}
