// The Desk's rows: which PRs GitHub's search named, shown from the one copy of each the app holds.
import assert from 'node:assert/strict'
import test from 'node:test'

import { createDeskPulls } from '../desk-pulls.js'
import { fetchIncomingReviews } from '../list-reads.js'
import { standingFor } from '../pr-standing.js'
import { SAVED, createPullStore } from '../pull-store.js'
import { asRequested } from '../pull-view.js'
import { reviewedPulls } from '../review-list.js'
import { createRepositoryLists } from '../repository-lists.js'
import { fullPull } from './fake-lists.mjs'

const own = (number, extra = {}) => fullPull('o/r', number, { author: { login: 'owner' }, ...extra })
const asks = (number, extra = {}) => asRequested(fullPull('o/r', number, extra))
function desk(rows) {
  const store = createPullStore(), pulls = createDeskPulls(store)
  store.take(rows, store.issue())
  pulls.list(rows)
  let drawn = 0
  const stop = pulls.subscribe(() => { const before = shown; shown = pulls.rows(); if (shown !== before) drawn += 1 })
  let shown = pulls.rows()
  return { store, pulls, stop, drawn: () => drawn, read: rows => store.take(rows, store.issue()) }
}
const titles = pulls => pulls.rows().map(pr => pr.title)

test('what any screen reads of a PR is its row on the Desk, and what is read of another PR leaves the very same rows', () => {
  const { pulls, read, drawn } = desk([asks(1), own(2)])
  const before = pulls.rows()
  read([fullPull('o/r', 9), fullPull('o/r', 1), own(2)])
  assert.equal(pulls.rows(), before, 'a PR of another list, and the same answers again')
  assert.equal(drawn(), 0)
  read([own(2, { title: 'Renamed' })])
  assert.deepEqual(titles(pulls), ['Change 1', 'Renamed'])
  assert.equal(pulls.rows()[0], before[0], 'the row that did not move is the row it was')
  assert.equal(drawn(), 1)
})

test('a request keeps one flagged copy per PR, so its decision is worked out once however often the rows are read', () => {
  const { store, pulls, read } = desk([asks(1)])
  const [row] = pulls.rows()
  assert.equal(row.reviewRequested, true)
  assert.equal(row, asRequested(store.get('o/r#1')), 'the repository\'s list flags the same copy')
  const facts = { login: 'owner', runs: [], chats: [], responses: [] }
  const decision = standingFor({ pr: row, ...facts })
  read([fullPull('o/r', 5)])
  assert.equal(standingFor({ pr: pulls.rows()[0], ...facts }), decision)
  assert.equal(store.get('o/r#1').reviewRequested, undefined, 'whether it asks for a review is said by the Desk\'s search, not by the PR')
})

test('a PR known to be merged or closed is no row, whoever read it, and Agent runs says so in the same moment', () => {
  const { store, pulls, read } = desk([own(1), own(2)])
  const seen = []
  store.subscribe(() => seen.push([pulls.rows().map(pr => pr.number), reviewedPulls(['o/r#1'], { store, saved: new Map(), notes: new Map() }).get('o/r#1').state]))
  read([own(1, { state: 'MERGED' })])
  assert.deepEqual(seen, [[[2], 'MERGED']])
  pulls.list([own(1), own(2)]) // GitHub's search goes on naming it for a while
  assert.deepEqual(pulls.rows().map(pr => pr.number), [2])
})

test('a submitted review takes only its own PR out of the review requests', () => {
  const other = asRequested(fullPull('o/other', 9))
  const { pulls } = desk([asks(7), asks(8), other])
  const rows = pulls.rows()
  pulls.settle('O/R', 7)
  assert.deepEqual(pulls.rows().map(row => !!row.reviewRequested), [false, true, true])
  assert.equal(pulls.rows()[0].title, 'Change 7', 'the PR stays listed, as GitHub still counts it as involving the owner')
  assert.equal(pulls.rows()[1], rows[1], 'other rows are untouched')
  assert.equal(rows[0].reviewRequested, true, 'the list it was given is not changed')
})

// GitHub answering the search with `involved` and exact reads with `exact`; `asked` lists the PRs read exactly.
const github = ({ involved, exact }, asked) => async (url, options) => {
  const { query } = JSON.parse(options.body)
  const reads = [...query.matchAll(/(p\d+):repository\(owner:"([^"]+)",name:"([^"]+)"\) \{ pullRequest\(number:(\d+)\)/g)]
  asked.push(...reads.map(([, , owner, name, number]) => `${owner}/${name}#${number}`))
  return Response.json({ data: reads.length ? Object.fromEntries(reads.map(([, alias, , , number]) => [alias, { pullRequest: exact.find(pr => pr.number === Number(number)) || null }]))
    : { requested: { nodes: [] }, involved: { nodes: involved } } })
}

test('an own PR the search no longer names is read once to know what became of it; one already known to be over is not', async t => {
  const asked = []
  const { store, pulls, read } = desk([own(1), own(2), own(3)])
  t.mock.method(globalThis, 'fetch', github({ involved: [own(2)], exact: [own(1, { state: 'MERGED' })] }, asked))
  read([own(3, { state: 'CLOSED' })])
  const rows = await fetchIncomingReviews('token', store, { own: () => pulls.rows() })
  assert.deepEqual(asked, ['o/r#1'])
  assert.equal(store.get('o/r#1').state, 'MERGED', 'every screen that shows it says so')
  pulls.list(rows)
  assert.deepEqual(pulls.rows().map(pr => pr.number), [2])
})

test('a read of the requests that finds a PR moved waits for the exact read already out for it, unless the owner asked', async t => {
  const now = own(1, { title: 'Moved', updatedAt: '2026-11-14T00:00:00Z' }), asked = []
  t.mock.method(globalThis, 'fetch', github({ involved: [now], exact: [now] }, asked))
  const reading = async fresh => {
    const { store } = desk([own(1)])
    const issued = store.issue()
    store.reading(['o/r#1'], issued, new Promise(resolve => setTimeout(resolve, 20)).then(() => store.take([now], issued)))
    const [row] = await fetchIncomingReviews('token', store, { fresh })
    assert.equal(row.title, 'Moved')
    return asked.splice(0)
  }
  assert.deepEqual(await reading(false), [])
  assert.deepEqual(await reading(true), ['o/r#1'], 'Sync never waits for a read that began before it')
})

test('a PR read while the search was out is newer than what the search says of it, and is not read again', async t => {
  const asked = [], { store } = desk([own(1)])
  const answer = github({ involved: [own(1, { updatedAt: '2026-11-14T00:00:00Z' })], exact: [] }, asked)
  t.mock.method(globalThis, 'fetch', async (...request) => {
    store.take([own(1, { title: 'Moved again', updatedAt: '2026-11-15T00:00:00Z' })], store.issue())
    return answer(...request)
  })
  const [row] = await fetchIncomingReviews('token', store)
  assert.deepEqual([row.title, asked], ['Moved again', []])
})

test('the last visit\'s copies never take a PR back: the one that saw GitHub\'s later change stands, and any read of this visit is newer', () => {
  const store = createPullStore(), pulls = createDeskPulls(store), lists = createRepositoryLists({ pulls: store })
  const copy = (title, updatedAt) => fullPull('o/r', 1, { title, updatedAt })
  const list = pr => [{ repo: 'o/r', syncedAt: '2026-11-12T07:00:00Z', openedAt: '', total: 1, hasNextPage: false, endCursor: null, pulls: [pr] }]
  store.take([copy('Saved last', '2026-11-03T10:00:00Z')], SAVED)
  pulls.list([copy('Saved last')])
  lists.restore(list(copy('Saved earlier', '2026-11-02T10:00:00Z')))
  assert.deepEqual([titles(pulls), lists.entry('o/r').view.rows.get('o/r#1').pr.title], [['Saved last'], 'Saved last'])
  store.take([copy('Read now', '2026-11-04T10:00:00Z')], store.issue())
  assert.deepEqual([titles(pulls), lists.entry('o/r').view.rows.get('o/r#1').pr.title], [['Read now'], 'Read now'])
})

test('another account\'s saved PRs go with its lists, and what this visit read stays', () => {
  const store = createPullStore(), pulls = createDeskPulls(store), lists = createRepositoryLists({ pulls: store })
  lists.restore([{ repo: 'o/r', syncedAt: '2026-11-12T07:00:00Z', openedAt: '', total: 2, hasNextPage: false, endCursor: null, pulls: [own(1), own(2)] }])
  store.take([own(2, { title: 'Read by this account' })], store.issue())
  lists.forgetRestored()
  pulls.list([own(1), own(2)])
  assert.deepEqual(titles(pulls), ['Read by this account'])
  assert.equal(lists.entry('o/r').listed, false)
})

// ---- What the owner just did, which GitHub's search learns of some seconds later.
test('a request the owner answered stays answered while the search still names it, for at most a minute, and a new one shows', () => {
  let clock = 0
  const store = createPullStore(), pulls = createDeskPulls(store, { now: () => clock })
  const requested = () => pulls.rows().filter(pr => pr.reviewRequested).map(pr => pr.number)
  store.take([fullPull('o/r', 7), fullPull('o/r', 8)], store.issue())
  pulls.list([asks(7), asks(8)])
  pulls.settle('O/R', 7)
  assert.deepEqual(requested(), [8])
  clock += 59000
  pulls.list([asks(7), asks(8)])
  assert.deepEqual(requested(), [8], 'the search has not caught up')
  // It has: a request from now on is a new one.
  pulls.list([fullPull('o/r', 7), asks(8)])
  pulls.list([asks(7), asks(8)])
  assert.deepEqual(requested(), [7, 8])
  pulls.settle('o/r', 8)
  clock += 60000
  pulls.list([asks(7), asks(8)])
  assert.deepEqual(requested(), [7, 8], 'after a minute the search is believed')
})

test('a PR the owner sent is listed as soon as it is read, stands where the search will name it, and does not come and go', () => {
  const { store, pulls } = desk([asks(1), own(2)])
  const seen = ['1,2']
  pulls.subscribe(() => { const now = pulls.rows().map(pr => pr.number).join(); if (now !== seen.at(-1)) seen.push(now) })
  const ref = { repo: 'O/r', number: 9 }
  pulls.add([ref])
  assert.deepEqual([pulls.rows().length, pulls.unread()], [2, [ref]], 'no read has brought it, so it is watched for')
  assert.equal(pulls.unread(), pulls.unread(), 'the same list until it changes')
  store.take([own(9)], store.issue())
  assert.deepEqual([pulls.unread(), seen], [[], ['1,2', '1,9,2']])
  pulls.list([asks(1), own(2)]) // GitHub's search does not name it yet
  pulls.list([asks(1), own(9), own(2)])
  pulls.add([{ repo: 'o/r', number: 2 }]) // an update sent to one that is listed
  assert.deepEqual(seen, ['1,2', '1,9,2'])
  // Once the search has named it, the search says when it goes; one that merged before that is no row either.
  pulls.list([asks(1), own(2)])
  pulls.add([{ repo: 'o/r', number: 10 }])
  store.take([own(10, { state: 'MERGED' })], store.issue())
  assert.deepEqual(seen, ['1,2', '1,9,2', '1,2'])
  pulls.clear()
  assert.deepEqual([pulls.rows(), pulls.unread()], [[], []])
})
