import { useId, useState } from 'react'
import { FIX_AND_MERGE_LEVELS, FIX_AND_MERGE_REASON, fixAndMergeMessage, fixAndMergePlan } from '../review-copy.js'
import { NAMES } from '../names.js'
import { ReviewDialog } from './ReviewDialog.jsx'
import { takeoverCapabilityBlocker } from './ReviewConfirmation.jsx'
import { WindowChoice } from './WindowChoice.jsx'
import { WindowHead } from './WindowHead.jsx'

const numbers = jobs => jobs.map(({ pr }) => `#${pr.number}`).join(', ')
const CHOICES = Object.entries(FIX_AND_MERGE_LEVELS).map(([key, { label }]) => [key, label])

// Review, fix and merge over the ticked PRs. Nothing starts here: it opens a new chat with the message ready, and the
// owner's own Send is both the start and the permission the message describes.
export function FixAndMerge({ pulls, decisions, capabilities, onOpened, onClose }) {
  const titleId = useId()
  const [level, setLevel] = useState('merge')
  const { reviewOnly, takenOver } = fixAndMergePlan(pulls, decisions)
  const reasons = [...new Set(reviewOnly.map(({ reason }) => reason))]
  // An older Möbius pushes without asking, so it cannot keep what the window promises.
  const blocker = takeoverCapabilityBlocker({ capabilities }) || (reviewOnly.length === pulls.length ? 'The agent may fix none of these. Choose Review each instead.' : '')
  function openChat() {
    window.parent.postMessage({ type: 'moebius:new-chat', draft: fixAndMergeMessage(pulls, decisions, level) }, '*')
    onOpened()
  }
  return <ReviewDialog onClose={onClose} label={NAMES.reviewFixMerge}>
    <section className="co-review-window is-sized" aria-labelledby={titleId}>
      <WindowHead title={NAMES.reviewFixMerge} titleId={titleId} pulls={pulls} />
      <div className="co-rw-body">
        <WindowChoice question="How far may it go alone?" choices={CHOICES} value={level} onChange={setLevel} />
        <p className="co-rw-note is-centred">{FIX_AND_MERGE_LEVELS[level].note}</p>
        {reasons.map(reason => <p key={reason} className="co-rw-note">Only reviewed: {numbers(reviewOnly.filter(job => job.reason === reason))}. {reason}</p>)}
        {takenOver.length ? <p className="co-rw-note">Posted on {numbers(takenOver)} when its turn comes: “Taking this PR over: {FIX_AND_MERGE_REASON}”</p> : null}
      </div>
      <footer className="co-rw-foot">
        <p>{blocker || 'A new chat opens with your instructions ready. Press Send there to start.'}</p>
        <div className="co-rw-actions">
          <button type="button" className="co-btn" onClick={onClose}>{NAMES.cancel}</button>
          <button type="button" className="co-btn co-btn-primary" disabled={!!blocker} onClick={openChat}>{NAMES.openChat}</button>
        </div>
      </footer>
    </section>
  </ReviewDialog>
}
