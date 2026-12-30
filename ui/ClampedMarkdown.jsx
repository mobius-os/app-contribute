import { MarkdownView } from './MarkdownView.jsx'
import { useOverflowClamp } from './useOverflowClamp.js'

// Roughly ten text lines stay visible; anything longer waits behind Show
// more. Measured while clamped, and again when the width changes, so the
// control appears exactly when text is hidden.
export function ClampedMarkdown({ markdown }) {
  const { body, expanded, toggle, canToggle } = useOverflowClamp(markdown)
  return <>
    <div ref={body} className={'co-desc-body' + (expanded ? ' is-open' : canToggle ? ' is-cut' : '')}><MarkdownView markdown={markdown} /></div>
    {canToggle ? <button type="button" className="co-btn co-btn-quiet" onClick={toggle}>{expanded ? 'Show less' : 'Show more'}</button> : null}
  </>
}
