import assert from 'node:assert/strict'
import test from 'node:test'
import { SAVED, createPullStore, sameValue } from '../pull-store.js'

const pull = (number, extra = {}) => ({ number, title: `Change ${number}`, state: 'OPEN', updatedAt: '2026-12-01T10:00:00Z', repository: { nameWithOwner: 'Owner/Project', viewerPermission: 'WRITE' }, labels: { nodes: [{ name: 'bug' }] }, ...extra })
const KEY = 'owner/project#7'

test('an older read that lands late never replaces what a newer read said', () => {
  const store = createPullStore(), moves = []
  store.subscribe(keys => moves.push([...keys]))
  const older = store.issue(), newer = store.issue()
  store.take([pull(7, { title: 'Newer' })], newer)
  const answered = store.take([pull(7, { title: 'Older' })], older)
  assert.equal(store.get(KEY).title, 'Newer')
  assert.equal(answered[0], store.get(KEY), 'the late reader is handed what the app holds now')
  assert.deepEqual(moves, [[KEY]], 'a late answer tells nobody anything')
})

test('an answer that says the same keeps the object held and tells nobody', () => {
  const store = createPullStore(), moves = []
  store.take([pull(7)], store.issue())
  const first = store.get(KEY)
  store.subscribe(keys => moves.push(keys))
  store.take([pull(7)], store.issue())
  // An exact read asks for mergedAt and the Desk marks a request: neither is a difference of the PR.
  store.take([pull(7, { mergedAt: null, reviewRequested: true })], store.issue())
  assert.equal(store.get(KEY), first)
  assert.equal(moves.length, 0)
  store.take([pull(7, { labels: { nodes: [{ name: 'feature' }] } })], store.issue())
  assert.notEqual(store.get(KEY), first)
  assert.equal(moves.length, 1)
})

test('a whole PR replaces a row that holds only its titles, even when the titles were asked for later', () => {
  const store = createPullStore()
  const whole = store.issue(), titles = store.issue()
  store.take([{ number: 7, title: 'Change 7', titlesOnly: true, repository: { nameWithOwner: 'Owner/Project' } }], titles)
  const [answered] = store.take([pull(7)], whole)
  assert.equal(answered.titlesOnly, undefined)
  assert.equal(store.get(KEY), answered)
})

test('the same answer still counts as the newest: a read asked before it stays out', () => {
  const store = createPullStore()
  store.take([pull(7, { title: 'Now' })], store.issue())
  const between = store.issue()
  store.take([pull(7, { title: 'Now' })], store.issue())
  store.take([pull(7, { title: 'Before' })], between)
  assert.equal(store.get(KEY).title, 'Now')
})

test('titles never replace a whole PR, and a whole PR replaces titles', () => {
  const store = createPullStore()
  store.take([pull(7, { titlesOnly: true })], store.issue())
  store.take([pull(7)], store.issue())
  store.take([pull(7, { titlesOnly: true, title: 'Light' })], store.issue())
  assert.equal(store.get(KEY).title, 'Change 7')
  assert.equal(store.get(KEY).titlesOnly, undefined)
})

test('one call tells every PR that moved, after all of them are in', () => {
  const store = createPullStore(), seen = []
  store.subscribe(keys => seen.push([...keys].map(key => store.get(key).title)))
  store.take([pull(7), pull(8)], store.issue())
  assert.deepEqual(seen, [['Change 7', 'Change 8']])
})

test('what only a saved copy said can be forgotten, what was read stays', () => {
  const store = createPullStore()
  store.take([pull(7), pull(8)], SAVED)
  store.take([pull(8, { title: 'Read' })], store.issue())
  store.forgetSaved()
  assert.equal(store.get(KEY), undefined)
  assert.equal(store.get('owner/project#8').title, 'Read')
})

test('of two saved copies the one that saw the later change stands, whichever is read last', () => {
  const store = createPullStore()
  store.take([pull(7, { title: 'Later', updatedAt: '2026-12-02T10:00:00Z' }), pull(8)], SAVED)
  store.take([pull(7, { title: 'Earlier' }), pull(8, { title: 'As late, saved with less' })], SAVED)
  assert.deepEqual([store.get(KEY).title, store.get('owner/project#8').title], ['Later', 'Change 8'])
  store.take([pull(7, { title: 'Latest', updatedAt: '2026-12-03T10:00:00Z' })], SAVED)
  assert.equal(store.get(KEY).title, 'Latest')
})

test('whoever finds a PR behind waits for the reads out for it, or only for the ones asked after a point', async () => {
  const store = createPullStore()
  assert.equal(store.landing([KEY]), null)
  let answer
  const issued = store.issue()
  store.reading([KEY], issued, new Promise(resolve => { answer = resolve }).then(() => store.take([pull(7, { title: 'Landed' })], issued)))
  assert.equal(store.landing(['owner/project#8']), null, 'another PR waits for nothing')
  assert.equal(store.landing([KEY], issued), null, 'a read asked before the point is not waited for')
  const waited = store.landing([KEY], issued - 1).then(() => store.get(KEY).title)
  answer()
  assert.equal(await waited, 'Landed', 'the wait ends with the answer in the store')
  assert.equal(store.landing([KEY]), null)
  store.reading([KEY], store.issue(), Promise.reject(new Error('offline')))
  await store.landing([KEY])
  assert.equal(store.landing([KEY]), null, 'a read that failed is over too')
})

test('sameValue compares what is inside, and an absent field is not a null one', () => {
  assert.ok(sameValue({ a: [1, { b: null }] }, { a: [1, { b: null }] }))
  assert.ok(!sameValue({ a: null }, {}), 'a deleted fork (null) is not a field nobody asked for')
  assert.ok(!sameValue([1], { 0: 1 }))
  assert.ok(!sameValue({ a: 1, b: undefined }, { a: 1, c: undefined }))
})
