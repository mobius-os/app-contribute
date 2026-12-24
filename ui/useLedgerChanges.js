import { useEffect, useMemo, useRef } from 'react'
import { SYNC_POLICY } from '../refresh.js'
import { LEDGER_CHANGES, uncheckedRecords, withLedgerChanges, workUnderWay } from '../ledger-changes.js'
import { cacheFeed, lookAtLedger } from '../storage.js'

// Records an agent, the scheduled job or the platform writes while the app is open appear by themselves: a light look at the ledger folder
// (names and stamps, then only the files that moved), read by the sync hub like the other platform reads. Every 10 s while an agent run or a send
// is under way, every 30 s otherwise, once more when the frame is shown again and when such a run or send starts or ends. Never GitHub: the pass
// that reads everything stays with Sync (index.jsx). `looks` (ledger-changes.js createLedgerLooks) keeps the two, and the owner's actions, in order.
export function useLedgerChanges({ hub, looks, enabled, records, recordsRef, replaceFeed, historyComplete, refreshReviewStatus, onRead, projectRuns, chats, reviews }) {
  const working = useMemo(() => (enabled ? workUnderWay({ projectRuns, chats, reviews, records }) : ''), [enabled, projectRuns, chats, reviews, records])
  const latest = useRef(null)
  latest.current = { working, historyComplete, refreshReviewStatus, onRead }
  useEffect(() => {
    if (!enabled) return undefined
    const stop = hub.fact(LEDGER_CHANGES, {
      read: () => looks.take(async () => {
        const found = await lookAtLedger(recordsRef.current)
        // A prepared record comes with its source check, one question for all of them, so its card is right from the start and never says it
        // needs a review it already has.
        if (found?.changed.some(record => record.status === 'prepared')) await latest.current.refreshReviewStatus({ unchecked: uncheckedRecords(recordsRef.current, found.changed) })
        return found
      }),
      apply: found => {
        if (!found) return
        const worked = found.remember()
        const next = withLedgerChanges(recordsRef.current, found, { everything: latest.current.historyComplete })
        // The saved feed follows even when nothing on screen changed: its index holds the new stamps, so the next open does not read these files again.
        if (next === recordsRef.current) void cacheFeed(next)
        else replaceFeed(next)
        latest.current.onRead({ worked, whole: found.whole })
      },
      failed: () => {},
      every: { live: SYNC_POLICY.runsLiveMs, idle: SYNC_POLICY.runsIdleMs },
      live: () => !!latest.current.working,
    })
    // Starts the cadence. The open's own pass runs now, so this reads nothing: what that pass reads is what the first look compares with.
    void hub.changed(LEDGER_CHANGES)
    return stop
  }, [hub, looks, enabled, recordsRef, replaceFeed])
  const known = useRef('')
  useEffect(() => {
    if (!enabled || known.current === working) return
    known.current = working
    void looks.ask()
  }, [looks, enabled, working])
}
