import assert from 'node:assert/strict'
import test from 'node:test'
import { mergePull, pullAction, requestReviewMany } from '../collaboration.js'
import { askOwner } from '../owner-grant.js'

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
