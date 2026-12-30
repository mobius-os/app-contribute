import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PROBLEM_HEADLINES,
  STATUS_NARRATION,
  applyLiveStates,
  buildRefreshQuery,
  isSubmissionResolutionSettled,
  mergeRecordUpdates,
  problemHeadline,
  openWithSaved,
  reconcileLedgerSnapshot,
  resolveUncertainSubmission,
  statusNarration,
  SETUP_COMPLETIONS_KEY,
  syncSetupCompletion,
} from '../domain.js'

test('record updates preserve enumerated paths while replacing stale fields', () => {
  const original = [
    { id: 'one', status: 'prepared', path: 'contributions/one.json' },
    { id: 'two', status: 'open', path: 'contributions/two.json' },
  ]
  const next = mergeRecordUpdates(original, [
    { id: 'one', status: 'abandoned', title: 'Updated' },
  ])

  assert.deepEqual(next, [
    {
      id: 'one',
      status: 'abandoned',
      title: 'Updated',
      path: 'contributions/one.json',
    },
    original[1],
  ])
})

test('a slow rescan cannot overwrite a newer submit result', () => {
  const current = [{
    id: 'one', status: 'open', updated_at: '2026-07-15T02:00:02Z',
    path: 'contributions/one.json',
  }]
  const staleSnapshot = [{
    id: 'one', status: 'submitting', updated_at: '2026-07-15T02:00:01Z',
    path: 'contributions/one.json',
  }, {
    id: 'two', status: 'prepared', updated_at: '2026-07-15T02:00:00Z',
  }]
  assert.deepEqual(reconcileLedgerSnapshot(current, staleSnapshot), [
    current[0], staleSnapshot[1],
  ])
})

test('equal timestamps keep a live GitHub status overlay', () => {
  const current = [{ id: 'one', status: 'merged', updated_at: '2026-07-15T02:00:00Z' }]
  const stored = [{ id: 'one', status: 'open', updated_at: '2026-07-15T02:00:00Z' }]
  assert.equal(reconcileLedgerSnapshot(current, stored)[0].status, 'merged')
})

test('a lost submit response is reconciled from the durable ledger', () => {
  const rec = { id: 'one', status: 'prepared' }
  assert.equal(resolveUncertainSubmission(rec, {
    fromCache: false,
    records: [{ id: 'one', status: 'open', url: 'https://github.com/x/y/pull/1' }],
  }).state, 'published')
  assert.equal(resolveUncertainSubmission(rec, {
    fromCache: false,
    records: [{ id: 'one', status: 'submitting' }],
  }).state, 'publishing')
  assert.equal(resolveUncertainSubmission(rec, {
    fromCache: false,
    records: [{ id: 'one', status: 'prepared', last_submit_error: 'Conflict.' }],
  }).state, 'blocked')
  assert.equal(resolveUncertainSubmission(rec, {
    fromCache: true,
    records: [{ id: 'one', status: 'prepared' }],
  }).state, 'unconfirmed')
  const unchanged = resolveUncertainSubmission(rec, {
    fromCache: false,
    records: [{ id: 'one', status: 'prepared' }],
  })
  assert.equal(unchanged.state, 'unchanged')
  assert.equal(isSubmissionResolutionSettled(unchanged), false)
  assert.equal(isSubmissionResolutionSettled({ state: 'publishing' }), true)
})

test('live refresh reconciles a persisted landing journal without Land-only probes', () => {
  const landing = [{
    id: 'one', type: 'pr', status: 'landing',
    url: 'https://github.com/mobius-os/app-demo/pull/1',
  }]
  const landingRequest = buildRefreshQuery(landing)
  assert.ok(landingRequest, 'an interrupted landing remains refreshable')
  assert.doesNotMatch(
    landingRequest.query,
    /statusCheckRollup|defaultBranchRef|refUpdateRule|\.\.\. on Repository/,
  )
  assert.deepEqual(Object.keys(landingRequest).sort(), ['aliases', 'query'])
  const stillLanding = applyLiveStates(landing, landingRequest.aliases, {
    r0: { __typename: 'PullRequest', state: 'OPEN', isDraft: false },
  })
  assert.equal(stillLanding[0].status, 'landing', 'an OPEN lag cannot erase the journal')
  const stillLandingFromDraft = applyLiveStates(landing, landingRequest.aliases, {
    r0: { __typename: 'PullRequest', state: 'OPEN', isDraft: true },
  })
  assert.equal(stillLandingFromDraft[0].status, 'landing', 'a DRAFT lag cannot erase the journal')
  const settled = applyLiveStates(landing, landingRequest.aliases, {
    r0: { __typename: 'PullRequest', state: 'MERGED', isDraft: false },
  })
  assert.equal(settled[0].status, 'merged', 'a terminal GitHub result settles the journal')
})

test('status narration leads each lifecycle state with human copy', () => {
  assert.equal(statusNarration({ status: 'prepared' }), 'Waiting for your OK')
  assert.equal(
    statusNarration({ status: 'submitting' }),
    'Publishing — this can take up to a minute',
  )
  assert.equal(
    statusNarration({ status: 'open' }),
    'Sent — maintainers will review it; this can take days',
  )
  assert.equal(statusNarration({ status: 'closed' }), 'Not merged — see GitHub for details')
  assert.equal(
    statusNarration({ status: 'superseded' }),
    'Superseded — the improvement reached main through another contribution',
  )
  // Every narration key resolves through the helper and stays calm (no shout).
  for (const [status, copy] of Object.entries(STATUS_NARRATION)) {
    assert.equal(statusNarration({ status }), copy)
    assert.ok(copy.length > 0 && !copy.includes('!'))
  }
})

test('an attention record defers to its callout, and unknown states omit the line', () => {
  // needs_attention wins: the attention callout owns that state's copy.
  assert.equal(statusNarration({ status: 'open', needs_attention: true }), '')
  assert.equal(statusNarration({ status: 'no_such_state' }), '')
  assert.equal(statusNarration(null), '')
})

test('problem codes map to short human headlines, unknown falls back to raw', () => {
  assert.equal(
    problemHeadline('branch_moved'),
    'This changed since you reviewed it — ask your agent to refresh it',
  )
  assert.equal(
    problemHeadline('working_changes'),
    'Unsaved local edits are in the way — your agent can tidy them up',
  )
  assert.equal(
    problemHeadline('invalid_checkout'),
    'The prepared files can no longer be verified — your agent can prepare it again',
  )
  assert.equal(
    problemHeadline('review_unavailable'),
    'This review could not be verified — ask your agent to check it',
  )
  // Plain words: the owner is never told to "restage" anything.
  assert.deepEqual(Object.values(PROBLEM_HEADLINES).filter(text => /restage/i.test(text)), [])
  assert.match(problemHeadline('invalid_stack'), /your agent can prepare it again/)
  // The map's keys are exactly the backend's _review_status_problem codes
  // (routes/github.py) — an invented key is dead copy, a missing real code
  // silently drops its friendly headline.
  assert.deepEqual(Object.keys(PROBLEM_HEADLINES).sort(), [
    'branch_moved', 'diff_mismatch', 'human_required', 'invalid_ancestry',
    'invalid_checkout', 'invalid_plan', 'invalid_stack', 'merge_conflict',
    'missing_checkout', 'missing_coauthor', 'missing_diff', 'missing_diff_hash',
    'parent_merged', 'review_changed', 'review_unavailable', 'upstream_conflict',
    'working_changes',
  ])
  // Unknown / empty / non-string codes return '' so the caller shows the raw
  // backend message unchanged (lenient read).
  assert.equal(problemHeadline('brand_new_backend_code'), '')
  assert.equal(problemHeadline(''), '')
  assert.equal(problemHeadline(undefined), '')
  // Every mapped headline is a non-empty, calm string.
  for (const headline of Object.values(PROBLEM_HEADLINES)) {
    assert.ok(headline.length > 0 && !headline.includes('!'))
  }
})

test('setup completion mirrors definitive connection verdicts into the shared store record', () => {
  const makeStorage = (initial = {}) => {
    const values = { ...initial }
    return {
      getItem: (k) => (k in values ? values[k] : null),
      setItem: (k, v) => { values[k] = v },
      values,
    }
  }
  const read = (storage) => JSON.parse(storage.values[SETUP_COMPLETIONS_KEY] || '{}')

  // connected → writes { completedAt } under the STRING app id (the App
  // Store keys its per-app tag lookup by String(installedApp.id)).
  const s1 = makeStorage()
  assert.equal(syncSetupCompletion(7, 'connected', s1), true)
  assert.ok(read(s1)['7'].completedAt)

  // Already recorded → no rewrite (avoids a redundant cross-frame fanout).
  assert.equal(syncSetupCompletion(7, 'connected', s1), false)

  // Preserves other apps' entries — the record is shared by every catalog app.
  const s2 = makeStorage({
    [SETUP_COMPLETIONS_KEY]: JSON.stringify({ 3: { completedAt: 'x' } }),
  })
  syncSetupCompletion(7, 'connected', s2)
  assert.deepEqual(Object.keys(read(s2)).sort(), ['3', '7'])

  // disconnected → clears only this app's entry so the Setup tag returns.
  assert.equal(syncSetupCompletion(7, 'disconnected', s2), true)
  assert.deepEqual(Object.keys(read(s2)), ['3'])
  // Clearing an absent entry is a no-op, not a write.
  assert.equal(syncSetupCompletion(7, 'disconnected', s2), false)

  // Transient states never touch the record.
  for (const state of ['checking', 'unknown', 'unsupported', '', undefined]) {
    assert.equal(syncSetupCompletion(7, state, s1), false)
  }

  // Unparseable existing JSON is a safe no-op: the sync reports no change
  // and leaves the stored value untouched rather than replacing it.
  const s3 = makeStorage({ [SETUP_COMPLETIONS_KEY]: 'not json{' })
  assert.equal(syncSetupCompletion(7, 'connected', s3), false)
  assert.equal(s3.values[SETUP_COMPLETIONS_KEY], 'not json{')
  // Parseable-but-wrong-shape data (not a plain object) does degrade to a
  // fresh record so a definitive verdict can still land.
  const s4 = makeStorage({ [SETUP_COMPLETIONS_KEY]: JSON.stringify([1, 2]) })
  assert.equal(syncSetupCompletion(7, 'connected', s4), true)
  assert.ok(read(s4)['7'].completedAt)
  // Guard inputs: missing storage or app id are safe no-ops.
  assert.equal(syncSetupCompletion(null, 'connected', s1), false)
  assert.equal(syncSetupCompletion(7, 'connected', null), false)
})


test('fresh live overlay replaces its unchanged equal-timestamp baseline', () => {
  const before = { id: 'one', status: 'open', updated_at: '2026-09-01T10:00:00Z' }
  const merged = { ...before, status: 'merged' }
  assert.equal(reconcileLedgerSnapshot([before], [merged], [before])[0], merged)
  const concurrent = { ...before, status: 'landing', title: 'New owner action' }
  assert.equal(reconcileLedgerSnapshot([concurrent], [merged], [before])[0], concurrent)
})

test('a stale ledger is reconciled before live work so it cannot downgrade settled state', () => {
  const before = { id: 'one', type: 'pr', status: 'merged', url: 'https://github.com/x/y/pull/1' }
  const baseline = reconcileLedgerSnapshot([before], [{ ...before, status: 'open' }])
  assert.equal(buildRefreshQuery(baseline), null)
  assert.equal(reconcileLedgerSnapshot([before], baseline, baseline)[0], before)
})

test('the last visit\'s saved list never puts an older copy over the record a link has just read', () => {
  const read = { id: 'u', status: 'prepared', updated_at: '2026-12-29T20:25:05Z' }
  const saved = [{ id: 'u', status: 'open', updated_at: '2026-12-29T20:00:05Z' }, { id: 'b', status: 'open', updated_at: '2026-12-29T19:00:00Z' }]
  assert.deepEqual(openWithSaved([read], saved), [read, saved[1]])
  assert.deepEqual(openWithSaved([{ ...read, id: 'new' }], saved).map(record => record.id), ['new', 'u', 'b'], 'nor drops one the saved list did not have')
  assert.deepEqual(openWithSaved([], saved), saved)
})
