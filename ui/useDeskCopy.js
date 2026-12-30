import { useEffect, useState } from 'react'
import { loadDeskCopy, saveDeskCopy } from '../desk-copy.js'
import { loadSavedFeedStamp } from '../storage.js'

// The copy is written once things have settled, not at every change of a list that moves while reads answer.
const SAVE_AFTER_MS = 1500

// The last-known copy of the desk (desk-copy.js, with the saved feed and the project snapshot): read once when the app
// opens. `saved` is null until it was looked for, then { copy, hasFeed, finished }; `onCopy(copy)` lets the app lay what the copy
// holds under anything a read has already answered.
export function useSavedDeskCopy({ enabled, onCopy }) {
  const [saved, setSaved] = useState(null)
  useEffect(() => {
    if (!enabled) return undefined
    let cancelled = false
    Promise.all([loadDeskCopy(), loadSavedFeedStamp()]).then(([{ copy, finished }, feed]) => {
      if (cancelled) return
      if (copy) onCopy(copy)
      setSaved({ copy, hasFeed: !!feed, finished })
    })
    return () => { cancelled = true }
  }, [enabled])
  return { saved, savedCopy: saved?.copy || null }
}

// What the next visit opens from: saved once the open has been synced, and again when a later read moved something
// (saveDeskCopy writes only what changed). Never from a failed update: its time is the older sync's.
export function useDeskCopySave({ enabled, syncedAt, failed, login, incoming, repositories, reviewRows, reviewPulls }) {
  useEffect(() => {
    if (!enabled || !syncedAt || failed || !login) return undefined
    const timer = setTimeout(() => { void saveDeskCopy({ login, syncedAt, incoming, repositories, reviewRows, reviewPulls }) }, SAVE_AFTER_MS)
    return () => clearTimeout(timer)
  }, [enabled, syncedAt, failed, login, incoming, repositories, reviewRows, reviewPulls])
}
