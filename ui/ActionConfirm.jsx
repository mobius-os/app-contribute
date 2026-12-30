import { useEffect, useId, useRef, useState } from 'react'
import { focusActionRegion } from './TaskPane.jsx'
import { Icon } from './Icons.jsx'
import { ReviewDialog } from './ReviewDialog.jsx'
import { WindowHead } from './WindowHead.jsx'
import { MarkdownView } from './MarkdownView.jsx'
import { NAMES } from '../names.js'
import { TickList } from './TickList.jsx'
import { PeopleList, useRecentPeople } from './PeopleList.jsx'
import { Shine, Words } from './Shine.jsx'
import { useHeldWindow } from './useHeldWindow.js'

const NO_ANSWER = 'No answer yet. It may have happened, or may still happen, so look at the pull request before you try again. You can close this window.'
const FACT_ICON = { ok: 'check', warn: 'info', bad: 'close' }

// The confirm sheet for one of the owner's own actions on a PR (Open for review,
// Merge; Request review may name several PRs in `pulls`): what it does, what GitHub shows right now, and two buttons: Cancel, the
// one way out, and the action. A finished action swaps both for Done.
// `copy` is the words (see action-copy.js; `says` shows text the action will post, `disabled` keeps the button off while it is not ready); `onConfirm` runs the action and
// returns the outcome the app's handlers already use ({ ok } | { alreadyHandled }
// | { pending, error } | { error }). A { pending } outcome may have happened on GitHub: the sheet
// first has the owner's view read GitHub again (`onUnconfirmed`, read-only), and its button stays
// off for good, so another attempt can only start from that fresh read.
// `viaShell`: Möbius confirms this action on its own sheet (owner-grant.js) before `onConfirm` sends anything. From the press until that
// sheet is answered this one is in the phase 'asking': the page is dimmed and held, with no window of its own (never two at once); `onConfirm` is given `onConfirmed` to call when
// the owner has confirmed, and only then does the sheet say it is at work; an action on several PRs is asked about once for each, and calls
// `onAsking` before every question, so that the time the owner takes is never counted as GitHub's. `onConfirm` may answer { cancelled } (the owner closed Möbius's
// sheet): nothing was sent, so the choices come back. `autoConfirm` (with `viaShell`): the one tap on the action already was the owner's
// press, so this sheet opens asking and runs `onConfirm` itself, and a cancel closes it. `onConfirm` also gets the ticked `people`
// and the text the sheet showed for them (`note`): what is sent is what was read, not a rebuild of it.
// `onRetry` reads again what the sheet could not show (`copy.isRetry`), in place of `onConfirm`: nothing is sent.
export function ActionConfirm({ pr, pulls = null, copy, onConfirm, onClose, onDone, onUnconfirmed, onRetry, viaShell = false, autoConfirm = false }) {
  const region = useRef(null)
  const titleId = useId()
  const [phase, setPhase] = useState(autoConfirm ? 'asking' : 'confirm')
  const [error, setError] = useState('')
  // An action with ways to do it (Merge: squash, merge commit, rebase) asks once, in the sheet. A way marked `current`
  // is how things already are (Follow): it is shown, and the button stays off while it is the one picked.
  const [picked, setPicked] = useState(copy.choices?.value || '')
  // An action that names people (Ask for approval, Ask for re-review) lists them with a tick each, and the sheet's words
  // follow the ticks: `copy.forPicked` words it for whoever is ticked, in the list's order.
  const [ticked, setTicked] = useState(() => (copy.people?.options || []).filter(option => option.ticked).map(option => option.key))
  const pickedPeople = (copy.people?.options || []).map(option => option.key).filter(key => ticked.includes(key))
  const live = copy.forPicked ? copy.forPicked(pickedPeople) : copy
  const [result, setResult] = useState(null)
  // A list of everyone in the repository (Request review) puts who was picked last first, and remembers this pick.
  const [recent, remember] = useRecentPeople()
  useEffect(() => { focusActionRegion(region.current); if (autoConfirm) void confirm() }, [])
  // Waiting for Möbius's sheet, writing, or reading GitHub back after a write that could not be confirmed.
  const working = phase === 'asking' || phase === 'working' || phase === 'checking'
  // Once the owner has said yes the window stops asking and says what is happening ("Merging #9 into main").
  const atWork = phase === 'working' || phase === 'checking'
  const { held, overdue } = useHeldWindow(atWork ? phase : '', phase === 'asking')
  const close = () => { if (!held) onClose() }
  async function confirm() {
    setPhase(viaShell ? 'asking' : 'working'); setError('')
    let outcome
    // A handler that throws never said whether the write reached GitHub.
    try { outcome = await onConfirm({ choice: picked, people: pickedPeople, note: live.says?.markdown, onAsking: () => setPhase('asking'), onConfirmed: () => setPhase('working') }) } catch { outcome = { pending: true, error: 'Lost contact with GitHub. Check the PR before trying again.' } }
    if (outcome?.cancelled) { setPhase('confirm'); if (autoConfirm) onClose(); return }
    if (outcome?.ok || outcome?.alreadyHandled) { if (copy.people?.anyone && outcome.ok) remember(pickedPeople); setResult(outcome); setPhase('done'); onDone?.(outcome); return }
    setError(outcome?.error || 'Could not complete this. Nothing changed.')
    if (!outcome?.pending) { setPhase('confirm'); return }
    // An unconfirmed result is read back, never repeated from here.
    setPhase('checking')
    try { await onUnconfirmed?.() } catch { /* the view shows its own read error */ }
    setPhase('unconfirmed')
  }
  const done = phase === 'done'
  // Möbius's sheet is the owner's view of what happens; until this action has an outcome this one shows only a line.
  const lineOnly = viaShell && phase === 'working'
  // A result that could not be confirmed says so in words of its own while it is checked.
  const noAnswer = overdue && phase === 'working' ? <p className="co-rw-note" role="status">{NO_ANSWER}</p> : null
  const finished = typeof live.done === 'function' ? live.done(result) : live.done
  const selected = copy.choices?.options.find(option => option.key === picked)
  // Möbius's own sheet is the one window while it asks. The press shows at once (the page is read again first), and nothing else can be started under it.
  if (phase === 'asking') return <ReviewDialog key="asking" bare label={NAMES.askingMobius} onClose={close}><p role="status"><Shine>{NAMES.askingMobius}</Shine></p></ReviewDialog>
  return <ReviewDialog onClose={close}><section ref={region} tabIndex={-1} className="co-review-window" aria-labelledby={titleId}>
    <WindowHead title={done ? finished.title : atWork && live.workingTitle ? live.workingTitle : live.title} titleId={titleId} pulls={pulls || [pr]} done={done} />
    {done ? <div className="co-rw-body"><p className="co-rw-result" role="status"><Words text={finished.text} /></p>{/^https:\/\//.test(finished.link?.href || '') ? <a className="co-btn co-btn-quiet" href={finished.link.href} target="_blank" rel="noopener noreferrer">{finished.link.label}</a> : null}</div> : lineOnly ? <div className="co-rw-body"><p className="co-rw-status" role="status"><Shine>{live.working}</Shine></p>{noAnswer}</div> : <div className="co-rw-body">
      {live.facts.length ? <ul className="co-rw-facts">{live.facts.map(fact => <li key={fact.text} className={'is-' + fact.tone}><Icon name={FACT_ICON[fact.tone]} size={18} /><span>{fact.working ? <Shine>{fact.text}</Shine> : fact.text}</span></li>)}</ul> : null}
      {copy.people ? <>
        <h4 className="co-rw-label">{copy.people.label}</h4>
        {copy.people.anyone ? <PeopleList many people={copy.people.options.map(option => ({ login: option.key, detail: option.detail }))} recent={recent} picked={ticked} disabled={working}
          onPick={(key, checked) => setTicked(old => (checked ? [...old, key] : old.filter(item => item !== key)))} />
        : <TickList label={copy.people.label} disabled={working} items={copy.people.options.map(option => ({ key: option.key, label: option.label, detail: option.detail, checked: ticked.includes(option.key) }))}
          onToggle={(key, checked) => setTicked(old => (checked ? [...old, key] : old.filter(item => item !== key)))} />}
      </> : null}
      {live.says ? <details className="co-task-details" open><summary>{live.says.label}</summary><MarkdownView markdown={live.says.markdown} /></details> : null}
      {copy.choices ? <>
        <h4 className="co-rw-label">{copy.choices.label}</h4>
        <div className="co-rw-rungs" role="radiogroup" aria-label={copy.choices.label}>
          {copy.choices.options.map(option => <button key={option.key} type="button" role="radio" aria-checked={picked === option.key} disabled={working}
            className={'co-rw-rung' + (picked === option.key ? ' is-on' : '')} onClick={() => setPicked(option.key)}>
            <i aria-hidden="true" /><span><strong>{option.label}</strong><small>{option.detail}</small></span>
          </button>)}
        </div>
      </> : null}
      {error ? <p className="co-run-error" role="alert">{error}</p> : null}
      {noAnswer}
    </div>}
    {lineOnly && !overdue ? null : <footer className="co-rw-foot">
      {!done && !lineOnly && live.footnote ? <p>{live.footnote}</p> : null}
      <div className="co-rw-actions">
        {done
          ? <button type="button" className="co-btn co-btn-primary" onClick={onClose}>Done</button>
          : <>
            <button type="button" className="co-btn" disabled={held} onClick={close}>{phase === 'unconfirmed' || overdue ? 'Close' : NAMES.cancel}</button>
            {lineOnly ? null : <button type="button" className="co-btn co-btn-primary" disabled={working || phase === 'unconfirmed' || live.disabled === true || selected?.current === true} aria-busy={working} onClick={live.isRetry ? onRetry : confirm}>{phase === 'checking' ? <Shine>Checking GitHub…</Shine> : working ? <Shine>{live.working}</Shine> : selected?.action || live.confirm}</button>}
          </>}
      </div>
    </footer>}
  </section></ReviewDialog>
}
