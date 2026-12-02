import { useId, useState } from 'react'
import { AGENT, NONE, OTHER, MAX_OTHER_TEXT, allAnswered, answeredCount, leaveRestToAgent, picksFrom } from '../respond-choices.js'

// The one picker for "Your choice": a saved Respond answer in the PR's Review tab (ChoosingCard) and a follow-up agent's hand-back on the
// PR page (PullEscalation) ask the owner the same way. What the questions say is plain text, never markdown: it may quote a reviewer.

// What the picker holds while the owner picks, and what it sends (respond-choices.js): one answer per question.
export function useChoicePicks(choices) {
  const [answers, setAnswers] = useState({})
  // Typed words stay when the owner looks at another option and comes back.
  const pick = (id, answer) => setAnswers(old => ({ ...old, [id]: { ...old[id], answer } }))
  const type = (id, text) => setAnswers(old => ({ ...old, [id]: { answer: OTHER, text } }))
  return {
    answers, pick, type,
    leaveRest: () => setAnswers(old => leaveRestToAgent(choices, old)),
    answered: answeredCount(choices, answers), total: choices.length, done: allAnswered(choices, answers), picks: picksFrom(choices, answers),
  }
}

function Option({ group, option, picked, disabled, onPick }) {
  return <label className={'co-choice-opt' + (picked ? ' is-picked' : '')}>
    <input type="radio" name={group} value={option.id} checked={picked} disabled={disabled} onChange={() => onPick(option.id)} />
    <span className="co-choice-body">
      <span className="co-choice-label">{option.label}{option.recommended ? <> <span className="co-desk-chip is-you">Recommended</span></> : null}</span>
      {option.detail ? <span className="co-choice-detail">{option.detail}</span> : null}
      {option.facts.length ? <span className="co-choice-facts">{option.facts.map((fact, index) => <span key={index} className="co-desk-chip">{fact}</span>)}</span> : null}
    </span>
  </label>
}

// "Something else…" is the owner's own way: it takes words, and without them the question is not answered yet.
function OtherOption({ group, entry, disabled, onPick, onType }) {
  const picked = entry?.answer === OTHER
  return <label className={'co-choice-opt' + (picked ? ' is-picked' : '')}>
    <input type="radio" name={group} value={OTHER} checked={picked} disabled={disabled} onChange={() => onPick(OTHER)} />
    <span className="co-choice-body">
      <span className="co-choice-label">Something else…</span>
      <span className="co-choice-detail">Tell the agent how you want it.</span>
      {picked ? <textarea className="co-choice-text" aria-label="How you want it done" rows={3} maxLength={MAX_OTHER_TEXT} value={entry.text || ''} disabled={disabled} autoFocus
        onChange={event => onType(event.target.value)} /> : null}
    </span>
  </label>
}

function Question({ choice, entry, picker, disabled }) {
  const group = `${useId()}-${choice.id}`
  const pick = answer => picker.pick(choice.id, answer)
  // The agent taking its own recommended option is what "Let the agent choose the rest" leaves: no option is lit, and the question says so.
  const rest = entry?.answer === AGENT
  return <div className="co-choice-q" role="radiogroup" aria-labelledby={`${group}-title`}>
    <div className="co-choice-head">
      <span className="co-desk-chip is-waiting">Your choice</span>
      {choice.reviewer ? <span>{choice.reviewer}</span> : null}
      {choice.where ? <code>{choice.where}</code> : null}
    </div>
    <p className="co-choice-title" id={`${group}-title`}>{choice.title}</p>
    <p className="co-choice-ask">{choice.ask}</p>
    {choice.options.map(option => <Option key={option.id} group={group} option={option} picked={entry?.answer === option.id} disabled={disabled} onPick={pick} />)}
    <OtherOption group={group} entry={entry} disabled={disabled} onPick={pick} onType={text => picker.type(choice.id, text)} />
    <label className={'co-choice-opt' + (entry?.answer === NONE ? ' is-picked' : '')}>
      <input type="radio" name={group} value={NONE} checked={entry?.answer === NONE} disabled={disabled} onChange={() => pick(NONE)} />
      <span className="co-choice-body">
        <span className="co-choice-label">Don’t change it</span>
        <span className="co-choice-detail">The agent replies to the reviewer and explains why instead.</span>
      </span>
    </label>
    {rest ? <p className="co-choice-rest" role="status">Left to the agent: it takes the recommended option. Pick one above to choose yourself.</p> : null}
  </div>
}

// The questions, then the foot: how many are answered on the left (and `note`, what happens next), the buttons on the right (`children`).
// `leaveRest` offers "Let the agent choose the rest" among them. The caller turns `picker.picks` (null until every question has an answer)
// into its own request.
export function ChoicePicker({ choices, picker, disabled = false, note = '', leaveRest = false, children }) {
  const left = picker.total - picker.answered
  return <>
    <div className="co-choice-list">
      {choices.map(choice => <Question key={choice.id} choice={choice} entry={picker.answers[choice.id]} picker={picker} disabled={disabled} />)}
    </div>
    <div className="co-choice-foot">
      <small role="status">{note ? `${note} · ` : ''}{picker.answered} of {picker.total} chosen{left && leaveRest ? ' · or let the agent choose the rest' : ''}</small>
      <div className="co-review-actions">
        {leaveRest ? <button type="button" className="co-btn" disabled={disabled || !left} onClick={picker.leaveRest}>Let the agent choose the rest</button> : null}
        {children}
      </div>
    </div>
  </>
}
