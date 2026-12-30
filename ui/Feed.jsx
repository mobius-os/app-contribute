import { isAutopilotResponding } from '../autopilot.js'
import { TaskPane, useProjectTask } from './TaskPane.jsx'
import React, { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import {
  contributionFailureOwner,
  progressReviewAction,
  reviewStateFor,
} from '../review.js'
import { contributionPath, contributionPathDecision, sendIsConfirmedByMobius } from '../contribution-policy.js'
import { followLineOf } from '../follow-note.js'
import {
  contributionTitle,
  findRunItemByRecord,
  isPublicFeedback,
  runPrimaryRecord,
  runUnitKey,
  runUnitRecords,
} from '../run.js'
import { openAgentConversation } from './BatchAction.jsx'
import { ContributionCard, ContributionDecision } from './ContributionCard.jsx'
import { FocusedCard } from './PreparedPage.jsx'
import { Icon } from './Icons.jsx'
import { OpenSplitButton } from './OpenSplitButton.jsx'
import { DEFAULT_STAGE, stageApplies, stageWords } from '../publication-stage.js'
import { recordPull } from '../desk.js'
import { useRowSend } from './DeskPullRow.jsx'
import { ProjectIcon } from './ProjectIcon.jsx'
import { ProjectTabs } from './ProjectTabs.jsx'
import { NAMES } from '../names.js'
import { Shine } from './Shine.jsx'
import { Skeleton } from './Skeleton.jsx'

function itemProject(item) {
  return item?.project || { name: item?.detail || 'Contribution' }
}

function itemHeading(item) {
  const record = runPrimaryRecord(item)
  return record ? contributionTitle(record) : item.label
}

function itemPublicationRecords(item) {
  return runUnitRecords(item).filter(record => record?.status === 'prepared')
}

function actionCount(items) {
  return (items || []).reduce(
    (total, item) => total + itemPublicationRecords(item).length,
    0,
  )
}

function readyCount(items) {
  return (items || []).reduce((total, item) => total + runUnitRecords(item)
    .filter(record => record?.status === 'draft' && record?.submission_mode !== 'mobius-bot').length, 0)
}

export function batchFingerprint(items, mode, publicationPreference, githubState, stage = DEFAULT_STAGE) {
  const rows = (items || []).flatMap(item => runUnitRecords(item).map(record => [
    item?.kind,
    runUnitKey(item),
    record?.id,
    record?.status,
    record?.plan?.action,
    record?.plan?.repo || record?.repo,
    record?.plan?.branch || record?.branch,
    record?.plan?.head_sha,
    record?.last_submit_push_sha,
    record?.submission_mode,
    record?.readying ? 'readying' : '',
    record?.last_submit_error,
    record?.last_ready_error_code,
  ].map(value => String(value || '')).join('\u0001')))
  return JSON.stringify([
    mode, publicationPreference, githubState, mode === 'send' ? stage : '', ...rows.sort(),
  ])
}

function captureBatchItems(items) {
  return (items || []).map((item) => {
    const records = runUnitRecords(item).map(record => ({
      ...record,
      plan: record?.plan ? { ...record.plan } : record?.plan,
      quality_review: record?.quality_review
        ? { ...record.quality_review }
        : record?.quality_review,
    }))
    const primaryId = runPrimaryRecord(item)?.id
    return {
      ...item,
      record: records.find(record => record.id === primaryId) || records[0] || null,
      unit: item?.unit ? {
        ...item.unit,
        record: records.find(record => record.id === item.unit?.record?.id) || null,
        records,
      } : item?.unit,
    }
  })
}

function publicationLine(record, publicationPreference, githubState, stage) {
  if (record?.plan?.action === 'pr_update') return 'Update the existing pull request'
  return contributionPath(record, publicationPreference, githubState) === 'mobius'
    ? 'Open as a legacy draft'
    : stageWords(stage).line
}

export function publicationRouteProblem(item, publicationPreference, githubState) {
  if (item?.kind === 'mark_ready') {
    return githubState === 'connected'
      ? ''
      : 'Reconnect GitHub in Möbius Settings → Accounts before opening these drafts for review.'
  }
  if (item?.kind !== 'publish') return ''
  const records = runUnitRecords(item)
  const updating = records.length > 0 && records.every(
    record => record?.plan?.action === 'pr_update',
  )
  if (updating) {
    return githubState === 'connected'
      ? ''
      : 'Connect GitHub in Möbius Settings → Accounts before updating these pull requests.'
  }
  const record = runPrimaryRecord(item)
  const route = contributionPathDecision(record, publicationPreference, githubState)
  return route.error || ''
}

// A handler acknowledgement is not settlement. Only a canonical receipt for
// this frozen phase may turn a row green; unavailable evidence stays owned.
export function canonicalBatchRecordOutcome(record, current, mode) {
  if (!current || current.id !== record.id) return null
  const repo = record.plan?.repo || record.repo
  if ((current.plan?.repo || current.repo) !== repo || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo || '')) return null
  const frozenHead = record.plan?.head_sha
  const publishedHead = current.plan?.head_sha
  const exactHead = !frozenHead || publishedHead === frozenHead
  // Fork publication may normalize author metadata after validating the same
  // tree and reviewed diff. Its canonical patch names the original head; only
  // a matching published receipt can settle that transition, not the marker
  // or a handler acknowledgement alone. Review requests never rewrite heads.
  const normalizedPublication = mode === 'send'
    && /^[a-f0-9]{40}$/i.test(frozenHead || '')
    && /^[a-f0-9]{40}$/i.test(publishedHead || '')
    && current.plan?.attribution_normalized_from === frozenHead
    && current.head_sha === publishedHead
    && current.last_submit_push_sha === publishedHead
  if (!exactHead && !normalizedPublication) return null
  const number = Number(current.number)
  const publicIdentity = Number.isSafeInteger(number) && number > 0
    && current.url === `https://github.com/${repo}/pull/${number}`
    && (!record.number || number === Number(record.number))
  if ((mode === 'ready' || record.number) && !publicIdentity) return null

  // An old diagnostic on unchanged intent is not this attempt's outcome.
  // A later canonical version with a new diagnostic (or a new durable submit
  // attempt) can settle a failure; a claim still in flight cannot.
  const errorKey = mode === 'ready' ? 'last_ready_error' : 'last_submit_error'
  const error = current[errorKey]
  const before = Date.parse(record.updated_at || record.created_at || '')
  const after = Date.parse(current.updated_at || '')
  const started = Date.parse(current.submit_started_at || '')
  const code = current[`${errorKey}_code`]
  const newDiagnostic = error !== record[errorKey]
    || typeof code === 'string' && !!code && code !== record[`${errorKey}_code`]
  const newSubmitAttempt = mode === 'send' && started > before && after >= started
    && current.submit_started_at !== record.submit_started_at
  const failedStatus = mode === 'ready'
    ? current.status === 'draft' && !current.readying
    : current.status === 'prepared'
  const exactPublicationIntent = (current.plan?.branch || current.branch || '') === (record.plan?.branch || record.branch || '')
    && ['action', 'branch', 'base_branch', 'base_sha'].every(
      key => current.plan?.[key] === record.plan?.[key],
    )
  if (failedStatus && exactHead && exactPublicationIntent && typeof error === 'string' && error.trim()
    && /^[a-f0-9]{40}$/i.test(record.plan?.head_sha || '')
    && after > before && (newDiagnostic || newSubmitAttempt)
    && !String(code || '').endsWith('unconfirmed')) {
    return { error }
  }
  // Publication may add a PR number, head repository and operational receipts,
  // but it does not change the approved destination. A result for another
  // branch or target cannot settle this frozen action (even as closed).
  const targetBranch = record.plan?.base_branch
  if (!publicIdentity || !exactPublicationIntent
    || targetBranch && current.last_submit_base_branch && current.last_submit_base_branch !== targetBranch) return null
  // A terminal public state is an observed outcome, not proof that this
  // ready/update action succeeded. Keep its label distinct from completion.
  if (['closed', 'merged'].includes(current.status)) return current.status
  if (mode === 'ready') return current.status === 'open' && !current.readying ? 'done' : null
  if (!['draft', 'open', 'landing'].includes(current.status)) return null
  if (record.plan?.action === 'pr_update' && current.last_submit_push_sha !== publishedHead) return null
  return 'done'
}

export function batchRecordOutcome(record, current, outcome, mode) {
  const canonical = canonicalBatchRecordOutcome(record, current, mode)
  if (canonical) return canonical
  if (outcome?.pending || outcome?.uncertain || outcome?.ok || outcome?.alreadyHandled
    || current?.status === 'submitting' || current?.readying) return 'checking'
  // Only the callback that owns preflight can certify no public dispatch.
  // A generic automatic failure or missing response remains uncertain.
  if (outcome?.notAttempted === true) return {
    notAttempted: true,
    error: outcome.error || 'Preflight could not complete. Review and confirm again when it recovers.',
  }
  if (!outcome?.failure || outcome.failure.owner === 'automatic') return 'checking'
  return { error: outcome.error || (contributionFailureOwner(outcome) === 'agent'
    ? 'Moved back to private preparation.' : 'Needs attention.') }
}

const PROGRESS_TEXT = {
  ready: { asking: 'Waiting for your confirmation in Möbius', working: 'Opening for review…', checking: 'Checking result…', 'not-attempted': 'Not opened', closed: 'Pull request closed', merged: 'Merged', done: NAMES.openForReview },
  send: { asking: 'Waiting for your confirmation in Möbius', working: 'Sending…', checking: 'Checking result…', 'not-attempted': 'Not sent', closed: 'Pull request closed', merged: 'Merged', done: 'Sent to GitHub' },
}

// A row that is being sent or opened says so with the moving light; a finished or refused one stands still.
const progressWords = (mode, state) => (state === 'working' || state === 'checking' ? <Shine>{PROGRESS_TEXT[mode][state]}</Shine> : PROGRESS_TEXT[mode]?.[state])

export function ExactActionList({
  items,
  mode,
  publicationPreference,
  githubState,
  stage,
  onSelect,
  progress = {},
  followLine = null,
}) {
  return (
    <ol className="co-run-approval-list">
      {items.flatMap(item => {
        const publicationIds = new Set(
          mode === 'send' ? itemPublicationRecords(item).map(record => record.id) : [],
        )
        return runUnitRecords(item)
          .filter(record => mode !== 'send' || publicationIds.has(record.id))
          .filter(record => mode !== 'ready' || (
            record?.status === 'draft' && record?.submission_mode !== 'mobius-bot'
          ))
          .map(record => {
            const follow = followLine?.(record)
            return (
              <li key={record.id}>
                <span>
                  <strong>{contributionTitle(record)}</strong>
                  <small>{record?.plan?.repo || record?.repo || 'Project'}</small>
                  {follow ? <small>{follow}</small> : null}
                </span>
                <em className={progress[record.id]?.error ? 'is-failed' : progress[record.id] === 'done' ? 'is-done' : ''}>{progress[record.id]?.notAttempted ? `${PROGRESS_TEXT[mode]['not-attempted']}: ` : ''}{progress[record.id]?.error
                  || progressWords(mode, progress[record.id])
                  || (mode === 'ready' ? NAMES.openForReview : publicationLine(record, publicationPreference, githubState, stage))}</em>
                {typeof onSelect === 'function' ? (
                  <button type="button" onClick={() => onSelect(item)}>Details</button>
                ) : null}
              </li>
            )
          })
      })}
    </ol>
  )
}

function ExactBatchAction({
  items,
  records,
  onOwnershipChange,
  mode,
  publicationPreference,
  githubState,
  newPrStage = DEFAULT_STAGE,
  onSend,
  onMarkReady,
  followAtSend = null,
  onSelect,
}) {
  const task = useProjectTask()
  const [approval, setApproval] = useState(null)
  // The stage picked from the arrow for this send; the setting applies otherwise.
  const [pickedStage, setPickedStage] = useState(null)
  const stage = pickedStage || newPrStage
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const safeRef = useRef(null)
  const descriptionId = useId()
  // An open confirmation stands for the items it was opened on: one that becomes ready meanwhile (an agent prepared it) waits for the next
  // confirmation, so it is never sent by a tap meant for the others.
  const asked = useMemo(() => {
    const units = new Set(approval?.items.map(runUnitKey))
    return approval ? items.filter(item => units.has(runUnitKey(item))) : items
  }, [items, approval])
  const fingerprint = useMemo(() => batchFingerprint(
    asked, mode, publicationPreference, githubState, stage,
  ), [asked, mode, publicationPreference, githubState, stage])
  const approvalOf = nextStage => ({ fingerprint: batchFingerprint(items, mode, publicationPreference, githubState, nextStage), items: captureBatchItems(items) })
  // A confirmed batch stays on screen while it runs and until the owner closes
  // its results; each handled item changes the live set, which must not close it.
  const confirming = !!approval && (approval.locked || approval.fingerprint === fingerprint)
  const [progress, setProgress] = useState({})
  // What the platform said about following each PR it opened (the send's result, `followed`), by record.
  const [followed, setFollowed] = useState({})
  const [finished, setFinished] = useState(false)
  const admitted = useRef(false)
  const currentRecords = useRef(records)
  currentRecords.current = records
  const checking = Object.values(progress).some(value => value === 'checking')
  const activeItems = confirming ? approval.items : items
  const count = mode === 'ready' ? readyCount(activeItems) : actionCount(activeItems)
  const singleRecord = count === 1 ? runPrimaryRecord(activeItems[0]) : null
  // One stage describes the whole batch only when every action opens a new PR on the personal path.
  const staged = mode === 'send' && stageApplies(activeItems.flatMap(itemPublicationRecords), publicationPreference, githubState)

  useEffect(() => {
    if (confirming) safeRef.current?.focus()
  }, [confirming])

  useEffect(() => {
    if (!approval || approval.locked || approval.fingerprint === fingerprint) return
    setApproval((mode === 'ready' ? readyCount(items) : actionCount(items)) > 0 ? approvalOf(stage) : null)
    setBusy(false)
    setNote('The reviewed set changed. The current actions are listed now; confirm this refreshed set when you are ready.')
  }, [approval, fingerprint, items, mode])

  useEffect(() => { onOwnershipChange?.(mode, !!approval) }, [mode, !!approval, onOwnershipChange])
  useEffect(() => {
    if (!approval?.locked) return
    const frozen = approval.items.flatMap(runUnitRecords)
    setProgress(old => {
      let next = old
      for (const record of frozen) if (old[record.id] === 'checking') {
        const canonical = canonicalBatchRecordOutcome(record, records.find(value => value.id === record.id), mode)
        if (canonical) {
          if (next === old) next = { ...old }
          next[record.id] = canonical
        }
      }
      return next
    })
  }, [approval, records, mode])

  if (count < 1 && !approval?.locked) return null

  // Whether a new PR will be followed, said where the owner confirms the send, and once it is sent what the platform did (follow-note.js).
  // A legacy draft sent from Möbius's own account never carries the request, so it says nothing.
  const followLine = record => (mode === 'send' && contributionPath(record, publicationPreference, githubState) !== 'mobius'
    ? followLineOf(record, { before: followAtSend, state: progress[record.id], followed: followed[record.id] }) : '')

  // Open the exact confirmation with the stage chosen for this send (the setting unless the arrow picked the other).
  function openConfirm(nextStage = stage) {
    setNote('')
    setPickedStage(nextStage === newPrStage ? null : nextStage)
    task?.open(`task:${mode}`)
    setApproval(approvalOf(nextStage))
  }

  function outcomeFor(record, outcome) {
    const current = currentRecords.current.find(value => value.id === record.id)
    const receipt = outcome?.records?.find(value => value.id === record.id)
      || (outcome?.record?.id === record.id ? outcome.record : null)
    // A delayed pending response must not shadow canonical evidence already read.
    return batchRecordOutcome(record, canonicalBatchRecordOutcome(record, current, mode)
      ? current : receipt || current, outcome, mode)
  }

  // Each action returns true, false when a row needs attention, or 'closed' when the owner closed Möbius's own confirmation of it.
  const setRows = (records, value) => setProgress(old => ({ ...old, ...Object.fromEntries(records.map(record => [record.id, value])) }))
  const readyRecords = item => runUnitRecords(item).filter(record => record?.status === 'draft' && record?.submission_mode !== 'mobius-bot')

  // Independent review requests can continue, but unconfirmed rows remain
  // observationally pending rather than borrowing another member's receipt.
  async function requestReview(item) {
    const records = readyRecords(item)
    setRows(records, 'working')
    for (const record of records) {
      let outcome
      try { outcome = await onMarkReady?.(record, { onAsking: asking => setRows([record], asking ? 'asking' : 'working') }) } catch { outcome = { uncertain: true } }
      const value = outcome?.cancelled ? 'not-attempted' : outcomeFor(record, outcome)
      setRows([record], value)
      if (outcome?.cancelled || value?.error) {
        setRows(records.slice(records.indexOf(record) + 1), 'not-attempted')
        return outcome?.cancelled ? 'closed' : false
      }
    }
    return true
  }
  async function send(item) {
    const records = itemPublicationRecords(item)
    setRows(records, 'working')
    let outcome
    try {
      outcome = await onSend?.(runPrimaryRecord(item), { stage, onAsking: asking => setRows(records, asking ? 'asking' : 'working') })
    } catch { outcome = { uncertain: true } }
    if (outcome?.cancelled) { setRows(records, 'not-attempted'); return 'closed' }
    const values = records.map(record => [record.id, outcomeFor(record, outcome)])
    setProgress(old => ({ ...old, ...Object.fromEntries(values) }))
    if (outcome?.followed) setFollowed(old => ({ ...old, [runPrimaryRecord(item).id]: outcome.followed }))
    return !values.some(([, value]) => value?.error)
  }

  async function applyAll() {
    if (admitted.current) return
    if (!approval || approval.fingerprint !== fingerprint) {
      setApproval(approvalOf(stage))
      setNote('The reviewed set changed. The current actions are listed now; confirm this refreshed set when you are ready.')
      return
    }
    admitted.current = true
    const approvedItems = approval.items
    setApproval({ ...approval, locked: true })
    setBusy(true)
    setNote('')
    setProgress({})
    // One at a time: Möbius confirms each on its own sheet, and closing that sheet stops the rest.
    const act = mode === 'ready' ? requestReview : send
    let failed = 0
    let closed = false
    for (const item of approvedItems) {
      if (closed) { setRows(mode === 'ready' ? readyRecords(item) : itemPublicationRecords(item), 'not-attempted'); continue }
      const result = await act(item)
      closed = result === 'closed'
      if (!result) failed += 1
    }
    setBusy(false)
    setFinished(true)
    setNote([failed ? `${failed} ${failed === 1 ? 'item needs' : 'items need'} attention.` : '',
      closed ? 'You closed Möbius’s confirmation, so nothing more was sent.' : ''].filter(Boolean).join(' '))
  }
  function closeResults() {
    if (checking || busy) return
    admitted.current = false
    setApproval(null); setFinished(false); setProgress({}); setFollowed({}); setNote(''); setPickedStage(null)
    task?.close()
  }

  if (!confirming) {
    return (
      <section className={'co-run-primary is-' + mode}>
        <span className="co-run-primary-mark" aria-hidden="true">
          <Icon name={mode === 'ready' ? 'review' : 'send'} size={19} />
        </span>
        <div className="co-run-primary-text">
          <strong>{mode === 'ready'
            ? `${count === 1 ? 'Your draft is' : `${count} drafts are`} ready for review`
            : `${count} prepared ${count === 1 ? 'PR' : 'PRs'}`}</strong>
          <span className="co-visually-hidden">{mode === 'ready' ? 'Opening it for review does not merge it.' : 'Privately reviewed. Nothing shared yet.'}</span>
          {note ? <p className="co-run-error" role="status">{note}</p> : null}
        </div>
        {staged
          ? <OpenSplitButton stage={stage} count={count} onOpen={openConfirm} />
          : <button type="button" className="co-btn co-btn-primary" onClick={() => openConfirm()}>
            {mode === 'ready' ? NAMES.openForReview : count === 1 ? NAMES.sendToGitHub : `Send ${count} to GitHub`}
          </button>}
      </section>
    )
  }

  return (
    <>
    {task ? <button className="co-local-summary" onClick={() => task.open(`task:${mode}`)}><Icon name={mode === 'ready' ? 'review' : 'send'} size={20} /><span><strong>{singleRecord?.number ? `#${singleRecord.number} ${mode === 'ready' ? 'ready for review' : 'ready to share'}` : `${count} ${mode === 'ready' ? 'ready for review' : 'ready to share'}`}</strong><small>{singleRecord?.title || (mode === 'ready' ? 'Review the exact request' : 'Review the exact public actions')}</small></span><Icon name="right" size={16} /></button> : null}
    <TaskPane id={`task:${mode}`}>
    <section
      className="co-run-approval"
      role="alertdialog"
      aria-label={mode === 'ready' ? 'Confirm opening for review' : 'Confirm reviewed contribution publication'}
      aria-describedby={descriptionId}
    >
      <header>
        <small>{mode === 'ready' ? NAMES.openForReview : NAMES.sendToGitHub}</small>
        <h3>{mode === 'ready'
          ? `Mark ${count === 1 ? 'this draft' : `${count} drafts`} ready for review?`
          : staged ? stageWords(stage).heading(count) : `Send ${count} reviewed ${count === 1 ? 'pull request' : 'pull requests'}?`}</h3>
        <p id={descriptionId}>{mode === 'ready'
          ? 'GitHub takes it out of draft. It does not ask anyone to review it, unless the repository has code owners. Nothing merges.'
          : stageWords(stage).description}</p>
      </header>
      <ExactActionList
        items={activeItems}
        mode={mode}
        publicationPreference={publicationPreference}
        githubState={githubState}
        stage={stage}
        progress={progress}
        followLine={followLine}
        onSelect={busy ? undefined : onSelect}
      />
      {note ? <p className="co-run-error" role="status">{note}</p> : null}
      {checking ? <p className="co-run-error" role="status">Checking the recorded result. Sync to check it; nothing will be sent again from this confirmation.</p> : null}
      {finished ? <div className="co-run-approval-actions">
        <button type="button" className="co-btn co-btn-primary" disabled={checking} onClick={closeResults}>{checking ? <Shine>Checking result…</Shine> : 'Done'}</button>
      </div> : <div className="co-run-approval-actions">
        <button ref={safeRef} type="button" className="co-btn" disabled={busy} onClick={() => { setApproval(null); setPickedStage(null) }}>
          {mode === 'ready' ? (count === 1 ? 'Keep as draft' : 'Keep as drafts') : 'Keep private'}
        </button>
        <button type="button" className="co-btn co-btn-primary" disabled={busy} aria-busy={busy} onClick={applyAll}>
          {busy ? <Shine>Working…</Shine> : mode === 'ready'
            ? (count === 1 ? NAMES.openForReview : `Open ${count} for review`)
            : staged ? stageWords(stage).onGithub(count) : (count === 1 ? 'Send to GitHub' : `Send ${count} to GitHub`)}
        </button>
      </div>}
    </section>
    </TaskPane>
    </>
  )
}

function decisionActionLabel(item) {
  return DECISION_ACTION_LABELS[item.kind] || 'Review'
}

const DECISION_ACTION_LABELS = {
  ready_attention: 'Review',
  route_attention: 'Choose',
  check_attention: 'Open',
  checking_source: 'Open',
  private_review: 'Review',
  request: 'Review',
}

function DecisionRow({
  item,
  onSelect,
}) {
  return (
    <article className={'co-run-row is-' + item.kind}>
      <button type="button" className="co-run-row-main" onClick={() => onSelect?.(item)}>
        <ProjectIcon project={itemProject(item)} className="co-run-row-icon" />
        <span>
          <strong>{itemHeading(item)}</strong>
          <small>{item.detail}</small>
        </span>
      </button>
      <button
        type="button"
        className="co-btn co-run-row-action"
        onClick={() => onSelect?.(item)}
      >
        {decisionActionLabel(item)}
      </button>
    </article>
  )
}

function activityRowItem(item) {
  if (item.kind !== 'autopilot' || runUnitRecords(item).some(isAutopilotResponding)) return item
  const record = runPrimaryRecord(item)
  return { ...item, detail: `Agent follow-up queued · ${record?.repo || record?.plan?.repo || item.project?.name || 'Project'}` }
}

// data-opens lets the page this row opens hand focus back to it on Back (TaskPane's focusOpener).
function QuietRow({ item, onSelect, active = false }) {
  return (
    <button type="button" className="co-run-quiet-row" data-opens={item.id} onClick={() => onSelect?.(item)}>
      {active ? <span className="co-working-icon"><Icon name={item.kind === 'review_in_progress' ? 'review' : 'refresh'} size={16} /></span> : <span className={'co-run-dot is-' + item.kind} aria-hidden="true" />}
      <span><strong>{itemHeading(item)}</strong><small>{item.detail}</small></span>
      <Icon name="right" size={14} />
    </button>
  )
}

function SourceChatChoices({ records, onFeedback }) {
  const [note, setNote] = useState('')
  const sources = []
  const seen = new Set()
  for (const record of records || []) {
    for (const chatId of [record?.chat_id, ...(record?.chat_ids || [])]) {
      if (!chatId || seen.has(chatId)) continue
      seen.add(chatId)
      sources.push({ chatId, record })
    }
  }
  const reviewChats = [...new Set((records || []).map(record => record.quality_review?.chat_id).filter(Boolean))]
  if ((sources.length === 0 && reviewChats.length === 0) || typeof onFeedback !== 'function') return null
  function open(source) {
    const outcome = onFeedback({ ...source.record, chat_id: source.chatId }) || {}
    if (!outcome.ok) setNote('Open Contribute inside Möbius to return to this source chat.')
  }
  return (
    <div className="co-run-source-choices">
      {reviewChats.map((chatId, index) => <button key={`review:${chatId}`} type="button" className="co-btn" onClick={() => {
        if (!openAgentConversation(chatId)) setNote('Open Contribute inside Möbius to open this chat.')
      }}>{reviewChats.length === 1 ? NAMES.openChat : `${NAMES.openChat} ${index + 1}`}</button>)}
      {sources.map((source, index) => (
        <button key={source.chatId} type="button" className="co-btn" onClick={() => open(source)}>
          {sources.length === 1 ? 'Open source chat' : `Open source chat ${index + 1}`}
        </button>
      ))}
      {note ? <small className="co-run-error">{note}</small> : null}
    </div>
  )
}

function ReadyAttentionFocus({ item, onMarkReady, onFeedback }) {
  const [busy, setBusy] = useState('') // '', 'working', or 'asking' while Möbius's sheet is open
  const [note, setNote] = useState('')
  const records = runUnitRecords(item)
  const record = item.record || records.find(row => row?.last_ready_error) || records[0]
  const retryable = new Set([
    'ready_not_applied', 'ready_lookup_failed', 'ready_failed',
    'ready_auto_merge_enabled',
  ]).has(String(record?.last_ready_error_code || ''))
  async function run() {
    setBusy('working')
    setNote('')
    const outcome = await onMarkReady?.(record, { onAsking: asking => setBusy(asking ? 'asking' : 'working') })
    if (!(outcome?.ok || outcome?.pending || outcome?.alreadyHandled)) {
      setNote(outcome?.error || 'Could not open for review.')
    }
    setBusy('')
  }
  return (
    <section className="co-run-focus-summary is-ready_attention">
      <small>Review stage needs attention</small>
      <h3>{itemHeading(item)}</h3>
      <p>{record?.last_ready_error || item.detail}</p>
      {retryable ? (
        <button type="button" className="co-btn co-btn-primary" disabled={!!busy} onClick={run}>
          {busy
            ? <Shine>{busy === 'asking' ? PROGRESS_TEXT.ready.asking : 'Working…'}</Shine>
            : record?.last_ready_error_code === 'ready_auto_merge_enabled'
              ? 'I turned off auto-merge. Open for review again'
              : 'Open for review again'}
        </button>
      ) : null}
      {record?.url ? <a className="co-review-link" href={record.url} target="_blank" rel="noopener noreferrer">Open pull request ↗</a> : null}
      <SourceChatChoices records={records} onFeedback={onFeedback} />
      {note ? <p className="co-run-error" role="status">{note}</p> : null}
    </section>
  )
}

function BatchOwnedFocus({ item, reviewStatus, publication, onReview, onFeedback, onSetAutopilot, loadDiff }) {
  const record = runPrimaryRecord(item)
  if (!record) return null
  return (
    <div className="co-focus-unit">
      {item.kind === 'private_review' ? <ContributionDecision rec={record} reviewState={reviewStateFor(record, reviewStatus)} reviewAction={progressReviewAction(runUnitRecords(item), reviewStatus)} onReview={onReview} onFeedback={onFeedback} /> : null}
      <FocusedCard
        rec={record}
        reviewState={reviewStateFor(record, reviewStatus)}
        chats={<SourceChatChoices records={runUnitRecords(item)} onFeedback={onFeedback} />}
        publication={publication}
        onSetAutopilot={onSetAutopilot}
        loadDiff={loadDiff}
      />
    </div>
  )
}

// Reviewed work that only waits on a source check. Send stays in sight, off, with
// the reason beside it. Opening the page asks about these records alone, which
// answers long before the whole list does; when the check could not run the owner
// reconnects GitHub or asks again. No review agent can help.
function CheckAttentionFocus({ item, reviewStatus, sendLabel, onCheckSource, onFeedback, onSetAutopilot, loadDiff }) {
  const records = runUnitRecords(item)
  const reasonId = useId()
  const [asking, setAsking] = useState(false)
  const checking = asking || item.kind === 'checking_source'
  async function check() {
    setAsking(true)
    try { await onCheckSource?.(records.filter(record => record.status === 'prepared').map(record => record.id)) } finally { setAsking(false) }
  }
  useEffect(() => { void check() }, [item.id])
  return (
    <div className="co-focus-unit">
      <section className="co-run-focus-summary is-check_attention">
        <small>{NAMES.waitingToSend}</small>
        {records.length > 1 ? <h3>{itemHeading(item)}</h3> : null}
        <p role="status" id={reasonId}>{item.message}</p>
        <div className="co-run-check-actions">
          <button type="button" className="co-btn co-btn-primary" disabled aria-describedby={reasonId}>{sendLabel(item)}</button>
          {item.kind === 'check_attention' && !item.reconnect && onCheckSource ? (
            <button type="button" className="co-btn" disabled={checking} aria-busy={checking} onClick={check}>
              {checking ? <Shine>Checking…</Shine> : 'Try again'}
            </button>
          ) : null}
        </div>
        <SourceChatChoices records={records} onFeedback={onFeedback} />
      </section>
      {records.map(record => records.length === 1 ? (
        <FocusedCard key={record.id} rec={record} reviewState={reviewStateFor(record, reviewStatus)} onSetAutopilot={onSetAutopilot} loadDiff={loadDiff} />
      ) : (
        <ContributionCard
          key={record.id}
          rec={record}
          reviewState={reviewStateFor(record, reviewStatus)}
          onSetAutopilot={onSetAutopilot}
          loadDiff={loadDiff}
          showDecision={false}
        />
      ))}
    </div>
  )
}

export function FocusedItem({
  item,
  reviewStatus,
  onFeedback,
  onReview,
  onDismiss,
  onRestore,
  onSettle,
  onSetAutopilot,
  onWithdraw,
  onMarkReady,
  sendLabel,
  onCheckSource,
  loadDiff,
  publication = null,
}) {
  const records = runUnitRecords(item)
  if (['check_attention', 'checking_source'].includes(item.kind)) {
    return <CheckAttentionFocus item={item} reviewStatus={reviewStatus} sendLabel={sendLabel} onCheckSource={onCheckSource} onFeedback={onFeedback} onSetAutopilot={onSetAutopilot} loadDiff={loadDiff} />
  }
  if (item.kind === 'ready_attention') {
    return <ReadyAttentionFocus item={item} onMarkReady={onMarkReady} onFeedback={onFeedback} />
  }
  if (item.kind === 'connecting') {
    const record = runPrimaryRecord(item)
    return (
      <div className="co-focus-unit">
        <section className="co-run-focus-summary is-connecting">
          <small>Finishing publication</small>
          <h3>{itemHeading(item)}</h3>
          <p>The reviewed app is already public. Contribute is attaching that identity to the same local app automatically; saved data and newer local work stay in place.</p>
        </section>
        {record ? (
          <ContributionCard
            rec={record}
            reviewState={reviewStateFor(record, reviewStatus)}
            onSetAutopilot={onSetAutopilot}
            loadDiff={loadDiff}
            initialExpanded
            showDecision={false}
          />
        ) : null}
      </div>
    )
  }
  // A record of a retired chain of pull requests (run.js PREPARE_AGAIN, DROP_UPDATE) is read and discarded here, never reviewed or sent.
  if (item.kind === 'prepare_again' || item.kind === 'drop_update') {
    const record = runPrimaryRecord(item)
    return (
      <div className="co-focus-unit">
        <ContributionDecision rec={record} onFeedback={onFeedback} onDismiss={onDismiss} />
        <FocusedCard rec={record} reviewState={reviewStateFor(record, reviewStatus)} onSetAutopilot={onSetAutopilot} loadDiff={loadDiff} />
      </div>
    )
  }
  if (item.kind === 'route_attention') {
    return (
      <section className="co-run-focus-summary is-route_attention">
        <small>Choose a publication route</small>
        <h3>{itemHeading(item)}</h3>
        <p>{item.detail}</p>
        <p>Connect GitHub in Möbius Settings → Accounts, then come back to this Send batch.</p>
        <SourceChatChoices records={records} onFeedback={onFeedback} />
      </section>
    )
  }
  if (['publish', 'mark_ready', 'private_review'].includes(item.kind)) {
    return (
      <BatchOwnedFocus
        item={item}
        reviewStatus={reviewStatus}
        publication={publication}
        onFeedback={onFeedback}
        onReview={onReview}
        onRestore={onRestore}
        onSetAutopilot={onSetAutopilot}
        loadDiff={loadDiff}
      />
    )
  }
  const record = runPrimaryRecord(item)
  if (!record) return null
  return (
    <div className="co-focus-unit">
      <ContributionDecision
        rec={record}
        reviewState={reviewStateFor(record, reviewStatus)}
        reviewAction={progressReviewAction([record], reviewStatus)}
        onFeedback={onFeedback}
        onReview={onReview}
        onDismiss={onDismiss}
        onRestore={onRestore}
        onWithdraw={onWithdraw}
        onSettle={onSettle}
      />
      <FocusedCard rec={record} reviewState={reviewStateFor(record, reviewStatus)} onSetAutopilot={onSetAutopilot} loadDiff={loadDiff} />
    </div>
  )
}

// Send on the page of one unsent PR: one press, then Möbius's own sheet asks, showing exactly what goes out (`onSend`: index.jsx sendDirect).
function RecordSend({ item, stage, staged, followLine, onSend }) {
  const { busy, error, send } = useRowSend(onSend)
  const record = runPrimaryRecord(item)
  return <div className="co-record-send">
    {staged ? <OpenSplitButton stage={stage} count={1} disabled={busy} busy={busy ? NAMES.asking : ''} onOpen={chosen => send(record, { stage: chosen })} />
      : <button type="button" className="co-btn co-btn-primary" disabled={busy} aria-busy={busy || undefined} onClick={() => send(record)}>{busy ? <Shine>{NAMES.asking}</Shine> : NAMES.sendToGitHub}</button>}
    {error ? <p className="co-run-error" role="alert">{error}</p> : followLine ? <p>{followLine}</p> : null}
  </div>
}

export function ContributionRun({
  run,
  loading,
  omittedCount = 0,
  // Whether the older settled records are loaded; the desk opens without them. The fold of finished work asks for them when opened.
  historyComplete = true,
  onNeedHistory,
  publicationPreference = 'mobius',
  githubState = 'unknown',
  newPrStage = DEFAULT_STAGE,
  reviewStatus,
  onSend,
  onMarkReady,
  followAtSend = null,
  onFeedback,
  onReview,
  onDismiss,
  onRestore,
  onSettle,
  onSetAutopilot,
  onWithdraw,
  onCheckSource,
  loadDiff,
  presentation = 'project',
  renderPublicWork,
  controls,
  projectProgress,
  reviewRequestCount = 0,
  edits = null,
  editsCount = null,
  defaultTab = 'all',
  projectName = 'project',
  selectedId = '',
  onSelect,
  onBack,
  focusTarget,
  focusReady,
  onFocusConsumed,
  onOpenPull = null,
  onSendDirect = null,
}) {
  const task = useProjectTask()
  const [missingTarget, setMissingTarget] = useState(false)
  const [batchOwnership, setBatchOwnership] = useState({})
  const changeBatchOwnership = useCallback((mode, owned) => setBatchOwnership(old => old[mode] === owned ? old : { ...old, [mode]: owned }), [])
  const projectedDecisions = useMemo(() => (run?.decisions || []).map((item) => {
    const problem = publicationRouteProblem(
      item, publicationPreference, githubState,
    )
    if (!problem) return item
    return {
      ...item,
      kind: 'route_attention',
      detail: problem,
    }
  }), [run?.decisions, publicationPreference, githubState])
  const allItems = useMemo(() => [
    ...projectedDecisions,
    ...(run?.working || []),
    ...(run?.recent || []),
    ...(run?.archive || []),
  ], [projectedDecisions, run?.working, run?.recent, run?.archive])
  // An item id names its kind and unit. A unit keeps its identity when its
  // kind changes (a recovered check becomes a publish item), so a selection
  // follows the unit rather than vanishing as moved.
  const selection = String(selectedId || '')
  const selectedUnit = selection.slice(selection.indexOf(':') + 1)
  const selected = allItems.find(item => item.id === selection)
    || (!selection || selection.startsWith('task:') ? null : allItems.find(item => item.unit && runUnitKey(item.unit) === selectedUnit))
    || null

  useEffect(() => {
    if (!focusTarget || !focusReady) return
    setMissingTarget(false)
    if (focusTarget.queue) onBack?.()
    else {
      const found = findRunItemByRecord(run, focusTarget.recordId)
      if (found) onSelect?.(found.item.id)
      else setMissingTarget(true)
    }
    onFocusConsumed?.(focusTarget.nonce)
  }, [focusTarget, focusReady, run, onFocusConsumed])

  function selectRunItem(item) { onSelect?.(item.id) }

  const decisions = projectedDecisions
  const privateItems = decisions.filter(item => item.kind === 'private_review' && !isPublicFeedback(item))
  const working = run?.working || []
  // The PR list shows an open or draft PR itself, so saved work for it is Shared work only when the list does not show it. Until the
  // list has been read (publicKeys is null) that is not known, and the saved PR waits instead of appearing here and then moving.
  const listShows = record => record?.type === 'pr' && ['open', 'draft'].includes(record.status)
    && (task?.publicKeys === null || task?.publicKeys?.has(`${(record.repo || record.plan?.repo || '').toLowerCase()}#${record.number}`))
  const visibleWorking = renderPublicWork ? working.filter(item => !runUnitRecords(item).every(listShows)) : working
  // An open issue/PR is inventory, not evidence that an agent is working.
  const agentActivity = visibleWorking.filter(item => ['review_in_progress', 'autopilot'].includes(item.kind))
  const actionsInProgress = visibleWorking.filter(item => ['publishing', 'connecting'].includes(item.kind))
  const sharedItems = visibleWorking.filter(item => !['review_in_progress', 'autopilot', 'publishing', 'connecting'].includes(item.kind))
  const issues = sharedItems.filter(item => runUnitRecords(item).some(record => record?.type === 'issue'))
  const otherShared = sharedItems.filter(item => !issues.includes(item))
  const history = [...(run?.recent || []), ...(run?.archive || [])]
  const publishItems = decisions.filter(item => item.kind === 'publish')
  // The words the send bar will use for this one item, so a Send that still waits is named like the one that replaces it.
  const sendLabel = item => stageApplies(itemPublicationRecords(item), publicationPreference, githubState) ? stageWords(newPrStage).action(1) : NAMES.sendToGitHub
  const readyItems = decisions.filter(item => item.kind === 'mark_ready')
  const preparedItems = [...privateItems, ...decisions.filter(item => item.kind === 'request')]

  // Prepared PRs are one row each in their own tab; opening a row selects it like any other
  // decision. Publication stays with the one send bar below, so a tab switch never drops it.
  const preparedPrItems = decisions.filter(item => runUnitRecords(item).some(record => record?.type === 'pr' && record?.status === 'prepared'))
  const otherPreparedItems = preparedItems.filter(item => !preparedPrItems.includes(item))

  // An opened prepared PR is the page of the tab that lists it, so it never sits above the send bar and the tabs
  // (owner's choice, 2026-11-23). Anything else that is opened keeps its place above them.
  const openInPreparedTab = presentation === 'project' && !!selected && preparedPrItems.some(item => item.id === selected.id)
  const missingSelection = selectedId && !selectedId.startsWith('task:') && !selected
  // On its own page (`record`) one unsent PR carries its own Send, and becomes its PR's page once GitHub has it.
  const isRecordPage = presentation === 'record'
  const sentPull = isRecordPage && !batchOwnership.send && ['open', 'draft'].includes(runPrimaryRecord(selected)?.status) ? recordPull(runPrimaryRecord(selected)) : null
  useEffect(() => { if (sentPull) onOpenPull?.(sentPull) }, [sentPull?.number])
  const isStaged = !!selected && stageApplies(itemPublicationRecords(selected), publicationPreference, githubState)
  const publication = !isRecordPage || selected?.kind !== 'publish' ? null
    : onSendDirect && runUnitRecords(selected).length === 1 && sendIsConfirmedByMobius(runPrimaryRecord(selected)) ? <RecordSend item={selected} stage={newPrStage} staged={isStaged} followLine={followLineOf(runPrimaryRecord(selected), { before: followAtSend })} onSend={onSendDirect} />
      : <ExactBatchAction records={allItems.flatMap(runUnitRecords)} onOwnershipChange={changeBatchOwnership} items={[selected]} mode="send" publicationPreference={publicationPreference} githubState={githubState} newPrStage={newPrStage} onSend={onSend} followAtSend={followAtSend} />
  const Frame = isRecordPage ? Fragment : TaskPane
  const focus = (selected || missingTarget || missingSelection) ? (
      <Frame {...(isRecordPage ? {} : { id: selectedId, dock: false, back: openInPreparedTab ? NAMES.preparedPrs : '' })}>
        <div className="co-run-focus-layout">
          <div className="co-run-focus-detail">
        {missingTarget || missingSelection ? (
          <div className="co-run-empty">
            <Icon name="cycle" size={20} />
            <strong>This contribution moved</strong>
            <span>The current run no longer contains that exact record. {NAMES.sync}, or open its source chat.</span>
          </div>
        ) : (
          <FocusedItem
            item={selected}
            reviewStatus={reviewStatus}
            onFeedback={onFeedback}
            onReview={onReview}
            onDismiss={onDismiss}
            onRestore={onRestore}
            onSettle={onSettle}
            onSetAutopilot={onSetAutopilot}
            onWithdraw={onWithdraw}
            onMarkReady={onMarkReady}
            sendLabel={sendLabel}
            onCheckSource={onCheckSource}
            loadDiff={loadDiff}
            publication={publication}
          />
        )}
          </div>
        </div>
      </Frame>
    ) : null

  const fold = ([items, title]) => items.length ? (
    <details key={title} className="co-run-fold" aria-label={title}>
      <summary><span>{title}</span><b>{items.length}</b><Icon name="chevron" size={14} /></summary>
      <div>{items.map(item => <QuietRow key={item.id} item={activityRowItem(item)} active={item.kind === 'review_in_progress' || actionsInProgress.includes(item) || runUnitRecords(item).some(isAutopilotResponding)} onSelect={selectRunItem} />)}</div>
    </details>
  ) : null
  // All PRs keeps saved public work the live list does not show.
  const inventory = <>{[[issues, 'Issues'], [otherShared, 'Shared work']].map(fold)}</>
  // My work: agent jobs (above the PR list's agent reviews), then agent
  // activity and finished work, out of the PR list's way.
  const myWork = <>
    {[[agentActivity, NAMES.agentRuns], [actionsInProgress, 'Actions in progress']].map(fold)}
    {history.length > 0 || !historyComplete ? (
      <details className="co-run-fold is-recent" onToggle={event => { if (event.currentTarget.open) onNeedHistory?.() }}>
        <summary><span>Finished and closed work</span>{historyComplete ? <b>{history.length}</b> : null}<Icon name="chevron" size={14} /></summary>
        <div>{history.map(item => <QuietRow key={item.id} item={item} onSelect={selectRunItem} />)}</div>
        {historyComplete ? null : <Skeleton rows={2} label="Reading earlier work" />}
      </details>
    ) : null}
  </>

  const currentBatchRecords = useMemo(() => allItems.flatMap(runUnitRecords), [allItems])
  if (isRecordPage) return <section className="co-run is-record" aria-label="Unsent work">{focus}</section>
  if (presentation === 'overview' && !actionCount(publishItems) && !readyCount(readyItems) && !omittedCount && !Object.values(batchOwnership).some(Boolean)) return null

  return (
    <section className="co-run" aria-label="Contributions">
      {openInPreparedTab ? null : focus}
      {!actionCount(publishItems) && !batchOwnership.send ? <TaskPane id="task:send"><h3>Publication status</h3><p>No reviewed changes are waiting to send. Your contributions below show their current public or private status.</p><button className="co-btn co-btn-primary" onClick={() => task?.close()}>Review public contributions</button></TaskPane> : null}
      {!readyCount(readyItems) && !batchOwnership.ready ? <TaskPane id="task:ready"><h3>Review status</h3><p>No drafts are waiting for a review request. Check your public contributions for their current state.</p><button className="co-btn" onClick={() => task?.close()}>View public contributions</button></TaskPane> : null}
      <div className="co-decisions" aria-label="Ready for you">
      <ExactBatchAction
        key="send"
        records={currentBatchRecords}
        onOwnershipChange={changeBatchOwnership}
        items={publishItems}
        mode="send"
        publicationPreference={publicationPreference}
        githubState={githubState}
        newPrStage={newPrStage}
        onSend={onSend}
        followAtSend={followAtSend}
        onSelect={selectRunItem}
      />

      <ExactBatchAction
        key="ready"
        records={currentBatchRecords}
        onOwnershipChange={changeBatchOwnership}
        items={readyItems}
        mode="ready"
        publicationPreference={publicationPreference}
        githubState={githubState}
        onMarkReady={onMarkReady}
        onSelect={selectRunItem}
      />
      {presentation === 'project' && otherPreparedItems.length ? <details className="co-run-fold co-prepared-work" aria-label="Prepared work">
        <summary><span>Prepared work</span><b>{otherPreparedItems.length}</b><Icon name="chevron" size={14} /></summary>
        <div className="co-run-list">{otherPreparedItems.map(item => <DecisionRow key={item.id} item={item} onSelect={selectRunItem} />)}</div>
      </details> : null}
      </div>
      {presentation === 'project' ? controls : null}

      {presentation === 'project' ? <ProjectTabs reviewCount={reviewRequestCount} renderPullRequests={renderPublicWork} inventory={inventory} myJobs={projectProgress} myWork={myWork} edits={edits} editsCount={editsCount} defaultTab={defaultTab} preparedCount={preparedPrItems.length} openTab={openInPreparedTab ? 'prepared' : ''} openKey={selectedId} prepared={openInPreparedTab ? focus : <section className="co-prepared-tab" aria-label={NAMES.preparedPrs}>
        <div className="co-run-list">{preparedPrItems.map(item => <QuietRow key={item.id} item={item} onSelect={selectRunItem} />)}</div>
      </section>} /> : null}
      {presentation !== 'project' ? renderPublicWork?.() : null}
      {omittedCount > 0 ? <p className="co-run-maintenance">{omittedCount} contribution records could not be shown.</p> : null}
    </section>
  )
}
