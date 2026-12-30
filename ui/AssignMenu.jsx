import { useEffect, useRef, useState } from 'react'
import { assignPulls, liveSelection, loadPeople, prKey } from '../collaboration.js'
import { sameLogin } from '../domain.js'
import { NAMES } from '../names.js'
import { PeopleList, useRecentPeople } from './PeopleList.jsx'
import { ReviewDialog } from './ReviewDialog.jsx'
import { Shine } from './Shine.jsx'
import { Skeleton } from './Skeleton.jsx'
import { useDismissableMenu } from './useDismissableMenu.js'
import { useKeepOnScreen } from './useKeepOnScreen.js'
import { usePhoneSheet } from './usePhoneSheet.js'

function AssignPopup({ pulls, token, appId, store, ownLogin, shellConfirm, onAssigned, onStale, onClose, popup }) {
  const [list, setList] = useState({ people: [], mayAssign: false, next: 1, loading: true })
  const [recent, remember] = useRecentPeople()
  const [outcomes, setOutcomes] = useState([])
  const [busy, setBusy] = useState(false)
  // What went wrong, and whether it was reading the people: only then does Try again read them again.
  const [error, setError] = useState(null)
  const pending = pulls.filter(item => !outcomes.some(result => result.ok && result.key === prKey(item)))
  // On from the page the list stops at: the first read, the next one of a very large repository, or one that failed.
  async function load() {
    setError(null); setList(old => ({ ...old, loading: true }))
    try {
      const read = await loadPeople(token, appId, pulls[0].repository.nameWithOwner, list.next)
      setList(old => ({ ...read, people: [...old.people, ...read.people], loading: false }))
    } catch (failure) { setError({ text: failure.message, reading: true }); setList(old => ({ ...old, loading: false })) }
  }
  useEffect(() => { void load() }, [])
  // The search is where a typed name goes; on a phone it would bring the keyboard over the list, so there it waits for a tap.
  useEffect(() => { if (!list.loading && window.matchMedia('(hover:hover)').matches) popup.current?.querySelector('input[type=search]')?.focus() }, [list.loading])
  async function assign(login) {
    if (busy) return
    setBusy(true); setError(null)
    try {
      // The PRs are read as GitHub has them now, not from the list's last-known copy: one that changed is not assigned.
      await liveSelection(token, pending, store)
      const results = await assignPulls(token, appId, pending, login, { shellConfirm })
      setOutcomes(old => [...old.filter(item => !results.some(result => result.key === item.key)), ...results])
      if (results.some(result => result.ok)) remember([login])
      onAssigned(login, pending.filter(item => results.some(result => result.ok && result.key === prKey(item))))
      if (results.every(result => result.ok)) onClose()
    } catch (failure) {
      setError({ text: failure.message })
      if (failure.code === 'changed') onStale()
    } finally { setBusy(false) }
  }
  // A pick that failed leaves the list as it is: the next one reads the PR again.
  function pickAgain() { setError(null); popup.current?.focus() }
  const everyoneOn = pulls.length === 1 ? (pulls[0].assignees?.nodes || []).map(user => user.login) : []
  const done = outcomes.filter(result => result.ok).length
  return <div ref={popup} tabIndex={-1} className="co-agent-menu-list co-pr-assignment" role="dialog" aria-label={pulls.length === 1 ? `Assign PR ${pulls[0].number}` : `Assign ${pulls.length} PRs`}>
    {list.loading ? <Skeleton rows={3} label="Loading people" /> : null}
    {list.people.length ? <PeopleList people={list.people} recent={recent} own={ownLogin} picked={everyoneOn} disabled={busy || !list.mayAssign} labelOf={login => (sameLogin(login, ownLogin) ? 'Assign to me' : `Assign to ${login}`)} onPick={assign} /> : null}
    {list.next > 0 && list.people.length > 0 && !list.loading && !error ? <p className="co-person-none">The first {list.people.length} people are listed. <button type="button" className="co-btn co-btn-quiet" disabled={busy} onClick={load}>Load more people</button></p> : null}
    {!list.loading && !list.people.length && !error ? <p className="co-person-none">Nobody can be assigned here.</p> : null}
    {busy ? <p className="co-person-none" role="status"><Shine>Assigning…</Shine></p> : null}
    {outcomes.filter(result => !result.ok).map(result => <p key={result.key} role="alert" className="co-run-error">{result.key}: {result.error}</p>)}
    {done ? <p className="co-person-none" role="status">{done} assigned. Only remaining PRs will be retried.</p> : null}
    {error ? <div className="co-alert" role="alert"><p className="co-alert-text">{error.text}</p><button type="button" className="co-btn" disabled={busy} onClick={error.reading ? load : pickAgain}>{NAMES.tryAgain}</button></div> : null}
    <button type="button" className="co-btn co-agent-menu-cancel" onClick={onClose}>{NAMES.cancel}</button>
  </div>
}

// Assign: the button and the list of people that drops from it, on a phone a sheet from the bottom edge. A pick assigns that person (Möbius
// asks first where it confirms). `button` is what the trigger looks like: { className, ... } props and its `children`.
export function AssignMenu({ pulls, disabled = false, align = 'end', button, onOpenChange, ...people }) {
  const [open, setOpen] = useState(false)
  const sheet = usePhoneSheet()
  const root = useRef(null)
  const popup = useRef(null)
  useDismissableMenu(root, open && !sheet, setOpen)
  useKeepOnScreen(popup, open && !sheet)
  useEffect(() => { if (open) onOpenChange?.(true); return open ? () => onOpenChange?.(false) : undefined }, [open])
  function close() {
    setOpen(false)
    if (!sheet) root.current?.querySelector('button')?.focus({ preventScroll: true })
  }
  const list = open ? <AssignPopup {...people} pulls={pulls} popup={popup} onClose={close} /> : null
  return <div className={`co-agent-menu is-align-${align}`} ref={root}>
    <button type="button" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} {...button} onClick={() => setOpen(value => !value)} />
    {open && sheet ? <ReviewDialog label="Assign" onClose={close}>{list}</ReviewDialog> : list}
  </div>
}
