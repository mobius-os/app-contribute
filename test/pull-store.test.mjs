import assert from 'node:assert/strict'
import test from 'node:test'
import { pullSignature } from '../api.js'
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

// ---- What the owner did: a confirmed action shows at once and stays until GitHub's answers know of it.
const BEFORE = '2026-12-01T10:00:00Z', AFTER = '2026-12-01T10:05:00Z'
const merge = pr => (pr.state === 'MERGED' ? null : { state: 'MERGED' })
const toDraft = value => pr => (pr.isDraft === value ? null : { isDraft: value })
const assign = login => pr => ((pr.assignees?.nodes || []).some(user => user.login === login) ? null : { assignees: { nodes: [...(pr.assignees?.nodes || []), { login }] } })
const logins = pr => (pr.assignees?.nodes || []).map(user => user.login)
function storeAt() {
  const clock = { ms: Date.parse('2026-12-01T10:05:00Z') }
  const store = createPullStore({ now: () => clock.ms })
  store.take([pull(7)], store.issue())
  return { store, clock }
}

test('a confirmed action shows at once, tells its listeners once, and changes nothing else of the PR', () => {
  const { store } = storeAt(), moves = [], before = store.get(KEY)
  store.subscribe(keys => moves.push([[...keys], store.get(KEY).state]))
  assert.equal(store.settle(KEY, merge), store.get(KEY))
  assert.deepEqual(moves, [[[KEY], 'MERGED']], 'the listeners already read the new state')
  assert.deepEqual(store.get(KEY), { ...before, state: 'MERGED' }, 'its update time too stays what GitHub said, so the next probe finds it moved')
  assert.equal(before.state, 'OPEN', 'the copy a screen holds is never edited')
})

test('an action the PR already shows, or on a PR the app does not hold, changes nothing and tells nobody', () => {
  const { store } = storeAt(), moves = []
  store.take([pull(7, { state: 'MERGED', updatedAt: AFTER })], store.issue())
  const held = store.get(KEY)
  store.subscribe(keys => moves.push(keys))
  assert.equal(store.settle(KEY, merge), held)
  assert.equal(store.settle('owner/project#99', merge), undefined)
  assert.equal(store.get('owner/project#99'), undefined)
  assert.equal(moves.length, 0)
})

test('a read asked before the action keeps what it knows and never takes the action back', () => {
  const { store } = storeAt()
  const asked = store.issue()
  store.settle(KEY, assign('teammate'))
  store.take([pull(7, { title: 'Renamed before' })], asked)
  assert.equal(store.get(KEY).title, 'Renamed before')
  assert.deepEqual(logins(store.get(KEY)), ['teammate'])
})

test('GitHub answers the first reads after the action as if nothing happened: what the owner did stays, the rest of the answer counts', () => {
  const { store, clock } = storeAt(), moves = []
  store.settle(KEY, merge)
  store.subscribe(keys => moves.push([...keys]))
  const shown = store.get(KEY)
  store.take([pull(7)], store.issue())
  assert.equal(store.get(KEY), shown, 'the same PR: nothing is drawn again')
  assert.equal(moves.length, 0)
  clock.ms += 59000
  store.take([pull(7, { mergeable: 'UNKNOWN' })], store.issue())
  assert.deepEqual([store.get(KEY).state, store.get(KEY).mergeable], ['MERGED', 'UNKNOWN'])
})

test('after a minute GitHub is believed, even when it still does not know of the action', () => {
  const { store, clock } = storeAt()
  store.settle(KEY, merge)
  clock.ms += 60000
  store.take([pull(7)], store.issue())
  assert.equal(store.get(KEY).state, 'OPEN')
})

test('an answer updated since the action is believed at once, whatever it says', () => {
  const { store } = storeAt()
  store.settle(KEY, toDraft(true))
  store.take([pull(7, { isDraft: false, updatedAt: AFTER })], store.issue())
  assert.equal(store.get(KEY).isDraft, false, 'someone opened it again on GitHub')
  store.take([pull(7, { isDraft: true, updatedAt: '2026-12-01T10:06:00Z' })], store.issue())
  assert.equal(store.get(KEY).isDraft, true)
})

test('an answer that knows of the action is not followed back by one that does not: not gone, back, gone', () => {
  const { store } = storeAt(), states = []
  store.subscribe(() => states.push(store.get(KEY).state))
  store.settle(KEY, merge)
  store.take([pull(7, { state: 'MERGED', updatedAt: AFTER })], store.issue())
  store.take([pull(7)], store.issue()) // asked later, answered by a server that has not heard of the merge
  assert.equal(store.get(KEY).state, 'MERGED')
  // The same where GitHub's answer agrees under the update time the PR already had.
  store.settle(KEY, toDraft(true))
  store.take([pull(7, { state: 'MERGED', isDraft: true, updatedAt: AFTER })], store.issue())
  store.take([pull(7, { state: 'MERGED', isDraft: false, updatedAt: AFTER })], store.issue())
  assert.equal(store.get(KEY).isDraft, true)
  assert.deepEqual([...new Set(states)], ['MERGED'])
})

test('a PR that moved unseen before the action: an answer that old does not take the action back either', () => {
  const { store } = storeAt()
  const asked = store.issue()
  store.settle(KEY, merge)
  // Someone commented a minute before the merge, which the copy the owner acted on did not know.
  const commented = { title: 'Commented', updatedAt: '2026-12-01T10:04:00Z' }
  store.take([pull(7, commented)], asked)
  assert.deepEqual([store.get(KEY).state, store.get(KEY).title], ['MERGED', 'Commented'])
  store.take([pull(7, commented)], store.issue())
  assert.equal(store.get(KEY).state, 'MERGED')
})

test('two actions on one PR stand together, the later one last, and each for its own minute', () => {
  const { store, clock } = storeAt()
  store.settle(KEY, assign('teammate'))
  store.settle(KEY, toDraft(true))
  clock.ms += 40000
  store.settle(KEY, toDraft(false))
  store.take([pull(7, { isDraft: true })], store.issue())
  assert.deepEqual([logins(store.get(KEY)), store.get(KEY).isDraft], [['teammate'], false])
  clock.ms += 30000
  store.take([pull(7, { isDraft: true })], store.issue())
  assert.deepEqual([logins(store.get(KEY)), store.get(KEY).isDraft], [[], false], 'the first two are a minute old')
})

test('a saved copy takes an action too, and still goes with its account', () => {
  const store = createPullStore()
  store.take([pull(7)], SAVED)
  store.settle(KEY, merge)
  assert.equal(store.get(KEY).state, 'MERGED')
  store.forgetSaved()
  assert.equal(store.get(KEY), undefined)
})

// ---- GitHub's servers do not all learn of a change at once.
test('a later question answered from an older copy of the PR brings nothing back', () => {
  const { store } = storeAt()
  store.take([pull(7, { title: 'New title', updatedAt: AFTER })], store.issue())
  const [answered] = store.take([pull(7, { title: 'Old title', updatedAt: BEFORE })], store.issue())
  assert.equal(store.get(KEY).title, 'New title')
  assert.equal(answered, store.get(KEY))
})

test('a PR that stood above an older copy counts as read by that question, but a row with titles only does not say so', () => {
  const { store } = storeAt()
  store.take([pull(7, { updatedAt: AFTER })], store.issue())
  const asked = store.issue()
  store.take([pull(7, { updatedAt: BEFORE })], asked)
  assert.equal(store.issuedOf(KEY), asked)
  store.take([pull(7, { updatedAt: BEFORE, titlesOnly: true })], store.issue())
  assert.equal(store.issuedOf(KEY), asked)
})

test('a saved copy, a row with titles only and a PR with no update time never keep a read out', () => {
  const store = createPullStore()
  store.take([pull(7, { title: 'Saved', updatedAt: AFTER })], SAVED)
  store.take([pull(7, { title: 'Read' })], store.issue())
  assert.equal(store.get(KEY).title, 'Read')
  store.take([pull(8, { titlesOnly: true, updatedAt: AFTER })], store.issue())
  store.take([pull(8)], store.issue())
  assert.equal(store.get('owner/project#8').titlesOnly, undefined)
  store.take([pull(9, { updatedAt: undefined, title: 'First' })], store.issue())
  store.take([pull(9, { updatedAt: undefined, title: 'Second' })], store.issue())
  assert.equal(store.get('owner/project#9').title, 'Second')
})

test('GitHub still working out whether a PR merges is no news: its last word on the same commits stands, and on others nothing is claimed', () => {
  const store = createPullStore(), moves = []
  const working = extra => pull(7, { headRefOid: 'a', baseRefName: 'main', mergeable: 'UNKNOWN', ...extra })
  store.take([working()], store.issue())
  assert.equal(store.get(KEY).mergeable, 'UNKNOWN', 'nothing was known')
  store.take([working({ mergeable: 'CONFLICTING' })], store.issue())
  store.subscribe(() => moves.push(store.get(KEY).mergeable))
  store.take([working()], store.issue())
  assert.deepEqual(moves, [], 'no screen flickers')
  store.take([working({ headRefOid: 'b' })], store.issue())
  store.take([working({ headRefOid: 'b', mergeable: 'MERGEABLE' })], store.issue())
  store.take([working({ headRefOid: 'b', baseRefName: 'next' })], store.issue())
  assert.deepEqual(moves, ['UNKNOWN', 'MERGEABLE', 'UNKNOWN'], 'a push or another target branch leaves nothing to stand')
})

test('a PR GitHub is working out is asked about again soon for a minute, however long it stays so, and vouched for again only once GitHub knows', () => {
  let clock = 0
  const store = createPullStore({ now: () => clock }), known = pull(7, { mergeable: 'MERGEABLE' }), working = { ...known, mergeable: 'UNKNOWN' }
  const probed = pr => store.probed(KEY, pullSignature(pr), pullSignature, store.issue())
  const says = () => [store.isWorkingOut(KEY), store.asksAgainSoon([KEY])]
  store.take([known], store.issue())
  assert.deepEqual(says(), [false, false])
  probed(working)
  assert.deepEqual(says(), [true, true])
  clock += 59000; probed(working)
  assert.deepEqual(says(), [true, true])
  clock += 2000; probed(working); store.take([working], store.issue())
  assert.deepEqual(says(), [true, false], 'one that stays so does not keep the probe busy')
  probed({ ...known, mergeable: 'CONFLICTING' })
  assert.equal(store.isWorkingOut(KEY), true, 'the word held is not the one GitHub now has, so the read says it')
  store.take([{ ...known, mergeable: 'CONFLICTING' }], store.issue())
  assert.deepEqual(says(), [false, false])
  const before = store.issue()
  store.take([known], store.issue())
  store.probed(KEY, pullSignature(working), pullSignature, before)
  assert.equal(store.isWorkingOut(KEY), false, 'a probe asked before the last read says nothing')
})
