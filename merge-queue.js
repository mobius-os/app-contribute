// GitHub's merge queues: which PRs wait to merge, in what order, and what each is doing. One read covers every repository asked about.
import { runGraphql } from './api.js'

const NAME = /^[\w.-]+\/[\w.-]+$/
const ENTRIES = 50

// What a place in the queue is doing, in the owner's words. `tone` is a row status's fill (review-list.js).
export const QUEUE_STATE = {
  QUEUED: { label: 'Waiting its turn', tone: 'quiet' },
  AWAITING_CHECKS: { label: 'Checks running', tone: 'quiet' },
  MERGEABLE: { label: 'Ready, merges next', tone: 'good' },
  LOCKED: { label: 'Merging', tone: 'good' },
  UNMERGEABLE: { label: 'Cannot merge', tone: 'problem' },
}

// The repositories whose open PRs merge through a queue, by what each list already read; only they are asked.
export const queuedRepositories = pulls => [...new Set((pulls || []).filter(pr => pr?.isMergeQueueEnabled || pr?.mergeQueueEntry).map(pr => pr.repository?.nameWithOwner).filter(name => NAME.test(name || '')))].sort()

// How many PRs the lists say are queued now, for a count that needs no read of its own.
export const queuedCount = pulls => (pulls || []).filter(pr => pr?.mergeQueueEntry?.id).length

export function queueQuery(repos) {
  const parts = repos.map((repo, index) => {
    const [owner, name] = repo.split('/')
    return `q${index}: repository(owner: "${owner}", name: "${name}") { mergeQueue { entries(first: ${ENTRIES}) { totalCount nodes {
      position state estimatedTimeToMerge enqueuedAt enqueuer { login }
      pullRequest { number title additions deletions changedFiles baseRefName author { login } repository { nameWithOwner } } } } } }`
  })
  return `query { rateLimit { remaining } ${parts.join('\n')} }`
}

// Each repository's queue in merge order; one GitHub answered nothing for is null (it could not be read), one without entries is empty.
export function readQueues(repos, data) {
  return repos.map((repo, index) => {
    const answer = data?.[`q${index}`]
    if (!answer) return { repo, entries: null, total: 0 }
    const entries = (answer.mergeQueue?.entries?.nodes || []).filter(entry => entry?.pullRequest).sort((a, b) => a.position - b.position)
    return { repo, entries, total: answer.mergeQueue?.entries?.totalCount || entries.length }
  })
}

// The newest answer, except that a queue GitHub did not answer for stays as it was last read.
export const keepRead = (held, answer) => answer.map(queue => (queue.entries ? queue : held?.find(({ repo }) => repo === queue.repo) || queue))

export async function loadQueues(token, repos, ask = query => runGraphql(token, query)) {
  return repos.length ? readQueues(repos, await ask(queueQuery(repos))) : []
}

// "about 4 min left", from GitHub's own estimate in seconds; nothing when it gives none.
export const leftWords = seconds => (seconds > 0 ? `about ${seconds < 90 ? '1 min' : seconds < 5400 ? `${Math.round(seconds / 60)} min` : `${Math.round(seconds / 3600)} h`} left` : '')
