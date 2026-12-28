import { useState } from 'react'
import { promptBytes, PROMPT_BYTE_LIMIT } from '../review-prompts.js'
import { failureWords, isBuiltIn, PROMPTS, saveState, tooLongWords } from '../prompt-drafts.js'
import { Icon } from './Icons.jsx'
import { Skeleton } from './Skeleton.jsx'

export const PROMPT_CSS = `
.co-prompt-settings { margin:20px 0; padding:20px 0; border-top:1px solid var(--border); }
/* The prompts are views of one panel: News's text tabs on a hairline (owner's choice, 2026-12-24). */
.co-prompt-choices { display:flex; gap:6px; max-width:100%; border-bottom:1px solid var(--border); overflow-x:auto; scrollbar-width:none; }
.co-prompt-choices::-webkit-scrollbar { display:none; }
.co-prompt-choices button { position:relative; flex:none; min-height:44px; padding:0 8px; border:0; color:var(--muted); background:none; font:600 var(--co-text-meta) var(--font); white-space:nowrap; cursor:pointer; transition:color .15s; }
.co-prompt-choices button::after { content:''; position:absolute; left:8px; right:8px; bottom:0; height:2px; border-radius:var(--co-radius-pill) var(--co-radius-pill) 0 0; }
.co-prompt-choices button[aria-pressed=true] { color:var(--text); }
.co-prompt-choices button[aria-pressed=true]::after { background:var(--text); }
.co-prompt-choices button:focus-visible { outline:2px solid var(--accent); outline-offset:-4px; border-radius:var(--co-radius-field); }
@media (hover:hover) { .co-prompt-choices button:hover { color:var(--text); } }
.co-prompt-dot { position:absolute; top:6px; right:4px; width:6px; height:6px; border-radius:var(--co-radius-round); background:var(--co-warn); }
.co-prompt-head { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin:14px 0 8px; }
.co-prompt-head h3 { margin:0; }
.co-prompt-foot { display:flex; align-items:center; gap:12px; margin-top:10px; }
.co-prompt-foot-note { flex:1; min-width:0; }
.co-prompt-foot-note p { margin:0; line-height:1.4; }
.co-prompt-foot-note .co-prompt-failed { color:var(--co-blocker-text); }
.co-prompt-newer { min-height:0; padding:0; color:var(--text); text-decoration:underline; }
/* A phone has no room for the longer ones beside the buttons: they take the line above them, and the text box gives that line up. */
@media(max-width:650px) { .co-prompt-foot:has(.is-long) { flex-wrap:wrap; justify-content:space-between; } .co-prompt-foot:has(.is-long) > .co-prompt-foot-note { order:-1; flex-basis:100%; } .co-settings-content .co-prompt-editor-group:has(.is-long) textarea { min-height:184px; } }
/* Wide enough for its longest words, so the button stays where it is from Save to Saved. */
.co-prompt-save { flex:none; min-width:7.5em; }
.co-settings-workspace .co-btn[aria-disabled=true] { cursor:default; }
.co-settings-workspace .co-btn[aria-disabled=true]:not(.is-saving,.is-saved) { opacity:.5; }
.co-prompt-settings h3 { margin:0 0 8px; font-size:var(--co-text-meta); }
.co-prompt-settings p { font-size:var(--co-text-meta); line-height:1.5; color:var(--muted); }
.co-prompt-settings label { display:block; margin:14px 0 6px; font-size:var(--co-text-meta); }
.co-prompt-settings textarea { box-sizing:border-box; width:100%; min-height:120px; padding:12px; border:1px solid var(--border); border-radius:var(--co-radius-field); background:var(--bg); color:var(--text); font:inherit; font-size:var(--co-text-body); line-height:1.5; resize:vertical; }
.co-prompt-settings summary { min-height:44px; display:flex; align-items:center; cursor:pointer; font-size:var(--co-text-meta); }
.co-prompt-settings pre,.co-resolved-prompt { white-space:pre-wrap; overflow-wrap:anywhere; max-height:360px; overflow:auto; font:inherit; font-size:var(--co-text-meta); line-height:1.5; background:var(--bg); padding:12px; border-radius:var(--co-radius-field); }
.co-prompt-settings textarea:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
`

export function ResolvedPrompt({ snapshot }) {
  const [active, setActive] = useState('review_prompt')
  if (!snapshot) return null
  const value = snapshot.options || snapshot.snapshot || snapshot
  return <section className="co-prompt-settings" aria-label="Instructions used"><style>{PROMPT_CSS}</style>
    <PromptChoices active={active} onChange={setActive} />
    <pre className="co-resolved-prompt">{value[active] || 'No instructions recorded for this step.'}</pre>
  </section>
}

function PromptChoices({ active, unsaved = [], onChange }) {
  return <div className="co-prompt-choices" role="group" aria-label="Prompt to inspect">{PROMPTS.map(([key,label]) => <button type="button" key={key} aria-pressed={key === active} onClick={()=>onChange(key)}>{label}{unsaved.includes(key) ? <span className="co-prompt-dot" title="Not saved"><span className="co-visually-hidden"> (not saved)</span></span> : null}</button>)}</div>
}

const SAVE_WORDS = { idle: 'Save', unsaved: 'Save', saving: 'Saving…', saved: 'Saved' }
// The button says how its own save goes. Off is aria-disabled, not disabled: a disabled button would drop the keyboard's focus as it is pressed.
export function SavePrompts({ prompts, describedBy }) {
  const now = saveState(prompts.state)
  const off = now !== 'unsaved' || Boolean(prompts.tooLong)
  return <button type="button" className={`co-btn co-prompt-save is-${now}` + (now === 'unsaved' || now === 'saving' ? ' co-btn-primary' : '')}
    aria-disabled={off} aria-describedby={describedBy} onClick={() => { if (!off) prompts.save() }}>{now === 'saved' ? <Icon name="check" size={14} /> : null}{SAVE_WORDS[now]}</button>
}

// What stands between Reset and Save: why the text cannot be saved, or why the last save did not happen.
function PromptNote({ prompts, active, editorRef }) {
  const { state, tooLong } = prompts
  if (tooLong === active) return <p id={`co-${active}-size`} className="co-task-footnote is-failed" role="status">Too long to save: {promptBytes(state.drafts[active]).toLocaleString('en-US')} of {PROMPT_BYTE_LIMIT.toLocaleString('en-US')} bytes.</p>
  if (tooLong) return <p className="co-prompt-failed" role="status">{tooLongWords(tooLong)}</p>
  const failure = failureWords(state)
  if (!failure) return null
  // The link goes away as it is pressed, so the focus moves to the text it brought in.
  const takeNewer = () => { prompts.takeNewer(); editorRef.current?.focus() }
  return <p className={'co-prompt-failed' + (state.outcome === 'failed' ? '' : ' is-long')} role="alert">{failure}{state.clashes.length ? <> <button type="button" className="co-btn co-btn-quiet co-prompt-newer" onClick={takeNewer}>Use the newer text</button></> : null}</p>
}

function PromptEditor({ prompts, active, editorRef }) {
  const { state, type } = prompts
  const builtIn = isBuiltIn(state, active)
  return <div className="co-prompt-editor-group">
    <label className="co-visually-hidden" htmlFor={`co-${active}`}>{PROMPTS.find(([key]) => key === active)[1]} prompt</label>
    <textarea id={`co-${active}`} ref={editorRef} value={state.drafts[active]} placeholder="Save an empty prompt to get the built-in one back." aria-describedby={prompts.tooLong === active ? `co-${active}-size` : undefined} onChange={event => type(active, event.target.value)} />
    <div className="co-prompt-foot">
      <button type="button" className="co-btn co-btn-quiet" aria-disabled={builtIn} onClick={() => { if (!builtIn) type(active, state.defaults[active] ?? '') }}><svg className="co-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7v6h6" /><path d="M3 13a9 9 0 1 0 5-8" /></svg>Reset</button>
      <div className="co-prompt-foot-note"><PromptNote prompts={prompts} active={active} editorRef={editorRef} /></div>
      <SavePrompts prompts={prompts} />
    </div>
  </div>
}

export function ReviewPromptSettings({ prompts, editorRef }) {
  const [active, setActive] = useState('review_prompt')
  const { phase, error } = prompts.state
  const ready = phase === 'ready'
  return <section className="co-prompt-settings" aria-label="Review workflow settings"><style>{PROMPT_CSS}</style>
    <div className="co-prompt-head"><h3>Agent prompts</h3>{ready ? <PromptChoices active={active} unsaved={prompts.unsaved} onChange={setActive} /> : null}</div>
    {phase === 'loading' ? <Skeleton rows={3} label="Loading settings" /> : null}
    {ready ? <PromptEditor prompts={prompts} active={active} editorRef={editorRef} /> : null}
    {phase === 'unreadable' ? <p role="alert">{error} <button className="co-btn co-btn-quiet" onClick={prompts.retry}>Retry</button></p> : null}
    <span className="co-visually-hidden" role="status">{saveState(prompts.state) === 'saved' ? 'Saved' : ''}</span>
  </section>
}
