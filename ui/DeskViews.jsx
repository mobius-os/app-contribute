import { useState } from 'react'
import { authoredPulls, chainPulls, deskStanding, feedbackPull, MERGED_WINDOW_DAYS, mergedRecently, newSince, incomingCutWords, projectNeedsRows, requestsWaiting, runsCutWords, waitingOnOthers } from '../desk.js'
import { conversationCount, prKey, reviewForPull } from '../collaboration.js'
import { savedFindings } from '../address-feedback.js'
import { findingsAnswered } from '../pr-facts.js'
import { frameState, reviewForRecord } from '../review-frame.js'
import { ReviewFrame } from './ReviewFrame.jsx'
import { chipOf, frameOf, rowReason } from '../pr-standing.js'
import { decisionChip, isDraftWord } from '../review-list.js'
import { actionOf } from '../pr-machine.js'
import { rowStep } from '../next-step.js'
import { recordsForPull } from '../provenance.js'
import { recordsForProject } from '../source-map.js'
import { STATUS_LABELS } from '../domain.js'
import { groupNote, lookAtReason } from './AttentionList.jsx'
import { ChecksBadge, PullLabels, PullStateIcon, TimeAgo } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { DeskRow, DotLine, StatusPill, whoOf } from './DeskRow.jsx'
import { Envelope, EmptyView } from './Envelope.jsx'
import { AgentRunsView, ReviewRow } from './ReviewsView.jsx'
import { WaitingOnOthers } from './WaitingOnOthers.jsx'
import { NAMES } from '../names.js'
import { runRowWords } from '../project-run-copy.js'
import { Shine } from './Shine.jsx'

const matches = (query, ...parts) => !query.trim()
  || parts.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())

function NewDot({ value, lastLooked }) {
  if (!newSince(value, lastLooked)) return null
  return <span className="co-newdot" title="Changed since you last looked" />
}

const requestChip = { label: 'Asks for your review', tone: 'you' }

// The row's next step as its swipe button: the one the PR page pins at its foot, run by the PR page itself (it opens straight into
// the window or sheet that step uses, or onto the Review tab). A row with no step has no button, and so does not swipe.
function swipeStep({ project, pr, decision, records, capabilities, onOpenPull }) {
  const next = rowStep(decision, { record: recordsForPull(records, pr)[0], capabilities })
  if (!next) return null
  const [tab, intent] = next.route === 'review' ? ['review', ''] : ['conversation', next.intent]
  return { title: next.title, label: `${next.title}: ${pr.title}`, run: () => onOpenPull(project, pr, tab, intent) }
}

// One PR under its project's card. The whole row opens the PR on its own page. Its status is the shared decision's
// label (the repository list and the PR page say the same, whatever the screen); a review request keeps its own pill
// beside it, and a PR with a review running (a wave of light from its icon) or waiting (the amber frame) opens on its Review tab.
function DeskPullRow({ project, pr, request = false, order = '', lastLooked, facts, onOpenPull, login, records, capabilities }) {
  const comments = conversationCount(pr)
  const decision = deskStanding(pr, login, facts)
  const framed = frameOf(decision)
  // No decision pill while an agent works: the travelling light says it, and a running review wears no tag (the owner's choice,
  // 3 Nov). A request's own pill already says "your turn" while the PR rests; the decision adds its words when it has some.
  const labelled = framed !== 'reviewing' && (!request || chipOf(decision))
  const pills = [...(request ? [requestChip] : []), ...(labelled && !isDraftWord(pr, decisionChip(decision)) ? [decisionChip(decision)] : [])]
  const who = [`#${pr.number}`, whoOf(pr.author?.login, login) || 'Contributor', pr.updatedAt ? <TimeAgo prefix="updated " value={pr.updatedAt} short /> : null]
  return (
    <ReviewFrame state={framed} inset={3} radius={10} look="wave">
      <DeskRow
        rowKey={`pull:${prKey(pr)}`}
        icon={<PullStateIcon pr={pr} />}
        title={<><NewDot value={pr.updatedAt} lastLooked={lastLooked} />{pr.title}</>}
        facts={<>
          {order ? <span className="co-desk-order">{order}</span> : null}
          <span><DotLine parts={who} /></span>
          <ChecksBadge pr={pr} />
          {Number.isInteger(pr.additions) ? <span className="co-change-total"><b>+{pr.additions}</b><em>−{pr.deletions}</em></span> : null}
        </>}
        labels={<span className="co-pr-labels"><PullLabels pr={pr} /></span>}
        pills={pills.map((chip, index) => <StatusPill key={index} chip={chip} />)}
        reason={rowReason(decision)}
        aside={comments ? <span className="co-pr-comments" title={`${comments} in the conversation: comments and reviews`}><Icon name="comment" size={15} />{comments}</span> : null}
        step={swipeStep({ project, pr, decision, records, capabilities, onOpenPull })}
        onOpen={() => onOpenPull(project, pr, framed === 'idle' ? 'conversation' : 'review')}
      />
    </ReviewFrame>
  )
}

// A saved-work card (review feedback, a decision) in the same layout as a PR row. About a PR that was read, its
// status is that PR's shared decision, as on every other screen; its saved note is the row's one-line reason.
function DeskAttentionRow({ item, pr, decision, login, onSelect, action = null }) {
  const reason = lookAtReason(item)
  const detectedAt = item.record?.attention?.detected_at
  const number = item.record?.number
  const facts = [number ? `#${number}` : null, pr ? whoOf(pr.author?.login, login) : null, detectedAt ? <>detected <TimeAgo value={detectedAt} short /></> : null, groupNote(item)]
  return (
    <DeskRow
      rowKey={`decision:${item.id}`}
      tone={reason.key}
      icon={pr ? <PullStateIcon pr={pr} /> : <Icon name="info" size={16} className="co-desk-attention-icon" />}
      title={number ? item.label.replace(/^#\d+\s+/, '') : item.label}
      facts={<span><DotLine parts={facts} /></span>}
      pills={[decision ? <StatusPill key="status" chip={decisionChip(decision)} /> : <span key="reason" className="co-desk-chip is-tone">{reason.label}</span>]}
      reason={item.detail}
      // The row's own answer sits beside it, never inside the button that opens the PR.
      action={action ? <button type="button" className="co-btn co-btn-primary co-desk-row-action" onClick={action.run}>{action.label}</button> : null}
      onOpen={() => onSelect(item)}
    />
  )
}

// A project's agent run that stopped, failed, asks you or never started: one row under To look at; it opens the project, where the run's own controls are.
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
    ? <button type="button" className="co-btn co-btn-quiet co-desk-row-action" title={words.dismiss.hint} disabled={state.busy} aria-busy={state.busy || undefined}
      aria-label={`${words.dismiss.label}: ${words.title}, ${project.name}`} onClick={dismiss}>{words.dismiss.label}</button>
    : null
  return <DeskRow
    icon={<Icon name="cycle" size={16} className="co-desk-attention-icon" />}
    title={words.title}
    facts={<span><DotLine parts={[project.name, since ? <TimeAgo prefix={`${words.since} `} value={since} short /> : null]} /></span>}
    pills={[<StatusPill key="state" chip={{ label: words.label, tone: 'owner' }} />]}
    reason={state.failed ? words.dismiss.failed : words.reason}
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

// Rows per project and view. In Needs you each row is tagged with the step (desk.js NEEDS_CHIPS) that counts it:
// the rows are desk.js needsRows, the same list the chips and the rail count.
function projectRows(view, project, { login, decisionsFor, lastLooked, query, runs, chats, responses, ignored, projectRuns, reviewEntries, records, capabilities, onOpenPull, onOpenRecord, onOpenProject, onDismissRun }) {
  const rows = []
  const facts = { runs, chats, responses, ignored, projectRuns }
  // The search finds a project by its name too: a name match keeps all of its rows.
  const keep = (...parts) => matches(query, project.name, ...parts)
  const pullRow = (pr, step, extra = {}) => ({ chip: step, el: <DeskPullRow key={`pr:${pr.number}`} project={project} pr={pr} lastLooked={lastLooked} facts={facts} onOpenPull={onOpenPull} login={login} records={records} capabilities={capabilities} {...extra} /> })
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
  const openDecision = item => {
    const target = feedbackPull(item)
    if (target) onOpenPull(project, target)
    else onOpenRecord(project, item)
  }
  const decisionRow = item => {
    const target = feedbackPull(item)
    const pr = target && ownPulls.find(candidate => prKey(candidate) === prKey(target))
    const decision = pr ? deskStanding(pr, login, facts) : null
    return { chip: 'look', el: (
      <ReviewFrame key={`decision:${item.id}`} state={frameState(reviewForRecord(runs, item.record), { own: true, ignored })} inset={3} radius={10} look="wave">
        <DeskAttentionRow item={item} pr={pr || null} decision={decision} login={login} onSelect={openDecision} action={fixAction(target, pr, decision)} />
      </ReviewFrame>
    ) }
  }
  // [what the search looks in, the row] for one row of Needs you.
  const needsEntry = row => {
    if (row.item) return [[row.item.label, String(row.item.record?.number || '')], decisionRow(row.item)]
    if (row.run) return [[project.name, runRowWords(row.run.state).title], { chip: row.step, el: <DeskRunRow key={`project-run:${row.run.key}:${row.run.state}`} project={project} run={row.run} onOpenProject={onOpenProject} onDismissRun={onDismissRun} /> }]
    if (row.entry) return [[row.entry.item.title, String(row.entry.item.number)], { chip: row.step, el: <ReviewRow key={`run:${row.entry.id}`} entry={row.entry} project={project} login={login} onOpenPull={onOpenPull} /> }]
    return [[row.pr.title, String(row.pr.number), row.pr.author?.login], pullRow(row.pr, row.step, { request: row.step === 'review' })]
  }
  if (view === 'requests') {
    requestsWaiting(project.reviewRequests, login, facts).filter(pr => keep(pr.title, String(pr.number), pr.author?.login)).forEach(pr => rows.push(pullRow(pr, 'review', { request: true })))
  }
  if (view === 'work') {
    all.filter(item => keep(item.label, String(item.record?.number || ''))).forEach(item => rows.push(decisionRow(item)))
  }
  if (view === 'needs') {
    projectNeedsRows(project, all, login, reviewEntries, facts).map(needsEntry).filter(([parts]) => keep(...parts)).forEach(([, row]) => rows.push(row))
  }
  if (view === 'mine') {
    const mine = ownPulls.filter(pr => keep(pr.title, String(pr.number), pr.author?.login))
    chainPulls(mine).forEach(chain => chain.forEach((pr, index) => rows.push(pullRow(pr, '', { order: chain.length > 1 ? `Part ${index + 1} of ${chain.length}` : '' }))))
  }
  return rows
}

// A merged PR keeps its page: the row opens it, read-only because the PR no longer accepts actions.
function MergedRows({ project, records, query, lastLooked, onOpenPull }) {
  return records
    .filter(record => matches(query, project.name, record.title, String(record.number || '')))
    .map(record => {
      const repo = record.repo || record.plan?.repo
      return <DeskRow key={record.id} rowKey={`merged:${record.id}`}
        icon={<Icon name="merge" size={16} className="co-desk-merged-icon" />}
        title={<><NewDot value={record.updated_at} lastLooked={lastLooked} />{record.title || 'Untitled contribution'}</>}
        facts={<span><DotLine parts={[record.number ? `#${record.number}` : null, 'yours', <TimeAgo value={record.updated_at || record.created_at} short />]} /></span>}
        pills={[<StatusPill key="status" chip={{ label: STATUS_LABELS[record.status] || record.status, tone: 'quiet' }} />]}
        onOpen={record.number && repo ? () => onOpenPull(project, { number: record.number, repository: { nameWithOwner: repo } }) : null} />
    })
}

const EMPTY = {
  needs: { title: 'Nothing needs you right now', hint: 'Review requests, approved work, failing checks and reviews that wait on you land here.' },
  filtered: { title: 'Nothing left for this step', hint: 'Tap the step again to see everything that needs you.' },
  requests: { icon: 'feedback', title: 'No review requests', hint: 'When someone asks for your review, the PR appears here.' },
  mine: { icon: 'pull', title: 'No open PRs of yours', hint: 'PRs you open on GitHub appear here with their next step.' },
  merged: { icon: 'check', title: `Nothing merged in the last ${MERGED_WINDOW_DAYS} days`, hint: `PRs you send through Contribute stay here for ${MERGED_WINDOW_DAYS} days after they merge.` },
}

// My PRs holds what is open and, as a filter, what merged this week (finding 2).
const MINE_FILTERS = [['open', 'Open'], ['merged', `Merged · ${MERGED_WINDOW_DAYS} days`]]
function MineFilter({ value, counts, onChange }) {
  return <div className="co-pr-filters" role="group" aria-label="Show my PRs">
    {MINE_FILTERS.map(([key, label]) => <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{label}<span className="co-pr-filter-count">{key === 'open' ? counts.mine || 0 : counts.merged || 0}</span></button>)}
  </div>
}

function viewEnvelopes(view, projects, { records, query, lastLooked, needsFilter, context, onOpenProject }) {
  const envelopes = []
  for (const project of projects) {
    const rows = view === 'merged'
      ? MergedRows({ project, records: mergedRecently(recordsForProject(records, project)), query, lastLooked, onOpenPull: context.onOpenPull })
      : projectRows(view, project, context).filter(row => !needsFilter || row.chip === needsFilter).map(row => row.el)
    if (rows.length) envelopes.push(
      <Envelope key={project.key} project={project} count={rows.length} foldable={rows.length > 1} onOpenProject={onOpenProject}>{rows}</Envelope>,
    )
  }
  return envelopes
}

// The rows of the quiet block under Needs you (desk.js waitingOnOthers), across projects, the longest wait first. The search narrows
// them like every row on the screen; the step chips do not, because the block is no part of that list.
function waitingRows(projects, { login, runs, chats, responses, ignored, query, decisionsFor, reviewEntries }) {
  return projects.flatMap(project => waitingOnOthers(project, decisionsFor(project), login, reviewEntries, { runs, chats, responses, ignored })
    .filter(({ pr }) => matches(query, project.name, pr.title, String(pr.number))).map(row => ({ ...row, project })))
    .sort((a, b) => b.days - a.days)
}

// The selected side view: one card per app, in the projects list's own order.
export function DeskView({ view, runsTab = null, projects, records, login, decisionsFor, lastLooked, query, runs = [], chats = [], responses = [], ignored = null, projectRuns = [], runsCut = { cut: '' }, incomingCut = '', reviews = null, counts = {}, needsFilter = '', capabilities = null, onOpenProject, onOpenPull, onOpenRecord, onDismissRun }) {
  const [mineFilter, setMineFilter] = useState('open')
  const context = { login, decisionsFor, lastLooked, query, runs, chats, responses, ignored, projectRuns, reviewEntries: reviews?.entries || [], records, capabilities, onOpenPull, onOpenRecord, onOpenProject, onDismissRun }
  if (view === 'runs') return <><AgentRunsView openTab={runsTab} reviews={reviews} projects={projects} query={query} login={login} renderWork={project => projectRows('work', project, context).map(row => row.el)} onOpenProject={onOpenProject} onOpenPull={onOpenPull} /><RunsCut cut={runsCut} view={view} /></>
  const shownView = view === 'mine' && mineFilter === 'merged' ? 'merged' : view
  const envelopes = viewEnvelopes(shownView, projects, { records, query, lastLooked, needsFilter: view === 'needs' ? needsFilter : '', context, onOpenProject })
  const filter = view === 'mine' ? <MineFilter value={mineFilter} counts={counts} onChange={setMineFilter} /> : null
  // Under the empty message and under the list alike; it is no row of Needs you, so no count or chip includes it.
  const waitingRowsNow = view === 'needs' ? waitingRows(projects, context) : []
  const waiting = <WaitingOnOthers rows={waitingRowsNow} capabilities={capabilities} onOpenPull={onOpenPull} />
  if (!envelopes.length) {
    // A search that only the quiet block answers is no empty screen.
    if (query.trim() && waitingRowsNow.length) return <>{filter}{waiting}</>
    const empty = view === 'needs' && needsFilter ? EMPTY.filtered : EMPTY[shownView] || EMPTY.needs
    return <>{filter}<RunsCut cut={runsCut} view={view} /><IncomingCut cut={incomingCut} view={view} /><EmptyView icon={empty.icon} title={query.trim() ? 'Nothing matches your search' : empty.title} hint={query.trim() ? 'Try a PR number, a title word or a name.' : empty.hint} />{waiting}</>
  }
  return <>{filter}<RunsCut cut={runsCut} view={view} /><IncomingCut cut={incomingCut} view={view} /><div className="co-desk-envelopes">{envelopes}</div>{waiting}</>
}
