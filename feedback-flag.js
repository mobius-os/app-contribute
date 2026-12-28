// What the page's one status panel (next-step.js) says about feedback, beside the PR machine's own sentence.
// The record's saved attention says what landed (it is server-maintained and only as fresh as the last sync). Who still
// holds a change request is the PR machine's answer (pr-standing.js changeRequestFlagOf), so the two cannot disagree.
// Pure: the page passes in what it has already read.
import { changeRequestFlagOf } from './pr-standing.js'

const CHANGES_REQUESTED = { tone: 'blocker', text: 'Changes were requested' }
const NEW_FEEDBACK = { tone: 'news', text: 'New feedback' }
const NEWS = new Set(['github_activity', 'outside_activity'])
const REVIEW_CLEAR = { tone: 'clear', text: 'The review found no blocking problems' }
export const peopleWords = who => new Intl.ListFormat('en', { style: 'long', type: 'conjunction' }).format(who)

// `decision`: the machine's decision for this PR. `approvedInFeedback`: the newest feedback is an approving review, or the
// review an agent run posted was an all-clear (a run's all-clear speaks only for the review it posted). `sure`: the comments are read, so it is
// known that the newest feedback is no such approval. `askedAt`: when the points of the answer that waits for Post were read from GitHub. The answer can
// only be about what came before that, so a later comment stays new, and so does any comment when the answer does not say.
export function feedbackFlagOf({ attention, decision, approvedInFeedback = false, sure = true, askedAt = '' }) {
  if (NEWS.has(attention?.type) && Date.parse(attention.event_at || attention.detected_at) <= Date.parse(askedAt)) return null
  if (NEWS.has(attention?.type)) return approvedInFeedback ? REVIEW_CLEAR : { ...NEW_FEEDBACK, sure }
  if (attention?.type !== 'changes_requested') return null
  const live = changeRequestFlagOf(decision)
  if (live === undefined) return CHANGES_REQUESTED
  if (live === null) return null
  if (live.tone === 'clear') return { ...REVIEW_CLEAR, text: `${peopleWords(live.who)} approved this version` }
  if (live.tone === 'answered') return { tone: 'answered', text: `Waiting on ${peopleWords(live.who)} to review again` }
  return { ...CHANGES_REQUESTED, text: `${peopleWords(live.who)} asked for changes` }
}

const lower = value => String(value || '').toLowerCase()
const asksFrom = (item, who) => item.state === 'CHANGES_REQUESTED' && who.some(name => lower(name) === lower(item.user?.login))

// One step of the search for the comment Read review goes to. GitHub gives the oldest comments first and does not say how many pages there
// are, so it goes from the first page on: `{ show }` is the id to bring into view on this page (null when there are no comments at all), `{ go, look }`
// the page to open and what is known so far. The comment is the one the saved attention names (`reference`), else the newest change request of
// the people the box names (`who`), else the newest comment. With `only`, it is the comment `reference` names or none: another person's
// comment never stands in for it.
export function searchStep(look, { items, number, hasMore }) {
  if (look.back) return { show: look.back.id }
  const { who, reference } = look
  const exact = items.find(item => reference && String(item.id) === reference && (!who.length || asksFrom(item, who)))
  if (exact) return { show: exact.id }
  if (look.only) return hasMore ? { go: number + 1, look } : { show: null }
  const asks = items.findLast(item => asksFrom(item, who)), last = items.at(-1)
  const seen = { asks: asks ? { number, id: asks.id } : look.asks, last: last ? { number, id: last.id } : look.last }
  if (hasMore) return { go: number + 1, look: { ...look, ...seen } }
  const best = seen.asks || seen.last
  if (!best || best.number === number) return { show: best?.id ?? null }
  return { go: best.number, look: { ...look, back: best } }
}
