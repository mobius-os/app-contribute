import assert from 'node:assert/strict'
import test from 'node:test'

import { fetchIncomingReviews } from '../list-reads.js'
import { answering, fullPull, storeWith } from './fake-lists.mjs'

const pr = (number, repo = 'mobius-os/mobius') => fullPull(repo, number)

test('only pull requests that ask for the viewer\'s review are flagged as review requests', async () => {
  const original = globalThis.fetch
  let query = ''
  globalThis.fetch = answering({ involved: { nodes: [pr(1912), pr(1925), pr(3, 'mobius-os/app-mobius-you')] }, requested: { nodes: [pr(1912)] } }, asked => { query ||= asked })
  try {
    const rows = await fetchIncomingReviews('token')
    assert.match(query, /review-requested:@me/)
    assert.match(query, /involves:@me/)
    assert.deepEqual(rows.map(row => [row.number, row.reviewRequested === true]), [[1912, true], [1925, false], [3, false]])
  } finally {
    globalThis.fetch = original
  }
})

test('a read GitHub did not fully answer is null, never an empty list of requests', async () => {
  const original = globalThis.fetch
  const answers = [
    { ok: false, json: async () => ({}) },
    { ok: true, json: async () => ({ data: null }) },
    { ok: true, json: async () => ({ data: { involved: { nodes: [pr(1)] }, requested: null } }) },
    { ok: true, json: async () => ({ data: { involved: { nodes: [] }, requested: { nodes: [] } } }) },
  ]
  try {
    const rows = []
    for (const answer of answers) {
      globalThis.fetch = async () => answer
      rows.push(await fetchIncomingReviews('token'))
    }
    assert.deepEqual(rows, [null, null, null, []])
  } finally {
    globalThis.fetch = original
  }
})

test('only the PRs that moved are read in full; the others keep their last read under what GitHub was just asked', async () => {
  const original = globalThis.fetch
  const queries = []
  const still = fullPull('o/r', 1, { title: 'Still', labels: { nodes: [{ name: 'kept' }] } }), moved = fullPull('o/r', 2)
  const waiting = fullPull('o/r', 3, { latestOpinionatedReviews: { nodes: [{ state: 'APPROVED', sameWork: null }] } })
  const now = { 1: { ...still, baseRef: { target: { oid: 'c'.repeat(40) } } }, 2: { ...moved, title: 'Moved', updatedAt: '2026-11-09T10:00:00Z' }, 3: { ...waiting, title: 'Asked again' } }
  const asked = pr => { const { title, labels, ...light } = pr; return light }
  globalThis.fetch = async (url, options) => {
    const { query } = JSON.parse(options.body)
    queries.push(query)
    const exact = [...query.matchAll(/(p\d+):repository[^{]*\{ pullRequest\(number:(\d+)\)/g)]
    return { ok: true, json: async () => ({ data: exact.length ? Object.fromEntries(exact.map(([, alias, number]) => [alias, { pullRequest: now[number] }]))
      : { involved: { nodes: Object.values(now).map(asked) }, requested: { nodes: [asked(now[2])] } } }) }
  }
  try {
    const rows = await fetchIncomingReviews('token', storeWith([{ ...still, reviewRequested: true }, moved, waiting]))
    assert.equal(queries.length, 2, 'one question, one read of what moved')
    assert.doesNotMatch(queries[0], /labels|latestReviews/, 'the question is light')
    assert.deepEqual([...queries[1].matchAll(/number:(\d+)/g)].map(match => match[1]), ['2', '3'], 'the one that moved, and the one whose comparison never answered')
    assert.deepEqual(rows.map(row => [row.title, row.reviewRequested === true]), [['Moved', true], ['Still', false], ['Asked again', false]], 'the flag is GitHub\'s answer now, not the last one')
    assert.deepEqual([rows[1].labels.nodes[0].name, rows[1].baseRef.target.oid], ['kept', 'c'.repeat(40)])
  } finally {
    globalThis.fetch = original
  }
})

test('a PR GitHub found but did not return in full keeps its last read; one it returned closed leaves', async () => {
  const original = globalThis.fetch
  const held = [1, 2].map(number => fullPull('o/r', number)), moved = held.map(pr => ({ ...pr, updatedAt: '2026-11-09T10:00:00Z' }))
  globalThis.fetch = async (url, options) => ({ ok: true, json: async () => ({ data: /ContributeIncomingReviews/.test(options.body)
    ? { involved: { nodes: moved }, requested: { nodes: [] } }
    : { p0: { pullRequest: null }, p1: { pullRequest: { ...moved[1], state: 'CLOSED' } } } }) })
  try {
    const rows = await fetchIncomingReviews('token', storeWith(held))
    assert.deepEqual(rows.map(row => [row.number, row.updatedAt]), [[1, held[0].updatedAt]])
  } finally {
    globalThis.fetch = original
  }
})
