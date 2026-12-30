import { Fragment, createContext, useContext, useEffect, useRef, useState } from 'react'
import { sameLogin } from '../domain.js'
import { ProjectIcon } from './ProjectIcon.jsx'
import { Icon } from './Icons.jsx'

// The one layout of a row that stands for a PR, wherever it is listed (Inbox, Pull requests, Activity): which one it is and whose, the title,
// then what it changes and where it stands. The next step is a button on the row itself, on every screen (owner's choice, 2026-12-29: on a phone it
// was behind a swipe nobody found). Badges are for exceptions: a chip of tone 'problem' (something is broken or stuck) is the red badge, and every
// other chip is words with a soft fill in the facts line (review-list.js rowChips).

// A status that changes while it is on screen (the quiet update read something new) is replaced where it stands with one soft highlight:
// the new words are a new element, so the highlight plays once. The first ones never do.
function ChangingWords({ className, children }) {
  const shown = useRef(children)
  const [changes, setChanges] = useState(0)
  if (shown.current !== children) { shown.current = children; setChanges(count => count + 1) }
  return <span key={changes} className={className + (changes ? ' is-changed' : '')}>{children}</span>
}
const isProblem = chip => chip.tone === 'problem'
const inLine = label => label.charAt(0).toLowerCase() + label.slice(1)
// The soft fill behind a status: the accent for the owner's own move, green with a tick for good, amber for changes asked for, and neutral (no
// class) for everything that waits.
const STATUS_FILL = { owner: ' is-you', you: ' is-you', good: ' is-good', changes: ' is-changes' }
const STATUS_ICON = { good: 'check', changes: 'x' }
export function RowStatus({ chips }) {
  return chips.filter(chip => !isProblem(chip)).map((chip, index) => <ChangingWords key={index} className={'co-row-status' + (STATUS_FILL[chip.tone] || '')}>{STATUS_ICON[chip.tone] ? <Icon name={STATUS_ICON[chip.tone]} size={12} /> : null}{inLine(chip.label)}</ChangingWords>)
}
export function RowProblem({ chips }) {
  const problem = chips.find(isProblem)
  return problem ? <ChangingWords className="co-row-problem">{problem.label}</ChangingWords> : null
}

// Whether the desk has already been on screen. A row that appears after that (the quiet update brought it in)
// fades in once, and the list moves once; the rows of the first screen simply are there.
export const RowArrivalContext = createContext(false)
export function useDeskPainted(shown) {
  const [painted, setPainted] = useState(false)
  useEffect(() => {
    if (!shown) return undefined
    const frame = requestAnimationFrame(() => setPainted(true))
    return () => cancelAnimationFrame(frame)
  }, [shown])
  return painted
}

// Whose PR it is, as the owner reads it.
export const whoOf = (author, login) => (sameLogin(author, login) ? 'you' : author || '')

// "#7 · you · 2 days ago": the parts that exist, joined by dots.
export const DotLine = ({ parts }) => parts.filter(Boolean).map((part, index) => <Fragment key={index}>{index ? ' · ' : ''}{part}</Fragment>)

// `project` is whose row it is: its icon leads the row, so apps are told apart in a list that mixes them (owner's request, 2026-12-29). `icon` is the
// state of the PR, at the start of `over`, the quiet line that names the row (repository, number, who, when); `facts` what the PR holds (size, checks, comments). `chips` are
// { label, tone }; `labels` the PR's GitHub labels. `error` is one line under the row for something that did not work. `action` is the
// row's own answer, a button lifted above the row: the title's button is stretched over the whole row, so pressing anywhere else opens it. A row
// with no `onOpen` has nowhere to go and is not a button.
export function DeskRow({ rowKey, project, icon, over = null, title, facts = null, chips = [], labels = null, error = '', action = null, onOpen = null }) {
  const [arrived] = useState(useContext(RowArrivalContext))
  const body = <>
    <ProjectIcon project={project} className="co-desk-glyph" />
    <span className="co-desk-row-main">
      <span className="co-desk-row-line">{icon}<span className="co-desk-row-over">{over}</span></span>
      <span className="co-desk-row-title">{title}</span>
    </span>
  </>
  return <div className={'co-desk-item' + (arrived ? ' is-arriving' : '')} data-desk-row={rowKey}>
    {onOpen ? <button type="button" className="co-desk-row" onClick={onOpen}>{body}</button> : <div className="co-desk-row is-static">{body}</div>}
    {facts || chips.length || labels ? <div className="co-desk-row-foot"><span className="co-row-facts">{facts}<RowProblem chips={chips} /><RowStatus chips={chips} />{labels}</span></div> : null}
    {action ? <div className="co-desk-row-act">{action}</div> : null}
    {error ? <p className="co-desk-note" role="alert">{error}</p> : null}
  </div>
}
