// The free question asked before a change probe: unchanged answers cost nothing, so what it says must be exact or be no answer at all.
import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'
import { fetchEtag } from '../api.js'
import { createGithubPulse, runningHead } from '../github-pulse.js'

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })
const SHARED = 5000

// GitHub as the pulse sees it: an ETag per path, and every question asked of it.
function github() {
  const etags = new Map(), asked = []
  let time = 0
  const pulse = createGithubPulse({ now: () => time, read: async (token, path, known) => { asked.push({ path, known }); return etags.has(path) ? etags.get(path) : 'e1' } })
  return { etags, asked, pulse, later: () => { time += SHARED } }
}
const LIST = 'repos/o/a/pulls?state=all&sort=updated&direction=desc&per_page=1'
const CHECKS = 'repos/o/a/commits/abc/check-runs?per_page=100'

test('the pulse stays the same until a repository or a running check moves, and each question carries the last ETag', async () => {
  const { etags, asked, pulse, later } = github()
  const refs = [{ repo: 'o/a' }, { repo: 'o/a', head: 'abc' }]
  const first = await pulse('t', refs)
  assert.deepEqual(asked.map(item => item.path), [LIST, CHECKS], 'a repository named twice is asked once')
  later()
  assert.deepEqual(await pulse('t', refs), first)
  assert.ok(asked.slice(2).every(item => item.known === 'e1'))
  etags.set(CHECKS, 'e2')
  later()
  const checked = await pulse('t', refs)
  assert.deepEqual([checked.pulls === first.pulls, checked.checks === first.checks], [true, false], 'which of the two moved is told apart')
  etags.set(LIST, 'e2')
  later()
  assert.notEqual((await pulse('t', refs)).pulls, first.pulls)
})

test('watchers that ask together share one question, and each still hears of the move', async () => {
  const { etags, asked, pulse, later } = github()
  const [desk, lists] = [await pulse('t', [{ repo: 'o/a' }]), await pulse('t', [{ repo: 'o/a' }])]
  assert.equal(asked.length, 1)
  etags.set(LIST, 'e2')
  later()
  assert.notDeepEqual(await pulse('t', [{ repo: 'o/a' }]), desk)
  later()
  assert.notDeepEqual(await pulse('t', [{ repo: 'o/a' }]), lists, 'the second to ask gets a 304, and what it compares with is its own')
})

test('no answer, nothing to ask or too much to ask is no pulse', async () => {
  const { etags, pulse } = github()
  etags.set(LIST, null)
  assert.equal(await pulse('t', [{ repo: 'o/a' }, { repo: 'o/b' }]), null)
  assert.equal(await pulse('t', []), null)
  assert.equal(await pulse('t', Array.from({ length: 11 }, (_, index) => ({ repo: `o/r${index}` }))), null)
})

test('an unchanged answer keeps its ETag; one without an ETag, a refusal and a lost connection are no answer', async () => {
  const headers = []
  const answer = (status, etag) => { globalThis.fetch = async (url, options) => { headers.push(options.headers['If-None-Match']); return new Response(status === 304 ? null : '[]', { status, headers: etag ? { ETag: etag } : {} }) } }
  answer(200, '"a"')
  assert.equal(await fetchEtag('t', LIST), '"a"')
  answer(304)
  assert.equal(await fetchEtag('t', LIST, '"a"'), '"a"')
  assert.deepEqual(headers, [undefined, '"a"'])
  answer(200)
  assert.equal(await fetchEtag('t', LIST, '"a"'), null, 'a Möbius that does not pass the ETag on')
  answer(403, '"b"')
  assert.equal(await fetchEtag('t', LIST, '"a"'), null)
  globalThis.fetch = async () => { throw new Error('offline') }
  assert.equal(await fetchEtag('t', LIST, '"a"'), null)
})

test('a head is watched only while some of its checks have not finished, a failed one included', () => {
  const pr = (counts, totalCount) => ({ headRefOid: 'abc', commits: { nodes: [{ commit: { statusCheckRollup: { contexts: { totalCount, statusContextCountsByState: [], checkRunCountsByState: counts } } } }] } })
  assert.equal(runningHead(pr([{ state: 'SUCCESS', count: 2 }], 2)), undefined)
  assert.equal(runningHead(pr([{ state: 'SUCCESS', count: 1 }, { state: 'IN_PROGRESS', count: 1 }], 2)), 'abc')
  assert.equal(runningHead(pr([{ state: 'FAILURE', count: 1 }, { state: 'QUEUED', count: 1 }], 2)), 'abc')
  assert.equal(runningHead({ headRefOid: 'abc', commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }), undefined)
})
