import assert from 'node:assert/strict'
import test from 'node:test'
import { checkUpstream, readUpstreamCheck, upstreamCheckQuery, upstreamCheckTargets } from '../upstream-check.js'

const sha = 'a'.repeat(40)
const projects = [
  { key: 'platform', name: 'Möbius', kind: 'platform', available: true, canonical_repo: 'mobius-os/mobius', base_sha: sha },
  { key: 'app:1', name: 'Kanban', kind: 'app', available: true, canonical_repo: 'mobius-os/app-kanban', base_sha: 'b'.repeat(40) },
  { key: 'local', name: 'Mine', kind: 'app', available: true, builtHere: true, canonical_repo: null, base_sha: sha },
  { key: 'external:x', name: 'Other', kind: 'external', available: true, canonical_repo: 'x/y', base_sha: sha },
  { key: 'app:2', name: 'No base', kind: 'app', available: true, canonical_repo: 'mobius-os/app-x', base_sha: 'accepted' },
]

test('Check GitHub asks only about installed GitHub projects with a known compared commit', () => {
  assert.deepEqual(upstreamCheckTargets(projects).map(target => target.key), ['platform', 'app:1'])
})

test('one read-only query compares each project with its compared commit, safely quoted', () => {
  const query = upstreamCheckQuery(upstreamCheckTargets(projects))
  assert.match(query, /^query \{ p0: repository\(owner: "mobius-os", name: "mobius"\)/)
  assert.match(query, new RegExp(`compare\\(headRef: "${sha}"\\) \\{ behindBy status \\}`))
  assert.doesNotMatch(query, /mutation/)
  assert.equal(upstreamCheckQuery([]), null)
})

test('an unanswered repository is left out rather than reported up to date', () => {
  const targets = upstreamCheckTargets(projects)
  const results = readUpstreamCheck(targets, { p0: { defaultBranchRef: { compare: { behindBy: 4, status: 'BEHIND' } } }, p1: null }, 'when')
  assert.deepEqual(results, { platform: { newCommits: 4, checkedAt: 'when' } })
})

// GitHub fails a whole compare document when one compared commit is unknown to it, and reads that commit as a null object.
const github = missing => {
  const asked = []
  const read = async (_token, query) => {
    asked.push(query)
    const aliases = [...query.matchAll(/(p\d+): repository\(owner: "[^"]+", name: "[^"]+"\) \{ (object|defaultBranchRef)[^}]*?"([0-9a-f]{40})"/g)]
    if (query.includes('compare(') && missing.some(sha => query.includes(sha))) return null
    return Object.fromEntries(aliases.map(([, alias, kind, oid]) => [alias, kind === 'object'
      ? { object: missing.includes(oid) ? null : { oid } }
      : { defaultBranchRef: { compare: { behindBy: 2, status: 'BEHIND' } } }]))
  }
  return { asked, read }
}

test('a project whose compared commit GitHub lacks does not fail the check, in three queries at most', async () => {
  const gh = github(['b'.repeat(40)])
  assert.deepEqual(await checkUpstream('t', projects, 'when', gh.read), { ok: true, results: { platform: { newCommits: 2, checkedAt: 'when' } } })
  assert.equal(gh.asked.length, 3)
  assert.match(gh.asked[1], /object\(oid: "b{40}"\)/)
  assert.doesNotMatch(gh.asked[2], /app-kanban/)
})

test('every project answered first time costs one query', async () => {
  const gh = github([])
  assert.deepEqual(Object.keys((await checkUpstream('t', projects, 'when', gh.read)).results), ['platform', 'app:1'])
  assert.equal(gh.asked.length, 1)
})

test('GitHub not answering, or failing for another reason, is still a failed check', async () => {
  assert.deepEqual(await checkUpstream('t', projects, 'when', async () => null), { ok: false, results: {} })
  const flaky = github([])
  const failsCompare = async (token, query) => (query.includes('compare(') ? null : flaky.read(token, query))
  assert.deepEqual(await checkUpstream('t', projects, 'when', failsCompare), { ok: false, results: {} }, 'every commit is on GitHub, so the failure is not a missing commit')
})
