import { useEffect, useState } from 'react'

// How long an action may go without an outcome before its window can be closed over it.
const NO_OUTCOME_MS = 60000

// The window of an action under way is `held`: whatever asks it to close (Escape, a press outside, Back), it stays, because its outcome shows
// nowhere else. The request itself is never cut short (api.js fetchRead says why), so one that never answers must not hold the owner with
// it: after a minute the step is `overdue`, and the window says that nobody knows the outcome and lets go. An answer that comes later still
// reaches whoever asked. `step` names what is under way, '' while nothing is; each step has a minute of its own.
export function useHeldWindow(step) {
  const [late, setLate] = useState('')
  useEffect(() => {
    if (!step) return undefined
    const timer = setTimeout(() => setLate(step), NO_OUTCOME_MS)
    return () => { clearTimeout(timer); setLate('') }
  }, [step])
  const overdue = !!step && late === step
  return { held: !!step && !overdue, overdue }
}
