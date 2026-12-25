import { Fragment, createContext, useContext, useEffect, useRef, useState } from 'react'
import { sameLogin } from '../domain.js'
import { SwipeReveal } from './SwipeReveal.jsx'
import { useTouchScreen } from './useTouchScreen.js'

// The one layout of a row that stands for a PR, wherever it is listed (Needs you, Review requests, My PRs, Agent runs, Merged): the title,
// then one facts line, so every row of a list has the same height. Badges are for exceptions: a chip of tone 'problem' (something is broken
// or stuck) is the red badge at the row's end, and every other chip is words with a soft fill in the facts line (review-list.js rowChips).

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
// The soft fill behind a status: the accent for the owner's own move, green for good, and neutral (no class) for everything that waits.
const STATUS_FILL = { owner: ' is-you', you: ' is-you', good: ' is-good' }
export function RowStatus({ chips }) {
  return chips.filter(chip => !isProblem(chip)).map((chip, index) => <ChangingWords key={index} className={'co-row-status' + (STATUS_FILL[chip.tone] || '')}>{inLine(chip.label)}</ChangingWords>)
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

// `chips` are { label, tone }; `labels` the PR's GitHub labels as words. `error` is one line under the row for something that did not work.
// `action` is the row's own answer, a button beside it. A row with no `onOpen` has nowhere to go and is not a button. `step` ({ title, label,
// run }, see SwipeReveal) is the row's next step: on a touch screen the row swipes left to reach it, and everywhere else the row is as it was.
export function DeskRow({ rowKey, icon, title, facts, chips = [], labels = null, error = '', aside = null, action = null, step = null, onOpen = null }) {
  const [arrived] = useState(useContext(RowArrivalContext))
  const touch = useTouchScreen()
  const body = <>
    {icon}
    <span className="co-desk-row-main">
      <span className="co-desk-row-title">{title}</span>
      <span className="co-row-facts">{facts}<RowStatus chips={chips} />{labels}</span>
    </span>
    <RowProblem chips={chips} />
    {aside}
  </>
  const item = <div className={'co-desk-item' + (action ? ' co-desk-row-split' : '') + (arrived ? ' is-arriving' : '')} data-desk-row={rowKey}>
    {onOpen ? <button type="button" className="co-desk-row" onClick={onOpen}>{body}</button> : <div className="co-desk-row is-static">{body}</div>}
    {error ? <p className="co-desk-note" role="alert">{error}</p> : null}
    {action}
  </div>
  return step && touch ? <SwipeReveal step={step}>{item}</SwipeReveal> : item
}
