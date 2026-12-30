// Möbius passes on 60 GitHub reads a minute: one too many waits its turn instead of failing the screen that asked (api.js runGraphql).
import assert from 'node:assert/strict'
import test from 'node:test'
import { runGraphql } from '../api.js'

const flush = async () => { for (let n = 0; n < 20; n += 1) await Promise.resolve() }
const refused = (status, body) => new Response(JSON.stringify(body), { status })
const answered = () => new Response(JSON.stringify({ data: { ok: true } }), { status: 200 })

test('a read refused for being one too many goes on by itself, and one asked meanwhile waits with it', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  let busy = true
  const asked = []
  t.mock.method(globalThis, 'fetch', async (url, options) => { asked.push(JSON.parse(options.body).query); return busy ? refused(429, { error: 'Rate limit exceeded: 60 per 1 minute' }) : answered() })
  const first = runGraphql('t', 'a')
  await flush()
  const second = runGraphql('t', 'b')
  await flush()
  assert.deepEqual(asked, ['a'], 'the second is not sent into a refusal')
  busy = false
  t.mock.timers.tick(10000)
  assert.deepEqual([await first, await second], [{ ok: true }, { ok: true }])
  assert.deepEqual(asked, ['a', 'a', 'b'])
})

test('GitHub\'s own refusal of a burst waits too; any other refusal answers at once, and a minute of refusals ends', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000000 })
  const answers = [refused(403, { message: 'You have exceeded a secondary rate limit' }), answered(), refused(403, { message: 'Forbidden' })]
  t.mock.method(globalThis, 'fetch', async () => answers.shift() || refused(429, {}))
  const burst = runGraphql('t', 'a')
  await new Promise(resolve => setImmediate(resolve))
  t.mock.timers.tick(59000)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(answers.length, 2, 'GitHub is left alone for a whole minute')
  t.mock.timers.tick(1000)
  assert.deepEqual(await burst, { ok: true })
  assert.equal(await runGraphql('t', 'b'), null)
  let ended = false
  const never = runGraphql('t', 'c').then(data => { ended = true; return data })
  for (let n = 0; n < 8; n += 1) { await new Promise(resolve => setImmediate(resolve)); t.mock.timers.tick(10000) }
  assert.equal(await never, null)
  assert.ok(ended)
})
