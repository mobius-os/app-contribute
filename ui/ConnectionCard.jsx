import React, { useCallback, useEffect, useRef, useState } from 'react'
import { openGithubSettings } from '../github-connection.js'
import { Icon } from './Icons.jsx'
import { DEFAULT_STAGE, stageWords } from '../publication-stage.js'
import { ReviewPromptSettings } from './ReviewPromptSettings.jsx'
import { DefaultAgentSettings } from './DefaultAgentSettings.jsx'
import { NAMES } from '../names.js'
import { NEWS_KINDS } from '../storage.js'
import { Shine } from './Shine.jsx'
import { Skeleton } from './Skeleton.jsx'
import { ReviewDialog } from './ReviewDialog.jsx'
import { SettingNotSaved } from './SettingNotSaved.jsx'
import { Switch } from './Switch.jsx'
import { UnsavedPrompts } from './UnsavedPrompts.jsx'
import { usePromptDrafts } from './usePromptDrafts.js'
// Component-local settings layout. The app shell keeps its existing theme tokens.
export const SETTINGS_CSS = `
.co-settings-workspace { position:relative; box-sizing:border-box; flex:1 1 auto; min-width:0; min-height:0; display:flex; flex-direction:column; padding:20px; overflow:hidden; scrollbar-width:none; }
.co-dialog[open]:has(> .co-settings-workspace) { display:flex; width:min(820px,calc(100% - 40px)); height:min(780px,calc(100% - 80px)); overflow:hidden; }
.co-settings-workspace::-webkit-scrollbar,.co-settings-content::-webkit-scrollbar { display:none; }
.co-settings-workspace > header { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; margin:0; padding-bottom:12px; border-bottom:1px solid var(--border); }
.co-settings-layout { flex:1; min-height:0; display:flex; }
.co-settings-content { flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; padding-top:4px; overflow-y:auto; scrollbar-width:none; }
.co-settings-content h3 { margin:14px 0 8px; font-size:var(--co-text-meta); line-height:1.4; font-weight:650; color:var(--muted); }
.co-settings-content .co-prompt-settings { flex:1 0 auto; min-height:0; display:flex; flex-direction:column; margin:0; padding:0; border:0; }
.co-settings-content .co-prompt-settings textarea { flex:1; min-height:150px; font-size:var(--co-text-body); line-height:1.55; resize:none; }
.co-prompt-editor-group { flex:1; min-height:0; display:flex; flex-direction:column; padding:0; }
.co-settings-account,.co-settings-agent,.co-settings-news { flex:0 0 auto; }
.co-settings-agent .co-agent-picker { max-width:none; margin:0; }
.co-set-failed { margin:8px 0 0; color:var(--co-blocker-text); font-size:var(--co-text-meta); line-height:1.4; }
.co-set-card > .co-set-failed { margin:0; padding:0 12px 10px 60px; }
/* The question over unsaved text covers the editor's foot, so nothing behind it moves. */
.co-settings-workspace > [inert] { opacity:.45; }
.co-settings-unsaved { position:absolute; inset:auto 0 0; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px 16px; padding:16px 20px 20px; border-top:1px solid var(--border); background:var(--surface); }
.co-settings-unsaved p { flex:1 1 200px; margin:0; font-size:var(--co-text-body); line-height:1.4; }
.co-settings-unsaved-actions { display:flex; gap:8px; }
.co-settings-account .co-conn { display:block; }
.co-set-card { border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
.co-set-row { display:flex; align-items:center; gap:12px; min-height:56px; padding:8px 12px; }
.co-set-row ~ .co-set-row { border-top:1px solid var(--border); }
.co-set-tile { flex:0 0 auto; display:grid; place-items:center; width:36px; height:36px; border-radius:var(--co-radius-control); background:var(--surface-2,var(--surface)); color:var(--muted); }
.co-set-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; cursor:default; }
.co-set-text strong { font-size:var(--co-text-body); font-weight:650; }
.co-set-row > .co-switch-line { flex:1; }
.co-set-row.is-plain { min-height:44px; padding:4px 12px; }
/* A GitHub name is one long word: where it and the button do not fit side by side, the button takes a line of its own. The name stays beside its icon. */
.co-set-row.is-account { flex-wrap:wrap; }
.co-set-row.is-account > .co-set-text { flex-basis:auto; max-width:calc(100% - 48px); overflow-wrap:anywhere; }
.co-set-row.is-account > .co-btn { margin-left:auto; }
.co-set-row > .co-seg { flex:0 0 auto; }
/* A little less air at the sides, so a short account name keeps the button on its line on a 360px phone. */
.co-set-row .co-btn { --card-action-pad:12px; flex:0 0 auto; }
.co-settings-workspace > header .co-btn co-btn-quiet { display:grid; place-items:center; width:44px; min-height:44px; padding:0; border:0; border-radius:var(--co-radius-field); background:none; color:var(--muted); cursor:pointer; }
.co-settings-workspace > header .co-btn co-btn-quiet:hover { background:var(--surface-2); color:var(--text); }
@media(max-width:680px) { .co-dialog[open]:has(> .co-settings-workspace) { width:calc(100% - 24px); height:min(780px,calc(100% - 12px - max(22px,env(safe-area-inset-bottom)))); } }
@media(max-width:650px) { .co-set-row.has-choice { flex-wrap:wrap; } .co-set-row.has-choice > .co-set-text { min-width:200px; } .co-set-row.has-choice > .co-seg { margin-left:48px; } .co-settings-workspace { padding:16px; } .co-settings-unsaved { padding:12px 16px 16px; } .co-settings-unsaved-actions { flex:1 0 100%; justify-content:flex-end; } .co-settings-content .co-prompt-settings textarea { flex:none; min-height:240px; } .co-set-row { flex-wrap:wrap; } }
`


// The one settings surface: a window over the page, opened from the rail's last row (or the header on a screen with no rail). It shows which
// GitHub account Contribute uses; connecting or changing that account happens in Möbius Settings, which owns the instance-wide GitHub
// connection.
export function SettingsButton({ conn, onOpen, className, children }) {
  const login = conn?.state === 'connected' && conn?.login ? conn.login : ''
  const account = conn?.state === 'connected' ? 'GitHub connected' : conn?.state === 'disconnected' ? 'Connect GitHub' : 'GitHub'
  return <button type="button" className={className} aria-haspopup="dialog" onClick={onOpen}
    aria-label={`${account}${login ? ` as ${login}` : ''} — ${NAMES.settings}`} title={`${account} · ${NAMES.settings}`}>{children}</button>
}

// Every way out (the X, Escape, a click outside, Android's Back) asks first when a prompt is not saved, and only the owner's answer drops it.
export function SettingsWindow({ onClose, ...props }) {
  const prompts = usePromptDrafts(props.token, props.appId)
  const [asking, setAsking] = useState(false)
  const editor = useRef(null)
  const unsaved = prompts.unsaved.length > 0
  const requestClose = () => {
    if (asking) return setAsking(false)
    return unsaved ? setAsking(true) : onClose()
  }
  // Saved from the question, or by a save that was already running: nothing holds the window open any more.
  useEffect(() => { if (asking && !unsaved) onClose() }, [asking, unsaved])
  return <ReviewDialog label={NAMES.settings} onClose={requestClose}>
    <section className="co-settings-workspace"><style>{SETTINGS_CSS}</style>
      <header inert={asking}><h2>{NAMES.settings}</h2><button type="button" className="co-btn co-btn-quiet co-btn-icon" aria-label="Close settings" title="Close" onClick={requestClose}><Icon name="close" size={18} /></button></header>
      <div className="co-settings-layout" inert={asking}>
        <div className="co-settings-content">
          <section className="co-settings-account" aria-label="GitHub account"><h3>GitHub</h3><ConnectionCard {...props} /></section>
          <DefaultAgentSettings token={props.token} agent={props.reviewAgent} notSaved={props.failedSettings?.agent} onChange={props.onChangeReviewAgent} />
          <NewsAlertSettings {...props} />
          <ReviewPromptSettings prompts={prompts} editorRef={editor} />
        </div>
      </div>
      {asking ? <UnsavedPrompts prompts={prompts} returnTo={editor} onDiscard={onClose} onKeep={() => setAsking(false)} /> : null}
    </section>
  </ReviewDialog>
}

// Which GitHub news arrives as a notification, one switch each. The scheduled job reads the same setting (news_alerts.py).
function NewsAlertSettings({ newsAlerts, onChangeNewsAlerts, failedSettings = {} }) {
  if (typeof onChangeNewsAlerts !== 'function') return null
  return <section className="co-settings-news" aria-label={NAMES.notifications}>
    <h3>{NAMES.notifications}</h3>
    <div className="co-set-card">
      {NEWS_KINDS.map(kind => <div key={kind} className="co-set-row is-plain"><Switch label={NAMES.news[kind]} checked={newsAlerts?.[kind] !== false} onChange={on => onChangeNewsAlerts(kind, on)} /></div>)}
      {NEWS_KINDS.some(kind => failedSettings[kind]) ? <SettingNotSaved>The notifications are still as shown.</SettingNotSaved> : null}
    </div>
  </section>
}

const settingsButton = (label, primary = false) => (
  <button
    type="button"
    className={primary ? 'co-btn co-btn-primary' : 'co-btn'}
    onClick={openGithubSettings}
  >
    {label}
  </button>
)

// Read-only view of the instance GitHub account, which Möbius Settings owns:
//   checking     — the initial status probe is still in flight
//   unknown      — the probe failed; retryable, the feed still shows from cache
//   connected    — the account in use, plus Contribute's own settings
//   disconnected — a pointer to Settings, where the owner connects GitHub
export function ConnectionCard({
  conn,
  onChanged,
  onRetry,
  autopilotDefault = true,
  onToggleAutopilotDefault,
  newPrStage = DEFAULT_STAGE,
  onChangeNewPrStage,
  failedSettings = {},
}) {
  const [statusRetrying, setStatusRetrying] = useState(false)

  const retryStatus = useCallback(async () => {
    if (statusRetrying) return
    setStatusRetrying(true)
    try {
      await (onRetry || onChanged)?.()
    } finally {
      setStatusRetrying(false)
    }
  }, [statusRetrying, onRetry, onChanged])


  const state = conn?.state

  if (state === 'checking') return <Skeleton rows={1} label="Checking account" />

  if (state === 'unknown') {
    return (
      <div className="co-conn" role="status" aria-live="polite">
        <span className="co-conn-dot is-warn" aria-hidden="true" />
        <div className="co-conn-body">
          <p className="co-conn-title">GitHub status unavailable</p>
          <p className="co-conn-text">
            {conn?.message || 'Contribute could not reach the GitHub connection service.'}
          </p>
          <div className="co-conn-actions">
            <button type="button" className="co-btn" onClick={retryStatus} disabled={statusRetrying} aria-busy={statusRetrying}>
              {statusRetrying ? <Shine>Checking…</Shine> : NAMES.checkAgain}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (state === 'connected') {
    return (
      <div className="co-conn is-connected">
        <div className="co-set-card" role="group" aria-label="GitHub account and contribution settings">
          <div className="co-set-row is-account">
            <span className="co-set-tile" aria-hidden="true"><Icon name="github" size={18} /></span>
            <div className="co-set-text"><strong>{conn.login}</strong></div>
            <button type="button" className="co-btn" onClick={openGithubSettings}><Icon name="settings" size={15} />Manage account</button>
          </div>
          {typeof onChangeNewPrStage === 'function' && (
            <div className="co-set-row has-choice">
              <span className="co-set-tile" aria-hidden="true"><Icon name={stageWords(newPrStage).icon} size={18} /></span>
              <div className="co-set-text" id="co-new-pr-stage">
                <strong>New PRs start as</strong>
              </div>
              <div className="co-seg" role="radiogroup" aria-labelledby="co-new-pr-stage">
                {['draft', 'ready'].map(stage => <button key={stage} type="button" role="radio" aria-checked={newPrStage === stage}
                  className={newPrStage === stage ? 'is-on' : ''} onClick={() => onChangeNewPrStage(stage)}>{stage === 'draft' ? 'Draft' : 'Ready'}</button>)}
              </div>
            </div>
          )}
          {failedSettings.stage ? <SettingNotSaved>New PRs still start as {newPrStage === 'draft' ? 'Draft' : 'Ready'}.</SettingNotSaved> : null}
          {conn.autopilotAvailable && typeof onToggleAutopilotDefault === 'function' && (
            <div className="co-set-row">
              <span className="co-set-tile" aria-hidden="true"><Icon name="cycle" size={18} /></span>
              <Switch label={NAMES.followSentPrs} checked={autopilotDefault} onChange={onToggleAutopilotDefault} />
            </div>
          )}
          {failedSettings.follow ? <SettingNotSaved>It is still {autopilotDefault ? 'on' : 'off'}.</SettingNotSaved> : null}
        </div>
      </div>
    )
  }

  return (
    <div className="co-conn is-column">
      <div className="co-github-upgrade">
        <strong>GitHub is not connected</strong>
      </div>
      {settingsButton('Go to Settings to connect', true)}
    </div>
  )
}
