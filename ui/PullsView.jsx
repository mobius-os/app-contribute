import { useState } from 'react'
import { MERGED_WINDOW_DAYS, chainPulls, mergedRecently, recordPull, requestsWaiting } from '../desk.js'
import { prKey } from '../collaboration.js'
import { sameLogin, STATUS_LABELS } from '../domain.js'
import { queuedCount } from '../merge-queue.js'
import { recordsForProject } from '../source-map.js'
import { recordChange } from '../diff.js'
import { PullStateIcon, TimeAgo, Who } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { DeskRow, DotLine } from './DeskRow.jsx'
import { DeskPullRow, NewDot, PullFacts, repositoryLabel } from './DeskPullRow.jsx'
import { EmptyView, MergesNote, Note, RowList, UNREAD, UnreadRepositoriesNote } from './Envelope.jsx'
import { FilterLine } from './FilterLine.jsx'
import { Skeleton } from './Skeleton.jsx'
import { MergeQueues, useMergeQueues } from './MergeQueue.jsx'
import { useOpenPulls } from './useOpenPulls.js'
import { useRecentMerges } from './useRecentMerges.js'

const has = (query, ...parts) => !query.trim() || parts.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())

const EMPTY = {
  all: { icon: 'pull', title: 'No open PRs', hint: 'Every open PR of your repositories appears here.' },
  mine: { icon: 'pull', title: 'No open PRs of yours', hint: 'PRs you open on GitHub appear here with their next step.' },
  others: { icon: 'pull', title: 'No open PRs of others', hint: 'PRs other people open in your repositories appear here.' },
  queue: { icon: 'merge', title: 'The merge queue is empty', hint: 'A PR you merge in a repository with a merge queue waits here, in order, until GitHub merges it.' },
  merged: { icon: 'check', title: `Nothing merged in the last ${MERGED_WINDOW_DAYS} days`, hint: `PRs of your repositories stay here for ${MERGED_WINDOW_DAYS} days after they merge.` },
}

const NONE = []

// A merged PR keeps its page: the row opens it, read-only because the PR no longer accepts actions.
function MergedRow({ project, record, lastLooked, onOpenPull }) {
  const repo = record.repo || record.plan?.repo
  return <DeskRow project={project} rowKey={`merged:${record.id}`}
    icon={<span className="co-gh-state is-merged"><Icon name="merge" size={14} /></span>}
    over={<DotLine parts={[repositoryLabel(project), record.number ? `#${record.number}` : null, 'you', <TimeAgo value={record.updated_at || record.created_at} short />]} />}
    title={<><NewDot value={record.updated_at} lastLooked={lastLooked} />{record.title || 'Untitled contribution'}</>}
    facts={<PullFacts pr={recordChange(record)} />}
    chips={[{ label: STATUS_LABELS[record.status] || record.status, tone: 'quiet' }]}
    onOpen={record.number && repo ? () => onOpenPull(project, { number: record.number, repository: { nameWithOwner: repo } }) : null} />
}

// The place a PR of yours has in a chain, "Part 2 of 3", by its key.
function chainOrder(rows) {
  const order = new Map()
  const byRepo = Map.groupBy ? Map.groupBy(rows, row => row.project.key) : rows.reduce((map, row) => map.set(row.project.key, [...(map.get(row.project.key) || []), row]), new Map())
  for (const group of byRepo.values()) for (const chain of chainPulls(group.map(row => row.pr))) {
    if (chain.length > 1) chain.forEach((pr, index) => order.set(prKey(pr), `Part ${index + 1} of ${chain.length}`))
  }
  return order
}

// Every open PR across the repositories (owner's request, 2026-12-29), the latest
// activity first, with its size, checks and discussion; yours, other people's, what waits in a merge queue and what merged this week as filters. A row offers the
// next step only where it is yours to take; the rest open their page.
export function PullsView({ projects, repository, onRepository, context, renderTop }) {
  const { query, login, records, lastLooked, runs, chats, responses, ignored, capabilities, onOpenPull, token, connected, refreshKey } = context
  const [filter, setFilter] = useState('all')
  const open = useOpenPulls(projects)
  const facts = { runs, chats, responses, ignored }
  const isMine = row => sameLogin(row.pr.author?.login, login)
  // What GitHub says merged, whoever wrote it, then the merges only this Möbius knows of (it could not be read, or the repository merged more than one page).
  const recent = useRecentMerges({ projects, login, token, connected, refreshKey })
  const listed = new Set(recent.rows.map(row => prKey(row.pr)))
  const sent = projects.flatMap(project => mergedRecently(recordsForProject(records, project)).map(record => ({ project, record })))
    .filter(({ record }) => { const pr = recordPull(record); return !pr || !listed.has(prKey(pr)) })
  const mergedAt = row => Date.parse(row.pr?.mergedAt || row.record?.updated_at || '') || 0
  const merged = [...recent.rows, ...sent].sort((a, b) => mergedAt(b) - mergedAt(a))
  const lists = { all: open.rows, mine: open.rows.filter(isMine), others: open.rows.filter(row => !isMine(row)), queue: open.rows.filter(row => queuedCount([row.pr])), merged }
  const inRepository = rows => (repository ? rows.filter(row => row.project.key === repository) : rows)
  // The queue's own read, only while it is looked at: until it answers, the PRs the lists know to be in it.
  const { queues } = useMergeQueues({ pulls: filter === 'queue' ? inRepository(open.rows).map(row => row.pr) : NONE, token, connected, refreshKey })
  const projectOf = repo => { const project = projects.find(item => sameLogin(item.canonical_repo, repo)); return { project, name: repositoryLabel(project) } }
  const readQueues = filter === 'queue' && queues?.every(queue => queue.entries) ? queues.map(queue => ({ ...queue, entries: queue.entries.filter(({ pullRequest: pr }) => has(query, projectOf(queue.repo).name, pr.title, String(pr.number), pr.author?.login)) })) : null
  const queued = readQueues ? readQueues.flatMap(queue => queue.entries) : inRepository(lists.queue)
  const counted = key => ({ key, count: inRepository(lists[key]).length })
  const filters = [{ ...counted('all'), label: 'All' }, { ...counted('mine'), label: 'Mine' }, { ...counted('others'), label: 'Others' }, { ...counted('queue'), label: 'Queue', count: queued.length }, { ...counted('merged'), label: 'Merged' }]
  const options = projects.map(project => ({ project, count: lists[filter].filter(row => row.project.key === project.key).length }))
  const shown = inRepository(lists[filter]).filter(row => has(query, row.project.name, row.record?.title || row.pr?.title, String(row.record?.number || row.pr?.number), row.pr?.author?.login))
  const order = filter === 'merged' ? null : chainOrder(lists.mine)
  const requested = new Set(projects.flatMap(project => requestsWaiting(project.reviewRequests, login, facts)).map(prKey))
  const cut = open.cut.filter(({ project }) => !repository || project.key === repository)
  const empty = query.trim() ? { icon: 'search', title: 'Nothing matches your search', hint: 'Try a PR number, a title word or a name.' } : EMPTY[filter]
  // Nothing to list is only an answer once everything it is made of was read.
  const listedCount = readQueues ? queued.length : shown.length
  const reading = filter === 'merged' ? recent.reading : open.reading || (filter === 'queue' && connected && !queues)
  const failed = filter === 'merged' ? recent.failed : open.failed || (filter === 'queue' && queues?.some(queue => !queue.entries))
  const row = item => (filter === 'merged' && item.pr
    ? <DeskRow project={item.project} key={prKey(item.pr)} rowKey={`merged:${prKey(item.pr)}`} icon={<PullStateIcon pr={item.pr} size={14} />} title={item.pr.title} facts={<PullFacts pr={item.pr} />}
      over={<DotLine parts={[repositoryLabel(item.project), `#${item.pr.number}`, <Who login={item.pr.author?.login} own={login} />, <TimeAgo value={item.pr.mergedAt} short />]} />} onOpen={() => onOpenPull(item.project, item.pr)} />
    : filter === 'merged' ? <MergedRow key={item.record.id} {...item} lastLooked={lastLooked} onOpenPull={onOpenPull} />
    : <DeskPullRow key={prKey(item.pr)} {...item} isListed request={requested.has(prKey(item.pr))} order={order.get(prKey(item.pr)) || ''} lastLooked={lastLooked} facts={facts}
      onOpenPull={onOpenPull} login={login} records={records} capabilities={capabilities} />)
  return <>{renderTop(<FilterLine label="Which pull requests" items={filters} active={filter} onPick={setFilter} />, { value: repository, options, onChange: onRepository })}
    {!listedCount ? reading ? <Skeleton desk rows={6} label="Reading your repositories’ pull requests" /> : <EmptyView {...(failed && !query.trim() ? UNREAD : empty)} />
      : readQueues ? <MergeQueues queues={readQueues} login={login} projectOf={projectOf} onOpenPull={onOpenPull} /> : <RowList label="Pull requests">{shown.map(row)}</RowList>}
    {filter === 'merged' ? <MergesNote {...recent} /> : <>
      {listedCount && open.reading ? <Note>{open.reading === 1 ? 'One repository is' : `${open.reading} repositories are`} still being read.</Note> : null}
      <UnreadRepositoriesNote count={open.failed} />
      {cut.map(({ project, total }) => <Note key={project.key}>{`${repositoryLabel(project)} has ${total} open PRs; the newest are listed here. Open the repository to see the rest.`}</Note>)}
    </>}</>
}
