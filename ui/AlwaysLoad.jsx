import { useId, useState } from 'react'
import { NAMES } from '../names.js'
import { Icon } from './Icons.jsx'
import { ConfirmWindow } from './ConfirmWindow.jsx'

// The owner's button for one repository: its pull requests are read in the background and kept up to date, so they are
// there when it is opened. A preference of this workspace; it changes nothing the repository allows (repositories.js).
// The label says whether it is on, and a press asks in a small window what it does before it switches (the shared window,
// like Withdraw and Discard). The eye gets the state from more than colour: green, a solid edge and the turning arrows
// while on; grey, a dashed edge and the arrows struck through while off.
const WHAT_IT_DOES = 'Contribute reads this repository’s pull requests in the background, so the list is up to date when you open it. Nothing on GitHub changes.'
const QUESTION = {
  on: { title: 'Auto-sync is on', keep: 'Keep on', confirm: 'Turn off', working: 'Turning off…' },
  off: { title: 'Auto-sync is off', keep: 'Not now', confirm: 'Turn on', working: 'Turning on…' },
}

export function AlwaysLoad({ repo, pinned, onChange }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const hint = useId()
  async function change() {
    setBusy(true); setFailed(false)
    try { await onChange(repo, !pinned) } catch { setFailed(true) } finally { setBusy(false); setAsking(false) }
  }
  const words = QUESTION[pinned ? 'on' : 'off']
  return <div className="co-pin">
    <button type="button" className="co-btn co-btn-chip co-pin-btn" data-pinned={pinned} aria-haspopup="dialog" aria-describedby={hint} title={NAMES.autoSyncHint} onClick={() => setAsking(true)}>
      <Icon name={pinned ? 'sync' : 'syncOff'} size={14} /><span>{pinned ? NAMES.autoSyncOn : NAMES.autoSyncOff}</span>
    </button>
    <small id={hint} className={failed ? 'co-pin-failed' : 'co-visually-hidden'} role={failed ? 'alert' : undefined}>{failed ? 'Could not save this. Try again.' : NAMES.autoSyncHint}</small>
    {asking ? <ConfirmWindow label={NAMES.autoSync} eyebrow={repo} title={words.title} text={WHAT_IT_DOES} keep={words.keep} confirm={words.confirm} working={words.working}
      busy={busy} danger={false} onKeep={() => setAsking(false)} onConfirm={change} /> : null}
  </div>
}
