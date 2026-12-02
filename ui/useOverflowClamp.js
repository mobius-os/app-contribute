import { useEffect, useRef, useState } from 'react'
import { watchOverflow } from './watchOverflow.js'

// The state every "Show more" box shares: whether the clamped box holds more than it shows (measured while clamped and again when its
// width changes, so the control appears exactly when text is hidden) and whether the owner opened it. `content` re-measures when the
// text changes. Put `body` on the clamped box; show the toggle only when `canToggle`.
export function useOverflowClamp(content) {
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const body = useRef(null)
  useEffect(() => (!expanded && body.current ? watchOverflow(body.current, setOverflows) : undefined), [content, expanded])
  return { body, expanded, toggle: () => setExpanded(open => !open), canToggle: overflows || expanded }
}
