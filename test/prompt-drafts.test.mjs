// The agent prompts of the Settings window: "Saved" is only said of text that is saved, and only the owner's own choice drops what they typed.
import assert from 'node:assert/strict'
import test from 'node:test'
import { failureWords, isBuiltIn, LOADING_PROMPTS, optionsToSave, promptDrafts, saveState, unsavedPrompts, unsavedWords } from '../prompt-drafts.js'
import { saveWorkflowOptions } from '../review-prompts.js'

const defaults = { review_prompt: 'Built-in review', fix_prompt: 'Built-in fix', merge_prompt: 'Built-in merge' }
const mine = { ...defaults, review_prompt: 'My review' }
const after = (state, ...events) => events.reduce(promptDrafts, state)
const opened = (options = mine) => after(LOADING_PROMPTS, { type: 'loaded', options, defaults, version: 'v1' })
const typed = (key, text) => ({ type: 'typed', key, text })
const savedNow = (state, version = 'v2') => ({ type: 'saved', options: optionsToSave(state), drafts: state.drafts, version })
const started = { type: 'save started' }

test('Save is off until a prompt differs from the last saved text, and off again when the text is put back', () => {
  const state = opened()
  assert.equal(saveState(LOADING_PROMPTS), 'idle')
  assert.equal(saveState(state), 'idle')
  const edited = after(state, typed('fix_prompt', 'My fix'))
  assert.equal(saveState(edited), 'unsaved')
  assert.deepEqual(unsavedPrompts(edited), ['fix_prompt'], 'the dot is on the prompt that is not saved, and on no other')
  assert.equal(saveState(after(edited, typed('fix_prompt', 'Built-in fix'))), 'idle')
})

test('a save goes from Saving to Saved, and Saved lasts until the next edit', () => {
  const edited = after(opened(), typed('review_prompt', 'Newer'))
  const saving = after(edited, started)
  assert.equal(saveState(saving), 'saving')
  const saved = after(saving, savedNow(edited))
  assert.equal(saveState(saved), 'saved')
  assert.equal(saved.version, 'v2', 'the next save is checked against this one')
  assert.equal(saveState(after(saved, typed('review_prompt', 'Newer still'))), 'unsaved')
})

test('text typed while a save runs is not called saved: it stays and Save comes back on for it', () => {
  const edited = after(opened(), typed('review_prompt', 'Newer'))
  const state = after(edited, started, typed('review_prompt', 'Newer still'), typed('fix_prompt', 'And this'), savedNow(edited))
  assert.equal(saveState(state), 'unsaved')
  assert.deepEqual(unsavedPrompts(state), ['review_prompt', 'fix_prompt'])
  assert.equal(state.saved.review_prompt, 'Newer', 'what was sent is what is saved')
  assert.equal(state.drafts.review_prompt, 'Newer still')
})

test('a failed save keeps the text, says so and leaves Save on', () => {
  const state = after(opened(), typed('review_prompt', 'Newer'), started, { type: 'save failed', why: 'failed' })
  assert.equal(state.drafts.review_prompt, 'Newer')
  assert.equal(failureWords(state), 'Couldn’t save. Your text is still here.')
  assert.equal(saveState(state), 'unsaved')
  assert.equal(failureWords(after(state, started)), '', 'the next try starts without the note')
})

test('a prompt another view saved first never replaces the owner\'s text by itself; the newer text is theirs to choose', () => {
  const edited = after(opened(), typed('review_prompt', 'My newer review'), started)
  const elsewhere = { type: 'changed elsewhere', options: { ...defaults, review_prompt: 'Their review', fix_prompt: 'Their fix' }, defaults, version: 'v9' }
  const state = after(edited, elsewhere)
  assert.equal(state.drafts.review_prompt, 'My newer review')
  assert.equal(state.drafts.fix_prompt, 'Their fix', 'a prompt the owner did not touch follows the newer version')
  assert.equal(state.version, 'v9', 'the next save is checked against the version that was read')
  assert.equal(saveState(state), 'unsaved')
  assert.equal(failureWords(state), 'The Review prompt changed elsewhere too. Save replaces that with your text.')
  const chosen = after(state, { type: 'newer text chosen' })
  assert.equal(chosen.drafts.review_prompt, 'Their review')
  assert.equal(failureWords(chosen), '')
})

test('a change elsewhere to another prompt, or one that could not be read, says the text is still here', () => {
  const edited = after(opened(), typed('fix_prompt', 'My fix'), started)
  const words = 'These settings changed elsewhere. Your text is still here.'
  assert.equal(failureWords(after(edited, { type: 'changed elsewhere', options: { ...mine, merge_prompt: 'Theirs' }, defaults, version: 'v9' })), words)
  assert.equal(failureWords(after(edited, { type: 'save failed', why: 'changed' })), words)
  const same = after(edited, { type: 'changed elsewhere', options: { ...mine, fix_prompt: 'My fix' }, defaults, version: 'v9' })
  assert.equal(saveState(same), 'saved', 'the newer version already holds the owner\'s text')
})

test('an emptied prompt is saved and shown as the built-in one its runs use', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, request) => { requests.push(request); return new Response(null, { status: 204, headers: { ETag: '"v2"' } }) })
  const emptied = after(opened(), typed('review_prompt', '  \n'))
  assert.equal(saveState(emptied), 'unsaved')
  await saveWorkflowOptions('t', 1, optionsToSave(emptied), emptied.version, emptied.defaults)
  assert.deepEqual([requests[0].body, requests[0].headers['If-Match']], ['{}', 'v1'], 'the owner\'s own text is removed, against the version that was read')
  const saved = after(emptied, started, savedNow(emptied))
  assert.equal(saved.drafts.review_prompt, 'Built-in review')
  assert.equal(isBuiltIn(saved, 'review_prompt'), true, 'Reset has nothing to do')
  assert.equal(opened({ ...defaults, review_prompt: '' }).drafts.review_prompt, 'Built-in review', 'one saved empty by an older version reads as what it runs')
})

test('saving prompts keeps the other options of the saved file', () => {
  const state = after(opened({ ...mine, post_review: false }), typed('fix_prompt', 'My fix'))
  assert.deepEqual(optionsToSave(state), { ...mine, post_review: false, fix_prompt: 'My fix' })
})

test('the question on closing names every prompt that is not saved', () => {
  const one = after(opened(), typed('fix_prompt', 'x'))
  assert.equal(unsavedWords(one), 'The Fix prompt is not saved.')
  assert.equal(unsavedWords(after(one, typed('merge_prompt', 'y'))), 'The Fix and Merge prompts are not saved.')
})

test('offline, the text is said not to be saved and Save stays on', () => {
  const state = after(opened(), typed('review_prompt', 'Newer'), started, { type: 'save failed', why: 'offline' })
  assert.equal(failureWords(state), 'You’re offline, so this was not saved. Your text is still here.')
  assert.equal(saveState(state), 'unsaved')
})

test('a save that landed while its answer was lost ends as Saved, with nobody else to blame', () => {
  const lost = after(opened(), typed('review_prompt', 'Newer'), started, { type: 'save failed', why: 'failed' })
  const again = after(lost, started, { type: 'changed elsewhere', options: { ...mine, review_prompt: 'Newer' }, defaults, version: 'v2' })
  assert.equal(saveState(again), 'saved')
  assert.equal(failureWords(again), '')
  const emptied = after(opened(), typed('review_prompt', ' '), started, { type: 'changed elsewhere', options: defaults, defaults, version: 'v2' })
  assert.equal(saveState(emptied), 'saved', 'an emptied prompt landed as the built-in one')
})

test('text in two prompts stays when another view changed the third', () => {
  const edited = after(opened(), typed('review_prompt', 'My newer review'), typed('fix_prompt', 'My fix'), started)
  const state = after(edited, { type: 'changed elsewhere', options: { ...mine, merge_prompt: 'Their merge' }, defaults, version: 'v9' })
  assert.deepEqual(state.drafts, { review_prompt: 'My newer review', fix_prompt: 'My fix', merge_prompt: 'Their merge' })
  assert.deepEqual(unsavedPrompts(state), ['review_prompt', 'fix_prompt'])
})
