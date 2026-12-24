// The light look at the ledger while the app is open: what it reads, what it concludes, how that is laid over the records shown,
// and that it never undoes something newer.
import assert from 'node:assert/strict'
import test from 'node:test'

import { withStoredRecord } from '../domain.js'
import { LEDGER_CHANGES, createLedgerLooks, recordsNotShown, uncheckedRecords, withLedgerChanges, workUnderWay } from '../ledger-changes.js'
import { createSyncHub } from '../refresh.js'
import { cacheFeed, forgetLedgerStamps, loadFullDiff, loadLedger, lookAtLedger } from '../storage.js'

const pathOf = id => `contributions/${id}.json`
const record = (id, extra = {}) => ({ id, type: 'pr', status: 'open', title: id, url: `https://github.com/o/r/pull/${id}`, updated_at: '2026-11-01T10:00:00Z', ...extra })
const shownAs = (rec, extra = {}) => ({ ...rec, path: pathOf(rec.id), ...extra })
const ids = records => records.map(rec => rec.id)

// The app's storage as the platform serves it: every write moves the file's stamp. `log` holds what was asked.
function openStorage(records = []) {
  const files = new Map(), log = { lists: [], reads: [] }
  let clock = 0
  const store = {
    files, log, answer: {}, failing: new Set(), saved: null, stamps: true,
    write(rec, name = `${rec.id}.json`) { clock += 1; files.set(name, { body: structuredClone(rec), at: `2026-11-13T09:00:00.${String(clock).padStart(6, '0')}Z` }) },
    remove(id) { files.delete(`${id}.json`) },
    quiet() { log.lists.length = 0; log.reads.length = 0 },
  }
  const storage = {
    get: async () => structuredClone(store.saved),
    set: async (path, value) => { store.saved = structuredClone(value) },
    listWithStatus: async (prefix, options = {}) => {
      log.lists.push(options.includeContent ? 'bodies' : 'names')
      return { complete: true, source: 'server', ...store.answer, entries: [...files].map(([name, { body, at }]) => ({ type: 'file', name, path: prefix + name,
        ...(store.stamps ? { size: JSON.stringify(body).length, modified_at: at } : {}), ...(options.includeContent ? { content: structuredClone(body) } : {}) })) }
    },
    getWithVersion: async path => {
      log.reads.push(path)
      await store.held
      if (store.failing.has(path)) throw new Error('read failed')
      return { value: structuredClone(files.get(path.slice('contributions/'.length))?.body ?? null), version: 'v' }
    },
  }
  store.storage = storage
  globalThis.window = { mobius: { online: true, storage } }
  records.forEach(rec => store.write(rec))
  return store
}
// The app opened on these records: its first pass has read them all, as an open does.
async function opened(records) {
  const store = openStorage(records)
  const { records: shown } = await loadLedger()
  store.quiet()
  return { store, shown }
}

// ---- What a look reads

test('looks at a ledger where nothing moved list names and stamps, read no body and say nothing', async () => {
  const { store, shown } = await opened([record('1'), record('2', { status: 'merged' })])
  for (let look = 0; look < 20; look += 1) assert.equal(await lookAtLedger(shown), null)
  assert.deepEqual([...new Set(store.log.lists)], ['names'])
  assert.deepEqual(store.log.reads, [])
})

test('one record written among 200 costs exactly one body', async () => {
  const { store, shown } = await opened(Array.from({ length: 200 }, (_, index) => record(`r${index}`)))
  store.write(record('r120', { title: 'Written by an agent' }))
  const found = await lookAtLedger(shown)
  assert.deepEqual(store.log.reads, [pathOf('r120')])
  assert.deepEqual(found.changed.map(rec => [rec.id, rec.title, rec.path]), [['r120', 'Written by an agent', pathOf('r120')]])
  assert.deepEqual([found.gone, found.whole], [[], true])
  found.remember()
  assert.equal(await lookAtLedger(shown), null)
  assert.equal(store.log.reads.length, 1)
})

test('a new file is a changed record, a deleted one is gone', async () => {
  const { store, shown } = await opened([record('1'), record('2')])
  store.write(record('staged', { status: 'prepared' })); store.remove('1')
  const found = await lookAtLedger(shown)
  assert.deepEqual([ids(found.changed), found.gone], [['staged'], [pathOf('1')]])
})

test('an incomplete listing, a cached one, no connection and a listing without stamps conclude nothing', async () => {
  const { store, shown } = await opened([record('1'), record('2')])
  store.write(record('staged', { status: 'prepared' })); store.remove('1')
  store.answer = { complete: false }; assert.equal(await lookAtLedger(shown), null, 'incomplete')
  store.answer = { source: 'cache' }; assert.equal(await lookAtLedger(shown), null, 'the runtime\'s own copy of the listing')
  store.answer = {}; window.mobius.online = false; assert.equal(await lookAtLedger(shown), null, 'offline')
  window.mobius.online = true; store.stamps = false; assert.equal(await lookAtLedger(shown), null, 'an older Möbius')
  assert.deepEqual(store.log.reads, [])
  store.stamps = true
  assert.deepEqual((await lookAtLedger(shown)).gone, [pathOf('1')], 'and a good listing says it after all')
})

test('before this visit has read the ledger itself, and on a runtime without fresh reads, no look is made', async () => {
  const store = openStorage([record('1')])
  const unread = await import('../storage.js?before-the-first-read')
  assert.equal(await unread.lookAtLedger([]), null)
  await loadLedger(); store.quiet()
  delete store.storage.getWithVersion
  store.write(record('1', { title: 'moved' }))
  assert.equal(await lookAtLedger([]), null)
  assert.deepEqual(store.log.lists, [])
})

test('a body that cannot be read is tried again at the next look, and the others land without it', async () => {
  const { store, shown } = await opened([record('1'), record('2')])
  store.write(record('1', { title: 'one' })); store.write(record('2', { title: 'two' }))
  store.failing.add(pathOf('1'))
  const found = await lookAtLedger(shown)
  assert.deepEqual([ids(found.changed), found.whole], [['2'], false])
  found.remember(); store.quiet(); store.failing.clear()
  const next = await lookAtLedger(shown)
  assert.deepEqual([ids(next.changed), next.whole, store.log.reads], [['1'], true, [pathOf('1')]])
})

test('an answer that was not shown is read again: only remember() takes the stamps', async () => {
  const { store, shown } = await opened([record('1')])
  store.write(record('1', { title: 'new' }))
  await lookAtLedger(shown)
  assert.deepEqual(ids((await lookAtLedger(shown)).changed), ['1'])
})

test('a job that rewrites the whole history is read a few files a look, the newest first', async () => {
  const history = Array.from({ length: 60 }, (_, index) => record(`old${index}`, { status: 'merged' }))
  const { store, shown } = await opened(history)
  history.forEach(rec => store.write({ ...rec, lifecycle: { v: 1 } }))
  store.write(record('staged', { status: 'prepared' }))
  const looks = []
  for (let found = await lookAtLedger(shown); found; found = await lookAtLedger(shown)) { looks.push(found.changed.length); if (looks.length === 1) assert.ok(ids(found.changed).includes('staged')); found.remember() }
  assert.deepEqual(looks, [24, 24, 13])
  assert.equal(store.log.reads.length, 61, 'each file once')
})

test('a legacy-named copy never speaks over the canonical file, and speaks again once that file is gone', async () => {
  const store = openStorage([record('twin', { title: 'canonical' })])
  store.write(record('twin', { title: 'legacy' }), 'twin.record.json')
  const { records: shown } = await loadLedger()
  store.write(record('twin', { title: 'legacy again' }), 'twin.record.json')
  const found = await lookAtLedger(shown)
  assert.deepEqual([found.changed, found.gone], [[], []])
  found.remember(); store.remove('twin')
  const next = await lookAtLedger(shown)
  assert.deepEqual(withLedgerChanges(shown, next).map(rec => [rec.title, rec.path]), [['legacy again', 'contributions/twin.record.json']])
})

test('a stack that comes to the desk brings its settled layers with it', async () => {
  const layer = (position, extra) => record(`layer${position}`, { status: 'merged', updated_at: '2026-01-01T10:00:00Z', plan: { stack: { id: 's', position, total: 2, base_branch: 'main' } }, ...extra })
  const { store } = await opened([layer(1), layer(2), record('other', { status: 'merged' })])
  store.write(layer(2, { status: 'prepared' }))
  const found = await lookAtLedger([])
  assert.deepEqual(ids(withLedgerChanges([], found)).sort(), ['layer1', 'layer2'])
  assert.deepEqual([...store.log.reads].sort(), [pathOf('layer1'), pathOf('layer2')])
})

test('the saved feed follows a look, so the next open does not read that file again', async () => {
  const { store, shown } = await opened([record('1', { status: 'merged' })])
  await cacheFeed(shown)
  store.write(record('1', { status: 'merged', title: 'touched by the job' }))
  const found = await lookAtLedger(shown)
  found.remember()
  await cacheFeed(withLedgerChanges(shown, found))
  store.quiet()
  assert.deepEqual((await loadLedger()).records.map(rec => rec.title), ['touched by the job'])
  assert.deepEqual(store.log.reads, [])
})

test('a record the app showed by itself is read once more, whatever its stamp says', async () => {
  const { store, shown } = await opened([record('1'), record('2')])
  forgetLedgerStamps(['1', 'unknown', '../bad'])
  const found = await lookAtLedger(shown)
  assert.deepEqual(store.log.reads, [pathOf('1')])
  assert.equal(withLedgerChanges(shown, found), shown, 'and changes nothing when the file says the same')
  found.remember()
  assert.equal(await lookAtLedger(shown), null)
})

// ---- Laying it over what is shown

test('a file written without moving updated_at is taken, and a status GitHub moved ahead stays', () => {
  const stored = record('1', { autopilot: { enabled: true, state: 'responding' } })
  const merged = shownAs(record('1'), { status: 'merged' })
  assert.deepEqual(withStoredRecord(merged, shownAs(stored)), shownAs(stored, { status: 'merged' }), 'Autopilot\'s new state, still merged')
  assert.deepEqual(withStoredRecord(shownAs(record('1'), { status: 'draft' }), shownAs(stored)).status, 'draft')
  assert.equal(withStoredRecord(merged, shownAs(record('1'))), merged, 'the same file gives the same object')
})

test('merged never reads open again for the same PR; another live status gives way once the file is written anew', () => {
  const later = { updated_at: '2026-11-02T10:00:00Z' }
  const over = (shown, stored) => withStoredRecord(shownAs(record('1'), shown), shownAs(record('1', stored))).status
  assert.equal(over({ status: 'merged' }, { status: 'draft', ...later }), 'merged')
  assert.equal(over({ status: 'closed' }, { status: 'open' }), 'closed')
  assert.equal(over({ status: 'closed' }, { status: 'open', ...later }), 'open', 'reopened, and the job wrote it down')
  assert.equal(over({ status: 'merged' }, { status: 'prepared', ...later }), 'prepared', 'an update prepared for it is news')
  assert.equal(over({ status: 'merged' }, { status: 'open', url: 'https://github.com/o/r/pull/99', ...later }), 'open', 'another PR')
  assert.equal(over({ status: 'open' }, { status: 'landing' }), 'landing', 'a claim is the platform\'s own word')
})

test('a changed record is replaced in place, a new one joins, a gone one leaves, and the others keep their objects', () => {
  const shown = [record('1'), record('2'), record('3')].map(rec => shownAs(rec))
  const next = withLedgerChanges(shown, { changed: [shownAs(record('new', { status: 'prepared' })), shownAs(record('2', { title: 'renamed' }))], gone: [pathOf('1')] })
  assert.deepEqual(next.map(rec => rec.title), ['renamed', '3', 'new'])
  assert.equal(next[1], shown[2])
  assert.equal(withLedgerChanges(shown, { changed: [shownAs(record('2'))], gone: [pathOf('unknown')] }), shown, 'nothing on screen changed: the very same list')
})

test('settled history joins only when it belongs to the desk, and a record that settles while it is shown stays', () => {
  const at = days => new Date(Date.now() - days * 86400000).toISOString()
  const shown = [...Array.from({ length: 24 }, (_, index) => record(`recent${index}`, { status: 'merged', updated_at: at(10 + index) })), record('mine')].map(rec => shownAs(rec))
  const old = shownAs(record('ancient', { status: 'merged', updated_at: at(200) }))
  assert.equal(withLedgerChanges(shown, { changed: [old], gone: [] }), shown, 'old history a job touched is not dragged in')
  assert.equal(withLedgerChanges(shown, { changed: [old], gone: [] }, { everything: true }).length, 26, 'unless the whole history is on screen')
  const merged = shownAs(record('elsewhere', { status: 'merged', updated_at: at(0) }))
  assert.ok(withLedgerChanges(shown, { changed: [merged], gone: [] }).includes(merged), 'one that merged this week belongs to it')
  const settled = withLedgerChanges(shown, { changed: [shownAs(record('mine', { status: 'closed', updated_at: at(300) }))], gone: [] })
  assert.equal(settled.at(-1).status, 'closed')
})

test('only prepared records whose reviewed version is new to the screen are without a source check', () => {
  const prepared = (id, head) => record(id, { status: 'prepared', plan: { head_sha: head } })
  const shown = [prepared('same', 'a'), prepared('restaged', 'a'), record('sent', { plan: { head_sha: 'a' } })]
  assert.deepEqual(uncheckedRecords(shown, [prepared('same', 'a'), prepared('restaged', 'b'), prepared('new', 'a'), prepared('sent', 'a'), record('open')]), ['restaged', 'new', 'sent'])
})

test('agent runs and sends under way are named, so a start and an end can be told', () => {
  const run = state => ({ key: 'app:x', record: { k: 2 }, rows: [{ state }] })
  assert.equal(workUnderWay({ projectRuns: [run('STOPPED')], records: [record('1')] }), '')
  assert.equal(workUnderWay({ projectRuns: [run('SENDING')] }), workUnderWay({ projectRuns: [run('RUNNING')] }), 'one run is one piece of work')
  assert.deepEqual(workUnderWay({ projectRuns: [run('RUNNING')], chats: [{ repo: 'O/r', number: 7 }, { repo: 'o/r', number: 7 }],
    records: [record('a', { status: 'submitting' }), record('b', { autopilot: { enabled: true, state: 'responding' } })] }).split('|'), ['chat o/r#7', 'run app:x 2', 'send a', 'send b'])
})

// ---- The order

// The app in small: records on screen, the hub's fact and the looks, as index.jsx and ui/useLedgerChanges.js join them.
async function app(records) {
  const { store, shown } = await opened(records)
  const state = { store, records: shown, shows: [] }
  let show
  const hub = createSyncHub({ host: { mobius: { onVisibilityChange: listener => { show = listener; listener(true); return () => {} } } } })
  hub.start()
  const looks = createLedgerLooks({ hub, shown: () => state.records })
  const put = next => { looks.outdated(); state.records = next; state.shows.push(next.map(rec => rec.title)) }
  hub.fact(LEDGER_CHANGES, {
    read: () => looks.take(() => lookAtLedger(state.records)),
    apply: found => { if (!found) return; found.remember(); const next = withLedgerChanges(state.records, found, { everything: true }); if (next !== state.records) put(next) },
  })
  return Object.assign(state, { hub, looks, put, look: () => hub.changed(LEDGER_CHANGES),
    act: rec => { looks.outdated([rec.id]); put(state.records.map(old => (old.id === rec.id ? shownAs(rec) : old))) }, close: () => show(false) })
}
const hold = store => { let release; store.held = new Promise(resolve => { release = () => { store.held = null; resolve() } }); return release }
const turn = () => new Promise(resolve => setTimeout(resolve, 5))

test('a look that began before the owner acted never lands over the result, and is made again', async t => {
  const state = await app([record('1', { status: 'prepared', title: 'prepared' })])
  t.after(state.close)
  state.store.write(record('1', { status: 'prepared', title: 'prepared, touched' }))
  const release = hold(state.store)
  const looking = state.look()
  await turn()
  // The Send is answered while the look still holds the body from before it. The platform moved neither time, as with Autopilot's state.
  const sent = record('1', { title: 'sent' })
  state.act(sent)
  state.store.storage.getWithVersion = async () => ({ value: structuredClone(state.store.files.get('1.json').body), version: 'v' })
  state.store.write(sent)
  release()
  await looking
  assert.deepEqual(state.shows, [['sent']], 'the older body was never shown')
  assert.equal(await lookAtLedger(state.records), null, 'and the look that followed read what the Send wrote')
})

test('no look begins during a pass of the whole ledger, and one asked for meanwhile is made as it ends', async t => {
  const state = await app([record('1')])
  t.after(state.close)
  await state.looks.alone(async () => {
    state.store.write(record('staged', { status: 'prepared' }))
    await state.look()
    assert.deepEqual([state.store.log.lists, state.shows], [[], []])
  })
  await turn()
  assert.deepEqual(state.store.log.lists, [], 'a cadence that came due meanwhile is served by the pass itself')
  await state.looks.alone(async () => { await state.looks.ask() })
  await turn()
  assert.deepEqual(state.shows, [['1', 'staged']])
})

test('a look already out lands before the pass reads, and one that takes too long gives way to it', async t => {
  const state = await app([record('1')])
  t.after(state.close)
  state.store.write(record('staged', { status: 'prepared' }))
  void state.look()
  await state.looks.alone(async () => { assert.deepEqual(state.shows, [['1', 'staged']]) })
  await turn()
  state.store.write(record('late', { status: 'prepared' }))
  const release = hold(state.store)
  void state.look()
  await turn()
  await state.looks.alone(async () => { release(); await turn(); assert.equal(state.shows.length, 1, 'the slow look was dropped, not shown in the middle of the pass') })
  await turn()
  assert.deepEqual(state.shows.at(-1), ['1', 'staged', 'late'])
})

test('what a pass read and did not show is not lost: the look after it brings it', async t => {
  const state = await app([record('1')])
  t.after(state.close)
  // Autopilot's state moved without updated_at, and a new file came: this pass keeps the shown record and shows nothing new.
  state.store.write(record('1', { autopilot: { enabled: true, state: 'responding' } }))
  state.store.write(record('2'))
  await state.looks.alone(() => loadLedger())
  assert.deepEqual(state.shows, [])
  await turn()
  assert.deepEqual(state.records.map(rec => [rec.id, rec.autopilot?.state]), [['1', 'responding'], ['2', undefined]])
})

test('a pass counts as read what it showed, a status GitHub laid over it included', () => {
  const read = [record('1'), record('2'), record('3')].map(rec => shownAs(rec))
  assert.deepEqual(recordsNotShown([read[0], { ...read[1], status: 'merged' }], read), ['3'])
})

// ---- The files of a record that changed

test('a changed record never shows the diff of its earlier version', async () => {
  const digest = async text => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toString('hex')
  const reads = []
  globalThis.window = { mobius: { storage: { getText: async () => 'old diff', getWithVersion: async (path, kind) => { reads.push([path, kind]); return { value: 'new diff', version: 'v' } } } } }
  assert.equal(await loadFullDiff({ id: 'x', plan: { diff_sha256: await digest('old diff') } }), 'old diff')
  assert.deepEqual(reads, [], 'the instant copy is the plan\'s own')
  assert.equal(await loadFullDiff({ id: 'x', plan: { diff_sha256: await digest('new diff') } }), 'new diff')
  assert.deepEqual(reads, [['contributions/x.diff', 'text']])
})
