// Reading the saved Respond-to-feedback results and writing the owner's decision, through the app's storage.
// The helper writes `respond-results/`; the app writes `respond-decisions/`, `respond-choices/` and `respond-findings/`; neither writes the other's folder.
import { CHOICES_FOLDER, DECISION_FOLDER, RESULT_FOLDER, normalizeDecision, normalizeResult, picksOf, postingSoon, resultSlug } from './respond-result.js'
import { settleResponse } from './respond-lifecycle.js'
import { SYNC_POLICY } from './refresh.js'
import { listingStamp, versionedReader } from './storage.js'

const storageOf = () => window.mobius.storage

// Every .json file of a folder, by file name. `memory` holds what the last read of this folder found: each file with the
// listing's stamp (storage.js listingStamp). A file whose stamp did not move is not read again, so the folder costs a
// listing of names and stamps, plus the files that changed. The first read of a folder (nothing remembered) takes the
// small bodies with the listing in one request; a body the listing left out (too large for its page) is read on its own.
async function readFolder(storage, prefix, memory) {
  const listing = await storage.listWithStatus(prefix, memory.size ? {} : { includeContent: true })
  if (listing?.complete !== true) throw new Error('Responses could not be read completely')
  // A body the listing left out (it is over the listing's size limit) is read on its own, all of them at once.
  const read = async entry => {
    const stamp = listingStamp(entry)
    const known = memory.get(entry.name)
    if (stamp && known?.stamp === stamp) return [entry.name, known.content]
    const inline = Object.prototype.hasOwnProperty.call(entry, 'content')
    const body = inline ? { content: entry.content, fresh: true } : await readOne(storage, entry.path || prefix + entry.name)
    // Only a read that reached the server may be remembered under the stamp it was listed with: a stale copy kept under
    // a newer stamp would never be read again.
    if (stamp && body.fresh) memory.set(entry.name, { stamp, content: body.content })
    else memory.delete(entry.name)
    return [entry.name, body.content]
  }
  const files = new Map(await Promise.all((listing.entries || []).filter(entry => entry.type === 'file' && entry.name.endsWith('.json')).map(read)))
  for (const name of memory.keys()) if (!files.has(name)) memory.delete(name)
  return files
}

// One file as the server holds it now. A runtime without versioned reads, or no answer from the server (offline), reads the
// runtime's own copy instead, which the caller must not remember.
async function readOne(storage, path) {
  const readVersioned = versionedReader(storage)
  const loaded = readVersioned ? await readVersioned(path) : null
  if (loaded && !loaded.offline) return { content: loaded.value, fresh: true }
  return { content: await storage.get(path), fresh: false }
}

// What the app remembers of the three folders between reads (see readFolder). One per reader of the responses.
export const rememberResponseFolders = () => ({ results: new Map(), decisions: new Map(), picks: new Map() })

const seconds = ms => Math.floor(ms / 1000)

// Every saved response with the owner's decision about it and, for an answer that asked them to choose, the picks they sent
// (null until they do): `{ slug, result, decision, picks, lifecycle }`. Throws when the folders cannot
// be read completely, so a screen keeps what it last knew instead of showing nothing. Every load applies the lazy tick
// (respond-lifecycle.js): a post that made no progress for its deadline reads `failed`, and `lifecycle` says when an approved answer
// whose chat never started is NOT_STARTED, with no timer of its own: the sync hub reads these again (closely right after Post).
export async function loadResponses(storage = storageOf(), memory = rememberResponseFolders(), now = Date.now()) {
  const [results, decisions, picks] = await Promise.all([readFolder(storage, RESULT_FOLDER, memory.results), readFolder(storage, DECISION_FOLDER, memory.decisions), readFolder(storage, CHOICES_FOLDER, memory.picks)])
  const responses = []
  for (const [name, raw] of results) {
    const result = normalizeResult(raw)
    // A file only counts under its own PR's name, so a stray or renamed file can never speak for another PR.
    if (!result || name !== `${resultSlug(result.repo, result.number)}.json`) continue
    responses.push(settleResponse({ slug: name.slice(0, -'.json'.length), result, decision: normalizeDecision(decisions.get(name)), picks: picksOf(result, picks.get(name)) }, { now: seconds(now) }))
  }
  return responses
}

// The result as the server holds it right now, for a decision that publishes. An offline answer is not trusted. A post whose deadline
// has passed reads `failed` here too, so Try again is not refused as "already being posted".
export async function readFreshResult(slug, storage = storageOf(), now = Date.now()) {
  const loaded = await storage.getWithVersion(`${RESULT_FOLDER}${slug}.json`)
  const result = loaded?.offline ? null : normalizeResult(loaded?.value)
  return result ? settleResponse({ slug, result, decision: null }, { now: seconds(now) }).result : null
}

// The owner's decision as the server holds it right now. An offline answer is not trusted.
export async function readFreshDecision(slug, storage = storageOf()) {
  const loaded = await storage.getWithVersion(`${DECISION_FOLDER}${slug}.json`)
  return loaded?.offline ? null : normalizeDecision(loaded?.value)
}

// The owner's picks for this answer as the server holds them right now (null when they have made none for it): a resend of the message
// that tells the chat to continue is made only from picks that are really saved.
export async function readFreshPicks(result, slug, storage = storageOf()) {
  const loaded = await storage.getWithVersion(`${CHOICES_FOLDER}${slug}.json`)
  return loaded?.offline ? null : picksOf(result, loaded?.value)
}

// A file the helper or the agent reads from disk, accepted only when the server has it. `what` names it in the sentence the owner reads.
async function writeDurably(path, value, what, storage) {
  try {
    const receipt = await storage.durableWrite(path, value)
    return receipt?.durability === 'synced' ? { ok: true } : { ok: false, error: `This ${what} was not saved online. Sync before trying again.` }
  } catch {
    return { ok: false, error: `This ${what} could not be saved. Sync and try again.` }
  }
}

// The owner's decision: the helper reads it from disk before it posts anything.
export const writeDecision = (slug, { result_id: resultId, digest, decision, at, attempt }, storage = storageOf()) =>
  writeDurably(`${DECISION_FOLDER}${slug}.json`, { version: 1, result_id: resultId, digest, decision, at, ...(attempt ? { attempt } : {}) }, 'decision', storage)

// The whole saved review of a ticked item, where its brief tells the agent to read it (address-feedback.js). Nothing to write when none is ticked.
export function writeFindings(items, storage = storageOf()) {
  const item = items.find(item => item.checked && item.file)
  return item ? writeDurably(item.file, item.text, 'copy of the findings', storage) : { ok: true }
}

// The owner's picks: the agent reads them from disk when it is told to continue (respond-choices.js picksRecord).
export const writePicks = (slug, record, storage = storageOf()) => writeDurably(`${CHOICES_FOLDER}${slug}.json`, record, 'choices', storage)

export async function clearPicks(slug, storage = storageOf()) {
  try { await storage.remove(`${CHOICES_FOLDER}${slug}.json`) } catch { /* picks name the exact answer, so a left-over file answers nothing else */ }
}

export async function clearDecision(slug, storage = storageOf()) {
  try { await storage.remove(`${DECISION_FOLDER}${slug}.json`) } catch { /* the helper only ever acts on an approval for the exact answer, so a left-over one is harmless */ }
}

// Taking an approval back is the owner's own request, so unlike clearDecision it says when the approval is still there.
export async function withdrawDecision(slug, storage = storageOf()) {
  try { await storage.remove(`${DECISION_FOLDER}${slug}.json`); return { ok: true } } catch { return { ok: false, error: 'Post could not be taken back. Sync and try again.' } }
}

// The saved answers as a fact of the sync hub (ui/useRespondResults.js): read now and then, and closely while an answer is being posted,
// so the card follows the posting script step by step. A failed read keeps what is shown. These are reads of the app's own storage.
export function respondFact(apply) {
  const memory = rememberResponseFolders()
  return {
    read: () => loadResponses(storageOf(), memory),
    apply,
    failed: () => {},
    every: { live: SYNC_POLICY.responsesLiveMs, idle: SYNC_POLICY.runsIdleMs },
    live: list => !!list && list.some(entry => postingSoon(entry)),
  }
}
