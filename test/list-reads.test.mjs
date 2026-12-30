// The reads that fill a repository's list: titles, details in groups, the probe, the counts.
import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'

import { PR_FIELDS, moveSignature } from '../api.js'
import { TITLE_FIELDS, fetchIncomingReviews, readListProbe, readOpenCounts, readPullGroups, readTitles } from '../list-reads.js'
import { forgetSameWork } from '../carried-approvals.js'
import { createPullStore } from '../pull-store.js'
import { fullPull, installGithub, storeWith } from './fake-lists.mjs'

let github
afterEach(() => { github?.restore(); github = null; forgetSameWork() })
const many = (repo, count) => Array.from({ length: count }, (_, index) => fullPull(repo, index + 1))

test('the titles are asked for with titles and status only, and every row says it holds nothing more', async () => {
  github = installGithub({ 'o/r': many('o/r', 3) })
  const read = await readTitles('token', 'o/r')
  assert.equal(github.calls[0].name, 'ContributeListTitles')
  assert.doesNotMatch(github.calls[0].query, /latestReviews|commits|reviewThreads|labels|assignees/, 'the quick question carries none of the heavy fields')
  assert.ok(TITLE_FIELDS.length < PR_FIELDS.length / 4)
  assert.deepEqual(read.pulls.map(pr => [pr.number, pr.titlesOnly, pr.title]), [[1, true, 'Change 1'], [2, true, 'Change 2'], [3, true, 'Change 3']])
  assert.deepEqual([read.total, read.hasNextPage], [3, false])
  assert.equal(read.pulls[0].latestOpinionatedReviews, undefined, 'a row with only its titles has no review facts to misread')
})

test('the titles of a repository with more than a page say so, with the cursor for the rest', async () => {
  github = installGithub({ 'o/big': many('o/big', 70) })
  const read = await readTitles('token', 'O/Big')
  assert.equal(read.pulls.length, 50)
  assert.deepEqual([read.total, read.hasNextPage, read.endCursor], [70, true, 'c50'])
  await assert.rejects(readTitles('token', 'not a repository'), /valid repository/)
})

test('an answer GitHub did not give is an error, never an empty list', async () => {
  globalThis.fetch = async () => new Response('{}', { status: 502 })
  await assert.rejects(readTitles('token', 'o/r'), /Could not check GitHub/)
  await assert.rejects(readPullGroups('token', [{ repo: 'o/r', number: 1 }]), /Could not read/)
  await assert.rejects(readListProbe('token', ['o/r']), /Could not check GitHub/)
})

test('details are read in groups of ten, all at once, and each group is shown as it answers', async () => {
  let arrived = 0
  const release = []
  github = installGithub({ 'o/r': many('o/r', 25) }, { hold: () => new Promise(resolve => { release.push(resolve); if (++arrived === 3) release.reverse().forEach(go => go()) }) })
  const shown = [], store = createPullStore()
  store.subscribe(keys => shown.push([...keys]))
  const read = await readPullGroups('token', many('o/r', 25).map(pr => ({ repo: 'o/r', number: pr.number })), { store })
  assert.equal(arrived, 3, 'the three groups were all out before any answered')
  assert.deepEqual(github.calls.map(call => (call.query.match(/p\d+:repository/g) || []).length).sort((a, b) => a - b), [5, 10, 10])
  assert.equal(shown.length, 3)
  assert.deepEqual(read.map(pr => pr.number).sort((a, b) => a - b), Array.from({ length: 25 }, (_, index) => index + 1))
  assert.ok(read.every(pr => !pr.titlesOnly && pr.latestOpinionatedReviews), 'whole PRs, with everything PR_FIELDS asks for')
})

test('a group that fails does not take the answered groups with it: they are shown, then the failure is thrown', async () => {
  let asked = 0
  github = installGithub({ 'o/r': many('o/r', 20) }, { hold: () => { if (++asked === 2) throw Object.assign(new Error('GitHub is down'), { status: 502 }) } })
  const shown = [], store = createPullStore()
  store.subscribe(keys => shown.push(keys.size))
  await assert.rejects(readPullGroups('token', many('o/r', 20).map(pr => ({ repo: 'o/r', number: pr.number })), { store }), /Could not read the pull requests/)
  assert.deepEqual(shown, [10], 'the group that answered stays')
})

test('a read of details still completes the reviewers and marks approvals of an older commit', async () => {
  const reviewer = login => ({ state: 'COMMENTED', body: '', submittedAt: '2026-11-02T10:00:00Z', author: { login, __typename: 'User' }, commit: { oid: 'a'.repeat(40) } })
  const approval = { state: 'APPROVED', author: { login: 'friend', __typename: 'User' }, commit: { oid: 'c'.repeat(40) } }
  const pr = fullPull('o/r', 1, {
    latestReviews: { pageInfo: { hasNextPage: true, endCursor: 'next' }, nodes: [reviewer('first')] },
    latestOpinionatedReviews: { pageInfo: { hasNextPage: false }, nodes: [approval] },
  })
  github = installGithub({ 'o/r': [pr] }, { moreReviewers: { [pr.id]: [reviewer('second')] } })
  const [read] = await readPullGroups('token', [{ repo: 'o/r', number: 1 }])
  assert.deepEqual(read.latestReviews.nodes.map(node => node.author.login), ['first', 'second'], 'the second page of reviewers was read')
  assert.equal(read.latestReviews.pageInfo.hasNextPage, false)
  assert.ok(github.compared.length > 0 && read.latestOpinionatedReviews.nodes[0].sameWork === null, 'the approval of an older commit was compared and marked')
})

test('the probe answers a signature per PR in list order, one question for every repository', async () => {
  github = installGithub({ 'o/a': many('o/a', 2), 'o/b': [], 'o/c': many('o/c', 1) })
  const probe = await readListProbe('token', ['o/a', 'o/b', 'O/C', 'o/a', 'bad'])
  assert.equal(github.calls.length, 1)
  assert.deepEqual([...probe.keys()], ['o/a', 'o/b', 'o/c'])
  assert.deepEqual(probe.get('o/a').pulls.map(pr => pr.number), [1, 2])
  assert.deepEqual([probe.get('o/b').total, probe.get('o/b').pulls.length], [0, 0])
  assert.equal((await readListProbe('token', [])).size, 0)
})

test('a PR signs the same from the whole read as from the probe, and moves when something a row shows moves', async () => {
  const world = { 'o/r': [fullPull('o/r', 1)] }
  github = installGithub(world)
  const probe = (await readListProbe('token', ['o/r'])).get('o/r').pulls[0].signature
  assert.equal(probe, moveSignature(world['o/r'][0]))
  const moves = {
    updated: { updatedAt: '2026-11-03T10:00:00Z' }, pushed: { headRefOid: 'd'.repeat(40) }, drafted: { isDraft: true }, conflicting: { mergeable: 'CONFLICTING' },
    checkFailed: { commits: { nodes: [{ commit: { statusCheckRollup: { state: 'FAILURE', contexts: { totalCount: 2, checkRunCountsByState: [{ state: 'SUCCESS', count: 1 }, { state: 'FAILURE', count: 1 }], statusContextCountsByState: [] } } } }] } },
    checkProgress: { commits: { nodes: [{ commit: { statusCheckRollup: { state: 'PENDING', contexts: { totalCount: 5, checkRunCountsByState: [{ state: 'SUCCESS', count: 3 }, { state: 'IN_PROGRESS', count: 2 }], statusContextCountsByState: [] } } } }] } },
  }
  for (const [name, change] of Object.entries(moves)) assert.notEqual(moveSignature(fullPull('o/r', 1, change)), probe, name)
  assert.equal(moveSignature(fullPull('o/r', 1, { title: 'Renamed', comments: { totalCount: 9 } })), probe, 'what the update time already covers is not read twice')
})

test('the counts of open PRs come as one question, and a repository GitHub did not answer for has none', async () => {
  github = installGithub({ 'o/a': many('o/a', 3), 'o/b': [] })
  const counts = await readOpenCounts('token', ['o/a', 'o/b'])
  assert.equal(github.calls.length, 1)
  assert.deepEqual([...counts], [['o/a', 3], ['o/b', 0]])
  github.restore()
  globalThis.fetch = async () => new Response(JSON.stringify({ data: { r0: { issueCount: 2 }, r1: null } }))
  assert.deepEqual([...await readOpenCounts('token', ['o/a', 'o/b'])], [['o/a', 2]])
  const many50 = Array.from({ length: 120 }, (_, index) => `o/r${index}`)
  let questions = 0
  globalThis.fetch = async () => { questions += 1; return new Response(JSON.stringify({ data: {} })) }
  await readOpenCounts('token', many50)
  assert.equal(questions, 3, 'fifty repositories to a question')
})

// The Desk's question answered for `viewer`: the light rows carry what GitHub tells that account, and an exact read answers `whole`.
const desk = (viewerFields, whole, asked = []) => async (url, options) => {
  const { query } = JSON.parse(options.body)
  const exact = [...query.matchAll(/(p\d+):repository/g)]
  if (exact.length) {
    asked.push(query)
    return Response.json({ data: Object.fromEntries(exact.map(([, alias]) => [alias, { pullRequest: whole }])) })
  }
  const { headRepository, ...light } = fullPull('o/r', 1)
  return Response.json({ data: { involved: { nodes: [] }, requested: { nodes: [{ ...light, headRepository: { viewerPermission: headRepository.viewerPermission }, ...viewerFields }] } } })
}
const approvedByMe = { viewerLatestReview: { state: 'APPROVED', commit: { oid: 'a'.repeat(40) } } }

test('a row one account read is not shown as another\'s: a different verdict or right of this viewer reads it again', async t => {
  const saved = fullPull('o/r', 1, approvedByMe)
  const mine = fullPull('o/r', 1)
  const asked = []
  t.mock.method(globalThis, 'fetch', desk({}, mine, asked))
  const [row] = await fetchIncomingReviews('token', storeWith([saved]))
  assert.equal(asked.length, 1, 'read again for this account')
  assert.equal(row.viewerLatestReview, null)
  const readOnly = fullPull('o/r', 1, { repository: { ...saved.repository, viewerPermission: 'READ' } })
  t.mock.method(globalThis, 'fetch', desk({ repository: readOnly.repository }, readOnly, asked))
  assert.equal((await fetchIncomingReviews('token', storeWith([mine])))[0].repository.viewerPermission, 'READ')
  assert.equal(asked.length, 2)
})

test('a review request whose PR GitHub did not return in full is no answer, never an empty queue', async t => {
  t.mock.method(globalThis, 'fetch', desk({}, null))
  assert.equal(await fetchIncomingReviews('token'), null, 'a new request: asked again, not left out')
  assert.equal(await fetchIncomingReviews('token', storeWith([fullPull('o/r', 1, approvedByMe)])), null, 'another account\'s row is no fallback either')
  const [row] = await fetchIncomingReviews('token', storeWith([fullPull('o/r', 1, { updatedAt: '2026-11-01T00:00:00Z' })]))
  assert.equal(row.reviewRequested, true, 'this account\'s own earlier read still stands')
})

test('a new review request shows although GitHub still answers another PR from before the owner reviewed it', async t => {
  const reviewed = fullPull('o/r', 1, { ...approvedByMe, updatedAt: '2030-01-01T00:00:00Z' })
  const lagging = fullPull('o/r', 1), asksNow = fullPull('o/r', 2)
  t.mock.method(globalThis, 'fetch', async (_url, { body }) => {
    const { query } = JSON.parse(body)
    if (query.includes('ContributeIncomingReviews')) return Response.json({ data: { involved: { nodes: [] }, requested: { nodes: [lagging, asksNow] } } })
    const pulls = [lagging, asksNow].filter(pr => query.includes(`number: ${pr.number}`) || query.includes(`number:${pr.number}`))
    return Response.json({ data: Object.fromEntries(pulls.map((pr, index) => [`p${index}`, { pullRequest: pr }])) })
  })
  const store = storeWith([])
  store.take([reviewed], store.issue())
  const rows = await fetchIncomingReviews('token', store)
  assert.deepEqual(rows?.map(pr => pr.number), [1, 2])
  assert.equal(rows[0].viewerLatestReview.state, 'APPROVED', 'and the owner\'s review stays')
})

test('the same viewer keeps the row without another read, with its approval mark and its whole head repository', async t => {
  const known = fullPull('o/r', 1, { viewerLatestReview: { ...approvedByMe.viewerLatestReview, sameWork: true } })
  const asked = []
  t.mock.method(globalThis, 'fetch', desk(approvedByMe, known, asked))
  const [row] = await fetchIncomingReviews('token', storeWith([known]))
  assert.equal(asked.length, 0)
  assert.equal(row.viewerLatestReview.sameWork, true)
  assert.deepEqual(row.headRepository, known.headRepository)
})

test('the Desk keeps what it knew of whether a PR merges while GitHub works that out again, without another read', async t => {
  const known = fullPull('o/r', 1), asked = []
  t.mock.method(globalThis, 'fetch', desk({ mergeable: 'UNKNOWN' }, known, asked))
  const [row] = await fetchIncomingReviews('token', storeWith([known]))
  assert.deepEqual([asked.length, row.mergeable], [0, 'MERGEABLE'])
})

test('a probe that does not name every PR of a page is no answer for that repository', async t => {
  const one = fullPull('o/r', 1)
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: {
    r0: { issueCount: 2, nodes: [one, null] }, r1: { issueCount: 2, nodes: [one] }, r2: { issueCount: 2, nodes: [one, one] }, r3: { issueCount: 0, nodes: [] },
  } }))
  assert.deepEqual([...(await readListProbe('token', ['o/a', 'o/b', 'o/c', 'o/empty'])).keys()], ['o/empty'])
})

test('many repositories are probed a few to a question, and one unanswered question leaves the others\' answers', async t => {
  const repos = Array.from({ length: 30 }, (_, index) => `o/r${index}`)
  const sizes = []
  let down = 'o/r5'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const names = [...JSON.parse(options.body).query.matchAll(/repo:([\w./-]+)/g)].map(match => match[1])
    sizes.push(names.length)
    if (down === '*' || names.includes(down)) return new Response('{}', { status: 502 })
    return Response.json({ data: Object.fromEntries(names.map((name, index) => [`r${index}`, { issueCount: 0, nodes: [] }])) })
  })
  const probe = await readListProbe('token', repos)
  assert.equal(Math.max(...sizes), 5)
  assert.deepEqual([...probe.keys()], repos.filter((repo, index) => index < 5 || index >= 10))
  down = '*'
  await assert.rejects(readListProbe('token', repos), /GitHub/)
})

test('a titles page that leaves a PR out is no answer, never a shorter list', async t => {
  const pr = fullPull('o/r', 1)
  const pages = [
    { issueCount: 1, nodes: [{ ...pr, headRefOid: null }] },
    { issueCount: 2, nodes: [pr, null] },
    { issueCount: 2, nodes: [pr] },
    { issueCount: 2, nodes: [pr, pr] },
  ]
  for (const page of pages) {
    const mocked = t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { search: { ...page, pageInfo: { hasNextPage: false } } } }))
    await assert.rejects(readTitles('fixture', 'o/r'), /incomplete pull requests/)
    mocked.mock.restore()
  }
})

// ---- What merged this week, whoever wrote it (api.js): a search, by name for a few repositories and by account for many.
import { fetchRecentMerges, mergedSearches } from '../api.js'

test('the merged PRs are asked for by repository, a big account as a whole, and in searches of twenty places at most', () => {
  assert.deepEqual(mergedSearches(['o/a', 'o/b', 'bad name', 'p/c'], '2026-12-22'), ['repo:o/a repo:o/b repo:p/c is:pr is:merged merged:>=2026-12-22 sort:updated-desc'])
  const big = Array.from({ length: 6 }, (_, index) => `big/r${index}`)
  assert.deepEqual(mergedSearches([...big, 'o/a'], '2026-12-22'), ['user:big repo:o/a is:pr is:merged merged:>=2026-12-22 sort:updated-desc'], 'more than five of one account is that account')
  const many = Array.from({ length: 25 }, (_, index) => `o${index}/r`)
  const searches = mergedSearches(many, '2026-12-22')
  assert.deepEqual(searches.map(text => text.match(/repo:/g).length), [20, 5])
  assert.deepEqual(mergedSearches([], '2026-12-22'), [])
})

const merged = (repo, number, extra = {}) => ({ number, title: `Merged ${number}`, mergedAt: '2026-12-28T10:00:00Z', repository: { nameWithOwner: repo }, ...extra })
// A GraphQL answer per page asked, in order; null is a page that fails.
function mergesAnswering(t, pages) {
  const asked = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { query } = JSON.parse(init.body)
    asked.push(query)
    const page = pages[asked.length - 1]
    return page === null || page === undefined ? new Response('{}', { status: 502 }) : Response.json({ data: { rateLimit: { remaining: 4000 }, search: page } })
  })
  return asked
}

test('the merges come a small quick page first, then larger ones after the cursor, and each page is heard as it comes', async t => {
  const asked = mergesAnswering(t, [
    { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [merged('o/a', 1)] },
    { pageInfo: { hasNextPage: false, endCursor: 'c2' }, nodes: [merged('o/a', 1), merged('o/a', 2), merged('O/A', 3)] },
  ])
  const heard = []
  assert.deepEqual(await fetchRecentMerges('token', ['o/a'], '2026-12-22', pulls => heard.push(pulls.map(pr => pr.number))), { failed: false, cut: false })
  assert.deepEqual(heard, [[1], [1, 2, 3]])
  assert.match(asked[0], /query ContributeRecentMerges/)
  assert.match(asked[0], /first:40,query:"repo:o\/a is:pr is:merged merged:>=2026-12-22 sort:updated-desc"\)/)
  assert.match(asked[1], /first:100,query:"[^"]+",after:"c1"\)/)
  assert.equal(asked.length, 2, 'no page after the last')
})

test('a later page or another search that fails keeps what was found and says the list is not whole', async t => {
  mergesAnswering(t, [{ pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [merged('o/a', 1)] }, null])
  const heard = []
  assert.deepEqual(await fetchRecentMerges('token', ['o/a'], '2026-12-22', pulls => heard.push(pulls.map(pr => pr.number))), { failed: true, cut: false })
  assert.deepEqual(heard, [[1]], 'the failed page takes nothing away')
  t.mock.restoreAll()
  mergesAnswering(t, [{ pageInfo: { hasNextPage: false }, nodes: [merged('o1/r', 1)] }, null])
  assert.deepEqual(await fetchRecentMerges('token', Array.from({ length: 25 }, (_, index) => `o${index}/r`), '2026-12-22', () => {}), { failed: true, cut: false }, 'one of two searches')
  t.mock.restoreAll()
  mergesAnswering(t, [null])
  const none = []
  assert.deepEqual(await fetchRecentMerges('token', ['o/a'], '2026-12-22', pulls => none.push(pulls)), { failed: true, cut: false })
  assert.deepEqual(none, [])
})

test('a list that ends at the last page read here is cut, not whole', async t => {
  const page = number => ({ pageInfo: { hasNextPage: true, endCursor: `c${number}` }, nodes: [merged('o/a', number)] })
  const asked = mergesAnswering(t, [1, 2, 3, 4, 5].map(page))
  assert.deepEqual(await fetchRecentMerges('token', ['o/a'], '2026-12-22', () => {}), { failed: false, cut: true })
  assert.equal(asked.length, 4)
})

test('an account searched as a whole brings only the repositories asked for, and only what merged', async t => {
  const big = Array.from({ length: 6 }, (_, index) => `big/r${index}`)
  mergesAnswering(t, [{ pageInfo: { hasNextPage: false }, nodes: [merged('big/r1', 1), merged('big/other', 2), merged('big/r2', 3, { mergedAt: null }), null, merged('BIG/R5', 4)] }])
  let last = []
  await fetchRecentMerges('token', big, '2026-12-22', pulls => { last = pulls })
  assert.deepEqual(last.map(pr => `${pr.repository.nameWithOwner}#${pr.number}`), ['big/r1#1', 'BIG/R5#4'])
})

// ---- Which saved cards' PRs are over (api.js fetchEndedPulls): their record hears of a merge only at the platform's next look.
import { fetchEndedPulls } from '../api.js'

test('the PRs of saved cards are asked for by state alone, and only a merged or closed one is over', async t => {
  let asked = ''
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    asked = JSON.parse(init.body).query
    return Response.json({ data: { p0: { pullRequest: { state: 'MERGED' } }, p1: { pullRequest: { state: 'OPEN' } }, p2: { pullRequest: { state: 'CLOSED' } }, p3: null } })
  })
  const ended = await fetchEndedPulls('token', [{ repo: 'O/R', number: 1 }, { repo: 'o/r', number: 2 }, { repo: 'o/r', number: 3 }, { repo: 'o/gone', number: 4 }])
  assert.deepEqual([...ended], ['o/r#1', 'o/r#3'], 'by the key the desk reads them with; a PR GitHub did not return is not over')
  assert.match(asked, /query ContributeEndedPulls/)
  assert.doesNotMatch(asked, /latestReviews|commits|reviewThreads/, 'nothing but the state')
  t.mock.restoreAll()
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 502 }))
  assert.equal(await fetchEndedPulls('token', [{ repo: 'o/r', number: 1 }]), null, 'no answer is not "none are over"')
})
