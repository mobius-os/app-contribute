import { useState } from 'react'
import { Icon } from './Icons.jsx'

// One section of the Inbox: what you do next, and the PRs waiting for it. A long one shows its first rows and the way to the rest; `isQuiet` is a
// section no badge counts, folded until it is opened.
const ROWS_AT_FIRST = 8
export function StepSection({ label, count, isQuiet = false, children }) {
  const [open, setOpen] = useState(!isQuiet)
  const [all, setAll] = useState(false)
  const rows = Array.isArray(children) ? children : [children]
  const rest = rows.length - ROWS_AT_FIRST
  return <section className={'co-envelope co-step' + (isQuiet ? ' is-quiet' : '')} aria-label={label}>
    <h3><button type="button" className="co-step-head" aria-expanded={open} onClick={() => setOpen(!open)}><span>{label}</span><b>{count}</b><Icon name="chevron" size={16} /></button></h3>
    {open ? <div className="co-envelope-body">
      {all ? rows : rows.slice(0, ROWS_AT_FIRST)}
      {rest > 0 ? <button type="button" className="co-btn co-btn-quiet co-step-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${rest} more`}</button> : null}
    </div> : null}
  </section>
}

// Rows of a list that needs no heading of its own.
export const RowList = ({ label, children }) => <section className="co-envelope co-row-list" aria-label={label}><div className="co-envelope-body">{children}</div></section>

export function EmptyView({ icon = 'check', title, hint }) {
  return <div className="co-stage-empty"><Icon name={icon} size={20} /><strong>{title}</strong>{hint ? <span>{hint}</span> : null}</div>
}
