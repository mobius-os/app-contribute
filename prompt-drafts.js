// What the Settings window knows about the agent prompts: the text last saved, the owner's text over it, and how the last save ended. One
// reducer owns it, so "Saved" is only ever said of text that is saved, and nothing but the owner's own choice replaces what they typed.
export const PROMPTS = [['review_prompt', 'Review'], ['fix_prompt', 'Fix'], ['merge_prompt', 'Merge']]
const KEYS = PROMPTS.map(([key]) => key)

// A run given an empty prompt uses the built-in one, so an empty prompt is saved, and shown, as the built-in one.
const shownText = (text, builtIn) => (String(text ?? '').trim() ? text : builtIn ?? '')
const shownOptions = (options, defaults) => ({ ...options, ...Object.fromEntries(KEYS.map(key => [key, shownText(options?.[key], defaults?.[key])])) })
const textsOf = options => Object.fromEntries(KEYS.map(key => [key, options[key]]))

// `outcome` is how the last save ended: '' (nothing to say), 'saving', 'saved', 'failed', 'offline' or
// 'changed' (another view saved first).
// `clashes` names the prompts that view changed as well as the owner.
export const LOADING_PROMPTS = Object.freeze({ phase: 'loading', error: '', saved: null, drafts: null, defaults: null, version: null, outcome: '', clashes: [] })

function loaded({ options, defaults, version }) {
  const saved = shownOptions(options, defaults)
  return { ...LOADING_PROMPTS, phase: 'ready', saved, drafts: textsOf(saved), defaults, version }
}

// Text typed while the save ran is not part of it: it stays, and stays unsaved.
function savedAs(state, { options, drafts, version }) {
  const kept = key => (state.drafts[key] === drafts[key] ? options[key] : state.drafts[key])
  return { ...state, saved: options, drafts: Object.fromEntries(KEYS.map(key => [key, kept(key)])), version, outcome: 'saved', clashes: [] }
}

// The newer version becomes what is saved. A prompt the owner did not touch follows it; one they changed keeps their text. When the newer
// version already holds all of it (their own save landed, and only its answer was lost), it is simply saved.
function changedElsewhere(state, { options, defaults, version }) {
  const newer = shownOptions(options, defaults)
  const edited = unsavedPrompts(state), mine = optionsToSave(state)
  const drafts = Object.fromEntries(KEYS.map(key => [key, edited.includes(key) ? mine[key] : newer[key]]))
  const next = { ...state, saved: newer, drafts, defaults, version }
  const unsaved = unsavedPrompts(next)
  return { ...next, outcome: unsaved.length ? 'changed' : 'saved', clashes: unsaved.filter(key => newer[key] !== state.saved[key]) }
}

export function promptDrafts(state, event) {
  switch (event.type) {
    case 'loading': return LOADING_PROMPTS
    case 'loaded': return loaded(event)
    case 'load failed': return { ...LOADING_PROMPTS, phase: 'unreadable', error: event.error }
    case 'typed': return { ...state, drafts: { ...state.drafts, [event.key]: event.text }, outcome: state.outcome === 'saved' ? '' : state.outcome }
    case 'save started': return { ...state, outcome: 'saving', clashes: [] }
    case 'saved': return savedAs(state, event)
    case 'save failed': return { ...state, outcome: event.why }
    case 'changed elsewhere': return changedElsewhere(state, event)
    case 'newer text chosen': return { ...state, drafts: { ...state.drafts, ...Object.fromEntries(state.clashes.map(key => [key, state.saved[key]])) }, outcome: '', clashes: [] }
    default: throw new Error(`Unknown prompt event: ${event.type}`)
  }
}

export const unsavedPrompts = ({ phase, drafts, saved }) => (phase === 'ready' ? KEYS.filter(key => drafts[key] !== saved[key]) : [])
export const isBuiltIn = (state, key) => state.drafts[key] === (state.defaults[key] ?? '')
export const optionsToSave = state => shownOptions({ ...state.saved, ...state.drafts }, state.defaults)

// What the Save button is: 'idle' (nothing to save), 'unsaved', 'saving' or 'saved'.
export function saveState(state) {
  if (state.outcome === 'saving') return 'saving'
  if (unsavedPrompts(state).length) return 'unsaved'
  return state.outcome === 'saved' ? 'saved' : 'idle'
}

const promptNames = keys => new Intl.ListFormat('en').format(PROMPTS.filter(([key]) => keys.includes(key)).map(([, label]) => label))
const promptWords = keys => `The ${promptNames(keys)} ${keys.length === 1 ? 'prompt' : 'prompts'}`
export const unsavedWords = state => {
  const keys = unsavedPrompts(state)
  return `${promptWords(keys)} ${keys.length === 1 ? 'is' : 'are'} not saved.`
}

export const tooLongWords = key => `${promptWords([key])} is too long to save.`

// Why the owner's text is not saved, or '' when no save went wrong.
export function failureWords(state) {
  if (!unsavedPrompts(state).length) return ''
  if (state.outcome === 'failed') return 'Couldn’t save. Your text is still here.'
  if (state.outcome === 'offline') return 'You’re offline, so this was not saved. Your text is still here.'
  if (state.outcome !== 'changed') return ''
  if (state.clashes.length) return `${promptWords(state.clashes)} changed elsewhere too. Save replaces that with your text.`
  return 'These settings changed elsewhere. Your text is still here.'
}
