import { useState } from 'react'
import { deskStanding, newSince } from '../desk.js'
import { conversationCount, prKey } from '../collaboration.js'
import { lastWord } from '../pr-facts.js'
import { frameOf, neverAsked } from '../pr-standing.js'
import { listChips, rowChips } from '../review-list.js'
import { mends, rowStep } from '../next-step.js'
import { recordsForPull } from '../provenance.js'
import { ReviewFrame } from './ReviewFrame.jsx'
import { Avatar, ChangeTotal, ChecksBadge, PullLabels, PullStateIcon, TimeAgo, Who } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { DeskRow, DotLine, whoOf } from './DeskRow.jsx'
import { Shine } from './Shine.jsx'
import { NAMES, rowWord } from '../names.js'

export const repositoryLabel = project => String(project?.name || project?.canonical_repo || '').split('/').pop()

export function NewDot({ value, lastLooked }) {
  if (!newSince(value, lastLooked)) return null
  return <span className="co-newdot" title="Changed since you last looked"><span className="co-visually-hidden">Changed since you last looked. </span></span>
}

// A row's button. The first in a list is not louder than the next: every row wears the same outlined one, so a long list stays calm.
// `step` is { label, run } with an optional shorter `word` and `off`; `of` names the row for a screen reader.
export function RowButton({ step, of, busy = false }) {
  return <button type="button" className="co-btn co-desk-row-action" aria-label={`${step.label}: ${of}`} title={step.label} disabled={!!step.off || busy} aria-busy={busy || undefined} onClick={step.run}>
    {busy ? <Shine>{NAMES.asking}</Shine> : step.word || rowWord(step.label)}</button>
}

// The PR page's own next step as a row's button ({ label, run }), run by that page: it opens straight into the window or sheet the step uses, or
// onto the Review tab. Null where there is none for the owner here, or where all that is
// known is the last visit's slim copy of a review (desk-copy.js slimReviewRow), which holds neither the PR nor what may be done with it. A PR that is broken says what the agent will do about it: fix it.
export function pullStep({ project, pr, decision, records, capabilities, onOpenPull }) {
  const next = decision?.actions && pr.repository ? rowStep(decision, { pr, record: recordsForPull(records, pr)[0], capabilities }) : null
  if (!next) return null
  const [tab, intent] = next.route === 'review' ? ['review', ''] : ['conversation', next.intent]
  return { label: next.title, word: mends(decision, pr) && next.intent === 'respond' ? 'Fix' : '', run: () => onOpenPull(project, pr, tab, intent) }
}

// Size, checks and comments: the facts GitHub's own list shows, with the size on every screen (owner's request, 2026-12-29).
export function PullFacts({ pr, order = '', login = '' }) {
  const comments = conversationCount(pr)
  const last = lastWord(pr)
  return <>
    {order ? <span className="co-desk-order">{order}</span> : null}
    <ChangeTotal pr={pr} />
    <ChecksBadge pr={pr} />
    {comments ? <span className="co-pr-comments" title={`${comments} in the conversation: comments and reviews${last ? `. ${whoOf(last.who, login)} wrote last` : ''}`}><Icon name="comment" size={14} />{comments}{last ? <span className="co-last-word"><Avatar login={last.who} size={16} /><TimeAgo value={last.at} short /></span> : null}</span> : null}
  </>
}

// One PR. The whole row opens its page; the button is that page's own next step. Its status is the shared decision's words, the same the page and the repository list
// say. `quiet` leaves out the words where the list's own heading already says them; what is wrong always shows. `isListed` is a list of every PR, not
// of what waits on the owner: the button is there only where the next step is theirs, and someone else's PR says what GitHub decided of it.
export function DeskPullRow({ project, pr, request = false, quiet = false, isListed = false, order = '', lastLooked, facts, onOpenPull, login, records, capabilities }) {
  const decision = pr.titlesOnly ? null : deskStanding(pr, login, facts)
  const framed = decision ? frameOf(decision) : 'idle'
  const chips = isListed ? listChips(pr, decision, request) : decision ? rowChips(decision, pr, { requested: request }) : []
  const isTheirs = (decision?.turn === 'you' || (decision && neverAsked(decision))) && (request || decision.role === 'author' || decision.state !== 'reviewer.to_review')
  const step = !isListed || isTheirs ? pullStep({ project, pr, decision, records, capabilities, onOpenPull }) : null
  const over = [repositoryLabel(project), `#${pr.number}`, <Who login={pr.author?.login} own={login} />, pr.updatedAt ? <TimeAgo value={pr.updatedAt} short /> : null]
  return (
    <ReviewFrame state={framed} inset={3} radius={10} look="wave">
      <DeskRow project={project}
        rowKey={`pull:${prKey(pr)}`}
        icon={<PullStateIcon pr={pr} size={14} />}
        over={<DotLine parts={over} />}
        title={<><NewDot value={pr.updatedAt} lastLooked={lastLooked} />{pr.title}</>}
        facts={<PullFacts pr={pr} order={order} login={login} />}
        // An agent's work is said in words beside its light: a light alone left the owner asking what it means (2026-12-30).
        chips={quiet && decision?.turn !== 'agent' ? chips.filter(chip => chip.tone === 'problem') : chips}
        labels={quiet ? null : <PullLabels pr={pr} />}
        action={step ? <RowButton step={step} of={pr.title} /> : null}
        onOpen={() => onOpenPull(project, pr, framed === 'idle' ? 'conversation' : 'review')}
      />
    </ReviewFrame>
  )
}

// Send, on the row or the page of reviewed work. Möbius's own sheet shows exactly what goes out and asks, so neither needs a window of its own; `onSend` is
// only given where that sheet exists (index.jsx sendDirect). What went wrong stays beside the button.
export function useRowSend(onSend) {
  const [state, setState] = useState({ busy: false, error: '' })
  async function send(record, options) {
    if (state.busy) return
    setState({ busy: true, error: '' })
    let outcome
    try { outcome = await onSend(record, options) } catch { outcome = { uncertain: true } }
    const error = outcome?.ok || outcome?.pending || outcome?.cancelled || outcome?.alreadyHandled ? ''
      : outcome?.uncertain ? 'Möbius did not say whether this was sent. Sync to see where it stands; do not send it again before that.'
        : outcome?.error || 'This was not sent. Open it to see why.'
    setState({ busy: false, error })
  }
  return { ...state, send }
}
