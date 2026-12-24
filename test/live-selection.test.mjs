import assert from 'node:assert/strict'
import test from 'node:test'
import { liveSelection } from '../collaboration.js'
import { createPullStore } from '../pull-store.js'

const pr = (number, head, base, extra = {}) => ({ number, headRefOid: head, baseRefOid: base, baseRefName: 'main', isDraft: false, state: 'OPEN', repository: { nameWithOwner: 'team/repo' }, ...extra })
function github(current) {
  return async (_url, options) => {
    const query = JSON.parse(options.body).query
    const number = Number(query.match(/pullRequest\(number:(\d+)\)/)[1])
    return new Response(JSON.stringify({ data: { repository: { pullRequest: current[number] } } }))
  }
}

test('an unchanged PR follows its moved target branch instead of failing the launch', async t => {
  t.mock.method(globalThis, 'fetch', github({ 7: pr(7, 'head-a', 'base-new') }))
  const [rebound] = await liveSelection('token', [pr(7, 'head-a', 'base-old')])
  assert.equal(rebound.headRefOid, 'head-a')
  assert.equal(rebound.baseRefOid, 'base-new')
})

test('changed code or draft state is never silently accepted', async t => {
  t.mock.method(globalThis, 'fetch', github({ 7: pr(7, 'head-b', 'base-new'), 8: pr(8, 'head-c', 'base-new', { isDraft: true }) }))
  await assert.rejects(liveSelection('token', [pr(7, 'head-a', 'base-old')]), error => error.code === 'changed' && /#7 changed/.test(error.message))
  await assert.rejects(liveSelection('token', [pr(8, 'head-c', 'base-old')]), error => error.code === 'changed')
})

test('retargeting an unchanged head requires new consent, unlike a same-target tip advance', async t => {
  t.mock.method(globalThis, 'fetch', github({ 7: pr(7, 'head-a', 'base-new', { baseRefName: 'release', baseRef: { target: { oid: 'tip-new' } } }) }))
  await assert.rejects(liveSelection('token', [pr(7, 'head-a', 'base-old')]), error => error.code === 'changed')
})

test('the same target may advance its live tip without replacing the selected code', async t => {
  t.mock.method(globalThis, 'fetch', github({ 7: pr(7, 'head-a', 'comparison-new', { baseRef: { target: { oid: 'tip-new' } } }) }))
  const [rebound] = await liveSelection('token', [pr(7, 'head-a', 'comparison-old', { baseRef: { target: { oid: 'tip-old' } } })])
  assert.equal(rebound.baseRefName, 'main')
  assert.equal(rebound.baseRef.target.oid, 'tip-new')
  assert.equal(rebound.headRefOid, 'head-a')
})

test('what the check just before an action read is what every screen shows, a refused PR too', async t => {
  t.mock.method(globalThis, 'fetch', github({ 7: pr(7, 'head-b', 'base', { title: 'Pushed to since', updatedAt: '2026-12-01T10:01:00Z' }) }))
  const store = createPullStore()
  store.take([pr(7, 'head-a', 'base', { title: 'As listed', updatedAt: '2026-12-01T10:00:00Z' })], store.issue())
  await assert.rejects(liveSelection('token', [store.get('team/repo#7')], store), error => error.code === 'changed')
  assert.equal(store.get('team/repo#7').title, 'Pushed to since')
})

test('a second action just after the first is not refused because GitHub has not heard of the first yet', async t => {
  const before = pr(7, 'head-a', 'base', { updatedAt: '2026-12-01T10:00:00Z' })
  t.mock.method(globalThis, 'fetch', github({ 7: before }))
  const store = createPullStore()
  store.take([before], store.issue())
  const draft = store.settle('team/repo#7', () => ({ isDraft: true }))
  await liveSelection('token', [draft], store)
  await assert.rejects(liveSelection('token', [draft]), error => error.code === 'changed')
})
