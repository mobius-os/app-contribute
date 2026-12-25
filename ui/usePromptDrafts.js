import { useEffect, useReducer, useState } from 'react'
import { loadWorkflowOptions, oversizedPrompt, saveWorkflowOptions } from '../review-prompts.js'
import { LOADING_PROMPTS, optionsToSave, promptDrafts, saveState, unsavedPrompts } from '../prompt-drafts.js'

// The agent prompts of the open Settings window: read once, typed over, and saved against the version that was read (prompt-drafts.js has
// the states). The window owns this, not the editor inside it, because closing the window has to know what is not saved.
export function usePromptDrafts(token, appId) {
  const [state, dispatch] = useReducer(promptDrafts, LOADING_PROMPTS)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    // A renewed sign-in must not read the prompts again over what the owner is typing.
    if (state.phase === 'ready') return undefined
    let alive = true
    dispatch({ type: 'loading' })
    loadWorkflowOptions(token, appId)
      .then(read => { if (alive) dispatch({ type: 'loaded', ...read }) })
      .catch(failure => { if (alive) dispatch({ type: 'load failed', error: failure.message }) })
    return () => { alive = false }
  }, [token, appId, attempt])

  const tooLong = state.phase === 'ready' ? oversizedPrompt(state.drafts) : ''
  // Another view saved first: its version is read at once, so the next Save is checked against it and the owner sees which prompt it changed.
  async function readNewer() {
    const newer = await loadWorkflowOptions(token, appId).catch(() => null)
    dispatch(newer ? { type: 'changed elsewhere', ...newer } : { type: 'save failed', why: 'changed' })
  }
  async function save() {
    if (saveState(state) !== 'unsaved' || tooLong) return
    const options = optionsToSave(state)
    dispatch({ type: 'save started' })
    try {
      const version = await saveWorkflowOptions(token, appId, options, state.version, state.defaults)
      dispatch({ type: 'saved', options, drafts: state.drafts, version })
    } catch (failure) {
      if (failure?.status === 412) await readNewer()
      else dispatch({ type: 'save failed', why: window.mobius.online === false ? 'offline' : 'failed' })
    }
  }
  return {
    state, tooLong, save, unsaved: unsavedPrompts(state),
    type: (key, text) => dispatch({ type: 'typed', key, text }),
    takeNewer: () => dispatch({ type: 'newer text chosen' }),
    retry: () => setAttempt(count => count + 1),
  }
}
