import { useEffect, useState } from 'react'
import { QUEUE_STATE, keepRead, leftWords, loadQueues, queuedRepositories } from '../merge-queue.js'
import { ChangeTotal, TimeAgo, Who } from './GithubParts.jsx'
import { DeskRow, DotLine } from './DeskRow.jsx'
import { RowList } from './Envelope.jsx'

// A queue moves by itself every few minutes, so it is read again while it is looked at.
const READ_AGAIN_MS = 30000

// The queues of the repositories these open PRs belong to, read when the view opens, on Sync (`refreshKey`) and while it stays on screen. An
// answer stays until the next one is in; `queues` is null before the first.
export function useMergeQueues({ pulls, token, connected = true, refreshKey = 0 }) {
  const repos = queuedRepositories(pulls)
  const asked = repos.join('|')
  const [answer, setAnswer] = useState({ asked: '', queues: null })
  useEffect(() => {
    if (!connected || !asked) return undefined
    let live = true, timer
    // The next read is set once this one is answered, so a slow GitHub never has two at once.
    const read = async () => {
      const queues = document.hidden ? null : await loadQueues(token, asked.split('|'))
      if (!live) return
      if (queues) setAnswer(held => ({ asked, queues: keepRead(held.queues, queues) }))
      timer = setTimeout(read, READ_AGAIN_MS)
    }
    void read()
    return () => { live = false; clearTimeout(timer) }
  }, [asked, token, connected, refreshKey])
  return { queues: asked ? answer.asked === asked ? answer.queues : null : [], repos }
}

// One PR in the queue: its place where a list has the PR's state, who put it there and when, and what the queue is doing with it.
function QueueRow({ project, entry, login, name, onOpen }) {
  const pr = entry.pullRequest
  const state = QUEUE_STATE[entry.state] || QUEUE_STATE.QUEUED
  const left = leftWords(entry.estimatedTimeToMerge)
  return <DeskRow project={project} rowKey={`queue:${pr.repository.nameWithOwner}#${pr.number}`}
    icon={<span className="co-queue-place" title={`Place ${entry.position} in the merge queue`}><span className="co-visually-hidden">Place </span>{entry.position}</span>}
    over={<DotLine parts={[name, `#${pr.number}`, <Who login={pr.author?.login} own={login} />, entry.enqueuedAt ? <>queued <TimeAgo value={entry.enqueuedAt} short /></> : null]} />}
    title={pr.title} facts={<><ChangeTotal pr={pr} />{left ? <span>{left}</span> : null}</>} chips={[state]} onOpen={onOpen} />
}

// The merge queue of each repository, in the order GitHub will merge (owner's request, 2026-12-30).
// `projectOf` gives the project of a queue's repository and, where several are listed, its `name`.
export function MergeQueues({ queues, login, projectOf, onOpenPull }) {
  return queues.filter(queue => queue.entries?.length).map(queue => {
    const { project, name } = projectOf(queue.repo)
    const branch = queue.entries[0].pullRequest.baseRefName
    return <section key={queue.repo} className="co-queue">
      <h3>{name || 'Merge queue'}{branch ? <> into <code>{branch}</code></> : null}<span className="co-tab-count">{queue.total}</span></h3>
      <RowList label={name ? `Merge queue of ${name}` : 'Merge queue'}>{queue.entries.map(entry => <QueueRow key={entry.pullRequest.number} project={project} name={name} entry={entry} login={login} onOpen={() => onOpenPull(project, entry.pullRequest)} />)}</RowList>
    </section>
  })
}
