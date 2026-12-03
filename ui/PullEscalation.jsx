import { useState } from 'react'
import { autopilotChoicesOffered, escalationChoices, followState, FOLLOW_MODE_WORDS, needsHuman, pauseClearsHandback } from '../autopilot.js'
import { timeAgo } from '../domain.js'
import { ChoicePicker, useChoicePicks } from './ChoicePicker.jsx'
import { ClampedText } from './ClampedText.jsx'
import { Icon } from './Icons.jsx'
import { Shine } from './Shine.jsx'

const NO_CHOICES = []
const CONTINUE_HELP = 'Autopilot goes back to watching this PR as it is now. It does not replay the old review. If a problem is still there on the current commit, it starts a fresh round.'
const STOP_HELP = 'Autopilot leaves this PR alone until you switch following on again.'
// The confirmation subtext after Stop on a Möbius that cannot clear the hand-back on pause: the choice took, and why the card stays.
const SAVED_STALE = 'Saved. The page catches up at the next sync.'
const STOP_KEPT_HELP = 'Autopilot leaves this PR alone. This Möbius keeps this card until it is updated or you continue following.'

// A saved escalation (the follow-up agent stopped and handed the PR back) belongs on the PR page, not only on the saved card: why it stopped, when,
// and the two ways on, both through `onSetAutopilot` (index.jsx: it reads the record again so the card goes and the Following line says how the PR
// stands; a card that kept the old record came back on the next visit). Continue following clears the hand-back on every platform; Stop following
// clears it only where Möbius advertises `autopilot_pause_clears_handback` (mobius-os/mobius#2371). Without that, Stop still pauses autopilot but the
// flag stays. The page re-reads the record and re-renders after any press, so the "stopped but the card is kept" state is read from the record itself
// (the grant paused while the hand-back stands) rather than kept in component state that a re-render would drop: the card then says the choice took and
// why it stays, instead of looking like Stop did nothing. Continue following only lets autopilot watch the PR as it is now; nothing old is replayed. The
// note may quote a reviewer, so it is plain text, never markdown, and shown whole behind Show full message.
// When the agent handed back questions and this Möbius takes the answers (`capabilities.autopilot_choices`), the same picker as the Respond card asks
// them, and Continue with my choices carries the picks; Continue without choosing is the plain call. Without either, the card is the plain one.
export function PullEscalation({ record, onSetAutopilot, capabilities = null, readOnly = false }) {
  const [state, setState] = useState({ busy: '', error: '', note: '' })
  const asked = autopilotChoicesOffered(capabilities) ? escalationChoices(record) : null
  const picker = useChoicePicks(asked || NO_CHOICES)
  if (readOnly || !needsHuman(record) || typeof onSetAutopilot !== 'function') return null
  const pauseClears = pauseClearsHandback(capabilities)
  // On an older Möbius (no `autopilot_pause_clears_handback`), Stop following pauses autopilot but leaves the hand-back flag, so the record comes back
  // with the grant paused while it still needs the owner. Say what happened and why the card stays, rather than showing the alarm card again unchanged.
  if (!pauseClears && followState(record)?.paused) return <p className="co-pr-feedback-flag is-news" role="status"><Icon name="check" size={16} /><span className="co-flag-text"><b>Stopped following</b><span>{STOP_KEPT_HELP}</span></span></p>
  async function change(action, enabled, picks = null) {
    setState({ busy: action, error: '', note: '' })
    const outcome = (await onSetAutopilot(record, enabled, picks ? { picks } : {})) || {}
    setState({ busy: '', error: outcome.error || '', note: outcome.stale ? SAVED_STALE : '' })
  }
  const busy = Boolean(state.busy)
  const stop = <button type="button" className={asked ? 'co-btn co-btn-quiet' : 'co-btn'} onClick={() => change('stop', false)} disabled={busy}>{state.busy === 'stop' ? <Shine>Working…</Shine> : 'Stop following'}</button>
  const mode = followState(record)?.mode
  const stoppedAt = timeAgo(record.attention?.detected_at)
  return <section className="co-pr-feedback-flag co-escalation is-blocker" aria-label="Autopilot stopped on this PR">
    <Icon name="feedback" size={16} />
    <span className="co-flag-text"><b>Autopilot stopped on this PR</b><span>{stoppedAt ? `Stopped ${stoppedAt} · it needs a decision from you` : 'It needs a decision from you'}</span></span>
    <ClampedText className="co-escalation-reason" text={record.attention?.message || 'It did not say why.'} />
    {asked ? <>
      <ChoicePicker choices={asked} picker={picker} disabled={busy} note={mode ? `Following: ${FOLLOW_MODE_WORDS[mode].toLowerCase()}` : ''}>
        <button type="button" className="co-btn" onClick={() => change('continue', true)} disabled={busy}>{state.busy === 'continue' ? <Shine>Working…</Shine> : 'Continue without choosing'}</button>
        <button type="button" className="co-btn co-btn-primary" onClick={() => change('choices', true, picker.picks)} disabled={busy || !picker.done}>{state.busy === 'choices' ? <Shine>Working…</Shine> : 'Continue with my choices'}</button>
        {stop}
      </ChoicePicker>
      <p className="co-escalation-help">{CONTINUE_HELP} {STOP_HELP}</p>
    </> : <div className="co-escalation-actions">
      <div className="co-escalation-act">
        <button type="button" className="co-btn co-btn-primary" onClick={() => change('continue', true)} disabled={busy}>{state.busy === 'continue' ? <Shine>Working…</Shine> : 'Continue following'}</button>
        <p className="co-escalation-help">{CONTINUE_HELP}</p>
      </div>
      <div className="co-escalation-act">{stop}<p className="co-escalation-help">{STOP_HELP}</p></div>
    </div>}
    {state.error ? <p className="co-escalation-error" role="alert">{state.error}</p> : null}
    {state.note ? <p className="co-escalation-help" role="status">{state.note}</p> : null}
  </section>
}
