// The agent prompts of the Settings window: "Saved" is only said of text that is saved, and only the owner's own choice drops what they typed.
import assert from 'node:assert/strict'
import test from 'node:test'
import { closingWords, failureWords, isBuiltIn, LOADING_PROMPTS, optionsToSave, promptDrafts, saveDrafts, saveState, unsavedPrompts, unsavedWords } from '../prompt-drafts.js'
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

// A save of `state` against a file, as the window makes it. `answers` say what each write does, in order: 'ok', a status that refuses it, or
// 'lost' and 'lost, landed' (no answer; the second one wrote the file). `reads` false: the file cannot be read afterwards either.
function fileOf(options = mine) { return { options, version: 'v1' } }
async function saveTo(file, state, answers, { reads = true, meanwhile = [] } = {}) {
  let now = after(state, started, ...meanwhile)
  const land = options => { file.options = options; file.version = `v${Number(file.version.slice(1)) + 1}` }
  await saveDrafts(state, {
    limit: 20,
    tell: event => { now = after(now, event) },
    read: () => (reads ? Promise.resolve({ ...file, defaults }) : new Promise(() => {})),
    write: async (options, version) => {
      const answer = answers.shift()
      if (answer === 'ok' || answer === 'lost, landed') {
        if (version !== file.version) throw Object.assign(new Error('conflict'), { status: 412 })
        land(options)
      }
      if (answer === 'ok') return file.version
      throw Object.assign(new Error(String(answer)), typeof answer === 'number' ? { status: answer } : {})
    },
  })
  return now
}
const COULDNT_SAVE = 'Couldn’t save. Your text is still here.'
const UNCONFIRMED = 'Couldn’t confirm the save. It may have gone through. Your text is still here.'

test('a save whose answer was lost is Saved when the file holds it, and what was typed meanwhile stays unsaved', async () => {
  const edited = after(opened(), typed('review_prompt', 'Newer'))
  const saved = await saveTo(fileOf(), edited, ['lost, landed'])
  assert.deepEqual([saveState(saved), saved.version, failureWords(saved)], ['saved', 'v2', ''])
  const more = await saveTo(fileOf(), edited, ['lost, landed'], { meanwhile: [typed('review_prompt', 'Newer still')] })
  assert.deepEqual([saveState(more), more.saved.review_prompt, more.drafts.review_prompt, failureWords(more)], ['unsaved', 'Newer', 'Newer still', ''])
  const emptied = await saveTo(fileOf(), after(opened(), typed('review_prompt', ' ')), ['lost, landed'])
  assert.deepEqual([saveState(emptied), emptied.drafts.review_prompt], ['saved', 'Built-in review'], 'an emptied prompt landed as the built-in one')
})

test('a lost answer over a file that did not change is a failed save; a proxy\'s 502, 503 and 504 count as lost', async () => {
  const edited = after(opened(), typed('review_prompt', 'Newer'))
  for (const answer of ['lost', 502, 503, 504]) {
    const state = await saveTo(fileOf(), edited, [answer])
    assert.deepEqual([failureWords(state), saveState(state), state.drafts.review_prompt], [COULDNT_SAVE, 'unsaved', 'Newer'])
  }
})

test('a definite refusal is said without reading the file again', async () => {
  const edited = after(opened(), typed('review_prompt', 'Newer'))
  for (const status of [401, 413, 500]) assert.equal(failureWords(await saveTo(fileOf(), edited, [status], { reads: false })), COULDNT_SAVE)
})

test('a lost answer over a file another view changed is a change made elsewhere', async () => {
  const file = { options: { ...mine, fix_prompt: 'Their fix' }, version: 'v5' }
  const state = await saveTo(file, after(opened(), typed('review_prompt', 'Newer')), ['lost'])
  assert.equal(failureWords(state), 'These settings changed elsewhere. Your text is still here.')
  assert.deepEqual([state.drafts.review_prompt, state.drafts.fix_prompt, state.version], ['Newer', 'Their fix', 'v5'])
})

test('a save that cannot be confirmed says so, keeps the text and Save, and never lets Discard sound like an undo', async () => {
  const state = await saveTo(fileOf(), after(opened(), typed('review_prompt', 'Newer')), ['lost, landed'], { reads: false })
  assert.deepEqual([failureWords(state), saveState(state), state.version], [UNCONFIRMED, 'unsaved', 'v1'])
  assert.equal(closingWords(state), 'Couldn’t confirm the last save. It may have gone through, and Discard does not undo it.')
  const putBack = after(state, typed('review_prompt', 'My review'))
  assert.equal(saveState(putBack), 'unsaved', 'the file may hold the other text, so putting the old one back is a change to save')
  assert.equal(closingWords(putBack), closingWords(state))
  assert.equal(closingWords(state, 'review_prompt'), closingWords(state), 'said before a prompt that is too long')
})

test('text typed after a save that could not be confirmed goes over it, and is never called a change made elsewhere', async () => {
  const file = fileOf()
  const doubted = await saveTo(file, after(opened(), typed('review_prompt', 'First')), ['lost, landed'], { reads: false })
  const again = await saveTo(file, after(doubted, typed('review_prompt', 'Second')), ['ok', 'ok'])
  assert.deepEqual([saveState(again), failureWords(again), file.options.review_prompt], ['saved', '', 'Second'])
  assert.deepEqual(again.unanswered, [], 'nothing is in doubt any more')
})

test('when the earlier save had landed and the next one fails, the earlier text is what is saved', async () => {
  const file = fileOf()
  const doubted = await saveTo(file, after(opened(), typed('review_prompt', 'First')), ['lost, landed'], { reads: false })
  const next = after(doubted, typed('review_prompt', 'Second'))
  const failed = await saveTo(file, next, ['ok', 500])
  assert.deepEqual([failureWords(failed), failed.saved.review_prompt, failed.drafts.review_prompt, failed.version], [COULDNT_SAVE, 'First', 'Second', 'v2'])
  assert.equal(failureWords(await saveTo(file, next, [401])), UNCONFIRMED, 'a refusal of the second does not settle the first')
})

test('putting the old text back over a save in doubt is unsaved until that save has an answer, and is never replaced by the doubtful text', async () => {
  const file = fileOf()
  const doubted = await saveTo(file, after(opened(), typed('review_prompt', 'First')), ['lost, landed'], { reads: false })
  const putBack = after(doubted, typed('review_prompt', 'My review'))
  assert.deepEqual(unsavedPrompts(after(putBack, started)), ['review_prompt'], 'the window must not close on it while the save runs')
  assert.equal(failureWords(await saveTo(file, putBack, [500])), UNCONFIRMED)
  file.options = { ...file.options, fix_prompt: 'Their fix' }; file.version = 'v3'
  const state = await saveTo(file, putBack, ['ok'])
  assert.deepEqual([saveState(state), state.drafts.review_prompt, state.drafts.fix_prompt], ['unsaved', 'My review', 'Their fix'])
  assert.equal(failureWords(state), 'These settings changed elsewhere. Your text is still here.', 'the First in the file is the owner\'s own, so it is no clash')
})

test('a save that never arrived is not blamed on a change elsewhere when only the version is written another way', async () => {
  const file = { options: mine, version: 'v1-gzip' }
  assert.equal(failureWords(await saveTo(file, after(opened(), typed('review_prompt', 'Newer')), ['lost'])), COULDNT_SAVE)
})

test('text in two prompts stays when another view changed the third', () => {
  const edited = after(opened(), typed('review_prompt', 'My newer review'), typed('fix_prompt', 'My fix'), started)
  const state = after(edited, { type: 'changed elsewhere', options: { ...mine, merge_prompt: 'Their merge' }, defaults, version: 'v9' })
  assert.deepEqual(state.drafts, { review_prompt: 'My newer review', fix_prompt: 'My fix', merge_prompt: 'Their merge' })
  assert.deepEqual(unsavedPrompts(state), ['review_prompt', 'fix_prompt'])
})
