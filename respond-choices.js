// "Your choice": the questions a Respond answer, or a follow-up agent's hand-back, asks the owner, and the owner's picks. Pure: no React,
// no I/O. The shapes and caps are the contract with respond_choices.py (which checks what the agent saves) and with the platform's
// `attention.choices`, so one picker reads both. Every text is plain text: it may quote a reviewer, so it is rendered as text and never
// as markdown. A set of questions that breaks a rule is not shown at all (null), never half shown.

// Answers that are not one of a question's own options, so no option may use them as its id.
export const OTHER = 'other'
export const NONE = 'none'
export const AGENT = 'agent'
const RESERVED = [OTHER, NONE, AGENT]

const MAX_CHOICES = 5
const MAX_OPTIONS = 3
const MAX_FACTS = 3
export const MAX_OTHER_TEXT = 1000
const CHOICE_ID = /^[a-z0-9-]{1,32}$/
const OPTION_ID = /^[a-z0-9-]{1,16}$/
const LIMITS = { title: 160, ask: 800, reviewer: 64, where: 200, label: 140, detail: 500, fact: 48, note: 160 }

// Lengths count characters (code points) as the helper does, not UTF-16 units: an emoji is one character here, as there.
const within = (text, max) => text.length <= max || [...text].length <= max
export const isText = (value, max, { empty = false } = {}) => typeof value === 'string' && within(value, max) && (empty || value.trim() !== '')

function readOption(option) {
  if (!option || typeof option !== 'object' || !OPTION_ID.test(option.id) || RESERVED.includes(option.id) || !isText(option.label, LIMITS.label)) return null
  const detail = option.detail ?? ''
  const facts = option.facts ?? []
  if (!isText(detail, LIMITS.detail, { empty: true }) || !Array.isArray(facts) || facts.length > MAX_FACTS || !facts.every(fact => isText(fact, LIMITS.fact))) return null
  return { id: option.id, label: option.label, detail, facts, recommended: option.recommended === true }
}

function readChoice(choice) {
  if (!choice || typeof choice !== 'object' || !CHOICE_ID.test(choice.id) || !isText(choice.title, LIMITS.title) || !isText(choice.ask, LIMITS.ask)) return null
  if (!Array.isArray(choice.options) || choice.options.length < 2 || choice.options.length > MAX_OPTIONS) return null
  const options = choice.options.map(readOption)
  if (!options.every(Boolean) || new Set(options.map(option => option.id)).size !== options.length || options.filter(option => option.recommended).length !== 1) return null
  const where = choice.where ?? ''
  const reviewer = choice.reviewer ?? ''
  if (!isText(reviewer, LIMITS.reviewer, { empty: true }) || !isText(where, LIMITS.where, { empty: true })) return null
  return { id: choice.id, title: choice.title, ask: choice.ask, reviewer, where, options }
}

// The questions as saved, or null when there are none or any of them breaks a rule.
export function normalizeChoices(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_CHOICES) return null
  const choices = raw.map(readChoice)
  return choices.every(Boolean) && new Set(choices.map(choice => choice.id)).size === choices.length ? choices : null
}

// The note on a point that a pick decided: which question, which answer, and the words the card shows. null when it is anything else.
export function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object' || !CHOICE_ID.test(raw.id) || !OPTION_ID.test(raw.answer) || !isText(raw.label, LIMITS.note)) return null
  return { id: raw.id, answer: raw.answer, label: raw.label }
}

// ---- the owner's answers while they pick ------------------------------------------------------------------------------------------
// `answers` is { [choice id]: { answer, text } }: what the picker holds. A choice is answered by one of its options, by Don't change it,
// by the agent taking its own pick, or by Something else… with words (without words it is not answered yet).
const optionIds = choice => choice.options.map(option => option.id)
const isAnswer = (choice, entry) => {
  if (!entry) return false
  if (entry.answer === OTHER) return typeof entry.text === 'string' && entry.text.trim() !== '' && within(entry.text.trim(), MAX_OTHER_TEXT)
  return [NONE, AGENT, ...optionIds(choice)].includes(entry.answer)
}

export const answeredCount = (choices, answers) => choices.filter(choice => isAnswer(choice, answers[choice.id])).length
// Continue is on exactly when every question has an answer.
export const allAnswered = (choices, answers) => answeredCount(choices, answers) === choices.length

// "Let the agent choose the rest": every question that has no answer yet is left to the agent's own recommended option.
export const leaveRestToAgent = (choices, answers) => ({ ...answers, ...Object.fromEntries(choices.filter(choice => !isAnswer(choice, answers[choice.id])).map(choice => [choice.id, { answer: AGENT }])) })

// What is sent: one pick per question in the questions' order, or null while any is unanswered. Words are sent as typed, trimmed.
export function picksFrom(choices, answers) {
  if (!allAnswered(choices, answers)) return null
  return choices.map(choice => {
    const { answer, text } = answers[choice.id]
    return answer === OTHER ? { choice: choice.id, answer, text: text.trim() } : { choice: choice.id, answer }
  })
}

// ---- the file the app writes when the owner presses Continue (respond-choices/<slug>.json) ----------------------------------------------
// It names the result and its digest, so picks made for one set of questions can never answer another.
export const picksRecord = (result, picks, at) => ({ version: 1, result_id: result.id, digest: result.digest, picks, at })

// A picks file as the app wrote it, or null when it is anything else: exactly one valid answer for each of `choices`.
export function normalizePicks(raw, choices) {
  if (!raw || typeof raw !== 'object' || raw.version !== 1 || typeof raw.result_id !== 'string' || typeof raw.digest !== 'string' || !Array.isArray(raw.picks)) return null
  const answers = Object.fromEntries(raw.picks.map(pick => [pick?.choice, pick]))
  const picks = raw.picks.length === choices.length ? picksFrom(choices, answers) : null
  return picks ? { result_id: raw.result_id, digest: raw.digest, picks, at: typeof raw.at === 'string' ? raw.at : '' } : null
}

// What a pick came to, in words: the card that waits for the agent to finish shows what was sent. (The saved answer's own notes carry the
// label the agent wrote.)
export function pickWords(choice, pick) {
  if (pick.answer === OTHER) return 'Your own way'
  if (pick.answer === NONE) return 'Not changed, reply instead'
  const option = choice.options.find(item => (pick.answer === AGENT ? item.recommended : item.id === pick.answer))
  return pick.answer === AGENT ? `${option.label} (the agent’s pick)` : option.label
}

// The words of a point's note on the Replies-ready card: the label the agent wrote, and who took the option when the owner left it to the agent.
export const noteWords = note => (note.answer === AGENT ? `${note.label} (the agent’s pick)` : note.label)
