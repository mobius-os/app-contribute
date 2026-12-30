import { useCallback, useRef, useState } from 'react'
import { actionsMenuModel } from '../actions-menu.js'
import { NAMES } from '../names.js'
import { Icon } from './Icons.jsx'
import { ReviewDialog } from './ReviewDialog.jsx'
import { useDismissableMenu } from './useDismissableMenu.js'
import { useKeepOnScreen } from './useKeepOnScreen.js'
import { usePhoneSheet } from './usePhoneSheet.js'

// "Actions ▾": what you can do yourself with a PR, and what an agent can do for
// it. Choosing only opens the confirm sheet or review window; nothing starts
// until the owner confirms there. `align` names the trigger edge the menu lines
// up with: 'end' for a trigger at the right of its row, 'start' for one at the
// left, so the menu opens inward. On a phone Actions is a modal sheet: the page
// behind it cannot take focus, and Cancel stays at the foot while the rows scroll.
// A choice is its title; only one that cannot run says more, and that is why.
function Choice({ item, onPick, quiet = false }) {
  const main = <button type="button" role="menuitem" aria-disabled={item.off || undefined} data-danger={item.danger || undefined} className={(item.rec ? 'is-rec ' : '') + (item.off ? 'is-off ' : '') + (item.danger ? 'is-danger' : '')} onClick={() => { if (!item.off) onPick(item.intent) }}>
    <span className="co-agent-menu-tile"><Icon name={item.icon} size={16} /></span><span><strong>{item.title}</strong>{item.off && !quiet ? <small>{item.reason}</small> : null}</span>
  </button>
  if (!item.side) return main
  // One row, two choices: the action, and a smaller one beside it (Merge, and how it lands).
  return <div className="co-agent-menu-pair">{main}
    <button type="button" role="menuitem" className={'co-agent-menu-side' + (item.off ? ' is-off' : '')} aria-disabled={item.off || undefined} aria-label={`${item.side.title} ${item.side.detail}`} title={item.side.detail} onClick={() => { if (!item.off) onPick(item.side.intent) }}>
      <span className="co-agent-menu-side-word">{NAMES.options}</span><Icon name="chevron" size={16} />
    </button>
  </div>
}

// One box at the top. `brief` is a menu opened under the PR's own title (its page): the number, where it stands and the
// facts on one line. Anywhere else the machine's sentence follows, because the row behind the menu is covered.
function MenuHead({ model: { header, standing, headline }, brief }) {
  const facts = [brief ? standing : '', header.text].filter(Boolean).join(' · ')
  return <div className="co-agent-menu-head">
    <p><b>{header.label}</b>{facts ? ` · ${facts}` : ''}</p>
    {headline && !brief ? <p className="co-agent-menu-standing">{headline}</p> : null}
  </div>
}

// With only one group the menu is a plain list; with two, each is named.
function Group({ title, items, onPick, named, quiet }) {
  if (!items.length) return null
  return <div role="group" aria-label={title}>
    {named ? <p className="co-agent-menu-group">{title}</p> : null}
    {items.map(item => <Choice key={item.intent} item={item} onPick={onPick} quiet={quiet} />)}
  </div>
}

// The group that holds the recommended choice comes first, and what cannot be undone here is alone at the foot, behind the menu's one rule.
function MenuList({ model, brief, onPick, onClose, listRef }) {
  const groups = [[NAMES.doItYourself, model.you.filter(item => !item.danger)], [NAMES.askAnAgent, model.agent]].filter(([, items]) => items.length)
  if (groups[1]?.[1].some(item => item.rec)) groups.reverse()
  const last = model.you.filter(item => item.danger)
  // When one thing holds every choice (an agent has the PR), it is said once above them.
  const all = [...model.you, ...model.agent]
  const held = all.length > 1 && all.every(item => item.off && item.reason === all[0].reason) ? all[0].reason : ''
  return <div className="co-agent-menu-list" ref={listRef} role="menu" aria-label="Actions" tabIndex={-1}>
    {model.header ? <MenuHead model={model} brief={brief} /> : null}
    {held ? <p className="co-agent-menu-held">{held}</p> : null}
    <div className="co-agent-menu-rows">
      {groups.map(([title, items]) => <Group key={title} title={title} items={items} onPick={onPick} named={model.you.length > 0} quiet={!!held} />)}
      {last.length ? <div className="co-agent-menu-apart">{last.map(item => <Choice key={item.intent} item={item} onPick={onPick} quiet={!!held} />)}</div> : null}
    </div>
    <button type="button" className="co-btn co-agent-menu-cancel" onClick={onClose}>{NAMES.cancel}</button>
  </div>
}

// `decisions` are the PR machine's decisions for `pulls`, in the same order.
// `defaultOpen` shows the list on first render, which is how the menu's own words are tested.
export function ActionsMenu({ onChoose, pulls = [], decisions = [], record = null, capabilities = null, disabled = false, variant = 'ghost', label = 'Actions', ariaLabel, align = 'end', defaultOpen = false, brief = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const sheet = usePhoneSheet()
  const root = useRef(null)
  const trigger = useRef(null)
  const list = useRef(null)
  const model = actionsMenuModel(pulls, decisions, { record, capabilities })
  useDismissableMenu(root, open && !sheet, setOpen)
  useKeepOnScreen(list, open && !sheet)
  const prepareSheet = useCallback(node => {
    if (!node) return
    // Safari taps and a resize from the popup need not leave the opener focused.
    // Set it before showModal() so the browser knows where to return focus on close.
    trigger.current?.focus({ preventScroll: true })
    const first = node.querySelector('[role=menuitem]:not([aria-disabled=true]):not([data-danger])') || node.querySelector('.co-agent-menu-cancel')
    first?.setAttribute('autofocus', '')
  }, [])
  function close() {
    setOpen(false)
    // The modal restores focus on close; the desktop popup does it itself.
    if (!sheet) trigger.current?.focus({ preventScroll: true })
  }
  function choose(intent) {
    close()
    onChoose(intent)
  }
  const choices = open ? <MenuList model={model} brief={brief} onPick={choose} onClose={close} listRef={sheet ? prepareSheet : list} /> : null
  return <div className={`co-agent-menu is-align-${align}`} ref={root}>
    <button ref={trigger} type="button" className={`co-btn ${variant === 'button' ? '' : 'co-btn-quiet '}co-agent-menu-button is-${variant}`} aria-haspopup={sheet ? 'dialog' : 'menu'} aria-expanded={open} aria-label={ariaLabel} disabled={disabled} onClick={() => setOpen(value => !value)}>
      <Icon name="act" size={16} /><span>{label}</span><Icon name="chevron" size={14} />
    </button>
    {open && sheet ? <ReviewDialog label={label} onClose={close}>{choices}</ReviewDialog> : choices}
  </div>
}
