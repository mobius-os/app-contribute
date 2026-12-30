import assert from 'node:assert/strict'
import test from 'node:test'
import { createRecentMerges } from '../recent-merges.js'

const WHOLE = { failed: false, cut: false }, FAILED = { failed: true, cut: false }
const pull = number => ({ number, repository: { nameWithOwner: 'o/r' } })
const numbers = store => store.of('owner').pulls.map(pr => pr.number)
const settle = () => new Promise(resolve => setImmediate(resolve))
// A GitHub whose reads end when the test says so.
function setup() {
  const reads = [], clock = { at: 1_000_000 }
  const store = createRecentMerges((token, repos, since, onPulls) => new Promise((resolve, reject) => reads.push({ onPulls, resolve, reject })), () => clock.at)
  return { store, reads, clock, ask: (extra = {}) => store.read({ login: 'owner', repos: ['o/r'], since: '2026-12-22', token: 't', ...extra }) }
}

test('a view opened while the merges are still arriving joins that read and gets all of them', async () => {
  const { store, reads, ask } = setup()
  ask()
  reads[0].onPulls([pull(1)])
  const seen = []
  store.watch(answer => seen.push(answer.pulls.length))
  ask()
  assert.equal(reads.length, 1, 'no second read')
  assert.equal(store.of('owner').reading, true, 'a first page is not the whole answer')
  reads[0].onPulls([pull(1), pull(2)])
  reads[0].resolve(WHOLE)
  await settle()
  assert.deepEqual(numbers(store), [1, 2])
  assert.equal(seen.at(-1), 2)
  assert.equal(store.of('owner').reading, false)
})

test('a whole answer is kept for three minutes, a failed one is asked again at once, and Sync always asks', async () => {
  const { store, reads, clock, ask } = setup()
  ask(); reads[0].resolve(FAILED); await settle()
  assert.equal(store.of('owner').failed, true)
  ask(); reads[1].reject(new Error('offline')); await settle()
  assert.deepEqual([store.of('owner').failed, store.of('owner').reading], [true, false])
  ask(); reads[2].onPulls([pull(1)]); reads[2].resolve(WHOLE); await settle()
  ask(); assert.equal(reads.length, 3)
  ask({ refreshKey: 1 }); assert.equal(reads.length, 4)
  assert.deepEqual(numbers(store), [1], 'what was known stays in sight while it reads')
  reads[2].onPulls([]); assert.deepEqual(numbers(store), [1], 'an older read says nothing any more')
  reads[3].onPulls([pull(1)]); reads[3].resolve(WHOLE); await settle()
  clock.at += 3 * 60 * 1000
  ask({ refreshKey: 1 }); assert.equal(reads.length, 5)
})

test('another account never sees the merges of the one before it', async () => {
  const { store, reads, ask } = setup()
  ask(); reads[0].onPulls([pull(1)]); reads[0].resolve(WHOLE); await settle()
  assert.deepEqual(store.of('second').pulls, [])
  ask({ login: 'second' })
  assert.deepEqual(store.of('second').pulls, [])
  reads[0].onPulls([pull(1), pull(2)])
  assert.deepEqual(store.of('second').pulls, [])
})

test('a list that came only in part is shown as such and asked again; a cut one is whole enough to keep', async () => {
  const { store, reads, ask } = setup()
  ask(); reads[0].onPulls([pull(1)]); reads[0].resolve(FAILED); await settle()
  assert.deepEqual([numbers(store), store.of('owner').failed], [[1], true])
  ask(); assert.equal(reads.length, 2, 'not kept for three minutes')
  reads[1].onPulls([pull(1)]); reads[1].resolve({ failed: false, cut: true }); await settle()
  assert.deepEqual([store.of('owner').failed, store.of('owner').cut], [false, true])
  ask(); assert.equal(reads.length, 2)
})
