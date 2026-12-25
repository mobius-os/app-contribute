// What the Settings window knows about the agent prompts: the text last saved, the owner's text over it, and how the last save ended. One
// reducer owns it, so "Saved" is only ever said of text that is saved, and nothing but the owner's own choice replaces what they typed.
export const PROMPTS = [['review_prompt', 'Review'], ['fix_prompt', 'Fix'], ['merge_prompt', 'Merge']]
const KEYS = PROMPTS.map(([key]) => key)

// A run given an empty prompt uses the built-in one, so an empty prompt is saved, and shown, as the built-in one.
const shownText = (text, builtIn) => (String(text ?? '').trim() ? text : builtIn ?? '')
const shownOptions = (options, defaults) => ({ ...options, ...Object.fromEntries(KEYS.map(key => [key, shownText(options?.[key], defaults?.[key])])) })
const textsOf = options => Object.fromEntries(KEYS.map(key => [key, options[key]]))

// `outcome` is how the last save ended: '' (nothing to say), 'saving', 'saved', 'failed', 'offline', 'changed' (another view saved first) or
// 'unconfirmed' (its answer was lost, and the file could not be read to see). `clashes` names the prompts another view changed as well as the
// owner. `unanswered` holds what each save with a lost answer sent: when the file turns out to hold it, that is the owner's own text.
export const LOADING_PROMPTS = Object.freeze({ phase: 'loading', error: '', saved: null, drafts: null, defaults: null, version: null, outcome: '', clashes: [], unanswered: [] })

function loaded({ options, defaults, version }) {
  const saved = shownOptions(options, defaults)
  return { ...LOADING_PROMPTS, phase: 'ready', saved, drafts: textsOf(saved), defaults, version }
}

// Text typed while the save ran is not part of it: it stays, and stays unsaved.
function savedAs(state, { options, drafts, version }) {
  const kept = key => (state.drafts[key] === drafts[key] ? options[key] : state.drafts[key])
  return { ...state, saved: options, drafts: Object.fromEntries(KEYS.map(key => [key, kept(key)])), version, outcome: 'saved', clashes: [], unanswered: [] }
}

// The newer version becomes what is saved. A prompt the owner did not touch follows it; one they changed keeps their text. When the newer
// version already holds all of it, it is simply saved. `sent` is what the owner's own save in doubt sent: their text in the file is no clash.
function changedElsewhere(state, { options, defaults, version, sent }) {
  const newer = shownOptions(options, defaults)
  const edited = unsavedPrompts(state), mine = optionsToSave(state)
  const own = key => [...state.unanswered, sent].some(text => text?.[key] === newer[key])
  const drafts = Object.fromEntries(KEYS.map(key => [key, edited.includes(key) ? mine[key] : newer[key]]))
  const next = { ...state, saved: newer, drafts, defaults, version, unanswered: [] }
  const unsaved = unsavedPrompts(next)
  return { ...next, outcome: unsaved.length ? 'changed' : 'saved', clashes: unsaved.filter(key => newer[key] !== state.saved[key] && !own(key)) }
}

export function promptDrafts(state, event) {
  switch (event.type) {
    case 'loading': return LOADING_PROMPTS
    case 'loaded': return loaded(event)
    case 'load failed': return { ...LOADING_PROMPTS, phase: 'unreadable', error: event.error }
    case 'typed': return { ...state, drafts: { ...state.drafts, [event.key]: event.text }, outcome: state.outcome === 'saved' ? '' : state.outcome }
    case 'save started': return { ...state, outcome: 'saving', clashes: [] }
    case 'saved': return savedAs(state, event)
    case 'save failed': return { ...state, outcome: event.why, unanswered: event.sent ? [...state.unanswered, event.sent] : state.unanswered }
    case 'changed elsewhere': return changedElsewhere(state, event)
    case 'newer text chosen': return { ...state, drafts: { ...state.drafts, ...Object.fromEntries(state.clashes.map(key => [key, state.saved[key]])) }, outcome: '', clashes: [] }
    default: throw new Error(`Unknown prompt event: ${event.type}`)
  }
}

// The file holds these options.
const holds = (read, options) => {
  const found = shownOptions(read.options, read.defaults)
  return Object.keys({ ...found, ...options }).every(key => found[key] === options[key])
}
const inTime = (work, limit) => {
  let timer
  return Promise.race([work, new Promise((_, reject) => { timer = setTimeout(reject, limit) })]).finally(() => clearTimeout(timer))
}
// These answers of a proxy, like no answer at all, do not say whether Möbius wrote the file.
const LOST_ANSWER = [undefined, 502, 503, 504]

// Saves the owner's text and tells the reducer how that ended. Whenever the answer does not say it, the file does: it is read again.
// `write(options, version)` resolves to the new version, `read()` to the settings as they are now, `tell(event)` is the dispatch.
export async function saveDrafts(state, { write, read, tell, limit = 15000 }) {
  const options = optionsToSave(state), { drafts, unanswered } = state
  const notSaved = (why, sent) => tell({ type: 'save failed', why, sent })
  let status
  try {
    return tell({ type: 'saved', options, drafts, version: await write(options, state.version) })
  } catch (failure) { status = failure?.status }
  const lost = LOST_ANSWER.includes(status)
  // A refusal of this save does not settle an earlier one that is still in doubt.
  if (!lost && status !== 412) return notSaved(state.outcome === 'unconfirmed' ? 'unconfirmed' : 'failed')
  const now = await inTime(read(), limit).catch(() => null)
  if (!now) return notSaved(lost || unanswered.length ? 'unconfirmed' : 'changed', lost ? options : null)
  if (holds(now, options)) return tell({ type: 'saved', options, drafts, version: now.version })
  // The version alone does not tell: a proxy that compresses the answer of a read writes it another way.
  if (lost && (now.version === state.version || holds(now, state.saved))) return notSaved('failed', options)
  if (!unanswered.some(sent => holds(now, sent))) return tell({ type: 'changed elsewhere', ...now, sent: lost ? options : null })
  // An earlier save of the owner's own had landed, so that is what is saved, and this one goes over it.
  const found = shownOptions(now.options, now.defaults), landed = { type: 'saved', options: found, drafts: textsOf(found), version: now.version }
  tell(landed); tell({ type: 'save started' })
  return saveDrafts(promptDrafts(state, landed), { write, read, tell, limit })
}

// A prompt is also not saved while the file may hold another text of a save in doubt, even when the text on screen is the one read before. The
// next save does not end that doubt by starting, only by its answer.
export const unsavedPrompts = ({ phase, drafts, saved, outcome, unanswered }) => (phase === 'ready' ? KEYS.filter(key => drafts[key] !== saved[key]
  || (['unconfirmed', 'saving'].includes(outcome) && unanswered.some(sent => sent[key] !== saved[key]))) : [])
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
  if (state.outcome === 'unconfirmed') return 'Couldn’t confirm the save. It may have gone through. Your text is still here.'
  if (state.outcome !== 'changed') return ''
  if (state.clashes.length) return `${promptWords(state.clashes)} changed elsewhere too. Save replaces that with your text.`
  return 'These settings changed elsewhere. Your text is still here.'
}

// Asked on closing: what is not saved, and why. Discard drops what is on screen; it cannot take back a save that may have gone through.
export function closingWords(state, tooLong = '') {
  if (state.outcome === 'unconfirmed') return 'Couldn’t confirm the last save. It may have gone through, and Discard does not undo it.'
  return tooLong ? tooLongWords(tooLong) : failureWords(state) || unsavedWords(state)
}
