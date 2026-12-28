// The parts of a PR's page (pull-parts.js): which of them a change of the PR puts out of date, what is shown until the new answer is in,
// and what a Sync asks again.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createPullPage, moment } from '../pull-parts.js'
import { fullPull } from './fake-lists.mjs'

const PARTS = ['description:1', 'activity:1', 'threads:', 'related', 'reviewers', 'files:1', 'files:2', 'commits:', 'checks:1', `commit:${'c'.repeat(40)}`]
const TALK = ['description:1', 'activity:1', 'threads:', 'related', 'reviewers']
const pull = extra => fullPull('o/r', 7, extra)
const rollup = (state, counts) => ({ commits: { totalCount: 1, nodes: [{ commit: { statusCheckRollup: { state, contexts: { totalCount: 2, checkRunCountsByState: counts, statusContextCountsByState: [] } } } }] } })
const threads = (...resolved) => ({ reviewThreads: { pageInfo: {}, nodes: resolved.map(isResolved => ({ isResolved })) } })
const LATER = '2026-11-02T11:00:00Z', LATEST = '2026-11-02T12:00:00Z'

// A read whose answer the test gives when it wants to.
function held() {
  const read = { calls: 0, signals: [] }
  read.load = signal => { read.calls += 1; read.signals.push(signal); return new Promise((resolve, reject) => Object.assign(read, { answer: resolve, fail: reject })) }
  return read
}
async function readPage(pr, keys = PARTS) {
  const page = createPullPage()
  await Promise.all(keys.map(key => page.read(key, pr, async () => ({ from: pr.updatedAt }))))
  return page
}
const needed = (page, pr, options) => PARTS.filter(key => page.needs(key, pr, options))

test('a change of the PR puts out of date only the parts that depend on what moved', async () => {
  const page = await readPage(pull())
  const table = {
    'nothing moved': [pull({ title: 'Renamed in the list' }), []],
    'a comment': [pull({ updatedAt: LATER }), TALK],
    'a discussion resolved, which moves no update time': [pull(threads(false)), TALK],
    'a check that finished': [pull(rollup('FAILURE', [{ state: 'SUCCESS', count: 1 }, { state: 'FAILURE', count: 1 }])), ['commits:', 'checks:1']],
    'a push': [pull({ headRefOid: 'd'.repeat(40), updatedAt: LATER }), PARTS.slice(0, -1)],
    'a new base commit': [pull({ baseRefOid: 'd'.repeat(40) }), PARTS.slice(0, -1)],
    'another base branch': [pull({ baseRefName: 'release' }), PARTS.slice(0, -1)],
  }
  for (const [change, [pr, parts]] of Object.entries(table)) assert.deepEqual(needed(page, pr), parts, change)
})

test('a part says how it is out of date: of another version of the code, or of the same one', async () => {
  const page = await readPage(pull(), ['files:1', 'activity:1'])
  const pushed = pull({ headRefOid: 'd'.repeat(40), updatedAt: LATER }), commented = pull({ updatedAt: LATER })
  assert.deepEqual([page.age('files:1', pull()), page.age('activity:1', pull())], ['', ''])
  assert.deepEqual([page.age('files:1', commented), page.age('activity:1', commented)], ['', 'moved'])
  assert.deepEqual([page.age('files:1', pushed), page.age('activity:1', pushed)], ['other', 'other'])
  assert.equal(page.age('checks:1', pushed), '', 'a part that was never read is not an old one')
  page.again(['files:1'])
  assert.equal(page.age('files:1', pull()), 'asked', 'the owner asked for it again')
})

test('what is out of date stays until its new answer is in, and a failure takes its place', async () => {
  const page = await readPage(pull(), ['files:1', 'activity:1'])
  const pushed = pull({ headRefOid: 'd'.repeat(40), updatedAt: LATER })
  const files = held(), comments = held()
  const done = [page.read('files:1', pushed, files.load), page.read('activity:1', pushed, comments.load)]
  assert.deepEqual(page.entries()['files:1'].data, { from: pull().updatedAt }, 'the old files are still there')
  assert.equal(page.age('files:1', pushed), 'other', 'and say so')
  files.answer({ from: 'the push' })
  comments.fail(new Error('Could not load'))
  await Promise.all(done)
  assert.deepEqual([page.entries()['files:1'].data, page.age('files:1', pushed)], [{ from: 'the push' }, ''])
  const failed = page.entries()['activity:1']
  assert.deepEqual([failed.data, failed.error, failed.stale], [undefined, 'Could not load', false], 'an older answer is never left standing as the current one')
  assert.equal(page.needs('activity:1', pushed), false, 'a failure is not read again by itself')
  assert.equal(page.needs('activity:1', pull({ headRefOid: pushed.headRefOid, updatedAt: LATEST })), true, 'until the PR moves')
})

// The page as the screen does it: at every change it reads what it still needs (ui/PullRequestDetail.jsx).
function onScreen(page, key, pr, load) {
  const look = () => { if (page.needs(key, pr)) void page.read(key, pr, load) }
  const close = page.subscribe(look)
  look()
  return close
}
const settled = async () => { for (let turn = 0; turn < 20; turn += 1) await Promise.resolve() }
const down = async () => { throw new Error('Could not load') }

test('a read that only confirms and fails takes nothing away: it is tried once for each Sync, and says nothing', async () => {
  for (const [how, fails] of Object.entries({ 'no answer': down, 'an answer with only errors': async () => ({ items: [], errors: ['comments: down', 'reviews: down'] }) })) {
    const page = await readPage(pull(), ['activity:1'])
    let reads = 0
    const close = onScreen(page, 'activity:1', pull(), () => { reads += 1; return fails() })
    assert.equal(reads, 0, how)
    page.confirm(moment())
    await settled()
    assert.equal(reads, 1, how + ': one failure, one read')
    const entry = page.entries()['activity:1']
    assert.deepEqual([entry.data, entry.error, entry.failed, page.age('activity:1', pull())], [{ from: pull().updatedAt }, undefined, undefined, ''], how)
    page.confirm(moment())
    await settled()
    assert.equal(reads, 2, how + ': a later Sync asks again')
    close()
  }
})

test('a failed read of a part the owner asked for keeps this version\'s answer and says what failed, until a read gets it', async () => {
  const page = await readPage(pull(), ['checks:1'])
  const ask = async load => { page.again(['checks:1']); await page.read('checks:1', pull(), load); return page.entries()['checks:1'] }
  let entry = await ask(down)
  assert.deepEqual([entry.data, entry.failed, page.needs('checks:1', pull())], [{ from: pull().updatedAt }, ['Could not load'], false])
  entry = await ask(async () => ({ groups: [], errors: ['Commit statuses: down'] }))
  assert.deepEqual([entry.data, entry.failed], [{ from: pull().updatedAt }, ['Commit statuses: down']], 'half an answer does not take the place of a whole one')
  entry = await ask(async () => ({ groups: [], errors: [] }))
  assert.deepEqual([entry.data, entry.failed], [{ groups: [], errors: [] }, undefined])
  // A part that got only half: another half takes its place, a read that got nothing does not.
  await page.read('related', pull(), async () => ({ items: ['a'], errors: ['links: down'] }))
  page.again(['related'])
  await page.read('related', pull(), down)
  assert.deepEqual([page.entries().related.data.items, page.entries().related.failed], [['a'], ['Could not load']])
  page.again(['related'])
  await page.read('related', pull(), async () => ({ items: ['b'], errors: ['links: down'] }))
  assert.deepEqual([page.entries().related.data.items, page.entries().related.failed], [['b'], undefined])
})

test('a failed read never keeps an answer the PR has moved on from, also when the PR came back to it', async () => {
  const back = pull(threads(true, false)), page = await readPage(pull(threads(false, true)), ['threads:'])
  page.moved(pull(threads(true, true)))
  page.again(['threads:'])
  await page.read('threads:', back, down)
  assert.deepEqual([page.entries()['threads:'].data, page.entries()['threads:'].error], [undefined, 'Could not load'])
})

const lagging = () => { throw Object.assign(new Error('This PR changed. Sync before reviewing this version.'), { code: 'stale' }) }
test('an answer that lags behind a push is asked for again quietly, and the old one stays marked until the new one is in', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = await readPage(pull(), ['files:1']), pushed = pull({ headRefOid: 'd'.repeat(40), updatedAt: LATER })
  let tries = 0
  const close = onScreen(page, 'files:1', pushed, async () => { tries += 1; return tries === 1 ? lagging() : { from: 'the push' } })
  await settled()
  assert.deepEqual([tries, page.entries()['files:1'].data, page.age('files:1', pushed)], [1, { from: pull().updatedAt }, 'other'])
  t.mock.timers.tick(1499); await settled()
  assert.equal(tries, 1)
  t.mock.timers.tick(1); await settled()
  assert.deepEqual([tries, page.entries()['files:1'].data, page.entries()['files:1'].stale, page.age('files:1', pushed)], [2, { from: 'the push' }, undefined, ''])
  close()
})

test('an answer that keeps disagreeing is believed after two more tries, and holds the actions from the first', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = await readPage(pull(), ['description:1'])
  let tries = 0
  const close = onScreen(page, 'files:1', pull(), async () => { tries += 1; return lagging() })
  assert.equal(page.age('files:1', pull()), '')
  await settled()
  assert.equal(page.age('files:1', pull()), 'other', 'GitHub is known to say something else, though nothing is shown yet')
  for (const count of [2, 3]) { t.mock.timers.tick(1500); await settled(); assert.equal(tries, count) }
  assert.deepEqual([page.entries()['files:1'].stale, page.entries()['files:1'].error], [true, 'This PR changed. Sync before reviewing this version.'])
  t.mock.timers.tick(60000); await settled()
  assert.equal(tries, 3)
  // Nor does an answer that was this version's stay when GitHub says there is another.
  page.confirm(moment())
  const confirming = page.read('description:1', pull(), async () => lagging())
  for (const wait of [0, 1500, 1500]) { t.mock.timers.tick(wait); await settled() }
  await confirming
  assert.equal(page.entries()['description:1'].stale, true)
  close()
})

test('an answer older than the PR in hand is never shown as current: it is asked for again, and then it is a failure', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = await readPage(pull(), ['reviewers']), reviewed = pull({ updatedAt: LATER })
  let tries = 0, asOf = pull().updatedAt
  const answer = async () => { tries += 1; return { asOf } }
  const close = onScreen(page, 'reviewers', reviewed, answer)
  await settled()
  assert.deepEqual([tries, page.age('reviewers', reviewed)], [1, 'moved'], 'the code is the same, so nothing is held back for it')
  asOf = LATER
  t.mock.timers.tick(1500); await settled()
  assert.deepEqual([tries, page.entries().reviewers.data, page.age('reviewers', reviewed)], [2, { asOf: LATER }, ''])
  close()
  // GitHub goes on answering from the old copy.
  const again = pull({ updatedAt: LATEST }), closeAgain = onScreen(page, 'reviewers', again, answer)
  for (const wait of [0, 1500, 1500, 60000]) { t.mock.timers.tick(wait); await settled() }
  const { data, error, stale } = page.entries().reviewers
  assert.deepEqual([tries, data, error, stale], [5, undefined, 'GitHub answered with an older copy of this PR.', false])
  closeAgain()
})

test('what the owner asks for again is not answered by a read that began before they asked', async () => {
  const page = createPullPage(), before = held(), after = held(), reads = [before, after]
  const close = onScreen(page, 'reviewers', pull(), signal => reads.shift().load(signal))
  page.again(['reviewers'])
  assert.deepEqual([before.calls, after.calls], [1, 1])
  after.answer({ from: 'after' }); before.answer({ from: 'before' })
  await settled()
  assert.deepEqual([page.entries().reviewers.data, page.age('reviewers', pull())], [{ from: 'after' }, ''])
  close()
})

test('a read that is overtaken stops waiting at once, and one made ahead never tries again', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = createPullPage(), pushed = pull({ headRefOid: 'd'.repeat(40), updatedAt: LATER })
  let tries = 0, ended = false
  void page.read('files:1', pull(), async () => { tries += 1; return lagging() }).then(() => { ended = true })
  await settled()
  await page.read('files:1', pushed, async () => ({ from: 'the push' }))
  await settled()
  assert.equal(ended, true, 'without its wait')
  t.mock.timers.tick(60000); await settled()
  assert.equal(tries, 1)
  assert.deepEqual([page.entries()['files:1'].data, page.age('files:1', pushed)], [{ from: 'the push' }, ''])
  let ahead = 0
  await page.read('activity:1', pull(), async () => { ahead += 1; return lagging() }, { ahead: true })
  t.mock.timers.tick(60000); await settled()
  assert.deepEqual([ahead, page.entries()['activity:1']], [1, undefined])
})

test('a read that is never answered ends after a minute, for whoever joined it too, and can be tried again', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const page = createPullPage(), silent = held()
  const waiting = [page.read('threads:', pull(), silent.load), page.read('threads:', pull(), silent.load)]
  t.mock.timers.tick(59000); await settled()
  assert.equal(page.entries()['threads:'], undefined)
  t.mock.timers.tick(1000)
  await Promise.all(waiting)
  assert.deepEqual([silent.calls, silent.signals[0].aborted, page.entries()['threads:'].error], [1, true, 'No answer arrived within a minute.'])
  page.again(['threads:'])
  await page.read('threads:', pull(), async () => ({ threads: [] }))
  assert.deepEqual(page.entries()['threads:'].data, { threads: [] })
  silent.answer({ threads: ['late'] }); await settled()
  assert.deepEqual(page.entries()['threads:'].data, { threads: [] }, 'an answer after all changes nothing')
})

test('a PR that moves during a read: the answer for the older version never lands, whenever it comes', async () => {
  const page = createPullPage(), older = held(), newer = held()
  const first = page.read('activity:1', pull(), older.load)
  const second = page.read('activity:1', pull({ updatedAt: LATER }), newer.load)
  assert.equal(older.signals[0].aborted, true)
  newer.answer({ from: 'newer' })
  await second
  older.answer({ from: 'older' })
  await first
  assert.deepEqual(page.entries()['activity:1'].data, { from: 'newer' })
})

test('one read for one version: a second one joins it, also from another screen of the same PR', async () => {
  const page = createPullPage(), read = held()
  const reads = [page.read('files:1', pull(), read.load), page.read('files:1', pull({ updatedAt: LATER }), read.load)]
  assert.equal(read.calls, 1, 'a comment does not start the files again')
  read.answer({ files: [] })
  await Promise.all(reads)
  assert.deepEqual(page.entries()['files:1'].data, { files: [] })
})

test('a PR that comes back to what a part was read for (one discussion resolved, another opened) is still read again', async () => {
  const page = await readPage(pull(threads(false, true)), ['threads:', 'files:1'])
  const late = held()
  const reading = page.read('activity:1', pull(threads(false, true)), late.load)
  page.moved(pull(threads(true, true)))
  page.moved(pull(threads(true, false)))
  late.answer({ from: 'before' })
  await reading
  const back = pull(threads(true, false))
  assert.equal(page.needs('threads:', back), true)
  assert.equal(page.needs('activity:1', back), true, 'nor is an answer asked for before it moved')
  assert.equal(page.needs('files:1', back), false)
})

test('a part read for a newer PR than the one a list still holds is not read again for the older one', async () => {
  const page = await readPage(pull({ updatedAt: LATER, headRefOid: 'd'.repeat(40) }))
  page.moved(pull())
  assert.deepEqual(needed(page, pull()), [])
  assert.equal(page.age('files:1', pull()), 'other', 'though files of another head than the title says are never passed off as its own')
  assert.deepEqual(needed(page, pull({ updatedAt: LATER, headRefOid: 'd'.repeat(40) })), [], 'the list has caught up')
})

test('a Sync keeps every part and asks for each once more, but for a commit, which never changes', async () => {
  const page = await readPage(pull())
  let told = 0
  page.subscribe(() => { told += 1 })
  const pressed = moment()
  const since = page.read('related', pull({ updatedAt: LATER }), async () => ({ from: 'after the press' }))
  await since
  page.confirm(pressed)
  assert.equal(told, 2, 'a page on the screen hears of it')
  assert.equal(Object.keys(page.entries()).length, PARTS.length, 'nothing is thrown away')
  assert.deepEqual(needed(page, pull()), PARTS.filter(key => key !== 'related' && !key.startsWith('commit:')), 'what was read since the press needs no second read')
  assert.deepEqual(needed(page, pull(), { confirm: false }), [], 'and reads made ahead ask for none of it')
  assert.equal(page.age('activity:1', pull()), '', 'what only waits to be confirmed is this version\'s')
  await page.read('activity:1', pull(), async () => ({ from: 'the second look' }))
  assert.equal(page.needs('activity:1', pull()), false)
})

test('a read that began before the owner pressed Sync does not count as the answer to it', async () => {
  const page = createPullPage(), before = held(), after = held()
  const first = page.read('activity:1', pull(), before.load)
  page.confirm(moment())
  const second = page.read('activity:1', pull(), after.load)
  assert.equal(after.calls, 1)
  after.answer({ from: 'after' }); before.answer({ from: 'before' })
  await Promise.all([first, second])
  assert.deepEqual(page.entries()['activity:1'].data, { from: 'after' })
})
