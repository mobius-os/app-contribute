// An answer that asks the owner to choose ("Your choice", respond-result.md): how it is read, where it stands on its PR, what the PR logic
// makes of it, and the flow that sends the owner's picks to the agent that asked. Nothing here posts anything.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { continueAction, continueResponse, discardResponse, approveResponse } from '../respond-flow.js'
import { clearPicks, loadResponses, readFreshPicks, writePicks } from '../respond-store.js'
import { continueMessage, choicesStarting, normalizeDecision, normalizeResult, picksOf, responseOutbox, responseStatus, responseView, RESEND_AFTER_MS } from '../respond-result.js'
import { respondStateAt, respondVectorOf, settleResponse } from '../respond-lifecycle.js'
import { picksRecord } from '../respond-choices.js'
import { decide } from '../pr-machine.js'
import { standingFor, frameOf, rowReason } from '../pr-standing.js'
import { nextStepModel } from '../next-step.js'
import { reviewSteps } from '../review-steps.js'

const example = () => JSON.parse(readFileSync(new URL('./fixtures/respond-result.example.json', import.meta.url), 'utf8'))
const shared = JSON.parse(readFileSync(new URL('./fixtures/respond-choices.cases.json', import.meta.url), 'utf8'))
const HEAD = 'b'.repeat(40)
const SLUG = 'owner__repo__7'
const pull = (extra = {}) => ({ number: 7, headRefOid: HEAD, repository: { nameWithOwner: 'owner/repo' }, ...extra })
const asking = (patch = {}) => ({ ...example(), state: 'choosing', choices: shared.valid.slice(0, 2), ...patch })
const result = (patch = {}) => normalizeResult(asking(patch))
const [first, second] = result().choices
const picks = [{ choice: first.id, answer: first.options[0].id }, { choice: second.id, answer: 'none' }]
const SENT = '2026-12-01T10:00:00Z'
const picksFile = (patch = {}) => ({ version: 1, result_id: example().id, digest: example().digest, picks, at: SENT, ...patch })
const decision = (patch = {}) => normalizeDecision({ version: 1, result_id: example().id, digest: example().digest, decision: 'approved', at: SENT, ...patch })
const entry = (patch = {}, extra = {}) => ({ slug: SLUG, result: result(patch), decision: null, picks: null, ...extra })

function fakeStorage(files = {}, options = {}) {
  const calls = []
  return {
    calls, files,
    async listWithStatus(prefix) {
      calls.push(['list', prefix])
      return { complete: true, entries: Object.entries(files).filter(([path]) => path.startsWith(prefix)).map(([path, content]) => ({ type: 'file', name: path.slice(prefix.length), path, content: structuredClone(content) })) }
    },
    async get(path) { return files[path] === undefined ? null : structuredClone(files[path]) },
    async getWithVersion(path) { calls.push(['read', path]); return { value: files[path] === undefined ? null : structuredClone(files[path]), version: 'v1', offline: false } },
    async durableWrite(path, value) { calls.push(['write', path, structuredClone(value)]); if (options.writeFails) throw new Error('offline'); files[path] = structuredClone(value); return { durability: 'synced' } },
    async remove(path) { calls.push(['remove', path]); delete files[path] },
  }
}
const stored = (patch = {}, more = {}) => ({ [`respond-results/${SLUG}.json`]: asking(patch), ...more })

// ---- reading the answer ----------------------------------------------------------------------------------------------------------

test('an answer that is choosing is read with its questions, and an answer without readable questions is not read at all', () => {
  const read = result()
  assert.equal(read.state, 'choosing')
  assert.deepEqual(read.choices.map(choice => choice.id), ['c1', 'c2'])
  assert.equal(normalizeResult(asking({ choices: undefined })), null, 'choosing with no questions is nothing to show')
  assert.equal(normalizeResult(asking({ choices: shared.invalid['one option'] })), null)
  assert.equal(normalizeResult({ ...example(), choices: shared.valid.slice(0, 2) }).choices, undefined, 'questions beside any other state are not carried')
})

test('a point that a pick decided keeps its note, and a note that is not well formed makes the answer unreadable', () => {
  const note = { id: 'c1', answer: 'a', label: 'Keep the old connection until the new one passes its check' }
  const [point, ...others] = example().points
  assert.deepEqual(normalizeResult({ ...example(), points: [{ ...point, choice: note }, ...others] }).points[0].choice, note)
  assert.equal(normalizeResult({ ...example(), points: [{ ...point, choice: { ...note, label: '' } }, ...others] }), null)
  assert.equal(normalizeResult({ ...example(), points: [{ ...point, choice: 'a' }, ...others] }), null)
  assert.equal('choice' in normalizeResult(example()).points[0], false, 'a point with no note has none')
})

// ---- where it stands -------------------------------------------------------------------------------------------------------------

test('an answer asking for choices stands as choosing while the PR is where it was built, and as stale once the PR moved', () => {
  assert.equal(responseStatus(entry(), pull()), 'choosing')
  assert.equal(responseStatus(entry(), pull({ headRefOid: 'c'.repeat(40) })), 'stale')
})

test('an approval, which nothing writes for questions, never makes them postable; a Discard does end them', () => {
  assert.equal(responseStatus(entry({}, { decision: decision() }), pull()), 'choosing', 'an approval an agent wrote itself changes nothing')
  assert.equal(responseStatus(entry({}, { decision: decision({ decision: 'discarded' }) }), pull()), null)
})

test('the picks of an answer are the ones whose file names this answer and digest, and answer every question', () => {
  const read = result()
  assert.deepEqual(picksOf(read, picksFile()).picks, picks)
  for (const patch of [{ result_id: 'r-ffffffffffff' }, { digest: '0'.repeat(64) }, { picks: picks.slice(0, 1) }, { version: 2 }]) assert.equal(picksOf(read, picksFile(patch)), null, JSON.stringify(patch))
  assert.equal(picksOf(normalizeResult(example()), picksFile()), null, 'an answer that asks nothing has no picks')
})

test('the saved answers are read with the owner’s picks beside each answer that waits on them', async () => {
  const storage = fakeStorage(stored({}, { [`respond-choices/${SLUG}.json`]: picksFile() }))
  const [read] = await loadResponses(storage)
  assert.deepEqual(read.picks.picks, picks)
  const none = await loadResponses(fakeStorage(stored()))
  assert.equal(none[0].picks, null)
  const another = await loadResponses(fakeStorage(stored({}, { [`respond-choices/${SLUG}.json`]: picksFile({ digest: '0'.repeat(64) }) })))
  assert.equal(another[0].picks, null, 'picks for other questions answer nothing here')
})

// ---- what the PR logic makes of it ---------------------------------------------------------------------------------------------------

test('questions waiting for the owner are the PR’s own outbox state, with how many; once the picks are sent the agent is the one at work', () => {
  assert.deepEqual(responseOutbox(entry(), pull()), { kind: 'answer', head: HEAD, state: 'choosing', covers: false, choices: 2 })
  assert.equal(responseOutbox(entry({}, { picks: picksOf(result(), picksFile()) }), pull()), null, 'the picks are sent: nothing waits on the owner')
  assert.equal(responseOutbox(entry(), pull({ headRefOid: 'c'.repeat(40) })), null, 'a stale answer says nothing')
})

const facts = (outbox, extra = {}) => ({ role: 'author', head: HEAD, lifecycle: 'open', checks: 'pass', mergeable: 'yes', permission: 'WRITE', reviews: [], openThreads: 2, readComplete: true, author: 'me', outbox, ...extra })
const choosing = (extra = {}) => ({ kind: 'answer', head: HEAD, state: 'choosing', covers: false, choices: 2, ...extra })

test('a PR whose answer asks for choices reads Your choice · N points and tells the owner what it needs', () => {
  const decision_ = decide(facts(choosing()))
  assert.deepEqual([decision_.state, decision_.turn, decision_.label], ['to_choose', 'you', 'Your choice · 2 points'])
  assert.equal(decision_.headline, 'The agent fixed what was clear and needs your choice on 2 points.')
  assert.equal(decide(facts(choosing({ choices: 1 }))).label, 'Your choice · 1 point')
  assert.equal(rowReason(decision_), 'The agent fixed what was clear and needs your choice on 2 points. Open it to choose.', 'the Needs you row says what is waiting')
  assert.equal(rowReason(decide(facts(null))), '', 'no other state repeats its sentence on its row')
})

test('the row opens the Review tab for a review that waits on you, and the PR page points there and offers no other step', () => {
  const read = decide(facts(choosing()))
  assert.equal(frameOf(read), 'verdict')
  const model = nextStepModel(read, {})
  assert.equal(model.pill.tone, 'waiting')
  assert.equal(model.pointer, 'Choose in the Review tab.')
  assert.equal(model.primary, null, 'the picks are made in the Review tab, not by a button here')
  assert.equal(reviewSteps(read)[0].at, 'current', 'the strip stands at Answer feedback')
})

test('questions waiting for the owner do not read as something sent to GitHub: Merge is not held back, and no draft is offered to send', () => {
  const read = decide(facts(choosing()))
  const action = id => read.actions.find(item => item.id === id)
  assert.equal(action('merge').enabled, true)
  assert.equal(action('send_draft').enabled, false, 'there is no draft to send')
  assert.equal(action('check_github').enabled, false)
  assert.equal(action('respond').enabled, true, 'a second pass is still the owner’s call')
})

test('questions about the saved review’s findings own them, like a draft that deals with them', () => {
  const read = decide(facts(choosing({ covers: true })))
  assert.equal(read.coveredBy, 'answer')
  assert.match(read.actions.find(item => item.id === 'respond').reason, /waiting for your choices/)
})

test('questions written for another version of the PR no longer count', () => {
  assert.notEqual(decide(facts(choosing(), { head: 'c'.repeat(40) })).state, 'to_choose')
})

test('a saved answer that is choosing makes the PR read Your choice, through the standing every screen uses', () => {
  const live = { ...pull(), title: 'Add the thing', state: 'OPEN', author: { login: 'me' }, mergeable: 'MERGEABLE', reviewDecision: 'CHANGES_REQUESTED', viewerLatestReview: null, reviewThreads: { nodes: [] },
    latestOpinionatedReviews: { nodes: [{ state: 'CHANGES_REQUESTED', author: { login: 'alex', __typename: 'User' }, commit: { oid: HEAD } }] },
    repository: { nameWithOwner: 'owner/repo', viewerPermission: 'WRITE' }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }
  const standing = standingFor({ pr: live, login: 'me', responses: [entry()] })
  assert.equal(standing.state, 'to_choose')
  assert.equal(standing.label, 'Your choice · 2 points')
  const respond = standing.actions.find(item => item.id === 'respond')
  assert.equal(respond.title, 'Respond again', 'the action says it replaces the waiting answer')
})

// ---- the lifecycle region ----------------------------------------------------------------------------------------------------------------

test('the tables have no state of their own for questions, so one reads as the owner’s move: ready, out of date once the PR moved, discarded when it was', () => {
  const read = (value, pr = pull()) => respondStateAt(value, { now: 1_800_000_000, pr })
  assert.equal(read(entry()), 'READY')
  assert.equal(read(entry({}, { decision: decision() })), 'READY', 'an approval written for questions counts for nothing')
  assert.equal(read(entry(), pull({ headRefOid: 'c'.repeat(40) })), 'OUT_OF_DATE')
  assert.equal(read(entry({}, { decision: decision({ decision: 'discarded' }) })), 'DISCARDED')
  assert.equal(settleResponse(entry(), { now: 1_800_000_000 }).result.state, 'choosing', 'settling leaves the word as the helper wrote it')
  assert.equal(respondVectorOf(entry(), { now: 1_800_000_000 }).vector.regions.respond.deadline, null, 'no clock runs on the owner')
})

// ---- the message and the flow ---------------------------------------------------------------------------------------------------------------

test('the message that tells the chat to continue names the file that holds the picks, what each pick means and the rules that stay', () => {
  const message = continueMessage(result(), { appId: 9, slug: SLUG })
  assert.match(message, /My choices are saved in Contribute for owner\/repo#7 \(result r-3f9a1c2b04d5, built on bbbbbbb\)/)
  assert.ok(message.includes(`/data/apps/9/respond-choices/${SLUG}.json`))
  for (const word of ['an option id', '"other"', '"none"', '"agent"']) assert.ok(message.includes(word), word)
  assert.match(message, /no "choices" list now \(do not ask again\)/)
  assert.match(message, /"choice": \{"id"/)
  assert.match(message, /Do not push, comment, reply or edit anything on GitHub by hand: nothing goes out unless I press Post\./)
  assert.ok(!message.includes(first.title), 'the message carries none of the questions’ text: the picks are in the file')
})

const send = (outcome = { ok: true }) => { const sent = []; const fn = async action => { sent.push(action); return typeof outcome === 'function' ? outcome(action) : outcome }; fn.sent = sent; return fn }
const flow = (storage, patch = {}) => ({ slug: SLUG, digest: example().digest, picks, pr: pull(), appId: 9, send: send(), storage, now: () => SENT, makeCid: () => 'respond-choices-r-3f9a1c2b04d5-test', ...patch })

test('Continue saves the picks where the agent reads them, then tells the conversation that asked, once, with a message of its own', async () => {
  const storage = fakeStorage(stored())
  const sender = send()
  const outcome = await continueResponse(flow(storage, { send: sender }))
  assert.deepEqual(outcome, { ok: true })
  assert.deepEqual(storage.files[`respond-choices/${SLUG}.json`], picksRecord({ id: example().id, digest: example().digest }, picks, SENT))
  assert.equal(sender.sent.length, 1)
  const [action] = sender.sent
  assert.equal(action.chatId, 'respond-chat-1', 'the same conversation that asked, never a new one')
  assert.equal(action.cid, 'respond-choices-r-3f9a1c2b04d5-test')
  assert.equal(action.scope, 'contribute-address:owner/repo#7')
  assert.equal(action.draft, continueMessage(result(), { appId: 9, slug: SLUG }))
  assert.equal(storage.calls.some(call => call[0] === 'write' && !call[1].startsWith('respond-choices/')), false, 'nothing else is written')
})

test('Continue refuses, and writes and sends nothing, when the answer is not the one on screen, not waiting for choices, or the agent holds the PR', async () => {
  const cases = [
    ['an answer that was replaced', { digest: '0'.repeat(64) }, stored(), /changed while you were reading it/],
    ['no answer at all', {}, {}, /no longer saved/],
    ['an answer that is not asking', {}, { [`respond-results/${SLUG}.json`]: { ...example() } }, /not waiting for your choices/],
    ['a PR that moved', { pr: pull({ headRefOid: 'c'.repeat(40) }) }, stored(), /The PR changed after this answer was written/],
    ['an agent at work', { chat: { state: 'running' } }, stored(), /working on this PR right now/],
    ['a conversation that waits on a card of its own', { chat: { state: 'needs_answer' } }, stored(), /waiting for your answer to its own card/],
  ]
  for (const [name, patch, files, words] of cases) {
    const storage = fakeStorage(structuredClone(files))
    const sender = send()
    const outcome = await continueResponse(flow(storage, { send: sender, ...patch }))
    assert.equal(outcome.ok, false, name)
    assert.match(outcome.error, words, name)
    assert.equal(sender.sent.length, 0, name)
    assert.equal(storage.calls.some(call => call[0] === 'write'), false, name)
  }
})

test('picks that could not be saved are not sent, and are said so', async () => {
  const storage = fakeStorage(stored(), { writeFails: true })
  const sender = send()
  const outcome = await continueResponse(flow(storage, { send: sender }))
  assert.equal(outcome.ok, false)
  assert.match(outcome.error, /could not be saved/)
  assert.equal(sender.sent.length, 0)
})

test('a message the conversation definitely refused gives the picks back to the owner; one that may have arrived keeps them, so Send again can finish it', async () => {
  const refused = fakeStorage(stored())
  const outcome = await continueResponse(flow(refused, { send: send({ ok: false, status: 409, error: 'This conversation is waiting for your answer to its own card.' }) }))
  assert.deepEqual(outcome, { ok: false, error: 'This conversation is waiting for your answer to its own card.' })
  assert.equal(`respond-choices/${SLUG}.json` in refused.files, false, 'the owner may choose again')
  const gone = fakeStorage(stored())
  assert.equal((await continueResponse(flow(gone, { send: send({ ok: false, gone: true, error: 'This conversation was deleted.' }) }))).ok, false)
  assert.equal(`respond-choices/${SLUG}.json` in gone.files, false)
  const lost = fakeStorage(stored())
  const unsure = await continueResponse(flow(lost, { send: send({ ok: false, error: 'Could not reach Möbius. Send again.' }) }))
  assert.deepEqual(unsure, { ok: false, unsure: true, error: 'Could not reach Möbius. Send again.' })
  assert.equal(`respond-choices/${SLUG}.json` in lost.files, true, 'the picks stay sent')
})

test('Send again sends the message once more from the picks already saved, with a message of its own, and never from picks that are gone', async () => {
  const storage = fakeStorage(stored({}, { [`respond-choices/${SLUG}.json`]: picksFile() }))
  const sender = send()
  const ids = ['one', 'two']
  const again = { again: true, picks: null, send: sender, makeCid: () => `respond-choices-r-3f9a1c2b04d5-${ids.shift()}` }
  assert.deepEqual(await continueResponse(flow(storage, again)), { ok: true })
  assert.deepEqual(await continueResponse(flow(storage, again)), { ok: true })
  assert.deepEqual(sender.sent.map(action => action.cid), ['respond-choices-r-3f9a1c2b04d5-one', 'respond-choices-r-3f9a1c2b04d5-two'], 'the platform would drop a repeated id, so a resend has its own')
  assert.equal(storage.calls.some(call => call[0] === 'write'), false, 'the picks are not written again')
  const empty = fakeStorage(stored())
  const outcome = await continueResponse(flow(empty, again))
  assert.deepEqual(outcome, { ok: false, error: 'Your choices are no longer saved. Choose again.' })
})

test('the picks are read back only when they name the answer on screen', async () => {
  const storage = fakeStorage(stored({}, { [`respond-choices/${SLUG}.json`]: picksFile() }))
  assert.deepEqual((await readFreshPicks(result(), SLUG, storage)).picks, picks)
  assert.equal(await readFreshPicks(result({ id: 'r-111111111111' }), SLUG, storage), null)
  await writePicks(SLUG, picksFile({ result_id: 'r-111111111111' }), storage)
  assert.equal(await readFreshPicks(result(), SLUG, storage), null)
  await clearPicks(SLUG, storage)
  assert.equal(`respond-choices/${SLUG}.json` in storage.files, false)
})

test('the card says the agent is starting for 30 s after Continue, then offers Send again', () => {
  const sent = Date.parse(SENT)
  const view = { ...responseView([entry({}, { picks: picksOf(result(), picksFile()) })], pull()) }
  assert.equal(choicesStarting(view, sent + 2000), true)
  assert.equal(choicesStarting(view, sent + RESEND_AFTER_MS), false)
  assert.equal(choicesStarting(responseView([entry()], pull()), sent + 2000), false, 'nothing was sent')
})

test('Discard ends questions the owner would rather not answer, and Post of them is refused with the reason', async () => {
  const storage = fakeStorage(stored())
  const outcome = await discardResponse({ slug: SLUG, digest: example().digest, storage, now: () => SENT })
  assert.equal(outcome.ok, true)
  assert.equal(storage.files[`respond-decisions/${SLUG}.json`].decision, 'discarded')
  globalThis.window = { mobius: { ownerGrant: { request() { throw new Error('the owner must not be asked to confirm a Post of questions') } } } }
  try {
    const refused = await approveResponse({ slug: SLUG, digest: example().digest, pr: pull(), token: 't', storage: fakeStorage(stored()), capabilities: { owner_confirm: true } })
    assert.deepEqual(refused, { ok: false, error: 'This answer is waiting for your choices, so it cannot be posted yet.' })
  } finally { delete globalThis.window }
})

test('continueAction is addressed to the answer’s own conversation and counts the questions', () => {
  const action = continueAction({ result: result(), slug: SLUG, appId: 9, cid: 'x' })
  assert.deepEqual([action.event, action.count, action.chatId, action.title], ['respond_choices', 2, 'respond-chat-1', 'My choices on #7'])
})
