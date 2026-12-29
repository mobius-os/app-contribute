import { nextStepModel } from '../next-step.js'
import { NAMES } from '../names.js'

// The PR page's one status box: what is wrong (a badge, only when something is), one sentence, and the one filled button for the
// next step (a question's pointer is a link that opens the Review tab, so it is reachable from any tab), together under the facts line. The Actions menu and the Review tab keep
// their own copies of the sentence, each worded for its place.
// `bar`: the same button on its own, for the sticky bar at the foot of a phone's PR page. Only one of the two
// buttons is ever on screen (CSS), so there is one next step, never a pair.
// What a review adds to the sentence stands in it too (`flag`, feedback-flag.js); `onRead` goes to the comment itself. `pending`: those
// words can still change with the conversation being read, so their place is kept and they are not shown.
// `onAnswer` answers an agent's question that waits beside something more urgent (the merge queue, an unconfirmed send).
// `onOpenChat` opens the conversation of the PR's agent job. While it works, the panel offers it as a link; when it
// asks you something, opening it is the filled button (reading and answering changes nothing on the PR, so a stale
// or read-only page does not disable it). Without a known conversation the question points to the Review tab.
export function NextStep({ decision, pr = null, record, capabilities, disabled = false, bar = false, failedChecks, flag = null, askedAt = '', pending = false, onRead, onAnswer = null, onChoose, onReviewTab, onChecksTab, onSync, onOpenChat = null }) {
  const model = nextStepModel(decision, { pr, record, capabilities, failedChecks, flag, askedAt, asks: !!onAnswer })
  if (!model) return null
  const run = { menu: () => onChoose?.(model.primary.intent), review: () => onReviewTab?.(), checks: onChecksTab, sync: () => onSync?.() }
  const step = model.answer && onOpenChat ? <button type="button" className="co-btn co-btn-primary" onClick={onOpenChat}>{NAMES.answerInChat}</button>
    : model.primary?.href ? <a className="co-btn co-btn-primary" href={model.primary.href} target="_blank" rel="noopener noreferrer">{model.primary.title}</a>
    : model.primary ? <button type="button" className="co-btn co-btn-primary" disabled={disabled} onClick={run[model.primary.route]}>{model.primary.title}</button> : null
  if (bar) return step ? <div className="co-decision-bar" role="group" aria-label="Next step">{step}</div> : null
  const pointer = model.pointer && !(model.answer && onOpenChat)
  return <section className="co-next-step" data-turn={decision?.turn} aria-label="Next step">
    {model.problem ? <span className="co-row-problem">{model.problem}</span> : null}
    <p className="co-next-hint">{model.hint}{model.more ? <span className="co-next-more" style={pending ? { visibility: 'hidden' } : undefined}>{model.hint ? '. ' : ''}{model.more}</span> : null}{model.hint && pointer ? ' ' : ''}{pointer ? <button type="button" className="co-next-pointer" onClick={() => onReviewTab?.()}>{model.pointer}</button> : null}</p>
    {model.chat && onOpenChat ? <button type="button" className="co-next-chat" onClick={onOpenChat}>{NAMES.openChat}</button> : null}
    {onAnswer ? <button type="button" className="co-next-chat" onClick={onAnswer}>{NAMES.answerInChat}</button> : null}
    {model.read ? <button type="button" className="co-next-chat" onClick={onRead}>{NAMES.readReview}</button> : null}
    {step}
  </section>
}
