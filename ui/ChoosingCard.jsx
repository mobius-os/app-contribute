import { ReviewFrame } from './ReviewFrame.jsx'
import { RunTag } from './RunTag.jsx'
import { Shine } from './Shine.jsx'
import { ChoicePicker, useChoicePicks } from './ChoicePicker.jsx'
import { Points, holdReason, short } from './ResponseParts.jsx'
import { openAgentConversation } from './BatchAction.jsx'
import { NAMES } from '../names.js'
import { choicesStarting, plural } from '../respond-result.js'
import { pickWords } from '../respond-choices.js'

// A saved Respond-to-feedback answer that asks the owner to choose how some points are fixed (respond-result.md, "Your choice"): the clear
// points are done and shown, each question has its options, and Continue sends the picks to the agent that asked. Nothing is posted here:
// when the agent has finished it saves a normal answer, and this card becomes the Replies-ready card.
// What the card says in each of its four states: the questions wait for the owner, their picks were just sent, the agent works on them, or it
// stopped without an answer.
const WORDS = {
  asking: result => ({ heading: 'Waiting for your choices', note: `${plural(result.choices.length, 'point', 'points')} can be fixed more than one way, and the way changes how it behaves. ${result.choices.length === 1 ? 'Pick one.' : 'Pick one for each.'}${result.points.length ? ' The rest is already done.' : ''}` }),
  starting: () => ({ heading: 'Sent to the agent', note: 'The agent is starting. This takes a few seconds.' }),
  working: () => ({ heading: 'Continuing with your choices', note: 'The agent is finishing with your choices. This card becomes Replies ready when it saves its answer.' }),
  sent: () => ({ heading: 'Your choices were sent', note: 'The agent has not saved its answer yet. Send your choices again, or open the chat.' }),
}

// What the owner sent, one line a question, for the card that waits for the agent.
function Sent({ choices, picks }) {
  return <ul className="co-response-points" aria-label="Your choices">
    {choices.map(choice => {
      const pick = picks.picks.find(item => item.choice === choice.id)
      return <li key={choice.id}>
        <span className="co-desk-chip is-you">Your choice</span>
        <span className="co-response-point"><span>{choice.title}</span><small>{pickWords(choice, pick)}</small></span>
      </li>
    })}
  </ul>
}

export function ChoosingCard({ response: view, chat = null, busy = false, error = '', readOnly = false, now = Date.now(), onContinue, onDiscard }) {
  const { result, picks } = view
  const picker = useChoicePicks(result.choices)
  const hold = holdReason(chat)
  // A message that did not reach the agent is no "starting": Send again is offered at once, with the error.
  const starting = choicesStarting(view, now) && !error && !hold
  const mode = !picks ? 'asking' : starting ? 'starting' : hold ? 'working' : 'sent'
  const working = mode === 'starting' || mode === 'working'
  const chatButton = label => <button key={label} type="button" className="co-btn" onClick={() => openAgentConversation(result.chat_id)}>{label}</button>
  const discard = <button key="discard" type="button" className="co-btn co-btn-quiet" disabled={busy} onClick={onDiscard}>{NAMES.discard}</button>
  const { heading, note } = WORDS[mode](result)
  return <ReviewFrame state={mode === 'starting' ? 'reviewing' : working ? 'idle' : 'verdict'} radius={12}>
    <div className={'co-review-box co-response is-choosing' + (working ? '' : ' is-verdict')} aria-label="Answer to the feedback">
      <RunTag kind={NAMES.respond} at={result.created_at} />
      <div className="co-review-head">
        {mode === 'starting' ? <span className="co-arc" aria-hidden="true" /> : null}
        <h4>{mode === 'working' ? <Shine>{heading}</Shine> : heading}</h4>
        <span className="co-review-version">{short(result.pr.head_sha)}</span>
      </div>
      <p className="co-review-note">{note}</p>
      {result.points.length ? <Points points={result.points} label="Points done so far" /> : null}
      {result.tests ? <p className="co-review-note">Checked: {result.tests}</p> : null}
      {picks ? <>
        <Sent choices={result.choices} picks={picks} />
        {readOnly || working ? null : <div className="co-review-actions">
          <button type="button" className="co-btn co-btn-primary" disabled={busy} onClick={() => onContinue({ again: true })}>{busy ? <Shine>Working…</Shine> : NAMES.sendAgain}</button>
          {chatButton(NAMES.openChat)}{discard}
        </div>}
        {/* Once the conversation holds the PR, the box above the card already offers its chat. */}
        {mode === 'starting' && !readOnly ? <div className="co-review-actions">{chatButton(NAMES.openChat)}</div> : null}
      </> : <>
        <ChoicePicker choices={result.choices} picker={picker} disabled={busy || readOnly} leaveRest={!readOnly}>
          {readOnly ? null : <>
            {chatButton(NAMES.replyInChat)}
            {discard}
            <button type="button" className="co-btn co-btn-primary" disabled={busy || !picker.done || Boolean(hold)} onClick={() => onContinue({ picks: picker.picks })}>{busy ? <Shine>Working…</Shine> : 'Continue with my choices'}</button>
          </>}
        </ChoicePicker>
        {hold ? <p className="co-review-note" role="status">{hold}</p> : null}
        <p className="co-review-note">Nothing is pushed or posted. After you continue, the agent finishes and this card becomes <b>Replies ready</b>, with {NAMES.postAnswer} as today.</p>
      </>}
      {error ? <p role="alert" className="co-run-error">{error}</p> : null}
    </div>
  </ReviewFrame>
}
