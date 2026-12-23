// A PR's page read before it is opened (pull-details.js readPageAhead).
import assert from 'node:assert/strict'
import test from 'node:test'
import { conversationReads, readLatest, readPageAhead } from '../pull-details.js'
import { fullPull } from './fake-lists.mjs'

const pr = fullPull('o/r', 7)
const context = { headRefOid: pr.headRefOid, baseRefOid: pr.baseRefOid, baseRefName: 'main', reviewThreads: { nodes: [], pageInfo: {} }, closingIssuesReferences: { nodes: [] }, timelineItems: { nodes: [] } }
function github(t, { down = '' } = {}) {
  const previous = globalThis.fetch, asked = []
  t.after(() => { globalThis.fetch = previous })
  globalThis.fetch = async (url, options) => {
    asked.push(String(url))
    if (down && String(url).includes(down)) return new Response('{}', { status: 404 })
    if (options?.method === 'POST') return new Response(JSON.stringify({ data: { repository: { pullRequest: context } } }))
    return new Response(JSON.stringify(/pulls\/7$/.test(url) ? { head: { sha: pr.headRefOid }, base: { sha: pr.baseRefOid, ref: 'main' } } : []))
  }
  return asked
}

test('a page read ahead holds everything its first tab reads, and is read once', async t => {
  const asked = github(t), snapshot = { entries: {}, stale: false }
  await Promise.all([readPageAhead('t', pr, snapshot), readPageAhead('t', pr, snapshot)])
  assert.deepEqual(Object.keys(snapshot.entries).sort(), Object.keys(conversationReads('t', pr)).sort())
  assert.ok(Object.values(snapshot.entries).every(entry => entry.loading === false && entry.data))
  assert.equal(asked.length, 4, 'the discussions and the links are one question')
})

test('what could not be read ahead is left for the page to read, never kept as an error or an incomplete answer', async t => {
  github(t, { down: '/comments' })
  const snapshot = { entries: {}, stale: false }
  await readPageAhead('t', pr, snapshot)
  assert.deepEqual(Object.keys(snapshot.entries).sort(), ['description:1', 'related', 'threads:'])
  assert.deepEqual(snapshot.ahead, {}, 'nothing is still being read')
})

test('only the newest read of a tab is shown: an older answer or refusal that arrives later changes nothing', async () => {
  const requests = new Map(), shown = [], sent = []
  const start = () => readLatest(requests, 'checks:1', {}, signal => new Promise((resolve, reject) => sent.push({ signal, resolve, reject })), {
    data: data => shown.push(data), error: error => shown.push(error.message),
  })
  const reads = [start(), start(), start()]
  assert.deepEqual(sent.map(read => read.signal.aborted), [true, true, false])
  sent[2].resolve('newest')
  sent[0].resolve('older answer')
  sent[1].reject(new Error('older refusal'))
  await Promise.all(reads)
  assert.deepEqual(shown, ['newest'])
  assert.equal(requests.size, 0)
})
