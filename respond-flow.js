// What Post, Discard and Take back Post do. None posts anything: Post writes the owner's approval and tells the chat to run the helper, which
// checks the approval itself; Discard writes the decision that takes the answer off the PR (a stopped one too: what went out stays); Take back Post removes an approval the chat never acted on. Post does nothing at all until the host
// confirms it on its own sheet (respond-result.js, THE GATE): an approval the agent could have written itself is not the owner's press.
import { clearDecision, clearPicks, readFreshDecision, readFreshPicks, readFreshResult, withdrawDecision, writeDecision, writePicks } from './respond-store.js'
import { canWithdraw, respondStateAt } from './respond-lifecycle.js'
import { continueMessage, decisionOf, postOffReason } from './respond-result.js'
import { picksRecord } from './respond-choices.js'
import { respondScope } from './address-feedback.js'
import { askOwner, ownerConfirmOffered } from './owner-grant.js'
import { NAMES } from './names.js'

const here = () => new Date().toISOString()

// The answer on the server, only if it is the one on screen (`digest`). `ok: false` says what to tell the owner.
async function currentAnswer(slug, digest, storage, now = Date.now()) {
  const result = await readFreshResult(slug, storage, now)
  if (!result) return { ok: false, error: 'This answer is no longer saved.' }
  if (result.digest !== digest) return { ok: false, error: 'This answer changed while you were reading it. Read it again.' }
  return { ok: true, result }
}

// Why Post cannot be taken back in a state the answer is in (any other state: there is no approval to take back).
const WITHDRAW_REFUSED = { APPROVED: 'The chat is still starting, so Post cannot be taken back yet.', POSTING: 'This answer is being posted, so Post cannot be taken back.', POSTED: 'This answer was already posted.' }

// Where the PR may be for this answer to go out: where it was built, or (after a stopped post) where the push left it.
const placedFor = (result, pr) => (result.state === 'ready' ? [result.pr.head_sha] : [result.pr.head_sha, result.tip_sha]).includes(pr?.headRefOid)

// Why Post cannot start right now, or ''. A stopped post can be tried again; one that is running or done cannot.
function blocker(result, pr, chat) {
  if (result.state === 'choosing') return 'This answer is waiting for your choices, so it cannot be posted yet.'
  if (!['ready', 'failed'].includes(result.state)) return result.state === 'posted' ? 'This answer was already posted.' : 'This answer is already being posted.'
  if (!placedFor(result, pr)) return `The PR changed after this answer was written. ${NAMES.respondAgain}.`
  if (chat?.state === 'running') return 'The agent is working on this PR right now. Wait for it to finish.'
  if (chat?.state === 'needs_answer') return `The conversation is waiting for your answer to its own card. Answer it in the chat first, then press ${NAMES.postAnswer}.`
  return ''
}

// A refusal that says the chat did not take the message at all (a status, or a deleted conversation), as against a lost connection.
const refused = delivery => Boolean(delivery.status || delivery.gone)

// Post hands Möbius only the approved result's identifiers. The platform checks the PR's recorded chat and the owner's live grant,
// then sends that chat its own fixed instruction; it wakes the chat at most once per grant, so a double press or a retried request
// is not a second message. App tokens still cannot message an arbitrary owner chat.
export async function deliverRespondPost(token, request, fetcher = globalThis.fetch) {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  let response
  try {
    response = await fetcher('/api/owner-grants/respond-deliver', {
      method: 'POST', headers, body: JSON.stringify(request.respond),
    })
  } catch { return { ok: false, error: 'Could not reach Möbius. Send again.' } }
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail
    // A Möbius without the route answers its generic 404; the route's own refusals (a deleted chat, say) say what happened.
    if (response.status === 404 && (detail === undefined || detail === 'Not Found')) {
      return { ok: false, status: 404, error: 'This Möbius cannot hand a Post to its chat yet: a Möbius update is needed. Update it, then press Post again.' }
    }
    // A running chat can spend the grant before a lost delivery response is
    // retried. A 403 or server failure cannot prove that no wake was admitted.
    const uncertain = response.status === 403 || response.status >= 500
    return { ok: false, ...(uncertain ? {} : { status: response.status }),
      error: uncertain ? 'Möbius could not confirm whether the Post reached its chat. Check the result before trying again.'
        : typeof detail === 'string' ? detail : detail?.message || 'Möbius did not accept this Post handoff.' }
  }
  return { ok: true }
}

// `again`: a stopped post needs a fresh owner grant, and so a new wake. Within one grant the platform de-duplicates (above), even when
// delivery's response was lost; the helper separately receipts every public step and never repeats an uncertain write.
export async function approveResponse({ slug, digest, pr, chat = null, token, storage, capabilities = null, again = false, deliver = deliverRespondPost, now = here }) {
  if (!ownerConfirmOffered(capabilities)) return { ok: false, error: postOffReason(again ? 'approved' : 'ready') }
  const current = await currentAnswer(slug, digest, storage)
  if (!current.ok) return current
  const { result } = current
  const reason = blocker(result, pr, chat)
  if (reason) return { ok: false, error: reason }
  // A stopped answer the owner discarded is gone: a card still open elsewhere cannot bring it back with Try again.
  if (result.state === 'failed' && decisionOf({ result, decision: await readFreshDecision(slug, storage) }) === 'discarded') return { ok: false, error: 'This answer was discarded.' }
  // The owner's press, proven on the shell's own sheet and bound to this answer and this chat; the helper spends it before it posts.
  // A cancel writes and sends nothing.
  const stopped = await askOwner('respond_post', {}, { repo: result.repo, number: result.number, result_id: result.id, digest: result.digest, chat_id: result.chat_id })
  if (stopped) return { ok: false, error: stopped.error || '' }
  const written = await writeDecision(slug, { result_id: result.id, digest: result.digest, decision: 'approved', at: now() }, storage)
  if (!written.ok) return written
  const delivery = await deliver(token, {
    respond: { repo: result.repo, number: result.number, result_id: result.id, digest: result.digest, chat_id: result.chat_id } })
  if (delivery.ok) return { ok: true }
  // The chat definitely did not take it: nothing may stay approved. If it may have, the approval stays so Send again can finish it.
  if (refused(delivery)) { await clearDecision(slug, storage); return { ok: false, error: delivery.error } }
  return { ok: false, unsure: true, error: delivery.error }
}

export async function discardResponse({ slug, digest, storage, now = here }) {
  const current = await currentAnswer(slug, digest, storage)
  if (!current.ok) return current
  // A stopped post can be discarded: what it already sent stays on GitHub, and the helper never posts a discarded answer. So can questions
  // the owner would rather not answer: nothing was posted for them.
  if (!['ready', 'choosing', 'failed'].includes(current.result.state)) return { ok: false, error: 'This answer is being posted, so it cannot be discarded.' }
  return writeDecision(slug, { result_id: current.result.id, digest: current.result.digest, decision: 'discarded', at: now() }, storage)
}

// "Continue with my choices" (and Send again, when the message did not reach the chat): the owner's picks are saved where the agent reads
// them, then the conversation that asked is told once to continue. Nothing goes to GitHub: the agent finishes the work and saves a normal
// answer, which is posted only by Post. `send` delivers one message to a conversation (index.jsx startAgentTask); `again` only sends it
// again, from the picks already saved.
const CONTINUE_HELD = { running: 'The agent is working on this PR right now. Wait for it to finish.',
  needs_answer: 'The conversation is waiting for your answer to its own card. Answer it in the chat first, then press Continue.' }

function continueBlocker(result, pr, chat) {
  if (result.state !== 'choosing') return 'This answer is not waiting for your choices.'
  if (pr?.headRefOid !== result.pr.head_sha) return `The PR changed after this answer was written. ${NAMES.respondAgain}.`
  return CONTINUE_HELD[chat?.state] || ''
}

const newCid = result => `respond-choices-${result.id}-${crypto.randomUUID().slice(0, 8)}`

export const continueAction = ({ result, slug, appId, cid }) => ({
  event: 'respond_choices', title: `My choices on #${result.number}`, draft: continueMessage(result, { appId, slug }), count: result.choices.length,
  scope: respondScope(result.repo, result.number), scopeLabel: `Respond to feedback on ${result.repo} #${result.number}`, cid, chatId: result.chat_id,
})

export async function continueResponse({ slug, digest, picks = null, again = false, pr, chat = null, appId, send, storage, now = here, makeCid = newCid }) {
  const current = await currentAnswer(slug, digest, storage)
  if (!current.ok) return current
  const { result } = current
  const reason = continueBlocker(result, pr, chat)
  if (reason) return { ok: false, error: reason }
  if (again) {
    if (!(await readFreshPicks(result, slug, storage))) return { ok: false, error: 'Your choices are no longer saved. Choose again.' }
  } else {
    const written = await writePicks(slug, picksRecord(result, picks, now()), storage)
    if (!written.ok) return written
  }
  const delivery = await send(continueAction({ result, slug, appId, cid: makeCid(result) }))
  if (delivery.ok) return { ok: true }
  // The chat definitely did not take it: the choices are the owner's to change again. If it may have, they stay sent so Send again can finish it.
  if (refused(delivery)) { await clearPicks(slug, storage); return { ok: false, error: delivery.error } }
  return { ok: false, unsure: true, error: delivery.error }
}

// "Take back Post": the chat never started, so the approval is removed and the answer is ready again. Nothing is posted. The tables
// allow it only from NOT_STARTED (30 seconds after Post, the chat not started), so it can never race a chat that is starting; a
// chat that starts late finds no approval and posts nothing (the helper checks the approval itself).
export async function withdrawResponse({ slug, digest, storage, clock = Date.now }) {
  const now = clock()
  const current = await currentAnswer(slug, digest, storage, now)
  if (!current.ok) return current
  const entry = { slug, result: current.result, decision: await readFreshDecision(slug, storage) }
  const options = { now: Math.floor(now / 1000) }
  if (canWithdraw(entry, options)) return withdrawDecision(slug, storage)
  return { ok: false, error: WITHDRAW_REFUSED[respondStateAt(entry, options)] || 'There is nothing to take back.' }
}
