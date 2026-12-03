import { useOverflowClamp } from './useOverflowClamp.js'

// Plain text (never markdown: it may quote a reviewer), cut to a few lines behind a Show full message button that appears only
// when text is hidden. The whole text stays in the page, so Find in page and screen readers still reach it.
export function ClampedText({ text, className = '' }) {
  const { body, expanded, toggle, canToggle } = useOverflowClamp(text)
  return <>
    <p ref={body} className={`co-clamped-text${expanded ? ' is-open' : ''} ${className}`}>{text}</p>
    {canToggle ? <button type="button" className="co-btn co-btn-quiet co-clamped-toggle" aria-expanded={expanded} onClick={toggle}>{expanded ? 'Show less' : 'Show full message'}</button> : null}
  </>
}
