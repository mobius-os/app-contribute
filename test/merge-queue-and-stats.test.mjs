// What waits in a merge queue (merge-queue.js) and how a repository grows (repo-stats.js), from GitHub's own answers.
import assert from 'node:assert/strict'
import test from 'node:test'
import { keepRead, leftWords, loadQueues, queueQuery, queuedCount, queuedRepositories, readQueues } from '../merge-queue.js'
import { bucketWords, countsQuery, durationWords, loadRepoStats, median, mergers, standingAt, statBuckets } from '../repo-stats.js'
import { frontendModules, renderModule } from './render-harness.mjs'

const pull = (repo, extra = {}) => ({ repository: { nameWithOwner: repo }, ...extra })

test('only repositories that merge through a queue are asked, each once', () => {
  const pulls = [pull('o/b', { isMergeQueueEnabled: true }), pull('o/a', { mergeQueueEntry: { id: 'q' } }), pull('o/b', { isMergeQueueEnabled: true }), pull('o/c'), pull('o/"x', { isMergeQueueEnabled: true }), null]
  assert.deepEqual(queuedRepositories(pulls), ['o/a', 'o/b'])
  assert.equal(queuedCount(pulls), 1)
  assert.match(queueQuery(['o/a', 'o/b']), /q0: repository\(owner: "o", name: "a"\)[\s\S]*q1: repository\(owner: "o", name: "b"\)/)
})

test('a queue reads in merge order; one that could not be read is not said to be empty', async () => {
  const entry = (position, number) => ({ position, pullRequest: { number } })
  const [read, empty, lost] = readQueues(['o/a', 'o/b', 'o/c'], { q0: { mergeQueue: { entries: { totalCount: 60, nodes: [entry(2, 5), null, entry(1, 9), { position: 3, pullRequest: null }] } } }, q1: { mergeQueue: null }, q2: null })
  assert.deepEqual([read.entries.map(item => item.pullRequest.number), read.total], [[9, 5], 60])
  assert.deepEqual([empty.entries, empty.total], [[], 0])
  assert.equal(lost.entries, null)
  assert.deepEqual(await loadQueues('t', [], () => { throw new Error('asked') }), [], 'no repository with a queue: nothing is asked')
})

test('a queue GitHub does not answer for stays as it was last read', () => {
  const queue = (repo, entries) => ({ repo, entries, total: entries?.length || 0 }), held = [queue('o/a', [1]), queue('o/b', [2])]
  assert.deepEqual(keepRead(held, [queue('o/a', null), queue('o/b', [])]), [queue('o/a', [1]), queue('o/b', [])], 'an emptied queue is news, an unread one is not')
  assert.deepEqual(keepRead(null, [queue('o/a', null)]), [queue('o/a', null)], 'nothing was read yet')
})

test('GitHub\'s estimate is said in words, and a missing one is left out', () => {
  assert.deepEqual([0, null, 40, 420, 7200].map(leftWords), ['', '', 'about 1 min left', 'about 7 min left', 'about 2 h left'])
})

const NOW = Date.parse('2026-12-30T10:00:00Z')

test('a quarter is 13 weeks ending today and a year 12 calendar months, without the time before the repository existed', () => {
  const weeks = statBuckets('quarter', NOW)
  assert.equal(weeks.length, 13)
  assert.deepEqual([weeks.at(-1).start, weeks.at(-1).end, weeks[0].start], ['2026-12-24', '2026-12-30', '2026-10-01'])
  for (let i = 1; i < weeks.length; i += 1) assert.equal(Date.parse(weeks[i].start) - Date.parse(weeks[i - 1].end), 86400000, 'no day is counted twice or left out')
  const months = statBuckets('year', NOW)
  assert.deepEqual([months.length, months[0].start, months[0].end, months.at(-1).start, months.at(-1).end], [12, '2026-01-01', '2026-01-31', '2026-12-01', '2026-12-30'])
  assert.deepEqual(statBuckets('year', NOW, '2026-11-20T00:00:00Z').map(bucket => bucket.start), ['2026-11-01', '2026-12-01'])
  assert.equal(statBuckets('quarter', NOW, '2026-12-30T09:00:00Z').length, 1, 'made today')
  assert.match(bucketWords(months[0]), /Jan.* 2026/)
})

test('the counts of every bucket are one question', () => {
  const query = countsQuery('o/a', [{ start: '2026-12-01', end: '2026-12-07' }])
  assert.match(query, /merged0: search\(type: ISSUE, query: "repo:o\/a is:pr merged:2026-12-01\.\.2026-12-07"\)/)
  assert.match(query, /opened0: .*is:issue created:/)
  assert.match(query, /closed0: .*is:issue closed:/)
})

test('past totals are worked back from today\'s count', () => {
  assert.deepEqual(standingAt(10, [1, 2, 3], [4, -1, 2]), [9, 8, 10])
  assert.deepEqual([median([]), median([3, 1, 2]), median([1, 2, 3, 10])], [null, 2, 2.5])
  assert.deepEqual([null, 20000, 40 * 60000, 3 * 3600000, 60 * 3600000].map(durationWords), ['', '1 min', '40 min', '3 h', '2.5 days'])
  assert.deepEqual(mergers([{ author: { login: 'b' } }, { author: { login: 'a' } }, { author: { login: 'b' } }, { author: null }]), [{ login: 'b', count: 2 }, { login: 'a', count: 1 }])
})

const facts = { createdAt: '2020-01-01T00:00:00Z', stargazerCount: 50, forkCount: 2, issues: { totalCount: 7 }, pullRequests: { totalCount: 3 }, merged: { totalCount: 90 },
  stargazers: { pageInfo: { hasPreviousPage: true, startCursor: 'c1' }, edges: [{ starredAt: '2026-12-20T00:00:00Z' }, { starredAt: '2026-12-29T23:59:00Z' }] },
  recent: { nodes: [{ createdAt: '2026-12-01T00:00:00Z', mergedAt: '2026-12-01T04:00:00Z', author: { login: 'ada' } }] } }

// Every count the tab asks for: nought, but for those given.
const counted = (known = {}) => ({ ...Object.fromEntries(Array.from({ length: 13 }, (_, index) => ['merged', 'opened', 'closed'].map(key => [`${key}${index}`, { issueCount: 0 }])).flat()), ...known })

test('stars are read back until the period begins, and what GitHub counts now is never changed by it', async () => {
  const asked = []
  const ask = async query => {
    asked.push(query)
    if (/before: "c1"/.test(query)) return { repository: { stargazers: { pageInfo: { hasPreviousPage: true, startCursor: 'c2' }, edges: [{ starredAt: '2026-08-01T00:00:00Z' }, { starredAt: '2026-10-02T00:00:00Z' }] } } }
    return /search\(/.test(query) ? counted({ merged12: { issueCount: 4 }, opened12: { issueCount: 3 }, closed12: { issueCount: 1 } }) : { repository: facts }
  }
  const stats = await loadRepoStats('t', 'o/a', 'quarter', { now: NOW, ask })
  assert.equal(asked.length, 3, 'the older page reaches past the first week, so no further one is read')
  assert.deepEqual([stats.newStars, stats.stars[0], stats.stars.at(-2), stats.stars.at(-1)], [3, 48, 49, 50])
  assert.deepEqual([stats.merged.at(-1), stats.openIssues.at(-2), stats.openIssues.at(-1)], [4, 5, 7])
  assert.deepEqual(stats.totals, { stars: 50, forks: 2, openPulls: 3, openIssues: 7, merged: 90 })
  assert.deepEqual([stats.timeToMerge, stats.recentCount, stats.mergers], [4 * 3600000, 1, [{ login: 'ada', count: 1 }]])
  assert.equal(await loadRepoStats('t', 'o/a', 'quarter', { now: NOW, ask: async () => null }), null, 'nothing read: the tab says so instead of drawing zeros')
  assert.equal(await loadRepoStats('t', 'bad', 'quarter', { ask: () => { throw new Error('asked') } }), null)
})

test('a repository with more new stars than are read back draws no star line, and still has its number', async () => {
  const busy = { ...facts, stargazers: { pageInfo: { hasPreviousPage: true, startCursor: 'c1' }, edges: [{ starredAt: '2026-12-29T00:00:00Z' }] } }
  const ask = async query => (/before:/.test(query) ? { repository: { stargazers: busy.stargazers } } : /search\(/.test(query) ? counted() : { repository: busy })
  const stats = await loadRepoStats('t', 'o/a', 'quarter', { now: NOW, ask })
  assert.deepEqual([stats.stars, stats.newStars, stats.totals.stars], [null, null, 50])
})

test('a page of stars that does not come leaves the line out, and a count GitHub left out is no nought', async () => {
  const answers = counts => async query => (/before:/.test(query) ? null : /search\(/.test(query) ? counts : { repository: facts })
  const starless = await loadRepoStats('t', 'o/a', 'quarter', { now: NOW, ask: answers(counted()) })
  assert.deepEqual([starless.stars, starless.newStars, starless.totals.stars], [null, null, 50])
  for (const lost of [{ merged12: null }, { opened3: undefined }, { closed0: {} }]) {
    assert.equal(await loadRepoStats('t', 'o/a', 'quarter', { now: NOW, ask: answers(counted(lost)) }), null, JSON.stringify(lost))
  }
})

test('a queue lists its places in words, and a chart says every stretch to a reader who sees none of it', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { queues, bars, line } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { MergeQueues } from './ui/MergeQueue.jsx'
    import { BarChart, LineChart } from './ui/Charts.jsx'
    const html = part => props => renderToStaticMarkup(React.createElement(part, props))
    export const queues = html(MergeQueues), bars = html(BarChart), line = html(LineChart)
  `)
  const entry = { position: 1, state: 'AWAITING_CHECKS', estimatedTimeToMerge: 420, enqueuedAt: '2026-12-30T09:00:00Z', pullRequest: { number: 9, title: 'Faster reports', additions: 1, deletions: 1, baseRefName: 'main', author: { login: 'bo' }, repository: { nameWithOwner: 'o/a' } } }
  const project = { key: 'a', name: 'A', repo: 'o/a' }
  const list = queues({ queues: [{ repo: 'o/a', total: 1, entries: [entry] }, { repo: 'o/b', total: 0, entries: [] }], login: 'me', projectOf: () => ({ project }), onOpenPull() {} })
  assert.match(list, /<h3>Merge queue into <code>main<\/code><span class="co-tab-count">1<\/span><\/h3>/)
  assert.match(list, /Place <\/span>1<\/span>[\s\S]*co-desk-row-over">#9 · [\s\S]*Faster reports[\s\S]*about 7 min left[\s\S]*checks running/i, 'on the repository\'s own page the row does not repeat its name')
  assert.equal((list.match(/<section class="co-queue"/g) || []).length, 1, 'an empty queue takes no room')
  const labels = ['Dec 1 – 7', 'Dec 8 – 14']
  assert.match(bars({ title: 'Issues', summary: '5 opened', labels, series: [{ key: 'o', label: 'Opened', tone: 'opened', values: [2, 3] }, { key: 'c', label: 'Closed', tone: 'closed', values: [1, 0] }] }), /aria-label="Dec 1 – 7: 2 opened, 1 closed"/)
  assert.doesNotMatch(line({ title: 'Stars', summary: '7 now', labels, label: 'Stars', tone: 'star', values: [7, 7] }), /NaN|Infinity/, 'a flat line is still a line')
})
