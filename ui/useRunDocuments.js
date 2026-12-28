import { useEffect, useRef, useState } from 'react'
import { collaborationRequest } from '../collaboration.js'
import { SYNC_POLICY } from '../refresh.js'
import { reviewReading } from '../review-reading.js'
import { useSyncHub } from './useReviewList.js'

// The list of review runs is the short one (collaboration.js loadReviewRuns): runs and items without their documents
// (the findings in full, what a review ran, a drafted verdict's text, each fix's files, the run's own instructions). A
// screen that shows those reads the one run: when it opens, and again when the list says the run changed. Until the first
// answer it holds (`reading`) instead of showing a cut copy of the findings or a verdict without its words. After that it
// keeps the last full copy on screen, also when a newer read fails or an action's own full answer is replaced by the short
// list again, but says it is not `current`, so the screen switches off what would decide on it. One thing it never keeps: a copy
// that says the agent is at work after a failed read, when the list says it is done. A read that failed is made again as often as
// the list of runs at work is read, while the app is shown, and at once by `retry`; one the platform refused only by `retry`. A run
// that is already full (an older Möbius, or an action's own answer) is shown as it is.
const samePull = (a, b) => String(a?.repo).toLowerCase() === String(b?.repo).toLowerCase() && a?.number === b?.number

const atWork = (run, item) => {
  const items = run.items || []
  return (item ? items.filter(candidate => samePull(candidate, item)) : items).some(candidate => reviewReading(run, candidate).turn === 'agent')
}
// The platform's own no (the run is gone, or not this account's) is final: only the owner asks again.
const isRefusal = error => [403, 404].includes(error?.status)

export function useRunDocuments({ token, appId, run, item = null }) {
  const hub = useSyncHub()
  const short = run?.summary_only === true
  // What the list says about the run: when this changes, the run did.
  const stamp = short ? JSON.stringify(run) : ''
  const [read, setRead] = useState({ id: '', stamp: '', run: null, missed: '', refused: false })
  const lastFull = useRef(null)
  if (run && !short) lastFull.current = run
  // The newest read is the one that counts: an older one that answers late says nothing.
  const newest = useRef(null)
  const ask = async () => {
    const mine = newest.current = {}
    const answer = await collaborationRequest(token, appId, `review-runs/${encodeURIComponent(run.id)}`).catch(error => ({ refused: isRefusal(error) }))
    if (newest.current !== mine) return
    if (answer?.run) setRead({ id: run.id, stamp, run: answer.run, missed: '', refused: false })
    else setRead(old => ({ ...(old.id === run.id ? old : { id: run.id, stamp: '', run: null }), missed: stamp, refused: !!answer?.refused }))
  }
  useEffect(() => {
    if (!short) return undefined
    void ask()
    return () => { newest.current = null }
  }, [short, stamp, token, appId])
  const missed = short && read.id === run.id && read.missed === stamp
  // A screen with two reviews has one button for both: only the one that could not be read is asked for again.
  const retry = () => { if (missed) void ask() }
  const repeats = missed && !read.refused
  useEffect(() => (hub && repeats ? hub.every(ask, SYNC_POLICY.runsLiveMs) : undefined), [hub, repeats, stamp, token, appId])
  if (!short) return { run, item, reading: false, failed: false, current: true, retry }
  const mine = read.id === run.id && read.run
  const full = mine || (lastFull.current?.id === run.id ? lastFull.current : null)
  if (!full || (missed && atWork(full, item) && !atWork(run, item))) return { run, item, reading: !missed, failed: missed, current: false, retry }
  return { run: full, item: item ? full.items?.find(candidate => samePull(candidate, item)) || item : null, reading: false, failed: false, current: !!mine && read.stamp === stamp, retry }
}
