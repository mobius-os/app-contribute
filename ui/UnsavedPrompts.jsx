import { useEffect, useId, useRef } from 'react'
import { failureWords, saveState, tooLongWords, unsavedWords } from '../prompt-drafts.js'
import { SavePrompts } from './ReviewPromptSettings.jsx'

// Asked when Settings is closed over text that is not saved. It stands in the window's own foot, over the editor's buttons: one window never
// opens over another. Keep editing, the safe one, has focus; Escape and a click outside mean it too (SettingsWindow), and they
// put the owner back in the text (`returnTo`).
export function UnsavedPrompts({ prompts, returnTo, onDiscard, onKeep }) {
  const keep = useRef(null)
  const words = useId()
  useEffect(() => {
    keep.current.focus()
    return () => returnTo.current?.focus()
  }, [])
  // What is being written can no longer be thrown away.
  const saving = saveState(prompts.state) === 'saving'
  const reason = prompts.tooLong ? tooLongWords(prompts.tooLong) : failureWords(prompts.state) || unsavedWords(prompts.state)
  return <div className="co-settings-unsaved" role="group" aria-labelledby={words}>
    <p id={words} role="status">{reason}</p>
    <div className="co-settings-unsaved-actions">
      <button type="button" className="co-btn co-btn-danger" disabled={saving} onClick={onDiscard}>Discard</button>
      <button type="button" ref={keep} className="co-btn" aria-describedby={words} onClick={onKeep}>Keep editing</button>
      <SavePrompts prompts={prompts} describedBy={words} />
    </div>
  </div>
}
