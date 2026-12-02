import { noteWords } from '../respond-choices.js'

// The pieces of a saved answer's card that the two cards share (ResponseCard, ChoosingCard): the points, each with how it ended and
// (when the owner's pick decided it) a small "Your choice" note, and why the owner cannot act while the chat holds the PR.
// How each point ended, in the Desk's own chips (green, plain, amber): their text is already checked for contrast.
const ENDINGS = { fixed: ['Fixed', ' is-ready'], not_valid: ['Not valid', ''], out_of_scope: ['Out of scope', ' is-waiting'] }
export const short = sha => String(sha).slice(0, 7)

export function Points({ points, label = 'Points answered' }) {
  return <ul className="co-response-points" aria-label={label}>
    {points.map((point, index) => <li key={index}>
      <span className={'co-desk-chip' + ENDINGS[point.ending][1]} data-ending={point.ending}>{ENDINGS[point.ending][0]}</span>
      <span className="co-response-point">
        <span><b>{point.reviewer}</b> · {point.title}</span>
        {point.answer ? <small>{point.answer}</small> : null}
        {point.choice ? <small data-choice={point.choice.answer}><span className="co-desk-chip is-you">Your choice</span> {noteWords(point.choice)}</small> : null}
        {point.commit ? <small>Commit <code>{short(point.commit)}</code></small> : null}
      </span>
    </li>)}
  </ul>
}

// Why the owner cannot act on the answer while its conversation has the PR, or ''.
export function holdReason(chat) {
  if (chat?.state === 'needs_answer') return 'The conversation is waiting for your answer to its own card. Answer it in the chat first.'
  return chat?.state === 'running' ? 'The agent is working on this PR right now.' : ''
}
