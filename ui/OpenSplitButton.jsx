import { useRef, useState } from 'react'
import { otherStage, stageWords } from '../publication-stage.js'
import { Icon } from './Icons.jsx'
import { Shine } from './Shine.jsx'
import { useDismissableMenu } from './useDismissableMenu.js'
import { useKeepOnScreen } from './useKeepOnScreen.js'

// "Send as draft ▾" / "Send for review ▾": the main button opens the exact
// sheet with the owner's default stage; the arrow offers the other one for this
// time. Each choice only opens the confirmation: nothing is sent from here.
export function OpenSplitButton({ stage, count, disabled = false, busy = '', onOpen }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const list = useRef(null)
  useDismissableMenu(root, open, setOpen)
  useKeepOnScreen(list, open)
  const choose = next => { setOpen(false); onOpen(next) }
  return <div className="co-split" ref={root}>
    <button type="button" className="co-btn co-btn-primary co-split-main" disabled={disabled} aria-busy={!!busy || undefined} onClick={() => onOpen(stage)}>{busy ? <Shine>{busy}</Shine> : stageWords(stage).action(count)}</button>
    <button type="button" className="co-btn co-btn-primary co-split-more" aria-haspopup="menu" aria-expanded={open} aria-label="More ways to send" disabled={disabled} onClick={() => setOpen(value => !value)}><Icon name="chevron" size={14} /></button>
    {open ? <div className="co-agent-menu-list co-split-list" ref={list} role="menu" aria-label="How to send">
      {[stage, otherStage(stage)].map((key, index) => <button type="button" role="menuitem" key={key} className={index === 0 ? 'is-rec' : ''} onClick={() => choose(key)}>
        <span className="co-agent-menu-tile"><Icon name={stageWords(key).icon} size={17} /></span>
        <span><strong>{stageWords(key).action(count)}</strong>{index === 0 ? <small>Your default</small> : null}</span>
      </button>)}
    </div> : null}
  </div>
}
