// "Your choice": the questions an answer asks the owner, the picker's rules for when Continue is on, and the file the owner's picks are
// written to. Pure logic, so every rule is tested without a browser. The questions are the ones respond_choices.py checks
// (test_respond_choices.py reads the same fixture), so the two languages accept and refuse the same.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { AGENT, NONE, OTHER, allAnswered, answeredCount, leaveRestToAgent, noteWords, normalizeChoices, normalizeNote, normalizePicks, pickWords, picksFrom, picksRecord } from '../respond-choices.js'

const shared = JSON.parse(readFileSync(new URL('./fixtures/respond-choices.cases.json', import.meta.url), 'utf8'))
// The helper leaves a missing reviewer or place out; the app keeps them as empty text, so a card never tests for undefined.
const asKept = choice => ({ ...choice, reviewer: choice.reviewer ?? '', where: choice.where ?? '' })
const two = normalizeChoices(shared.valid.slice(0, 2))
const [first, second] = two

test('the questions the helper accepts are read whole, and every one it refuses is not shown at all', () => {
  assert.deepEqual(normalizeChoices(shared.valid), shared.normalized.map(asKept))
  for (const [name, value] of Object.entries(shared.invalid)) assert.equal(normalizeChoices(value), null, name)
})

test('a set of questions that is not a list, or holds something else, is nothing to ask', () => {
  for (const value of [null, undefined, 'a', {}, [null], [7], [[]]]) assert.equal(normalizeChoices(value), null)
})

test('an unknown key is left out of what the card holds, and a recommended that is not true counts as not recommended', () => {
  const [kept] = normalizeChoices([{ ...shared.valid[0], colour: 'red', options: [{ ...shared.valid[0].options[0], colour: 'red' }, { ...shared.valid[0].options[1], recommended: 'yes' }] }])
  assert.equal('colour' in kept, false)
  assert.equal('colour' in kept.options[0], false)
  assert.equal(kept.options[1].recommended, false)
})

test('characters are counted as the helper counts them: an emoji is one', () => {
  const title = '😀'.repeat(160)
  assert.ok(title.length > 160)
  assert.ok(normalizeChoices([{ ...shared.valid[0], title }]), 'a title of 160 emoji fits')
  assert.equal(normalizeChoices([{ ...shared.valid[0], title: title + 'x' }]), null)
})

test('a point’s note names the question, the answer and the words the card shows', () => {
  const note = { id: 'c1', answer: 'a', label: 'Keep the old connection' }
  assert.deepEqual(normalizeNote(note), note)
  assert.deepEqual(normalizeNote({ ...note, answer: 'other', extra: 1 }), { ...note, answer: 'other' })
  for (const bad of [null, 'a', {}, { ...note, id: 'C1' }, { ...note, answer: 'Way a' }, { ...note, label: '' }, { ...note, label: 'l'.repeat(161) }]) assert.equal(normalizeNote(bad), null)
  assert.equal(noteWords(note), 'Keep the old connection')
  assert.equal(noteWords({ ...note, answer: AGENT }), 'Keep the old connection (the agent’s pick)', 'the owner left it to the agent: the card says whose pick it was')
})

// ---- the picker's own rules ------------------------------------------------------------------------------------------------------

test('Continue is on exactly when every question has an answer, and the count says how many do', () => {
  assert.deepEqual([answeredCount(two, {}), allAnswered(two, {})], [0, false])
  const one = { [first.id]: { answer: first.options[0].id } }
  assert.deepEqual([answeredCount(two, one), allAnswered(two, one)], [1, false])
  const both = { ...one, [second.id]: { answer: NONE } }
  assert.deepEqual([answeredCount(two, both), allAnswered(two, both)], [2, true])
})

test('Something else… is an answer only once it has words', () => {
  const blank = { [first.id]: { answer: OTHER }, [second.id]: { answer: OTHER, text: '   ' } }
  assert.equal(answeredCount(two, blank), 0, 'no words, or only spaces: not answered')
  const typed = { [first.id]: { answer: OTHER, text: 'Keep both.' }, [second.id]: { answer: OTHER, text: 'w'.repeat(1000) } }
  assert.equal(allAnswered(two, typed), true)
  assert.equal(answeredCount(two, { [first.id]: { answer: OTHER, text: 'w'.repeat(1001) } }), 0, 'more than 1000 characters is not an answer the helper would take')
})

test('an answer that is none of the question’s options, Don’t change it or the agent’s own pick is no answer', () => {
  assert.equal(answeredCount(two, { [first.id]: { answer: 'z' }, [second.id]: { answer: undefined } }), 0)
  assert.equal(answeredCount(two, { [first.id]: { answer: second.options[0].id } }), 0, 'another question’s option id is not this one’s')
  assert.equal(answeredCount(two, { [first.id]: { answer: AGENT }, [second.id]: { answer: NONE } }), 2)
})

test('Let the agent choose the rest fills only the questions that have no answer, and keeps the ones the owner answered', () => {
  const answers = { [first.id]: { answer: first.options[1].id } }
  const left = leaveRestToAgent(two, answers)
  assert.deepEqual(left, { [first.id]: { answer: first.options[1].id }, [second.id]: { answer: AGENT } })
  assert.equal(allAnswered(two, left), true)
  assert.deepEqual(answers, { [first.id]: { answer: first.options[1].id } }, 'the owner’s picks are not edited in place')
  assert.deepEqual(leaveRestToAgent(two, { [first.id]: { answer: OTHER, text: '  ' } })[first.id], { answer: AGENT }, 'words with nothing in them are no answer, so the agent takes it')
})

test('the picks sent are one per question in the questions’ order, with words trimmed, and none while any question is open', () => {
  assert.equal(picksFrom(two, {}), null)
  assert.equal(picksFrom(two, { [first.id]: { answer: NONE } }), null)
  const answers = { [second.id]: { answer: OTHER, text: '  Keep both.  ' }, [first.id]: { answer: first.options[0].id } }
  assert.deepEqual(picksFrom(two, answers), [{ choice: first.id, answer: first.options[0].id }, { choice: second.id, answer: OTHER, text: 'Keep both.' }])
  assert.deepEqual(picksFrom(two, { [first.id]: { answer: first.options[0].id, text: 'left over' }, [second.id]: { answer: NONE } })[0], { choice: first.id, answer: first.options[0].id }, 'words typed and then given up are not sent')
})

// ---- the file the picks are written to ----------------------------------------------------------------------------------------------

const RESULT = { id: 'r-0123456789ab', digest: 'd'.repeat(64) }
const picks = [{ choice: first.id, answer: first.options[0].id }, { choice: second.id, answer: OTHER, text: 'Keep both.' }]

test('the picks file names the result and its digest, so picks made for some questions never answer others', () => {
  assert.deepEqual(picksRecord(RESULT, picks, '2026-12-01T10:00:00Z'), { version: 1, result_id: RESULT.id, digest: RESULT.digest, picks, at: '2026-12-01T10:00:00Z' })
})

test('a picks file is read only when it answers each question exactly once', () => {
  const record = picksRecord(RESULT, picks, '2026-12-01T10:00:00Z')
  assert.deepEqual(normalizePicks(record, two), { result_id: RESULT.id, digest: RESULT.digest, picks, at: '2026-12-01T10:00:00Z' })
  const reversed = { ...record, picks: [...picks].reverse() }
  assert.deepEqual(normalizePicks(reversed, two).picks, picks, 'whatever the order in the file, the questions’ order')
  const bad = {
    'a question left out': { ...record, picks: picks.slice(0, 1) },
    'a question answered twice': { ...record, picks: [picks[0], picks[0]] },
    'another question': { ...record, picks: [picks[0], { choice: 'c9', answer: 'a' }] },
    'an answer that is no option': { ...record, picks: [picks[0], { choice: second.id, answer: 'z' }] },
    'other without words': { ...record, picks: [picks[0], { choice: second.id, answer: OTHER }] },
    'another version': { ...record, version: 2 },
    'no digest': { ...record, digest: undefined },
    'not a list': { ...record, picks: 'a' },
  }
  for (const [name, value] of Object.entries(bad)) assert.equal(normalizePicks(value, two), null, name)
  for (const value of [null, 'a', [], undefined]) assert.equal(normalizePicks(value, two), null)
})

test('what the card says of a pick', () => {
  assert.equal(pickWords(first, { choice: first.id, answer: first.options[0].id }), first.options[0].label)
  assert.equal(pickWords(first, { choice: first.id, answer: OTHER, text: 'x' }), 'Your own way')
  assert.equal(pickWords(first, { choice: first.id, answer: NONE }), 'Not changed, reply instead')
  assert.equal(pickWords(first, { choice: first.id, answer: AGENT }), `${first.options.find(option => option.recommended).label} (the agent’s pick)`)
})
