import { useEffect, useState } from 'react'
import { searchStep } from '../feedback-flag.js'

function bringIntoView(page, id) {
  const comment = page?.querySelector(`[data-comment="${CSS.escape(String(id))}"]`)
  comment?.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  comment?.focus({ preventScroll: true })
}

// Read review: opens the comments (`openPage`) and brings the one the status box speaks of into view and focus, looking page by page
// (feedback-flag.js searchStep). `page` is a ref to anything on the page; `items` is null until the comments on the screen are read. Leaving the
// comments ends it.
export function useReadFeedback({ page, who, reference, onComments, items, number, hasMore, openPage }) {
  const [look, setLook] = useState(null)
  useEffect(() => {
    if (!look) return
    if (!onComments) { setLook(null); return }
    if (!items) return
    const step = searchStep(look, { items, number, hasMore })
    setLook(step.look || null)
    if (step.go) openPage(step.go)
    else if (step.show !== null) bringIntoView(page.current?.closest('.co-pr-detail'), step.show)
  }, [look, onComments, items, number, hasMore])
  return () => { openPage(1); setLook({ who, reference }) }
}
