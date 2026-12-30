import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'
import { buildContributionRun } from '../run.js'

const runRenderer = () => renderModule(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import {
    ContributionRun,
    FocusedItem,
    batchFingerprint,
    publicationRouteProblem,
  } from './ui/Feed.jsx'

  import { TaskContext } from './ui/TaskPane.jsx'
  const noop = () => ({ ok: true })
  export { batchFingerprint, publicationRouteProblem }
  export function renderRun(run, options = {}) {
    return renderToStaticMarkup(React.createElement(TaskContext.Provider, { value: options.cycle ? { cycle: options.cycle } : null }, React.createElement(ContributionRun, {
      run,
      loading: false,
      presentation: options.presentation || 'project',
      selectedId: options.selectedId || '',
      projectName: options.projectName || 'Project',
      defaultTab: options.tab || 'all',
      reviewStatus: { byId: {} },
      cycle: options.cycle || { phase: 'idle' },
      publicationPreference: options.publicationPreference || 'github',
      githubState: options.githubState || 'connected',
      ...(options.historyComplete === undefined ? {} : { historyComplete: options.historyComplete }),
      onStartCycle: noop,
      onStopCycle: noop,
      onOpenCycle: noop,
      onSend: noop,
      onMarkReady: noop,
      onFeedback: noop,
      onDismiss: noop,
      onRestore: noop,
      onSetAutopilot: noop,
      onWithdraw: noop,
      onConnectApp: noop,
      onViewProject: noop,
      loadDiff: noop,
      onSendDirect: options.onSendDirect || null,
      newPrStage: options.newPrStage || 'ready',
    })))
  }
  export function renderFocus(item, options = {}) {
    return renderToStaticMarkup(React.createElement(FocusedItem, {
      item,
      reviewStatus: options.reviewStatus || { byId: {} },
      onReview: options.onReview,
      onFeedback: noop,
      onDismiss: noop,
      onRestore: noop,
      onSetAutopilot: noop,
      onWithdraw: noop,
      onConnectApp: noop,
      onMarkReady: noop,
      loadDiff: noop,
    }))
  }
`)

const noop = () => ({ ok: true })

function record(id, extra = {}) {
  const plan = {
    action: 'pr', repo: 'mobius-os/mobius', title: id,
    branch: 'fix/' + id, head_sha: 'a'.repeat(40),
    ...(extra.plan || {}),
  }
  return {
    id, type: 'pr', repo: plan.repo, status: 'prepared', title: id,
    quality_review: { state: 'all_clear', reviewed_head_sha: plan.head_sha },
    ...extra, plan,
  }
}

test('a prepared PR is a row in its own tab and is sent only from the one send bar', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const rec = record('One reviewed change')
  const item = {
    id: 'publish:one', kind: 'publish', record: rec,
    unit: { type: 'record', id: rec.id, record: rec, records: [rec] },
    label: rec.title, detail: rec.repo,
  }
  const run = { decisions: [item], working: [], recent: [], archive: [], projects: [], privateAction: null }
  const html = renderRun(run)

  assert.match(html, /data-tab="prepared"[^>]*>Prepared PRs<span class="co-tab-count">1<\/span>/)
  assert.doesNotMatch(html, /co-run-row is-publish/)
  assert.doesNotMatch(html, /Needs you|No decisions waiting/)
  // The send bar is the only publication owner: it stays above the tabs, so a tab switch never drops it.
  assert.equal((html.match(/co-run-primary is-send/g) || []).length, 1)
  assert.doesNotMatch(html, /Nothing has gone to GitHub/)
  const listed = renderRun(run, { tab: 'prepared' })
  assert.match(listed, /co-prepared-tab[\s\S]*One reviewed change/)
  assert.equal((listed.match(/co-run-primary is-send/g) || []).length, 1)
  const focused = renderRun(run, { selectedId: item.id })
  assert.match(focused, /Send for review/)
})

test('several prepared PRs of one project are sent together from the one send bar', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const items = ['First change', 'Second change'].map(name => {
    const rec = record(name)
    return { id: 'publish:' + name, kind: 'publish', record: rec, unit: { type: 'record', id: rec.id, record: rec, records: [rec] }, label: name, detail: rec.repo }
  })
  const html = renderRun({ decisions: items, working: [], recent: [], archive: [], projects: [], privateAction: null })
  assert.match(html, /2 prepared PRs/)
  assert.match(html, /Send 2 for review/)
  assert.match(html, /data-tab="prepared"[^>]*>Prepared PRs<span class="co-tab-count">2<\/span>/)
})

test('unsent work has a page of its own whose Send goes straight to Möbius\'s sheet; without that sheet it keeps the exact send bar', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const rec = record('One reviewed change')
  const item = { id: 'publish:one', kind: 'publish', record: rec, unit: { type: 'record', id: rec.id, record: rec, records: [rec] }, label: rec.title, detail: rec.repo }
  const run = { decisions: [item], working: [], recent: [], archive: [], projects: [], privateAction: null }
  const page = renderRun(run, { presentation: 'record', selectedId: item.id, onSendDirect: noop })
  assert.match(page, /^<section class="co-run is-record" aria-label="Unsent work">/)
  assert.match(page, /co-record-send[\s\S]*co-split-main"[^>]*>Send for review</)
  assert.doesNotMatch(page, /co-project-tabs|co-run-primary is-send/, 'no tabs and no second send bar')
  assert.match(renderRun(run, { presentation: 'record', selectedId: item.id, onSendDirect: noop, newPrStage: 'draft' }), /co-split-main"[^>]*>Send as draft</)
  // An update edits a PR that exists, so it has no stage to choose.
  const update = { ...item, record: record('An update', { plan: { action: 'pr_update' } }) }
  update.unit = { type: 'record', id: update.record.id, record: update.record, records: [update.record] }
  assert.match(renderRun({ ...run, decisions: [update] }, { presentation: 'record', selectedId: update.id, onSendDirect: noop }), /co-record-send"><button type="button" class="co-btn co-btn-primary"[^>]*>Send to GitHub</)
  const exact = renderRun(run, { presentation: 'record', selectedId: item.id })
  assert.doesNotMatch(exact, /co-record-send/)
  assert.match(exact, /co-run-primary is-send/)
})

test('a mixed-route publication batch stays behind one exact preflight', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const relay = record('Möbius change')
  const external = record('External change', { plan: { repo: 'owner/project' }, repo: 'owner/project' })
  const update = record('Existing PR update', { plan: { action: 'pr_update' } })
  const items = [relay, external, update].map((rec, index) => ({
    id: `publish:${index}`, kind: 'publish', record: rec,
    unit: { type: 'record', id: rec.id, record: rec, records: [rec] },
    label: rec.title, detail: rec.repo,
  }))
  const html = renderRun({
    decisions: items, working: [], recent: [], archive: [], projects: [],
    privateAction: null,
  }, { publicationPreference: 'mobius', githubState: 'connected', presentation: 'overview' })

  assert.match(html, /3 prepared PRs/)
  assert.match(html, /Privately reviewed. Nothing shared yet/)
  assert.match(html, /Send 3 to GitHub/)
})

test('known route failures leave the public batch before approval', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { publicationRouteProblem } = await runRenderer()
  const external = record('External', { plan: { repo: 'owner/project' }, repo: 'owner/project' })
  const standalone = {
    id: 'publish:external', kind: 'publish', record: external,
    unit: { type: 'record', id: external.id, record: external, records: [external] },
  }
  const update = record('Update', { plan: { action: 'pr_update' } })
  const updateItem = {
    id: 'publish:update', kind: 'publish', record: update,
    unit: { type: 'record', id: update.id, record: update, records: [update] },
  }
  const draft = { ...record('Draft'), status: 'draft' }
  const readyItem = {
    id: 'mark_ready:draft', kind: 'mark_ready', record: draft,
    unit: { type: 'record', id: draft.id, record: draft, records: [draft] },
  }

  assert.match(publicationRouteProblem(standalone, 'mobius', 'disconnected'), /contribute as your account/)
  assert.match(publicationRouteProblem(updateItem, 'mobius', 'disconnected'), /Connect GitHub/)
  assert.match(publicationRouteProblem(readyItem, 'github', 'disconnected'), /Reconnect GitHub/)
})

test('an exact approval fingerprint changes with head, route, and review stage', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { batchFingerprint } = await runRenderer()
  const rec = record('Approved head')
  const item = {
    id: 'publish:head', kind: 'publish', record: rec,
    unit: { type: 'record', id: rec.id, record: rec, records: [rec] },
  }
  const approved = batchFingerprint([item], 'send', 'github', 'connected')
  const changedHead = {
    ...item,
    record: { ...rec, plan: { ...rec.plan, head_sha: 'b'.repeat(40) } },
    unit: {
      ...item.unit,
      record: { ...rec, plan: { ...rec.plan, head_sha: 'b'.repeat(40) } },
      records: [{ ...rec, plan: { ...rec.plan, head_sha: 'b'.repeat(40) } }],
    },
  }

  assert.notEqual(batchFingerprint([changedHead], 'send', 'github', 'connected'), approved)
  assert.notEqual(batchFingerprint([item], 'send', 'mobius', 'connected'), approved)
  assert.notEqual(batchFingerprint([item], 'ready', 'github', 'connected'), approved)
  // Opening as a draft is a different public action than opening for review.
  assert.notEqual(batchFingerprint([item], 'send', 'github', 'connected', 'draft'), approved)
  assert.equal(batchFingerprint([item], 'send', 'github', 'connected', 'ready'), approved)
  assert.equal(batchFingerprint([item], 'ready', 'github', 'connected', 'draft'), batchFingerprint([item], 'ready', 'github', 'connected'), 'marking ready has no stage')
})

test('the Run keeps project identity without duplicating Projects navigation', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const projects = [
    { key: 'one', name: 'One', canonical_repo: 'owner/one' },
    { key: 'two', name: 'Two', canonical_repo: 'owner/two' },
  ]
  const records = projects.map((project) => record(project.name, {
    repo: project.canonical_repo,
    plan: { repo: project.canonical_repo },
  }))
  const decisions = records.map((rec, index) => ({
    id: `private_review:${rec.id}`,
    kind: 'private_review',
    record: rec,
    unit: { type: 'record', id: rec.id, record: rec, records: [rec] },
    project: projects[index],
    label: rec.title,
    detail: `Private review needed · ${rec.repo}`,
  }))
  const run = {
    decisions, working: [], recent: [], archive: [],
    projects: projects.map(project => ({
      id: `project:${project.key}`, project, label: project.name, detail: 'Local work',
    })),
    privateAction: { label: 'Prepare all', count: 2, draft: 'Prepare both projects' },
  }
  const html = renderRun(run, { tab: 'prepared' })

  assert.match(html, /Prepared PRs/)
  assert.doesNotMatch(html, /Prepare &amp; review|Run full cycle|Inspect changes/)
  assert.match(html, /owner\/one/)
  assert.match(html, /owner\/two/)
  assert.doesNotMatch(html, /Needs you|No decisions waiting/)
  assert.match(html, /co-run-quiet-row/)
  assert.doesNotMatch(html, /projects represented in this snapshot/)
  assert.doesNotMatch(html, /Browse projects/)
  assert.doesNotMatch(html, /<select|Filter by project|All projects/)
  assert.doesNotMatch(html, /You’re caught up/)
})

test('pending private review proposals do not become agent tasks merely because a project cycle runs', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const rec = record('Private fix')
  const item = {
    id: `private_review:${rec.id}`, kind: 'private_review', record: rec,
    unit: { type: 'record', id: rec.id, record: rec, records: [rec] },
    label: rec.title, detail: `Private fixes needed · ${rec.repo}`,
  }
  const html = renderRun({
    decisions: [item], working: [], recent: [], archive: [], projects: [],
    privateAction: { label: 'Fix', count: 1, draft: 'Fix private work' },
  }, { cycle: { phase: 'running', runtime: { running: true } }, tab: 'prepared' })

  assert.match(html, /Prepared PRs/)
  assert.doesNotMatch(html, /Agent activity|is-review_in_progress|Private run in progress/)
  assert.doesNotMatch(html, /Needs you|No decisions waiting/)
  assert.doesNotMatch(html, /co-run-private-items/)
  assert.match(html, /co-run-quiet-row/)
})

test('focused batch and private items are inspectable but cannot bypass their one owner', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderFocus } = await runRenderer()
  const rec = record('Reviewed detail', { chat_id: 'source-a' })
  for (const kind of ['publish', 'private_review']) {
    const html = renderFocus({
      id: `${kind}:detail`, kind, record: rec,
      unit: { type: 'record', id: rec.id, record: rec, records: [rec] },
      label: rec.title, detail: rec.repo,
    })
    assert.doesNotMatch(html, />Send PR</)
    assert.match(html, /Open source chat/)
  }
})

test('a prepared record of a retired stack opens with its reason and Discard, never Send or Review', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderFocus } = await runRenderer()
  const stacked = record('Old layer', { chat_id: 'chat-a', quality_review: null, plan: { stack: { id: 'old', position: 2, total: 2, base_branch: 'stack/old/1' } } })
  const [item] = buildContributionRun({ records: [stacked] }).decisions
  assert.equal(item.kind, 'prepare_again')
  const html = renderFocus(item, { onReview: () => ({ ok: true }) })

  assert.match(html, /Prepare this again as its own pull request/)
  assert.match(html, /which Contribute no longer sends/)
  assert.match(html, /Discard prepared PR/)
  assert.match(html, /Fix in chat/)
  assert.doesNotMatch(html, />Send (PR|update)</)
  assert.doesNotMatch(html, /Review group|class="co-group-member"/)
})

test('durable Ready errors stay visible with only deliberate safe recovery', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderFocus } = await runRenderer()
  const draft = {
    ...record('Ready recovery'), status: 'draft',
    last_ready_error: 'Auto-merge is enabled on this pull request.',
    last_ready_error_code: 'ready_auto_merge_enabled',
    url: 'https://github.com/mobius-os/mobius/pull/1',
  }
  const html = renderFocus({
    id: 'ready_attention:draft', kind: 'ready_attention', record: draft,
    unit: { type: 'record', id: draft.id, record: draft, records: [draft] },
    label: draft.title, detail: draft.last_ready_error,
  })

  assert.match(html, /Auto-merge is enabled/)
  assert.match(html, /I turned off auto-merge\. Open for review again/)
  assert.match(html, /Open pull request/)
})

test('dismissed work is discoverable in My work and retains exact restore links', async (t) => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun, renderFocus } = await runRenderer()
  const archived = { ...record('Restore me'), status: 'abandoned' }
  const item = {
    id: 'archived:restore', kind: 'archived', record: archived,
    unit: { type: 'record', id: archived.id, record: archived, records: [archived] },
    label: archived.title, detail: 'Dismissed',
  }
  const runHtml = renderRun({
    decisions: [], working: [], recent: [], archive: [item], projects: [],
    privateAction: null,
  }, { tab: 'mine' })
  const focusHtml = renderFocus(item)

  assert.doesNotMatch(runHtml, /Archived proposals/)
  assert.match(runHtml, /Finished and closed work<\/span><b>1<\/b>/)
  assert.match(runHtml, /Restore me/)
  assert.match(focusHtml, />Restore</)
})

test('the global workspace keeps exact ready batches without duplicating project inventories', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const rec = record('Ready change')
  const publish = { id: 'publish:ready', kind: 'publish', record: rec, unit: { type: 'record', record: rec, records: [rec] }, label: rec.title, detail: rec.repo }
  const run = { decisions: [publish], working: [], recent: [], archive: [] }
  assert.match(renderRun(run, { presentation: 'overview' }), /Send for review/)
  assert.doesNotMatch(renderRun(run, { presentation: 'overview' }), /Needs you|Private proposals · not shared|In progress/)
  assert.equal(renderRun({ decisions: [], working: [], recent: [], archive: [] }, { presentation: 'overview' }), '')
  const focused = renderRun(run, { selectedId: publish.id, projectName: 'Example' })
  assert.match(focused, /co-run-focus-detail/)
  assert.match(focused, /Send for review/) // inventory remains beside the selected task
  assert.match(focused, /Ready change/)
})


test('non-actionable batch records leave no empty overview spacing', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const sent = { ...record('Already sent'), status: 'open' }
  const managedDraft = { ...record('Managed draft'), status: 'draft', submission_mode: 'mobius-bot' }
  const item = (kind, rec) => ({ id: `${kind}:${rec.id}`, kind, record: rec,
    unit: { type: 'record', record: rec, records: [rec] } })
  const html = renderRun({ decisions: [item('publish', sent), item('mark_ready', managedDraft)],
    working: [], recent: [], archive: [] }, { presentation: 'overview' })
  assert.equal(html, '')
})

test('seven open issues are shared inventory, never seven agent tasks', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const issues = Array.from({ length: 7 }, (_, index) => {
    const rec = record(`Open issue ${index + 1}`, { type: 'issue', status: 'open', number: index + 1 })
    return { id: rec.id, kind: 'public', record: rec, label: rec.title, detail: `Public · ${rec.repo}` }
  })
  const html = renderRun({ working: issues }, { cycle: { phase: 'paused' } })
  assert.match(html, /aria-label="Issues"/)
  assert.doesNotMatch(html, /Agent activity|In progress|co-working-icon/)
  for (let index = 1; index <= 7; index++) assert.match(html, new RegExp(`Open issue ${index}`))
})

test('prepared PRs have a counted tab while public follow-ups keep their own work home', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const records = [record('New private proposal'), record('Private revision', { plan: { action: 'pr_update' } }),
    record('Public PR follow-up', { status: 'open' })]
  const html = renderRun({ decisions: records.map(rec => ({ id: rec.id, kind: 'private_review', record: rec, label: rec.title, detail: rec.repo })) })
  assert.match(html, /Prepared PRs<span class="co-tab-count">2<\/span>/)
  assert.equal((html.match(/co-run-row-action/g) || []).length, 1)
  const prepared = renderRun({ decisions: records.map(rec => ({ id: rec.id, kind: 'private_review', record: rec, label: rec.title, detail: rec.repo })) }, { tab: 'prepared' })
  assert.match(prepared, /<strong>Private revision<\/strong>/)
  assert.match(prepared, /<strong>New private proposal<\/strong>/)
  assert.equal((html.match(/<strong>Public PR follow-up<\/strong>/g) || []).length, 1)
})

test('the fold of finished work shows no count until the older history is loaded, and shows itself when only older history exists', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const outcome = status => ({ id: status, kind: 'recent', record: record(status, { status }), label: status, detail: status })
  const partial = renderRun({ recent: [outcome('merged')], archive: [] }, { tab: 'mine', historyComplete: false })
  assert.match(partial, /Finished and closed work<\/span><svg/, 'a count of part of the history would be wrong')
  assert.doesNotMatch(partial, /Finished and closed work<\/span><b>/)
  assert.match(partial, /class="co-skel" role="status"><span class="co-visually-hidden">Reading earlier work<\/span>/, 'opening the fold says the rest is being read')
  // Nothing is loaded yet but the history may hold older records: the fold is there to ask for them.
  assert.match(renderRun({ recent: [], archive: [] }, { tab: 'mine', historyComplete: false }), /Finished and closed work/)
  // Once everything is loaded the fold shows the count again, and is gone when there is nothing.
  assert.match(renderRun({ recent: [outcome('merged')], archive: [] }, { tab: 'mine' }), /Finished and closed work<\/span><b>1<\/b>/)
  assert.doesNotMatch(renderRun({ recent: [], archive: [] }, { tab: 'mine' }), /Finished and closed work/)
})

test('history names outcomes honestly without an archive or success-only implication', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const outcome = status => ({ id: status, kind: 'recent', record: record(status, { status }), label: status, detail: status })
  const html = renderRun({ recent: ['merged', 'closed', 'local', 'superseded'].map(outcome), archive: [outcome('abandoned')] }, { tab: 'mine' })
  assert.match(html, /Finished and closed work<\/span><b>5<\/b>/)
  // Finished work lives in My work, not under the PR list.
  assert.doesNotMatch(renderRun({ recent: [outcome('merged')] }), /Finished and closed work/)
  assert.doesNotMatch(html, /Archived proposals/)
  assert.match(html, /abandoned/)
  assert.doesNotMatch(html, /Done recently|Recent outcomes/)
})

test('only recorded work activity moves; queued agent follow-up stays still', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderRun } = await runRenderer()
  const rec = record('Queued public repair', { status: 'open', autopilot: { enabled: true, state: 'idle' } })
  const item = { id: rec.id, kind: 'autopilot', record: rec, label: rec.title, detail: 'Agent handling public follow-up' }
  const queued = renderRun({ working: [item] }, { tab: 'mine' })
  assert.match(queued, /Agent follow-up queued/)
  assert.doesNotMatch(queued, /co-working-icon|Agent handling public follow-up/)
  const responding = renderRun({ working: [{ ...item, record: { ...rec, autopilot: { enabled: true, state: 'responding' } } }] }, { tab: 'mine' })
  assert.match(responding, /co-working-icon/)
})
