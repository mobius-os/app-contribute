// A settings toggle that was not saved says so and goes back and a save moves the base the next save compares with.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { frontendModules, renderModule } from './render-harness.mjs'
import { loadAppSettings, saveAppSettings, settingSaver } from '../storage.js'

const conflict = () => Object.assign(new Error('conflict'), { code: 'conflict', status: 412 })
const SETTINGS = 'settings.json'

// A versioned store: every write bumps the version, and a conditional write against another version is a 412.
function versionedStore(files) {
  const versions = new Map(Object.keys(files).map(path => [path, 1]))
  const storage = {
    get: async path => structuredClone(files[path] ?? null),
    getWithVersion: async path => ({ value: structuredClone(files[path] ?? null), version: path in files ? String(versions.get(path)) : null }),
    set: async () => { throw new Error('a blind write') },
    durableWrite: async (path, value, options) => {
      if (options?.ifMatch !== String(versions.get(path))) throw conflict()
      files[path] = structuredClone(value)
      versions.set(path, versions.get(path) + 1)
      return { durability: 'synced' }
    },
  }
  // Another view's write: it changes the file and moves its version on.
  const change = edit => { files[SETTINGS] = edit(structuredClone(files[SETTINGS])); versions.set(SETTINGS, versions.get(SETTINGS) + 1) }
  return { storage, files, change }
}
const useStorage = (t, files) => {
  const previous = globalThis.window
  t.after(() => { globalThis.window = previous })
  const store = versionedStore(files)
  globalThis.window = { mobius: { online: true, storage: store.storage } }
  return store
}

test('a later save built from the caller\'s own earlier save does not put that change back over another writer\'s newer value', async (t) => {
  const store = useStorage(t, { [SETTINGS]: { autopilot_default: true, new_pr_stage: 'ready' } })
  const settings = await loadAppSettings()
  const afterFirst = { ...settings, new_pr_stage: 'draft' }
  assert.equal(await saveAppSettings(afterFirst), true)
  // Another view sets the stage back, then this one saves a different setting from what it holds.
  store.change(file => ({ ...file, new_pr_stage: 'ready' }))
  assert.equal(await saveAppSettings({ ...afterFirst, autopilot_default: false }), true)
  assert.equal(store.files[SETTINGS].autopilot_default, false, 'this save\'s own change is written')
  assert.equal(store.files[SETTINGS].new_pr_stage, 'ready', 'the earlier change is not applied a second time over the other writer\'s value')
})

test('two saves built from one read still keep each other\'s changes, and a change is still written when it is new', async (t) => {
  const store = useStorage(t, { [SETTINGS]: { autopilot_default: true, new_pr_stage: 'ready' } })
  const settings = await loadAppSettings()
  assert.equal(await saveAppSettings({ ...settings, new_pr_stage: 'draft' }), true)
  assert.equal(await saveAppSettings({ ...settings, autopilot_default: false }), true)
  assert.deepEqual([store.files[SETTINGS].new_pr_stage, store.files[SETTINGS].autopilot_default], ['draft', false])
  assert.equal(await saveAppSettings({ ...settings, new_pr_stage: 'draft', autopilot_default: false, review_agent: { provider: 'claude', model: 'm' } }), true)
  assert.deepEqual(store.files[SETTINGS].review_agent, { provider: 'claude', model: 'm' })
})

test('a save that did not happen leaves the base alone, so the same change is tried again by the next save', async (t) => {
  const store = useStorage(t, { [SETTINGS]: { autopilot_default: true, new_pr_stage: 'ready' } })
  const settings = await loadAppSettings()
  store.storage.getWithVersion = async () => ({ value: null, version: null, offline: true })
  assert.equal(await saveAppSettings({ ...settings, new_pr_stage: 'draft' }), false, 'offline')
  store.storage.getWithVersion = async path => ({ value: structuredClone(store.files[path]), version: '1' })
  assert.equal(await saveAppSettings({ ...settings, new_pr_stage: 'draft' }), true)
  assert.equal(store.files[SETTINGS].new_pr_stage, 'draft', 'the failed change was not taken as written')
})

// A save this test answers itself: `answers` are taken in the order the writes are made.
function answeredWrites(t, answers) {
  const store = useStorage(t, { [SETTINGS]: { new_pr_stage: 'ready' } })
  const direct = store.storage.durableWrite
  store.storage.durableWrite = async (...args) => {
    const { ok, after = 0 } = answers.shift()
    await new Promise(resolve => setTimeout(resolve, after))
    if (!ok) throw new Error('refused')
    return direct(...args)
  }
  return store
}
// Presses a setting as a control does: both presses before either is answered. Returns what each press said and what is on file.
async function pressTwice(t, answers) {
  const store = answeredWrites(t, answers)
  const save = settingSaver()
  const press = (shown, next) => save({ shown, next, change: settings => ({ ...settings, new_pr_stage: next }) })
  const said = await Promise.all([press('ready', 'draft'), press('draft', 'ready-again')])
  return { said, file: store.files[SETTINGS].new_pr_stage }
}

test('two quick presses that both fail go back to the last value that was saved, not to the first press', async t => {
  const { said, file } = await pressTwice(t, [{ ok: false }, { ok: false }])
  assert.deepEqual(said, [null, { saved: false, value: 'ready' }], 'only the last press answers')
  assert.equal(file, 'ready')
})

test('a second press that fails goes back to the first one when that was saved', async t => {
  const { said, file } = await pressTwice(t, [{ ok: true }, { ok: false }])
  assert.deepEqual(said, [null, { saved: false, value: 'draft' }])
  assert.equal(file, 'draft')
})

test('a second press that is saved stays, whatever the first one did', async t => {
  assert.deepEqual((await pressTwice(t, [{ ok: false }, { ok: true }])).said, [null, { saved: true, value: 'ready-again' }])
})

test('a slow first answer cannot arrive after the second: presses are written in the order they were made', async t => {
  const { said, file } = await pressTwice(t, [{ ok: true, after: 30 }, { ok: true }])
  assert.deepEqual(said, [null, { saved: true, value: 'ready-again' }])
  assert.equal(file, 'ready-again', 'the last press is what is on file')
})

test('after a failed save the next press starts from what the control shows', async t => {
  answeredWrites(t, [{ ok: false }, { ok: false }])
  const save = settingSaver()
  const change = settings => settings
  assert.deepEqual(await save({ shown: 'ready', next: 'draft', change }), { saved: false, value: 'ready' })
  assert.deepEqual(await save({ shown: 'draft', next: 'ready', change }), { saved: false, value: 'draft' }, 'another view changed it in between')
})

// ---- The screens: a setting of the Settings window says it under itself; a review that could not be set aside says it on its page.
const app = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8')
const pin = readFileSync(new URL('../ui/AlwaysLoad.jsx', import.meta.url), 'utf8')

test('a failed save of the three settings is said inside the Settings window, and never on the page behind it', () => {
  assert.match(app, /if \(!answer\) return\s*\n\s*set\(answer\.value\); mark\(!answer\.saved\)/)
  for (const name of ['stage', 'agent', 'follow']) assert.match(app, new RegExp(`saveSetting\\('${name}', \\{ set: `))
  assert.match(app, /saveSetting\(kind, \{/, 'a notification switch is a setting of its own')
  assert.match(app, /<SettingsWindow failedSettings=\{failedSettings\} onClose=\{closeSettings\}/)
  assert.match(app, /const closeSettings = useCallback\(\(\) => \{ setSettingsOpen\(false\); setFailedSettings\(\{\}\) \}, \[\]\)/, 'the notes go with the window')
  assert.equal((app.match(/setSettingsError\(SETTING_NOT_SAVED\)/g) || []).length, 1, 'only setting a review aside, which is done on the page, is said on the page')
})

test('a review that could not be set aside says so on its page, in the words the pins use', () => {
  assert.match(pin, /Could not save this\. Try again\./)
  assert.match(app, /const SETTING_NOT_SAVED = 'Could not save this\. Try again\.'/)
  assert.match(app, /if \(saved\) setIgnoredReviews\(notes\)\s*\n\s*else setSettingsError\(SETTING_NOT_SAVED\)/)
  assert.match(app, /\{settingsError \? <p className="co-run-error" role="alert">\{settingsError\}<\/p> : null\}/)
  assert.equal((app.match(/void updateAppSettings\(/g) || []).length, 1, 'only the "last looked" mark is fire and forget: it is no control, and the next visit writes it again')
})

test('the note that a review was not set aside goes when the owner moves to another screen, and is set again only by a failed save', () => {
  assert.match(app, /const pageKey = pullPage \? `\$\{pullPage\.repo\}#\$\{pullPage\.number\}` : ''\s*\n\s*useEffect\(\(\) => \{ setSettingsError\(''\) \}, \[deskView, projectOpen, pageKey\]\)/)
  assert.equal((app.match(/setSettingsError\(''\)/g) || []).length, 2, 'its save starts without it, and so does each screen')
})

test('each setting that did not save says it under itself, with what it still is', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { card, agent } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { ConnectionCard } from './ui/ConnectionCard.jsx'
    import { DefaultAgentSettings } from './ui/DefaultAgentSettings.jsx'
    const conn = { state: 'connected', login: 'owner', autopilotAvailable: true }
    export const card = failedSettings => renderToStaticMarkup(<ConnectionCard conn={conn} newPrStage="ready" onChangeNewPrStage={() => {}} autopilotDefault={false} onToggleAutopilotDefault={() => {}} failedSettings={failedSettings} />)
    export const agent = notSaved => renderToStaticMarkup(<DefaultAgentSettings agent={null} notSaved={notSaved} onChange={() => {}} />)
  `)
  const previous = globalThis.window
  t.after(() => { globalThis.window = previous })
  globalThis.window = { mobius: { online: true } }
  assert.doesNotMatch(card({}) + agent(false), /role="alert"/)
  assert.match(card({ stage: true }), /Ready<\/button><\/div><\/div><p class="co-set-failed" role="alert">Couldn’t save this\. New PRs still start as Ready\.<\/p>/)
  assert.match(card({ follow: true }), /<\/label><\/div><p class="co-set-failed" role="alert">Couldn’t save this\. It is still off\.<\/p>/)
  assert.match(agent(true), /<\/section><p class="co-set-failed" role="alert">Couldn’t save this\. The agent is still the one shown\.<\/p>/)
  assert.doesNotMatch(agent(true), /co-set-card/, 'the picker is its own box: no second one around it')
  globalThis.window = { mobius: { online: false } }
  assert.match(card({ stage: true }), /You’re offline, so this was not saved\. New PRs/)
})
