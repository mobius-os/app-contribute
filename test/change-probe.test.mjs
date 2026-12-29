import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'

import { fetchChangeProbe, fetchLiveStates, githubRemainingPoints, isAsProbed, pullSignature } from '../api.js'

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

// GitHub's GraphQL endpoint, answering with `data` (or failing); `queries` collects what was asked.
function github(data, { ok = true } = {}) {
  const queries = []
  globalThis.fetch = async (_url, options) => {
    queries.push(JSON.parse(options.body).query)
    return { ok, json: async () => ({ data }) }
  }
  return queries
}
const ref = (number, repo = 'owner/project') => ({ key: `${repo}#${number}`, repo, number })

test('the probe is one request with a signature for the review requests and for each reviewed PR', async () => {
  const checked = passed => ({ updatedAt: '2026-11-05T11:00:00Z', state: 'OPEN', commits: { nodes: [{ commit: { statusCheckRollup: { state: 'PENDING', contexts: { totalCount: 18, checkRunCountsByState: [{ state: 'SUCCESS', count: passed }, { state: 'IN_PROGRESS', count: 18 - passed }] } } } }] } })
  const queries = github({
    rateLimit: { remaining: 4321 },
    requested: { nodes: [{ id: 'B', updatedAt: '2026-11-05T10:00:00Z' }, { id: 'A', updatedAt: '2026-11-05T09:00:00Z' }] },
    p0: { pullRequest: checked(6) },
    p1: { pullRequest: null },
  })
  const signatures = await fetchChangeProbe('token', [ref(7), ref(8)])
  assert.equal(queries.length, 1)
  assert.match(queries[0], /query ContributeChangeProbe/)
  assert.equal(signatures.get('requests'), 'A,B', 'which PRs ask for a review, whatever GitHub\'s order: each of them is watched as a PR of its own')
  assert.equal(signatures.get('owner/project#7'), pullSignature(checked(6)))
  assert.notEqual(signatures.get('owner/project#7'), pullSignature(checked(7)), 'each check that finishes moves the signature though the update time and the state stood still')
  assert.equal(signatures.get('owner/project#8'), 'gone')
  assert.match(queries[0], /statusCheckRollup \{ state contexts \{ totalCount checkRunCountsByState/)
  await fetchChangeProbe('token', [ref(7)], { checks: false })
  assert.doesNotMatch(queries[1], /statusCheckRollup|reviewThreads/, 'PRs that are over are asked without their checks and discussions')
  assert.equal(githubRemainingPoints(), 4321, 'the probe must report the account\'s points left')
})

test('a probe GitHub did not answer is null, never a change', async () => {
  github(null, { ok: false })
  assert.equal(await fetchChangeProbe('token', [ref(7)]), null)
  github({ requested: null })
  assert.equal(await fetchChangeProbe('token', [ref(7)]), null)
})

test('a malformed reviewed-PR reference never reaches the query', async () => {
  const queries = github({ requested: { nodes: [] } })
  await fetchChangeProbe('token', [ref(7), { key: 'bad', repo: 'owner/x") { id } evil: repository(owner:"o', number: 1 }, { key: 'zero', repo: 'owner/project', number: 0 }])
  assert.equal(queries.length, 1)
  assert.doesNotMatch(queries[0], /evil/)
  assert.match(queries[0], /pullRequest\(number:7\)/)
  assert.doesNotMatch(queries[0], /number:0/)
})

test('reviewed PRs beyond one probe batch cost one more request each hundred, with the requests read once', async () => {
  const queries = github({ requested: { nodes: [] } })
  await fetchChangeProbe('token', Array.from({ length: 150 }, (_, index) => ref(index + 1)))
  assert.equal(queries.length, 2)
  assert.equal(queries.filter(query => query.includes('requested:')).length, 1)
})

test('every GitHub read that carries a rateLimit updates the points the app knows are left', async () => {
  github({ rateLimit: { remaining: 999 } })
  await fetchLiveStates('token', 'query { rateLimit { remaining } }')
  assert.equal(githubRemainingPoints(), 999)
  github({ viewer: {} })
  await fetchLiveStates('token', 'query { viewer { login } }')
  assert.equal(githubRemainingPoints(), 999, 'an answer without a rateLimit must keep the last known points')
})

test('the probe asks whether each open PR merges and stands in the merge queue, and neither adds a list of things GitHub charges for', async () => {
  const open = { updatedAt: 't1', state: 'OPEN', mergeable: 'MERGEABLE', mergeQueueEntry: null }
  const answered = async change => { github({ requested: { nodes: [] }, p0: { pullRequest: { ...open, ...change } } }); return (await fetchChangeProbe('token', [ref(7)])).get('owner/project#7') }
  const before = await answered({})
  assert.notEqual(await answered({ mergeable: 'CONFLICTING' }), before)
  assert.notEqual(await answered({ mergeQueueEntry: { id: 'MQE_1' } }), before)
  const queries = github({ requested: { nodes: [] } })
  await fetchChangeProbe('token', [ref(7)])
  assert.match(queries[0], /mergeable/)
  assert.match(queries[0], /mergeQueueEntry \{ id \}/)
  // GitHub charges a point per hundred lists (first:, last:): the review requests, and two of each PR, its last commit and its discussions.
  assert.equal(queries[0].match(/(first|last): ?\d+/g).length, 3)
})

test('the same number of checks failing again is a move, and only a PR held as failed is asked when they ran', async () => {
  const failed = updatedAt => ({ updatedAt: 't1', state: 'OPEN', commits: { nodes: [{ commit: {
    statusCheckRollup: { state: 'FAILURE', contexts: { totalCount: 1, checkRunCountsByState: [{ state: 'FAILURE', count: 1 }], statusContextCountsByState: [] } },
    ...(updatedAt ? { checkSuites: { totalCount: 1, nodes: [{ conclusion: 'FAILURE', updatedAt }] } } : {}) } }] } })
  const probe = async (pr, extra) => {
    const queries = github({ requested: { nodes: [] }, p0: { pullRequest: pr }, p1: { pullRequest: null } })
    const signature = (await fetchChangeProbe('token', [{ ...ref(7), ...extra }, ref(8)])).get('owner/project#7')
    return { signature, query: queries[0] }
  }
  const same = await probe(failed('t1'), { failed: true }), again = await probe(failed('t2'), { failed: true })
  assert.equal(isAsProbed(failed('t1'), same.signature), true)
  assert.equal(isAsProbed(failed('t1'), again.signature), false, 'they ran again and failed again')
  assert.equal(again.query.match(/checkSuites\(last:20\) \{ totalCount nodes \{ conclusion updatedAt \} \}/g).length, 1, 'the other PR is not asked')
  const first = await probe(failed(null), {})
  assert.doesNotMatch(first.query, /checkSuites/)
  assert.equal(isAsProbed(failed('t1'), first.signature), true, 'a PR that just failed is read once, not again for the times its probe did not ask')
})
