import { repositoryName } from './collaboration.js'
import { discardRecord, settleRecord } from './lifecycle-write.js'
import { DEFAULT_STAGE, stageOf } from './publication-stage.js'
import { stackMeta } from './stack.js'

// Ledger storage layer. contributions/<id>.json is written by the agent
// (from chat turns) and by job.sh (the daily refresh); this app has its own
// writers — the read-side feed cache (feed-cache.json, there to open the next
// visit at once and to serve an offline open; the project snapshot and the desk
// copy have files of their own) and the Dismiss button, which CAS-flips a prepared record to abandoned to avoid
// clobbering a concurrent submit claim. Dismissal is ONLINE-ONLY (CAS needs
// a live version read), which is why the manifest declares offline writes
// "none". The assembled feed is also cached to feed-cache.json.

const FEED_CACHE = 'feed-cache.json'
// The shape of what feed-cache.json holds. A saved index of another shape is not trusted: the next visit reads the whole ledger
// once and writes it again (schema 4 added each record's repository and time to the index).
const FEED_SCHEMA = 4
const SOURCE_CACHE = 'source-cache.json'
const CYCLE_STATE = 'cycle-state.json'
const RECORD_PREFIX = 'contributions/'
const RECORD_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/
const CURRENT_STATUSES = new Set([
  'prepared', 'submitting', 'landing', 'draft', 'open',
])
const RECENT_HISTORY_LIMIT = 24
// History this recent stays in the desk's own set: the Merged list of My PRs
// counts what merged in this window (desk.js MERGED_WINDOW_DAYS).
export const DESK_HISTORY_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000
const BODY_READS_AT_ONCE = 6

function recordTime(record) {
  const value = record?.updated_at || record?.created_at || ''
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function isCanonicalRecord(record) {
  return record?.path === `${RECORD_PREFIX}${record?.id}.json`
}

// Records prepared before the canonical-name migration may exist only as an
// <id>.record.json file. Keep those owner-reviewed records visible, while a
// canonical sibling always owns the lifecycle once it exists.
function preferCanonicalLedgerRecords(records) {
  const selected = new Map()
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || typeof record !== 'object' || !record.id) continue
    const current = selected.get(record.id)
    if (!current) {
      selected.set(record.id, record)
      continue
    }
    const currentCanonical = isCanonicalRecord(current)
    const nextCanonical = isCanonicalRecord(record)
    if (
      (nextCanonical && !currentCanonical)
      || (nextCanonical === currentCanonical && recordTime(record) > recordTime(current))
    ) {
      selected.set(record.id, record)
    }
  }
  return [...selected.values()]
}

export const isCurrentRecord = record => CURRENT_STATUSES.has(record?.status) || !!record?.needs_attention

// The desk's own set: every current item, the history that is recent (a small
// window, plus the Merged week), and every layer of a stack one of those
// belongs to, so a chain is never shown without its settled layers. Older
// history is read when a screen that lists it asks (loadLedger({ history })).
export function buildFeedSnapshot(records, now = Date.now()) {
  const current = []
  const history = []
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || typeof record !== 'object' || !record.id) continue
    if (isCurrentRecord(record)) current.push(record)
    else history.push(record)
  }
  history.sort((a, b) => recordTime(b) - recordTime(a))
  const recent = history.filter((record, index) => index < RECENT_HISTORY_LIMIT || recordTime(record) >= now - DESK_HISTORY_DAYS * DAY_MS)
  const shown = [...current, ...recent]
  const chains = new Set(shown.map(record => stackMeta(record)?.id).filter(Boolean))
  const layers = history.filter(record => !recent.includes(record) && chains.has(stackMeta(record)?.id))
  return [...shown, ...layers]
}

// What a saved copy holds, as last read or written (without the time it was saved): a copy that would say the same is
// not written again, so an opening that changed nothing uploads nothing. True when `content` is what the file holds.
const held = new Map()
function holds(path, content) {
  const text = JSON.stringify(content)
  if (held.get(path) === text) return true
  held.set(path, text)
  return false
}

// What the last visit saved: the desk's own records, and an index of the whole
// ledger folder as that visit found it (see indexLedger). Reads at the same
// moment share one read of the file.
let savedFeedRead = null
let ledgerIndex = null
// Whether this visit has listed the folder itself. Until then the index is the last visit's, and a light look has nothing to compare with.
let ledgerListed = false
function readSavedFeed() {
  if (!savedFeedRead) {
    savedFeedRead = (async () => {
      try {
        const saved = await window.mobius.storage.get(FEED_CACHE)
        if (!saved || typeof saved !== 'object') return null
        holds(FEED_CACHE, { ...saved, saved_at: undefined })
        const index = saved.schema === FEED_SCHEMA && saved.index && typeof saved.index === 'object' && !Array.isArray(saved.index) ? saved.index : null
        if (index && !ledgerIndex) ledgerIndex = index
        return { records: Array.isArray(saved.records) ? saved.records : [], index, savedAt: typeof saved.saved_at === 'string' ? saved.saved_at : '' }
      } catch {
        return null
      }
    })().finally(() => { savedFeedRead = null })
  }
  return savedFeedRead
}

export async function loadCachedFeed() {
  return (await readSavedFeed())?.records ?? []
}

// Whether a visit already saved a feed, and when: a feed that is saved but empty is
// still a saved copy, so a new account is told apart from one with nothing yet.
export async function loadSavedFeedStamp() {
  const saved = await readSavedFeed()
  return saved ? { savedAt: saved.savedAt, count: saved.records.length, worked: workedRepositories(saved.index) } : null
}

// A shell review handoff names one already-validated contribution id. Resolve
// that record with at most two small reads instead of holding the interaction
// behind the full paged ledger scan. The legacy path preserves prepared work
// created before the canonical-name migration.
export function contributionRecordPaths(recordId) {
  const id = typeof recordId === 'string' ? recordId.trim() : ''
  if (!RECORD_ID_RE.test(id)) return []
  return [
    `${RECORD_PREFIX}${id}.json`,
    `${RECORD_PREFIX}${id}.record.json`,
  ]
}

export async function loadContributionRecord(recordId) {
  const id = typeof recordId === 'string' ? recordId.trim() : ''
  for (const path of contributionRecordPaths(id)) {
    const record = await window.mobius.storage.get(path)
    if (record && typeof record === 'object' && record.id === id) {
      return { ...record, path }
    }
  }
  return null
}

// The runtime promoted its versioned read from the private `_getWithVersion` to
// a supported `getWithVersion`; accept either so the app runs on a runtime from
// before or after that rename. null on a runtime with neither.
export function versionedReader(storage) {
  if (typeof storage?.getWithVersion === 'function') return storage.getWithVersion.bind(storage)
  return typeof storage?._getWithVersion === 'function' ? storage._getWithVersion.bind(storage) : null
}

// User-visible review opening can use the runtime's instant stale-while-
// revalidate read above. Decisions that can publish or reconcile work cannot:
// getWithVersion reaches the server while online and explicitly reports an
// offline fallback, so those actions never accept a cached row as canonical.
// With `strict`, a read that cannot reach the server (offline, or a runtime
// without versioned reads) rejects, so null means the record is absent.
export async function loadFreshContributionRecord(recordId, { strict = false } = {}) {
  const id = typeof recordId === 'string' ? recordId.trim() : ''
  const readVersioned = versionedReader(window.mobius?.storage)
  if (!readVersioned) {
    if (strict) throw new Error('Contribution records cannot be read here')
    return null
  }
  for (const path of contributionRecordPaths(id)) {
    const loaded = await readVersioned(path, 'json')
    if (loaded?.offline && strict) throw new Error('Contribution records cannot be read offline')
    if (loaded?.offline) return null
    const record = loaded?.value
    if (record && typeof record === 'object' && record.id === id) {
      return { ...record, path }
    }
  }
  return null
}

export async function loadFreshContributionRecords(recordIds) {
  const ids = [...new Set((Array.isArray(recordIds) ? recordIds : [])
    .map((id) => typeof id === 'string' ? id.trim() : '')
    .filter((id) => RECORD_ID_RE.test(id)))]
  const records = await Promise.all(ids.map((id) => loadFreshContributionRecord(id)))
  return records.filter(Boolean)
}

// The listing's own stamp of a file: it changes whenever the file is written, so
// the same stamp is the same file. '' when the listing gave none (an older
// platform, a test double): such a file is never taken as unchanged.
export const listingStamp = entry => (entry?.modified_at && Number.isFinite(entry.size) ? `${entry.modified_at}|${entry.size}` : '')

// The file a shown record stands for.
export const ledgerPathOf = record => record.path || `${RECORD_PREFIX}${record.id}.json`
const fileNameOf = path => path.slice(RECORD_PREFIX.length)

const hasContent = entry => Object.prototype.hasOwnProperty.call(entry, 'content')
const recordPath = entry => entry.path || RECORD_PREFIX + entry.name
const recordFiles = entries => (entries || []).filter(entry => entry.type === 'file' && entry.name.endsWith('.json'))

async function listFolder(prefix, { includeContent }) {
  const storage = window.mobius.storage
  const options = includeContent ? { includeContent: true } : {}
  if (typeof storage.listWithStatus === 'function') return storage.listWithStatus(prefix, options)
  const entries = await storage.list(prefix, options)
  return { entries, complete: entries !== null && window.mobius.online !== false }
}

// A delivered body that is not a ledger record (an agent's stray scratch
// file, a list) is not a contribution at all. Skip it: counting it as
// omitted would mark every load partial, pin the feed to its cache, and
// show a permanent "Offline" note while the device is online.
// `path` rides along so subscriptions and the Dismiss CAS write address
// the actual file even if its name ever drifts from rec.id. It only
// reaches this app's own feed cache — dismissal writes start from a
// fresh server read, so the field never lands in the ledger files.
function ledgerRecordOf(entry, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !body.id) return null
  if (entry.name !== `${body.id}.json` && entry.name !== `${body.id}.record.json`) return null
  return { ...body, path: recordPath(entry) }
}

// What the ledger folder looked like when it was last read: one entry per record
// file with the listing's stamp, whether the record was current then, and its
// stack. A later visit trusts a settled record whose stamp has not moved, so the
// history it does not show is never read again. The record's own file status is
// what counts here, never a display status laid over it from GitHub.
function indexEntry(entry, record) {
  const stack = record ? stackMeta(record)?.id : undefined
  return { stamp: listingStamp(entry), current: isCurrentRecord(record), repo: repositoryName(record?.repo || record?.plan?.repo), at: recordTime(record), ...(stack ? { stack } : {}) }
}

// The repositories the owner has contributed to, however long ago, as { 'owner/name': when the last record moved (ms) }.
// The index remembers every record file, so this covers the settled history the desk never reads.
export function workedRepositories(index) {
  const worked = {}
  for (const { repo, at } of Object.values(index || {})) {
    if (repo) worked[repo] = Math.max(worked[repo] || 0, at || 0)
  }
  return worked
}

// Every record, bodies and all: the first visit, an older saved copy without an
// index, a runtime that cannot read one record fresh, and a screen that lists history.
// Current platforms page include-content listings at a bounded byte budget.
// Exceptional oversized entries stay isolated and are reported to the UI;
// this reader never falls back to an N+1 scan.
function readWholeLedger(entries, saved) {
  const records = []
  const omitted = []
  const index = {}
  const jsonEntries = recordFiles(entries)
  for (const entry of jsonEntries) {
    if (!hasContent(entry)) {
      omitted.push(recordPath(entry))
      continue
    }
    const record = ledgerRecordOf(entry, entry.content)
    if (record) records.push(record)
    index[entry.name] = indexEntry(entry, record)
  }
  return finishLedger({ records, omitted, index, jsonEntries, saved, wholeHistory: true })
}

// A complete directory snapshot proves membership, not that every body was read.
// Fill omitted members from the saved feed, but only when their exact filename is
// still present so a remote deletion cannot be resurrected.
function finishLedger({ records, omitted, index, jsonEntries, saved, wholeHistory = false }) {
  let assembled = records
  if (omitted.length > 0) {
    const presentNames = new Set(jsonEntries.map(entry => entry.name))
    const parsedIds = new Set(records.map(record => record.id))
    assembled = [
      ...records,
      ...(saved?.records || []).filter(record => record?.id && !parsedIds.has(record.id) && (
        presentNames.has(`${record.id}.json`)
        || presentNames.has(`${record.id}.record.json`)
      )),
    ]
  }
  ledgerIndex = index
  ledgerListed = true
  return { records: preferCanonicalLedgerRecords(assembled), fromCache: omitted.length > 0, omitted, wholeHistory, worked: workedRepositories(index) }
}

// Reads a few record files fresh from the server, a handful at a time. A file the
// server cannot give now (offline, a failed read) is `null`; one that is gone or
// empty is `undefined`.
async function readRecordBodies(readVersioned, entries) {
  const bodies = new Map()
  for (let from = 0; from < entries.length; from += BODY_READS_AT_ONCE) {
    await Promise.all(entries.slice(from, from + BODY_READS_AT_ONCE).map(async entry => {
      try {
        const loaded = await readVersioned(recordPath(entry), 'json')
        bodies.set(entry, loaded?.offline ? null : loaded?.value ?? undefined)
      } catch {
        bodies.set(entry, null)
      }
    }))
  }
  return bodies
}

// Reads these files into `found` ({ records, index, omitted }).
async function readInto(found, files, readVersioned) {
  const bodies = await readRecordBodies(readVersioned, files)
  for (const entry of files) {
    const body = bodies.get(entry)
    if (body === null) { found.omitted.push(recordPath(entry)); continue }
    // A file that read as gone or empty is not remembered: it may only have been caught between writes.
    if (body === undefined) continue
    const record = ledgerRecordOf(entry, body)
    if (record) found.records.push(record)
    found.index[entry.name] = indexEntry(entry, record)
  }
}

// Sorts the listed record files for the desk: bodies the listing carried are taken; a settled record whose stamp did
// not move comes from the saved feed (or, when the saved feed does not hold it, waits outside, unread); everything else
// (a current record, one written since, one this visit has no word on) is to be read fresh.
function sortLedgerFiles(jsonEntries, saved) {
  const savedByPath = new Map(saved.records.map(record => [record.path, record]))
  const sorted = { records: [], index: {}, toRead: [], settledOutside: [] }
  for (const entry of jsonEntries) {
    const known = saved.index[entry.name]
    if (hasContent(entry)) {
      const record = ledgerRecordOf(entry, entry.content)
      if (record) sorted.records.push(record)
      sorted.index[entry.name] = indexEntry(entry, record)
    } else if (known && !known.current && known.stamp && known.stamp === listingStamp(entry)) {
      sorted.index[entry.name] = known
      if (savedByPath.has(recordPath(entry))) sorted.records.push(savedByPath.get(recordPath(entry)))
      else sorted.settledOutside.push(entry)
    } else {
      sorted.toRead.push(entry)
    }
  }
  return sorted
}

// What the desk shows, with the least read: the listing says which files exist and which were written since the last
// visit, so only what the owner has open or just changed is read, however long the ledger has grown. Older settled
// history stays unread (the index says it is there) until a screen that lists history asks for it.
async function readDeskLedger(entries, saved, readVersioned) {
  const jsonEntries = recordFiles(entries)
  const { records, index, toRead, settledOutside } = sortLedgerFiles(jsonEntries, saved)
  const omitted = []
  await readInto({ records, index, omitted }, toRead, readVersioned)
  // Settled history joins the desk only when something shown needs it: a layer of a stack the desk shows, however old,
  // and the canonical file of a record shown from its legacy-named copy, which owns the record's lifecycle.
  const chains = new Set(records.map(record => stackMeta(record)?.id).filter(Boolean))
  const legacyIds = new Set(records.filter(record => record.path === `${RECORD_PREFIX}${record.id}.record.json`).map(record => record.id))
  const needed = settledOutside.filter(entry => chains.has(index[entry.name].stack) || legacyIds.has(entry.name.slice(0, -'.json'.length)))
  await readInto({ records, index, omitted }, needed, readVersioned)
  // With nothing left unread the desk set is the whole history, and no screen needs to ask for more.
  return finishLedger({ records, omitted, index, jsonEntries, saved, wholeHistory: needed.length === settledOutside.length })
}

async function readLedger({ history }) {
  const saved = await readSavedFeed()
  const readVersioned = versionedReader(window.mobius.storage)
  const desk = !history && saved?.index && readVersioned
  const listing = await listFolder(RECORD_PREFIX, { includeContent: !desk })
  if (listing?.complete !== true) {
    return { records: saved?.records ?? [], fromCache: true, omitted: [], worked: workedRepositories(saved?.index) }
  }
  const entries = listing.entries || []
  return desk ? readDeskLedger(entries, saved, readVersioned) : readWholeLedger(entries, saved)
}

// Visibility, focus, and mount can converge during the same app activation.
// They all want the same authoritative snapshot, so share that expensive
// enumeration while it is in flight rather than issuing parallel 100+ page
// scans. A settled read is never cached here: the next real refresh still
// reaches storage. `history: true` also reads the settled records the desk does
// not show (a screen that lists them asks); it is its own read.
const ledgerLoads = new Map()
export function loadLedger({ history = false } = {}) {
  if (!ledgerLoads.has(history)) {
    ledgerLoads.set(history, readLedger({ history }).finally(() => ledgerLoads.delete(history)))
  }
  return ledgerLoads.get(history)
}

// How many files one light look reads at most, the newest first; the others wait for the next look. A job that touches the whole
// history must not turn a look into a download of it.
const LOOK_READS = 24

// A light look at the ledger while the app is open: the names and stamps of the folder, and the bodies of just the files written since the app
// last read them (in the pass above or an earlier look). `shown` are the records on screen. Null when nothing moved, and when nothing can be
// said: before this visit's own first read, offline, an incomplete listing or a Möbius whose listing gives no stamps. Otherwise
//   changed     the records of the files that are new or were written again
//   gone        the paths that hold no record any more
//   whole       whether every file of the folder has now been read
//   remember()  called once the answer is shown: only then does the index take these stamps, so an answer that was dropped is read again. A file
//               that could not be read never gets its stamp and is tried again at the next look. Answers workedRepositories.
export async function lookAtLedger(shown = []) {
  const readVersioned = versionedReader(window.mobius.storage)
  if (!ledgerListed || !readVersioned) return null
  const listing = await listFolder(RECORD_PREFIX, { includeContent: false })
  if (listing?.complete !== true || listing.source === 'cache' || window.mobius.online === false) return null
  const files = recordFiles(listing.entries)
  if (files.length && !files.some(listingStamp)) return null
  const known = ledgerIndex
  const listed = new Set(files.map(entry => entry.name))
  const left = [...new Set([...Object.keys(known), ...shown.map(record => fileNameOf(ledgerPathOf(record)))])].filter(name => !listed.has(name))
  // A legacy-named copy counts again once the canonical file that stood for it is gone.
  const uncovered = new Set(left.map(name => name.replace(/\.json$/, '.record.json')))
  const moved = files.filter(entry => listingStamp(entry) && (known[entry.name]?.stamp !== listingStamp(entry) || uncovered.has(entry.name)))
  if (!moved.length && !left.length) return null

  const found = { records: [], index: {}, omitted: [] }
  const newestFirst = [...moved].sort((a, b) => b.modified_at.localeCompare(a.modified_at))
  await readInto(found, newestFirst.slice(0, LOOK_READS), readVersioned)
  // A stack that comes to the desk brings its settled layers, as in the pass above: they did not move, so they are read by name.
  const chains = new Set(found.records.filter(record => isCurrentRecord(record) && !known[fileNameOf(record.path)]?.current)
    .map(record => stackMeta(record)?.id).filter(Boolean))
  await readInto(found, files.filter(entry => chains.has(known[entry.name]?.stack) && !moved.includes(entry)), readVersioned)
  const read = Object.keys(found.index)
  if (!read.length && !left.length) return null

  const holding = new Set(found.records.map(record => record.path))
  const unread = new Set(found.omitted.map(fileNameOf))
  return {
    changed: found.records.filter(record => isCanonicalRecord(record) || !listed.has(`${record.id}.json`)),
    gone: [...left, ...read].map(name => RECORD_PREFIX + name).filter(path => !holding.has(path)),
    whole: moved.every(entry => entry.name in found.index),
    remember() {
      ledgerIndex = Object.fromEntries(Object.entries({ ...ledgerIndex, ...found.index }).filter(([name]) => !left.includes(name))
        .map(([name, entry]) => [name, unread.has(name) ? { ...entry, stamp: '' } : entry]))
      return workedRepositories(ledgerIndex)
    },
  }
}

// What the app shows by itself (an action's answer, one exact read) was not read under the stamp the index holds for its file: the next look
// reads that file once more, whatever its stamp says, so the file always has the last word.
export function forgetLedgerStamps(ids) {
  for (const name of ids.flatMap(contributionRecordPaths).map(fileNameOf)) {
    if (ledgerIndex?.[name]?.stamp) ledgerIndex = { ...ledgerIndex, [name]: { ...ledgerIndex[name], stamp: '' } }
  }
}

export async function cacheFeed(records) {
  const copy = { schema: FEED_SCHEMA, saved_at: undefined, records: buildFeedSnapshot(records), ...(ledgerIndex ? { index: ledgerIndex } : {}) }
  if (holds(FEED_CACHE, copy)) return
  try {
    await window.mobius.storage.set(FEED_CACHE, { ...copy, saved_at: new Date().toISOString() })
  } catch {
    // The cache only improves the next visit; never let it fail a load.
    held.delete(FEED_CACHE)
  }
}

function validSourceSnapshot(snapshot) {
  return snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)
    ? snapshot
    : null
}

export function normalizeSourceSnapshotCache(raw) {
  return validSourceSnapshot(raw?.snapshot)
}

export async function loadCachedSourceSnapshot() {
  try {
    const snapshot = normalizeSourceSnapshotCache(await window.mobius.storage.get(SOURCE_CACHE))
    if (snapshot) holds(SOURCE_CACHE, { ...snapshot, generated_at: undefined })
    return snapshot
  } catch {
    return null
  }
}

// Whether the copy holds the snapshot now. One that differs only in when the platform made it is not written again.
export async function cacheSourceSnapshot(snapshot) {
  if (!validSourceSnapshot(snapshot)) return false
  if (holds(SOURCE_CACHE, { ...snapshot, generated_at: undefined })) return true
  try {
    await window.mobius.storage.set(SOURCE_CACHE, { schema: 1, saved_at: new Date().toISOString(), snapshot })
    return true
  } catch {
    held.delete(SOURCE_CACHE)
    return false
  }
}

// The exact start the owner chose, frozen with its cycle so Send again
// resends that work and model unchanged instead of rebuilding today's choice.
// Bounded to the platform's scoped-start limits (G1 `AppChatStart`: a
// control-free `scope_label` of at most 120 characters, `model` at most 256,
// non-empty content), so a cycle is only ever saved for a start the
// platform can accept. Display text is shortened, never refused.
export const START_LIMITS = { title: 200, scopeLabel: 120, event: 80, model: 256, provider: 64, effort: 32 }
export function boundedStartText(value, max) {
  const text = String(value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return text.length <= max ? text : text.slice(0, max - 1).trimEnd() + '…'
}
// A named model and effort inside the platform's limits, or null when none is
// named or one value is too long to send.
export function boundedAgent(agent) {
  if (!agent?.provider || !agent?.model) return null
  const model = String(agent.model), provider = String(agent.provider), effort = agent.effort ? String(agent.effort) : ''
  if (model.length > START_LIMITS.model || provider.length > START_LIMITS.provider || effort.length > START_LIMITS.effort) return null
  return { provider, model, ...(effort ? { effort } : {}) }
}
export function freezeStartAction(action) {
  const title = boundedStartText(action?.title, START_LIMITS.title)
  if (!title || typeof action?.draft !== 'string' || !action.draft.trim()) return null
  const frozen = { title, draft: action.draft }
  for (const key of ['event', 'scopeLabel']) {
    const value = action[key] === undefined ? '' : boundedStartText(action[key], START_LIMITS[key])
    if (value) frozen[key] = value
  }
  if (Number.isSafeInteger(action.count)) frozen.count = action.count
  if (action.merge === true) frozen.merge = true
  if (action.agent?.provider && action.agent?.model) {
    const agent = boundedAgent(action.agent)
    if (!agent) return null
    frozen.agent = agent
  }
  return frozen
}

// One cycle of project work: its number k, its deterministic message id and
// the exact frozen start it delivers. `delivered` is display state only.
function normalizeCycle(raw) {
  if (!raw || !Number.isSafeInteger(raw.k) || raw.k < 1 || typeof raw.cid !== 'string' || !raw.cid) return null
  const action = freezeStartAction(raw.action)
  if (!action) return null
  return { k: raw.k, cid: raw.cid.slice(0, 200), action, title: action.title, event: action.event || '',
    started_at: typeof raw.started_at === 'string' ? raw.started_at : '', delivered: raw.delivered === true,
    ...(typeof raw.chat_id === 'string' && raw.chat_id ? { chat_id: raw.chat_id.slice(0, 128) } : {}),
    ...(raw.model_applied === true ? { model_applied: true } : {}), ...(raw.attempted === true ? { attempted: true } : {}),
    ...(raw.closed === true ? { closed: true } : {}) }
}
// The owner dismissed the project's current run (dismissProjectRun); a new cycle is written as a new record, so it never carries this over.
const dismissedOf = raw => (raw?.dismissed === true ? { dismissed: true } : {})
// Older records counted cycles as `seq`.
const cycleNumber = raw => Number.isSafeInteger(raw?.k) && raw.k >= 0 ? raw.k : Number.isSafeInteger(raw?.seq) && raw.seq >= 0 ? raw.seq : 0

export function normalizeCycleState(raw) {
  if (!raw || typeof raw !== 'object') return null
  const chatId = typeof raw.chat_id === 'string' ? raw.chat_id.trim() : ''
  if (!chatId) return null
  return {
    chat_id: chatId.slice(0, 128),
    started_at: typeof raw.started_at === 'string' ? raw.started_at : '',
    scope: typeof raw.scope === 'string' ? raw.scope.slice(0, 160) : '',
    ...(typeof raw.event === 'string' ? { event: raw.event.slice(0, 80) } : {}),
    ...(typeof raw.title === 'string' && raw.title.trim() ? { title: raw.title.slice(0, 240) } : {}),
    ...(Array.isArray(raw.history) ? { history: raw.history.map(item => normalizeCycleState({ ...item, history: undefined, cycle: undefined })).filter(Boolean) } : {}),
    ...(cycleNumber(raw) ? { k: cycleNumber(raw) } : {}),
    ...(normalizeCycle(raw.cycle) ? { cycle: normalizeCycle(raw.cycle) } : {}),
    ...dismissedOf(raw),
  }
}

// A project record whose current cycle is not yet confirmed in a
// conversation still carries that cycle, so it can be sent again.
function normalizeProjectRecord(raw) {
  const current = normalizeCycleState(raw)
  if (current) return current
  const cycle = normalizeCycle(raw?.cycle)
  return cycle ? { chat_id: '', k: cycleNumber(raw) || cycle.k, cycle, history: normalizeCycleState({ chat_id: '-', history: raw.history })?.history || [], ...dismissedOf(raw) } : null
}

const CYCLE_FOLDER = 'project-cycles/'

async function sha256(text) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

async function cycleKey(projectKey) {
  if (!projectKey) return CYCLE_STATE

  // Project identities contain `:` and may contain `/`, neither of which can
  // safely be used as one storage filename. URL-encoding is not a storage
  // encoding: the request path is decoded before the server validates it, so
  // `app%3A10` still arrives as the rejected `app:10`. A fixed-size digest is
  // collision-resistant, stays within filename limits, and uses only the
  // storage path's portable character set.
  return `${CYCLE_FOLDER}${await sha256(String(projectKey))}.json`
}

function legacyCycleKey(projectKey) {
  if (!projectKey || !/^[A-Za-z0-9._-]+$/.test(String(projectKey))) return null
  return `${CYCLE_FOLDER}${projectKey}.json`
}

async function migrateCycleState(key, legacy) {
  const storage = window.mobius.storage
  // A migration is a create-if-absent, not a last-write-wins update. A
  // project can mount in two panes while the first read is still in flight;
  // an unconditional copy could erase the shortcut created by the other
  // pane. The runtime's durable path owns the atomic precondition.
  if (
    typeof storage?.durableWrite === 'function'
    && typeof storage?.getWithVersion === 'function'
  ) {
    try {
      await storage.durableWrite(key, { schema: 1, ...legacy }, { ifNoneMatch: true })
      return normalizeCycleState(await storage.get(key)) || legacy
    } catch (error) {
      if (error?.code === 'conflict') {
        try {
          return normalizeCycleState(await storage.get(key)) || legacy
        } catch {
          return legacy
        }
      }
      return legacy
    }
  }
  // Older runtimes and the app's small test doubles do not expose CAS. Keep
  // the existing best-effort behavior there; failure must never hide the
  // legacy shortcut for this open.
  try {
    await storage.set(key, { schema: 1, ...legacy })
  } catch {
    // The old shortcut still opens this time; a later read can retry repair.
  }
  return legacy
}

export async function loadCycleState(projectKey) {
  try {
    const key = await cycleKey(projectKey)
    const raw = await window.mobius.storage.get(key)
    const current = normalizeProjectRecord(raw)
    if (current || !projectKey) return current

    // Older builds stored already-safe project identities directly. Preserve
    // only that provably same-identity form while moving it to the fixed
    // digest namespace; identities containing ':' or '/' never had a valid
    // legacy path. In particular, do not probe a digest of the former
    // `app:<row-id>` identity: the row may have been reused and the old state
    // carries no evidence that it belongs to this project.
    const legacyKey = legacyCycleKey(projectKey)
    if (!legacyKey) return null
    const legacy = normalizeCycleState(await window.mobius.storage.get(legacyKey))
    if (!legacy) return null
    return migrateCycleState(key, legacy)
  } catch {
    return null
  }
}

// The Desk asks for every project's cycle at once, and most projects have none: one listing of the folder answers them
// all, where a read per project asked the server once for each. Only a complete listing may say "none"; a failed one, a
// body it left out and an older shortcut still to move (legacyCycleKey) are read the per-project way.
export async function cycleStateReader() {
  const listing = await listFolder(CYCLE_FOLDER, { includeContent: true }).catch(() => null)
  if (listing?.complete !== true) return loadCycleState
  const saved = new Map((listing.entries || []).map(entry => [CYCLE_FOLDER + entry.name, entry]))
  return async projectKey => {
    const entry = saved.get(await cycleKey(projectKey))
    const record = entry && hasContent(entry) ? normalizeProjectRecord(entry.content) : null
    if (record) return record
    return entry || saved.has(legacyCycleKey(projectKey)) ? loadCycleState(projectKey) : null
  }
}

// Not called by the app (beginProjectCycle writes cycles): test/workspace.test.mjs seeds storage with it to prove
// project keys stay isolated and digested.
export async function saveCycleState(state, projectKey) {
  const normalized = normalizeCycleState(state)
  if (!normalized) return false
  try {
    await window.mobius.storage.set(await cycleKey(projectKey), {
      schema: 1,
      ...normalized,
    })
    return true
  } catch {
    return false
  }
}

// All of a project's agent work runs in ONE app-owned conversation, scoped
// `contribute-cycle:<project digest>`. The platform keeps at most one active
// conversation per scope, so a project can never have two owners. Cycle k is
// one message in it with the deterministic id `<scope>:k`. The platform
// de-duplicates that id per conversation, not per scope, so this record is
// consulted before every delivery: only its current, unconfirmed cycle is
// ever sent, and a retry stays bound to the conversation it went to.
export async function projectCycleScope(projectKey) {
  return `contribute-cycle:${(await cycleKey(projectKey)).replace(/^project-cycles\/|\.json$/g, '').slice(0, 32)}`
}

// Record cycle k = observed + 1 with its frozen start, before delivering it.
// A pane that observed an older k is refused, so two panes pressing Start on
// the same state record (and send) one cycle.
export async function beginProjectCycle(projectKey, action = {}, observedK = 0) {
  const storage = window.mobius?.storage
  if (!storage?.getWithVersion || !storage?.durableWrite) return { ok: false, error: 'Safe cycle starts are unavailable in this Möbius version.' }
  const frozen = freezeStartAction(action)
  if (!frozen) return { ok: false, error: 'This agent handoff is incomplete.' }
  try {
    const key = await cycleKey(projectKey)
    const scope = await projectCycleScope(projectKey)
    const { value, version, offline } = await storage.getWithVersion(key)
    if (offline) return { ok: false, error: 'Reconnect before starting new project work.' }
    const previous = normalizeProjectRecord(value)
    if (cycleNumber(value) !== observedK) return { ok: false, changed: true, error: 'Project work changed in another view. It is shown now; start again if you still need to.' }
    const k = observedK + 1
    const cycle = { k, cid: `${scope}:${k}`, action: frozen, started_at: new Date().toISOString(), delivered: false }
    const history = [...(previous?.history || [])]
    if (previous?.chat_id && previous.title) history.unshift({ chat_id: previous.chat_id, title: previous.title, event: previous.event, started_at: previous.started_at })
    const next = { schema: 4, scope, chat_id: previous?.chat_id || '', title: frozen.title, event: frozen.event || '', started_at: cycle.started_at, k, cycle, history: history.slice(0, 50) }
    const receipt = await storage.durableWrite(key, next, version ? { ifMatch: version } : { ifNoneMatch: true })
    if (receipt?.durability !== 'synced') return { ok: false, error: 'This start was not saved online. Sync before trying again.' }
    return { ok: true, scope, k, cid: cycle.cid, action: frozen }
  } catch {
    return { ok: false, error: 'Project work changed in another view or could not be saved. Sync and try again.' }
  }
}

// The authoritative current cycle, read online immediately before any
// delivery. Throws when it cannot be read online.
export async function loadCurrentCycle(projectKey) {
  const storage = window.mobius?.storage
  if (!storage?.getWithVersion) throw new Error('Safe cycle starts are unavailable in this Möbius version.')
  const { value, offline } = await storage.getWithVersion(await cycleKey(projectKey))
  if (offline) throw new Error('Reconnect before sending.')
  return { k: cycleNumber(value), cycle: normalizeCycle(value?.cycle), chat_id: typeof value?.chat_id === 'string' ? value.chat_id : '' }
}

// Update cycle k's own facts (the conversation it went to, whether its model
// was applied, whether it was delivered) only while k is still current.
export async function updateCurrentCycle(projectKey, k, cid, facts = {}) {
  const storage = window.mobius?.storage
  try {
    const key = await cycleKey(projectKey)
    const { value, version, offline } = await storage.getWithVersion(key)
    if (offline || !version || cycleNumber(value) !== k || value?.cycle?.cid !== cid) return false
    const cycle = { ...value.cycle }
    if (facts.chatId) cycle.chat_id = String(facts.chatId)
    if (facts.modelApplied) cycle.model_applied = true
    if (facts.delivered) cycle.delivered = true
    if (facts.attempted) cycle.attempted = true
    if (facts.closed) cycle.closed = true
    const next = { ...value, ...(facts.delivered && facts.chatId ? { chat_id: String(facts.chatId) } : {}), cycle }
    const receipt = await storage.durableWrite(key, next, { ifMatch: version })
    return receipt?.durability === 'synced'
  } catch { return false }
}

// The owner dismisses a project's run that stopped, failed or never started (the run region's DISMISS rows): one checked write that marks
// the record, so the Needs you row leaves and does not come back for that run. A start nobody confirmed is closed in the same write: dismissing
// it is giving it up, and the project must stop offering to send it again. `k` is the cycle the row was read from; a newer run is a new
// record and is left alone. True only when the write was confirmed online.
export async function dismissProjectRun(projectKey, k) {
  const storage = window.mobius?.storage
  if (!storage?.getWithVersion || !storage?.durableWrite) return false
  try {
    const key = await cycleKey(projectKey)
    const { value, version, offline } = await storage.getWithVersion(key)
    if (offline || !version || !value || cycleNumber(value) !== k) return false
    const unsent = value.cycle && !value.cycle.delivered && !value.cycle.closed
    const receipt = await storage.durableWrite(key, { ...value, dismissed: true, ...(unsent ? { cycle: { ...value.cycle, closed: true } } : {}) }, { ifMatch: version })
    return receipt?.durability === 'synced'
  } catch { return false }
}

const SETTINGS_FILE = 'settings.json'
const DEFAULT_APP_SETTINGS = Object.freeze({
  autopilot_default: true,
  submission_method: 'github',
  new_pr_stage: DEFAULT_STAGE,
})
// Older builds kept one app-wide agent model here. Each launch now carries its
// own model choice (none means the chat default), so these keys are retired.
// `review_agent` is not their return: it is only where a Review, Re-review or
// Fix window starts. That window still sends its own choice for its own run.
const RETIRED_SETTINGS = ['agent_provider', 'agent_model', 'agent_effort']

export function normalizeAppSettings(raw) {
  const kept = raw && typeof raw === 'object'
    ? Object.fromEntries(Object.entries(raw).filter(([key]) => !RETIRED_SETTINGS.includes(key)))
    : {}
  const { review_agent: savedAgent, ...others } = kept
  const reviewAgent = boundedAgent(savedAgent)
  return { ...DEFAULT_APP_SETTINGS, ...others, submission_method: 'github', new_pr_stage: stageOf(others.new_pr_stage), ...(reviewAgent ? { review_agent: reviewAgent } : {}) }
}

// App-level preferences (not per-contribution): publication and Autopilot.
// Missing/unreadable → defaults. Any explicit save writes the normalized copy,
// which drops the retired app-wide model keys.
export async function loadAppSettings() {
  try {
    const raw = await window.mobius.storage.get(SETTINGS_FILE)
    if (raw && typeof raw === 'object' && RETIRED_SETTINGS.some(key => key in raw)) await clearRetiredSettings()
    return rememberRead(normalizeAppSettings(raw))
  } catch {
    return rememberRead(normalizeAppSettings(null))
  }
}

// How a new pull request opens, for a chat card: a plain read that, unlike
// loadAppSettings, never cleans up the file or moves the base saves compare with.
export async function loadNewPrStage() {
  return stageOf((await window.mobius.storage.get(SETTINGS_FILE))?.new_pr_stage)
}

// Who computes the stored `status` word: the engine, or
// today's code beside the engine's notes (the default, "shadow").
export const lifecycleWriterOf = settings => (settings?.lifecycle_writer === 'engine' ? 'engine' : 'shadow')

// Remove the retired keys with a versioned compare-and-set on the copy read
// at that moment, never a blind write: a settings save that lands in between
// changes the version, and the retry keeps that newer value. Best effort; a
// later explicit save drops the keys anyway.
async function clearRetiredSettings(attempts = 3) {
  const storage = window.mobius.storage
  if (typeof storage?.getWithVersion !== 'function' || typeof storage?.durableWrite !== 'function') return
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const { value, version, offline } = await storage.getWithVersion(SETTINGS_FILE)
      if (offline || !version || !value || typeof value !== 'object' || !RETIRED_SETTINGS.some(key => key in value)) return
      const cleaned = Object.fromEntries(Object.entries(value).filter(([key]) => !RETIRED_SETTINGS.includes(key)))
      await storage.durableWrite(SETTINGS_FILE, cleaned, { ifMatch: version })
      return
    } catch (error) {
      if (error?.code !== 'conflict' && error?.status !== 412) return
    }
  }
}

// The settings the app last read, and that copy with every change a save has made since. A save is a change to what the caller read, so it is
// replayed on what the file holds when it is written, never laid over it: two saves built from one read keep each other's changes. A value
// that equals what was read, or what a save already wrote, is not a change of this save: a caller that builds from its own earlier save does
// not re-apply that change over a newer value another writer stored.
let loadedSettings = null
let writtenSettings = null
const rememberRead = settings => { writtenSettings = loadedSettings = settings; return settings }
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right)
const changedKeys = next => Object.keys({ ...loadedSettings, ...writtenSettings, ...next })
  .filter(key => !same(next[key], loadedSettings[key]) && !same(next[key], writtenSettings[key]))
function replayChanges(current, next, keys) {
  const kept = { ...current }
  for (const key of keys) {
    if (key in next) kept[key] = next[key]
    else delete kept[key]
  }
  return kept
}

// Change the settings file with a checked write, the pattern the records use: read
// the file and its version, apply `change`, write with If-Match, and on a 412 (a
// save from another view or the job landed in between) read again and apply the
// change to what is there now. Bounded; never a blind write. False when it could not
// be saved (offline, no versioned storage, or the file kept changing).
export async function updateAppSettings(change, attempts = 3) {
  const storage = window.mobius?.storage
  const readVersioned = versionedReader(storage)
  if (!readVersioned || typeof storage?.durableWrite !== 'function') return false
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const { value, version, offline } = await readVersioned(SETTINGS_FILE, 'json')
      if (offline) return false
      const next = change(normalizeAppSettings(value))
      await storage.durableWrite(SETTINGS_FILE, next, version ? { ifMatch: version } : { ifNoneMatch: true })
      return true
    } catch (error) {
      if (error?.code !== 'conflict' && error?.status !== 412) return false
    }
  }
  return false
}

// Save the settings the caller built from `loadAppSettings()`. Only what the caller changed
// is written, onto the file as it is now, so a save from another view is kept. Without a
// read of its own first (nothing to compare with) the whole object is the change. A saved change
// moves the comparison base, so the next save does not write it again.
export async function saveAppSettings(settings) {
  const next = settings || {}
  if (!loadedSettings) return updateAppSettings(() => next)
  const keys = changedKeys(next)
  const saved = await updateAppSettings(current => replayChanges(current, next, keys))
  if (saved) writtenSettings = replayChanges(writtenSettings, next, keys)
  return saved
}

// Saves one setting that its control shows the moment it is pressed. Presses are written in the order they were made, and only the last one
// answers: `saved`, and the `value` the control shows from then on, which is the last one known to be saved. An earlier press resolves to null.
export function settingSaver() {
  let known
  let unanswered = 0
  let line = Promise.resolve()
  return async function save({ shown, next, change }) {
    if (!unanswered) known = shown
    unanswered += 1
    line = line.then(() => updateAppSettings(change))
    const saved = await line
    if (saved) known = next
    unanswered -= 1
    return unanswered ? null : { saved, value: known }
  }
}

// The staged full diff sits beside its record as raw text. null = absent
// (a comment-only plan, or a v1 record) or unreadable — the card shows a
// quiet "no diff stored" either way. The runtime's instant read may still hold
// the diff of an earlier version: one that is not the plan's own is read again
// from the server, so a record that changed never shows the old files.
export async function loadFullDiff(rec) {
  const storage = window.mobius.storage
  const path = RECORD_PREFIX + rec.id + '.diff'
  try {
    const diff = await storage.getText(path)
    const readVersioned = versionedReader(storage)
    if (!readVersioned || !rec.plan?.diff_sha256 || (diff && await sha256(diff) === rec.plan.diff_sha256)) return diff
    const loaded = await readVersioned(path, 'text')
    return loaded?.offline ? diff : loaded?.value ?? null
  } catch {
    return null
  }
}

// Archive and restore are the SAME guarded status flip in opposite directions, so
// they share one CAS engine, and so does every other checked change to one record
// (`change` returns the record to write, or null when the record no longer allows
// it). The runtime's durableWrite({ifMatch}) and
// getWithVersion pairing is the same guarded path useDocument uses, so it
// keeps the mirror and subscribers coherent. A 412 means someone else (the
// agent claiming it, another tab) won the race: re-read once and retry only if
// the record still allows the change. There is intentionally no
// blind-write fallback: losing concurrency safety must never be an availability
// strategy.
//
// Outcomes: {ok: rec} flipped | {conflict: rec|null} changed under us |
// {gone: true} record vanished | {error: string} ('offline' when the
// network verdict says so).
export async function casWriteRecord({ rec, change }) {
  const path = rec.path || RECORD_PREFIX + rec.id + '.json'
  const s = window.mobius && window.mobius.storage
  // The versioned read is the other half of durableWrite({ifMatch}): without a
  // version there is nothing to match on, and there is deliberately no
  // blind-write fallback.
  const readVersioned = versionedReader(s)
  if (!s || typeof s.durableWrite !== 'function' || !readVersioned) {
    return { error: 'Safe storage updates are unavailable.' }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    let current = null
    let version = null
    try {
      const loaded = await readVersioned(path, 'json')
      // A copy the runtime gave because the server could not be reached is never the record to change.
      if (loaded.offline) return { error: 'offline' }
      current = loaded.value
      version = loaded.version
    } catch (err) {
      if (window.mobius && window.mobius.online === false) return { error: 'offline' }
      return { error: String((err && err.message) || err) }
    }
    if (!current || typeof current !== 'object') return { gone: true }
    const next = change(current)
    if (!next) return { conflict: current }
    if (!version) {
      return { error: 'Safe storage updates are unavailable.' }
    }
    try {
      await s.durableWrite(path, next, { ifMatch: version })
      return { ok: next }
    } catch (err) {
      if (err && (err.code === 'conflict' || err.status === 412)) continue // durableWrite's 412
      if (window.mobius && window.mobius.online === false) return { error: 'offline' }
      return { error: String((err && err.message) || err) }
    }
  }
  // Two straight 412s: the record keeps changing — treat as a conflict and
  // let the caller refresh the feed rather than fight for the write.
  return { conflict: null }
}

const flipStatus = (from, to) => current => (current.status === from
  ? { ...current, status: to, updated_at: new Date().toISOString() } : null)

const casFlipStatus = ({ rec, from, to }) => casWriteRecord({ rec, change: flipStatus(from, to) })

// Discard a prepared record. Who computes the stored status word follows the
// `lifecycle_writer` setting. Shadow, the default: the
// record is flipped to `abandoned`, exactly as before, so a prepared UPDATE
// still stops tracking its live PR. Engine: the engine decides. An update on a
// public PR is dropped and the PR returns to its public status with its url and
// number kept (DISCARD_UPDATE); work never sent is abandoned (DISCARD). Either
// way the `lifecycle` field and the status word it derives are stored in this one write.
export async function abandonPrepared({ appId, token, rec }) {
  const engine = lifecycleWriterOf(await loadAppSettings()) === 'engine'
  if (!engine) return casFlipStatus({ appId, token, rec, from: 'prepared', to: 'abandoned' })
  return casWriteRecord({ rec, change: current => {
    const next = discardRecord(current)
    return next && { ...next, updated_at: new Date().toISOString() }
  } })
}

// Settle a finished PR that waits on the owner (an update that can no longer go out, a merge that never landed): the owner's exit and what it
// derives (lifecycle-write.js `settleRecord`) go into the record as the file holds it now, in one checked write. A record that no longer
// holds that state, or an exit it does not accept, comes back as a conflict carrying the record.
export const settleHeld = ({ rec, exit, successor = '' }) => casWriteRecord({ rec, change: current => settleRecord(current, exit, { successor }) })

// Restore = the reverse: CAS-flip an `abandoned` record back to `prepared` so it
// returns to Ready for review (the plan, diff blob, and branch are untouched by
// the archive, so a restored record is fully reviewable/sendable again).
export async function restoreAbandoned({ appId, token, rec }) {
  return casFlipStatus({ appId, token, rec, from: 'abandoned', to: 'prepared' })
}

// Dismiss the "Looks already landed" hint on its own: a checked write of the
// hint and nothing else, so the status, the plan and the PR stay as they were.
// The job writes the hint (`null` is how it clears one), so a dismissal lasts
// until the job finds a reason to raise it again.
export async function clearReconciliationHint({ rec }) {
  return casWriteRecord({ rec, change: current => (current.reconciliation_hint
    ? { ...current, reconciliation_hint: null, updated_at: new Date().toISOString() } : null) })
}
