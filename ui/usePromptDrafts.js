import { useEffect, useReducer, useState } from 'react'
import { loadWorkflowOptions, oversizedPrompt, saveWorkflowOptions } from '../review-prompts.js'
import { LOADING_PROMPTS, promptDrafts, saveDrafts, saveState, unsavedPrompts } from '../prompt-drafts.js'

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
  async function save() {
    if (saveState(state) !== 'unsaved' || tooLong) return
    // Known to be offline, nothing is sent, so it is certain that nothing was saved.
    if (window.mobius.online === false) return dispatch({ type: 'save failed', why: state.outcome === 'unconfirmed' ? 'unconfirmed' : 'offline' })
    dispatch({ type: 'save started' })
    await saveDrafts(state, {
      write: (options, version) => saveWorkflowOptions(token, appId, options, version, state.defaults),
      read: () => loadWorkflowOptions(token, appId),
      tell: dispatch,
    })
  }
  return {
    state, tooLong, save, unsaved: unsavedPrompts(state),
    type: (key, text) => dispatch({ type: 'typed', key, text }),
    takeNewer: () => dispatch({ type: 'newer text chosen' }),
    retry: () => setAttempt(count => count + 1),
  }
}
