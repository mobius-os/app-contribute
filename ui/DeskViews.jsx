import { useState } from 'react'
import { authoredPulls, chainPulls, deskStanding, feedbackPull, MERGED_WINDOW_DAYS, mergedRecently, newSince, incomingCutWords, projectNeedsRows, requestsWaiting, runsCutWords, waitingOnOthers } from '../desk.js'
import { checkSummary, conversationCount, prKey, reviewForPull } from '../collaboration.js'
import { savedFindings } from '../address-feedback.js'
import { findingsAnswered } from '../pr-facts.js'
import { frameState, reviewForRecord } from '../review-frame.js'
import { ReviewFrame } from './ReviewFrame.jsx'
import { frameOf } from '../pr-standing.js'
import { rowChips } from '../review-list.js'
import { actionOf } from '../pr-machine.js'
import { rowStep } from '../next-step.js'
import { recordsForPull } from '../provenance.js'
import { recordsForProject } from '../source-map.js'
import { STATUS_LABELS } from '../domain.js'
import { HUMAN_REQUIRED } from '../autopilot.js'
import { attentionChip, groupNote, lookAtReason } from './AttentionList.jsx'
import { ChangeTotal, ChecksBadge, PullLabels, PullStateIcon, TimeAgo } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { DeskRow, DotLine, whoOf } from './DeskRow.jsx'
import { DeskCounts } from './Desk.jsx'
import { Envelope, EmptyView } from './Envelope.jsx'
import { FilterLine } from './FilterLine.jsx'
import { AgentRunsView, ReviewRow } from './ReviewsView.jsx'
import { WaitingOnOthers } from './WaitingOnOthers.jsx'
import { NAMES } from '../names.js'
import { runRowWords } from '../project-run-copy.js'
import { Shine } from './Shine.jsx'

const matches = (query, ...parts) => !query.trim()
  || parts.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase())

function NewDot({ value, lastLooked }) {
  if (!newSince(value, lastLooked)) return null
  return <span className="co-newdot" title="Changed since you last looked"><span className="co-visually-hidden">Changed since you last looked. </span></span>
}

// The row's next step as its swipe button: the one the PR page pins at its foot, run by the PR page itself (it opens straight into
// the window or sheet that step uses, or onto the Review tab). A row with no step has no button, and so does not swipe.
function swipeStep({ project, pr, decision, records, capabilities, onOpenPull }) {
  const next = rowStep(decision, { record: recordsForPull(records, pr)[0], capabilities })
  if (!next) return null
  const [tab, intent] = next.route === 'review' ? ['review', ''] : ['conversation', next.intent]
  return { title: next.title, label: `${next.title}: ${pr.title}`, run: () => onOpenPull(project, pr, tab, intent) }
}

// One PR under its project's card. The whole row opens the PR on its own page. Its status is the shared decision's words (the repository
// list and the PR page say the same), and a PR with a review running (a wave of light from its icon) or waiting opens on its Review tab.
function DeskPullRow({ project, pr, request = false, order = '', lastLooked, facts, onOpenPull, login, records, capabilities }) {
  const comments = conversationCount(pr)
  const decision = deskStanding(pr, login, facts)
  const framed = frameOf(decision)
  const chips = rowChips(decision, pr, { requested: request })
  const who = [`#${pr.number}`, whoOf(pr.author?.login, login) || 'Contributor', pr.updatedAt ? <TimeAgo value={pr.updatedAt} short /> : null]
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
          <ChangeTotal pr={pr} />
        </>}
        // While an agent works the travelling light says it, so the row adds no words for it (the owner's choice, 3 Nov); a problem still shows.
        chips={framed === 'reviewing' ? chips.filter(chip => chip.tone === 'problem') : chips}
        labels={<PullLabels pr={pr} />}
        aside={comments ? <span className="co-pr-comments" title={`${comments} in the conversation: comments and reviews`}><Icon name="comment" size={15} />{comments}</span> : null}
        step={swipeStep({ project, pr, decision, records, capabilities, onOpenPull })}
        onOpen={() => onOpenPull(project, pr, framed === 'idle' ? 'conversation' : 'review')}
      />
    </ReviewFrame>
  )
}

// What a saved-work row says: the PR's own words, then the reason it is listed when those do not already give it. A blocker GitHub has
// not repeated yet (a conflict it is still working out) is the row's badge; one GitHub now says is over is not. An agent that
// handed back is said alone when the PR's own words name somebody else's turn, and not at all when they already say what the owner does next.
const isOver = (key, pr) => (key === 'conflict' && pr.mergeable === 'MERGEABLE')
  || (key === 'checks' && ['success', 'pending'].includes(checkSummary(pr)?.state))
function attentionChips(item, pr, decision) {
  const reason = attentionChip(item), { key } = lookAtReason(item)
  if (!decision) return [reason]
  if (item.record?.attention?.type === HUMAN_REQUIRED) return decision.turn === 'you' ? rowChips(decision, pr) : [reason]
  if (isOver(key, pr)) return rowChips(decision, pr)
  const chips = rowChips(decision, pr)
  const given = reason.tone === 'problem' ? chips.some(chip => chip.tone === 'problem') : reason.tone !== 'you' || decision.state === 'author.feedback'
  return given ? chips : [...chips, reason]
}

// A saved-work card (review feedback, a decision) in the same layout as a PR row.
function DeskAttentionRow({ item, pr, decision, login, onSelect, action = null }) {
  const detectedAt = item.record?.attention?.detected_at
  const number = item.record?.number
  const facts = [number ? `#${number}` : null, pr ? whoOf(pr.author?.login, login) : null, detectedAt ? <TimeAgo value={detectedAt} short /> : null, groupNote(item)]
  return (
    <DeskRow
      rowKey={`decision:${item.id}`}
      icon={pr ? <PullStateIcon pr={pr} /> : <Icon name="info" size={16} className="co-desk-attention-icon" />}
      title={number ? item.label.replace(/^#\d+\s+/, '') : item.label}
      facts={<span><DotLine parts={facts} /></span>}
      chips={attentionChips(item, pr, decision)}
      // The row's own answer sits beside it, never inside the button that opens the PR.
      action={action ? <button type="button" className="co-btn co-btn-primary co-desk-row-action" onClick={action.run}>{action.label}</button> : null}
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
    ? <button type="button" className="co-btn co-btn-quiet co-desk-row-action" title={words.dismiss.hint} disabled={state.busy} aria-busy={state.busy || undefined}
      aria-label={`${words.dismiss.label}: ${words.title}, ${project.name}`} onClick={dismiss}>{words.dismiss.label}</button>
    : null
  return <DeskRow
    icon={<Icon name="cycle" size={16} className="co-desk-attention-icon" />}
    title={words.title}
    facts={<span><DotLine parts={[project.name, since ? <TimeAgo value={since} short /> : null]} /></span>}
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
        facts={<span><DotLine parts={[record.number ? `#${record.number}` : null, 'you', <TimeAgo value={record.updated_at || record.created_at} short />]} /></span>}
        chips={[{ label: STATUS_LABELS[record.status] || record.status, tone: 'quiet' }]}
        onOpen={record.number && repo ? () => onOpenPull(project, { number: record.number, repository: { nameWithOwner: repo } }) : null} />
    })
}

const EMPTY = {
  needs: { title: 'Nothing needs you right now', hint: 'Review requests, approved work, failing checks and reviews that wait on you land here.' },
  filtered: { title: 'Nothing left for this step', hint: 'Choose All to see everything that needs you.' },
  requests: { icon: 'feedback', title: 'No review requests', hint: 'When someone asks for your review, the PR appears here.' },
  mine: { icon: 'pull', title: 'No open PRs of yours', hint: 'PRs you open on GitHub appear here with their next step.' },
  merged: { icon: 'check', title: `Nothing merged in the last ${MERGED_WINDOW_DAYS} days`, hint: `PRs you send through Contribute stay here for ${MERGED_WINDOW_DAYS} days after they merge.` },
}

// My PRs holds what is open and, as a filter, what merged this week (finding 2).
const MINE_FILTERS = [['open', 'Open'], ['merged', `Merged · ${MERGED_WINDOW_DAYS} days`]]
function MineFilter({ value, counts, onChange }) {
  const items = MINE_FILTERS.map(([key, label]) => ({ key, label, count: (key === 'open' ? counts.mine : counts.merged) || 0 }))
  return <FilterLine label="Show my PRs" items={items} active={value} onPick={onChange} />
}
// Review requests have one list and no other filter; it wears the same line so the list below starts where it does on every view.
const RequestsFilter = ({ count }) => <FilterLine label="Show review requests" items={[{ key: 'all', label: 'All', count }]} active="all" onPick={() => {}} />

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

// The selected side view: one card per app, in the projects list's own order. `renderTop(filter)` draws what stands above every view's list (the
// title with the view's filter on its line, then the search), so each list starts at the same place.
export function DeskView({ view, runsTab = null, projects, records, login, decisionsFor, lastLooked, query, runs = [], chats = [], responses = [], ignored = null, projectRuns = [], runsCut = { cut: '' }, incomingCut = '', reviews = null, counts = {}, needsFilter = '', onNeedsFilter = () => {}, capabilities = null, renderTop = filter => filter, onOpenProject, onOpenPull, onOpenRecord, onDismissRun }) {
  const [mineFilter, setMineFilter] = useState('open')
  const context = { login, decisionsFor, lastLooked, query, runs, chats, responses, ignored, projectRuns, reviewEntries: reviews?.entries || [], records, capabilities, onOpenPull, onOpenRecord, onOpenProject, onDismissRun }
  if (view === 'runs') return <><AgentRunsView openTab={runsTab} reviews={reviews} projects={projects} query={query} login={login} renderTop={renderTop} renderWork={project => projectRows('work', project, context).map(row => row.el)} onOpenProject={onOpenProject} onOpenPull={onOpenPull} /><RunsCut cut={runsCut} view={view} /></>
  const shownView = view === 'mine' && mineFilter === 'merged' ? 'merged' : view
  const envelopes = viewEnvelopes(shownView, projects, { records, query, lastLooked, needsFilter: view === 'needs' ? needsFilter : '', context, onOpenProject })
  const filters = {
    needs: () => <DeskCounts counts={counts} filter={needsFilter} onFilter={onNeedsFilter} />,
    mine: () => <MineFilter value={mineFilter} counts={counts} onChange={setMineFilter} />,
    requests: () => <RequestsFilter count={counts.requests || 0} />,
  }
  const top = renderTop(filters[view]?.() || null)
  // Under the empty message and under the list alike; it is no row of Needs you, so no count or chip includes it.
  const waitingRowsNow = view === 'needs' ? waitingRows(projects, context) : []
  const waiting = <WaitingOnOthers rows={waitingRowsNow} capabilities={capabilities} onOpenPull={onOpenPull} />
  // A search that only the quiet block answers is no empty screen.
  if (!envelopes.length && query.trim() && waitingRowsNow.length) return <>{top}{waiting}</>
  const empty = view === 'needs' && needsFilter ? EMPTY.filtered : EMPTY[shownView] || EMPTY.needs
  return <>{top}
    {envelopes.length ? <div className="co-desk-envelopes">{envelopes}</div>
      : <EmptyView icon={empty.icon} title={query.trim() ? 'Nothing matches your search' : empty.title} hint={query.trim() ? 'Try a PR number, a title word or a name.' : empty.hint} />}
    <RunsCut cut={runsCut} view={view} /><IncomingCut cut={incomingCut} view={view} />{waiting}</>
}
