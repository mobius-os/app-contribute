// What an agent, the scheduled job or the platform wrote to the ledger while the app is open: how a light look at the folder (storage.js
// lookAtLedger) is laid over what is shown, and when a look may land at all. No React here; ui/useLedgerChanges.js puts it on the sync hub.
import { isAutopilotResponding } from './autopilot.js'
import { withStoredRecord } from './domain.js'
import { projectRunsLive } from './project-runs.js'
import { hasActiveReview } from './review-frame.js'
import { buildFeedSnapshot, forgetLedgerStamps, ledgerPathOf } from './storage.js'

// The hub's name for the looks (refresh.js).
export const LEDGER_CHANGES = 'ledgerChanges'

// The records shown with a look laid over them: the changed ones in their place, new ones after them, the gone ones out. Every other record keeps
// its object, and the list itself is given back when nothing on it changed. A settled record that is not shown yet joins only when it belongs
// to the desk's own set (`everything` is true once the whole history is shown), so a job that touches old history brings none of it back;
// one that settles while it is shown stays.
export function withLedgerChanges(records, { changed, gone }, { everything = false } = {}) {
  const stored = new Map(changed.map(record => [record.id, record]))
  const left = new Set(gone)
  const kept = records.map(record => (stored.has(record.id) ? withStoredRecord(record, stored.get(record.id)) : record)).filter(record => !left.has(ledgerPathOf(record)))
  const shown = new Set(records.map(record => record.id))
  const added = changed.filter(record => !shown.has(record.id))
  const desk = new Set(added.length && !everything ? buildFeedSnapshot([...kept, ...added]) : added)
  const next = [...kept, ...added.filter(record => desk.has(record))]
  return next.length === records.length && next.every((record, index) => record === records[index]) ? records : next
}

// The records a pass of the whole ledger read and did not show: it keeps what is on screen when both carry the same `updated_at` (domain.js
// reconcileLedgerSnapshot), as after a write that does not move it, and shows nothing at all when it had to leave a file out.
export function recordsNotShown(records, read) {
  const shown = new Map(records.map(record => [record.id, record]))
  return read.filter(record => withStoredRecord(shown.get(record.id), record) !== shown.get(record.id)).map(record => record.id)
}

// The prepared records of a look whose reviewed version is not the one on screen: no source check has been made for them yet.
export function uncheckedRecords(records, changed) {
  const heads = new Map(records.filter(record => record.status === 'prepared').map(record => [record.id, record.plan?.head_sha]))
  return changed.filter(record => record.status === 'prepared' && (!heads.has(record.id) || heads.get(record.id) !== record.plan?.head_sha)).map(record => record.id)
}

// The agent runs and the sends under way, as one string: '' when there are none. While there are any the looks come closer together, and a start
// or an end (the string changes) is looked at once.
const sending = record => ['submitting', 'landing'].includes(record.status) || !!record.readying || isAutopilotResponding(record)
export function workUnderWay({ projectRuns = [], chats = [], reviews = [], records = [] }) {
  return [...new Set([
    ...projectRuns.filter(run => projectRunsLive([run])).map(run => `run ${run.key} ${run.record?.k || ''}`),
    ...chats.map(chat => `chat ${String(chat.repo).toLowerCase()}#${chat.number}`),
    ...reviews.filter(run => hasActiveReview([run])).map(run => `review ${run.id}`),
    ...records.filter(sending).map(record => `send ${record.id}`),
  ])].sort().join('|')
}

// How long a pass of the whole ledger waits for a look that is already out.
const LANDING_MS = 1000

// The order between the looks and everything else that shows records, so the newest state is always the one on screen:
// - A look that began before something else was shown (an action's answer, an exact read) never lands; it is made again.
// - A pass of the whole ledger is alone: it gives a look already out a moment to land, and none begins while it runs. What the pass read counts
//   as seen, except the records it did not show: for those, and for a look asked for meanwhile, one is made as it ends.
// So whatever a look brings was read after all that is shown, and may replace it.
export function createLedgerLooks({ hub, shown, forget = forgetLedgerStamps }) {
  let passes = 0
  let asked = false
  let out = null
  return {
    take(look) {
      if (passes) return null
      const mine = look().finally(() => { if (out === mine) out = null })
      out = mine
      return mine
    },
    // Something happened that may have written to the ledger: look now, or as soon as the pass that runs is done.
    ask() {
      asked ||= passes > 0
      return hub.changed(LEDGER_CHANGES)
    },
    // Something else is being shown. `ids` names the records it shows; their files are read once more by the next look.
    outdated(ids = []) {
      forget(ids)
      if (!out) return
      hub.supersede(LEDGER_CHANGES)
      void hub.changed(LEDGER_CHANGES)
    },
    // `pass` answers the ledger it read (storage.js loadLedger), or nothing when it read none.
    async alone(pass) {
      passes += 1
      try {
        if (out) {
          await Promise.race([out.catch(() => {}), new Promise(resolve => setTimeout(resolve, LANDING_MS))])
          if (out) { hub.supersede(LEDGER_CHANGES); asked = true }
        }
        const ledger = await pass()
        const missing = ledger ? recordsNotShown(shown(), ledger.records) : []
        forget(missing)
        asked ||= missing.length > 0
        return ledger
      } finally {
        passes -= 1
        if (!passes && asked) { asked = false; void hub.changed(LEDGER_CHANGES) }
      }
    },
  }
}
