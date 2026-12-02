import { useState } from 'react'
import { setAutopilot } from '../api.js'
import { autopilotChoicesOffered, escalationChoices, followState, FOLLOW_MODE_WORDS, needsHuman } from '../autopilot.js'
import { timeAgo } from '../domain.js'
import { ChoicePicker, useChoicePicks } from './ChoicePicker.jsx'
import { ClampedText } from './ClampedText.jsx'
import { Icon } from './Icons.jsx'
import { Shine } from './Shine.jsx'

const NO_CHOICES = []
const CONTINUE_HELP = 'Autopilot goes back to watching this PR as it is now. It does not replay the old review. If a problem is still there on the current commit, it starts a fresh round.'
const STOP_HELP = 'Autopilot leaves this PR alone until you switch following on again.'
// What each way on says once it went through: a bold line, then what it means.
const DONE = {
  plain: ['Continued following', 'Autopilot is following again.'],
  choices: ['Continued following', 'Autopilot is following again, with your choices.'],
  stopped: ['Stopped following', 'Autopilot will leave this PR alone.'],
}

// A saved escalation (the follow-up agent stopped and handed the PR back) belongs on the PR page, not only on the saved card: why it stopped, when,
// and the two ways on, both through api.js setAutopilot (the platform also clears the flag on either). Continue following only lets autopilot watch the
// PR as it is now; nothing old is replayed. The note may quote a reviewer, so it is plain text, never markdown, and shown whole behind Show full message.
// When the agent handed back questions and this Möbius takes the answers (`capabilities.autopilot_choices`), the same picker as the Respond card asks
// them, and Continue with my choices carries the picks; Continue without choosing is the plain call. Without either, the card is the plain one.
export function PullEscalation({ record, appId, token, capabilities = null, readOnly = false }) {
  const [state, setState] = useState({ busy: '', done: '', error: '' })
  const asked = autopilotChoicesOffered(capabilities) ? escalationChoices(record) : null
  const picker = useChoicePicks(asked || NO_CHOICES)
  if (readOnly || !needsHuman(record)) return null
  async function change(action, enabled, picks = null) {
    setState({ busy: action, done: '', error: '' })
    const outcome = await setAutopilot({ appId, token, recordId: record.id, enabled, picks })
    setState({ busy: '', done: outcome.ok ? (enabled ? (picks ? 'choices' : 'plain') : 'stopped') : '', error: outcome.error || '' })
  }
  const busy = Boolean(state.busy)
  const stop = <button type="button" className={asked ? 'co-btn co-btn-quiet' : 'co-btn'} onClick={() => change('stop', false)} disabled={busy}>{state.busy === 'stop' ? <Shine>Working…</Shine> : 'Stop following'}</button>
  if (state.done) return <p className="co-pr-feedback-flag is-news" role="status"><Icon name="check" size={16} /><span className="co-flag-text"><b>{DONE[state.done][0]}</b><span>{DONE[state.done][1]}</span></span></p>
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
  </section>
}
