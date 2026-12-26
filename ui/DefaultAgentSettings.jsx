import { AgentModelSettings } from './AgentModelSettings.jsx'
import { SettingNotSaved } from './SettingNotSaved.jsx'

// Where a Review, Re-review or Fix window starts. Each window still lets the
// owner pick another agent for that one run; this never changes a run by itself.
// With no agent saved the windows follow the Möbius background agent setting.
export function DefaultAgentSettings({ token, agent, notSaved = false, onChange }) {
  if (typeof onChange !== 'function') return null
  return <section className="co-settings-agent" aria-label="Agent for reviews and fixes">
    <h3>Agent for reviews and fixes</h3>
    <AgentModelSettings token={token} choice={agent} defaultHint="Your background agent setting" onChange={next => { onChange(next); return true }} />
    {notSaved ? <SettingNotSaved>The agent is still the one shown.</SettingNotSaved> : null}
  </section>
}
