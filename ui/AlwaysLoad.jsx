import { useState } from 'react'
import { NAMES } from '../names.js'
import { Switch } from './Switch.jsx'

// The owner's switch for one repository: its pull requests are read in the background and kept up to date, so they are there when it is
// opened. A preference of this workspace; it changes nothing the repository allows (repositories.js), and a second press takes it back, so
// it asks nothing first.
export function AlwaysLoad({ repo, pinned, onChange }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  // Not disabled while it saves: a disabled switch would drop the keyboard's focus. A second press just waits its turn.
  async function change(on) {
    if (busy) return
    setBusy(true); setFailed(false)
    try { await onChange(repo, on) } catch { setFailed(true) } finally { setBusy(false) }
  }
  return <div className="co-pin">
    {failed ? <small className="co-pin-failed" role="alert">Could not save this. Try again.</small> : null}
    <Switch label={NAMES.autoSync} title={NAMES.autoSyncHint} checked={pinned} onChange={change} />
  </div>
}
