import test from 'node:test'
import assert from 'node:assert/strict'

import { autopilotRequestBody, fetchGithubStatus, setAutopilot } from '../api.js'
import { AUTOPILOT_CHOICES_CAPABILITY, autopilotChoicesOffered, escalationChoices } from '../autopilot.js'

test('GitHub status preserves the autopilot capability field', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    connected: true,
    login: 'octocat',
    autopilot_available: true,
  }), { status: 200, headers: { 'content-type': 'application/json' } })
  try {
    const status = await fetchGithubStatus('token')
    assert.equal(status.autopilotAvailable, true)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('an older backend leaves autopilot unavailable', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    connected: true,
    login: 'octocat',
  }), { status: 200, headers: { 'content-type': 'application/json' } })
  try {
    const status = await fetchGithubStatus('token')
    assert.equal(status.autopilotAvailable, false)
  } finally {
    globalThis.fetch = originalFetch
  }
})

// ---- Your choice: the owner's picks go back with Resume ------------------------------------------------------------------------------

const PICKS = [{ choice: 'c1', answer: 'a' }, { choice: 'c2', answer: 'other', text: 'Keep both.' }]

test('Resume carries the owner’s picks only when there are some; a plain resume is today’s body exactly', () => {
  assert.deepEqual(autopilotRequestBody({ enabled: true }), { enabled: true })
  assert.deepEqual(autopilotRequestBody({ enabled: true, picks: null }), { enabled: true })
  assert.deepEqual(autopilotRequestBody({ enabled: true, picks: PICKS }), { enabled: true, picks: PICKS })
  assert.deepEqual(autopilotRequestBody({ enabled: true, pushMode: 'ask', repo: 'o/r', number: 3, head: 'abc', picks: PICKS }), { enabled: true, push_mode: 'ask', repo: 'o/r', number: 3, head_sha: 'abc', picks: PICKS })
  assert.deepEqual(autopilotRequestBody({ enabled: false }), { enabled: false })
})

test('Continue with my choices resumes through the same call, with the picks in its body, and Resume without choosing sends none', async () => {
  const originalFetch = globalThis.fetch
  const bodies = []
  globalThis.fetch = async (url, init) => { bodies.push([url, JSON.parse(init.body)]); return new Response(JSON.stringify({ enabled: true }), { status: 200, headers: { 'content-type': 'application/json' } }) }
  try {
    assert.deepEqual(await setAutopilot({ appId: 5, token: 't', recordId: 'rec-1', enabled: true, picks: PICKS }), { ok: true, enabled: true, pushMode: '' })
    assert.deepEqual(await setAutopilot({ appId: 5, token: 't', recordId: 'rec-1', enabled: true }), { ok: true, enabled: true, pushMode: '' })
  } finally { globalThis.fetch = originalFetch }
  assert.deepEqual(bodies, [['/api/github/contributions/5/rec-1/autopilot', { enabled: true, picks: PICKS }], ['/api/github/contributions/5/rec-1/autopilot', { enabled: true }]])
})

test('Stop following is the same call with enabled false, and carries nothing else', async () => {
  const originalFetch = globalThis.fetch
  const bodies = []
  globalThis.fetch = async (url, init) => { bodies.push([url, JSON.parse(init.body)]); return new Response(JSON.stringify({ enabled: false }), { status: 200, headers: { 'content-type': 'application/json' } }) }
  try {
    assert.deepEqual(await setAutopilot({ appId: 5, token: 't', recordId: 'rec-1', enabled: false }), { ok: true, enabled: false, pushMode: '' })
  } finally { globalThis.fetch = originalFetch }
  assert.deepEqual(bodies, [['/api/github/contributions/5/rec-1/autopilot', { enabled: false }]])
})

test('a refusal of the picks is the platform’s own sentence, and nothing is claimed as resumed', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ detail: 'Those picks do not answer the questions the agent asked.' }), { status: 422, headers: { 'content-type': 'application/json' } })
  try {
    assert.deepEqual(await setAutopilot({ appId: 5, token: 't', recordId: 'rec-1', enabled: true, picks: PICKS }), { error: 'Those picks do not answer the questions the agent asked.' })
  } finally { globalThis.fetch = originalFetch }
})

test('the host offers picking only by a plain true of the one capability, read the way owner_confirm is', () => {
  assert.equal(AUTOPILOT_CHOICES_CAPABILITY, 'autopilot_choices')
  assert.equal(autopilotChoicesOffered({ autopilot_choices: true, owner_confirm: true }), true)
  for (const capabilities of [null, undefined, {}, { autopilot_choices: false }, { autopilot_choices: 'true' }, { autopilot_choices: 1 }, { owner_confirm: true }]) assert.equal(autopilotChoicesOffered(capabilities), false, JSON.stringify(capabilities))
})

test('questions come from an escalation that waits on the owner, and only when every one is readable', () => {
  const question = { id: 'c1', title: 'T', ask: 'Which?', options: [{ id: 'a', label: 'A', recommended: true }, { id: 'b', label: 'B' }] }
  const record = (attention, extra = {}) => ({ id: 'r', needs_attention: true, attention: { type: 'human_required', message: 'm', ...attention }, ...extra })
  assert.equal(escalationChoices(record({ choices: [question] }))[0].options[1].detail, '')
  assert.equal(escalationChoices(record({})), null)
  assert.equal(escalationChoices(record({ choices: [{ ...question, options: [question.options[0]] }] })), null, 'one option is no choice')
  assert.equal(escalationChoices(record({ choices: [question] }, { needs_attention: false })), null, 'an escalation that was cleared asks nothing')
  assert.equal(escalationChoices(record({ type: 'github_activity', choices: [question] })), null)
  assert.equal(escalationChoices(null), null)
})
