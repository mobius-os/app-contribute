import { useEffect, useRef, useState } from 'react'
import { FORK_MODES, addressItems, coverageLine, forkModeOf, respondAction, respondScope } from '../address-feedback.js'
import { writeFindings } from '../respond-store.js'
import { loadAppSettings, updateAppSettings } from '../storage.js'
import { requestOptions } from '../collaboration.js'
import { loadWorkflowOptions, previewWorkflow, reviewOptions } from '../review-prompts.js'
import { loadAllPullActivity, loadAllPullThreads } from '../pull-details.js'
import { AgentModelSettings, ConversationAgent } from './AgentModelSettings.jsx'
import { SeenOnGithub } from './SeenOnGithub.jsx'
import { TickList } from './TickList.jsx'
import { WindowHead } from './WindowHead.jsx'
import { openAgentConversation } from './BatchAction.jsx'
import { focusActionRegion } from './TaskPane.jsx'
import { NAMES } from '../names.js'
import { Shine } from './Shine.jsx'

// What the agent does with a point that can be fixed more than one way: one setting, remembered from one window to the next.
function ForkSetting({ value, onChange, disabled }) {
  return <>
    <h4 className="co-rw-label">When a point can be fixed more than one way</h4>
    <ul className="co-rw-checks" role="radiogroup" aria-label="When a point can be fixed more than one way">
      {FORK_MODES.map(mode => <li key={mode.key}>
        <label className="co-rw-check">
          <input type="radio" name="respond-fork-mode" checked={value === mode.key} disabled={disabled} onChange={() => onChange(mode.key)} />
          <span><strong>{mode.label}{mode.recommended ? <> <span className="co-desk-chip is-you">Recommended</span></> : null}</strong><small>{mode.detail}</small></span>
        </label>
      </li>)}
    </ul>
  </>
}

// The window behind Agent > Respond to feedback. It reads what the PR asks for, then sends an agent
// conversation a written brief. There is one way to go: the agent saves a result, and the owner posts it from the Review tab.
export function AddressFeedbackWindow({ pr, findings = null, response = null, token, appId, defaultAgent = null, ownerGrant = false, onStart, onClose }) {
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
    Promise.allSettled([loadAllPullActivity(token, pr, controller.signal), loadAllPullThreads(token, pr, controller.signal)]).then(([activity, threads]) => {
      if (controller.signal.aborted) return
      if (activity.status === 'rejected' && threads.status === 'rejected') { setState({ phase: 'error', items: [], partial: false }); return }
      setState({
        phase: 'ready', partial: activity.status === 'rejected' || threads.status === 'rejected' || !!activity.value?.partial || !!threads.value?.partial,
        items: addressItems(pr, { activity: activity.value?.items || [], threads: threads.value?.threads || [], findings }),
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
      const result = await onStart(respondAction({ pr, items: state.items, appId, cid, agent, chatId: response?.result?.chat_id, forkMode }))
      if (result?.ok) setStarted(result)
      else setError(result?.error || 'Could not start the agent. Try again.')
    } catch { setError('Could not start the agent. Try again.') }
    finally { setBusy(false) }
  }
  const heading = <WindowHead title="Respond to feedback" pulls={[pr]} />
  if (started) return <section ref={root} tabIndex={-1} className="co-review-window" aria-label="Respond to feedback started">
    {heading}
    <div className="co-rw-body">
      <p className="co-rw-note">{started.reused ? 'An agent is already working on this PR.' : 'The agent is on it.'} When it finishes, its answers, the changed files and the commits appear in this PR’s Review tab. Nothing is sent to GitHub{ownerGrant ? <> until you press <b>{NAMES.postAnswer}</b> there</> : ''}.</p>
    </div>
    <footer className="co-rw-foot"><div className="co-rw-actions">
      <button type="button" className="co-btn" onClick={onClose}>Close</button>
      <button type="button" className="co-btn co-btn-primary" onClick={() => { openAgentConversation(started.chatId); onClose() }}>Open the conversation</button>
    </div></footer>
  </section>
  return <section ref={root} tabIndex={-1} className="co-review-window is-sized" aria-label="Respond to feedback">
    {heading}
    <div className="co-rw-body">
      {ownerGrant ? null : <p className="co-rw-blocker" role="status" data-post-off><b>Heads-up:</b> {NAMES.postAnswer} is off on this Möbius. The answer will wait in this PR’s Review tab, where you can copy the replies.</p>}
      <h4 className="co-rw-label">What should it address?</h4>
      {state.phase === 'loading' ? <p className="co-rw-note" role="status"><Shine>Reading the reviews and threads…</Shine></p> : null}
      {state.phase === 'error' ? <p className="co-rw-blocker" role="alert">Could not read this PR’s reviews and threads from GitHub. Close this and try again.</p> : null}
      {state.phase === 'ready' && !state.items.length ? <p className="co-rw-note">Nothing to address was found: no requested changes, open threads, failing checks or conflict. Use Review if you want a fresh look.</p> : null}
      {state.items.length ? <TickList label="What it will address" items={state.items} onToggle={toggle} disabled={busy} /> : null}
      {state.partial && state.phase === 'ready' ? <p className="co-rw-note">Some of this PR’s feedback could not be read, so the list may be incomplete.</p> : null}
      {ticked ? <p className="co-rw-note">{coverageLine(state.items)}</p> : null}
      <ForkSetting value={forkMode} onChange={pickForkMode} disabled={busy} />
      <p className="co-rw-note co-rw-callout"><b>It does not review the PR again.</b> It answers only what is ticked, fixes it in a private copy and runs the tests.</p>
      <p className="co-rw-note co-rw-callout"><b>Then:</b> the answers, changed files and commits appear in this PR’s Review tab. Nothing is pushed or posted{ownerGrant ? <> until you press <b>{NAMES.postAnswer}</b></> : ''}.</p>
      {response ? <><p className="co-rw-note co-rw-callout">This replaces the answer that is waiting.</p><ConversationAgent token={token} scope={respondScope(pr.repository.nameWithOwner, pr.number)} chatId={response.result?.chat_id} choice={agent} onChange={pickAgent} /></>
        : <AgentModelSettings token={token} choice={agent} defaultChoice={ownDefault || defaultChoice} explicitDefault={!!ownDefault}
          defaultHint={ownDefault ? 'Your default for reviews and fixes' : 'Your background agent setting'} onChange={pickAgent} />}
    </div>
    <footer className="co-rw-foot">
      <SeenOnGithub tone="private" text={`nothing. It works in a private copy; nothing goes out${ownerGrant ? ` until you press ${NAMES.postAnswer}` : ''}.`} />
      <p>It reads the PR as it is now. If the PR changes while the agent works, it stops and tells you.</p>
      <div className="co-rw-actions">
        <button type="button" className="co-btn" disabled={busy} onClick={onClose}>{NAMES.cancel}</button>
        <button type="button" className="co-btn co-btn-primary" disabled={busy || state.phase !== 'ready' || !ticked} onClick={start}>{busy ? <Shine>Starting…</Shine> : response ? NAMES.respondAgain : 'Start'}</button>
      </div>
      {error ? <p className="co-run-error" role="alert">{error}</p> : null}
    </footer>
  </section>
}
