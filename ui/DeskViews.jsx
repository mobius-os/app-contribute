import { useState } from 'react'
import { INBOX_STEPS, authoredPulls, deskStanding, feedbackPull, incomingCutWords, recordPull, preparingRows, projectNeedsRows, reasonIsOver, runsCutWords, unaskedRows, waitingOnOthers } from '../desk.js'
import { prKey, reviewForPull } from '../collaboration.js'
import { savedFindings } from '../address-feedback.js'
import { findingsAnswered } from '../pr-facts.js'
import { frameState, reviewForRecord } from '../review-frame.js'
import { ReviewFrame } from './ReviewFrame.jsx'
import { rowChips } from '../review-list.js'
import { actionOf } from '../pr-machine.js'
import { SAYS_COMMENT } from '../next-step.js'
import { canOpenForReview } from '../ready-offer.js'
import { sendIsConfirmedByMobius } from '../contribution-policy.js'
import { handedBack, runUnitRecords } from '../run.js'
import { attentionChip, groupNote, lookAtReason } from './AttentionList.jsx'
import { PullStateIcon, TimeAgo, Who } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { DeskRow, DotLine } from './DeskRow.jsx'
import { DeskPullRow, PullFacts, RowButton, pullStep, repositoryLabel, useRowSend } from './DeskPullRow.jsx'
import { StepSection, EmptyView } from './Envelope.jsx'
import { ActivityView, ReviewRow } from './ActivityView.jsx'
import { PullsView } from './PullsView.jsx'
import { WaitingOnOthers } from './WaitingOnOthers.jsx'
import { NAMES } from '../names.js'
import { runRowWords } from '../project-run-copy.js'
import { recordChange } from '../diff.js'
import { Shine } from './Shine.jsx'

const matches = (query, ...parts) => !query.trim()
  || parts.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())

// What a saved-work row says: the PR's own words where they already give the owner's next step, else the reason it is listed. A blocker
// GitHub has not repeated yet (a conflict it is still working out) is the row's badge; one GitHub now says is over is not.
const isNews = item => lookAtReason(item).key === 'feedback'
function attentionChips(item, pr, decision) {
  const reason = attentionChip(item)
  if (!decision) return [reason]
  const chips = rowChips(decision, pr)
  const saysNextStep = decision.turn === 'you' && chips.length > 0
  if (handedBack(item)) return saysNextStep ? chips : [reason]
  if (reasonIsOver(item, pr)) return chips.length ? chips : [{ label: decision.label, tone: 'quiet' }]
  const given = reason.tone === 'problem' ? chips.some(chip => chip.tone === 'problem')
    : saysNextStep && (reason.tone !== 'you' || decision.state === 'author.feedback' || (isNews(item) && SAYS_COMMENT.has(decision.state)))
  return given ? chips : [...chips, reason]
}

// A saved-work card (reviewed work to send, review feedback, a decision) in the same layout as a PR row. `onSend` sends the one reviewed record
// from the row; without it the row's button opens the record, where Send is.
function DeskAttentionRow({ project, item, pr, decision, login, onSelect, action = null, onSend = null }) {
  const sending = useRowSend(onSend)
  const record = item.record
  const sendable = item.kind === 'publish' && onSend && runUnitRecords(item).length === 1 && sendIsConfirmedByMobius(record)
  const step = sendable ? { label: NAMES.sendToGitHub, run: () => sending.send(record) } : action
  const detectedAt = record?.attention?.detected_at || (record?.number ? '' : record?.updated_at)
  const number = record?.number
  const over = [repositoryLabel(project), number ? `#${number}` : null, pr ? <Who login={pr.author?.login} own={login} /> : null, detectedAt ? <TimeAgo value={detectedAt} short /> : null, groupNote(item)]
  return (
    <DeskRow project={project}
      rowKey={`decision:${item.id}`}
      icon={pr ? <PullStateIcon pr={pr} size={14} /> : <Icon name={number ? 'pull' : 'draft'} size={14} className="co-icon co-desk-attention-icon" />}
      over={<DotLine parts={over} />}
      title={number ? item.label.replace(/^#\d+\s+/, '') : item.label}
      facts={<PullFacts pr={pr || recordChange(record)} />}
      chips={item.kind === 'publish' ? [] : attentionChips(item, pr, decision)}
      action={step ? <RowButton step={step} of={item.label} busy={sending.busy} /> : null}
      error={sending.error}
      onOpen={() => onSelect(item)}
    />
  )
}

// A project's agent run that stopped, failed, asks you or never started: one row under To check; it opens the project, where the run's own controls are.
// A stopped, failed or unsent run carries a quiet Dismiss beside it, which records on the project's cycle record that nothing more is wanted of it.
function DeskRunRow({ project, run, onOpenProject, onDismissRun }) {
  const words = runRowWords(run.state)
  const [state, setState] = useState({ busy: false, failed: false })
  const since = Number.isFinite(run.since) ? new Date(run.since * 1000).toISOString() : ''
  async function dismiss() {
    setState({ busy: true, failed: false })
    const done = await onDismissRun(run.key, run.k).catch(() => false)
    setState({ busy: false, failed: !done })
  }
  const action = words.dismiss && onDismissRun
    ? <button type="button" className="co-btn co-desk-row-action" title={words.dismiss.hint} disabled={state.busy} aria-busy={state.busy || undefined}
      aria-label={`${words.dismiss.label}: ${words.title}, ${project.name}`} onClick={dismiss}>{words.dismiss.label}</button>
    : null
  return <DeskRow project={project}
    icon={<Icon name="cycle" size={14} className="co-icon co-desk-attention-icon" />}
    over={<DotLine parts={[repositoryLabel(project), since ? <TimeAgo value={since} short /> : null]} />}
    title={words.title}
    chips={[{ label: words.label, tone: words.tone }]}
    error={state.failed ? words.dismiss.failed : ''}
    action={action}
    onOpen={() => onOpenProject?.(project.key)} />
}

// The note a cut list of review runs wears (desk.js runsCutWords), with the way to read older finished ones.
function RunsCut({ cut, view }) {
  const words = runsCutWords(cut, view)
  if (!words) return null
  return <div className="co-pr-note" role="status">
    <p>{words.text}</p>
    {cut.error ? <p role="alert">{cut.error}</p> : null}
    {words.action ? <button type="button" className="co-btn" disabled={cut.busy} aria-busy={cut.busy} onClick={cut.onMore}>{cut.busy ? <Shine>Reading older reviews…</Shine> : words.action}</button> : null}
  </div>
}

// The owner's PRs come from one page of GitHub's search: say so when it was full (desk.js incomingCutWords).
function IncomingCut({ cut, view }) {
  const text = incomingCutWords(cut, view)
  return text ? <p className="co-pr-note" role="status">{text}</p> : null
}

// One project's rows of the Inbox, each with the section that holds it (`step`: an INBOX_STEPS key, 'unasked' or 'prepare'). The rows are desk.js needsRows,
// unaskedRows and preparingRows, the same lists the counts are made from.
function inboxRows(project, context) {
  const { login, decisionsFor, lastLooked, query, runs, chats, responses, ignored, projectRuns, endedPulls, reviewEntries, records, capabilities, onOpenPull, onOpenRecord, onOpenProject, onDismissRun, onSend } = context
  const facts = { runs, chats, responses, ignored, projectRuns, endedPulls }
  const all = decisionsFor(project)
  const ownPulls = authoredPulls(project.incomingReviews, login)
  // Your own agent review of your own PR found problems at its current version:
  // the row offers the fix itself, and opens the PR straight into it.
  const fixAction = (target, pr, decision) => {
    const review = pr ? reviewForPull(runs, pr) : null
    // Findings a posted reply has answered are not listed again (pr-facts.js findingsAnswered).
    if (!pr || !savedFindings(review, ignored, { answered: findingsAnswered(responses, pr, review) })) return null
    // The machine decides whether Respond may start; a draft that already deals with the findings turns it off.
    if (!actionOf(decision, 'respond')?.enabled) return null
    return { label: NAMES.fixFindings, run: () => onOpenPull(project, target, 'review', 'respond') }
  }
  const openDecision = (item, intent) => {
    // Why a send did not go through is on the page of the unsent work; its PR's page does not know of it.
    const target = item.needs === 'send' ? null : feedbackPull(item) || (item.kind === 'mark_ready' && recordPull(item.record))
    if (target) onOpenPull(project, target, 'conversation', intent)
    else onOpenRecord(project, item)
  }
  // What a saved-work row's button does when the row itself cannot do it: it opens the record, on the step it names.
  const openAction = item => {
    const open = label => ({ label, run: () => openDecision(item) })
    if (item.kind === 'publish') return open(NAMES.sendToGitHub)
    // A drafted issue or reply goes out from the conversation it was written in, which its page leads to.
    if (item.kind === 'request') return open('Open')
    if (item.needs === 'send') return open('See why')
    if (item.kind === 'checking_source') return { ...open(NAMES.sendToGitHub), word: NAMES.checking, off: true }
    if (item.kind === 'mark_ready' && canOpenForReview(item.record)) return { label: NAMES.openForReview, run: () => openDecision(item, 'open_for_review') }
    if (item.kind === 'route_attention' || item.kind === 'check_attention') return open('See why')
    return null
  }
  const itemRow = item => {
    const target = feedbackPull(item)
    const pr = target && ownPulls.find(candidate => prKey(candidate) === prKey(target))
    const decision = pr ? deskStanding(pr, login, facts) : null
    return <ReviewFrame key={`decision:${item.id}`} state={frameState(reviewForRecord(runs, item.record), { own: true, ignored })} inset={3} radius={10} look="wave">
      <DeskAttentionRow project={project} item={item} pr={pr || null} decision={decision} login={login} onSelect={() => openDecision(item)} action={fixAction(target, pr, decision) || openAction(item) || (pr ? pullStep({ project, pr, decision, records, capabilities, onOpenPull }) : null)} onSend={onSend} />
    </ReviewFrame>
  }
  const pullRow = (pr, step, request) => <DeskPullRow key={`pr:${pr.number}`} project={project} pr={pr} request={request} quiet={['review', 'merge', 'prepare', 'unasked'].includes(step)}
    lastLooked={lastLooked} facts={facts} onOpenPull={onOpenPull} login={login} records={records} capabilities={capabilities} />
  // [what the search looks in, the row]
  const entry = row => {
    if (row.item) return [[row.item.label, String(row.item.record?.number || '')], itemRow(row.item)]
    if (row.run) return [[runRowWords(row.run.state).title], <DeskRunRow key={`project-run:${row.run.key}:${row.run.state}`} project={project} run={row.run} onOpenProject={onOpenProject} onDismissRun={onDismissRun} />]
    if (row.entry) return [[row.entry.item.title, String(row.entry.item.number)], <ReviewRow key={`run:${row.entry.id}`} entry={row.entry} project={project} login={login} onOpenPull={onOpenPull}
      step={row.entry.pull ? pullStep({ project, pr: row.entry.pull, decision: row.entry.decision, records, capabilities, onOpenPull }) : null} />]
    return [[row.pr.title, String(row.pr.number), row.pr.author?.login], pullRow(row.pr, row.step, row.step === 'review')]
  }
  return [...projectNeedsRows(project, all, login, reviewEntries, facts), ...unaskedRows(project, all, login, reviewEntries, facts), ...preparingRows(project, all, login, facts)].map(row => {
    const [parts, el] = entry(row)
    return { step: row.step, el: <div key={`${project.key}:${el.key}`} className="co-desk-slot">{el}</div>, shown: matches(query, project.name, ...parts) }
  }).filter(row => row.shown)
}

const EMPTY = {
  needs: { title: 'Nothing waits on you', hint: 'Review requests, work ready to send, failing checks and PRs ready to merge land here.' },
  filtered: { title: 'Nothing waits on you in this repository', hint: `Choose ${NAMES.allRepositories} to see everything.` },
}

// The rows of the quiet block that ends the Inbox (desk.js waitingOnOthers), across projects, the longest wait first.
function waitingRows(projects, { login, runs, chats, responses, ignored, query, decisionsFor, reviewEntries }) {
  return projects.flatMap(project => waitingOnOthers(project, decisionsFor(project), login, reviewEntries, { runs, chats, responses, ignored })
    .filter(({ pr }) => matches(query, project.name, pr.title, String(pr.number))).map(row => ({ ...row, project })))
    .sort((a, b) => b.days - a.days)
}

const QUIET_STEPS = new Set(['unasked', 'prepare'])

// The Inbox (owner's choice, 2026-12-29): what waits on you, by what you do next and across every repository, then what is being prepared and what
// waits on others, which no badge counts.
function InboxView({ projects, repository, onRepository, context, renderTop, runsCut, incomingCut }) {
  const byProject = projects.map(project => ({ project, rows: inboxRows(project, context), waiting: waitingRows([project], context) }))
  // The repository list counts what the badge counts; a repository with only quiet rows stays in it, without a number.
  const options = byProject.map(({ project, rows, waiting }) => ({ project, count: rows.filter(row => !QUIET_STEPS.has(row.step)).length, hasQuiet: rows.length + waiting.length > 0 }))
  const chosen = byProject.filter(({ project }) => !repository || project.key === repository)
  const rows = chosen.flatMap(group => group.rows)
  const waiting = chosen.flatMap(group => group.waiting).sort((a, b) => b.days - a.days)
  const inSections = [...INBOX_STEPS, { key: 'unasked', label: NAMES.noReviewerYet, holds: ['unasked'], isQuiet: true }, { key: 'prepare', label: NAMES.beingPrepared, holds: ['prepare'], isQuiet: true }]
    .map(section => ({ ...section, rows: section.holds.flatMap(step => rows.filter(row => row.step === step)).map(row => row.el) }))
    .filter(section => section.rows.length)
  const waits = inSections.some(section => !section.isQuiet)
  const searching = !!context.query.trim()
  const empty = repository ? EMPTY.filtered : EMPTY.needs
  return <>{renderTop(null, { value: repository, options, onChange: onRepository })}
    {waits ? null : searching ? (inSections.length || waiting.length ? null : <EmptyView title="Nothing matches your search" hint="Try a PR number, a title word or a name." />)
      : <EmptyView title={empty.title} hint={empty.hint} />}
    <div className="co-desk-envelopes">
      {inSections.map(section => <StepSection key={section.key} label={section.label} count={section.rows.length} isQuiet={section.isQuiet}>{section.rows}</StepSection>)}
      <WaitingOnOthers rows={waiting} capabilities={context.capabilities} onOpenPull={context.onOpenPull} />
    </div>
    <RunsCut cut={runsCut} view="needs" /><IncomingCut cut={incomingCut} view="needs" /></>
}

// The selected side view. `renderTop(filter, repositories)` draws what stands above every view's list (the title with the view's filter on its
// line, then the search with the repository choice beside it), so each list starts at the same place.
export function DeskView({ view, token = '', connected = true, refreshKey = 0, projects, records, login, decisionsFor, lastLooked, query, runs = [], chats = [], responses = [], ignored = null, projectRuns = [], endedPulls = null, runsCut = { cut: '' }, incomingCut = '', reviews = null, repository = '', onRepository = () => {}, capabilities = null, renderTop = filter => filter, onOpenProject, onOpenPull, onOpenRecord, onDismissRun, onSend = null }) {
  const context = { login, decisionsFor, lastLooked, query, runs, chats, responses, ignored, projectRuns, endedPulls, reviewEntries: reviews?.entries || [], records, capabilities, onOpenPull, onOpenRecord, onOpenProject, onDismissRun, onSend, token, connected, refreshKey }
  if (view === 'runs') return <><ActivityView reviews={reviews} projects={projects} repository={repository} onRepository={onRepository} query={query} login={login} token={token} connected={connected} refreshKey={refreshKey} renderTop={renderTop} onOpenPull={onOpenPull} /><RunsCut cut={runsCut} view={view} /></>
  if (view === 'pulls') return <PullsView projects={projects} repository={repository} onRepository={onRepository} context={context} renderTop={renderTop} />
  return <InboxView projects={projects} repository={repository} onRepository={onRepository} context={context} renderTop={renderTop} runsCut={runsCut} incomingCut={incomingCut} />
}
