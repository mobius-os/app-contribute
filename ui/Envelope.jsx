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

// In place of "there is nothing": what would be listed could not be read, so nobody knows.
export const UNREAD = { icon: 'cycle', title: 'GitHub did not answer', hint: 'What belongs here could not be read. Sync to try again.' }
export const Note = ({ children }) => <p className="co-pr-note" role="status">{children}</p>
// How whole the list of recent merges is (useRecentMerges), under any view that shows it.
export const MergesNote = ({ failed, cut, rows }) => (failed ? <Note>{rows.length ? 'Some of what merged' : 'What merged'} could not be read. Sync to try again.</Note> : cut ? <Note>More merged than fits here; the latest are listed.</Note> : null)
export const UnreadRepositoriesNote = ({ count }) => (count ? <Note>{count === 1 ? 'One repository' : `${count} repositories`} could not be read. Sync to try again.</Note> : null)

export function EmptyView({ icon = 'check', title, hint }) {
  return <div className="co-stage-empty"><Icon name={icon} size={20} /><strong>{title}</strong>{hint ? <span>{hint}</span> : null}</div>
}
