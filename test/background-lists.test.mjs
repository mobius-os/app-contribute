// What is read in the background and in what order: pinned, active, then the quiet ones that have open PRs.
import assert from 'node:assert/strict'
import test, { afterEach, mock } from 'node:test'

import { newWanted, probePinned, pulseRefs, readListPass } from '../background-lists.js'
import { createRepositoryLists } from '../repository-lists.js'
import { pullsInView } from '../pull-view.js'
import { SYNC_POLICY, createSyncHub } from '../refresh.js'
import { fullPull, installGithub } from './fake-lists.mjs'

let github
afterEach(() => { github?.restore(); github = null })
const many = (repo, count) => Array.from({ length: count }, (_, index) => fullPull(repo, index + 1))
const tiers = (pinned = [], active = [], quiet = []) => ({ pinned, active, quiet })
// What a pass is asked to do besides its own work, as `moved` (repositories), `probed` and `syncing`.
const asked = ({ moved = [], probed = false, syncing = false } = {}) => Object.assign(newWanted(), { moved: new Set(moved), probed, syncing })
const run = (lists, { moved, probed, syncing, wanted = asked({ moved, probed, syncing }), ...extra }) => readListPass({ lists, token: 't', paused: () => false, wanted, ...extra })
const readOf = call => call.repos[0]

test('the pinned repositories are read first, then the active ones, then the quiet ones with open PRs, three at a time at most', async () => {
  let inFlight = 0, most = 0
  github = installGithub({ 'o/pinned': many('o/pinned', 2), 'o/active': many('o/active', 1), 'o/idle': [], 'o/other': many('o/other', 4), 'o/b': many('o/b', 1), 'o/c': many('o/c', 1) }, {
    hold: async () => { most = Math.max(most, ++inFlight); await new Promise(resolve => setTimeout(resolve, 2)); inFlight -= 1 } })
  const lists = createRepositoryLists()
  await run(lists, { tiers: tiers(['o/pinned'], ['o/active', 'o/b', 'o/c'], ['o/idle', 'o/other']) })
  const titles = github.calls.filter(call => call.name === 'ContributeListTitles').map(readOf)
  assert.deepEqual(titles, ['o/pinned', 'o/active', 'o/b', 'o/c', 'o/other'], 'in tier order')
  assert.equal(github.calls.filter(call => call.name === 'ContributeOpenCounts').length, 1, 'the quiet repositories are counted with one question')
  assert.equal(github.calls.some(call => call.repos[0] === 'o/idle' && /Titles|Pull/.test(call.name)), false, 'a quiet repository with nothing open is not read')
  assert.equal(most, 3, 'three lists at a time: each of these lists is one group of details')
  assert.deepEqual(['o/pinned', 'o/active', 'o/other'].map(repo => lists.entry(repo).sessionRead), [true, true, true])
  assert.equal(lists.entry('o/idle').listed, true, 'the one with nothing open shows its empty list without a read')
})

test('a list already read this visit is not read again, and nothing is asked twice', async () => {
  github = installGithub({ 'o/a': many('o/a', 1), 'o/q': [] })
  const lists = createRepositoryLists(), counted = new Set()
  await run(lists, { tiers: tiers(['o/a'], [], ['o/q']), counted })
  const asked = github.calls.length
  await run(lists, { tiers: tiers(['o/a'], [], ['o/q']), counted })
  assert.equal(github.calls.length, asked)
})

test('a list from the last visit is brought up to date from what moved, and one with nothing yet starts by its titles', async () => {
  github = installGithub({ 'o/old': many('o/old', 2), 'o/new': many('o/new', 2) })
  const lists = createRepositoryLists()
  lists.restore([{ repo: 'o/old', syncedAt: '2026-11-12T07:00:00Z', openedAt: '', total: 2, hasNextPage: false, endCursor: null, pulls: many('o/old', 2) }])
  await run(lists, { tiers: tiers(['o/old', 'o/new']) })
  assert.deepEqual(github.names().filter(name => !/Details/.test(name)), ['ContributeListProbe', 'ContributeListTitles'])
  assert.equal(lists.entry('o/old').sessionRead, true)
})

test('what the probe saw move is read from what moved, and Sync brings every list read already up to date the same way', async () => {
  const world = { 'o/a': many('o/a', 3), 'o/b': many('o/b', 3) }
  github = installGithub(world)
  const lists = createRepositoryLists(), counted = new Set()
  await run(lists, { tiers: tiers(['o/a'], ['o/b']), counted })
  github.calls.length = 0
  world['o/a'][0] = fullPull('o/a', 1, { title: 'Moved', updatedAt: '2026-11-14T00:00:00Z' })
  await run(lists, { tiers: tiers(['o/a'], ['o/b']), counted, moved: ['o/a'] })
  assert.deepEqual(github.names(), ['ContributeListProbe', 'ContributeListDetails'], 'one probe, one PR read')
  assert.equal(pullsInView(lists.entry('o/a').view)[0].title, 'Moved')
  github.calls.length = 0
  await run(lists, { tiers: tiers(['o/a'], ['o/b']), counted, syncing: true })
  assert.deepEqual(github.names(), ['ContributeListProbe'], 'every list asked what moved in one question, nothing read in full')
})

test('a read stops at once when the hub says to, and the repositories it did not reach are read by the next one', async () => {
  github = installGithub({ 'o/a': many('o/a', 1), 'o/b': many('o/b', 1) })
  const lists = createRepositoryLists()
  let steps = 0
  await assert.rejects(run(lists, { tiers: tiers(['o/a'], [], ['o/b']), counted: new Set(['o/b']), paused: () => ++steps > 2 }), /paused/)
  assert.deepEqual([lists.entry('o/a').sessionRead, lists.entry('o/b').sessionRead], [true, false])
  await run(lists, { tiers: tiers(['o/a', 'o/b']) })
  assert.deepEqual([lists.entry('o/a').sessionRead, lists.entry('o/b').sessionRead], [true, true])
  assert.equal(github.calls.filter(call => call.name === 'ContributeListTitles' && readOf(call) === 'o/a').length, 1, 'the one it had read was not read again')
})

test('a repository that cannot be read does not stop the rest, and the pass fails so the hub reads it again later', async () => {
  github = installGithub({ 'o/bad': many('o/bad', 1), 'o/good': many('o/good', 1) }, { hold: call => { if (call.repos[0] === 'o/bad' && call.name === 'ContributeListTitles') throw Object.assign(new Error('down'), { status: 502 }) } })
  const lists = createRepositoryLists()
  await assert.rejects(run(lists, { tiers: tiers(['o/bad', 'o/good']) }), /could not be read/)
  assert.deepEqual([lists.entry('o/bad').listed, lists.entry('o/good').sessionRead], [false, true])
})

test('the probe of the pinned repositories tells which lists are behind GitHub, and confirms the others current', async () => {
  const world = { 'o/a': many('o/a', 2), 'o/b': many('o/b', 1) }
  github = installGithub(world)
  const lists = createRepositoryLists()
  await run(lists, { tiers: tiers(['o/a', 'o/b']) })
  assert.deepEqual(await probePinned('t', ['o/a', 'o/b'], lists), [], 'nothing moved')
  world['o/b'].push(fullPull('o/b', 9))
  assert.deepEqual(await probePinned('t', ['o/a', 'o/b'], lists), ['o/b'], 'a PR that came')
  world['o/b'].pop(); world['o/b'].pop()
  assert.deepEqual(await probePinned('t', ['o/a', 'o/b'], lists), ['o/b'], 'and one that went')
  assert.deepEqual(await probePinned('t', ['o/b'], lists), ['o/b'], 'a list that was not brought up to date is found behind again at the next probe')
  assert.equal(await probePinned('t', [], lists), null)
  github.restore()
  globalThis.fetch = async () => new Response('{}', { status: 502 })
  assert.equal(await probePinned('t', ['o/a'], lists), null, 'a failed probe is never a change')
})

test('a list read for the first time this visit is not found behind: its read is the pass\'s to make', async () => {
  github = installGithub({ 'o/a': many('o/a', 2) })
  const lists = createRepositoryLists()
  lists.restore([{ repo: 'o/a', syncedAt: '2026-11-12T07:00:00Z', openedAt: '', total: 1, hasNextPage: false, endCursor: null, pulls: many('o/a', 1) }])
  assert.deepEqual(await probePinned('t', ['o/a'], lists), [])
})

test('a probe\'s pass brings up to date only what moved, and never reads what the hub\'s cooldown keeps waiting', async () => {
  const world = { 'o/a': many('o/a', 2), 'o/b': many('o/b', 2) }
  github = installGithub(world, { hold: call => { if (call.name === 'ContributeListTitles' && call.repos[0] === 'o/b') throw Object.assign(new Error('down'), { status: 502 }) } })
  const lists = createRepositoryLists()
  await assert.rejects(run(lists, { tiers: tiers(['o/a'], ['o/b']) }), /could not be read/)
  github.calls.length = 0
  world['o/a'][0] = fullPull('o/a', 1, { updatedAt: '2026-11-14T00:00:00Z' })
  await assert.rejects(run(lists, { tiers: tiers(['o/a'], ['o/b']), moved: ['o/a'], probed: true }), /could not be read/, 'o/b is still owed, so the hub keeps its retry')
  assert.deepEqual(github.names(), ['ContributeListProbe', 'ContributeListDetails'], 'o/b, which failed, was not read again by a probe')
})

test('what a pass was asked to bring up to date is asked again when it fails or is stopped, and not when it went through', async () => {
  github = installGithub({ 'o/a': many('o/a', 2) })
  const lists = createRepositoryLists()
  await run(lists, { tiers: tiers(['o/a']) })
  const wanted = asked({ moved: ['o/a'], syncing: true })
  await assert.rejects(readListPass({ lists, token: 't', tiers: tiers(['o/a']), paused: () => true, wanted }), /paused/)
  assert.deepEqual([[...wanted.moved], wanted.syncing], [['o/a'], true], 'the owner\'s Sync and what moved wait for the next pass')
  await readListPass({ lists, token: 't', tiers: tiers(['o/a']), paused: () => false, wanted })
  assert.deepEqual([wanted.moved.size, wanted.syncing, wanted.probed], [0, false, false], 'a pass that went through asks for nothing more')
})

test('a list above a page is found behind by the probe when a row of its first page moves or the repository grows past a page, and the pass reads it again', async () => {
  for (const count of [51, 101]) {
    const world = { 'o/a': many('o/a', count) }
    github = installGithub(world)
    const lists = createRepositoryLists()
    await run(lists, { tiers: tiers(['o/a']) })
    assert.deepEqual(await probePinned('t', ['o/a'], lists), [], `${count} PRs: nothing moved`)
    world['o/a'][0] = fullPull('o/a', 1, { title: 'Moved', updatedAt: '2026-11-14T00:00:00Z' })
    assert.deepEqual(await probePinned('t', ['o/a'], lists), ['o/a'], `${count} PRs: a PR of the first page moved`)
    await run(lists, { tiers: tiers(['o/a']), moved: ['o/a'], probed: true })
    assert.equal(pullsInView(lists.entry('o/a').view)[0].title, 'Moved', `${count} PRs: the first page was read again`)
    world['o/a'].push(fullPull('o/a', count + 1))
    assert.deepEqual(await probePinned('t', ['o/a'], lists), ['o/a'], `${count} PRs: one more PR`)
    github.restore()
  }
})

test('a list grown from one page to a page and one more PR is found behind and refreshed', async () => {
  const world = { 'o/a': many('o/a', 50) }
  github = installGithub(world)
  const lists = createRepositoryLists()
  await run(lists, { tiers: tiers(['o/a']) })
  world['o/a'].push(fullPull('o/a', 51))
  assert.deepEqual(await probePinned('t', ['o/a'], lists), ['o/a'])
  await run(lists, { tiers: tiers(['o/a']), moved: ['o/a'], probed: true })
  assert.deepEqual([lists.entry('o/a').data.total, lists.entry('o/a').data.hasNextPage], [51, true])
})

test('a list the owner paged past its first page is left to them by the probe, and their Sync reads it again', async () => {
  const world = { 'o/a': many('o/a', 120) }
  github = installGithub(world)
  const lists = createRepositoryLists()
  await run(lists, { tiers: tiers(['o/a']) })
  await lists.loadMore('o/a', 't')
  world['o/a'][0] = fullPull('o/a', 1, { title: 'Moved', updatedAt: '2026-11-14T00:00:00Z' })
  assert.deepEqual(await probePinned('t', ['o/a'], lists), [], 'the pages they opened are not collapsed by a probe')
  await run(lists, { tiers: tiers(['o/a']), syncing: true })
  assert.equal(pullsInView(lists.entry('o/a').view)[0].title, 'Moved', 'Sync brought the list up to date though they had paged')
  assert.equal(pullsInView(lists.entry('o/a').view).length, 50, 'and read the first page again, as Sync always did')
})

test('one probe question GitHub does not answer leaves the other repositories brought up to date and watched', async () => {
  const names = Array.from({ length: 7 }, (_, index) => `o/r${index}`)
  const world = Object.fromEntries(names.map(name => [name, many(name, 1)]))
  github = installGithub(world, { hold: call => { if (call.name === 'ContributeListProbe' && call.repos.includes('o/r0')) throw Object.assign(new Error('down'), { status: 502 }) } })
  const lists = createRepositoryLists()
  lists.restore(names.map(repo => ({ repo, syncedAt: '2026-11-12T07:00:00Z', openedAt: '', total: 1, hasNextPage: false, endCursor: null, pulls: many(repo, 1) })))
  await assert.rejects(run(lists, { tiers: tiers(names) }), /could not be read/)
  assert.deepEqual(names.map(name => lists.entry(name).sessionRead), [false, false, false, false, false, true, true])
  world['o/r6'].push(fullPull('o/r6', 2))
  assert.deepEqual(await probePinned('t', names, lists), ['o/r6'])
})

test('the pulse asks about each watched repository and the checks still running on the PRs its list holds', async () => {
  const running = { nodes: [{ commit: { statusCheckRollup: { state: 'PENDING', contexts: { totalCount: 2, checkRunCountsByState: [{ state: 'SUCCESS', count: 1 }, { state: 'IN_PROGRESS', count: 1 }], statusContextCountsByState: [] } } } }] }
  github = installGithub({ 'o/a': [fullPull('o/a', 1), fullPull('o/a', 2, { headRefOid: 'c'.repeat(40), commits: running })] })
  const lists = createRepositoryLists()
  await run(lists, { tiers: tiers(['o/a']) })
  assert.deepEqual(pulseRefs(['o/a', 'o/unread'], lists), [{ repo: 'o/a' }, { repo: 'o/a', head: 'c'.repeat(40) }, { repo: 'o/unread' }])
})

// GitHub leaves out the counts of the repositories in `silent` (it may change between reads) and answers everything else.
function leaveCountsOut(silent) {
  const answered = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    const { query } = JSON.parse(options.body)
    const response = await answered(url, options)
    if (!query.includes('ContributeOpenCounts')) return response
    const { data } = await response.json()
    for (const [, alias, repo] of query.matchAll(/(r\d+): search\(query:"repo:([\w.-]+\/[\w.-]+) /g)) if (silent.has(repo)) data[alias] = null
    return Response.json({ data })
  }
}
const countQuestions = () => github.calls.filter(call => call.name === 'ContributeOpenCounts').map(call => call.repos)

test('a repository GitHub left out of the counts is read in the same pass, and nothing is owed after it', async () => {
  github = installGithub({ 'o/missing': many('o/missing', 3) })
  leaveCountsOut(new Set(['o/missing']))
  const lists = createRepositoryLists(), options = { tiers: tiers([], [], ['o/empty', 'o/missing']), counted: new Set() }
  await run(lists, options)
  assert.equal(lists.entry('o/empty').listed, true)
  assert.equal(pullsInView(lists.entry('o/missing').view).length, 3)
  github.calls.length = 0
  await run(lists, options)
  assert.deepEqual(github.names(), [])
})

test('a Sync brings a quiet repository up to date that was read without a count, and an automatic pass leaves it alone', async () => {
  for (const how of ['left out of the counts', 'opened before it was counted']) {
    const world = { 'o/x': many('o/x', 1) }
    github = installGithub(world)
    const silent = new Set(['o/x'])
    leaveCountsOut(silent)
    const lists = createRepositoryLists(), options = { tiers: tiers([], [], ['o/empty', 'o/x']), counted: new Set() }
    if (how.startsWith('opened')) await lists.read('o/x', { token: 't' })
    await run(lists, options)
    assert.equal(pullsInView(lists.entry('o/x').view).length, 1, how)
    silent.clear()
    world['o/x'] = many('o/x', 3)
    github.calls.length = 0
    await run(lists, options)
    assert.deepEqual(github.names(), [], `${how}: nothing read automatically`)
    await run(lists, { ...options, syncing: true })
    assert.equal(pullsInView(lists.entry('o/x').view).length, 3, how)
    github.restore()
  }
})

test('a Sync corrects an old empty list whose count GitHub left out', async () => {
  const world = { 'o/quiet': [] }
  github = installGithub(world)
  const silent = new Set()
  leaveCountsOut(silent)
  const lists = createRepositoryLists(), options = { tiers: tiers([], [], ['o/empty', 'o/quiet']), counted: new Set() }
  await run(lists, options)
  assert.deepEqual([lists.entry('o/quiet').listed, pullsInView(lists.entry('o/quiet').view).length], [true, 0])
  world['o/quiet'] = many('o/quiet', 2)
  silent.add('o/quiet')
  await run(lists, { ...options, syncing: true })
  assert.equal(pullsInView(lists.entry('o/quiet').view).length, 2)
})

test('a repository counted as empty and later with open PRs is read in the background', async () => {
  const world = { 'o/quiet': [] }
  github = installGithub(world)
  const lists = createRepositoryLists(), options = { tiers: tiers([], [], ['o/quiet']), counted: new Set() }
  await run(lists, options)
  world['o/quiet'] = many('o/quiet', 3)
  await run(lists, { ...options, syncing: true })
  assert.equal(pullsInView(lists.entry('o/quiet').view).length, 3)
})

test('when a left-out repository cannot be read either, only its count is owed and the Sync is not repeated', async () => {
  let down = true
  github = installGithub({ 'o/a': many('o/a', 120), 'o/quiet': many('o/quiet', 1) }, { hold: call => { if (down && call.name === 'ContributeListTitles' && call.repos[0] === 'o/quiet') throw Object.assign(new Error('down'), { status: 502 }) } })
  const silent = new Set(['o/quiet'])
  leaveCountsOut(silent)
  const lists = createRepositoryLists(), wanted = asked({ syncing: true }), options = { tiers: tiers(['o/a'], [], ['o/empty', 'o/quiet']), wanted, counted: new Set() }
  await assert.rejects(run(lists, options), /could not be read/)
  assert.equal(wanted.syncing, false)
  await lists.loadMore('o/a', 't')
  down = false
  silent.clear()
  await run(lists, options)
  assert.deepEqual(countQuestions(), [['o/empty', 'o/quiet'], ['o/quiet']])
  assert.deepEqual(['o/a', 'o/quiet'].map(repo => pullsInView(lists.entry(repo).view).length), [100, 1])
})

test('when GitHub gives no counts at all, they are asked for again and no list is read in their place', async () => {
  github = installGithub({ 'o/empty': [], 'o/missing': many('o/missing', 1) })
  const silent = new Set(['o/empty', 'o/missing'])
  leaveCountsOut(silent)
  const lists = createRepositoryLists()
  const options = { tiers: tiers([], [], ['o/empty', 'o/missing']), counted: new Set() }
  await assert.rejects(run(lists, options), /could not be read/)
  assert.deepEqual(github.names(), ['ContributeOpenCounts'])
  silent.clear()
  await run(lists, options)
  assert.deepEqual(['o/empty', 'o/missing'].map(repo => lists.entry(repo).listed), [true, true])
  assert.deepEqual(countQuestions(), [['o/empty', 'o/missing'], ['o/empty', 'o/missing']])
})

test('one count left out of a Sync is asked for again without repeating the Sync, so the pages the owner opened since stay', async () => {
  github = installGithub({ 'o/a': many('o/a', 120) })
  const silent = new Set(['o/quiet'])
  leaveCountsOut(silent)
  const lists = createRepositoryLists()
  const wanted = asked({ syncing: true }), options = { tiers: tiers(['o/a'], [], ['o/quiet']), wanted, counted: new Set(['o/quiet']) }
  await assert.rejects(run(lists, options), /could not be read/)
  assert.deepEqual([wanted.syncing, options.counted.has('o/quiet')], [false, false], 'only the count is still owed')
  await lists.loadMore('o/a', 't')
  silent.clear()
  github.calls.length = 0
  await run(lists, options)
  assert.deepEqual(github.names(), ['ContributeOpenCounts'])
  assert.equal(pullsInView(lists.entry('o/a').view).length, 100)
})

test('a probe\'s pass that goes through does not cancel the retry of a count still owed', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 })
  const settled = async () => { for (let turn = 0; turn < 50; turn += 1) await new Promise(setImmediate) }
  const world = { 'o/a': many('o/a', 2) }
  github = installGithub(world)
  const silent = new Set(['o/quiet'])
  leaveCountsOut(silent)
  const lists = createRepositoryLists(), wanted = newWanted(), counted = new Set()
  const hub = createSyncHub({ host: { mobius: { onVisibilityChange: listener => { listener(true); return () => {} } } } })
  const stop = hub.start()
  try {
    hub.fact('repositoryLists', { github: true, read: ({ paused }) => readListPass({ lists, token: 't', tiers: tiers(['o/a'], [], ['o/quiet']), paused, wanted, counted }), apply: () => {}, failed: () => {} })
    await hub.changed('repositoryLists')
    assert.equal(countQuestions().length, 1)
    world['o/a'][0] = fullPull('o/a', 1, { updatedAt: '2026-11-14T00:00:00Z' })
    Object.assign(wanted, { moved: new Set(['o/a']), probed: true })
    await hub.changed('repositoryLists')
    assert.equal(countQuestions().length, 1, 'the probe\'s pass asked for no counts')
    silent.clear()
    mock.timers.tick(SYNC_POLICY.githubCooldownMs)
    await settled()
    assert.deepEqual(countQuestions().at(-1), ['o/quiet'])
    assert.equal(countQuestions().length, 2)
    assert.equal(lists.entry('o/quiet').listed, true)
    mock.timers.tick(SYNC_POLICY.githubCooldownMs * 2)
    await settled()
    assert.equal(countQuestions().length, 2, 'nothing is owed any more')
  } finally { stop(); mock.timers.reset() }
})
