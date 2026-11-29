import { useState } from 'react'
import { ReviewFrame } from './ReviewFrame.jsx'
import { MarkdownView, isPngDataUrl } from './MarkdownView.jsx'
import { PullFiles } from './PullFiles.jsx'
import { openAgentConversation } from './BatchAction.jsx'
import { ConfirmWindow } from './ConfirmWindow.jsx'
import { Icon } from './Icons.jsx'
import { RunTag } from './RunTag.jsx'
import { copyToClipboard } from './clipboard.js'
import { NAMES } from '../names.js'
import { reviewDate } from '../review-copy.js'
import { COPY_REPLIES, POSTING_SILENCE_MINUTES, SCREENSHOT_FOLDER, TAKE_BACK, changesFrontEnd, chatStarting, discardQuestion, planSteps, postOffReason, repliesText, stepDone } from '../respond-result.js'
import { screenshotCountText } from '../domain.js'
import { useScreenshots } from './useScreenshots.js'
import { Shine } from './Shine.jsx'

// A saved Respond-to-feedback answer on its PR's Review tab: what each point came to, the replies word for word, the commits and
// changed files, and what Post will do. Reading it is the owner's side of the approval; Post only writes the decision (respond-flow.js).
// How each point ended, in the Desk's own chips (green, plain, amber): their text is already checked for contrast.
const ENDINGS = { fixed: ['Fixed', ' is-ready'], not_valid: ['Not valid', ''], out_of_scope: ['Out of scope', ' is-waiting'] }
const HEADINGS = { ready: 'Replies ready', approved: 'Not started yet', posting: 'Posting…', failed: 'Posting stopped', stale: 'Out of date', posted: 'Posted' }
// Amber while it waits on you, travelling while it posts, plain once it is out of date or done.
const FRAMES = { ready: 'verdict', approved: 'verdict', failed: 'verdict', posting: 'reviewing', stale: 'idle', posted: 'idle' }
// For the first 30 s after Post the chat is only starting: the card says so (a spinner, the travelling frame) and offers no Send again.
const STARTING = { heading: 'Sent to the chat', line: 'The chat is starting. This takes a few seconds.' }
const PLAN_HEADINGS = { posting: 'What Post is doing', failed: 'What Post is doing', posted: 'What went out' }
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`
const short = sha => String(sha).slice(0, 7)
const sentence = text => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`)
const sum = (files, key) => files.reduce((total, file) => total + file[key], 0)

// The changed files in the shape the Files tab shows them.
const filesData = result => ({
  files: result.files.map(file => ({ filename: file.path, status: file.status, additions: file.added, deletions: file.removed, patch: file.patch, previous_filename: file.previous_path })),
  totals: { files: result.files.length, additions: sum(result.files, 'added'), deletions: sum(result.files, 'removed') },
})

function statusLine({ status, result }, pr, starting, canTakeBack) {
  // "Nov 6, 09:30": when the answer was written names the version it was built on; empty when the time does not read.
  const answered = reviewDate(result.created_at, true)
  const builtOn = answered ? `the version of ${answered}` : short(result.pr.head_sha)
  switch (status) {
    case 'ready': return `${plural(result.points.length, 'point', 'points')} answered · built on ${builtOn}`
    case 'stale': return `The PR changed after this answer (${short(result.pr.head_sha)} → ${short(pr.headRefOid)}). Nothing was posted.`
    case 'approved': return starting ? STARTING.line : `The chat has not started yet. Send it again, ${canTakeBack ? `take ${NAMES.postAnswer} back, ` : ''}or open the chat.`
    case 'posting': return `The chat is posting this now. Each step is ticked as it is done. If no step goes out for ${POSTING_SILENCE_MINUTES} minutes, it shows as stopped and you can try again.`
    case 'failed': return `Stopped at ${result.error?.step || 'a step'}: ${sentence(result.error?.message || 'unknown error')} The ticked steps went out and a second try skips them. A reply that may have reached GitHub is only looked for on a second try, never sent again.`
    default: return 'Everything below went out.'
  }
}

// Why Post is off while the answer is otherwise ready.
function holdReason(chat) {
  if (chat?.state === 'needs_answer') return 'The conversation is waiting for your answer to its own card. Answer it in the chat first.'
  return chat?.state === 'running' ? 'The agent is working on this PR right now.' : ''
}
// Post approves the images it uploads, so it stays off until each one is on screen with the bytes the answer was saved with.
const imagesReason = unseen => (unseen ? `Post is off until ${unseen === 1 ? 'the screenshot it uploads shows' : 'every screenshot it uploads shows'} here, read from what was saved.` : '')

function Points({ points }) {
  return <ul className="co-response-points" aria-label="Points answered">
    {points.map((point, index) => <li key={index}>
      <span className={'co-desk-chip' + ENDINGS[point.ending][1]} data-ending={point.ending}>{ENDINGS[point.ending][0]}</span>
      <span className="co-response-point">
        <span><b>{point.reviewer}</b> · {point.title}</span>
        {point.answer ? <small>{point.answer}</small> : null}
        {point.commit ? <small>Commit <code>{short(point.commit)}</code></small> : null}
      </span>
    </li>)}
  </ul>
}

// The answer's screenshots as the description shows them, each tagged with where the app reads its bytes.
const responseShots = result => ({ id: result.id, plan: { screenshots: result.screenshots.map(shot => ({ ...shot, storagePath: `${SCREENSHOT_FOLDER}${result.id}/${shot.name}` })) } })
// An image counts as seen only once its bytes were read and matched the digest the owner approves (useScreenshots resolves nothing else).
const unseenScreenshots = (result, images) => result.screenshots.filter(shot => !isPngDataUrl(images?.[shot.name]))

// Every screenshot Post uploads, each shown here on its own. Whether the description shows an image depends on how it names it (inside a
// comment or as a plain link it shows nothing), so approving the images must never depend on the description.
export function AttachedScreenshots({ result, images, open = true }) {
  const { screenshots } = result
  return <details className="co-task-details" open={open}>
    <summary>{plural(screenshots.length, 'screenshot', 'screenshots')} Post will upload</summary>
    <ul className="co-response-shots">
      {screenshots.map(shot => <li key={shot.name}>
        {isPngDataUrl(images?.[shot.name]) ? <img className="co-markdown-shot" src={images[shot.name]} alt={shot.alt} /> : <span className="co-markdown-shot-pending">{`Screenshot: ${shot.alt}`}</span>}
        <small><code>{shot.name}</code> · {shot.alt}</small>
      </li>)}
    </ul>
    <p className="co-shot-note">{screenshotCountText(screenshots.length)} will be uploaded to {result.pr.head_repo}, on a branch only screenshots go to, so the replies or description can show {screenshots.length === 1 ? 'it' : 'them'}.</p>
  </details>
}

function Details({ result, open, images }) {
  const { commits, files, replies, description, screenshots } = result
  return <>
    <details className="co-task-details" open={open}><summary>{plural(replies.length, 'reply', 'replies')}, word for word</summary>
      {replies.map((reply, index) => <div className="co-response-reply" key={index}>
        {reply.reply_to ? <small>In reply to comment {reply.reply_to}</small> : null}<MarkdownView markdown={reply.body} images={images} /></div>)}
    </details>
    {description !== null ? <details className="co-task-details" open={open && screenshots.length > 0}><summary>New description</summary>
      <MarkdownView markdown={description} images={images} />
      <p className="co-review-note">This replaces the PR description. A concurrent GitHub edit could be overwritten; new review evidence usually belongs in a reply.</p>
    </details> : null}
    {screenshots.length ? <AttachedScreenshots result={result} images={images} open={open} /> : null}
    {commits.length || files.length ? <details className="co-task-details"><summary>Changes: {plural(commits.length, 'commit', 'commits')} · {plural(files.length, 'file', 'files')} · +{sum(files, 'added')} −{sum(files, 'removed')}</summary>
      <ul className="co-response-commits">{commits.map(commit => <li key={commit.sha}><code>{short(commit.sha)}</code> {commit.title}</li>)}</ul>
      <PullFiles data={filesData(result)} />
    </details> : null}
    {open && changesFrontEnd(result) && !screenshots.length ? <p className="co-review-note" role="status" data-missing-screenshots>This answer changes front-end files but adds no screenshots. They are required for any front-end change: ask for another pass, or say in a reply why none can show it.</p> : null}
    {result.tests ? <p className="co-review-note">Checked: {result.tests}</p> : null}
  </>
}

// The steps, ticked as the helper records them once Post has started; otherwise just the plan.
function Steps({ result, status }) {
  const going = ['posting', 'failed', 'posted'].includes(status)
  return <div className="co-response-plan">
    <h5>{PLAN_HEADINGS[status] || 'What Post will do, in this order'}</h5>
    <ol className={'co-response-steps' + (going ? ' is-going' : '')}>
      {planSteps(result).map(step => {
        const done = status === 'posted' || stepDone(result, step.key)
        return <li key={step.key} className={going ? 'is-' + (done ? 'done' : 'todo') : undefined}>
          {going ? <span className="co-step-mark" aria-hidden="true">{done ? <Icon name="check" size={13} /> : null}</span> : null}
          <span>{step.text}{going ? <span className="co-visually-hidden">{done ? ' — done' : ' — not done yet'}</span> : null}</span>
        </li>
      })}
    </ol>
    {status === 'posted' ? <ul className="co-response-links">
      {result.receipts.replies.map(reply => <li key={reply.index}><a href={reply.url} target="_blank" rel="noopener noreferrer">Reply {reply.index + 1}</a></li>)}
    </ul> : null}
  </div>
}

// For a Möbius that cannot Post: every reply with what it answers, to post by hand. "Copied" shows only once the write succeeded;
// otherwise it says so, and the replies stay on this card to copy by hand.
function CopyReplies({ result }) {
  const [done, setDone] = useState('')
  const label = done === 'copied' ? 'Copied' : done === 'failed' ? 'Couldn’t copy' : COPY_REPLIES
  // An answer of commits alone has no replies; the button stays, because the reason names it.
  return <button type="button" className="co-btn" disabled={!result.replies.length} onClick={async () => {
    setDone(await copyToClipboard(repliesText(result)) ? 'copied' : 'failed')
    window.setTimeout(() => setDone(''), 1500)
  }}><Icon name={done === 'copied' ? 'check' : 'copy'} size={16} /><span>{label}</span></button>
}

// Why Post, Send again and Try again are off, or ''. Möbius's own confirmation (the gate) comes before anything about the chat or the screenshots.
const postBlocker = ({ status, result }, chat, ownerGrant, unseen) => (ownerGrant ? (status === 'ready' ? holdReason(chat) || imagesReason(unseen) : '') : postOffReason(status, result.replies.length > 0))

function Actions({ view, chat, unseen, busy, readOnly, ownerGrant, starting, onPost, onDiscard, onRespondAgain, onWithdraw }) {
  const { status, result } = view
  const [asking, setAsking] = useState(false)
  const blocked = postBlocker(view, chat, ownerGrant, unseen)
  // A stopped answer that already put something on GitHub asks first, and says that Discard leaves it there; one that sent nothing is
  // discarded at once, like a ready one.
  const question = status === 'failed' ? discardQuestion(result) : null
  // Offered exactly when the card says Post is off (the reason names it).
  const copy = ownerGrant ? null : <CopyReplies key="copy" result={result} />
  const chatButton = label => <button key={label} type="button" className="co-btn" onClick={() => openAgentConversation(result.chat_id)}>{label}</button>
  if (readOnly || status === 'posted') return null
  const buttons = {
    ready: [<button key="post" type="button" className="co-btn co-btn-primary" disabled={busy || !!blocked} onClick={() => onPost(false)}>{busy ? <Shine>Working…</Shine> : NAMES.postAnswer}</button>, copy, chatButton(NAMES.replyInChat),
      <button key="discard" type="button" className="co-btn co-btn-quiet" disabled={busy} onClick={onDiscard}>{NAMES.discard}</button>],
    // The chat did not start: the owner sends it again, or takes Post back (nothing was posted, the answer is ready again). Taking it back
    // publishes nothing, so it does not wait for the host's confirmation; it is there when the caller can do it.
    approved: starting ? [copy, chatButton(NAMES.openChat)] : [<button key="again" type="button" className="co-btn co-btn-primary" disabled={busy || !!blocked} onClick={() => onPost(true)}>{busy ? <Shine>Working…</Shine> : NAMES.sendAgain}</button>, copy, chatButton(NAMES.openChat),
      onWithdraw ? <button key="withdraw" type="button" className="co-btn co-btn-quiet" disabled={busy} onClick={onWithdraw}>{TAKE_BACK}</button> : null],
    failed: [<button key="retry" type="button" className="co-btn co-btn-primary" disabled={busy || !!blocked} onClick={() => onPost(true)}>{busy ? <Shine>Working…</Shine> : NAMES.tryAgain}</button>, copy, chatButton(NAMES.openChat),
      <button key="discard" type="button" className="co-btn co-btn-quiet" disabled={busy} onClick={question ? () => setAsking(true) : onDiscard}>{NAMES.discard}</button>],
    posting: [chatButton(NAMES.openChat)],
    // A second pass is offered only when the PR logic still allows one.
    stale: [onRespondAgain ? <button key="again" type="button" className="co-btn co-btn-primary" disabled={busy} onClick={onRespondAgain}>{NAMES.respondAgain}</button> : null,
      <button key="discard" type="button" className="co-btn co-btn-quiet" disabled={busy} onClick={onDiscard}>{NAMES.discard}</button>],
  }[status]
  return <>
    {['ready', 'approved', 'failed'].includes(status) && blocked ? <p className="co-review-note" role="status">{blocked}</p> : null}
    <div className="co-review-actions">{buttons}</div>
    {asking && question ? <ConfirmWindow label="Confirm discarding the answer" eyebrow={`${result.repo} #${result.number}`} title={question.title} text={question.text} keep="Keep" confirm={NAMES.discard} working="Discarding…"
      busy={busy} onKeep={() => setAsking(false)} onConfirm={() => { setAsking(false); onDiscard() }} /> : null}
  </>
}

// `ownerGrant`: Möbius confirms Post on its own sheet (respond-result.js, THE GATE; owner-grant.js). Off unless the caller says it is on.
// `now` is the time the card judges "just sent" by (the tests set it).
export function ResponseCard({ pr, response: view, chat = null, busy = false, error = '', readOnly = false, ownerGrant = false, now = Date.now(), onPost, onDiscard, onRespondAgain, onWithdraw }) {
  const { status, result } = view
  const screenshots = useScreenshots(responseShots(result), true)
  // While the chat holds the PR (it works, or waits on a card of its own) its box above is the one that asks for you.
  const held = status === 'ready' && Boolean(holdReason(chat))
  // A failed message to the chat is no "starting": Send again is offered at once, with the error.
  const starting = chatStarting(view, now) && !error
  const asks = ['ready', 'approved', 'failed'].includes(status) && !held && !starting
  return <ReviewFrame state={held ? 'idle' : starting ? 'reviewing' : FRAMES[status]} radius={12}>
    <div className={'co-review-box co-response is-' + status + (asks ? ' is-verdict' : '')} aria-label="Answer to the feedback">
      <RunTag kind={NAMES.respond} at={result.created_at} />
      <div className="co-review-head">
        {status === 'posting' || starting ? <span className="co-arc" aria-hidden="true" /> : null}
        <h4>{status === 'posting' && !starting ? <Shine>{HEADINGS.posting}</Shine> : starting ? STARTING.heading : HEADINGS[status]}</h4>
        <span className="co-review-version">{short(result.pr.head_sha)}{status === 'posted' && result.tip_sha ? ` → ${short(result.tip_sha)}` : ''}</span>
      </div>
      <p className="co-review-note">{statusLine(view, pr, starting, Boolean(onWithdraw) && !readOnly)}</p>
      {status === 'ready' ? <p className="co-response-fresh">The PR has not changed since this answer.</p> : null}
      {status === 'posted' ? null : <Points points={result.points} />}
      {status === 'posted' ? null : <Details result={result} open={['ready', 'approved', 'stale'].includes(status)} images={screenshots.images} />}
      {status === 'stale' ? null : <Steps result={result} status={status} />}
      {error ? <p role="alert" className="co-run-error">{error}</p> : null}
      <Actions view={view} chat={chat} unseen={unseenScreenshots(result, screenshots.images).length} busy={busy} readOnly={readOnly} ownerGrant={ownerGrant} starting={starting} onPost={onPost} onDiscard={onDiscard} onRespondAgain={onRespondAgain} onWithdraw={onWithdraw} />
    </div>
  </ReviewFrame>
}
