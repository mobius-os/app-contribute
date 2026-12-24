// The cards that ask the owner to choose: the Review tab's answer that waits for choices (ResponseCard → ChoosingCard), the small note a
// decided point wears on the Replies-ready card, and the follow-up agent's hand-back (PullEscalation). One picker (ChoicePicker) serves both.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { frontendModules, renderModule } from './render-harness.mjs'
import { normalizeResult, picksOf, responseView } from '../respond-result.js'

const example = () => JSON.parse(readFileSync(new URL('./fixtures/respond-result.example.json', import.meta.url), 'utf8'))
const shared = JSON.parse(readFileSync(new URL('./fixtures/respond-choices.cases.json', import.meta.url), 'utf8'))
const HEAD = 'b'.repeat(40)
const SENT = '2026-12-01T10:00:00Z'
const pr = { number: 7, title: 'Add the thing', headRefOid: HEAD, baseRefName: 'main', url: 'https://github.com/owner/repo/pull/7', repository: { nameWithOwner: 'owner/repo' } }

let renderer
async function render(t, name, props) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { ResponseCard } from './ui/ResponseCard.jsx'
    import { PullEscalation } from './ui/PullEscalation.jsx'
    const components = { ResponseCard, PullEscalation }
    export function render(name, props) { return renderToStaticMarkup(React.createElement(components[name], props)) }
  `)
  return (await renderer).render(name, props)
}
const texts = html => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const buttons = html => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(match => texts(match[1])).filter(Boolean)
const asking = (patch = {}) => ({ ...example(), state: 'choosing', choices: shared.valid.slice(0, 2), points: example().points.slice(0, 1), replies: [], description: null, ...patch })
const view = (patch = {}, picksFile = null) => {
  const result = normalizeResult(asking(patch))
  return responseView([{ slug: 'owner__repo__7', result, decision: null, picks: picksFile && picksOf(result, picksFile) }], pr)
}
const picksFile = { version: 1, result_id: example().id, digest: example().digest, at: SENT, picks: [{ choice: 'c1', answer: 'a' }, { choice: 'c2', answer: 'other', text: 'Keep both.' }] }
const card = (t, response, props = {}) => render(t, 'ResponseCard', { pr, response, onPost() { throw new Error('Post is not offered') }, onDiscard() {}, onContinue() {}, ...props })

test('an answer waiting for choices says so, lists what is done, and asks each question as plain text with its options', async t => {
  const html = await card(t, view())
  if (!html) return
  const text = texts(html)
  assert.match(text, /Waiting for your choices/)
  assert.match(text, /2 points can be fixed more than one way, and the way changes how it behaves\. Pick one for each\. The rest is already done\./)
  assert.match(html, /data-ending="fixed"/, 'the clear point that was fixed is listed')
  for (const choice of shared.valid.slice(0, 2)) {
    assert.ok(text.includes(choice.title), choice.title)
    assert.ok(text.includes(choice.ask), choice.ask)
    for (const option of choice.options) assert.ok(text.includes(option.label), option.label)
  }
  assert.equal((html.match(/<input type="radio"/g) || []).length, (2 + 2) + (3 + 2), 'each question: its options, Something else…, Don’t change it')
  assert.equal((text.match(/Something else…/g) || []).length, 2)
  assert.equal((text.match(/Don’t change it/g) || []).length, 2)
  assert.equal((text.match(/Recommended/g) || []).length, 2, 'one recommended option for each question, never more')
  assert.match(text, /Small · Low risk/, 'what an option costs, as small facts')
  assert.doesNotMatch(html, /<textarea/, 'the words box opens only for Something else…')
  assert.match(text, /Your choice sam ui\/Connection\.jsx:54/, 'who raised it and where')
})

test('the card offers the choice, never Post: its buttons are the ones the mockup shows, and Continue starts off', async t => {
  const html = await card(t, view())
  if (!html) return
  assert.deepEqual(buttons(html), ['Let the agent choose the rest', 'Reply in chat', 'Discard', 'Continue with my choices'])
  assert.match(html, /<button type="button" class="co-btn co-btn-primary" disabled="">Continue with my choices<\/button>/, 'nothing chosen yet')
  const text = texts(html)
  assert.match(text, /0 of 2 chosen · or let the agent choose the rest/)
  assert.match(text, /Nothing is pushed or posted\. After you continue, the agent finishes and this card becomes Replies ready ?, with Post as today\./)
  assert.doesNotMatch(text, /Copy replies|What Post will do|replies, word for word/)
})

test('the questions are plain text: a reviewer’s markup in a title or an option is shown as written, never run', async t => {
  const hostile = [{ ...shared.valid[0], title: '<img src=x onerror=alert(1)>', ask: '**bold** <b>b</b>', options: shared.valid[0].options.map(option => ({ ...option, detail: '<script>x</script>' })) }]
  const html = await card(t, view({ choices: hostile }))
  if (!html) return
  assert.doesNotMatch(html, /<img |<script|<b>b<\/b>/)
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'))
  assert.ok(html.includes('**bold**'), 'and no markdown is applied')
})

test('while the agent holds the PR the card is quiet: Continue is off with the reason, and a question waiting on a card of its own says so', async t => {
  const running = await card(t, view(), { chat: { state: 'running' } })
  if (!running) return
  assert.match(running, /<button type="button" class="co-btn co-btn-primary" disabled="">Continue with my choices<\/button>/)
  assert.match(texts(running), /The agent is working on this PR right now\./)
  assert.match(texts(await card(t, view(), { chat: { state: 'needs_answer' } })), /waiting for your answer to its own card/)
})

test('a PR you can only read shows the questions and offers no button', async t => {
  const html = await card(t, view(), { readOnly: true })
  if (!html) return
  assert.deepEqual(buttons(html), [])
  assert.equal((html.match(/<input type="radio"[^>]*disabled=""/g) || []).length, 9)
})

test('after Continue the card says what was sent and waits for the agent, with Send again only once it is clear the message did not start it', async t => {
  const sentView = view({}, picksFile)
  const starting = await card(t, sentView, { now: Date.parse(SENT) + 2000 })
  if (!starting) return
  assert.match(texts(starting), /Sent to the agent bbbbbbb The agent is starting\. This takes a few seconds\./)
  assert.deepEqual(buttons(starting), ['Open chat'])
  assert.doesNotMatch(starting, /<input type="radio"/, 'the questions are answered: no picker')
  assert.match(texts(starting), /Your choice A working connection is removed before the new one is proven Way a/)
  assert.match(texts(starting), /Your own way/, 'words typed by the owner are summed up, not repeated as an instruction')
  const working = await card(t, sentView, { now: Date.parse(SENT) + 120000, chat: { state: 'running' } })
  assert.match(texts(working), /Continuing with your choices bbbbbbb The agent is finishing with your choices\. This card becomes Replies ready when it saves its answer\./)
  assert.deepEqual(buttons(working), [], 'the box above the card, which the Review tab draws while the conversation works, offers the chat')
  const stopped = await card(t, sentView, { now: Date.parse(SENT) + 120000 })
  assert.match(texts(stopped), /Your choices were sent bbbbbbb The agent has not saved its answer yet\. Send your choices again, or open the chat\./)
  assert.deepEqual(buttons(stopped), ['Send again', 'Open chat', 'Discard'])
  const failed = await card(t, sentView, { now: Date.parse(SENT) + 2000, error: 'Could not reach Möbius. Send again.' })
  assert.deepEqual(buttons(failed), ['Send again', 'Open chat', 'Discard'], 'a message that did not go is no "starting"')
  assert.match(failed, /role="alert"[^>]*>Could not reach Möbius\. Send again\./)
})

test('a Replies-ready card shows a small Your choice note on the points the owner’s pick decided, and the agent’s pick says whose it was', async t => {
  const notes = [{ id: 'c1', answer: 'a', label: 'Keep the old connection until the new one passes its check' }, { id: 'c2', answer: 'none', label: 'Not changed, reply instead' }, { id: 'c3', answer: 'agent', label: 'Don’t hold the lock while Google answers' }]
  const points = example().points.slice(0, 3).map((point, index) => ({ ...point, choice: notes[index] }))
  const ready = responseView([{ slug: 'owner__repo__7', result: normalizeResult({ ...example(), points }), decision: null }], pr)
  const html = await card(t, ready)
  if (!html) return
  const text = texts(html)
  assert.equal((text.match(/Your choice/g) || []).length, 3)
  assert.match(text, /Your choice Keep the old connection until the new one passes its check/)
  assert.match(text, /Your choice Not changed, reply instead/)
  assert.match(text, /Your choice Don’t hold the lock while Google answers \(the agent’s pick\)/)
  assert.match(text, /Replies ready/)
  assert.ok(buttons(html).includes('Post'), 'the answer is postable as it always was')
  const plain = await card(t, responseView([{ slug: 'owner__repo__7', result: normalizeResult(example()), decision: null }], pr))
  assert.doesNotMatch(plain, /Your choice/, 'a point nobody’s pick decided has no note')
})

test('questions the PR moved past read as out of date, with Respond again and no picker', async t => {
  const stale = responseView([{ slug: 'owner__repo__7', result: normalizeResult(asking()), decision: null }], { ...pr, headRefOid: 'c'.repeat(40) })
  const html = await card(t, stale, { pr: { ...pr, headRefOid: 'c'.repeat(40) }, onRespondAgain() {} })
  if (!html) return
  assert.match(texts(html), /Out of date/)
  assert.doesNotMatch(html, /<input type="radio"/)
  assert.deepEqual(buttons(html).filter(label => ['Respond again', 'Discard', 'Continue with my choices', 'Post'].includes(label)), ['Respond again', 'Discard'])
})

// ---- the follow-up agent's hand-back -------------------------------------------------------------------------------------------------------

const escalated = (choices, extra = {}) => ({ id: 'rec-1', needs_attention: true, attention: { type: 'human_required', message: 'Two reviewers disagree. <b>Decide</b> first.', ...(choices ? { choices } : {}) }, autopilot: { enabled: true, state: 'blocked', push_mode: 'auto' }, ...extra })
const escalation = (t, props) => render(t, 'PullEscalation', { onSetAutopilot: async () => ({ ok: true }), ...props })

test('a hand-back with questions, on a Möbius that takes the picks, asks them with the same picker and offers both ways on', async t => {
  const html = await escalation(t, { record: escalated(shared.valid.slice(0, 1)), capabilities: { autopilot_choices: true } })
  if (!html) return
  const text = texts(html)
  assert.match(text, /Autopilot stopped on this PR/)
  assert.ok(html.includes('Two reviewers disagree. &lt;b&gt;Decide&lt;/b&gt; first.'), 'the reason stays plain text')
  assert.match(text, /A working connection is removed before the new one is proven/)
  assert.match(text, /Following: pushes on its own · 0 of 1 chosen/)
  assert.deepEqual(buttons(html), ['Continue without choosing', 'Continue with my choices', 'Stop following'])
  assert.match(html, /<button type="button" class="co-btn co-btn-quiet">Stop following<\/button>/, 'Stop following is the quiet third action')
  assert.match(html, /<button type="button" class="co-btn co-btn-primary" disabled="">Continue with my choices<\/button>/)
  assert.doesNotMatch(buttons(html).join('|'), /Let the agent choose the rest/, 'Continue without choosing is the way to leave it to the agent here')
  assert.equal((html.match(/<input type="radio"/g) || []).length, 4)
})

test('without the capability, without questions or with questions that break a rule, the hand-back is today’s card exactly', async t => {
  const today = await escalation(t, { record: escalated(null), capabilities: { autopilot_choices: true } })
  if (!today) return
  assert.match(today, /<button type="button" class="co-btn co-btn-primary">Continue following<\/button>/)
  assert.doesNotMatch(today, /radio|Continue with my choices|Continue without choosing/)
  const withQuestions = escalated(shared.valid.slice(0, 1))
  const plain = await escalation(t, { record: escalated(null) })
  for (const capabilities of [null, {}, { autopilot_choices: false }, { autopilot_choices: 'true' }, { owner_confirm: true }]) {
    assert.equal(await escalation(t, { record: withQuestions, capabilities }), plain, JSON.stringify(capabilities))
  }
  assert.equal(await escalation(t, { record: escalated(shared.invalid['one option']), capabilities: { autopilot_choices: true } }), plain, 'questions that break a rule are not asked at all')
})

test('a single question asks for one pick, not one for each', async t => {
  const html = await card(t, view({ choices: shared.valid.slice(0, 1) }))
  if (!html) return
  const text = texts(html)
  assert.match(text, /1 point can be fixed more than one way, and the way changes how it behaves\. Pick one\. The rest is already done\./)
})
