import assert from 'node:assert/strict'
import test from 'node:test'
import { mergePull, pullAction, requestReviewMany } from '../collaboration.js'
import { askOwner, publishConfirm, publishConfirmOffered } from '../owner-grant.js'

const HEAD = 'a'.repeat(40)
const pr = { number: 7, headRefOid: HEAD, repository: { nameWithOwner: 'owner/repo' } }
const body = { repo: 'owner/repo', number: 7, head_sha: HEAD }

test('the shell is asked first for exactly the request that is then sent; a cancel or a refusal sends nothing', async () => {
  const order = []
  const realFetch = globalThis.fetch
  const sheet = { next: true } // true: confirmed, false: the owner closed the sheet, an Error: the platform refused
  globalThis.window = { mobius: { ownerGrant: { request: async (...args) => { order.push(['shell', ...args]); if (sheet.next instanceof Error) throw sheet.next; return sheet.next } } } }
  globalThis.fetch = async (url, options) => { order.push(['fetch', url, JSON.parse(options.body)]); return new Response(JSON.stringify({ state: 'merged', merge_sha: 'abc' })) }
  const onConfirmed = () => order.push(['confirmed']) // the app's own sheet says "Merging…" only from here
  try {
    const merged = await mergePull('t', 3, pr, { method: 'squash', shellConfirm: askOwner, onConfirmed })
    assert.deepEqual(merged, { ok: true, state: 'merged', mergeSha: 'abc' })
    assert.deepEqual(order, [['shell', 'merge', {}, { ...body, method: 'squash' }], ['confirmed'], ['fetch', '/api/github/contributions/3/pulls/merge', { ...body, method: 'squash' }]])

    order.length = 0
    const note = { people: ['sam'], note: '@sam please approve.' }
    await pullAction('t', 3, pr, 'ask-approval', note, { shellConfirm: askOwner })
    assert.deepEqual(order[0], ['shell', 'ask_approval', {}, { ...body, ...note }], 'the machine’s action id, and the body the platform will get')
    assert.deepEqual(order[1].slice(1), ['/api/github/contributions/3/pulls/ask-approval', { ...body, ...note }])

    order.length = 0
    sheet.next = false
    assert.deepEqual(await mergePull('t', 3, pr, { shellConfirm: askOwner, onConfirmed }), { cancelled: true })
    sheet.next = new Error('That pull request changed. Look at it again.')
    assert.deepEqual(await pullAction('t', 3, pr, 'close', {}, { shellConfirm: askOwner, onConfirmed }), { error: 'That pull request changed. Look at it again.' })
    assert.deepEqual(order.map(call => call[0]), ['shell', 'shell'], 'nothing was sent, and the app’s sheet never said it was at work')

    // Without the shell's sheet (a Möbius that does not offer it) nothing is asked and the request goes as before.
    order.length = 0
    await mergePull('t', 3, pr)
    await pullAction('t', 3, pr, 'close')
    assert.deepEqual(order.map(call => call[0]), ['fetch', 'fetch'])
  } finally { delete globalThis.window; globalThis.fetch = realFetch }
})

test('Request review is confirmed in Möbius’s sheet under its own action id, for one PR or for each of several; a cancel stops the rest', async () => {
  const order = []
  const realFetch = globalThis.fetch
  const answers = [true, false] // the owner confirms the first PR's request and closes the sheet on the second
  globalThis.window = { mobius: { ownerGrant: { request: async (...args) => { order.push(['shell', args[0], args[2].number]); return answers.shift() ?? true } } } }
  globalThis.fetch = async (url, options) => { order.push(['fetch', JSON.parse(options.body).number]); return new Response(JSON.stringify({ state: 'requested', observed_head_sha: HEAD })) }
  const other = { ...pr, number: 8 }
  try {
    const outcome = await requestReviewMany('t', 3, [pr, other, { ...pr, number: 9 }], ['sam'], { shell: { shellConfirm: askOwner } })
    assert.deepEqual(outcome, { error: 'Asked on #7. You closed Möbius’s sheet before the rest, so nothing more was sent.' })
    assert.deepEqual(order, [['shell', 'request_review', 7], ['fetch', 7], ['shell', 'request_review', 8]])

    order.length = 0
    answers.length = 0; answers.push(false)
    assert.deepEqual(await requestReviewMany('t', 3, [pr, other], ['sam'], { shell: { shellConfirm: askOwner } }), { cancelled: true }, 'nothing asked yet: a plain cancel')
    assert.deepEqual(order, [['shell', 'request_review', 7]])

    order.length = 0
    assert.deepEqual(await pullAction('t', 3, pr, 'request-review', { reviewers: ['sam'] }, { shellConfirm: askOwner }), { ok: true, state: 'requested', observedHead: HEAD })
    assert.deepEqual(order, [['shell', 'request_review', 7], ['fetch', 7]])
  } finally { delete globalThis.window; globalThis.fetch = realFetch }
})

test('an action on several PRs says before each question that Möbius asks, and after each yes that it is at work', async () => {
  const order = [], realFetch = globalThis.fetch
  globalThis.fetch = async () => { order.push('sent'); return new Response(JSON.stringify({ state: 'requested', observed_head_sha: HEAD })) }
  const shell = { shellConfirm: async () => { order.push('sheet'); return null }, onAsking: () => order.push('asking'), onConfirmed: () => order.push('at work') }
  try {
    const two = [7, 8].map(number => ({ ...pr, number, author: { login: 'me' } }))
    assert.equal((await requestReviewMany('t', 3, two, ['sam'], { shell })).ok, true)
    assert.deepEqual(order, ['asking', 'sheet', 'at work', 'sent', 'asking', 'sheet', 'at work', 'sent'])
    order.length = 0
    await pullAction('t', 3, pr, 'close', {}, { onAsking: shell.onAsking })
    assert.deepEqual(order, ['sent'], 'a Möbius without the sheet asks nothing')
  } finally { globalThis.fetch = realFetch }
})

test('a send, an update, Ready and Assign ask for exactly the request then sent; closing the sheet sends nothing', async () => {
  const { markContributionReady, submitContribution, updateContribution } = await import('../api.js')
  const { assignPulls } = await import('../collaboration.js')
  const order = []
  const realFetch = globalThis.fetch
  let answer = true
  const shellConfirm = async (...args) => { order.push(['shell', ...args]); return answer === true ? null : answer }
  const onAsking = asking => order.push(['asking', asking])
  globalThis.fetch = async (url, options) => { order.push(['fetch', url, JSON.parse(options.body)]); return new Response(JSON.stringify({ record: { id: 'r1', status: 'open' } })) }
  const rec = { id: 'r1', last_submit_push_sha: HEAD }
  const at = path => `/api/github/contributions/3/${path}`
  const writes = {
    submit: { send: () => submitContribution({ appId: 3, token: 't', rec, autopilot: false, publicationStage: 'draft', expectedRecord: rec, shellConfirm, onAsking }),
      operation: 'submit', path: at('r1/submit'), body: { autopilot: false, publication_stage: 'draft', expected_record: rec } },
    update: { send: () => updateContribution({ appId: 3, token: 't', rec, expectedRecord: rec, shellConfirm, onAsking }),
      operation: 'update_existing', path: at('r1/update-existing'), body: { expected_record: rec } },
    ready: { send: () => markContributionReady({ appId: 3, token: 't', rec, shellConfirm, onAsking }),
      operation: 'ready', path: at('r1/ready'), body: { expected_head_sha: HEAD } },
  }
  try {
    for (const { send, operation, path, body: sent } of Object.values(writes)) {
      order.length = 0; answer = true
      assert.ok((await send()).ok)
      assert.deepEqual(order, [['asking', true], ['shell', 'publish', { record_id: 'r1' }, { operation, ...sent }], ['asking', false], ['fetch', path, sent]])

      order.length = 0; answer = { cancelled: true }
      const closed = await send()
      assert.equal(closed.cancelled, true); assert.equal(closed.notAttempted, true)
      answer = { error: 'This contribution changed.' }
      const refused = await send()
      assert.equal(refused.error, 'This contribution changed.'); assert.equal(refused.notAttempted, true); assert.equal(refused.cancelled, undefined)
      assert.ok(order.every(([kind]) => kind !== 'fetch'))
    }
    const request = { ...body, head_sha: undefined, expected_head_sha: HEAD, assignee: 'sam' }
    delete request.head_sha
    order.length = 0; answer = true
    assert.deepEqual(await assignPulls('t', 3, [pr], 'sam', { shellConfirm }), [{ key: 'owner/repo#7', ok: true }])
    assert.deepEqual(order, [['shell', 'assign_review', {}, request], ['fetch', at('assign-review'), request]])
    order.length = 0; answer = { cancelled: true }
    assert.deepEqual((await assignPulls('t', 3, [pr, { ...pr, number: 8 }], 'sam', { shellConfirm })).map(item => item.ok), [false, false])
    assert.equal(order.length, 1, 'closing the sheet stops the rest')
  } finally { globalThis.fetch = realFetch }
})

test('a Möbius refusal for lack of a confirmation is a certified non-attempt, in its own words', async () => {
  const { markContributionReady, submitContribution, updateContribution } = await import('../api.js')
  const realFetch = globalThis.fetch
  const detail = { code: 'owner_grant_required', message: 'This needs your confirmation in Möbius. Confirm it there, then try again.' }
  globalThis.fetch = async () => new Response(JSON.stringify({ detail }), { status: 403 })
  try {
    for (const write of [submitContribution, updateContribution, markContributionReady]) {
      const outcome = await write({ appId: 3, token: 't', rec: { id: 'r1' } })
      assert.equal(outcome.notAttempted, true)
      assert.equal(outcome.error, detail.message)
    }
  } finally { globalThis.fetch = realFetch }
})

test('sends are confirmed in Möbius only where it asks for them', () => {
  const real = globalThis.window
  globalThis.window = { mobius: { ownerGrant: { request() {} } } }
  try {
    assert.equal(publishConfirmOffered({ owner_confirm: true, publish_confirm: true }), true)
    assert.equal(publishConfirmOffered({ owner_confirm: true }), false)
    assert.equal(publishConfirmOffered(null), false)
  } finally { globalThis.window = real }
})

test('until it knows whether Möbius asks, a send finds out first and never goes out on a guess', async () => {
  const { submitContribution } = await import('../api.js')
  const real = globalThis.window, realFetch = globalThis.fetch
  const asked = [], sent = []
  globalThis.window = { mobius: { ownerGrant: { request: async (...args) => { asked.push(args); return true } } } }
  globalThis.fetch = async url => { sent.push(url); return new Response(JSON.stringify({ record: { id: 'r1', status: 'open' } })) }
  const send = learn => submitContribution({ appId: 3, token: 't', rec: { id: 'r1' }, shellConfirm: publishConfirm(null, learn) })
  try {
    const failed = await send(async () => { throw new Error('offline') })
    assert.equal(failed.notAttempted, true)
    assert.match(failed.error, /Nothing was sent; try again/)
    assert.deepEqual([asked.length, sent.length], [0, 0])

    assert.ok((await send(async () => ({ owner_confirm: true, publish_confirm: true }))).ok)
    assert.deepEqual([asked.length, sent.length], [1, 1])
    assert.ok((await send(async () => ({}))).ok, 'an older Möbius asks nothing')
    assert.deepEqual([asked.length, sent.length], [1, 2])

    assert.equal(publishConfirm({ owner_confirm: true }, null), null)
    assert.equal(publishConfirm({ owner_confirm: true, publish_confirm: true }, null), askOwner)
  } finally { globalThis.window = real; globalThis.fetch = realFetch }
})

test('a new send from Möbius’s own account that Möbius will not start is a certified non-attempt', async () => {
  const { submitContributionViaMobius } = await import('../api.js')
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ detail: { code: 'owner_grant_required', message: 'Nothing was sent.' } }), { status: 403 })
  try {
    const outcome = await submitContributionViaMobius({ appId: 3, token: 't', rec: { id: 'r1' }, expectedRecord: {} })
    assert.equal(outcome.notAttempted, true); assert.equal(outcome.error, 'Nothing was sent.')
  } finally { globalThis.fetch = realFetch }
})
