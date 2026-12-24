// A PR's page read before it is opened (pull-parts.js readPageAhead).
import assert from 'node:assert/strict'
import test from 'node:test'
import { conversationReads, readLatest } from '../pull-details.js'
import { canReadAhead, createPullPage, moment, readPageAhead } from '../pull-parts.js'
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
  const asked = github(t), page = createPullPage()
  assert.equal(canReadAhead(pr, page), true)
  await Promise.all([readPageAhead('t', pr, page), readPageAhead('t', pr, page)])
  assert.deepEqual(Object.keys(page.entries()).sort(), Object.keys(conversationReads('t', pr)).sort())
  assert.ok(Object.values(page.entries()).every(entry => entry.loading === false && entry.data))
  assert.equal(asked.length, 4, 'the discussions and the links are one question')
  assert.equal(canReadAhead(pr, page), false)
})

test('what could not be read ahead is left for the page to read, never kept as an error or an incomplete answer', async t => {
  github(t, { down: '/comments' })
  const page = createPullPage()
  await readPageAhead('t', pr, page)
  assert.deepEqual(Object.keys(page.entries()).sort(), ['description:1', 'related', 'threads:'])
  assert.equal(page.needs('activity:1', pr), true)
  assert.equal(canReadAhead(pr, page), false, 'and is not tried again and again for the same version')
  assert.equal(canReadAhead({ ...pr, updatedAt: '2026-11-02T11:00:00Z' }, page), true)
})

test('a page opened while it is being read ahead waits for that read, and reads itself only what that read could not get', async t => {
  const asked = github(t, { down: '/comments' }), page = createPullPage()
  const ahead = readPageAhead('t', pr, page)
  // The page as the screen does it: at every change, what it still needs (ui/PullRequestDetail.jsx).
  const read = () => Object.entries(conversationReads('t', pr)).forEach(([key, load]) => { if (page.needs(key, pr)) void page.read(key, pr, load) })
  page.subscribe(read)
  read()
  assert.equal(asked.length, 4, 'nothing is asked twice')
  await ahead
  while (!page.entries()['activity:1']) await new Promise(resolve => setTimeout(resolve, 1))
  assert.equal(asked.length, 6, 'the comments and reviews were asked once more, by the page')
  assert.equal(page.entries()['activity:1'].data.errors.length, 1, 'and what still fails is the page\'s to report')
})

test('a Sync asks nothing of the pages read ahead, and a comment only the parts that moved with it', async t => {
  const asked = github(t), page = createPullPage()
  await readPageAhead('t', pr, page)
  await page.read('files:1', pr, async () => ({ files: [] }))
  page.confirm(moment())
  assert.equal(canReadAhead(pr, page), false, 'a burst of reads for pages nobody opened')
  await readPageAhead('t', pr, page)
  assert.equal(asked.length, 4)
  const commented = { ...pr, updatedAt: '2026-11-02T11:00:00Z' }
  assert.equal(canReadAhead(commented, page), true)
  await readPageAhead('t', commented, page)
  assert.equal(asked.length, 8)
  assert.equal(page.needs('files:1', commented, { confirm: false }), false, 'the files stay')
  const close = page.subscribe(() => {})
  assert.equal(canReadAhead({ ...pr, updatedAt: '2026-11-02T12:00:00Z' }, page), false, 'a page on the screen reads itself')
  close()
  assert.equal(canReadAhead({ ...pr, updatedAt: '2026-11-02T12:00:00Z' }, page), true)
})

test('the one question for the discussions and the links is asked anew when it failed, once for both', async t => {
  const previous = globalThis.fetch
  t.after(() => { globalThis.fetch = previous })
  let asked = 0
  globalThis.fetch = async () => { asked += 1; return new Response(JSON.stringify({ data: { repository: { pullRequest: { ...context, headRefOid: asked === 1 ? 'c'.repeat(40) : pr.headRefOid } } } })) }
  const reads = conversationReads('t', pr), both = () => Promise.allSettled([reads['threads:'](), reads.related()])
  assert.deepEqual((await both()).map(result => result.reason?.code), ['stale', 'stale'])
  assert.deepEqual((await both()).map(result => result.status), ['fulfilled', 'fulfilled'])
  assert.equal(asked, 2)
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
