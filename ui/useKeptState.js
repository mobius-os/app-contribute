import { useCallback, useRef, useState } from 'react'
import { sameValue } from '../pull-store.js'

// State a poll writes: an answer that says what is already held keeps the value held, so nothing is drawn again and nothing that is
// worked out from it once (a PR's decision, pr-standing.js) is worked out again. Answers [value, keep, held]: `held.current` is the value
// as last kept, for a reader that cannot wait for the next render.
export function useKeptState(initial) {
  const held = useRef(initial)
  const [value, setValue] = useState(initial)
  const keep = useCallback(next => {
    if (sameValue(held.current, next)) return
    held.current = next
    setValue(next)
  }, [])
  return [value, keep, held]
}
