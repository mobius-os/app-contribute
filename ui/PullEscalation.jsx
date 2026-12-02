import { useState } from 'react'
import { setAutopilot } from '../api.js'
import { autopilotChoicesOffered, escalationChoices, followState, FOLLOW_MODE_WORDS, needsHuman } from '../autopilot.js'
import { ChoicePicker, useChoicePicks } from './ChoicePicker.jsx'
import { Icon } from './Icons.jsx'
import { Shine } from './Shine.jsx'

const NO_CHOICES = []

// A saved escalation (the follow-up agent stopped and handed the PR back) belongs on the PR page, not
// only on the saved card: its reason, and Resume, the one existing way on (api.js setAutopilot, which
// also clears the flag). The reason may quote a reviewer, so it is shown as plain text, never markdown.
// When the agent handed back questions and this Möbius takes the answers (`capabilities.autopilot_choices`), the same picker as the
// Respond card asks them, and Continue with my choices resumes with the picks; Resume without choosing is today's call. Without either,
// the card is the plain one.
export function PullEscalation({ record, appId, token, capabilities = null, readOnly = false }) {
  const [state, setState] = useState({ busy: false, resumed: '', error: '' })
  const asked = autopilotChoicesOffered(capabilities) ? escalationChoices(record) : null
  const picker = useChoicePicks(asked || NO_CHOICES)
  if (readOnly || !needsHuman(record)) return null
  async function resume(picks = null) {
    setState({ busy: true, resumed: '', error: '' })
    const outcome = await setAutopilot({ appId, token, recordId: record.id, enabled: true, picks })
    setState({ busy: false, resumed: outcome.ok ? (picks ? 'choices' : 'plain') : '', error: outcome.error || '' })
  }
  if (state.resumed) return <p className="co-pr-feedback-flag is-news" role="status"><Icon name="check" size={16} /><span className="co-flag-text"><b>Resumed</b><span>{state.resumed === 'choices' ? 'The agent will pick this PR up again with your choices.' : 'The agent will pick this PR up again.'}</span></span></p>
  const mode = followState(record)?.mode
  return <section className="co-pr-feedback-flag co-escalation is-blocker" aria-label="The agent needs your decision">
    <Icon name="feedback" size={16} />
    <span className="co-flag-text"><b>The agent needs your decision</b><span>The follow-up agent stopped and handed this PR back to you.</span></span>
    <p className="co-escalation-reason">{record.attention?.message || 'It did not say why.'}</p>
    {asked ? <ChoicePicker choices={asked} picker={picker} disabled={state.busy} note={mode ? `Following: ${FOLLOW_MODE_WORDS[mode].toLowerCase()}` : ''}>
      <button type="button" className="co-btn" onClick={() => resume()} disabled={state.busy}>Resume without choosing</button>
      <button type="button" className="co-btn co-btn-primary" onClick={() => resume(picker.picks)} disabled={state.busy || !picker.done}>{state.busy ? <Shine>Resuming…</Shine> : 'Continue with my choices'}</button>
    </ChoicePicker>
      : <button type="button" className="co-btn" onClick={() => resume()} disabled={state.busy}>{state.busy ? <Shine>Resuming…</Shine> : 'Resume'}</button>}
    {state.error ? <p className="co-escalation-error" role="alert">{state.error}</p> : null}
  </section>
}
