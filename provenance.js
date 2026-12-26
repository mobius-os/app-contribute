// Conversations that created, reviewed or fixed one exact public PR. Both the
// repository and the number must match: equal numbers in other repositories
// are unrelated work.
import { respondChatOf } from './pr-facts.js'

const CHAT_ID = /^[A-Za-z0-9_-]{1,128}$/
export const ROLE_TITLES = { source: 'Source conversation', review: 'Review conversation', fix: 'Fix conversation', respond: 'Respond conversation' }

const recordRepo = record => (record.repo || record.plan?.repo || '').toLowerCase()

// The PR a record was sent as, named as every PR read names it, or null while it has none.
export const pullOfRecord = record => (record?.url && Number.isSafeInteger(record.number) && (record.repo || record.plan?.repo)
  ? { number: record.number, repository: { nameWithOwner: record.repo || record.plan.repo } } : null)

export function recordsForPull(records, pr) {
  const repo = pr.repository.nameWithOwner.toLowerCase()
  return (records || []).filter(record => recordRepo(record) === repo && record.number === pr.number)
}

export function pullConversations(records, runs, pr, respondChats = []) {
  const links = new Map()
  function add(chatId, role, title) {
    if (typeof chatId !== 'string' || !CHAT_ID.test(chatId) || links.has(chatId)) return
    links.set(chatId, { chat_id: chatId, role, title: title || ROLE_TITLES[role] })
  }
  for (const record of recordsForPull(records, pr)) {
    add(record.chat_id, 'source', record.chat_title)
    for (const id of record.chat_ids || []) add(id, 'source')
    add(record.quality_review?.chat_id, 'review')
    add(record.autopilot?.followup_chat_id || record.autopilot?.chat_id, 'fix')
    for (const round of record.autopilot?.rounds || []) add(round.chat_id, 'fix')
  }
  const repo = pr.repository.nameWithOwner.toLowerCase()
  for (const run of runs || []) {
    if (run.items?.some(item => item.repo?.toLowerCase() === repo && item.number === pr.number)) add(run.chat_id, 'review')
  }
  add(respondChatOf(respondChats, pr)?.chat_id, 'respond')
  return [...links.values()]
}

// The conversation of the agent job a PR's machine says is working or waiting on your answer, or '' when none is
// known. A job of kind 'respond' is the live Respond conversation; any other is the review run's own chat
// (pr-facts.js picks the job the same way). `respondChat` is that conversation where the caller has it: one that is also the PR's
// source chat is listed under that role, so the list alone would not find it.
const JOB_STATES = new Set(['working', 'needs_answer'])
export function jobChatId(decision, run, conversations, respondChat = null) {
  if (!JOB_STATES.has(decision?.state)) return ''
  const respond = decision.jobKind === 'respond' ? respondChat || conversations.find(link => link.role === 'respond') : null
  const chatId = respond ? respond.chat_id : run?.chat_id
  return typeof chatId === 'string' && CHAT_ID.test(chatId) ? chatId : ''
}
// Only while that job is working: the chats menu marks this one as the agent at work.
export const workingChatId = (decision, ...known) => (decision?.state === 'working' ? jobChatId(decision, ...known) : '')
