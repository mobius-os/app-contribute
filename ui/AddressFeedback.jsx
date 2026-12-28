import { useEffect, useRef, useState } from 'react'
import { FORK_MODES, addressItems, forkModeOf, readOutcome, respondAction, respondScope } from '../address-feedback.js'
import { writeFindings } from '../respond-store.js'
import { loadAppSettings, updateAppSettings } from '../storage.js'
import { requestOptions } from '../collaboration.js'
import { loadWorkflowOptions, previewWorkflow, reviewOptions } from '../review-prompts.js'
import { loadAllPullActivity, loadAllPullThreads } from '../pull-details.js'
import { AgentModelSettings, ConversationAgent } from './AgentModelSettings.jsx'
import { Skeleton } from './Skeleton.jsx'
import { TickList } from './TickList.jsx'
import { WindowChoice } from './WindowChoice.jsx'
import { WindowHead } from './WindowHead.jsx'
import { openAgentConversation } from './BatchAction.jsx'
import { focusActionRegion } from './TaskPane.jsx'
import { NAMES } from '../names.js'
import { Shine } from './Shine.jsx'

// The window behind Agent > Respond to feedback. It reads what the PR asks for, then sends an agent
// conversation a written brief. There is one way to go: the agent saves a result, and the owner posts it from the Review tab.
export function AddressFeedbackWindow({ pr, findings = null, response = null, answered = null, token, appId, defaultAgent = null, ownerGrant = false, onStart, onClose }) {
  const root = useRef(null)
  const [state, setState] = useState({ phase: 'loading', items: [], partial: false })
  // One id for this window: pressing Start twice is one message, not two. A second pass is a new window and a new id.
  const [cid] = useState(() => `respond-${crypto.randomUUID()}`)
  // The agent saved for reviews and fixes starts the window and is the picker's
  // Default row; without one, the server's answer below names the default.
  const ownDefault = defaultAgent?.model ? defaultAgent : null
  // A second pass starts on the conversation's own agent: choosing none keeps it, so nothing is applied.
  const [agent, setAgent] = useState(response ? null : ownDefault)
  // What "default" means right now (the owner's background agent and its quota
  // fallback), read the way the review window reads it, so the picker can name it.
  const [defaultChoice, setDefaultChoice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [started, setStarted] = useState(null)
  const [forkMode, setForkMode] = useState('ask')
  useEffect(() => {
    let alive = true
    loadAppSettings().then(settings => { if (alive) setForkMode(forkModeOf(settings.respond_fork_mode)) })
    return () => { alive = false }
  }, [])
  const pickForkMode = mode => { setForkMode(mode); void updateAppSettings(settings => ({ ...settings, respond_fork_mode: mode })) }
  useEffect(() => { focusActionRegion(root.current) }, [])
  useEffect(() => {
    const controller = new AbortController()
    // Taken before the reads: a comment that lands while they run may be missing from the list, so it must count as later.
    const readAt = new Date().toISOString()
    Promise.allSettled([loadAllPullActivity(token, pr, controller.signal), loadAllPullThreads(token, pr, controller.signal)]).then(([activity, threads]) => {
      if (controller.signal.aborted) return
      if (activity.status === 'rejected' && threads.status === 'rejected') { setState({ phase: 'error', items: [], partial: false }); return }
      setState({
        phase: 'ready', ...readOutcome([activity, threads], readAt),
        items: addressItems(pr, { activity: activity.value?.items || [], threads: threads.value?.threads || [], findings, answered }),
      })
    })
    return () => controller.abort()
  }, [token, pr.repository.nameWithOwner, pr.number, pr.headRefOid])
  useEffect(() => {
    if (ownDefault || response) return undefined
    let alive = true
    loadWorkflowOptions(token, appId)
      .then(data => previewWorkflow(token, appId, requestOptions(reviewOptions({ post_review: false, propose_verdict: false }, data.options), 'review'), undefined, 'review'))
      .then(preview => { if (alive) setDefaultChoice(preview?.options?.choice || null) })
      .catch(() => {})
    return () => { alive = false }
  }, [token, appId])
  const pickAgent = next => { setAgent(next); return true }
  const toggle = (key, checked) => setState(old => ({ ...old, items: old.items.map(item => item.key === key ? { ...item, checked } : item) }))
  const ticked = state.items.filter(item => item.checked).length
  async function start() {
    setBusy(true); setError('')
    try {
      // The agent reads the whole saved review from a file, so it is written before the brief that names it goes out.
      const saved = await writeFindings(state.items)
      if (!saved.ok) { setError(saved.error); return }
      const result = await onStart(respondAction({ pr, items: state.items, appId, cid, agent, chatId: response?.result?.chat_id, forkMode, readAt: state.readAt }))
      if (result?.ok) setStarted(result)
      else setError(result?.error || 'Could not start the agent. Try again.')
    } catch { setError('Could not start the agent. Try again.') }
    finally { setBusy(false) }
  }
  const heading = <WindowHead title="Respond to feedback" pulls={[pr]} />
  if (started) return <section ref={root} tabIndex={-1} className="co-review-window" aria-label="Respond to feedback started">
    {heading}
    <div className="co-rw-body">
      <p className="co-rw-note is-centred">{started.reused ? 'An agent is already working on this PR.' : 'The agent is on it.'}</p>
    </div>
    <footer className="co-rw-foot"><div className="co-rw-actions">
      <button type="button" className="co-btn" onClick={onClose}>Close</button>
      <button type="button" className="co-btn co-btn-primary" onClick={() => { openAgentConversation(started.chatId); onClose() }}>Open the conversation</button>
    </div></footer>
  </section>
  // Nothing to choose and nothing to start: the window says so and closes.
  if (state.phase === 'ready' && !state.items.length) return <section ref={root} tabIndex={-1} className="co-review-window" aria-label="Respond to feedback">
    {heading}
    <div className="co-rw-body"><p className="co-rw-note is-centred" role="status">{state.partial ? 'Some of this PR’s feedback could not be read. Close this and try again.' : 'Nothing to answer on this PR.'}</p></div>
    <footer className="co-rw-foot"><div className="co-rw-actions"><button type="button" className="co-btn" onClick={onClose}>Close</button></div></footer>
  </section>
  return <section ref={root} tabIndex={-1} className="co-review-window is-sized" aria-label="Respond to feedback">
    {heading}
    <div className="co-rw-body">
      {ownerGrant ? null : <p className="co-rw-blocker" role="status" data-post-off><b>Heads-up:</b> {NAMES.postAnswer} is off on this Möbius. The answer will wait in this PR’s Review tab, where you can copy the replies.</p>}
      <h4 className="co-rw-label is-centred">What should it answer?</h4>
      {state.phase === 'loading' ? <Skeleton rows={2} label="Reading the reviews and threads" /> : null}
      {state.phase === 'error' ? <p className="co-rw-blocker" role="alert">Could not read this PR’s reviews and threads from GitHub. Close this and try again.</p> : null}
      {state.items.length ? <TickList label="What it will answer" items={state.items} onToggle={toggle} disabled={busy} /> : null}
      {state.items.length && state.items.every(item => item.answered) ? <p className="co-rw-note">You already answered all of this. Tick a point to answer it again.</p> : null}
      {state.partial && state.phase === 'ready' ? <p className="co-rw-note">Some of this PR’s feedback could not be read, so the list may be incomplete.</p> : null}
      <WindowChoice question="If there are several fixes" choices={FORK_MODES.map(mode => [mode.key, mode.label])} value={forkMode} disabled={busy} onChange={pickForkMode} />
      {response ? <ConversationAgent token={token} scope={respondScope(pr.repository.nameWithOwner, pr.number)} chatId={response.result?.chat_id} choice={agent} onChange={pickAgent} />
        : <AgentModelSettings token={token} choice={agent} defaultChoice={ownDefault || defaultChoice} explicitDefault={!!ownDefault}
          defaultHint={ownDefault ? 'Your default for reviews and fixes' : 'Your background agent setting'} onChange={pickAgent} />}
    </div>
    <footer className="co-rw-foot">
      {response && response.status !== 'posted' ? <p>Replaces the waiting answer.</p> : null}
      <div className="co-rw-actions">
        <button type="button" className="co-btn" disabled={busy} onClick={onClose}>{NAMES.cancel}</button>
        <button type="button" className="co-btn co-btn-primary" disabled={busy || state.phase !== 'ready' || !ticked} onClick={start}>{busy ? <Shine>Starting…</Shine> : response ? NAMES.respondAgain : 'Start'}</button>
      </div>
      {error ? <p className="co-run-error" role="alert">{error}</p> : null}
    </footer>
  </section>
}
