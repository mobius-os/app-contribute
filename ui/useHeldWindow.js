import { useEffect, useState } from 'react'

// How long an action may go without an outcome before its window can be closed over it.
const NO_OUTCOME_MS = 60000

// Möbius's Back never asks the window: it tells the newest place the app registered to go (index.jsx, ui/SourceMap.jsx), which would take the
// page away and the window with it. So a held window registers a place of its own above them. Back uses that one up and it is registered
// again; it goes when the window is let go.
function useBackHeld(held) {
  useEffect(() => {
    const nav = window.mobius?.nav
    if (!held || !nav?.open) return undefined
    let place = null
    const stay = () => { place = nav.open('contribute-held-window', { onBack: stay }) }
    stay()
    return () => place.close()
  }, [held])
}

// The window of an action under way is `held`: whatever asks it to close (Escape, a press outside, Back), it stays, because its outcome shows
// nowhere else. The request itself is never cut short (api.js fetchRead says why), so one that never answers must not hold the owner with
// it: after a minute the step is `overdue`, and the window says that nobody knows the outcome and lets go. An answer that comes later still
// reaches whoever asked. `step` names what is under way, '' while nothing is; each step has a minute of its own. While Möbius's own sheet
// asks the owner (`asking`) the window is held too, for as long as that takes: the sheet is the way out, and it always answers.
export function useHeldWindow(step, asking = false) {
  const [late, setLate] = useState('')
  useEffect(() => {
    if (!step) return undefined
    const timer = setTimeout(() => setLate(step), NO_OUTCOME_MS)
    return () => { clearTimeout(timer); setLate('') }
  }, [step])
  const overdue = !!step && late === step
  const held = asking || (!!step && !overdue)
  useBackHeld(held)
  return { held, overdue }
}
