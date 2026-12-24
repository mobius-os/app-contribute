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

test('sameValue compares what is inside, and an absent field is not a null one', () => {
  assert.ok(sameValue({ a: [1, { b: null }] }, { a: [1, { b: null }] }))
  assert.ok(!sameValue({ a: null }, {}), 'a deleted fork (null) is not a field nobody asked for')
  assert.ok(!sameValue([1], { 0: 1 }))
  assert.ok(!sameValue({ a: 1, b: undefined }, { a: 1, c: undefined }))
})
