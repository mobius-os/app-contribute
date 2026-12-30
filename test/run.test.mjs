import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { BLOCKED_REASON } from '../autopilot.js'

import {
  buildContributionRun,
  contributionTitle,
  findRunItemByRecord,
  keepPlaces,
  runUnitRecords,
} from '../run.js'

const HEAD = 'a'.repeat(40)

test('pull request numbers lead every contribution identity exactly once', () => {
  assert.equal(contributionTitle({ type: 'pr', number: 1124, title: 'Keep pinned drawer' }), '#1124 Keep pinned drawer')
  assert.equal(contributionTitle({ type: 'pr', number: 1124, title: '#1124 Keep pinned drawer' }), '#1124 Keep pinned drawer')
  assert.equal(contributionTitle({ type: 'issue', number: 1124, title: 'Keep pinned drawer' }), 'Keep pinned drawer')
  assert.equal(contributionTitle({ plan: { action: 'pr_update', pr_number: 1124, title: 'Keep pinned drawer' } }), '#1124 Keep pinned drawer')
})

function prepared(id, extra = {}) {
  const { plan: planExtra = {}, quality_review: reviewExtra = {}, ...rest } = extra
  return {
    id,
    type: 'pr',
    repo: 'mobius-os/mobius',
    status: 'prepared',
    title: id,
    updated_at: `2026-08-29T00:00:0${id.length % 9}Z`,
    plan: {
      action: 'pr',
      repo: 'mobius-os/mobius',
      title: id,
      branch: `fix/${id}`,
      head_sha: HEAD,
      ...planExtra,
    },
    quality_review: {
      state: 'all_clear',
      reviewed_head_sha: HEAD,
      ...reviewExtra,
    },
    ...rest,
  }
}

function readyStatus(...ids) {
  return { byId: Object.fromEntries(ids.map(id => [id, { state: 'ready' }])) }
}

test('one mixed snapshot produces one nonduplicating decision and working stream', () => {
  const records = [
    prepared('publish'),
    prepared('review', { quality_review: { state: 'needed' } }),
    { id: 'public', type: 'pr', repo: 'mobius-os/mobius', status: 'open', title: 'public' },
    { id: 'request', type: 'issue', repo: 'mobius-os/mobius', status: 'prepared', title: 'request' },
    { id: 'done', type: 'pr', repo: 'mobius-os/mobius', status: 'merged', title: 'done' },
  ]
  const run = buildContributionRun({ records, reviewStatus: readyStatus('publish', 'review') })

  assert.deepEqual(run.decisions.map(item => [item.kind, item.needs]), [
    ['publish', undefined], ['private_review', 'review'], ['request', undefined],
  ])
  assert.deepEqual(run.working.map(item => item.kind), ['public'])
  assert.equal(run.recent.length, 1)
  const represented = [
    ...run.decisions, ...run.working, ...run.recent,
  ].flatMap(runUnitRecords).map(record => record.id)
  assert.equal(new Set(represented).size, represented.length)
})

test('malformed additive stack metadata never makes a public PR disappear', () => {
  const malformed = {
    id: 'malformed-public', type: 'pr', repo: 'mobius-os/mobius',
    status: 'open', title: 'Malformed public record',
    plan: {
      action: 'pr', repo: 'mobius-os/mobius',
      stack: {
        id: 'broken', position: 3, total: 2,
        base_branch: 'main', parent_record_id: '',
      },
    },
  }
  const run = buildContributionRun({ records: [malformed] })

  assert.deepEqual(run.working.map(item => item.kind), ['public'])
  assert.deepEqual(runUnitRecords(run.working[0]).map(record => record.id), [malformed.id])
})

// Stacks (`plan.stack`) were retired on 2026-12-29: old records are ordinary history, one row per pull request.
const layer = (position, extra = {}) => ({
  type: 'pr', repo: 'owner/repo', title: `Layer ${position}`, updated_at: `2026-08-29T00:00:0${position}Z`,
  ...extra,
  plan: { action: 'pr', repo: 'owner/repo', branch: `stack/old/${position}`, ...(extra.plan || {}), stack: {
    id: 'old', name: 'Old stack', position, total: 3, base_branch: position === 1 ? 'main' : `stack/old/${position - 1}`,
    parent_record_id: position === 1 ? '' : `layer-${position - 1}`,
  } },
})

test('old stacked pull requests are ordinary history, each with its own title, outcome and link', () => {
  const merged = layer(1, { id: 'layer-1', status: 'merged', number: 11, url: 'https://github.com/owner/repo/pull/11' })
  const closed = layer(2, { id: 'layer-2', status: 'closed', number: 12, url: 'https://github.com/owner/repo/pull/12' })
  const open = layer(3, { id: 'layer-3', status: 'open', number: 13, url: 'https://github.com/owner/repo/pull/13' })
  const run = buildContributionRun({ records: [merged, closed, open] })

  assert.deepEqual(run.recent.map(item => [item.record.id, item.label, item.detail.split(' · ')[0]]), [
    ['layer-2', '#12 Layer 2', 'Closed'], ['layer-1', '#11 Layer 1', 'Accepted'],
  ])
  assert.deepEqual(run.working.map(item => [item.kind, item.record.id, item.label]), [['public', 'layer-3', '#13 Layer 3']])
  assert.ok([...run.decisions, ...run.working, ...run.recent].every(item => runUnitRecords(item).length === 1))
  assert.equal(findRunItemByRecord(run, 'layer-1').section, 'recent')
})

test('a prepared record of a retired stack is never offered to send: it asks to be prepared again', () => {
  const stacked = prepared('stacked', { plan: { stack: layer(2).plan.stack } })
  const malformed = prepared('malformed', { plan: { stack: 'not a chain' } })
  const run = buildContributionRun({ records: [stacked, malformed], reviewStatus: readyStatus('stacked', 'malformed') })

  assert.deepEqual(run.decisions.map(item => [item.kind, item.record.id]).sort(), [
    ['prepare_again', 'malformed'], ['prepare_again', 'stacked'],
  ])
  for (const item of run.decisions) {
    assert.equal(item.record.attention.type, 'prepare_again')
    assert.match(item.record.attention.message, /no longer sends[\s\S]*prepare it again as its own pull request, or discard it/)
    assert.match(item.detail, /^Prepare this again as its own pull request · mobius-os\/mobius$/)
  }
  assert.equal(stacked.needs_attention, undefined, 'the stored record is not changed')
  assert.equal(run.privateAction, null, 'no agent takes it up on its own')
})

test('an unsent update of an open stacked pull request is offered for discarding, never as a second pull request', () => {
  const update = prepared('update', { number: 13, url: 'https://github.com/mobius-os/mobius/pull/13', plan: { action: 'pr_update', stack: layer(3).plan.stack } })
  const run = buildContributionRun({ records: [update], reviewStatus: readyStatus('update') })

  assert.deepEqual(run.decisions.map(item => [item.kind, item.record.id]), [['drop_update', 'update']])
  const [{ record, detail }] = run.decisions
  assert.match(record.attention.message, /no longer sends\. Its pull request stays on GitHub as it is\. Discard the update/)
  assert.doesNotMatch(`${detail} ${record.attention.title} ${record.attention.message}`, /prepare/i)
  assert.equal(run.privateAction, null, 'no agent takes it up on its own')
})

test('a discarded record of a retired stack stays restorable in the archive', () => {
  const run = buildContributionRun({ records: [layer(1, { id: 'set-aside', status: 'abandoned' })] })
  assert.deepEqual(run.archive.map(item => item.record.id), ['set-aside'])
  assert.equal(run.decisions.length, 0)
})

test('healthy autopilot work stays quiet while human escalation becomes a decision', () => {
  const automated = {
    id: 'auto', type: 'pr', repo: 'mobius-os/mobius', status: 'open',
    title: 'auto', needs_attention: true,
    attention: { type: 'checks_failed' },
    autopilot: { enabled: true, state: 'responding' },
  }
  const human = {
    id: 'human', type: 'pr', repo: 'mobius-os/mobius', status: 'open',
    title: 'human', needs_attention: true,
    attention: { type: 'human_required', message: 'Choose the public response.' },
    autopilot: { enabled: true, state: 'idle' },
  }
  const run = buildContributionRun({ records: [automated, human] })

  assert.equal(run.working.find(item => item.record?.id === 'auto')?.kind, 'autopilot')
  assert.equal(run.decisions.find(item => item.record?.id === 'human')?.kind, 'public_attention')
  assert.equal(run.privateAction, null)
})

test('a stopped follow-up agent is filed as blocked with its reason, never as handling', () => {
  const stopped = (id, attention, autopilot = { enabled: true, state: 'blocked' }) => ({
    id, type: 'pr', repo: 'mobius-os/mobius', status: 'open',
    title: id, needs_attention: true, attention, autopilot,
  })
  const run = buildContributionRun({ records: [
    stopped('overwritten', { type: 'github_activity', message: 'New review from a maintainer.' }),
    stopped('escalated', { type: 'human_required', message: 'A reviewer raised a trade-off.' }),
    stopped('quiet', null),
  ] })
  const byId = id => run.decisions.find(item => item.record?.id === id)

  assert.deepEqual(run.working, [])
  assert.deepEqual(run.decisions.map(item => item.kind), Array(3).fill('public_attention'))
  assert.equal(byId('overwritten').detail, BLOCKED_REASON)
  assert.equal(byId('escalated').detail, 'A reviewer raised a trade-off.')
  assert.equal(byId('quiet').detail, BLOCKED_REASON)
  assert.equal(run.privateAction, null)
})

test('a paused or merely idle follow-up agent is not filed as blocked', () => {
  const event = { type: 'github_activity', message: 'New review from a maintainer.' }
  const record = (id, autopilot) => ({
    id, type: 'pr', repo: 'mobius-os/mobius', status: 'open',
    title: id, needs_attention: true, attention: event, autopilot,
  })
  const run = buildContributionRun({ records: [
    record('idle', { enabled: true, state: 'idle' }),
    record('paused', { enabled: false, state: 'blocked' }),
  ] })

  assert.deepEqual(run.working.map(item => item.record.id), ['idle'])
  assert.deepEqual(run.decisions.map(item => [item.record.id, item.kind]), [['paused', 'private_review']])
})

test('a failed send without a message of its own is not described in reconciliation jargon', () => {
  const source = readFileSync(new URL('../run.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /reconciliation/i)
})

test('agent-owned public follow-up never starts a duplicate private run', () => {
  const record = {
    id: 'auto', type: 'pr', repo: 'mobius-os/mobius', status: 'open',
    title: 'auto', needs_attention: true,
    attention: { type: 'checks_failed' },
    autopilot: { enabled: true, state: 'responding' },
  }
  const run = buildContributionRun({ records: [record] })

  assert.equal(run.working[0].kind, 'autopilot')
  assert.equal(run.privateAction, null)
})

test('agent-handleable attention without autopilot belongs to the one private run', () => {
  const open = {
    id: 'ungranted-open', type: 'pr', repo: 'mobius-os/mobius', status: 'open',
    title: 'Open follow-up', needs_attention: true,
    attention: { type: 'github_activity', message: 'A reviewer left a new comment.' },
  }
  const draft = {
    id: 'ungranted-draft', type: 'pr', repo: 'owner/project', status: 'draft',
    title: 'Draft follow-up', needs_attention: true,
    attention: { type: 'checks_failed', message: 'A required check failed.' },
  }
  const run = buildContributionRun({ records: [open, draft] })

  assert.deepEqual(run.decisions.map(item => item.kind), [
    'private_review', 'private_review',
  ])
  assert.equal(run.decisions.some(item => item.kind === 'public_attention'), false)
  assert.equal(run.decisions.some(item => item.kind === 'mark_ready'), false)
  assert.ok(run.privateAction)
  assert.match(run.privateAction.draft, /reviewer left a new comment/i)
  assert.match(run.privateAction.draft, /required check failed/i)
})

test('human-required prepared attention stays in Needs you and outside private work', () => {
  const record = prepared('owner-choice', {
    needs_attention: true,
    attention: {
      type: 'human_required',
      message: 'Choose whether this public behavior is acceptable.',
    },
  })
  const run = buildContributionRun({
    records: [record], reviewStatus: readyStatus(record.id),
  })

  assert.deepEqual(run.decisions.map(item => item.kind), ['public_attention'])
  assert.equal(run.decisions[0].record.id, record.id)
  assert.equal(run.privateAction, null)
})

test('reviewed work whose source check could not run asks the owner instead of a review', () => {
  const run = buildContributionRun({
    records: [prepared('reconnect'), prepared('transient'), prepared('unchecked')],
    reviewStatus: { byId: {
      reconnect: { state: 'unavailable', code: 'github_reconnect' },
      transient: { state: 'unavailable', code: 'review_unavailable' },
    } },
  })

  const byId = Object.fromEntries(run.decisions.map(item => [item.record.id, item]))
  assert.equal(byId.reconnect.kind, 'check_attention')
  assert.equal(byId.reconnect.reconnect, true)
  assert.match(byId.reconnect.message, /^Reconnect GitHub in Möbius Settings → Accounts/)
  assert.match(byId.reconnect.detail, /^Reconnect GitHub to send · /)
  assert.equal(byId.transient.kind, 'check_attention')
  assert.equal(byId.transient.reconnect, false)
  assert.match(byId.transient.message, /could not be checked just now/)
  // A record with no row in a successful check is still unknown work.
  assert.equal(byId.unchecked.kind, 'private_review')
  assert.equal(run.privateAction.count, 1, 'only the unchecked record is private work')
})

test('a failed status request never turns reviewed work into review work', () => {
  const run = buildContributionRun({
    records: [prepared('reviewed')],
    reviewStatus: { state: 'unavailable', byId: {} },
  })

  assert.deepEqual(run.decisions.map(item => item.kind), ['check_attention'])
  assert.match(run.decisions[0].message, /could not be checked just now/)
  assert.equal(run.privateAction, null)
})

test('a status request still loading keeps reviewed work out of review work', () => {
  const loading = buildContributionRun({
    records: [prepared('reviewed')],
    reviewStatus: { state: 'loading', byId: {} },
  })
  // It is the owner's to send, so it is listed from the start rather than once the check answers.
  assert.deepEqual(loading.decisions.map(item => item.kind), ['checking_source'])
  assert.deepEqual(loading.working, [])
  assert.equal(loading.privateAction, null)
  // A reload keeps the previous answer meanwhile.
  const reloading = buildContributionRun({
    records: [prepared('reviewed')],
    reviewStatus: { state: 'loading', byId: { reviewed: { state: 'unavailable', code: 'review_unavailable' } } },
  })
  assert.deepEqual(reloading.decisions.map(item => item.kind), ['check_attention'])
})

test('incoming-only project is alignment work, never preparation', () => {
  const run = buildContributionRun({ projects: [{
    key: 'demo', name: 'Demo', canonical_repo: 'owner/demo',
    incomingFiles: 4, outgoingFiles: 0, contributions: [],
  }] })

  assert.equal(run.projects[0].kind, 'align')
  assert.notEqual(run.projects[0].kind, 'prepare')
})

test('project kinds preserve candidate, ambiguous, conflict, and active-review work', () => {
  const base = {
    kind: 'platform', available: true, semanticAvailable: true,
    workingFiles: 0, localFiles: 1, compatibleFiles: 0, conflictFiles: 0,
    incomingFiles: 0, outgoingFiles: 1, contributions: [], origin: { sha: 'shared' },
  }
  const run = buildContributionRun({ projects: [
    { ...base, key: 'candidate', name: 'Candidate' },
    { ...base, key: 'both', name: 'Both', incomingFiles: 1 },
    { ...base, key: 'conflict', name: 'Conflict', conflictFiles: 1 },
    { ...base, key: 'review', name: 'Review', contributions: [{ id: 'pr' }] },
  ] })

  assert.deepEqual(Object.fromEntries(run.projects.map(row => [row.project.key, row.kind])), {
    candidate: 'prepare',
    both: 'sort',
    conflict: 'sort',
    review: 'sort',
  })
})

test('global run rows retain their owning project identity', () => {
  const project = {
    key: 'demo', kind: 'external', name: 'Demo', canonical_repo: 'owner/demo',
    available: false, state: 'unavailable', contributions: [],
    incomingFiles: 0, outgoingFiles: 0,
  }
  const record = prepared('mapped', {
    repo: 'owner/demo',
    plan: { repo: 'owner/demo' },
  })
  const run = buildContributionRun({
    records: [record],
    reviewStatus: readyStatus(record.id),
    projects: [project],
  })

  assert.equal(run.decisions[0].project, project)
  assert.equal(run.projects[0].project, project)
})

test('merged app handoff finishes automatically in Working', () => {
  const record = {
    id: 'app', type: 'pr', repo: 'mobius-os/app-demo', status: 'merged',
    title: 'Demo app',
    plan: { after_merge: { action: 'connect_app' } },
  }
  const run = buildContributionRun({ records: [record] })

  assert.equal(run.decisions.length, 0)
  assert.equal(run.working[0].kind, 'connecting')
  assert.equal(run.recent.length, 0)
})

test('personal drafts are decisions while relay drafts remain honest work in motion', () => {
  const personal = { id: 'personal', type: 'pr', repo: 'owner/repo', status: 'draft', title: 'Personal' }
  const relay = {
    id: 'relay', type: 'pr', repo: 'owner/repo', status: 'draft', title: 'Relay',
    submission_mode: 'mobius-bot',
  }
  const run = buildContributionRun({ records: [personal, relay] })

  assert.equal(run.decisions.find(item => item.record?.id === 'personal')?.kind, 'mark_ready')
  assert.equal(run.working.find(item => item.record?.id === 'relay')?.kind, 'public')
})

test('ready reconciliation outranks attention and durable failure is not a clean retry', () => {
  const inFlight = {
    id: 'in-flight', type: 'pr', repo: 'owner/repo', status: 'draft',
    title: 'In flight', needs_attention: true, attention: { type: 'human_required' },
    readying: { expected_head_sha: HEAD },
  }
  const failed = {
    id: 'failed', type: 'pr', repo: 'owner/repo', status: 'draft',
    title: 'Failed', last_ready_error: 'Disable auto-merge first.',
    last_ready_error_code: 'ready_auto_merge_enabled',
  }
  const run = buildContributionRun({ records: [inFlight, failed] })

  assert.equal(run.working.find(item => item.record?.id === 'in-flight')?.kind, 'publishing')
  assert.equal(run.decisions.find(item => item.record?.id === 'failed')?.kind, 'ready_attention')
  assert.equal(run.decisions.some(item => item.kind === 'mark_ready'), false)
})

test('a durable submit failure returns to the one private run before any retry', () => {
  const failed = prepared('failed-send', { last_submit_error: 'The pushed head was not confirmed.' })
  const run = buildContributionRun({
    records: [failed], reviewStatus: readyStatus('failed-send'),
  })

  assert.deepEqual(run.decisions.map(item => [item.kind, item.needs]), [['private_review', 'send']])
  assert.equal(run.decisions.some(item => item.kind === 'publish'), false)
  assert.ok(run.privateAction)
  assert.match(run.privateAction.draft, /pushed head was not confirmed/i)
})

test('durable private repair outranks a stale responding-autopilot mirror', () => {
  const broken = prepared('autopilot-repair', {
    last_submit_error: 'Merge conflict',
    needs_attention: true,
    attention: { type: 'changes_requested' },
    autopilot: { enabled: true, state: 'responding' },
  })
  const run = buildContributionRun({
    records: [broken], reviewStatus: readyStatus(broken.id),
  })

  assert.deepEqual(run.decisions.map(item => item.kind), ['private_review'])
  assert.ok(run.privateAction)
  assert.match(run.privateAction.draft, /Merge conflict/)
})

test('run revision is stable for ordering and changes with represented work', () => {
  const first = prepared('first')
  const second = prepared('second')
  const options = { reviewStatus: readyStatus('first', 'second') }
  const one = buildContributionRun({ ...options, records: [first, second] })
  const reordered = buildContributionRun({ ...options, records: [second, first] })
  const changed = buildContributionRun({
    ...options,
    records: [{ ...first, status: 'open' }, second],
  })

  assert.equal(one.revision, reordered.revision)
  assert.notEqual(one.revision, changed.revision)

  const needsRefresh = buildContributionRun({
    records: [first], reviewStatus: { byId: { first: { state: 'needs_refresh' } } },
  })
  const ready = buildContributionRun({
    records: [first], reviewStatus: readyStatus('first'),
  })
  assert.notEqual(needsRefresh.revision, ready.revision)
})

test('a row that is shown keeps its place whatever is written, and a new one joins where the run puts it', () => {
  const item = (id, kind = 'publish') => ({ id: `${kind}:${id}`, kind, unit: { type: 'record', id } })
  const places = new Map()
  const shown = items => keepPlaces(places, 'list', items).map(entry => entry.unit.id)
  assert.deepEqual(shown([item('c'), item('b'), item('a')]), ['c', 'b', 'a'], 'the first time, the run\'s own order')
  assert.deepEqual(shown([item('a', 'private_review'), item('c'), item('b')]), ['c', 'b', 'a'], 'a was written, and it changed kind')
  assert.deepEqual(shown([item('new'), item('a'), item('c'), item('b')]), ['new', 'c', 'b', 'a'], 'the newest joins on top')
  assert.deepEqual(shown([item('b'), item('later'), item('new'), item('a')]), ['new', 'b', 'later', 'a'], 'c left; later joins behind the row it follows')
  assert.deepEqual(keepPlaces(places, 'another list', [item('a'), item('b')]).map(entry => entry.unit.id), ['a', 'b'])
})

test('recent outcomes are bounded newest first', () => {
  const records = Array.from({ length: 5 }, (_, index) => ({
    id: `done-${index}`, type: 'pr', repo: 'owner/repo', status: 'merged',
    title: `Done ${index}`, updated_at: `2026-08-29T00:00:0${index}Z`,
  }))
  const run = buildContributionRun({ records, recentLimit: 2 })

  assert.deepEqual(run.recent.map(item => item.record.id), ['done-4', 'done-3'])
})

test('dismissed work remains reachable outside the cosmetic Recent bound', () => {
  const merged = Array.from({ length: 13 }, (_, index) => ({
    id: `merged-${index}`, type: 'pr', repo: 'owner/repo', status: 'merged',
    title: `Merged ${index}`, updated_at: `2026-08-29T00:00:${String(index).padStart(2, '0')}Z`,
  }))
  const abandoned = {
    id: 'restore-me', type: 'pr', repo: 'owner/repo', status: 'abandoned',
    title: 'Restore me', updated_at: '2026-08-01T00:00:00Z',
  }
  const run = buildContributionRun({ records: [...merged, abandoned], recentLimit: 12 })

  assert.equal(run.recent.length, 12)
  assert.equal(run.archive.length, 1)
  assert.equal(findRunItemByRecord(run, 'restore-me')?.section, 'archive')
})
