// Run: MOBIUS_FRONTEND_NODE_MODULES=/data/platform/frontend/node_modules \
//      node test/workspace-browser.mjs
// Forty-three scenarios, each on a fresh page: runWorkspaceChecks (the project fixture),
// runPopupFitChecks (the project fixture: its Actions menus stay on a phone screen),
// runBulkReviewWindowChecks (the review window over 30 selected PRs keeps Start and Cancel on screen and scrolls the PR list in the head),
// runProjectScreenChecks (the project fixture: the project screen has no status row, whatever GitHub has for the project),
// runRepositoryGroupChecks (the project fixture: the list leads with Worked with, each with its last activity, and folds the rest into Other repositories),
// runDeskFrameChecks (the whole app: a review started on a PR page frames its Desk row),
// runPullReadingChecks (the whole app: reading a PR page: pictures, the Checks tab, why a check failed, one commit's diff, the wide page, the escalation, and the parts of a page that stay when the PR moves),
// runStoppedCardChecks (the whole app: the autopilot stopped card shows its whole note behind Show full message only when text is hidden, says when it stopped, and Continue following and Stop following reach the autopilot route),
// runDeskListChecks (the whole app: the Inbox is sections by next step whose rows share one layout, each with its button, and the badge is their sum; Activity puts
//   the agents at work first and its Agents filter lists what is over, what GitHub did not answer for and a run in an unknown repository, never what waits on you;
//   Pull requests splits Mine and Others, and Merged lists GitHub's merges by anyone with what only local records know, once each; a merged row opens its PR page),
// runReviewRequestChecks (the whole app: a review you submit takes its row out of the Inbox),
// runSyncNoteChecks (the whole app: the header's Last synced stands only on reads that came back, a failed review-request read included),
// runRepositoryLinkChecks (a repository row with a GitHub update links to Settings or the App Store, lined up under its text),
// runSharedStateChecks (the whole app, on a fake clock: what the Desk, a repository's list, Activity or a PR page learns of a PR shows on all of them in the same moment, a move is read once, and what the owner does shows everywhere as it is confirmed and stays while GitHub catches up; and the window of an action stays until there is an outcome),
// runSyncLineChecks (the whole app, on a fake clock: a Sync says what it changed in a line that goes away; the app shown again after a while syncs quietly),
// runInstantOpenChecks (the whole app: it opens from its last-known copy and updates quietly; a first visit and a failed update behave as said),
// runRepositoryListChecks (the whole app: a repository's list opens from its last-known copy and updates in place, titles come first for a repository with no copy, lists are read in the background only after the desk's reads, the always-load switch, and every action reads its PR as it starts),
// runListCadenceChecks (the whole app, on a fake clock: a pinned list is kept current by one probe every ten seconds and only the PRs that moved are read, and the hub's budget rules hold for it),
// runShortRunsChecks (the whole app, on a Möbius that answers the short list of review runs: the Review tab reads the run itself before it shows a document),
// runEarlierVerdictChecks (the whole app: the earlier/held review card keeps Check again and Discard for an unconfirmed verdict, and its decision waits while its own reader re-reads a changed run),
// runReviewHelperWaitChecks (the whole app: a review waiting on its helper reads as at work, not stopped),
// runRespondAnswerChecks (the whole app: a Respond-to-feedback chat that asks you is answered from the Review tab, with no Answer-the-agent button),
// runRespondResultChecks (the whole app, on a Möbius that confirms Post on its own sheet: a saved Respond-to-feedback answer is a draft to send in the Review tab, and Post, Discard and its stale and busy states work),
// runRespondPostOffChecks (the whole app, on a Möbius that does not confirm it: Post is off with its reason in words, at every width, and the rest of the card still works),
// runRespondAgainChecks (the whole app: Respond again is delivered into the PR's existing conversation as a message),
// runRespondChoicesChecks (the whole app: an answer that asks the owner to choose is an Inbox row and a card of questions, Continue saves the picks and tells the PR's conversation once, the answer that follows wears Your choice notes, and the Respond window carries the setting),
// runHandBackChoicesChecks (the whole app: a followed PR's hand-back asks its questions with the same picker where Möbius takes the picks, and is today's card elsewhere),
// runAskApprovalChecks (the whole app: a reviewer who looked again without approving is asked to approve with a note, an approval of the same work carries over, and where Möbius confirms the owner's taps on its own sheet Merge is one tap),
// runRequestReviewChecks (the whole app: your own PR gets a Request review button beside Actions, a sheet that asks anyone, and a Review tab that lists who was asked),
// runRequestReviewListChecks (the whole app: your own PRs offer Request review in the PR list, on one row or over the ticked ones),
// runRepositoryPickerChecks (the whole app: the Add repository form opens where it can be filled in and sent),
// runTapBoxChecks (the whole app: every compact control takes a full 44px tap, and no tap box covers another control's face).
// runSettingsSavingChecks (the whole app: what the Settings window says while it saves, when a save fails and when it is closed over unsaved text).
// runLifecycleViewsChecks (the whole app: your own PR in the merge queue, a review that did not finish, a cut list of review runs and a project run that stopped show on the Desk).
// runHeldRecordChecks (the whole app: an update whose PR merged first and a merge that never landed are Inbox rows, each opens on its exits, and Discard is one checked write).
// runInboxSendChecks (the whole app, on a Möbius that confirms publications: Send on an Inbox row asks Möbius's own sheet for exactly that record first, a cancel sends nothing).
// runPullBackPosition (the whole app: Back from a PR page returns to the row it was opened from, in a long Inbox section and in a repository's list, at the same place),
// runFailedChecksShortcut (the whole app: See failing checks opens the PR's Checks tab without a write or an agent),
// runPullIntentChecks (notification and chat links open the PR page over the Desk, the newest link winning; an agent review link opens its review window),
// runPostWindowChecks (the Post window stays the same window while its text or a refusal arrives),
// runFollowChecks (the whole app: Follow this PR on a Möbius that can follow a PR after it was sent, confirmed on Möbius's own sheet),
// runSyncChecks (the whole app, on a fake clock: what changes outside the app shows within its bound on a frame nobody focuses, and a busy hour stays in budget),
// runStaleAnswerChecks (the whole app: a slow read of the review runs never hides the review the owner just started),
// runDensityChecks (the text, controls and list air each input and width takes).
// Run one with WORKSPACE_BROWSER_ONLY=runDeskFrameChecks (and one viewport with WORKSPACE_BROWSER_VIEWPORT=desktop), for example while
// runWorkspaceChecks is red, so the Desk check can still show green.
// Actual app components, native Chromium DOM, and no live app/backend. The
// browser gets a disposable profile; all transports and host capabilities are
// mocked before mount, with CSP and CDP network blocking as a second boundary.
// PR98 deliberately moved the fixed selection tray into the list header,
// anchored detail/agent actions inline, and combined Description + Activity
// into Conversation. Test those placements without weakening the retained
// selection, focus-return, exact-consent, navigation or retry contracts.
// Local source comparison stays read-only; preparation/editing and applying
// accepted updates are explicit agent handoffs, not direct editor/apply buttons.
import { spawn } from 'node:child_process'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { frontendModules } from './render-harness.mjs'

const root = dirname(fileURLToPath(new URL('../package.json', import.meta.url)))
const ENTRY = '\0workspace-browser-fixture'
const fixture = String.raw`
import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ProjectRow, SourceMap } from './ui/SourceMap.jsx'
import { OpenSplitButton } from './ui/OpenSplitButton.jsx'
import { ReviewSelection } from './ui/ReviewSelection.jsx'
import { RepositoryPicker } from './ui/RepositoryPicker.jsx'
import { ProjectControls } from './ui/ProjectControls.jsx'
import { ReviewDialog } from './ui/ReviewDialog.jsx'
import { ReviewConfirmation } from './ui/ReviewConfirmation.jsx'
import { PostFindings } from './ui/PostFindings.jsx'
import { PullFiles } from './ui/PullFiles.jsx'
import { ProjectEdits } from './ui/ProjectEdits.jsx'
import { localChangeSentence, localChangeSummary } from './source-map.js'
import { PullRequests } from './ui/PullRequests.jsx'
import { ContributionRun } from './ui/Feed.jsx'
import { ReviewPlan } from './ui/ContributionCard.jsx'
import { ScreenshotLoaderContext } from './ui/useScreenshots.js'
import { fetchContributionScreenshot } from './api.js'
import { organizePrivateWorkAction } from './review.js'
import { CSS } from './theme.js'
import { NAMES } from './names.js'
import { COPY_REPLIES, TAKE_BACK } from './respond-result.js'
import { stageWords } from './publication-stage.js'
import { followAtSend } from './follow-note.js'
import { saveCycleState } from './storage.js'
import { saveDeskCopy } from './desk-copy.js'
import { listCopyOf, saveListCopy } from './repository-list-copy.js'
import { createSyncHub } from './refresh.js'
import { createRepositoryLists } from './repository-lists.js'
import { RepositoryListsContext } from './ui/useRepositoryList.js'
import { SyncHubContext, useDeskReviewRuns } from './ui/useReviewList.js'
import ContributeApp, { GithubPullsUnavailable } from './index.jsx'

const HEAD = 'a'.repeat(40), SECOND_HEAD = 'c'.repeat(40), BASE = 'b'.repeat(40)
const projects = [
  { key: 'app:fixture', kind: 'app', name: 'Fixture project', available: true,
    canonical_repo: 'owner/project', viewerPermission: 'WRITE', head_sha: HEAD,
    base_sha: BASE, localFiles: 1, workingFiles: 0 },
  { key: 'app:other', kind: 'app', name: 'Other project', available: true,
    canonical_repo: 'owner/other', viewerPermission: 'WRITE', head_sha: HEAD,
    base_sha: BASE, localFiles: 1, workingFiles: 0 },
]
const pull = (number, extra = {}) => ({
  number, title: 'Contribution ' + number, headRefOid: HEAD, baseRefOid: BASE,
  baseRefName: 'main', baseRef: { target: { oid: BASE } }, state: 'OPEN', isDraft: false, url: 'https://github.com/owner/project/pull/' + number,
  repository: { nameWithOwner: 'owner/project', viewerPermission: 'WRITE' },
  changedFiles: 1, additions: 1, deletions: 0, createdAt: '2026-09-07T12:00:00Z', updatedAt: '2026-09-07T13:00:00Z',
  author: { login: 'owner' }, assignees: { nodes: [] },
  // A PR GitHub read completely: the PR machine reads a PR without these facts as "could not be read" and disables its actions.
  mergeable: 'MERGEABLE', reviewDecision: null, commits: { nodes: [{ commit: { statusCheckRollup: null } }] },
  latestOpinionatedReviews: { nodes: [] }, reviewThreads: { nodes: [] }, ...extra,
})
// A description in sections, so the prepared PR's page has something to read: headings, a plain list, term | text rows.
// (The fixture lives in a template string, so a code span is built without a literal backtick.)
const code = text => String.fromCharCode(96) + text + String.fromCharCode(96)
const PREPARED_BODY = [
  '## Why', '', 'Opening a report took several seconds, because the list of reports was read twice.', '',
  '- the list was read once to count it and again to show it;', '- nothing kept the answer between two opens.', '',
  '## What changes', '',
  '- **Reader** (' + code('reader.js') + ', route ' + code('GET /reports') + '): reads each report once, then counts it from what it already has.',
  '- **Cache.** Keeps the last answer for a minute, one per report, so a second open does not read again.',
  '- **Sending**: nothing new is sent to anyone.', '',
  '## Tests', '', 'New tests cover the single read and the cache, including a report that changed in between.',
].join('\n')
const prepared = {
  id: 'fixture-prepared', type: 'pr', status: 'prepared', repo: 'owner/project',
  title: 'Reviewed local change', summary: 'Reports open in about a second, because each one is read once and kept for a minute.',
  plan: { action: 'pr', repo: 'owner/project', title: 'Reviewed local change', body_draft: PREPARED_BODY, labels: ['enhancement', 'area: apps'],
    diff_stat: '3 files changed, 42 insertions(+), 7 deletions(-)', head_sha: HEAD, branch: 'fix/fixture' },
  quality_review: { state: 'all_clear', reviewed_head_sha: HEAD },
}
const calls = { ledger: [], autopilot: [], exactRuns: [], restores: [], diffs: [], requests: [], starts: [], publications: [], status: [], forbidden: [], opened: [], releases: [], stops: [], messages: [], respondDeliveries: [], appChatStarts: [], asks: [], reviewRequests: [], merges: [], grants: [], githubRetries: 0 }
const values = new Map(), versions = new Map(), navigation = [], reviewRuns = [], respondChats = [], storageWatchers = {}
let versionCounter = 0
const pulls = [pull(7), pull(8, { headRefOid: SECOND_HEAD, assignees: { nodes: [{ login: 'teammate' }] } })]
// Reachable only by exact read, as a closed PR is absent from open search.
const closedPulls = [pull(11, { title: 'Closed contribution', state: 'CLOSED' }), pull(12, { title: 'Merged contribution', state: 'MERGED' })]
// A finished review of PR 7 with the verdict in the given state; the server's own item states follow it.
const VERDICT_ITEM_STATES = { proposed: 'verdict_pending', posted: 'all_clear', unknown: 'verdict_unknown' }
const verdictRun = verdict => ({ id: 'review-verdict', chat_id: 'review-chat-fixture', mode: 'review', state: verdict === 'proposed' ? 'needs_you' : 'complete', can_stop: false,
  items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: VERDICT_ITEM_STATES[verdict], summary: 'Looks right.',
    verdict_proposal: { id: 'f'.repeat(32), state: verdict, event: 'APPROVE', head_sha: HEAD, body: '**Möbius review: Approved**\n\nLooks right.' } }] })
// A review at work on PR 7; execution is the platform's state of the chat that runs it.
const reviewingRun = (execution, id = 'review-helper') => ({ id, chat_id: 'review-chat-fixture', mode: 'review', state: 'reviewing', execution_state: execution, can_stop: true,
  items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'reviewing' }] })
// A run as the platform's short list gives it (window.summaryRuns): no documents, the findings cut, a verdict with only its ids and state.
const WHOLE_NOTE = '… open this run for the full findings'
const shortRun = run => ({ ...run, items: run.items.map(({ summary, tests, verdict_proposal: proposal, ...item }) => ({ ...item,
  ...(summary ? { summary: summary.length > 240 ? summary.slice(0, 240 - WHOLE_NOTE.length) + WHOLE_NOTE : summary, ...(summary.length > 240 ? { summary_truncated: true } : {}) } : {}),
  ...(proposal ? { verdict_proposal: { id: proposal.id, state: proposal.state, event: proposal.event, head_sha: proposal.head_sha } } : {}) })) })
// What GitHub charges, as measured on a real account: the Desk's question 1 point, PRs in full 14 per 25, a probe 1, a repository's list 1 (2 with its discussions).
// Each answer carries the account's rateLimit, as the real API does.
const GITHUB_COST = { ContributeIncomingReviews: 1, ContributeChangeProbe: 1, ContributeListTitles: 1, ContributeOpenCounts: 1 }
function charged(query, aliases = 0) {
  const name = /query (\w+)/.exec(query)?.[1]
  const cost = name === 'ContributeReviewPulls' ? Math.ceil(aliases * 14 / 25) : name === 'ContributeListDetails' || name === 'ContributeMovedOwnPulls' ? Math.ceil(aliases * 6 / 10) : name === 'ContributeListProbe' ? aliases * (query.includes('reviewThreads') ? 2 : 1) : GITHUB_COST[name] || 0
  window.githubPoints += cost; window.githubRemaining -= cost
  return { cost, remaining: window.githubRemaining }
}
window.githubPoints = 0; window.githubRemaining = 5000
// A PR as GitHub lists it now: PR 8 carries a new head once a scenario has pushed to it.
const listedPull = pr => (window.fixtureChangedHead && pr.number === 8 ? { ...pr, headRefOid: 'e'.repeat(40) } : pr)
// A read of a list that a scenario holds (window.holdPulls): releasePulls() lets every held one go.
const heldPulls = () => new Promise(resolve => { const others = window.releasePulls; window.releasePulls = () => { others?.(); resolve() } })
// Every PR the fixture's GitHub holds: the project's own and the ones a scenario puts in the Desk's searches.
// PRs 11 and 12 are known to an exact read of one PR only; the others there are what a scenario merged or closed.
const everyPull = () => [...pulls, ...closedPulls.filter(pr => pr.number > 12 || pr.number < 11), ...(window.githubRequests || []), ...(window.githubInvolved || [])]
const response = (value, headers = {}) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json', ...headers } })
// GitHub's free answer: asked again with the ETag of the last one, 304 while what it stands for is the same.
const etags = []
const etagged = (options, value, standsFor = value) => {
  const state = JSON.stringify(standsFor)
  if (!etags.includes(state)) etags.push(state)
  const ETag = '"' + etags.indexOf(state) + '"'
  return options.headers?.['If-None-Match'] === ETag ? new Response(null, { status: 304, headers: { ETag } }) : response(value, { ETag })
}
// A prompt preview resolves settings; it is a read, not a public action.
// A read of the list of review runs, whichever form it asks for (the app asks for the short list).
const isRunsRead = call => call.method === 'GET' && call.url.split('?')[0] === '/api/github/contributions/fixture-app/review-runs'
const mutationRequests = () => calls.requests.filter(call => call.method !== 'GET' && call.url !== '/api/github/graphql' && !call.url.endsWith('/review-preview'))
function forbidden(kind) {
  return (...args) => { calls.forbidden.push({ kind, args: args.map(String) }); throw new Error('Forbidden fixture transport: ' + kind) }
}
// What the platform leaves on a mounted record once it took the owner's answer to a hand-back, as the app reads it again: the flag
// cleared, and following on or off. A scenario that mirrors more sets window.onAutopilotPost. The next mount starts from its own records again.
const answeredHandBacks = []
function answerHandBack(body, id) {
  const stopped = (window.mountedRecords || []).find(record => record.id === id)
  if (!stopped) return
  const answered = { ...stopped, needs_attention: false, attention: null, autopilot: { ...stopped.autopilot, enabled: body.enabled, state: 'idle' } }
  answeredHandBacks.push({ id, desk: window.deskRecords })
  values.set('contributions/' + id + '.json', answered)
  window.deskRecords = [answered]
}
window.fetch = async (url, options = {}) => {
  const call = { url: String(url), method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null, at: Date.now() }
  calls.requests.push(call)
  // The app's own save of the prompts, compared and set like the platform does. A scenario answers it itself with window.answerPromptSave.
  if (call.method === 'PUT' && call.url === '/api/storage/apps/fixture-app/review-workflow.json') {
    const headers = new Headers(options.headers), ifMatch = headers.get('If-Match')
    const save = () => savePromptsFixture('review-workflow.json', call.body, ifMatch ? { ifMatch } : { ifNoneMatch: true })
      .then(receipt => new Response(null, { status: 204, headers: { ETag: receipt.version } }), error => new Response('{}', { status: error.status }))
    return window.answerPromptSave ? window.answerPromptSave(save) : save()
  }
  // The platform's note asking reviewers who looked again to approve: the one public write of the Ask for approval sheet.
  if (call.method === 'POST' && call.url === '/api/github/contributions/fixture-app/pulls/merge') { calls.merges.push(call.body); return response({ state: 'merged', merge_sha: 'a'.repeat(40), repo: call.body.repo, number: call.body.number, head_sha: call.body.head_sha }) }
  // Continue following or Stop following on an escalated PR: the platform's autopilot route.
  if (call.method === 'POST' && /^\/api\/github\/contributions\/fixture-app\/[\w-]+\/autopilot$/.test(call.url)) { calls.autopilot.push({ url: call.url, ...call.body }); (window.onAutopilotPost || answerHandBack)(call.body, call.url.split('/').at(-2)); return response({ status: 'ok', enabled: call.body.enabled, push_mode: call.body.push_mode || window.followMode || 'auto' }) }
  if (call.method === 'POST' && call.url === '/api/github/contributions/fixture-app/pulls/ask-approval') { calls.asks.push(call.body); return response({ state: 'asked', observed_head_sha: call.body.head_sha, repo: call.body.repo, number: call.body.number, head_sha: call.body.head_sha }) }
  // The platform's GitHub review request to anyone the owner picks: the one public write of the Request review sheet. GitHub then lists them as pending.
  if (call.method === 'POST' && call.url === '/api/github/contributions/fixture-app/pulls/request-review') {
    calls.reviewRequests.push(call.body)
    const pending = ((pulls.find(item => item.number === call.body.number) || pulls[0]).reviewRequests ||= { nodes: [] })
    for (const login of call.body.reviewers) { pending.nodes.push({ requestedReviewer: { __typename: 'User', login } }); pending.totalCount = pending.nodes.length; (window.reviewRequestEvents ||= []).push({ createdAt: new Date().toISOString(), requestedReviewer: { __typename: 'User', login } }) }
    return response({ state: 'requested', observed_head_sha: call.body.head_sha, repo: call.body.repo, number: call.body.number, head_sha: call.body.head_sha })
  }
  // A conversation of the app: the platform returns the PR's existing one for its scope, and takes a message into any chat the app made.
  if (call.method === 'POST' && call.url === '/api/app-chats/start') { calls.appChatStarts.push(call.body); return response({ chat_id: 'respond-chat-fixture', outcome: 'reused' }) }
  // The app's own conversation for a PR's Respond scope, with the agent it keeps.
  if (call.method === 'GET' && call.url.startsWith('/api/app-chats?scope=')) return response([{ id: 'respond-chat-fixture', provider: 'codex', model: 'fixture-model', effort: 'xhigh', scope: decodeURIComponent(call.url.split('scope=')[1]) }])
  // Post's handoff: the platform wakes the PR's chat with its own fixed instruction, once per grant.
  if (call.method === 'POST' && call.url === '/api/owner-grants/respond-deliver') { calls.respondDeliveries.push(call.body); return response({ ok: true }) }
  if (call.method === 'POST' && /^\/api\/chats\/[\w-]+\/messages$/.test(call.url)) { calls.messages.push({ chatId: call.url.split('/')[3], ...call.body }); return response({ status: 'started' }) }
  // A model change on a conversation the app made: allowed within its provider (the platform refuses another).
  if (call.method === 'PATCH' && /^\/api\/app-chats\/[\w-]+$/.test(call.url)) return response({ id: call.url.split('/')[3], ...call.body })
  if (call.url === '/api/models') return response({providers:{codex:[{id:'fixture-model',label:'Fixture model',available:true,effort_levels:['none','minimal','low','medium','high','xhigh'],default_effort:'low'},{id:'other-fixture-model',label:'Other fixture model',available:true,effort_levels:['low','medium','high'],default_effort:'medium'}],claude:[{id:'claude-fixture',label:'Claude fixture',available:true,effort_levels:null,default_effort:'high'}]}})
  if (call.url === '/api/owner/model-prefs') return response({hidden_ids:[]})
  if (call.url === '/api/auth/providers/status') return response({codex:{configured:true,available:true,name:'OpenAI Codex'},claude:{configured:true,available:true,name:'Claude Code'}})
  if (window.presetsMissing && call.url === '/api/github/contributions/fixture-app/review-presets') return new Response(JSON.stringify({detail:'Not Found'}), {status:404})
  if (call.url === '/api/github/contributions/fixture-app/review-presets' && call.method === 'GET') return response({presets:{review_prompt:'Review fixture',fix_prompt:'Fix fixture',merge_prompt:'Merge fixture',autopilot:true},capabilities:window.fixtureCapabilities || {review_fix_merge:false,post_review:false}})
  if (call.url === '/api/github/contributions/fixture-app/review-preview' && call.method === 'POST') return response({preview_sha256:'f'.repeat(64),options:{provider:'codex',model:'fixture-model'}})
  // What GitHub holds of each repository's open PRs, for the probe and for the count of open PRs (the same PRs its list reads).
  if (call.url === '/api/github/graphql' && call.method === 'POST' && /query ContributeList(Probe)|query ContributeOpenCounts/.test(call.body.query)) {
    const probing = call.body.query.includes('ContributeListProbe')
    const aliases = [...call.body.query.matchAll(/(r\d+): search\(query:"repo:([^ "]+) is:pr is:open"/g)]
    if (probing && window.holdPulls) await heldPulls()
    const probed = ({ number, updatedAt, headRefOid, baseRefOid, baseRef, isDraft, mergeable, reviewDecision, mergeQueueEntry, commits, reviewThreads, viewerLatestReview, repository, headRepository }) => ({ number, updatedAt, headRefOid, baseRefOid, baseRef, isDraft, mergeable, reviewDecision, mergeQueueEntry, commits, reviewThreads, viewerLatestReview, repository, headRepository })
    return response({ data: { rateLimit: charged(call.body.query, aliases.length), ...Object.fromEntries(aliases.map(([, alias, repo]) => {
      const open = repo === 'owner/other' || window.emptyPulls ? [] : pulls.map(listedPull)
      return [alias, probing ? { issueCount: open.length, nodes: open.map(probed) } : { issueCount: open.length }]
    })) } })
  }
  if (window.fullAppFixture) {
    if (call.url === '/api/github/status') return response({ connected: window.fullAppConnected, login: window.fullAppConnected ? 'reconnected-owner' : '',
      ...(window.fullAppAutopilot ? { autopilot_available: true } : {}) })
    if (call.url.split('?')[0] === '/api/github/source-status') return response({ apps: window.fixtureApps || [], platform: null, ...(window.fixtureSourceTime ? { generated_at: window.fixtureSourceTime() } : {}) })
    // window.fixtureSourceDiff: the diff of the local changes as the files are now. Its answer may be held, or refused because the project moved (409).
    if (window.fixtureSourceDiff && call.url.startsWith('/api/github/source-diff?')) {
      const diff = window.fixtureSourceDiff, moved = window.sourceMoved
      if (window.holdSourceDiff) await new Promise(resolve => { window.releaseSourceDiff = resolve })
      return moved ? new Response('{}', { status: 409 }) : response({ diff })
    }
    // The whole app also reads the saved review runs (a plain read) whenever it syncs; this page has none. The Desk scenarios keep their own runs.
    if (!window.fullAppDesk && call.url.split('?')[0] === '/api/github/contributions/fixture-app/review-runs' && call.method === 'GET') return response({ runs: [] })
    if (call.url.includes('/review-status')) {
      const ids = new URL(call.url, location.origin).searchParams.getAll('record_id')
      // window.checkEveryRecord: a question that names no record is answered for every prepared one, as Möbius does. It may be held or refused.
      const checked = ids.length || !window.checkEveryRecord ? ids : window.deskRecords.filter(record => record.status === 'prepared').map(record => record.id)
      if (window.holdReviewStatus) await new Promise(resolve => { window.releaseReviewStatus = resolve })
      if (window.failReviewStatus) return new Response('{}', { status: 503 })
      return response({ records: checked.map(id => ({ id, state: 'ready' })), ...(ids.length ? { addressed_record_ids: ids } : {}) })
    }
    if (window.fullAppSubmit && call.method === 'POST' && call.url.endsWith('/submit')) return response(window.fullAppSubmit(call))
    if (call.url === '/api/github/graphql' && call.method === 'POST') {
      if (/mutation\b/i.test(call.body.query)) return forbidden('GraphQL mutation')(call)
      if (call.body.query.includes('resource(url:')) return response({data:{r0:{__typename:'PullRequest',state:window.fixtureLiveState || 'MERGED',isDraft:false}}})
      if (call.body.query.includes('ContributeRepositories')) return response({data:{viewer:{repositories:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}}}})
      // Sync asks whether each installed project is behind its repository: none is.
      if (call.body.query.includes('compare(headRef:')) return response({data:Object.fromEntries([...call.body.query.matchAll(/(p\d+): repository\(/g)].map(([, alias]) => [alias, { defaultBranchRef: { compare: { behindBy: 0, status: 'IDENTICAL' } } }]))})
      // The Desk scenario asks the fixture PRs for review; everything else it reads falls through to the project mocks below.
      if (window.fullAppDesk && call.body.query.includes('ContributeIncomingReviews')) {
        // A test can hold the answer back: holdIncoming() settles to true when GitHub then fails.
        if (window.holdIncoming && await window.holdIncoming()) return new Response(JSON.stringify({detail:'Fixture GitHub error'}), {status:503})
        if (window.holdIncomingFull) await new Promise(resolve => { window.releaseIncomingFull = resolve })
        if (window.failIncoming || window.failIncomingFull) return new Response(JSON.stringify({detail:'Fixture GitHub error'}), {status:503})
        return response({data:{rateLimit:charged(call.body.query),requested:{nodes:window.githubRequests || [pulls[0]]},involved:{nodes:window.githubInvolved || []}}})
      }
      // The change probe: only the review requests and the PRs the owner reviewed, one point.
      if (window.fullAppDesk && call.body.query.includes('ContributeChangeProbe')) {
        if (window.holdProbe) await new Promise(resolve => { window.releaseProbe = resolve })
        if (window.failIncoming) return new Response(JSON.stringify({detail:'Fixture GitHub error'}), {status:503})
        const probed = pr => (({ url, state, updatedAt, headRefOid, isDraft, mergeable, reviewDecision, mergeQueueEntry, viewerLatestReview, repository, headRepository, commits, reviewThreads }) => ({ id: url, state, updatedAt, headRefOid, isDraft, mergeable, reviewDecision, mergeQueueEntry, viewerLatestReview, repository, headRepository, commits, reviewThreads }))(listedPull(pr))
        const reads = [...call.body.query.matchAll(/(p\d+):repository\(owner:"[^"]+",name:"[^"]+"\) \{ pullRequest\(number:(\d+)\)/g)]
        return response({data:{rateLimit:charged(call.body.query),
          requested:{issueCount:(window.githubRequests || [pulls[0]]).length,nodes:(window.githubRequests || [pulls[0]]).map(probed)},
          ...Object.fromEntries(reads.map(([, alias, number]) => [alias, { pullRequest: probed(everyPull().find(pr => pr.number === Number(number)) || closedPulls[0]) }]))}})
      }
      // What merged this week, by anyone (Pull requests' Merged and Activity): window.githubMerges, those of the repositories the search names.
      if (call.body.query.includes('query ContributeRecentMerges')) return response({data:{rateLimit:charged(call.body.query),search:{pageInfo:{hasNextPage:false,endCursor:null},
        nodes:(window.githubMerges || []).filter(pr => call.body.query.includes('repo:' + pr.repository.nameWithOwner + ' '))}}})
      if (!window.fullAppDesk && call.body.query.includes('search(')) return response({data:{search:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}}})
    }
    if (!window.fullAppDesk) return forbidden('full-app fetch')(call.url)
  }
  if (call.url === '/api/github/graphql' && call.method === 'POST') {
    if (/mutation\b/i.test(call.body.query)) return forbidden('GraphQL mutation')(call)
    if (call.body.query.includes('ContributeReviewSelection')) return response({data:{p0:{nameWithOwner:'owner/project',viewerPermission:window.fixturePermission || 'WRITE',pullRequest:{...pulls[0],state:'OPEN'}}}})
    // A name alone, searched on GitHub among the repositories the account can see (searchRepositories).
    if (call.body.query.includes('ContributeFindRepository')) return response({data:{search:{nodes:[
      {nameWithOwner:'team/community-docs',description:'Guides for people who help run the community',viewerPermission:'READ',isArchived:false},
      {nameWithOwner:'team/community',description:'The community site',viewerPermission:'WRITE',isArchived:false}]}}})
    if (call.body.query.includes('ContributeRepository')) {
      if (window.holdRepository) await new Promise(resolve => { window.releaseRepository = resolve })
      if (window.failRepository) return response({data:{repository:null}})
      return response({data:{repository:{nameWithOwner:'team/community',viewerPermission:'WRITE'}}})
    }
    if (call.body.query.includes('ContributeExactPull')) {
      if (window.failExactPull) return response({data:{repository:{pullRequest:null}}})
      const number=Number(call.body.query.match(/pullRequest\(number:(\d+)/)?.[1])
      const pr=pulls.find(pr=>pr.number===number) || closedPulls.find(pr=>pr.number===number)
      ensure((call.body.query.includes('owner:"owner"') && call.body.query.includes('name:"project"')) || (call.body.query.includes('owner:"team"') && call.body.query.includes('name:"community"')),'Exact read used another repository')
      return response({data:{repository:{pullRequest:{...pr,
        ...(call.body.query.includes('owner:"team"') ? { repository:{nameWithOwner:'team/community',viewerPermission:'WRITE'} } : {}),
        headRefOid:window.exactHeadChanged?'e'.repeat(40):pr.headRefOid,
        baseRef:{target:{oid:window.liveBase || BASE}},
      }}}})
    }
    if (call.body.query.includes('ContributePullContext')) {
      const pr=[...pulls, ...closedPulls].find(pr=>pr.number===call.body.variables.number)
      ensure((call.body.variables.owner==='owner' && call.body.variables.name==='project') || (call.body.variables.owner==='team' && call.body.variables.name==='community'),'Wrong context repository')
      // window.fixtureCommits: the PR's commits, oldest first, as GitHub lists them (the Commits tab and the re-review window read them).
      const listed=window.fixtureCommits ? { headRefOid:window.fixtureChangedHead && pr.number===8 ? 'e'.repeat(40) : pr.headRefOid, commits:{ totalCount:window.fixtureCommits.length, pageInfo:{hasNextPage:false,endCursor:null},
        nodes:window.fixtureCommits.map(oid=>({ commit:{ oid, abbreviatedOid:oid.slice(0,7), url:'', messageHeadline:'A commit', messageBody:'', committedDate:'2026-11-04T10:00:00Z', authors:{nodes:[]}, statusCheckRollup:null } })) } } : {}
      return response({data:{repository:{pullRequest:{reviewRequests:{nodes:[]},reviews:{nodes:[]},...pr,
        ...(call.body.variables.owner === 'team' ? { repository:{nameWithOwner:'team/community',viewerPermission:'WRITE'} } : {}),
        ...(window.pullCommits ? { commits: window.pullCommits } : {}),
        reviewThreads:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}},
        closingIssuesReferences:{nodes:[],pageInfo:{hasNextPage:false}},
        timelineItems:{nodes:call.body.query.includes('REVIEW_REQUESTED_EVENT') ? window.reviewRequestEvents || [] : [],pageInfo:{hasNextPage:false}},
        ...listed,
      }}}})
    }
    if (/ContributeReviewPulls|ContributeListDetails|ContributeMovedOwnPulls/.test(call.body.query)) {
      // The review list reads each reviewed PR live, one alias per PR; so does a repository's list for the details behind its titles, in groups.
      if (window.holdDetails && call.body.query.includes('ContributeListDetails')) await new Promise(resolve => { (window.releaseDetails ||= []).push(resolve) })
      const reads = [...call.body.query.matchAll(/(p\d+):repository\(owner:"[^"]+",name:"[^"]+"\) \{ pullRequest\(number:(\d+)\)/g)]
      const held = number => everyPull().find(pr => pr.number === Number(number))
      return response({ data: { rateLimit: charged(call.body.query, reads.length), ...Object.fromEntries(reads.map(([, alias, number]) => [alias, { pullRequest: held(number) ? listedPull(held(number)) : null }])) } })
    }
    // The titles of a repository's list (the quick first answer) and the whole list are the same PRs, as GitHub holds them.
    const titlesOnly = call.body.query.includes('ContributeListTitles')
    if (!titlesOnly && !call.body.query.includes('ContributePullRequests')) return forbidden('unknown GraphQL query')(call.body.query)
    if(window.failPulls) return new Response(JSON.stringify({detail:'Fixture pull read error'}),{status:503})
    if (window.holdPulls) await heldPulls()
    let found = call.body.query.includes('repo:owner/other') || window.emptyPulls ? [] : pulls
    const laterPage = call.body.query.includes('after:"fixture-page-2"')
    if (window.fixturePaging) found = laterPage ? found.slice(1) : found.slice(0,1)
    found = found.map(listedPull)
    if (titlesOnly) found = found.map(pr => ({ id: pr.url, number: pr.number, title: pr.title, url: pr.url, state: pr.state, isDraft: pr.isDraft, createdAt: pr.createdAt, updatedAt: pr.updatedAt, headRefOid: pr.headRefOid, author: pr.author, reviewDecision: pr.reviewDecision ?? null, repository: { nameWithOwner: pr.repository.nameWithOwner, viewerPermission: pr.repository.viewerPermission } }))
    return response({ data: { search: { nodes: found, issueCount: pulls.length,
      pageInfo: { hasNextPage: Boolean(window.fixturePaging && !laterPage), endCursor: window.fixturePaging && !laterPage ? 'fixture-page-2' : null } } } })
  }
  // A Möbius that answers the short list (window.summaryRuns): the run itself, with its documents, is read by id.
  const wholeRun = /^\/api\/github\/contributions\/fixture-app\/review-runs\/([\w-]+)$/.exec(call.url)
  if (window.summaryRuns && wholeRun && call.method === 'GET') {
    calls.exactRuns.push(wholeRun[1])
    const snapshot = structuredClone(reviewRuns.find(run => run.id === wholeRun[1]))
    if (window.holdSingleRun) await new Promise(resolve => { window.releaseSingleRun = resolve })
    return snapshot ? response({ run: snapshot, brief: null }) : new Response(JSON.stringify({ detail: 'Not Found' }), { status: 404 })
  }
  // Runs older than the capped recent list are reachable only by exact id.
  const oldRun = /^\/api\/github\/contributions\/fixture-app\/review-runs\/([\w-]+)(\/stop)?$/.exec(call.url)
  if (oldRun && window.oldRuns?.has(oldRun[1])) {
    if (oldRun[2]) {
      const stopped = { ...window.oldRuns.get(oldRun[1]), execution_state: 'stopped', can_stop: false }
      window.oldRuns.set(oldRun[1], stopped)
      return response({ run: stopped })
    }
    calls.exactRuns.push(oldRun[1])
    // Snapshot at request time; a held response is delivered later, as the network may.
    const snapshot = structuredClone(window.oldRuns.get(oldRun[1]))
    if (window.holdExactRun) await new Promise(resolve => { window.releaseExactRun = resolve })
    return response({ run: snapshot })
  }
  if (/\/review-runs\/review-verdict\/verdict$/.test(call.url) && call.method === 'POST') {
    const verdict = call.body.decision === 'submit' ? window.verdictOutcome : 'discarded'
    reviewRuns[0] = verdictRun(verdict)
    return response({ run: reviewRuns[0], ...(call.body.decision === 'submit' ? { verdict: { state: verdict, event: 'APPROVE' } } : {}), merge_resumed: window.mergeResumed ?? null })
  }
  if (call.url.split('?')[0] === '/api/github/contributions/fixture-app/review-runs') {
    if (call.method === 'GET') {
      // Snapshot at request time; a held answer lands later, as a slow network may deliver it.
      const snapshot = structuredClone(reviewRuns)
      if (window.holdRunsRead) { window.holdRunsRead = false; await new Promise(resolve => { window.releaseRunsRead = resolve }) }
      // A newer Möbius answers the short list when asked: runs and items without their documents, the findings cut at 240 characters.
      // An older one ignores the option and answers in full.
      // A Möbius that pages the list says whether older finished runs are left out (window.runsHasMore); one that does not says nothing.
      const paging = window.runsHasMore === undefined ? {} : { has_more: window.runsHasMore, next_cursor: 'older-runs' }
      if (window.summaryRuns && call.url.includes('view=summary')) return response({ view: 'summary', runs: snapshot.map(shortRun), respond_chats: structuredClone(respondChats), ...paging })
      return response({ runs: snapshot, respond_chats: structuredClone(respondChats), ...paging })
    }
    if (call.method !== 'POST') return forbidden('unexpected review method')(call.method)
    if (window.failReview) return new Response(JSON.stringify({detail:'Fixture review error'}), {status:503})
    const run = { id: 'review-' + (reviewRuns.length + 1), chat_id: 'review-chat-fixture',
      request_id: call.body.request_id, mode: call.body.mode, state: 'reviewing', items: call.body.items.map(item => ({ ...item, state: 'reviewing' })) }
    reviewRuns.unshift(run)
    return response({ run })
  }
  if (call.url.startsWith('/api/github/contributions/fixture-app/assignees?') && call.method === 'GET') {
    return response({ assignees: (window.fixtureAssignees || ['owner', 'teammate']).map(login => ({ login })), can_assign: true })
  }
  if (call.url === '/api/github/contributions/fixture-app/assign-review' && call.method === 'POST') {
    if (window.failAssignment === call.body.number) return new Response(JSON.stringify({detail:'Fixture assignment error'}), {status:503})
    const selected = pulls.find(pr => pr.number === call.body.number)
    selected.assignees.nodes.push({ login: call.body.assignee })
    return response({ ok: true })
  }
  if (call.url.startsWith('/api/github/contributions/fixture-app/source-chats?') && call.method === 'GET') {
    if(window.holdScope) await new Promise(resolve=>{window.releaseScope=resolve})
    if(window.failScope) return new Response(JSON.stringify({detail:'Fixture scope unavailable'}),{status:503})
    return response({ chats: [] })
  }
  // People's pictures come through Möbius's proxy; here nobody has one, so each keeps its letter.
  if (call.url.startsWith('/api/proxy?url=' + encodeURIComponent('https://avatars.githubusercontent.com/'))) return new Response('', { status: 404 })
  // The free question asked before a probe: the last updated PR stands for every one of them.
  if (/^\/api\/github\/api\/repos\/[^/]+\/[^/]+\/pulls\?state=all&sort=updated/.test(call.url)) return etagged(options, [], everyPull().map(pr => [pr.number, pr.state, pr.updatedAt, listedPull(pr).headRefOid]))
  if ((call.url.startsWith('/api/github/api/repos/owner/project/') || call.url.startsWith('/api/github/api/repos/team/community/')) && call.method === 'GET') {
    // GitHub's comparison of a version against the base tip: each scenario says what the PR's own files are at each commit.
    if(call.url.includes('/compare/')) return window.compareAnswers ? response(window.compareAnswers(call.url.split('...')[1])) : forbidden('unexpected comparison')(call.url)
    // The bytes of a file of the repository: a scenario fills window.repoFiles (path to bytes); anything else is not found.
    const notFound = () => new Response(JSON.stringify({message:'Not Found'}),{status:404})
    if(call.url.includes('/contents/')) {
      const path=decodeURIComponent(call.url.split('/contents/')[1].split('?')[0])
      return window.repoFiles?.[path] ? new Response(window.repoFiles[path],{status:200}) : notFound()
    }
    // One commit's own files, and what the failed check's job and annotations say; a scenario fills window.commitFiles, checkJob and checkAnnotations.
    const oneCommit=call.url.match(/\/commits\/([a-f0-9]{40})$/)
    if(oneCommit) return window.commitFiles?.[oneCommit[1]] ? response(window.commitFiles[oneCommit[1]]) : notFound()
    if(call.url.includes('/actions/jobs/')) return window.checkJob ? response(window.checkJob) : notFound()
    if(call.url.includes('/annotations')) return response(window.checkAnnotations || [])
    if(call.url.includes('/commits/')) {
      const head=call.url.match(/commits\/([a-f0-9]+)\//)?.[1]
      ensure([HEAD,SECOND_HEAD].includes(head),'Checks lost their exact head')
      // A scenario that wants a long list of checks fills window.checkRuns (the head and page to its check runs) and window.checkStatuses,
      // and window.checkTotal when GitHub has more than the one page.
      const checkPage=Number(call.url.match(/[?&]page=(\d+)/)?.[1] || 1)
      if(window.checkRuns && call.url.includes('/check-runs?')) return response({total_count:window.checkTotal?.() ?? window.checkRuns(head,checkPage).length,check_runs:window.checkRuns(head,checkPage)})
      // window.failStatuses makes the commit-status half of the read fail while the check runs still answer.
      if(window.failStatuses && call.url.includes('/status?')) return new Response(JSON.stringify({detail:'Fixture statuses unavailable'}),{status:503})
      if(window.checkStatuses && call.url.includes('/status?')) return response({sha:head,total_count:window.checkStatuses.length,statuses:window.checkStatuses})
      if(call.url.includes('/check-runs?')) return window.failChecks
        ? new Response(JSON.stringify({detail:'Fixture check runs unavailable'}),{status:503})
        : response({total_count:1,check_runs:[window.failedCheck
          ? {id:77,name:'Unit tests',head_sha:head,status:'completed',conclusion:'failure',app:{slug:'github-actions'},output:{title:'Process completed with exit code 1.',annotations_count:window.checkAnnotations?.length || 0},details_url:'https://github.com/owner/project/actions/runs/9/job/77'}
          : {id:1,name:'Unit tests',head_sha:head,status:'completed',conclusion:'success'}]})
      if(call.url.includes('/status?')) return response({sha:head,total_count:1,statuses:[{id:2,context:'Build',state:'success'}]})
      return forbidden('unknown commit read')(call.url)
    }
    const number = Number(call.url.match(/(?:pulls|issues)\/(\d+)/)?.[1]); const pr=[...pulls, ...closedPulls].find(item=>item.number===number)
    // A scenario may say what the files are now (window.pullFiles), which reads of a PR GitHub does not answer (window.failPullRead), and that
    // the PR itself is still answered as it was before a push (window.laggingHead).
    if (window.failPullRead?.(call.url)) return notFound()
    if (call.url.includes('/files?')) return response(window.pullFiles?.() || [{filename:'change.js',additions:1,deletions:0,status:'modified',patch:'@@ -1 +1 @@\n-old\n+safe change'}])
    if (call.url.includes('/comments?')) return response(window.issueComments ?? [{id:1,body:window.commentBody || 'Please check this edge case',user:{login:'reviewer'},created_at:'2026-09-07T14:00:00Z'}])
    if (call.url.includes('/reviews?')) return response(window.pullReviews || [])
    if(!/\/pulls\/\d+$/.test(call.url)) return forbidden('unknown pull read')(call.url)
    return response({changed_files:pr.changedFiles,additions:pr.additions,deletions:pr.deletions,body:window.pullBody ? window.pullBody(number) : 'Fixture PR description '+number,head:{sha:window.laggingHead?.() || pr.headRefOid},base:{sha:pr.baseRefOid,ref:pr.baseRefName}})
  }
  return forbidden('fetch')(call.url)
}
window.XMLHttpRequest = class { constructor() { forbidden('XMLHttpRequest')() } }
window.WebSocket = class { constructor() { forbidden('WebSocket')() } }
window.EventSource = class { constructor() { forbidden('EventSource')() } }
navigator.sendBeacon = forbidden('sendBeacon')
window.open = forbidden('window.open')
window.addEventListener('error', event => calls.forbidden.push({ kind: 'runtime error', message: event.message }))
window.addEventListener('unhandledrejection', event => calls.forbidden.push({ kind: 'unhandled rejection', message: String(event.reason) }))
window.cycleChats = new Map()
// The shell tells a frame whether it is shown: a pane tiled beside a chat is visible without ever being focused.
const visibilityListeners = new Set()
const shownAgain = () => { window.setFrameVisible(false); window.setFrameVisible(true) }
window.setFrameVisible = visible => { window.mobius.visible = visible; for (const listener of [...visibilityListeners]) listener(visible) }
window.mobius = {
  online: true,
  visible: true,
  runtimeFeatures: { frameVisibility: true },
  onVisibilityChange(listener) {
    visibilityListeners.add(listener); listener(window.mobius.visible)
    return () => visibilityListeners.delete(listener)
  },
  storage: {
    get: async key => structuredClone(values.get(key) ?? null),
    set: async (key, value) => { values.set(key, structuredClone(value)) },
    remove: async key => { values.delete(key) },
    // A saved preference reaches the app as it does on Möbius: once when it subscribes, and at each write of its own. The followed
    // repositories only where a scenario asks for them (mountDeskApp({ followed })): the other scenarios list what GitHub says.
    subscribe: (key, listener) => {
      const watchers = (storageWatchers[key] ||= new Set())
      watchers.add(listener)
      if (key !== 'followed-repositories.json' || window.deliverFollowed) Promise.resolve().then(() => watchers.has(listener) && listener(structuredClone(values.get(key) ?? null)))
      return () => watchers.delete(listener)
    },
    getWithVersion: async key => {
      if (key.startsWith('contributions/')) calls.ledger.push(key)
      return {value:structuredClone(values.get(key) ?? null), version:values.has(key) ? versions.get(key) || 'fixture-version' : null}
    },
    // Compare-and-set like the platform: a stale version or create conflict fails.
    durableWrite: async (key, value, condition = {}) => {
      const version = values.has(key) ? versions.get(key) || 'fixture-version' : null
      if ((condition.ifNoneMatch && version) || (condition.ifMatch && condition.ifMatch !== version)) throw Object.assign(new Error('CAS conflict'), {code:'conflict',status:412})
      const next = 'fixture-version-' + (++versionCounter)
      values.set(key,structuredClone(value)); versions.set(key,next)
      for (const listener of storageWatchers[key] || []) listener(structuredClone(value))
      return {durability:'synced',version:next}
    },
  },
  nav: {
    open(name, callbacks) {
      const handle = { name, callbacks, outcome: Promise.resolve({ status: 'owned' }),
        close() { const index = navigation.indexOf(handle); if (index >= 0) navigation.splice(index, 1) } }
      navigation.push(handle)
      return handle
    },
    back() { const handle = navigation.pop(); if (!handle) throw new Error('No owned navigation to go back'); handle.callbacks.onBack() },
  },
  // The shell's own confirm sheet, as the runtime gives it to a frame (window.mobius.ownerGrant.request): a scenario sets
  // window.ownerGrantAnswer to false (the owner cancels) or an Error (the platform refuses), and may hold the answer with window.holdOwnerGrant.
  ownerGrant: {
    request: async (...args) => {
      calls.grants.push({ args: structuredClone(args), requestsBefore: calls.requests.length })
      await window.holdOwnerGrant
      const answer = window.ownerGrantAnswer ?? true
      if (answer instanceof Error) throw answer
      return answer
    },
  },
  chat: {
    start: async action => { calls.starts.push(structuredClone(action)); return { chatId: 'prepare-' + calls.starts.length } },
    status: async id => { calls.status.push(id); return { running: true } },
    // The project's live scoped conversations, as the platform lists them.
    list: async ({ scope } = {}) => window.cycleChats.has(scope) ? [{ id: window.cycleChats.get(scope) }] : [],
    stop: async id => { calls.stops.push(id); return {stopped:true} },
    open: id => calls.opened.push(id),
  },
}

const savePromptsFixture = window.mobius.storage.durableWrite
async function loadProjectDiff(project) {
  calls.diffs.push({key:project.key,head:project.head_sha,base:project.base_sha})
  if(window.holdDiff) await new Promise(resolve=>{window.releaseDiff=resolve})
  if(window.diffMode==='error') return {ok:false}
  if(window.diffMode==='stale') return {ok:false,stale:true}
  return {ok:true,data:{diff:window.diffMode==='empty'?'':'diff --git a/local.js b/local.js\n--- a/local.js\n+++ b/local.js\n@@ -1 +1 @@\n-old\n+local improvement\n'}}
}
function Fixture() {
  const [refreshKey, setRefreshKey] = useState(0)
  const [conn, setConn] = useState({state:'connected',login:'owner'})
  // The review runs come through the same hub and hook the app uses: one shared copy for the PR page.
  const hub = useMemo(() => createSyncHub(), [])
  useEffect(() => hub.start(), [hub])
  // The lists of open PRs the screens show. A scenario forgets them (window.forgetLists) to open a repository as a first visit does.
  const [lists, setLists] = useState(() => createRepositoryLists())
  window.forgetLists = () => setLists(createRepositoryLists())
  window.fixtureLists = lists
  const deskRuns = useDeskReviewRuns({ hub, token: 'fixture-only', appId: 'fixture-app', connState: conn.state, pullPageOpen: false })
  window.setConnectionFixture = setConn
  async function retryGithub() {
    calls.githubRetries++
    await new Promise(resolve => { window.finishGithubRetry = resolve })
    setConn({state:'connected',login:'owner'})
  }
  const [records, setRecords] = useState([prepared, {...prepared,id:'fixture-dismissed',title:'Dismissed local proposal',summary:'Dismissed local proposal',status:'abandoned',plan:{...prepared.plan,title:'Dismissed local proposal'}}])
  const [selectionId, setSelectionId] = useState(null)
  const [allProjects, setAllProjects] = useState(projects)
  const [focusPull, setFocusPull] = useState(null)
  window.focusPullFixture = setFocusPull
  const [focusRun, setFocusRun] = useState(null)
  window.focusRunFixture = setFocusRun
  const [projectFocus, setProjectFocus] = useState(null)
  window.focusProjectFixture = setProjectFocus
  window.setRecordsFixture = setRecords
  function releaseFocus(nonce) { calls.releases.push(nonce); setFocusPull(old => old?.nonce === nonce ? null : old); setFocusRun(old => old?.nonce === nonce ? null : old) }
  window.openSelectionFixture = setSelectionId
  window.setProjectsFixture = setAllProjects
  function repositoryAdded(repo) { setAllProjects(old => [...old, {key:'external:' + repo.nameWithOwner,kind:'external',name:repo.nameWithOwner,canonical_repo:repo.nameWithOwner,contributions:[]}]) }

  function runFor(project) {
    const items = records.filter(record => record.repo === project.canonical_repo).map(record => ({
      id: (record.status === 'abandoned' ? 'archived:' : record.status === 'prepared' ? 'publish:' : 'public:') + record.id,
      kind: record.status === 'abandoned' ? 'archived' : record.status === 'prepared' ? 'publish' : 'public', record,
      label: record.summary, detail: record.repo,
    }))
    return { revision: records.map(record => record.status).join('|'),
      decisions: items.filter(item => item.kind === 'publish'),
      working: items.filter(item => item.kind === 'public'), recent: [], archive: items.filter(item => item.kind === 'archived'),
      privateAction: organizePrivateWorkAction([], { byId: {} }, [project]) }
  }
  async function restore(record) {
    calls.restores.push(record.id)
    setRecords(old=>old.map(item=>item.id===record.id?{...item,status:'prepared'}:item))
    return {ok:true}
  }
  async function send(record) {
    calls.publications.push(structuredClone(record))
    if (window.holdSend) await window.holdSend
    const shared = { ...record, status: 'open', number: 9, url: 'https://github.com/owner/project/pull/9' }
    pulls.push(pull(9, { title: record.title }))
    setRecords(old => old.map(item => item.id === record.id ? shared : item))
    return { ok: true, record: shared }
  }
  // Project work arrives with its cycle id; the platform's de-duplication
  // returns the same conversation for a repeated id.
  const cycleChats = window.cycleChats
  async function start(action) {
    if(window.failStart) return {ok:false,error:'Fixture agent unavailable'}
    const started = await window.mobius.chat.start(action)
    if (action.cid) { if (!cycleChats.has(action.scope)) cycleChats.set(action.scope, started.chatId); started.chatId = cycleChats.get(action.scope) }
    if(window.lostStart) return {ok:false,error:'Response lost'}
    return { ok: true, ...started }
  }
  // The app's header Refresh, which replaced the per-project Check GitHub button: it runs the page's retry and stays busy until that settles.
  const [syncing, setSyncing] = useState(false)
  const retryAll = async () => { setRefreshKey(old => old + 1); return { ok: true, upstream: null } }
  async function syncFromHeader() {
    setSyncing(true)
    try { await retryAll() } finally { setSyncing(false) }
  }
  return <SyncHubContext.Provider value={hub}><RepositoryListsContext.Provider value={lists}><div className="co-root"><style>{CSS}</style><main className="co-page is-sources">
    <button type="button" className="co-btn co-toolbar-refresh" onClick={syncFromHeader} disabled={syncing} aria-busy={syncing} aria-label="Sync with GitHub">Sync with GitHub</button>
    {selectionId ? <ReviewSelection selectionId={selectionId} token="fixture-only" appId="fixture-app" onClose={() => setSelectionId(null)} /> : <SourceMap projects={allProjects} focusKey={projectFocus} snapshot={{ generated_at: 'fixture-'+refreshKey }} conn={conn}
      addProject={quiet => <RepositoryPicker quiet={quiet} token="fixture-only" connected onAdded={repositoryAdded} />}
      renderActivity={(project, navigation) => project ? <><GithubPullsUnavailable conn={conn} onRetry={retryGithub} /><ProjectControls key={project.key} appId="fixture-app" token="fixture-only" project={project}
        run={runFor(project)} mergeRun={runFor(project)} onStart={start}>
        {({controls,progress})=><ContributionRun run={runFor(project)} controls={controls} projectProgress={progress}
        edits={localChangeSentence(project).edits ? <ProjectEdits key={project.key} readAt={'fixture-'+refreshKey} project={project} run={runFor(project)} loadProjectDiff={loadProjectDiff} onRefresh={retryAll} /> : null}
        editsCount={localChangeSentence(project).edits ? localChangeSummary(project).changed : null}
        githubState="connected" publicationPreference="github" reviewStatus={{ byId: {} }} followAtSend={record => followAtSend(record, { autopilotDefault: true, available: true })}
        selectedId={navigation.selectedId} onSelect={navigation.onSelect} onBack={navigation.onBack} onSend={send} onRestore={restore}
        renderPublicWork={view => <PullRequests refreshKey={refreshKey} appId="fixture-app" token="fixture-only" project={project} scope={view?.scope || 'all'} onScope={view?.onScope} onTotal={view?.onTotal}
          conn={conn} runs={deskRuns.runs} respondChats={deskRuns.respondChats} runsError={deskRuns.error} onRunsChanged={deskRuns.refresh} onRunPatched={deskRuns.patch} records={records.filter(record => record.repo === project.canonical_repo)} focusPull={focusPull} focusRun={focusRun} onFocusRelease={releaseFocus} onRecord={record => calls.opened.push('record:' + record.id)} />}
      />}</ProjectControls></> : null} />}
  </main></div></RepositoryListsContext.Provider></SyncHubContext.Provider>
}
const root = createRoot(document.getElementById('root'))
root.render(<Fixture />)

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
// What a node says, without the letter that stands in for a person's picture.
const text = node => {
  const said = node?.querySelector?.('.co-gh-avatar') ? node.cloneNode(true) : node
  if (said !== node) said.querySelectorAll('.co-gh-avatar').forEach(face => face.remove())
  return said?.textContent?.replace(/\s+/g, ' ').trim() || ''
}
const query = selector => document.querySelector(selector)
// Settings is a row of the rail on a wide screen and a header button where the rail is gone: the one that is showing.
const settingsButton = () => [...document.querySelectorAll('[aria-label$="— Settings"]')].find(node => node.offsetParent)
// An icon-only button has no text, so its accessible name counts too.
const button = (name, root = document) => [...root.querySelectorAll('button')].find(node => text(node) === name || node.getAttribute('aria-label') === name)
const review = () => query('.co-review-window')
// A new PR opens ready for review by default: the first button only opens the confirmation, whose own button sends.
const opens = stageWords('ready').action(1), sends = stageWords('ready').onGithub(1)
// A PR page tab reads its name, then a count pill ("Comments2", "Files changed1"), so match on the name without the count.
const detailTab = (name, root = query('.co-detail-tabs')) => [...root.querySelectorAll('button')].find(node => text(node.querySelector('.co-tab-word') || node) === name)
// The window's one way out is Cancel, the quiet button beside the action; it has no X.
const cancelButton = window => window.querySelector('.co-rw-actions .co-btn:not(.co-btn-primary)')
// The Assign list drops from its button and Escape closes it; on a phone it is a sheet with a Cancel row.
const closeAssign = async () => {
  const cancel = button(NAMES.cancel, query('.co-pr-assignment'))
  if (cancel.getClientRects().length) return click(cancel)
  query('.co-pr-assignment').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await frame()
}
const closeReview = () => click(cancelButton(review()))
// One Sync button for the whole app (the toolbar's), which re-reads GitHub for every project.
const checkButton = () => query('.co-toolbar-refresh')
const batchAction = () => [...document.querySelectorAll('.co-public-work .co-work-progress-row')].find(node => text(node).includes('Review or assign'))
const ensure = (condition, message) => { if (!condition) throw new Error(message) }
// A full tap: 44px on a touch screen (a control is drawn 38 tall on a phone with a 44px tap box around it) and 36px with a mouse (drawn 36 tall), so
// ask where a tap a little under half of that above and below its middle lands (the drawn height says nothing about the tap).
const fullTap = () => (matchMedia('(hover: hover) and (pointer: fine)').matches ? 36 : 44)
// A button (.co-btn) and a filter are drawn 32px tall at their own width (owner's choice, 2026-12-29): on a coarse pointer it is
// tapped 44 tall, and an icon button 44 wide too (button-theme.js); a mouse taps what is drawn. Every other control keeps fullTap().
const buttonTap = () => (matchMedia('(any-pointer: coarse)').matches ? 44 : 32)
const tapOf = node => (node.matches('.co-btn, .co-pr-filters button') ? buttonTap() : fullTap())
const tapsFull = node => {
  const reach = tapOf(node) / 2 - 1, box = node.getBoundingClientRect()
  return [-reach, reach].every(offset => node.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2 + offset)))
}
// An icon-only button is tapped as wide as it is tall.
const tapsAcross = node => {
  const reach = tapOf(node) / 2 - 1, box = node.getBoundingClientRect()
  return [-reach, reach].every(offset => node.contains(document.elementFromPoint(box.left + box.width / 2 + offset, box.top + box.height / 2)))
}
// CDP delivers the real browser key default; dispatchEvent would not toggle a
// checkbox natively and must not be used as keyboard-selection evidence.
function nativeInput(input) {
  return new Promise((resolve, reject) => {
    window.finishNativeKey = error => error ? reject(new Error(error)) : resolve()
    window.workspaceNativeKey(JSON.stringify(input))
  })
}
const nativeSpace = () => nativeInput({ key: ' ', code: 'Space', keyCode: 32 })
const nativeEscape = () => nativeInput({ key: 'Escape', code: 'Escape', keyCode: 27 })
const nativeTab = () => nativeInput({ key: 'Tab', code: 'Tab', keyCode: 9 })
const nativeTap = (x, y) => nativeInput({ code: 'Tap', x, y })
// The message may be a function, so a timeout reports the state it timed out
// in rather than the state when the wait began.
async function until(predicate, message) {
  const deadline = performance.now() + 5000
  while (!predicate()) {
    if (performance.now() > deadline) throw new Error((typeof message === 'function' ? message() : message) + '\nDOM: ' + text(query('main')).slice(0, 3000))
    await frame()
  }
  await frame()
}
async function click(node, message = 'Expected enabled visible control') {
  ensure(node && !node.disabled && node.getClientRects().length, message + (node ? ': ' + node.outerHTML.slice(0, 100) : ': no such element'))
  node.click()
  await frame(); await frame()
}
async function fill(node, value) {
  ensure(node && node.getClientRects().length, 'Expected visible input')
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(node,value)
  node.dispatchEvent(new Event('input',{bubbles:true}))
  await frame(); await frame()
}
// A launch resolves its frozen prompts/model before its approval is enabled.
// Actions ▾ → one job (Review by default). Choosing only opens the review window.
async function chooseAgent(root, choice = NAMES.review) {
  await click(root.querySelector('.co-agent-menu-button'))
  await until(() => root.querySelector('[role=menuitem]'), 'Agent menu did not open')
  // "Review, fix and merge" is another entry, not the review.
  await click([...root.querySelectorAll('[role=menuitem]')].find(node => text(node).startsWith(choice) && !text(node).startsWith(choice + ',')))
  await until(() => review(), 'Review window did not open')
}
// The fixture viewer wrote both PRs, and an agent only checks the viewer's own PRs. Another viewer on a Möbius that can post a verdict
// and merge after it gets the review window's full choices: who sees the result, then whether it merges after the viewer approves.
const asReviewer = async () => {
  window.setConnectionFixture({state:'connected',login:'another-viewer'})
  window.fixtureCapabilities={review_fix_merge:false,post_review:true,propose_verdict:true,post_review_merge:true}
  await frame(); await frame()
}
const asOwner = async () => { window.fixtureCapabilities=undefined; window.setConnectionFixture({state:'connected',login:'owner'}); await frame(); await frame() }
// Someone else's PR opens on "Draft for me", where merging after the viewer's approval is a switch, still off. On "Only me" the switch stays drawn
// but dimmed with its reason (merging follows the viewer's own approval); choosing "Draft for me" again switches it on. Returns the switch, still off.
// The page reads what this Möbius can do whenever a review window resolves, so once a fixture changes it one window is opened and closed first.
async function warmCapabilities(root, choice) {
  await chooseAgent(root, choice)
  await until(()=>button('Draft for me',review()),'The review window did not learn that this Möbius can draft')
  await closeReview()
}
const whoIs = name => button(name, review())?.getAttribute('aria-checked') === 'true'
async function chooseDraftThenMergeSwitch() {
  await until(()=>button('Draft for me',review()),'Who sees the result did not load')
  ensure(whoIs('Draft for me') && !button('Agent posts',review()),'Someone else\'s PR did not open on Draft for me (never on Agent posts)')
  ensure(!review().querySelector('[role=switch]').checked && !review().querySelector('[role=switch]').disabled,'Drafting a verdict did not offer an unchecked merge switch')
  await click(button('Only me',review()))
  ensure(!review().querySelector('[role=switch]'),'Only me still drew a merge switch: it belongs to Draft for me alone')
  await captureShot('review-only-me-merge-off')
  // The window reads what this choice allows again, and its choices are off until that answers.
  await until(()=>!button('Draft for me',review()).disabled,'Who sees the result stayed off after Only me')
  await click(button('Draft for me',review()))
  const mergeSwitch=review().querySelector('[role=switch]')
  ensure(mergeSwitch && !mergeSwitch.checked && !mergeSwitch.disabled,'Drafting a verdict did not offer an unchecked merge switch')
  return mergeSwitch
}
// Make PRs from local changes sits in the Local changes tab, so open the tab to reach it.
async function makePrsButton() {
  await openTab('Local changes')
  return button('Make PRs from local changes')
}
async function openTab(name) {
  const tab = [...document.querySelectorAll('[role=tab]')].find(node => text(node).startsWith(name))
  ensure(tab, 'Tab missing: ' + name)
  if (tab.getAttribute('aria-selected') !== 'true') await click(tab)
  await until(() => tab.getAttribute('aria-selected') === 'true', 'Tab did not open: ' + name)
}
// The PR filters are chips (a pressed state, a count), one per key the app filters on.
const FILTER_LABELS = { all: 'All', authored: 'Opened by me', drafts: 'Drafts', failing: 'Failing checks', bots: 'Bots', unassigned: 'Unassigned', assigned: 'Assigned to me' }
const filterChip = value => [...query('.co-pr-filters').querySelectorAll('button')].find(node => text(node).startsWith(FILTER_LABELS[value]))
async function setFilter(value) {
  const chip = filterChip(value); chip.focus()
  await click(chip)
}
async function checkGithub(message = 'Check GitHub did not finish') {
  await click(checkButton())
  await until(() => !checkButton().disabled, message)
}
async function enabled(name) {
  await until(() => button(name) && !button(name).disabled, name + ' did not become available')
  await click(button(name))
}
async function inventory() {
  const close=query('.co-inline-close')
  if (close) await click(close)
}
// The project screen has no status row of any kind: whatever GitHub has for the project, it opens straight on its tabs.
window.runProjectScreenChecks = async () => {
  const checks = []
  const setFixture = fields => window.setProjectsFixture(old => old.map(project => project.key === 'app:fixture' ? { ...project, ...fields } : project))
  const githubNews = /from GitHub are not on this Möbius yet|conflicts with your local changes|Not compared|new commits? on GitHub|Open App Store|Open Settings/
  const settle = async () => {
    await until(() => document.querySelectorAll('.co-pr-row').length === 2 && query('[role=tab]'), 'Project did not settle')
    await frame(); await frame()
  }
  try {
    await until(() => query('.co-source-row'), 'Project list did not render')
    await click(query('.co-source-row'))
    await settle()
    for (const [name, fields, label] of [
      ['project-clean', {}, 'with nothing from GitHub'],
      ['project-updates', { semanticAvailable: true, incomingFiles: 66 }, 'with files from GitHub that are not on this Möbius yet'],
      ['project-conflict', { conflictFiles: 1 }, 'with an update from GitHub that conflicts with its local changes'],
    ]) {
      setFixture(fields)
      await settle()
      await captureShot(name)
      ensure(!query('.co-upstream-warning') && !query('[aria-label="Updates from GitHub"]'), 'A project ' + label + ' showed a row above its tabs')
      ensure(!githubNews.test(text(query('main'))), 'A project ' + label + ' said so on its screen: ' + text(query('main')).slice(0, 300))
      ensure(document.documentElement.scrollWidth <= window.innerWidth, 'A project ' + label + ' makes the page scroll sideways')
      checks.push({ name: 'a project ' + label + ' opens straight on its tabs', status: 'pass' })
    }
    return { status: 'pass', checks }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 2000) }
  }
}
window.runRepositoryGroupChecks = async () => {
  const checks = []
  const DAY = 24 * 60 * 60 * 1000
  const app = (name, extra = {}) => ({ key: 'app:' + name.toLowerCase(), kind: 'app', name, available: true, canonical_repo: 'owner/' + name.toLowerCase(),
    viewerPermission: 'WRITE', head_sha: HEAD, base_sha: BASE, localFiles: 0, workingFiles: 0, contributions: [], lastWorkedAt: null, ...extra })
  const names = selector => [...document.querySelectorAll(selector + ' .co-source-row strong')].map(node => text(node))
  try {
    await until(() => query('.co-source-row'), 'Project list did not render')
    window.setProjectsFixture(() => [
      app('Notes', { workingFiles: 3 }), app('Recipes', { lastWorkedAt: Date.now() - 3 * DAY }), app('Weather', { lastWorkedAt: Date.now() - 40 * DAY }),
      app('Maps'), app('Music'), app('Photos'),
    ])
    await until(() => query('.co-quiet-projects'), 'The other repositories did not fold')
    await frame(); await frame()
    await captureShot('repository-groups')
    const foldedAtFirst = !query('.co-quiet-projects').open
    query('.co-quiet-projects > summary').click()
    await frame(); await frame()
    await captureShot('repository-groups-open')
    const worked = query('.co-source-group-label.is-counted')
    ensure(text(worked) === 'Worked with3', 'Worked with did not say how many: ' + text(worked))
    ensure(names('.co-source-group:has(.is-counted)').join('|') === 'Notes|Recipes|Weather', 'Worked with was not open work first, then the latest activity: ' + names('.co-source-group:has(.is-counted)'))
    const recipes = [...document.querySelectorAll('.co-source-row-wrap')].find(row => text(row.querySelector('strong')) === 'Recipes')
    ensure(/Last activity 3 days ago/.test(text(recipes)), 'A repository worked with did not say when: ' + text(recipes))
    const other = query('.co-quiet-projects')
    ensure(text(other.querySelector('summary')) === 'Other repositories3' && foldedAtFirst, 'Other repositories was not folded with its count')
    ensure(names('.co-quiet-projects').join('|') === 'Maps|Music|Photos', 'Other repositories held the wrong repositories: ' + names('.co-quiet-projects'))
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The groups make the page scroll sideways')
    checks.push({ name: 'the list leads with the repositories worked with and folds the others into Other repositories', status: 'pass' })
    return { status: 'pass', checks }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 2000) }
  }
}
async function chooseProject(name) {
  await inventory()
  const switcher = query('select[aria-label="Switch project"]')
  if (switcher?.getClientRects().length) {
    switcher.value = [...switcher.options].find(option => option.textContent === name).value
    switcher.dispatchEvent(new Event('change', { bubbles:true }))
    await frame(); await frame(); return
  }
  const back = query('[aria-label="Back to repositories"]')
  if (back) await click(back)
  else { window.mobius.nav.back(); await frame(); await frame() }
  await until(() => query('.co-source-row'), 'Project list did not return')
  await click([...document.querySelectorAll('.co-source-row')].find(node => text(node.querySelector('strong')) === name))
}
window.runWorkspaceChecks = async () => {
  const checks = []
  const savedPr = (id, number, title, repo = 'owner/project') => ({ id, type: 'pr', status: 'open', repo, number, title, summary: title,
    url: 'https://github.com/' + repo + '/pull/' + number, plan: { action: 'pr', repo, title } })
  const sharedWork = () => query('details[aria-label="Shared work"]')
  async function check(name, run) {
    await run()
    const page=query('.co-page')
    if (page) ensure(page.scrollWidth<=page.clientWidth+1,'Workspace overflows horizontally at '+name+': '+page.scrollWidth+' > '+page.clientWidth)
    checks.push({ name, status: 'pass' })
  }
  try {
    await until(() => query('.co-source-row'), 'Project list did not render')
    await captureShot('repository-list')
    await check('project directory uses wrapped filter buttons instead of a dropdown or scroller', async () => {
      const filters=query('.co-view-heading .co-pr-filters'), filterButtons=[...filters.querySelectorAll('button')]
      ensure(filters && !query('.co-directory-filter select') && !query('.co-lens-nav'), 'Project filters did not use the compact button group')
      ensure(filterButtons.map(node => text(node)).join('|')==='All|With local changes2|Behind GitHub0', 'Project filter choices or counts drifted')
      const search=query('.co-directory .co-search')
      ensure(search && search.querySelector('svg') && filters.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING, 'The project search is not the shared search field under the filters')
      ensure(button('All',filters).getAttribute('aria-pressed')==='true', 'The active project filter is not exposed')
      await click(query('.co-source-row'))
      await until(() => document.querySelectorAll('.co-pr-row').length === 2 && query('[role=tab][data-tab="edits"]'), 'Project did not settle')
      ensure(query('.co-workspace-inventory') && !query('.co-task-content'), 'Opening a project displayed task work')
      ensure(!query('.co-task-content') && calls.starts.length === 0 && mutationRequests().length === 0, 'Opening project started work or opened an action')
    })
    await check('the prepared-PR bar keeps Send for review at its right edge and shows its whole menu', async () => {
      const bar = query('.co-decisions > .co-run-primary'), split = bar?.querySelector('.co-split')
      ensure(split && button(opens, split), 'Fixture: the prepared-PR bar no longer offers ' + opens + ' as a split button')
      const more = split.querySelector('.co-split-more')
      // The last visible button, not its wrapper: a stretched wrapper still ends at the edge while its buttons sit in the middle.
      const edge = bar.getBoundingClientRect().right - more.getBoundingClientRect().right
      await captureShot('prepared-bar')
      ensure(edge <= 16, opens + ' floats ' + Math.round(edge) + 'px inside the bar instead of sitting at its right edge')
      await click(more)
      await until(() => split.querySelector('[role=menuitem]'), 'The send menu did not open')
      const items = [...split.querySelectorAll('[role=menuitem]')]
      ensure(items.map(item => text(item.querySelector('strong'))).join('|') === opens + '|' + stageWords('draft').action(1), 'The send menu lost one of its two ways to send: ' + items.map(text).join(' | '))
      items.at(-1).scrollIntoView({ block: 'nearest' }); await frame()
      ensure(items.at(-1).getBoundingClientRect().bottom > bar.getBoundingClientRect().bottom, 'Fixture: the menu no longer reaches past the prepared-PR bar')
      await captureShot('prepared-bar-menu')
      const menu = split.querySelector('[role=menu]').getBoundingClientRect()
      ensure(menu.left >= 0 && menu.right <= innerWidth, 'The send menu leaves the screen: ' + Math.round(menu.left) + ' to ' + Math.round(menu.right) + ' of ' + innerWidth)
      const wrapped = items.map(item => item.querySelector('strong')).filter(label => label.getBoundingClientRect().height > 1.5 * parseFloat(getComputedStyle(label).lineHeight || 0) || label.getClientRects().length > 1)
      ensure(!wrapped.length, 'The send menu wraps ' + wrapped.map(text).join(' and '))
      for (const item of items) {
        const rect = item.getBoundingClientRect()
        ensure(item.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 6)), 'The bar clipped the send menu')
      }
      await click(more)
      await until(() => !split.querySelector('[role=menuitem]'), 'The send menu did not close')
    })
    const originalInventory = query('.co-workspace-inventory'), originalRow = query('.co-pr-row')
    let originalList = query('.co-pr-list')
    // My work shows no PR list; coming back renders it again from the same
    // mounted component, so later identity checks compare with the new list.
    const backToPrs = async () => { await openTab('All PRs'); originalList = query('.co-pr-list') }
    const inventoryNavigationDepth = navigation.length
    await check('project tabs lead with All PRs, whose filter chips offer each view and change totals stay visible', async () => {
      const tabs=[...document.querySelectorAll('[role=tab]')].map(node => text(node).replace(/\d+$/, ''))
      // The fixture project has one edited file, so the last tab is on offer.
      ensure(tabs.join('|')==='All PRs|Prepared PRs|Review requests|Stats|Agent runs|Local changes1 file','Project tabs drifted: '+tabs.join('|'))
      ensure([...document.querySelectorAll('[role=tab]')][0].getAttribute('aria-selected')==='true','All PRs is not the default tab')
      const chips=[...query('.co-pr-filters').querySelectorAll('button')].map(node => text(node).replace(/\d+$/, '').trim())
      ensure(chips.join('|')==='All|Opened by me|Drafts|Failing checks|Bots|Unassigned|Assigned to me','PR filter choices drifted: '+chips.join('|'))
      ensure(filterChip('all').getAttribute('aria-pressed')==='true','Default filter is not all')
      ensure([...document.querySelectorAll('.co-pr-row .co-row-facts')].every(node => text(node).includes('+1−0')),'Change totals were not visible by default')
      ensure(!query('.co-display'), 'The retired display menu returned')
      await setFilter('authored')
      ensure(filterChip('authored').getAttribute('aria-pressed')==='true','Filter state did not follow the choice')
      ensure(document.querySelectorAll('.co-pr-row').length===2,'Authored filter hid matching fixture PRs')
      await setFilter('all')
      ensure(query('.co-workspace-inventory')===originalInventory && mutationRequests().length===0,'Display-only controls replaced inventory or mutated GitHub')
    })
    let firstCheckbox = query('input[aria-label="Select owner/project #7"]')
    let secondCheckbox = query('input[aria-label="Select owner/project #8"]')
    function selectionStaysInInventory(focused) {
      ensure(navigation.length === inventoryNavigationDepth, 'Checkbox selection changed navigation')
      ensure(firstCheckbox.getClientRects().length && secondCheckbox.getClientRects().length, 'Batch selection hid checkboxes')
      ensure(document.activeElement === focused, 'Selection stole keyboard focus')
      ensure(query('.co-workspace-inventory') === originalInventory && query('.co-pr-row') === originalRow, 'Selection remounted inventory')
      ensure(mutationRequests().length === 0, 'Selection mutated GitHub or started review')
    }
    await check('multiple checkbox changes keep selection, focus and inventory stable', async () => {
      for (const [checkbox, one, two] of [[firstCheckbox,true,false],[secondCheckbox,true,true],[firstCheckbox,false,true],[firstCheckbox,true,true]]) {
        checkbox.focus(); const scroll=query('.co-page').scrollTop; await click(checkbox)
        ensure(Math.abs(query('.co-page').scrollTop-scroll)<2,'Checkbox selection scrolled the inventory')
        ensure(firstCheckbox.checked === one && secondCheckbox.checked === two, 'Unrelated selection changed')
        ensure(text(query('.co-pr-box-head')).includes((Number(one)+Number(two))+' selected'), 'Selection count drifted')
        selectionStaysInInventory(checkbox)
      }
    })
    await check('trusted keyboard Space selects and deselects without navigation', async () => {
      const events = []; const capture = event => events.push({code:event.code,trusted:event.isTrusted})
      secondCheckbox.addEventListener('keydown',capture); secondCheckbox.focus()
      for (const selected of [false,true]) { await nativeSpace(); await until(() => secondCheckbox.checked === selected,'Space did not toggle'); selectionStaysInInventory(secondCheckbox) }
      secondCheckbox.removeEventListener('keydown',capture)
      ensure(events.length === 2 && events.every(event => event.trusted && event.code === 'Space'),'Keyboard test was not native')
    })
    await check('a row Agent menu opens past the end of a short PR list instead of being clipped', async () => {
      const row=[...document.querySelectorAll('.co-pr-row')].at(-1), trigger=row.querySelector('.co-agent-menu-button')
      await click(trigger)
      await until(() => row.querySelector('[role=menuitem]'), 'Row Agent menu did not open')
      const item=[...row.querySelectorAll('[role=menuitem]')].at(-1)
      item.scrollIntoView({ block: 'nearest' }); await frame()
      const rect=item.getBoundingClientRect()
      // On a phone the menu is a sheet on the screen's own edge, so it need not reach past the box; it must still not be clipped by it.
      const sheet = !!row.querySelector('dialog:modal .co-agent-menu-list')
      ensure(sheet || rect.bottom > query('.co-pr-box').getBoundingClientRect().bottom, 'Fixture: the menu no longer reaches past the list box')
      ensure(item.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 6)), 'The PR list box clipped the Agent menu')
      await click(sheet ? row.querySelector('.co-agent-menu-cancel') : trigger)
      await until(() => !row.querySelector('[role=menuitem]'), 'Row Agent menu did not close')
    })
    await check('the PR detail Agent menu opens inward from its left-hand trigger', async () => {
      const row=[...document.querySelectorAll('.co-pr-row')][0]
      await click(row.querySelector('.co-pr-title, .co-pr-main, button'))
      await until(() => query('.co-pr-detail .co-agent-menu-button'), 'PR detail did not open')
      const detail=query('.co-pr-detail'), trigger=detail.querySelector('.co-agent-menu-button')
      await click(trigger)
      await until(() => detail.querySelector('[role=menuitem]'), 'Detail Agent menu did not open')
      const list=detail.querySelector('.co-agent-menu-list'), menu=list.getBoundingClientRect(), box=detail.getBoundingClientRect()
      // A popup hangs inward from its trigger, inside the pane; a phone's sheet spans the whole screen instead.
      const sheet=!!list.closest('dialog:modal')
      ensure((sheet ? menu.left >= 0 : menu.left >= box.left - 1) && menu.right <= window.innerWidth + 1, 'The detail Agent menu ran past the pane edge: menu ' + Math.round(menu.left) + ' to ' + Math.round(menu.right) + ', pane ' + Math.round(box.left) + ' to ' + Math.round(box.right) + ', screen ' + window.innerWidth + 'px')
      await click(sheet ? detail.querySelector('.co-agent-menu-cancel') : trigger)
      await until(() => !detail.querySelector('[role=menuitem]'), 'Detail Agent menu did not close')
    })
    await check('inline list header keeps count, bulk actions and visible selection without changing scope', async () => {
      const header=query('.co-pr-box-head')
      ensure(button('Assign',header) && header.querySelector('.co-agent-menu-button') && text(header).includes('2 selected'),'Inline bulk actions missing')
      ensure(!button('Review & merge',header) && !query('.co-pr-selection'),'Obsolete tray or redundant merge action returned')
      ensure(getComputedStyle(header).position!=='fixed','Bulk header still floats outside inventory')
      await click(query('[aria-label="Select all visible pull requests"]'))
      ensure(!firstCheckbox.checked && !secondCheckbox.checked,'Deselect-visible changed the wrong scope')
      await click(query('[aria-label="Select all visible pull requests"]'))
      ensure(firstCheckbox.checked && secondCheckbox.checked,'Select-visible failed')
      ensure(mutationRequests().length===0,'Bulk selection mutated remote work')
    })
    await check('refresh preserves selection across pages and announces changed versions', async () => {
      window.fixturePaging=true
      await checkGithub('Refresh did not finish')
      ensure(firstCheckbox.checked && secondCheckbox.checked,'Refresh discarded unchanged selection or skipped selected later page')
      window.fixtureChangedHead=true
      await checkGithub('Changed refresh did not finish')
      ensure(firstCheckbox.checked && !secondCheckbox.checked,'Changed head remained selected or unchanged head was lost')
      ensure(text(query('.co-public-work')).includes('Selection updated: owner/project#8'),'Selection change was not announced')
      window.fixturePaging=false; window.fixtureChangedHead=false
      await checkGithub('Restored refresh did not finish')
      await click(secondCheckbox)
    })
    await check('inline PR detail retains filters, hidden selection, list identity and keyboard return', async () => {
      const search=query('input[aria-label="Find a pull request"]')
      await setFilter('unassigned'); await fill(search,'Contribution')
      ensure(!query('input[aria-label="Select owner/project #8"]'),'Fixture filter did not hide selected PR')
      ensure(text(query('.co-pr-box-head')).includes('2 selected'),'Filtering discarded hidden selection')
      // A Möbius without the core review routes: optional workflows say so, never "Checking…" forever.
      window.presetsMissing=true
      try {
        await chooseAgent(query('.co-pr-box-head'), 'Review each')
        ensure(text(review()).includes('Contribution 7') && text(review()).includes('Contribution 8'),'Hidden selected identity omitted from confirmation')
        await until(()=>text(review()).includes('need the companion Möbius update'),'A missing review-presets route kept checking')
        ensure(!text(review()).includes('Checking'),'Unsupported workflows still read as a pending check')
        await closeReview()
      } finally { window.presetsMissing=false }
      const trigger=query('.co-pr-open'), listBefore=query('.co-pr-list')
      trigger.focus(); await click(trigger)
      await until(() => text(query('.co-pr-detail')).includes('Fixture PR description 7'),'Inline detail did not load')
      const region=query('[data-task="task:detail"]')
      ensure(region.getAttribute('role')==='region' && !query('.co-task-dock'),'Detail is not an inline nonmodal region')
      ensure(query('.co-pr-detail').closest('.co-pr-row')?.dataset.pr==='owner/project#7','Detail is not anchored to its PR')
      ensure(filterChip('unassigned').getAttribute('aria-pressed')==='true' && search.value==='Contribution','Opening detail cleared filter or search')
      ensure(query('.co-pr-list')===listBefore && text(query('.co-pr-box-head')).includes('2 selected'),'Opening detail remounted list or changed selection')
      await nativeEscape(); await until(() => !query('.co-task-content'),'Escape did not close inline detail')
      ensure(document.activeElement===trigger,'Escape did not return focus to the detail trigger')
      await fill(search,''); await setFilter('all')
      await until(() => document.querySelectorAll('.co-pr-row').length===2,'PR list did not restore')
      secondCheckbox=query('input[aria-label="Select owner/project #8"]')
      ensure(firstCheckbox.checked && secondCheckbox.checked,'Closing detail changed selected versions')
    })
    await check('hiding an opened PR deliberately closes detail without losing filters or resurrecting it', async () => {
      const before=mutationRequests().length
      const search=query('[aria-label="Find a pull request"]')
      const openSecond=async()=>{
        const trigger=[...document.querySelectorAll('.co-pr-open')].find(node=>text(node).includes('Contribution 8'))
        trigger.focus(); await click(trigger)
        await until(()=>query('.co-pr-detail'),'Detail did not open')
      }
      await openSecond()
      await setFilter('unassigned')
      await until(()=>!query('.co-pr-detail'),'Filter did not hide target detail')
      ensure(document.activeElement===filterChip('unassigned'),'Closing filtered detail stole focus from its filter')
      await setFilter('all')
      ensure(!query('.co-pr-detail') && !query('[data-task="task:detail"]'),'Clearing filter resurrected a hidden detail task')
      await openSecond(); search.focus(); await fill(search,'Contribution')
      ensure(query('.co-pr-detail'),'A still-visible PR lost its detail')
      await fill(search,'Contribution 7')
      ensure(!query('.co-pr-detail') && document.activeElement===search,'Search did not close detail while retaining typing focus')
      await fill(search,'')
      ensure(!query('[data-task="task:detail"]'),'Clearing search resurrected a hidden detail task')
      await openSecond(); window.emptyPulls=true
      await click(checkButton())
      await until(()=>!query('.co-pr-row'),'Refresh did not remove fixture PRs')
      window.emptyPulls=false
      await click(checkButton())
      await until(()=>document.querySelectorAll('.co-pr-row').length===2,'PRs did not reload')
      ensure(!query('[data-task="task:detail"]'),'Refreshing a removed PR resurrected its hidden task')
      ensure(navigation.length===inventoryNavigationDepth && mutationRequests().length===before,'Detail disappearance navigated or mutated work')
      // An empty successful refresh correctly clears the selected identities.
      await click(query('[aria-label="Select all visible pull requests"]'))
      await openSecond(); await chooseAgent(query('.co-pr-detail'))
      // The review window is modal: filters behind it cannot change its scope.
      ensure(review().closest('dialog:modal'),'Review window is not a modal dialog')
      ensure(text(review().querySelector('.co-rw-head')).includes('#8') && !text(review().querySelector('.co-rw-head')).includes('#7'),'Individual review changed PR scope')
      await closeReview(); await setFilter('all')
      ensure(mutationRequests().length===before,'Filtering an existing confirmation approved work')
      firstCheckbox=query('input[aria-label="Select owner/project #7"]')
      secondCheckbox=query('input[aria-label="Select owner/project #8"]')
    })
    await check('closing batch actions restores their original keyboard trigger', async () => {
      const agent=query('.co-pr-box-head .co-agent-menu-button'); agent.focus()
      await chooseAgent(query('.co-pr-box-head'))
      await closeReview()
      await until(() => !review(),'Review window did not close')
      ensure(agent.isConnected && document.activeElement===agent,'Closing the window lost keyboard focus instead of returning to the Agent action')
      const trigger=button('Assign',query('.co-pr-box-head')); trigger.focus(); await click(trigger)
      await until(() => query('.co-pr-assignment'),'The Assign list did not open')
      await closeAssign()
      await until(() => !query('.co-pr-assignment'),'The Assign list did not close')
      ensure(trigger.isConnected && document.activeElement===trigger,'Closing lost keyboard focus instead of returning to the batch action')
      ensure(mutationRequests().length===0,'Closing submitted a workflow')
    })
    await check('individual PR detail leads with Comments and retains guarded review and merge choices', async () => {
      const title=document.querySelectorAll('.co-pr-open')[1]
      title.focus(); await click(title)
      await until(() => text(query('.co-pr-detail')).includes('Fixture PR description 8'),'Description did not load')
      ensure(firstCheckbox.checked && secondCheckbox.checked,'Opening detail replaced batch selection')
      ensure(!query('.co-file-disclosure') && !calls.requests.some(call => call.url.includes('/files?')),'Diff loaded by default')
      const tabs=query('.co-detail-tabs')
      ensure(detailTab('Conversation',tabs).getAttribute('aria-pressed')==='true' && text(detailTab('Files changed',tabs)).includes('1') && detailTab('Checks',tabs),'Comments, Files changed, and Checks tabs were not maintained')
      ensure(query('.co-task-content .co-agent-menu-button'),'Individual review choices were lost')
      ensure(mutationRequests().length === 0 && navigation.length === inventoryNavigationDepth,'Opening PR changed work or screens')
    })
    await check('files load only on demand and remain collapsed while discussion stays in Comments', async () => {
      await click(detailTab('Files changed'))
      await until(() => query('.co-file-disclosure'),'Files did not load')
      ensure(!query('.co-file-disclosure').open,'Patch opened by default')
      await click(query('.co-file-disclosure summary'))
      ensure(query('.co-file-disclosure').open && text(query('.co-file-disclosure .diff-view')).includes('safe change'),'Patch disclosure failed')
      window.failChecks=true
      await click(detailTab('Checks'))
      await until(()=>text(query('.co-pr-detail')).includes('Check runs: Could not load this information'),'Partial check failure missing')
      ensure(text(query('.co-pr-detail')).includes('Build'),'Successful sibling disappeared')
      window.failChecks=false
      await click(button('Retry',query('.co-pr-detail')))
      await until(()=>text(query('.co-pr-detail')).includes('Unit tests') && !text(query('.co-pr-detail')).includes('Check runs: Could not load this information'),'Check retry did not settle')
      ensure(calls.requests.filter(call=>call.url.includes('/commits/')).every(call=>call.url.includes(SECOND_HEAD)),'Checks used another PR head')
      await click(detailTab('Conversation'))
      await until(() => text(query('.co-pr-detail')).includes('Please check this edge case'),'Activity did not load')
      ensure(!query('.co-file-disclosure'),'Files leaked into activity')
      const title=document.querySelectorAll('.co-pr-open')[1]
      await asReviewer()
      try {
      await warmCapabilities(query('[data-pr="owner/project#7"]'), NAMES.review)
      title.focus(); await click(title); await until(()=>query('.co-task-content'),'The PR detail did not reopen')
      await chooseAgent(query('.co-task-content'), NAMES.review)
      ensure(text(review().querySelector('.co-rw-head')).includes('#8') && !text(review().querySelector('.co-rw-head')).includes('#7'),'Individual review changed PR scope')
      ensure(button('Start review'),'Individual review did not open on Draft for me, or granted merge by default')
      const mergeSwitch=await chooseDraftThenMergeSwitch()
      ensure(button('Start review'),'Drafting a verdict granted merge or lost its start label')
      await click(mergeSwitch)
      ensure(button('Start, merge after approval'),'Individual merge choice did not require guarded approval')
      ensure(mutationRequests().length===0,'Changing individual review mode mutated GitHub')
      await closeReview()
      } finally { await asOwner() }
      await until(() => !review() && !query('.co-task-content'),'Individual review did not close')
      ensure(document.activeElement===title,'Closing individual review did not return focus to its row trigger (focused '+(document.activeElement?.className || document.activeElement?.tagName)+': '+text(document.activeElement)+')')
    })
    await check('batch assignment uses one explicit person action and preserves selected PRs', async () => {
      await click(button('Assign',query('.co-pr-box-head')))
      await until(() => query('[aria-label="Assign to me"]'),'People did not load')
      ensure(mutationRequests().length === 0,'Opening picker assigned prematurely')
      const assignmentRect=query('.co-pr-assignment').getBoundingClientRect()
      ensure(assignmentRect.top>=0 && assignmentRect.bottom<=innerHeight && assignmentRect.left>=0 && assignmentRect.right<=innerWidth && query('.co-pr-list')===originalList,'The Assign list runs off the screen or replaced the PRs')
      window.failAssignment = 8
      await click(query('[aria-label="Assign to me"]'))
      await until(() => mutationRequests().length === 2 && text(query('.co-pr-assignment')).includes('Only remaining'),'Partial result missing')
      ensure(firstCheckbox.checked && secondCheckbox.checked,'Partial assignment lost selection')
      window.failAssignment = null
      await click(query('[aria-label="Assign to me"]'))
      await until(() => mutationRequests().length === 3 && !query('.co-pr-assignment'),'Assignment retry did not finish')
      const assigned = mutationRequests().filter(call => call.url.endsWith('/assign-review'))
      ensure(assigned.map(call => call.body.number).join(',') === '7,8,8','Successful assignment was repeated')
      ensure(firstCheckbox.checked && secondCheckbox.checked && reviewRuns.length === 0,'Assignment started review or lost selection')
    })
    await check('inline batch review names every PR and starts only after approval, with the heads it selected', async () => {
      await asReviewer()
      try {
      await warmCapabilities(query('.co-pr-box-head'))
      await chooseAgent(query('.co-pr-box-head'))
      ensure(review().closest('dialog:modal'),'Batch review did not use the modal review window')
      ensure(text(review()).includes('Contribution 7') && text(review()).includes('Contribution 8'),'Batch lost a PR')
      ensure(button('Start review') && reviewRuns.length === 0,'Draft for me was not the default, or something started')
      const mergeToggle=await chooseDraftThenMergeSwitch()
      ensure(navigation.length === inventoryNavigationDepth && query('.co-pr-list') === originalList,'Review changed screens or remounted list')
      const region=review(), rect=region.getBoundingClientRect()
      ensure(rect.top >= 0 && rect.top < innerHeight && document.activeElement === region,'Review not visible/focused')
      await click(mergeToggle)
      ensure(reviewRuns.length === 0,'Mode toggle counted as approval')
      window.liveBase='d'.repeat(40)
      // Every action reads its PR exactly as it starts (an assignment earlier in this scenario did too): this launch's own reads are the new ones.
      const exactReads = () => calls.requests.filter(call=>call.body?.query?.includes('ContributeExactPull')).length
      const exactBefore = exactReads()
      await enabled('Start, merge after approval')
      // Starting closes the review window and clears the selection; the run itself lives in its own conversation.
      await until(() => reviewRuns.length === 1 && !review(),'Review did not start')
      await until(() => ['7','8'].every(n => query('[data-pr="owner/project#'+n+'"]')?.closest('.co-frame')?.dataset.frame === 'reviewing'),'A started review did not show on its rows')
      // A row at work wears a wave of light from its status icon, not a ring inside the row; the wave is big enough to cross the whole row.
      const waveOf = n => query('[data-pr="owner/project#'+n+'"]').closest('.co-frame').querySelector('.co-ripple')
      await until(() => ['7','8'].every(n => waveOf(n)),'A row at work showed no wave of light')
      ensure(['7','8'].every(n => !waveOf(n).closest('.co-frame').querySelector('.co-frame-svg')),'A row at work still drew a ring inside itself')
      ensure(['7','8'].every(n => parseFloat(waveOf(n).style.getPropertyValue('--ripple-d')) >= waveOf(n).getBoundingClientRect().width),'The wave was too small to cross its row')
      // A pane opened inside a working row must not be washed by the wave: the wave stops while the row holds a task pane (Alen's review, 24 Nov).
      ensure(getComputedStyle(waveOf('7')).display !== 'none','The wave was hidden on a working row with no pane open')
      await click(query('[data-pr="owner/project#7"] .co-pr-open'))
      await until(() => query('[data-pr="owner/project#7"]').closest('.co-frame').querySelector('.co-task-content'),'The detail pane did not open on a working row')
      ensure(getComputedStyle(waveOf('7')).display === 'none','The wave still washed over a pane opened inside the working row')
      await nativeEscape()
      await until(() => !query('[data-pr="owner/project#7"]').closest('.co-frame').querySelector('.co-task-content'),'The detail pane did not close on the working row')
      ensure(getComputedStyle(waveOf('7')).display !== 'none','The wave did not return after the pane closed')
      await captureShot('working-rows')
      ensure(!query('input[aria-label="Select owner/project #7"]').checked && !query('input[aria-label="Select owner/project #8"]').checked,'Starting a review kept the selection')
      const write=mutationRequests().at(-1)
      ensure(write.url.endsWith('/review-runs') && write.body.mode==='review_merge' && write.body.items.length===2,'Wrong workflow request')
      ensure(write.body.items[0].head_sha===HEAD && write.body.items[1].head_sha===SECOND_HEAD,'Approval lost selected heads')
      ensure(write.body.items.every(item=>item.base_ref==='main' && item.base_sha===window.liveBase),'Exact launch did not re-read the current same-target tip')
      ensure(exactReads()-exactBefore===2,'Launch did not read exactly its selected PRs')
      window.liveBase=null
      ensure(query('.co-pr-list')===originalList,'Review replaced inventory')
      } finally { window.liveBase=null; await asOwner() }
    })
    await check('review errors preserve exact selection for an explicit retry', async () => {
      // The review above has finished, so its PRs are free to be reviewed again (an agent at work on a PR disables Review).
      for (const run of reviewRuns) { run.state='complete'; run.items=run.items.map(item=>({ ...item, state:'all_clear' })) }
      await click(checkButton())
      await until(() => { const frame = query('[data-pr="owner/project#7"]')?.closest('.co-frame')?.dataset.frame; return frame && frame !== 'reviewing' },'Finished review did not reload')
      await inventory(); await click(firstCheckbox); await chooseAgent(query('.co-pr-box-head'))
      window.failReview = true
      await enabled('Start review')
      await until(() => text(review()).includes('Fixture review error'),'No workflow error')
      ensure(firstCheckbox.checked && reviewRuns.length===1,'Failed review lost selection or started work')
      window.failReview=false; await closeReview(); await click(query('[aria-label="Clear selection"]'))
    })
    await check('changed exact code blocks an inline review instead of approving a refreshed head', async () => {
      const before=mutationRequests().length
      await click(firstCheckbox); await chooseAgent(query('.co-pr-box-head'))
      window.exactHeadChanged=true
      await enabled('Start review')
      await until(()=>text(review()).includes('changed since this list loaded'),'Changed code did not stop exact launch')
      ensure(mutationRequests().length===before && reviewRuns.length===1,'Changed code was approved')
      window.exactHeadChanged=false
      await closeReview(); await click(query('[aria-label="Clear selection"]'))
    })
    await check('a review of an earlier version reopens as Review again: it says what changed and starts on Draft for me', async () => {
      reviewRuns[0].created_at = '2026-11-03T09:30:00Z'
      window.fixtureChangedHead = true
      // The reviewed head, one more commit, and the head now: two commits are new since the review.
      window.fixtureCommits = [SECOND_HEAD, 'f'.repeat(40), 'e'.repeat(40)]
      await asReviewer()
      try {
        await checkGithub('The changed PR did not load')
        await warmCapabilities(query('[data-pr="owner/project#7"]'), NAMES.review)
        await chooseAgent(query('[data-pr="owner/project#8"]'), NAMES.reviewAgain)
        ensure(text(review().querySelector('h3')).startsWith(NAMES.reviewAgain + ' #'), 'The window is not titled Review again with its number: ' + text(review().querySelector('h3')))
        await until(() => /2 new commits since your review of [^.]*3/.test(text(review())), 'The window did not say how many commits are new: ' + text(review()))
        ensure(whoIs('Draft for me') && button('Start review'), 'A re-review did not open on Draft for me')
        await captureShot('review-again-window')
        await closeReview()
        // The PR page keeps that earlier review as a card with the date it covers and no button of its own: Review again is in Actions.
        const title = document.querySelectorAll('.co-pr-open')[1]
        await click(title)
        await until(() => query('.co-detail-tabs'), 'PR 8 did not open')
        await click(detailTab('Review'))
        await until(() => text(query('.co-review-box')).includes('Checked the version of'), 'The earlier review was not shown: ' + text(query('.co-pr-detail-body')))
        ensure(![...query('.co-review-box').querySelectorAll('button')].some(node => /^Review /.test(text(node))), 'The earlier review card still has its own Review button')
        await captureShot('review-tab-earlier-version')
        await inventory()
      } finally { window.fixtureChangedHead = false; window.fixtureCommits = undefined; await asOwner(); await checkGithub('The PR did not reload') }
    })
    await check('a batch says what it touches: Stop review of 2 PRs, and a dimmed Review each names the PR that blocks it', async () => {
      // One run covers both PRs; PR 7 is done and PR 8 is still being reviewed.
      const run = reviewRuns[0], sync = () => checkGithub('The running review did not load')
      Object.assign(run, { state: 'reviewing', execution_state: 'running', can_stop: true })
      run.items[0].state = 'all_clear'; run.items[1].state = 'reviewing'
      await sync()
      await inventory()
      try {
        await click(query('input[aria-label="Select owner/project #7"]')); await click(query('input[aria-label="Select owner/project #8"]'))
        await click(query('.co-pr-box-head .co-agent-menu-button'))
        await until(() => query('.co-pr-box-head [role=menuitem]'), 'The batch Actions menu did not open')
        const each = [...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === 'Review each')
        ensure(each?.getAttribute('aria-disabled') === 'true', 'Review each was not dimmed while one PR of the batch is being reviewed')
        {
          // One reason holds every choice, so the menu says it once above them.
          const reason = text(each.querySelector('small')) || text(query('.co-agent-menu-held'))
          ensure(reason === '#8: An agent is already working on this PR.', 'The dimmed reason does not name the PR that blocks it: ' + reason)
        }
        await captureShot('batch-review-each-dimmed')
        await nativeEscape(); await click(query('[aria-label="Clear selection"]'))
        const title = document.querySelectorAll('.co-pr-open')[1]
        title.focus(); await click(title)
        await until(() => query('.co-detail-tabs'), 'PR 8 did not open')
        await click(detailTab('Review'))
        await until(() => button('Stop review of 2 PRs'), 'Stop on one PR of a batch does not say it stops both: ' + [...document.querySelectorAll('.co-review-actions button')].map(text).join(' | '))
        button('Stop review of 2 PRs').scrollIntoView({ block: 'center' })
        await captureShot('batch-stop-review')
      } finally {
        Object.assign(run, { state: 'complete', execution_state: 'completed', can_stop: false })
        run.items = run.items.map(item => ({ ...item, state: 'all_clear' }))
        await inventory(); await sync()
      }
    })
    await check('your own PRs keep the private check where Draft for me is offered: no verdict is drafted or asked for', async () => {
      window.fixtureCapabilities = { review_fix_merge: false, post_review: true, propose_verdict: true, post_review_merge: true }
      window.failReview = true
      const sent = () => calls.requests.filter(call => call.method === 'POST' && call.url.endsWith('/review-runs')).at(-1)
      try {
        await inventory()
        // A batch is the plain Review intent, the one that drafts for someone else's PRs; here every PR is the viewer's own.
        await click(query('input[aria-label="Select owner/project #7"]')); await click(query('input[aria-label="Select owner/project #8"]'))
        // The page learns what this Möbius can do when a window resolves; the second window is the one that could have defaulted to drafting.
        await chooseAgent(query('.co-pr-box-head'))
        await until(() => button('Start review') && !button('Start review').disabled, 'The review window did not resolve')
        await closeReview()
        await chooseAgent(query('.co-pr-box-head'))
        await enabled('Start review')
        await until(() => text(review()).includes('Fixture review error'), 'The refused review did not show its error')
        ensure(!button('Draft for me', review()), 'Your own PRs offered a verdict to draft')
        const options = sent().body.options || {}
        ensure(!options.post_review && !options.propose_verdict && !options.agent_submits_verdict, 'Your own PR asked for a posted or drafted review: ' + JSON.stringify(options))
        await closeReview(); await click(query('[aria-label="Clear selection"]'))
      } finally { window.failReview = false; window.fixtureCapabilities = undefined }
    })
    await check('explicit send joins the same public inventory without implying merge', async () => {
      await inventory(); await openTab('Prepared PRs')
      await captureShot('prepared-tab')
      await click(query('.co-prepared-tab .co-run-quiet-row'))
      await until(() => button(opens), 'Prepared PR details did not offer publication')
      // The opened PR is the page of its tab (owner's choice, 2026-11-23): under the send bar and the tab strip, its Back link
      // its one way out, and the list it replaced is not drawn under it.
      const page = query('.co-project-tabpanel .co-task-page')
      ensure(page && !query('.co-run > .co-task-content'), 'The opened prepared PR is not the page of its tab')
      ensure(query('[data-tab="prepared"][aria-selected="true"]') && !query('.co-prepared-tab'), 'The list stayed under the opened page')
      ensure(query('.co-decisions').compareDocumentPosition(page) & Node.DOCUMENT_POSITION_FOLLOWING && query('.co-project-tabs').compareDocumentPosition(page) & Node.DOCUMENT_POSITION_FOLLOWING, 'The opened page is not under the send bar and the tab strip')
      ensure(query('.co-task-back') && !query('[aria-label="Close action"]', page), 'The page has no Back link, or has an X beside it')
      ensure(query('.co-task-page .co-gh-pr-title') && query('.co-task-page .co-gh-description h2'), 'The page did not draw its title and its description')
      await captureShot('prepared-page')
      await click(query('.co-task-back'))
      await until(() => query('.co-prepared-tab .co-run-quiet-row') && !query('.co-task-page'), 'Back did not return to the list')
      await until(() => document.activeElement === query('.co-prepared-tab .co-run-quiet-row'), 'Back did not give focus back to the row the page was opened from')
      await click(query('.co-prepared-tab .co-run-quiet-row'))
      await until(() => query('.co-task-page'), 'The row did not open its page again')
      await click(button(opens))
      await until(() => button(sends),'Publication confirmation missing')
      await captureShot('send-window')
      ensure(calls.publications.length===0,'Opening publication sent work')
      // Browsing the tabs must not drop a confirmation, nor a send that is still running, nor its outcome.
      await openTab('All PRs'); await openTab('Prepared PRs')
      ensure(button(sends) && !button(opens),'A tab switch dropped the publication confirmation')
      ensure(!query('.co-task-page') && query('.co-prepared-tab .co-run-quiet-row'), 'Leaving the tab left its page open instead of showing the list again')
      let release; window.holdSend = new Promise(resolve => { release = resolve })
      await click(button(sends))
      await until(() => calls.publications.length===1 && text(query('.co-run-approval')).includes('Sending'),'The held publication did not show as sending')
      await openTab('All PRs'); await openTab('Prepared PRs')
      ensure(!button(opens) && !button(sends) && text(query('.co-run-approval')).includes('Sending') && calls.publications.length===1,'A tab switch dropped the pending publication or offered it again')
      window.holdSend = null; release()
      await until(() => button('Done') && text(query('.co-run-approval')).includes('Sent to GitHub'),'Publication outcome missing')
      ensure(calls.publications.length===1 && calls.publications[0].plan.head_sha===HEAD,'Publication duplicated or lost reviewed head')
      ensure(!button(sends) && !button(opens),'Settled publication remained actionable')
      await click(button('Done'))
      await openTab('All PRs')
      await until(() => query('input[aria-label="Select owner/project #9"]'),'Published record absent')
      originalList = query('.co-pr-list')
      ensure(query('input[aria-label="Select owner/project #9"]').getClientRects().length,'Published PR not selectable')
    })
    await check('dismissed work is discoverable without a link and only explicit Restore changes its local state', async () => {
      const before=mutationRequests().length, publications=calls.publications.length
      await openTab('Agent runs')
      await captureShot('project-agent-runs')
      const archive=query('.co-run-fold.is-recent')
      ensure(archive && !archive.open,'Dismissed contributions have no collapsed discovery route')
      await click(archive.querySelector('summary'))
      const row=[...archive.querySelectorAll('button')].find(node=>text(node).includes('Dismissed local proposal'))
      ensure(row && row.getClientRects().length,'Dismissed proposal is not discoverable')
      row.focus(); await click(row)
      await until(()=>button('Restore'),'Dismissed contribution cannot be restored from its discovered detail')
      ensure(calls.restores.length===0 && mutationRequests().length===before,'Inspecting dismissed work changed it')
      await nativeEscape(); await until(()=>!query('.co-task-content'),'Escape did not close dismissed detail')
      ensure(document.activeElement===row,'Dismissed detail did not return focus to its row')
      await click(row); await click(button('Restore'))
      await until(()=>calls.restores.length===1 && !query('.co-run-fold.is-recent'),'Restore did not move exact record out of history')
      ensure(calls.restores[0]==='fixture-dismissed' && calls.publications.length===publications && mutationRequests().length===before,'Restore published work or restored another record')
      await inventory()
      await openTab('Prepared PRs')
      ensure(query('.co-prepared-tab .co-run-quiet-row'),'Restored record did not return to private preparation')
      await backToPrs()
    })
    await check('saved public PRs wait for the open-PR list before any of them counts as Shared work', async () => {
      // A list opened for the first time (nothing is known of it): the saved PRs are in the records before the project is opened.
      await chooseProject('Other project')
      window.setRecordsFixture(old => [...old, savedPr('fixture-listed', 7, 'Saved listed PR'), savedPr('fixture-shared', 99, 'Saved shared PR')])
      window.forgetLists()
      window.holdPulls = true
      await chooseProject('Fixture project')
      // #7 is in the live list once it is read; #99 is not.
      await until(() => window.releasePulls && query('.co-skel'), 'The PR list did not start loading')
      await captureShot('shared-work-while-loading')
      ensure(!sharedWork(), 'Saved public PRs showed as Shared work while the list was still loading: ' + text(sharedWork()))
      window.holdPulls = false; window.releasePulls(); window.releasePulls = null
      await until(() => document.querySelectorAll('.co-pr-row').length >= 2 && sharedWork(), 'The list did not load, or the PR it does not show was not kept as Shared work')
      await captureShot('shared-work-after-loading')
      ensure(text(sharedWork()).includes('Saved shared PR') && !text(sharedWork()).includes('Saved listed PR'), 'Shared work should hold only the PR the list does not show: ' + text(sharedWork()))
      window.setRecordsFixture(old => old.filter(record => !['fixture-listed', 'fixture-shared'].includes(record.id)))
      await until(() => !sharedWork() && !window.releasePulls && !query('.co-skel'), 'Removing the saved PRs did not settle')
      originalList = query('.co-pr-list') // opening the project again mounted a new list
    })
    await check('a reload of a list that has been read keeps its Shared work, even when the list is empty', async () => {
      window.emptyPulls = true
      await click(checkButton())
      await until(() => text(query('.co-pr-empty')).includes('No pull requests'), 'Empty inventory missing')
      window.setRecordsFixture(old => [...old, savedPr('fixture-shared', 99, 'Saved shared PR')])
      await until(() => sharedWork() && text(sharedWork()).includes('Saved shared PR'), 'Saved PR missing from Shared work beside an empty list')
      window.holdPulls = true
      await click(checkButton())
      await until(() => window.releasePulls, 'The reload did not start')
      await captureShot('shared-work-while-reloading')
      ensure(sharedWork() && text(sharedWork()).includes('Saved shared PR'), 'Shared work emptied while an already-read list reloaded')
      window.holdPulls = false; window.emptyPulls = false; window.releasePulls(); window.releasePulls = null
      await until(() => document.querySelectorAll('.co-pr-row').length >= 2 && !query('.co-skel'), 'The list did not reload')
      window.setRecordsFixture(old => old.filter(record => record.id !== 'fixture-shared'))
      await until(() => !sharedWork(), 'Removing the saved PR did not settle')
    })
    await check('PR inventory distinguishes failed refresh, empty results and loading without mutations', async () => {
      const before=mutationRequests().length
      window.failPulls=true
      await click(checkButton())
      await until(()=>text(query('.co-public-work')).includes('Couldn’t load pull requests'),'Read failure missing')
      ensure(document.querySelectorAll('.co-pr-row').length===3,'Failed refresh erased saved inventory')
      window.failPulls=false
      await click(button('Try again',query('.co-public-work')))
      await until(()=>!query('.co-public-work [role="alert"]'),'Read retry did not clear error')
      window.emptyPulls=true
      await click(checkButton())
      await until(()=>text(query('.co-pr-empty')).includes('No pull requests'),'Empty inventory missing')
      ensure(!query('.co-pr-row'),'Empty result kept stale rows')
      // A list known to be empty reloads in place: it still says it is empty, with no placeholder rows (the header says it is updating).
      window.emptyPulls=false; window.holdPulls=true
      await click(checkButton())
      await until(()=>window.releasePulls,'The reload did not start')
      ensure(!query('.co-skel') && text(query('.co-pr-empty')).includes('No pull requests'),'A list known to be empty did not stay empty while it updated')
      window.holdPulls=false; window.releasePulls(); window.releasePulls=null
      await until(()=>document.querySelectorAll('.co-pr-row').length===3,'Released inventory did not load')
      // A list nothing is known of is loading, never empty.
      window.holdPulls=true; window.forgetLists()
      await until(()=>window.releasePulls && query('.co-skel'),'Loading confused with empty')
      ensure(!text(query('.co-pr-empty')).includes('No pull requests'),'Loading claimed an empty result')
      window.holdPulls=false; window.releasePulls(); window.releasePulls=null
      await until(()=>document.querySelectorAll('.co-pr-row').length===3,'Released inventory did not load')
      const search=query('[aria-label="Find a pull request"]')
      await fill(search,'no-such-contribution')
      ensure(text(query('.co-pr-empty')).includes('No pull requests match'),'Search empty result missing')
      await fill(search,'')
      ensure(mutationRequests().length===before && query('.co-pr-list')===originalList,'Read states mutated work or remounted inventory')
    })
    await check('local comparison is lazy, read-only and distinguishes loading, failure, empty and stale', async () => {
      const before=mutationRequests().length
      ensure(calls.diffs.length===0,'Local source diff loaded before inspection')
      window.holdDiff=true; window.diffMode='error'
      const local=()=>query('[role="tab"][data-tab="edits"]')
      await click(local())
      await until(()=>window.releaseDiff && text(query('.co-skel')).includes('Loading file diffs'),'Comparison loader missing')
      window.holdDiff=false; window.releaseDiff(); window.releaseDiff=null
      await until(()=>button('Could not load diffs · try again'),'Comparison error missing')
      window.diffMode='empty'; await click(button('Could not load diffs · try again'))
      await until(()=>text(query('.co-project-diff-empty')).includes('No changed files'),'Empty comparison missing')
      // Leaving and re-opening the tab is what reads the comparison again.
      await openTab('All PRs'); window.diffMode='stale'; await click(local())
      await until(()=>button('Project changed · check again'),'Stale comparison not distinguished')
      window.diffMode='ready'; await click(button('Project changed · check again'))
      await until(()=>text(query('.diff-view')).includes('local improvement'),'Fresh comparison did not recover')
      ensure(calls.diffs.every(call=>call.key==='app:fixture' && call.head===HEAD && call.base===BASE),'Comparison drifted to another source')
      ensure(mutationRequests().length===before && calls.starts.length===0,'Read-only comparison started work')
      await openTab('All PRs')
    })
    await check('source conversation scope loads lazily and remains separate from project preparation', async () => {
      await click(await makePrsButton())
      await until(() => query('[data-task="task:prepare"]'),'Preparation did not open')
      const scope = query('.co-prepare-scope')
      ensure(text(scope).includes('1 edited file'),'Preparation did not show the collocated file scope')
      window.holdScope=true; window.failScope=true
      await click(scope)
      await until(()=>window.releaseScope && query('[data-task="task:scope"] .co-skel'),'Scope loader missing')
      window.holdScope=false; window.releaseScope(); window.releaseScope=null
      await until(()=>text(query('[data-task="task:scope"]')).includes('Fixture scope unavailable'),'Scope failure missing')
      ensure(text(query('[data-task="task:scope"]')).includes('All local work'),'Scope failure hid project preparation')
      window.failScope=false; await click(button('Try again',query('[data-task="task:scope"]')))
      await until(() => text(query('[data-task="task:scope"]')).includes('No source conversations'),'Scope did not load')
      ensure(calls.starts.length===0,'Choosing scope started work')
      await click([...document.querySelectorAll('.co-scope-row')][0])
    })
    await check('preparation starts once and project switching restores its durable owner', async () => {
      const prepareButton=button('Start',query('[data-task="task:prepare"]'))
      prepareButton.click(); prepareButton.click()
      await until(() => button('Open conversation'),'Preparation did not start')
      ensure(calls.starts.length===1 && calls.starts[0].draft.includes('app:fixture') && !calls.starts[0].draft.includes('app:other'),'Duplicate or wrong scope')
      await chooseProject('Other project'); ensure(!button('Open conversation'),'Other project inherited progress')
      await chooseProject('Fixture project')
      await openTab('Agent runs')
      await until(() => text(query('.co-work-progress-row')).includes('Agent working'),'Saved task did not restore')
      await click(query('.co-work-progress-row'))
      await until(() => button('Open current conversation',query('[data-task="task:cycle"]')),'Saved conversation unavailable')
      ensure(calls.status.includes('prepare-1') && calls.starts.length===1,'Restore restarted work')
    })
    await check('losing merge rights hides new cycle starts but keeps current work and history visible', async () => {
      window.setProjectsFixture(old => old.map(project => project.key === 'app:fixture' ? { ...project, viewerPermission: 'READ' } : project))
      await chooseProject('Other project'); await chooseProject('Fixture project')
      await openTab('Agent runs')
      await until(() => text(query('.co-work-progress-row')).includes('Agent working'), 'Current work hidden without merge rights')
      await click(query('.co-work-progress-row'))
      const pane = () => query('[data-task="task:cycle"]')
      await until(() => pane() && button('Open current conversation', pane()), 'Cycle status hidden without merge rights')
      ensure(!button('Start fresh full merge run', pane()), 'A read-only project offered a new merge run')
      await click(await makePrsButton())
      ensure(!text(query('[data-task="task:prepare"]')).includes('Follow through to merge'), 'A read-only project offered follow-through to merge')
      window.setProjectsFixture(old => old.map(project => project.key === 'app:fixture' ? { ...project, viewerPermission: 'WRITE' } : project))
    })
    await check('effort choices are 44px targets on every viewport', async () => {
      await chooseProject('Other project'); await click(await makePrsButton())
      await until(() => query('[data-task="task:prepare"] .co-agent-trigger'), 'Make PRs launch did not open')
      const pane = query('[data-task="task:prepare"]')
      await click(pane.querySelector('.co-agent-trigger'))
      await until(() => pane.querySelector('.co-model-row'), 'Model choices did not load')
      const row = [...pane.querySelectorAll('.co-model-row')].find(node => text(node).includes('Fixture model'))
      if (row) await click(row)
      await until(() => pane.querySelector('.co-effort-stop'), 'Effort choices did not appear')
      for (const stop of pane.querySelectorAll('.co-effort-stop')) {
        const box = stop.getBoundingClientRect()
        ensure(box.width >= 44 && box.height >= 44, 'Effort target below 44px: ' + box.width + 'x' + box.height)
      }
      // Every supported level (six), and both edges of each target, are tappable.
      const stops = [...pane.querySelectorAll('.co-effort-stop')]
      ensure(stops.length === 6, 'Fixture did not offer the full effort scale')
      for (const stop of stops) {
        stop.scrollIntoView({ block: 'center', inline: 'nearest' }); await frame()
        const box = stop.getBoundingClientRect()
        for (const x of [box.left + 3, box.right - 3]) ensure(document.elementFromPoint(x, box.top + box.height / 2) === stop, 'An effort target edge does not hit it: ' + stop.getAttribute('aria-label'))
      }
      await inventory(); await chooseProject('Fixture project')
    })
    await check('finishing an uncertain start replays its exact saved work, not today\'s choice', async () => {
      // A separate project, so later checks keep their idle projects.
      window.setProjectsFixture(old => [...old, { ...old.find(project => project.key === 'app:other'), key: 'app:third', name: 'Third project', canonical_repo: 'owner/third' }])
      await chooseProject('Third project')
      const starts = calls.starts.length
      window.lostStart = true
      const startIn = () => button('Start', query('[data-task="task:prepare"]'))
      await click(await makePrsButton()); await until(() => startIn() && !startIn().disabled, 'Make PRs did not settle')
      await click(startIn())
      await openTab('Agent runs')
      await until(() => text(query('.co-work-progress-row')).includes('A start needs sending'), 'An unconfirmed start was not offered again')
      const original = calls.starts.at(-1)
      window.lostStart = false
      await chooseProject('Fixture project'); await chooseProject('Third project')
      await openTab('Agent runs')
      await until(() => text(query('.co-work-progress-row')).includes('A start needs sending'), 'The saved cycle was lost on reload')
      await click(query('.co-work-progress-row'))
      await enabled('Send again')
      await until(() => calls.starts.length === starts + 2, 'Send again did not resend')
      const replay = calls.starts.at(-1)
      ensure(replay.cid && replay.cid === original.cid && replay.scope === original.scope && replay.draft === original.draft && replay.title === original.title, 'Send again sent a different cycle, work or scope')
      await until(() => button('Open current conversation', query('[data-task="task:cycle"]')), 'Finished start did not settle')
      await chooseProject('Fixture project')
      window.setProjectsFixture(old => old.filter(project => project.key !== 'app:third'))
    })
    await check('making PRs requires one explicit scoped agent handoff and preserves failures', async () => {
      await chooseProject('Other project')
      const before=mutationRequests().length, starts=calls.starts.length
      const pane=()=>query('[data-task="task:prepare"]'), start=()=>button('Start', pane())
      ensure(!button('Pull updates') && !button('Start pull'),'Contribute still offered its own pull')
      await click(await makePrsButton())
      await until(()=>start() && !start().disabled,'Make PRs action did not settle')
      ensure(calls.starts.length===starts && mutationRequests().length===before,'Opening preparation started or published work')
      window.failStart=true; await click(start())
      await until(()=>text(pane()).includes('Fixture agent unavailable'),'Agent-start failure missing')
      ensure(calls.starts.length===starts,'Failed handoff counted as started')
      // A failed start keeps its cycle for Send again. No conversation holds
      // it, so Send again refuses to create one; the owner starts new work.
      ensure(button('Send again', pane()), 'A failed start offered no way to send it again')
      window.failStart=false
      const finish=button('Send again', pane()); finish.click(); finish.click()
      await until(()=>text(pane()).includes('This start isn’t in any conversation. Start it again.') && !button('Send again', pane()),'An unheld start was resent or kept offered')
      ensure(calls.starts.length===starts,'Send again created a conversation for an unheld start')
      await click(start())
      await until(()=>calls.starts.length===starts+1 && button('Open conversation'),'Preparation did not start once')
      const action=calls.starts.at(-1)
      ensure(action.draft.includes('app:other') && !action.draft.includes('app:fixture'),'Preparation scope drifted')
      ensure(action.draft.includes('Do not push, publish'),'Private preparation boundary missing')
      ensure(mutationRequests().length===before,'Preparation handoff mutated GitHub')
      await chooseProject('Fixture project')
    })
    const savedRun = (id, number, head, state) => ({id,mode:'review',state:'complete',chat_id:id+'-chat',
      items:[{repo:'owner/project',number,head_sha:head,base_ref:'main',base_sha:BASE,state,summary:'Saved findings for '+id}]})
    const historyEntry = id => query('[data-review-run="'+id+'"]')
    const historyFold = () => query('.co-review-history')
    async function openHistory() {
      await openTab('Agent runs')
      await until(()=>historyFold(),'Project review conversations are undiscoverable')
      if(!historyFold().open) await click(historyFold().querySelector('summary'))
    }
    async function openSavedRun(id, expected) {
      await openHistory()
      const opener=historyEntry(id)
      ensure(opener && opener.getClientRects().length,'Saved run has no visible opener: '+id)
      opener.focus(); await nativeSpace()
      const pane=()=>query('[data-task="task:run:'+id+'"]')
      await until(()=>pane(),'Saved run did not open: '+id)
      ensure(text(pane()).includes(expected),'Saved run lost its version context: '+text(pane()))
      const conversation=button('Answer in chat',pane()) || button('Open chat',pane())
      // This hermetic page is top-level. Mock only the direct shell boundary,
      // retaining the component's actual opaque-frame postMessage path.
      const parentDescriptor=Object.getOwnPropertyDescriptor(window,'parent')
      Object.defineProperty(window,'parent',{configurable:true,value:{postMessage(message,target){
        ensure(message.type==='moebius:open-chat' && target==='*','Wrong shell conversation command')
        calls.opened.push(message.chatId)
      }}})
      try { await click(conversation) } finally { Object.defineProperty(window,'parent',parentDescriptor) }
      ensure(calls.opened.at(-1)===id+'-chat','Opened another review conversation')
      pane().focus(); await nativeEscape()
      await until(()=>!pane(),'Saved run did not close with Escape')
      ensure(document.activeElement===opener,'Saved run did not restore focus to its history entry')
    }
    await check('project review conversations retain older, needs-you and unknown outcomes without treating them as current verdicts', async () => {
      await inventory()
      const before=mutationRequests().length, starts=calls.starts.length
      reviewRuns.unshift(savedRun('saved-current',7,HEAD,'all_clear'),savedRun('saved-needs',8,SECOND_HEAD,'needs_you'),
        savedRun('saved-unknown',7,'d'.repeat(40),'merge_unknown'),savedRun('saved-older',7,'d'.repeat(40),'all_clear'),
        savedRun('saved-shadowed',7,HEAD,'needs_you'),
        {...savedRun('saved-base',7,HEAD,'all_clear'),items:[{...savedRun('saved-base',7,HEAD,'all_clear').items[0],base_sha:'f'.repeat(40)}]},
        {...savedRun('another-project',7,HEAD,'needs_you'),items:[{repo:'owner/other',number:7,state:'needs_you'}]})
      await click(checkButton())
      await openHistory()
      ensure(!historyEntry('another-project'),'Another project leaked into review history')
      ensure(text(historyEntry('saved-needs')).includes('Needs you'),'Saved question is not discoverable')
      ensure(text(historyEntry('saved-unknown')).includes('Outcome needs checking'),'Unknown merge outcome is not discoverable')
      ensure(text(historyEntry('saved-older')).includes('Older PR version'),'Older clear verdict lacks stale context')
      await openSavedRun('saved-needs','Matches loaded PR version')
      await openSavedRun('saved-unknown','Older PR version')
      await openSavedRun('saved-older','Older PR version')
      await openSavedRun('saved-shadowed','Matches loaded PR version')
      await openSavedRun('saved-base','Older base version')
      ensure(mutationRequests().length===before && calls.starts.length===starts,'Inspecting saved reviews started or mutated work')
    })
    await check('saved reviews stay reachable during loading and failure without claiming a fresh version check', async () => {
      const before=mutationRequests().length
      window.holdPulls=true; window.failPulls=false
      await click(checkButton())
      await until(()=>window.releasePulls && text(historyEntry('saved-current')).includes('Current version not checked'),'Loading inventory reused a fresh verdict')
      await openSavedRun('saved-current','Current version not checked')
      window.holdPulls=false; window.releasePulls(); window.releasePulls=null
      await until(()=>text(historyEntry('saved-current')).includes('Matches loaded PR version'),'Refresh did not finish')
      window.failPulls=true
      await click(checkButton())
      await until(()=>text(query('.co-public-work')).includes('Couldn’t load pull requests'),'Inventory failure missing')
      await openSavedRun('saved-needs','Current version not checked')
      window.failPulls=false
      await click(button('Try again',query('.co-public-work')))
      await until(()=>text(historyEntry('saved-needs')).includes('Matches loaded PR version'),'Inventory retry did not recover')
      ensure(mutationRequests().length===before,'Inspecting review recovery mutated work')
    })
    await check('saved review conversations survive head changes, search filtering, closed PRs and project reopen', async () => {
      const before=mutationRequests().length, starts=calls.starts.length
      window.fixtureChangedHead=true
      await click(checkButton())
      await until(()=>text(historyEntry('saved-needs')).includes('Older PR version'),'Changed-head review was hidden or shown as current')
      // Searching PRs on All PRs never hides saved reviews in Agent runs.
      await openTab('All PRs'); await fill(query('[aria-label="Find a pull request"]'),'no matching pull')
      await openSavedRun('saved-needs','Older PR version')
      await openTab('All PRs'); await fill(query('[aria-label="Find a pull request"]'),'')
      window.emptyPulls=true
      await click(checkButton())
      await until(()=>!query('.co-pr-row'),'Closed PR fixture still appears open')
      await chooseProject('Other project'); await chooseProject('Fixture project')
      await openSavedRun('saved-needs','Not in the loaded open PRs')
      await openSavedRun('saved-unknown','Not in the loaded open PRs')
      await openSavedRun('saved-older','Not in the loaded open PRs')
      ensure(mutationRequests().length===before && calls.starts.length===starts,'Reopening review history restarted work')
      window.emptyPulls=false; window.fixtureChangedHead=false
      await backToPrs(); await click(checkButton())
      await until(()=>query('.co-pr-row'),'PR inventory did not recover')
    })
    await check('unknown GitHub status exposes inline retry without opening a task and prevents duplicate checks', async () => {
      await inventory()
      const before=mutationRequests().length
      window.setConnectionFixture({state:'unknown',message:'Fixture GitHub check timed out.'})
      await until(()=>button('Check again'),'Unknown GitHub retry is hidden behind an unopened task')
      ensure(button('Check again').getClientRects().length,'GitHub retry is not visible')
      ensure(text(query('.co-workspace')).includes('Your connection is unchanged'),'Unknown status implies disconnected account')
      await click(button('Check again'))
      await until(()=>button('Checking…')?.disabled && window.finishGithubRetry,'Retry did not expose checking state')
      button('Checking…').click()
      ensure(calls.githubRetries===1,'Disabled retry repeated the check')
      window.finishGithubRetry()
      await until(()=>!button('Checking…') && query('.co-pr-row'),'Retry did not recover the PR list')
      ensure(mutationRequests().length===before,'Connection retry mutated public work')
    })
    const exactReads = () => calls.requests.filter(call => call.body?.query?.includes('ContributeExactPull')).length
    const listReads = () => calls.requests.filter(call => call.body?.query?.includes('ContributePullRequests')).length
    const focusedDetail = number => query('.co-pr-detail[aria-label="Details for PR ' + number + '"]')
    const prRow = number => query('[data-pr="owner/project#' + number + '"]')
    await check('a chat PR link opens the exact later-page or closed PR read-only, then releases it on leaving', async () => {
      await chooseProject('Fixture project'); await inventory()
      window.fixturePaging = true
      await click(checkButton())
      await until(() => prRow(7) && !prRow(8), 'Paged inventory did not load')
      const exactBefore = exactReads(), listBefore = listReads(), mutationsBefore = mutationRequests().length
      window.focusPullFixture({ repo: 'owner/project', number: 8, nonce: 'later-page' })
      await until(() => focusedDetail(8) && prRow(8)?.classList.contains('is-highlighted'), 'Later-page link did not open its exact PR')
      window.setRecordsFixture(old => [...old, { id: 'fixture-closed', type: 'pr', status: 'closed', repo: 'owner/project', number: 11,
        title: 'Closed contribution', chat_id: 'source-11', chat_title: 'Start the contribution', quality_review: { chat_id: 'review-11' } }])
      window.focusPullFixture({ repo: 'owner/project', number: 11, nonce: 'closed' })
      await until(() => focusedDetail(11) && prRow(11)?.classList.contains('is-highlighted'), 'Closed link did not open its exact PR')
      ensure(!prRow(8), 'A replaced link stayed pinned')
      ensure(prRow(11).querySelector('input[type="checkbox"]').disabled && !prRow(11).querySelector('[aria-label="Assign PR 11"]')
        && !prRow(11).querySelector('.co-agent-menu-button'), 'Closed PR became selectable, assignable or startable')
      ensure(!focusedDetail(11).querySelector('.co-agent-menu-button') && !button('Assign', focusedDetail(11)), 'Closed PR detail offered new work')
      await until(() => text(focusedDetail(11)).includes('Fixture PR description 11'), 'Closed PR detail did not read its own conversation')
      ensure(!text(focusedDetail(11)).includes('changed since the list was loaded'), 'Closed PR detail treated its exact read as stale')
      ensure(exactReads() - exactBefore === 2 && listReads() === listBefore, 'Links scanned open pages instead of exact identities')
      const provenance = query('.co-gh-provenance')
      const links = [...provenance.querySelectorAll('.co-gh-chat-link')]
      const names = links.map(link => link.getAttribute('aria-label'))
      // The prepared PR, then one Chats button for both conversations (where it started, the review), never one per kind.
      // The prepared PR is an icon button with a mouse and says its word on a touch screen; Chats always says its word and count.
      const chats = NAMES.chats + ' 2'
      const words = [matchMedia('(hover: none)').matches ? NAMES.preparedPr : '', chats]
      ensure(names.join('|') === ['Open prepared ' + NAMES.pr, chats].join('|') && links.map(link => link.innerText.trim()).join('|') === words.join('|'), 'Provenance is not the prepared PR and one Chats button: ' + names + ' / ' + links.map(link => link.innerText.trim()))
      ensure(document.querySelectorAll('.co-gh-provenance').length === 1, 'Provenance repeated')
      for (const link of links) {
        // A control drawn short on a phone is still tapped 44px tall (The Compact Phone Rule), so the tap is probed, not the drawn box.
        link.scrollIntoView({ block: 'center' })
        const box = link.getBoundingClientRect()
        ensure(tapsFull(link) && (link.innerText.trim() ? box.width >= 44 : tapsAcross(link)), 'Provenance hit area below a full tap: ' + text(link) + ' ' + box.width + 'x' + box.height)
      }
      const parentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent')
      Object.defineProperty(window, 'parent', { configurable: true, value: { postMessage(message, target) {
        ensure(message.type === 'moebius:open-chat' && target === '*', 'Wrong shell conversation command')
        calls.opened.push(message.chatId)
      } } })
      try {
        // Chats opens a list grouped by kind, each chat under its own title; choosing one opens that conversation and closes the list.
        await click(links[1])
        const list = provenance.querySelector('.co-agent-menu-list')
        ensure(list && [...list.querySelectorAll('.co-agent-menu-group')].map(text).join('|') === 'Where it started|Review', 'The Chats list is not grouped by kind: ' + text(list))
        ensure(text(list.querySelector('[role=menuitem]')).includes('Start the contribution'), 'A chat did not show its own title: ' + text(list))
        const listBox = list.getBoundingClientRect()
        ensure(listBox.left >= 0 && listBox.right <= window.innerWidth, 'The Chats list ran off the screen: ' + Math.round(listBox.left) + ' to ' + Math.round(listBox.right))
        await captureShot('chats-list')
        await click(list.querySelector('[role=menuitem]'))
      } finally { Object.defineProperty(window, 'parent', parentDescriptor) }
      ensure(calls.opened.at(-1) === 'source-11' && !provenance.querySelector('.co-agent-menu-list'), 'Choosing a chat opened another conversation or left the list open')
      await click(links[0])
      ensure(calls.opened.at(-1) === 'record:fixture-closed', 'Local preparation did not open its record')
      query('[data-task="task:detail"]').focus(); await nativeEscape()
      await until(() => !prRow(11), 'Closed PR stayed pinned after leaving its detail')
      ensure(calls.releases.includes('closed') && mutationRequests().length === mutationsBefore, 'Leaving did not release the link, or opening it mutated work')
      window.setRecordsFixture(old => old.filter(record => record.id !== 'fixture-closed'))
      window.fixturePaging = false
      await click(checkButton())
      await until(() => prRow(8), 'Inventory did not recover')
    })
    await check('a chat run link opens that run in its project and starts nothing', async () => {
      const run = { id: 'chat-run-12345678', mode: 'review', state: 'complete', chat_id: 'chat-run-chat', created_at: '2026-10-23T09:00:00Z', options: { review_prompt: 'Review fixture' },
        items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'all_clear', summary: 'Linked run findings',
          public_review: { state: 'posted', url: 'https://github.com/owner/project/pull/7#pullrequestreview-1' } }] }
      // An older run, beyond the capped recent list: the link carries its exact read.
      const before = mutationRequests().length, starts = calls.starts.length
      window.oldRuns = new Map([[run.id, structuredClone(run)]])
      window.focusRunFixture({ runId: run.id, repo: 'owner/project', run, nonce: 'run-link' })
      const pane = () => query('[data-task="task:run:chat-run-12345678"]')
      await until(() => pane() && text(pane()).includes('Linked run findings'), 'Run link did not open its run')
      ensure(!reviewRuns.some(item => item.id === run.id), 'Fixture run leaked into the recent list')
      const exactBefore = calls.exactRuns.length
      await click(checkButton())
      await until(() => calls.exactRuns.length > exactBefore, 'Refresh did not reread the linked run')
      ensure(pane() && text(pane()).includes('Linked run findings'), 'A refresh evicted the linked run')
      ensure(text(pane()).includes('Reviewed the version of') && pane().querySelector('a[href*="pullrequestreview-1"]') && button('Open chat', pane()), 'Shared run detail lost its version note, posted review or owning chat')
      ensure(mutationRequests().length === before && calls.starts.length === starts, 'Opening a run link started or changed work')
      pane().focus(); await nativeEscape()
      await until(() => !pane(), 'Run detail did not close')
      ensure(calls.releases.includes('run-link'), 'Leaving the run did not release its link')
      await until(() => !query('[data-review-run="' + run.id + '"]'), 'A released old run stayed pinned in project history')
      window.oldRuns = null
    })
    await check('a linked core run this app did not start renders honestly and is never observed here', async () => {
      // G1's committed minimized projection: no prompt, findings or options.
      const run = { id: 'core-run-1234', chat_id: 'core-owner-chat', state: 'reviewing', execution_state: 'running', mode: 'review_merge',
        created_at: '2026-10-23T09:00:00Z', app_id: null, can_stop: false, post_review: false, details_in_owning_chat: true,
        items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'queued' }] }
      window.oldRuns = new Map([[run.id, structuredClone(run)]])
      window.focusRunFixture({ runId: run.id, repo: 'owner/project', run, nonce: 'core-run-link' })
      const pane = () => query('[data-task="task:run:core-run-1234"]')
      await until(() => pane() && text(pane()).includes('chat that ran it'), 'Minimized run did not open')
      const exactBefore = calls.exactRuns.length
      await click(checkButton())
      await until(() => calls.exactRuns.length > exactBefore, 'Refresh did not reread the linked run')
      const shown = text(pane())
      ensure(shown.includes('Review & merge') && !shown.includes('Private review'), 'Minimized run was not titled by its mode')
      ensure(!/prompt snapshot|Older PR version|findings will appear here/.test(shown), 'Minimized run showed prompt or version warnings')
      ensure(button('Open the chat for details', pane()) && !button('Stop agent run', pane()), 'Minimized run lacks its link to the chat that ran it or offers Stop')
      ensure(!calls.requests.some(call => call.url.includes(run.id) && call.url.endsWith('/observe')), 'A run this app does not own was observed')
      pane().focus(); await nativeEscape()
      await until(() => !pane(), 'Run detail did not close')
      window.oldRuns = null
    })
    await check('a linked old run keeps its newest state across refresh instead of its navigation snapshot', async () => {
      const run = { id: 'old-run-87654321', mode: 'review', state: 'reviewing', execution_state: 'running', can_stop: true, chat_id: 'old-run-chat',
        items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'reviewing', summary: 'Old active run' }] }
      window.oldRuns = new Map([[run.id, structuredClone(run)]])
      window.focusRunFixture({ runId: run.id, repo: 'owner/project', run, nonce: 'old-run-link' })
      const pane = () => query('[data-task="task:run:old-run-87654321"]')
      await until(() => pane() && text(pane()).includes('Recorded status: Reviewing'), 'Old run did not open')
      await click(button('Stop agent run', pane()))
      await until(() => text(pane()).includes('Recorded status: Stopped'), 'Stop result not shown')
      const exactBefore = calls.exactRuns.length
      await click(checkButton())
      await until(() => calls.exactRuns.length > exactBefore, 'Refresh did not reread the linked run exactly')
      await frame(); await frame()
      ensure(text(pane()).includes('Recorded status: Stopped') && !button('Stop agent run', pane()), 'A refresh resurrected the stale running snapshot')
      pane().focus(); await nativeEscape()
      await until(() => !pane(), 'Old run did not close')
      window.oldRuns = null
    })
    await check('an exact run read issued before Stop cannot undo the confirmed Stop', async () => {
      const run = { id: 'race-run-87654321', mode: 'review', state: 'reviewing', execution_state: 'running', can_stop: true, chat_id: 'race-run-chat',
        items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'reviewing', summary: 'Race run' }] }
      window.oldRuns = new Map([[run.id, structuredClone(run)]])
      window.focusRunFixture({ runId: run.id, repo: 'owner/project', run, nonce: 'race-run-link' })
      const pane = () => query('[data-task="task:run:race-run-87654321"]')
      await until(() => pane() && text(pane()).includes('Recorded status: Reviewing'), 'Race run did not open')
      // Hold the exact read so it is issued before Stop and delivered after it.
      window.holdExactRun = true
      const exactBefore = calls.exactRuns.length
      await click(checkButton())
      await until(() => calls.exactRuns.length > exactBefore && window.releaseExactRun, 'Exact read was not issued')
      window.holdExactRun = false
      await click(button('Stop agent run', pane()))
      await until(() => text(pane()).includes('Recorded status: Stopped'), 'Stop result not shown')
      window.releaseExactRun(); window.releaseExactRun = null
      for (let i = 0; i < 6; i++) await frame()
      ensure(text(pane()).includes('Recorded status: Stopped') && !button('Stop agent run', pane()), 'An older read overwrote the confirmed Stop')
      pane().focus(); await nativeEscape()
      await until(() => !pane(), 'Race run did not close')
      window.oldRuns = null
    })
    await check('a linked later-page PR keeps its row while its review or assignment pane is open', async () => {
      window.fixturePaging = true
      await click(checkButton())
      await until(() => prRow(7) && !prRow(8), 'Paged inventory did not load')
      window.focusPullFixture({ repo: 'owner/project', number: 8, nonce: 'later-action' })
      await until(() => focusedDetail(8), 'Later-page link did not open its exact PR')
      await chooseAgent(focusedDetail(8))
      await frame(); await frame()
      ensure(prRow(8) && review() && text(review().querySelector('.co-rw-head')).includes('#8'), 'The linked row or its review window disappeared')
      ensure(!calls.releases.includes('later-action'), 'Opening the review window released the link')
      await closeReview()
      await until(() => !prRow(8), 'Closing the pane kept the linked row pinned')
      ensure(calls.releases.includes('later-action'), 'Closing the pane did not release the link')
      window.focusPullFixture({ repo: 'owner/project', number: 8, nonce: 'later-assign' })
      await until(() => focusedDetail(8), 'Later-page link did not reopen its exact PR')
      await click(button('Assign', focusedDetail(8)))
      await until(() => query('.co-pr-assignment'), 'The assignment pane did not open')
      await frame(); await frame()
      ensure(prRow(8), 'The linked row disappeared while its assignment window was open')
      ensure(!calls.releases.includes('later-assign'), 'Opening the Assign list released the link')
      await closeAssign()
      // The list hangs from the PR's own button, so closing it leaves the owner on that PR; leaving the PR lets go of the link.
      ensure(focusedDetail(8) && !calls.releases.includes('later-assign'), 'Closing the Assign list left the PR')
      await click(focusedDetail(8).closest('.co-task-content').querySelector('[aria-label="Close action"]'))
      await until(() => !prRow(8) && calls.releases.includes('later-assign'), 'Closing the PR kept the link')
      window.fixturePaging = false
      await click(checkButton())
      await until(() => prRow(8), 'Inventory did not recover')
    })
    await check('switching project releases a chat PR link instead of pinning it on return', async () => {
      window.focusPullFixture({ repo: 'owner/project', number: 11, nonce: 'switch' })
      await until(() => focusedDetail(11), 'Link did not open its PR')
      await chooseProject('Other project')
      ensure(calls.releases.includes('switch'), 'Leaving the project did not release the link')
      await chooseProject('Fixture project')
      await until(() => prRow(7), 'Project did not reopen')
      ensure(!prRow(11) && !query('.co-pr-row.is-highlighted') && !query('.co-pr-detail'), 'A released link was pinned again')
    })
    await check('a repository looked up before local discovery opens its deduplicated local project', async () => {
      await inventory(); window.mobius.nav.back()
      await until(() => !query('.co-workspace') && query('.co-source-row'), 'Directory did not open')
      window.focusProjectFixture({ key: 'external:owner/project', repository: { nameWithOwner: 'OWNER/Project' }, nonce: 'cold-repo' })
      await until(() => text(query('.co-workspace-head')).includes('Fixture project'), 'Linked repository did not open its local project')
      await until(() => prRow(7), 'Linked project did not show its PRs')
      window.focusProjectFixture(null)
    })
    await check('host Back leaves the project once; inline details add no hidden back steps', async () => {
      await inventory(); await click(query('.co-pr-open'))
      const before = navigation.length
      window.mobius.nav.back()
      await until(() => !query('.co-workspace') && query('.co-source-row'),'Back did not restore directory')
      ensure(navigation.length===before-1,'Inline detail owned an extra back step')
    })
    const savedSelection = id => ({request_id:id,mode:'review_merge',items:[{repo:'owner/project',number:7,head_sha:HEAD,base_ref:'main',base_sha:BASE}]})
    async function showSelection(id, value = savedSelection(id)) {
      values.set('review-selections/' + id + '.json', value)
      window.openSelectionFixture(id)
      await until(() => !text(query('.co-selection-page')).includes('Checking the selected'), 'Approval link did not settle')
    }
    const beforeLink = mutationRequests().length
    await check('direct link opens exact approval without granting consent on navigation', async () => {
      await showSelection('selection-link-one')
      await until(() => button('Start, merge when safe'), 'Review link did not reach exact approval')
      ensure(text(query('.co-selection-page')).includes('aaaaaaa → main (bbbbbbb)'), 'Link omitted selected version')
      ensure(!text(query('.co-selection-page')).includes('newest version of the target branch'),'Pinned link incorrectly allows base rebinding')
      ensure(mutationRequests().length === beforeLink, 'Opening an approval link mutated work')
    })
    await check('direct link confirmation posts exact scope once even after double click', async () => {
      // The approval resolves its frozen preview before it can be pressed.
      await until(() => button('Start, merge when safe') && !button('Start, merge when safe').disabled, 'Approval did not become available')
      const confirm = button('Start, merge when safe')
      confirm.click(); confirm.click()
      await until(() => button('Open chat'), 'Approval did not open its owning conversation')
      ensure(mutationRequests().length === beforeLink + 1, 'Approval did not produce exactly one request')
      const body = mutationRequests().at(-1).body
      ensure(body.request_id === 'selection-link-one' && body.items[0].head_sha === HEAD && !body.chat_approval, 'Browser forged chat authority or changed selected work')
    })
    await check('already approved chat selection opens its owner without another approval', async () => {
      await click(button('Back to repositories'))
      await showSelection('selection-link-one')
      await until(() => button('Open chat'), 'Existing selection did not resolve its owner')
      ensure(!button('Start, merge when safe') && mutationRequests().length === beforeLink + 1, 'Existing selection asked for duplicate approval')
    })
    await check('changed public version invalidates a link without silently advancing it', async () => {
      await click(button('Back to repositories'))
      const stale = savedSelection('selection-stale'); stale.items[0].head_sha = SECOND_HEAD
      await showSelection('selection-stale', stale)
      await until(() => text(query('.co-selection-page')).includes('changed or closed'), 'Changed version did not stop approval')
      ensure(!button('Start, merge when safe') && mutationRequests().length === beforeLink + 1, 'Stale link mutated work')
    })
    await check('changed base version also invalidates a link without silently advancing it', async () => {
      await click(button('Back to repositories'))
      const stale = savedSelection('selection-stale-base'); stale.items[0].base_sha = 'd'.repeat(40)
      await showSelection('selection-stale-base', stale)
      await until(() => text(query('.co-selection-page')).includes('changed or closed'), 'Changed base did not stop approval')
      ensure(!button('Start, merge when safe') && mutationRequests().length === beforeLink + 1, 'Stale-base link mutated work')
    })
    await check('editing saved selection during confirmation never approves replacement work', async () => {
      await click(button('Back to repositories'))
      await showSelection('selection-replaced')
      await until(() => button('Start, merge when safe'), 'Proposal not ready')
      const changed = savedSelection('selection-replaced'); changed.items[0].number = 8
      values.set('review-selections/selection-replaced.json', changed)
      await enabled('Start, merge when safe')
      await until(() => text(query('.co-selection-page')).includes('changed while you were reading'), 'Proposal replacement was not detected')
      ensure(mutationRequests().length === beforeLink + 1, 'Replaced proposal was approved')
    })
    await check('read-only contributor can privately review but cannot approve merging', async () => {
      await click(button('Back to repositories')); window.fixturePermission = 'READ'
      await showSelection('selection-reader')
      await until(() => button('Review privately instead'), 'Permission failure not explained')
      ensure(button('Start, merge when safe')?.disabled, 'Read permission exposed active merge approval')
      await click(button('Review privately instead'))
      ensure(button('Start review') && !button('Start review').disabled, 'Private review became unavailable')
      ensure(mutationRequests().length === beforeLink + 1, 'Changing mode counted as approval')
      window.fixturePermission = 'WRITE'
    })
    await check('adding an external repository is an explicit saved choice, not a GitHub mutation', async () => {
      await click(button('Back to repositories'))
      // The side rail's Add is hidden on a phone, where the project list carries its own: press the one on screen.
      await click([...document.querySelectorAll('button')].filter(node => text(node)===NAMES.addRepository || node.getAttribute('aria-label')===NAMES.addRepository).find(node => node.getClientRects().length))
      await until(() => query('dialog[open] #co-repository-name'), 'Add repository did not open its window')
      const input = query('dialog[open] #co-repository-name')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'team/community')
      input.dispatchEvent(new Event('input',{bubbles:true}))
      // The window reads the repository from GitHub after a pause in typing, then names the one thing it will add.
      await until(() => button('Add team/community') && !button('Add team/community').disabled, 'The window did not find the repository')
      await click(button('Add team/community'))
      await until(() => values.get('followed-repositories.json')?.includes('team/community'), 'Repository preference was not saved')
      ensure(query('.co-other-repositories') && !query('.co-other-repositories').open, 'Other repositories cluttered the default project list')
      await click(query('.co-other-repositories summary'))
      ensure([...document.querySelectorAll('.co-source-row')].some(node => node.getClientRects().length && text(node).includes('team/community')), 'Explicitly added repository was lost')
      ensure(mutationRequests().length === beforeLink + 1, 'Adding repository mutated GitHub')
    })
    await check('syncing after Settings refreshes the full app account and live feed exactly once', async () => {
      // Mount the actual app, not a refresh helper. Only external storage and
      // fetch boundaries are faked; hooks, coordinator and reconciliation run.
      root.render(null)
      await frame(); await frame()
      window.fullAppFixture = true
      window.fullAppConnected = false
      values.clear()
      let ledgerReads = 0
      const liveRecord = {...prepared, status:'open', number:7, url:'https://github.com/owner/project/pull/7'}
      window.mobius.storage.listWithStatus = async prefix => {
        ensure(prefix === 'contributions/', 'Unexpected ledger path')
        ledgerReads++
        return {complete:true,entries:[{type:'file',name:liveRecord.id+'.json',content:structuredClone(liveRecord)}]}
      }
      root.render(<ContributeApp appId="fixture-app" token="fixture-only" />)
      await until(() => values.get('feed-cache.json')?.records?.[0]?.status === 'open', 'Initial ledger did not settle')
      ensure(ledgerReads === 1, 'Initial app performed duplicate ledger scans')
      const previous = calls.requests.length
      window.fullAppConnected = true
      // One authentic parent-window message represents returning from Settings. Returning no longer re-reads on its own
      // (the app syncs when it opens and when the owner taps Sync), so the owner's one Sync is what picks the account up.
      // No retries manufacture success or conceal duplicate work.
      window.postMessage({type:'moebius:frame-visibility',visible:true}, '*')
      await frame(); await frame()
      // On a busy machine the opening screen may still stand: Sync is there once the app is.
      await until(() => query('.co-toolbar-refresh') && !query('.co-toolbar-refresh').disabled, 'The app never offered Sync')
      await click(query('.co-toolbar-refresh'))
      await until(() => settingsButton()?.getAttribute('aria-label')?.includes('reconnected-owner'), 'Sync did not display the new account')
      const returning = calls.requests.slice(previous)
      ensure(returning.filter(call => call.url === '/api/github/status').length === 1, 'Returning checked the account more than once')
      const overlays = returning.filter(call => call.url === '/api/github/graphql' && call.body.query.includes('resource(url:'))
      ensure(overlays.length === 1, 'Expected one foreground live-feed query, got ' + overlays.length)
      await until(() => values.get('feed-cache.json')?.records?.[0]?.status === 'merged', 'Live state was not reconciled and cached')
      ensure(ledgerReads === 2, 'Returning did not own exactly one fresh ledger scan')
      ensure(returning.every(call => call.method === 'GET' || call.url === '/api/github/graphql'), 'Returning mutated public work')
    })
    await check('settings leads with the GitHub account, then the agent, the notifications and one prompt editor, and a precise destination', async () => {
      await click(settingsButton())
      await until(()=>query('.co-prompt-settings textarea'), 'Prompt editor did not settle')
      const panel=query('.co-settings-workspace'), headings=[...panel.querySelectorAll('h3')]
      ensure(headings.map(h=>text(h)).join('|')==='GitHub|Agent for reviews and fixes|' + NAMES.notifications + '|Agent prompts', 'Settings section order or headings differ: ' + headings.map(h=>text(h)).join('|'))
      ensure(panel.querySelectorAll('.co-prompt-settings textarea').length===1, 'Settings did not show exactly one prompt editor')
      ensure(button('Manage account',panel) && !text(panel).includes('Manage in Settings'), 'Settings destination is ambiguous')
      await captureShot('settings-window')
      const row = panel.querySelector('.is-account'), name = row.querySelector('strong'), icon = row.querySelector('.co-set-tile'), whole = name.textContent
      // What a 360px phone gives the window, which otherwise fills its dialog.
      panel.style.flex = '0 0 336px'
      ensure(panel.offsetWidth === 336, 'The window is not as wide as on a 360px phone')
      for (const login of ['kim-lee', 'reconnected-owner', 'w'.repeat(39)]) {
        name.textContent = login
        const [words, tile, manage, card] = [document.createRange(), icon, row.querySelector('.co-btn'), row].map(node => { if (node instanceof Range) node.selectNodeContents(name); return node.getBoundingClientRect() })
        ensure(words.right <= card.right && (words.right <= manage.left || words.bottom <= manage.top), 'The name ' + login + ' runs under Manage account or off its card')
        ensure(words.left >= tile.right && words.top < tile.bottom, 'The name ' + login + ' does not stand beside its icon')
        ensure(login !== 'kim-lee' || manage.top < tile.bottom, 'A short name pushed the button to a line of its own')
      }
      name.textContent = whole; panel.style.flex = ''
      await click(button('Close settings',panel))
    })
    await check('a prepared description shows its staged screenshots within the card width', async () => {
      const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 900
      const wide = canvas.toDataURL('image/png'), loads = []
      const loader = (recordId, shot) => { loads.push(shot.name); return Promise.resolve(shot.name === 'before.png' ? wide : null) }
      const shot = name => ({ name, sha256: 'e'.repeat(64), size: 1200, alt: name })
      const rec = { ...prepared, id: 'fixture-shots', plan: { ...prepared.plan, screenshots: [shot('before.png'), shot('after.png')],
        body_draft: 'Wraps the title.\n\n| Before | After |\n| --- | --- |\n| ![Before, desktop](screenshot:before.png) | ![After, desktop](screenshot:after.png) |\n\n![Before, full width](screenshot:before.png)' } }
      const mount = key => root.render(<div className="co-root"><style>{CSS}</style><main className="co-page"><ScreenshotLoaderContext.Provider value={loader}>
        <div className="co-review"><ReviewPlan key={key} rec={rec} /></div></ScreenshotLoaderContext.Provider></main></div>)
      try {
        mount('first')
        await until(() => document.querySelectorAll('.co-markdown img.co-markdown-shot').length === 2 && loads.length === 2, 'The resolved screenshot did not render')
        const markdown = query('.co-markdown'), images = [...document.querySelectorAll('.co-markdown img.co-markdown-shot')]
        await until(() => images.every(image => image.complete && image.naturalWidth === 1600), 'The screenshot did not decode')
        ensure(images.every(image => image.getAttribute('src').startsWith('data:image/png;base64,') && image.alt.startsWith('Before')), 'A screenshot was not a data image')
        ensure(![...markdown.querySelectorAll('[src],[href]')].some(node => /^screenshot:/i.test(node.getAttribute('src') || node.getAttribute('href') || '')), 'A screenshot: URL reached the DOM')
        ensure(text(query('.co-markdown-shot-pending')) === 'Screenshot: After, desktop', 'An unreadable screenshot was not a neutral placeholder')
        ensure(text(query('.co-shot-note')).startsWith('2 screenshots will be uploaded to your GitHub account'), 'The upload note is missing')
        const box = markdown.getBoundingClientRect()
        ensure(markdown.scrollWidth <= markdown.clientWidth + 1 && images.every(image => image.getBoundingClientRect().right <= box.right + 1 && image.getBoundingClientRect().width > 40),
          'Screenshots overflow or collapse in the card: ' + images.map(image => image.getBoundingClientRect().width).join(',') + ' in ' + box.width)
        root.render(null); await frame()
        mount('reopened')
        await until(() => loads.length === 3 && document.querySelectorAll('.co-markdown img.co-markdown-shot').length === 2, 'Reopening did not show the cached screenshot')
        ensure(loads.filter(name => name === 'before.png').length === 1, 'A cached screenshot was fetched again: ' + loads.join(','))
      } finally {
        root.render(null)
      }
    })
    await check('a restaged screenshot never shows or caches under the digest its plan approved', async () => {
      // The real reader and cache against a name-keyed route whose bytes a
      // restage replaces: server A→B→A while plan A, then plan B, is on screen.
      const png = color => { const canvas = document.createElement('canvas'); canvas.width = 4; canvas.height = 4
        const context = canvas.getContext('2d'); context.fillStyle = color; context.fillRect(0, 0, 4, 4)
        return new Promise(resolve => canvas.toBlob(resolve, 'image/png')).then(blob => blob.arrayBuffer()) }
      const hex = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('')
      const dataUrl = bytes => 'data:image/png;base64,' + btoa(String.fromCharCode(...new Uint8Array(bytes)))
      const A = await png('#c00'), B = await png('#00c'), shotA = { name: 'before.png', sha256: await hex(A) }, shotB = { name: 'before.png', sha256: await hex(B) }
      ensure(shotA.sha256 !== shotB.sha256, 'The fixture images are identical')
      const route = '/api/github/contributions/fixture-app/fixture-restaged/screenshots/before.png', original = window.fetch, loads = [], settled = []
      let served = B
      window.fetch = (url, options) => String(url) === route ? Promise.resolve(new Response(served.slice(0), { headers: { 'Content-Type': 'image/png' } })) : original(url, options)
      const loader = (recordId, shot) => { loads.push(shot.sha256); return fetchContributionScreenshot('tok', 'fixture-app', recordId, shot).then(url => { settled.push(url); return url }) }
      const rec = shot => ({ ...prepared, id: 'fixture-restaged', plan: { ...prepared.plan, screenshots: [shot], body_draft: 'Restaged.\n\n![Before](screenshot:before.png)' } })
      const mount = (key, shot) => root.render(<div className="co-root"><style>{CSS}</style><main className="co-page"><ScreenshotLoaderContext.Provider value={loader}>
        <div className="co-review"><ReviewPlan key={key} rec={rec(shot)} /></div></ScreenshotLoaderContext.Provider></main></div>)
      const shown = () => query('.co-markdown img.co-markdown-shot')?.getAttribute('src') || null
      try {
        mount('a-while-b-served', shotA)
        await until(() => settled.length === 1, 'Plan A did not read its screenshot')
        await frame(); await frame()
        ensure(shown() === null && text(query('.co-markdown-shot-pending')) === 'Screenshot: Before', 'Restaged bytes rendered under plan A')
        mount('b', shotB)
        await until(() => shown() === dataUrl(B), 'The restaged plan did not show its own bytes')
        served = A
        root.render(null); await frame()
        mount('a-reopened', shotA)
        await until(() => shown() === dataUrl(A), 'Reopened plan A did not show A: ' + String(shown()).slice(0, 60))
        ensure(loads.filter(sha => sha === shotA.sha256).length === 2, 'The mismatched read was cached under A: ' + loads.length)
        root.render(null); await frame()
        mount('a-cached', shotA)
        await until(() => shown() === dataUrl(A), 'Plan A lost its verified image')
        ensure(loads.length === 3, 'A verified screenshot was fetched again: ' + loads.length)
      } finally {
        window.fetch = original
        root.render(null)
      }
    })
    // The wait for the PR list must never hide saved public work the list will not show: with GitHub unreachable no read is pending.
    await check('saved public PRs still show as Shared work when GitHub cannot be read', async () => {
      root.render(<Fixture />)
      await until(() => query('.co-source-row'), 'Project list did not render')
      window.setConnectionFixture({ state: 'unknown' })
      window.setRecordsFixture(old => [...old, savedPr('fixture-offline', 5, 'Saved PR while GitHub is unreachable', 'owner/other')])
      await click([...document.querySelectorAll('.co-source-row')].find(node => text(node.querySelector('strong')) === 'Other project'))
      await until(() => sharedWork() && text(sharedWork()).includes('Saved PR while GitHub is unreachable'), () => 'GitHub unreachable hid the saved public PR: ' + text(sharedWork()))
    })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, calls: { reads: calls.requests.length - mutationRequests().length,
      reviewRequests: reviewRuns.length, assignments: mutationRequests().filter(call => call.url.endsWith('/assign-review')).length,
      preparations: calls.starts.length, publications: calls.publications.length }, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// Notification and chat PR links use the standalone page, preserving the desk below it.
window.runPullIntentChecks = async () => {
  const checks = []
  const send = (intent, nonce) => window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: window.parent, data: { type: 'moebius:app-intent', intent, nonce } }))
  try {
    await mountDeskApp()
    await until(() => query('.co-desk-row'), 'Desk did not load')
    send('pr:owner:project:7', 'first')
    await until(() => query('.co-pull-page .co-pr-detail') && text(query('.co-pull-page')).includes('Contribution 7'), 'Notification did not open standalone PR')
    await click(query('.co-desk-back'))
    await until(() => !query('.co-pull-page') && query('.co-desk-row'), 'Back did not restore desk')
    checks.push({ name: 'notification opens standalone PR and Back restores desk', status: 'pass' })
    // A "Have my agent review" notification opens the PR with the review window on it; the owner still starts the review there.
    const runPosts = () => calls.requests.filter(call => call.method === 'POST' && call.url.split('?')[0].endsWith('/review-runs')).length
    send('pr-review:owner:project:7', 'agent-review')
    await until(() => query('.co-pull-page .co-pr-detail') && review(), 'The agent review link did not open the PR with its review window')
    ensure(text(query('.co-pull-page')).includes('Contribution 7') && !runPosts() && !calls.starts.length, 'The agent review link opened another PR or started something')
    await closeReview()
    await click(query('.co-desk-back'))
    await until(() => !query('.co-pull-page') && query('.co-desk-row'), 'Back did not restore desk')
    checks.push({ name: 'an agent review link opens the PR with its review window and starts nothing', status: 'pass' })
    send('pull-request:team/community#8', 'external')
    await until(() => query('.co-pull-page .co-pr-detail') && text(query('.co-pull-page')).includes('Contribution 8'), 'Unknown repository PR did not open')
    checks.push({ name: 'unknown repository is discovered and opens', status: 'pass' })
    window.holdRepository = true
    send('pull-request:team/community#8', 'slow')
    await until(() => window.releaseRepository, 'Discovery did not start')
    send('pull-request:owner/project#11', 'newer')
    await until(() => query('.co-pull-page') && text(query('.co-pull-page')).includes('Closed contribution'), 'Newer closed PR did not open')
    window.releaseRepository(); for (let turn = 0; turn < 8; turn++) await frame()
    ensure(text(query('.co-pull-page')).includes('Closed contribution'), 'Older discovery replaced newer PR')
    checks.push({ name: 'successive intents keep newest even when older discovery resolves last', status: 'pass' })
    await click(query('.co-desk-back'))
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'Desk did not return')
    window.releaseRepository = null
    send('pull-request:team/community#8', 'slow-manual')
    await until(() => window.releaseRepository, 'Manual race discovery did not start')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-pull-page .co-pr-detail') && text(query('.co-pull-page')).includes('Contribution 7'), 'Manual PR did not open')
    window.releaseRepository(); for (let turn = 0; turn < 8; turn++) await frame()
    ensure(text(query('.co-pull-page')).includes('Contribution 7'), 'Older discovery replaced manually opened PR')
    checks.push({ name: 'manual PR navigation supersedes pending discovery', status: 'pass' })
    await click(query('.co-desk-back'))
    window.releaseRepository = null
    send('pull-request:team/community#8', 'slow-view')
    await until(() => window.releaseRepository, 'View race discovery did not start')
    const viewButton = [...document.querySelectorAll('.co-rail-views button, .co-desk-seg button')].find(button => button.getClientRects().length)
    await click(viewButton)
    window.releaseRepository(); for (let turn = 0; turn < 8; turn++) await frame()
    ensure(!query('.co-pull-page'), 'Older discovery replaced manual view navigation')
    checks.push({ name: 'manual view navigation supersedes pending discovery', status: 'pass' })
    window.holdRepository = false; window.failRepository = true
    send('pr:team:community:8', 'missing')
    await until(() => text(query('[role="alert"]')).includes('Repository not found'), 'Discovery failure was not visible')
    ensure(!query('.co-pull-page'), 'Failed discovery retained a misleading PR page')
    checks.push({ name: 'repository discovery failure is visible', status: 'pass' })
    window.failRepository = false; window.failExactPull = true
    send('pull-request:owner/project#12', 'unreadable')
    const refused = () => [...document.querySelectorAll('.co-pull-page [role="alert"]')].find(node => text(node).includes('This PR is unavailable to your GitHub account.'))
    await until(refused, 'A PR that cannot be read did not say so')
    await captureShot('pull-unreadable')
    ensure(!query('.co-pull-page .co-skel'), 'Loading bars stand under the error though nothing is being read')
    await click(button('Try again', refused()), 'The error offers no Try again')
    await until(() => refused() && !query('.co-pull-page .co-skel'), 'A second failure did not say so')
    window.failExactPull = false
    await click(button('Try again', refused()))
    await until(() => text(query('.co-pull-page .co-gh-pr-title')).includes('Merged contribution') && !refused(), 'Try again did not open the PR')
    checks.push({ name: 'a PR that cannot be read says so without loading bars, and Try again reads it', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks }
  } catch (error) { return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 3000), forbidden: calls.forbidden } }
}

// One record of the ledger folder as Möbius lists it: a record the storage itself holds has a stamp that moves when it is written, and its body
// only when the listing is asked for bodies. A record a scenario keeps in deskRecords alone has its body in the listing and no stamp.
function ledgerEntry(record, { includeContent } = {}) {
  const name = record.id + '.json', path = 'contributions/' + name, stored = values.get(path)
  if (!stored) return { type: 'file', name, path, content: structuredClone(record) }
  const body = JSON.stringify(stored)
  const written = [...body].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 999983, 7)
  return { type: 'file', name, path, size: body.length, modified_at: '2026-09-08T10:00:00.' + String(written).padStart(6, '0') + 'Z', ...(includeContent ? { content: structuredClone(record) } : {}) }
}
// Another writer (an agent, the scheduled job, the platform) writes or removes a record while the app is open. The app is not told.
function writeRecord(record) {
  values.set('contributions/' + record.id + '.json', structuredClone(record))
  const others = window.deskRecords || []
  window.deskRecords = others.some(old => old.id === record.id) ? others.map(old => (old.id === record.id ? record : old)) : [...others, record]
}
function removeRecord(id) {
  values.delete('contributions/' + id + '.json')
  window.deskRecords = window.deskRecords.filter(record => record.id !== id)
}
// What was asked of the ledger folder since a point (calls.ledger.length): the listings of names, the listings with bodies, the records read.
const askedOfLedger = from => { const asked = calls.ledger.slice(from); return { names: asked.filter(call => call === 'names').length, bodies: asked.filter(call => call === 'bodies').length, reads: asked.filter(call => call.startsWith('contributions/')) } }

// The whole app on a fresh page: a review the owner starts from a PR's own page
// must show on that PR's Desk row without pressing Sync with GitHub.
// "hold" names the reads to hold (window.holdRunsRead and the like). It is set only now, because the screen before may still send a read of
// its own, and that one would use up the hold meant for the app.
async function mountDeskApp({ pullPatch = {}, records = [], followed = null, own = false, hold = {} } = {}) {
  root.render(null)
  // On a busy machine React takes longer than a frame or two to clear the page, and a scenario would find the rail of the screen that is leaving.
  await until(() => !document.getElementById('root').childElementCount, 'The screen before did not go')
  // GitHub lists a PR you wrote among your own PRs and never among the PRs that ask for your review (a PR waiting on its reviewers is no
  // Inbox row). "own" serves PR 7 that way, with the branch name GitHub always gives (the list of your PRs groups by it); a later mount
  // without "own" serves it as a request again.
  if (own) { window.githubRequests = []; window.githubInvolved = [pulls[0]]; window.ownServed = true; pulls[0].headRefName = pulls[0].headRefName || 'fix/own-change' }
  else if (window.ownServed) { delete window.githubRequests; delete window.githubInvolved; window.ownServed = false }
  window.fullAppFixture = true; window.fullAppConnected = true; window.fullAppDesk = true
  window.deliverFollowed = !!followed
  for (const { id, desk } of answeredHandBacks.splice(0).reverse()) { values.delete('contributions/' + id + '.json'); values.delete('feed-cache.json'); window.deskRecords = desk }
  window.mountedRecords = records
  values.set('followed-repositories.json', followed || ['owner/project'])
  // Only the saved Respond answers and decisions and the saved project cycles are ever listed; every other folder is empty.
  // A test may hold the reads of the saved answers (window.holdResponsesRead) and let them go with window.releaseResponsesRead().
  window.responseGates = []
  window.releaseResponsesRead = () => { window.holdResponsesRead = false; window.responseGates.splice(0).forEach(resolve => resolve()) }
  // The same for the saved ledger (window.holdLedgerRead, window.releaseLedgerRead()).
  window.ledgerGates = []
  window.releaseLedgerRead = () => { window.holdLedgerRead = false; window.ledgerGates.splice(0).forEach(resolve => resolve()) }
  window.mobius.storage.listWithStatus = async (prefix, options) => (prefix === 'contributions/' && calls.ledger.push(options?.includeContent ? 'bodies' : 'names'), window.holdResponsesRead && prefix.startsWith('respond-') ? await new Promise(resolve => window.responseGates.push(resolve)) : window.holdLedgerRead && prefix === 'contributions/' ? await new Promise(resolve => window.ledgerGates.push(resolve)) : null, { complete: true, entries: prefix === 'contributions/' ? (window.deskRecords || records).map(record => ledgerEntry(record, options)) : !/^(respond-|project-cycles)/.test(prefix) ? [] : [...values].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ type: 'file', name: key.slice(prefix.length), path: key, content: structuredClone(value) })) })
  // A PR GitHub read completely: without these facts its standing is "couldn't read" and nothing frames it.
  Object.assign(pulls[0], { mergeable: 'MERGEABLE', reviewDecision: null, commits: { nodes: [{ commit: { statusCheckRollup: null } }] },
    latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, reviewThreads: { nodes: [] }, ...pullPatch })
  Object.assign(window, hold)
  root.render(<ContributeApp appId="fixture-app" token="fixture-only" />)
}
// The phone's Repos tab, which opens the list of repositories (the rail lists them itself on a wide screen).
const reposTab = () => query('.co-desk-seg button[aria-label^="Repositories"]')
// The opening frame draws the same buttons inert until the first read: the desk is open once it is gone.
const deskOpen = () => !query('.co-opening') && (query('.co-rail') || reposTab())
// An Inbox section by its heading (an INBOX_STEPS label, Nobody asked to review, Being prepared, Waiting on others); the quiet ones open folded.
const deskSection = label => query('.co-step[aria-label="' + label + '"]')
const openSection = async label => {
  await until(() => deskSection(label), 'No ' + label + ' section')
  const head = deskSection(label).querySelector('.co-step-head')
  if (head.getAttribute('aria-expanded') !== 'true') await click(head)
}
// A Desk view's filter by its word (Pull requests: All, Mine, Others, Merged; Activity: All, Discussion, Merged, Agents), and pressing it.
const deskFilter = name => [...document.querySelectorAll('.co-pr-filters button')].find(node => text(node).startsWith(name))
const pickFilter = async name => {
  await until(() => deskFilter(name), 'No ' + name + ' filter')
  await click(deskFilter(name))
  await until(() => deskFilter(name).getAttribute('aria-pressed') === 'true', name + ' was not chosen')
}
// The Desk's view a button names ("Pull requests", "Activity"): the rail on a wide screen, the tab row on a narrow one.
const openDeskView = async name => {
  const button = () => [...document.querySelectorAll('.co-rail-item, .co-desk-seg button')].find(node => node.getClientRects().length > 0 && !node.closest('[inert]') && (node.getAttribute('aria-label') || text(node)).startsWith(name))
  await until(button, 'No ' + name + ' view button')
  await click(button())
}
window.runPullBackPosition = async () => {
  const checks = []
  const page = () => query('.co-page')
  const row = number => [...document.querySelectorAll('button.co-desk-row')].find(node => text(node).includes('#' + number + ' ·'))
  const title = () => query('.co-pull-page .co-gh-pr-title')
  const repoRow = number => query('.co-pr-row[data-pr="owner/project#' + number + '"] .co-pr-open')
  async function openAt(get, name) {
    await until(get, 'Could not find ' + name)
    const trigger = get()
    trigger.scrollIntoView({ block: 'center', behavior: 'instant' })
    trigger.focus({ preventScroll: true })
    const top = trigger.getBoundingClientRect().top
    ensure(page().scrollTop > 100, 'The fixture needs a scrolled list for ' + name)
    await click(trigger)
    await until(title, 'The PR page did not open for ' + name)
    return top
  }
  async function checkBack(get, top, name) {
    await until(() => !title() && get(), 'Back did not show ' + name)
    await captureShot(name)
    ensure(document.activeElement === get(), 'Back did not focus ' + name)
    ensure(Math.abs(get().getBoundingClientRect().top - top) < 3, 'Back did not restore the visual position for ' + name)
    checks.push({ name, status: 'pass' })
  }
  try {
    const more = Array.from({ length: 28 }, (_, i) => pull(30 + i, { title: 'Fixture review ' + (30 + i) }))
    pulls.push(...more)
    window.githubRequests = more
    await mountDeskApp()
    await openDeskView('Inbox')
    // A section of more than 8 rows shows the rest behind Show 20 more; Back keeps them shown.
    await until(() => button('Show 20 more'), 'The 28 requests did not fold behind Show 20 more')
    await click(button('Show 20 more'))
    const deskTop = await openAt(() => row(44), 'the Desk PR')
    window.mobius.nav.back()
    await checkBack(() => row(44), deskTop, 'desk-back-position')
    const projectButton = [...document.querySelectorAll('.co-rail-item.is-project')].find(button => button.getClientRects().length)
    if (projectButton) await click(projectButton)
    else {
      await click(reposTab())
      await until(() => query('.co-source-row'), 'The directory did not open')
      await click(query('.co-source-row'))
    }
    const repoTop = await openAt(() => repoRow(44), 'the repository PR')
    await click(query('.co-desk-back'))
    await checkBack(() => repoRow(44), repoTop, 'repo-back-position')
    return { status: 'pass', checks }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 1500) }
  }
}

window.runFailedChecksShortcut = async () => {
  try {
    const count = { totalCount: 1, checkRunCountsByState: [{ state: 'FAILURE', count: 1 }], statusContextCountsByState: [] }
    const pullPatch = { author: { login: 'reconnected-owner' }, commits: { nodes: [{ commit: { statusCheckRollup: { contexts: count } } }] } }
    const checksTab = () => [...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Checks'))
    window.issueComments = []
    window.failedCheck = true
    window.checkStatuses = []
    await mountDeskApp({ own: true, pullPatch })
    await openDeskView('Pull requests')
    const row = () => [...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7'))
    await until(row, 'The fixture PR did not appear')
    await click(row())
    await until(() => query('.co-next-step') && checksTab() && text(query('.co-pr-detail-body')).includes('No comments yet.'), 'The PR without feedback did not open')
    await captureShot('failed-checks-next-step')
    const step = [...document.querySelectorAll('.co-pr-detail button')].find(node => node.offsetWidth && text(node) === 'See failing checks')
    ensure(step && text(query('.co-next-step')).includes('1 check failing'), 'The failing check did not get a direct shortcut')
    const mutations = calls.requests.filter(item => item.method && item.method !== 'GET').length
    await click(step)
    await until(() => query('.co-pr-detail-body[data-tab=checks]'), 'The shortcut did not open Checks')
    ensure(document.activeElement === checksTab(), 'Focus did not reach the existing Checks tab')
    ensure(!query('.co-review-window') && !calls.starts.length && !calls.respondDeliveries.length, 'Opening Checks started write work')
    ensure(calls.requests.filter(item => item.method && item.method !== 'GET').length === mutations, 'Opening Checks sent a write request')
    const checks = [{ name: 'Failed checks open the same PR Checks tab and focus it, without a write or an agent', status: 'pass' }]
    await failedCheckStaysInSight(checks, checksTab)
    return { status: checks.every(check => check.status === 'pass') ? 'pass' : 'fail', checks }
  } catch (error) {
    return { status: 'fail', error: error.stack }
  }
}

// What the Checks tab already held when "See failing checks" is pressed (a chip, a later page, an earlier read) must not hide the failure.
async function failedCheckStaysInSight(checks, checksTab) {
  const body = () => query('.co-pr-detail-body')
  const run = (id, conclusion) => ({ id, name: 'Check ' + id, head_sha: HEAD, status: 'completed', conclusion })
  const failing = run(1, 'failure'), passing = run(2, 'success')
  let pages = [[failing, passing]]
  window.checkRuns = (head, page) => pages[page - 1] || []
  window.checkTotal = () => (pages.length - 1) * 100 + pages.at(-1).length
  window.checkStatuses = []
  const failureShows = () => text(body()?.querySelector('.co-check-group.is-failing')).includes('Check 1')
  const pageReads = () => (body().querySelector('.co-checks .co-pr-note')?.textContent.match(/Page (\d+)/)?.[1] || '1')
  const checkAgain = async () => {
    await click(checksTab())
    await until(() => button('Check again', body()), 'Checks did not load')
    await click(button('Check again', body()))
    await until(() => button('Check again', body()), 'Checks did not load again')
  }
  const press = () => click([...document.querySelectorAll('.co-pr-detail button')].find(node => node.offsetWidth && text(node) === 'See failing checks'), 'No shortcut to press')
  const pressShortcut = async () => {
    await press()
    await until(failureShows, () => 'The failing check stayed hidden: ' + text(body()).slice(0, 400))
  }
  const check = async (name, scenario) => {
    try { await scenario(); checks.push({ name, status: 'pass' }) } catch (error) { checks.push({ name, status: 'fail', error: error.message.slice(0, 500) }) }
  }
  await check('the shortcut shows the failure although the Passed chip was chosen on Checks', async () => {
    await checkAgain()
    await click([...body().querySelectorAll('.co-pr-filters button')].find(node => text(node).startsWith('Passed')))
    ensure(!failureShows(), 'The Passed chip should have hidden the failure')
    await pressShortcut()
  })
  await check('the shortcut leaves a passing later page for the failure on page 1', async () => {
    pages = [[failing], [passing]]
    await checkAgain()
    await click(button('Next page', body()))
    await until(() => button('Previous page', body()) && pageReads() === '2', 'Page 2 did not open')
    await click(detailTab('Conversation'))
    await pressShortcut()
    ensure(pageReads() === '1', 'The failure is on page 1, not page ' + pageReads())
  })
  await check('the shortcut walks on to a later page when page 1 has no failure', async () => {
    pages = [[passing], [run(3, 'success')], [failing]]
    await checkAgain()
    await click(detailTab('Conversation'))
    await pressShortcut()
    ensure(pageReads() === '3', 'The failure is on page 3, not page ' + pageReads())
    ensure(button('Previous page', body()), 'The pager did not follow')
    await click(button('Previous page', body()))
    await until(() => button('Next page', body()) && pageReads() === '2', 'Previous page did not stay on page 2: the shortcut kept walking')
  })
  await check('the shortcut reads again when the checks kept from earlier showed no failure', async () => {
    pages = [[passing]]
    await checkAgain()
    ensure(!failureShows(), 'Nothing should fail yet')
    await click(detailTab('Conversation'))
    pages = [[failing, passing]]
    await pressShortcut()
  })
  // Press while the commit statuses cannot be read: the passing check runs of page 1 are only half of that page.
  const readsOfPage = page => calls.requests.filter(call => new RegExp('check-runs[?].*[&]page=' + page + '$').test(call.url)).length
  const retry = () => button('Retry', body())
  const pressOnHalfReadPage = async () => {
    await click(detailTab('Conversation'))
    window.failStatuses = true
    const later = readsOfPage(2)
    await press()
    await until(() => retry() || pageReads() !== '1', 'The half-read page did not show')
    for (let turn = 0; turn < 8; turn++) await frame()
    ensure(readsOfPage(2) === later && pageReads() === '1', 'The shortcut walked past a half-read page to page ' + pageReads())
    ensure(retry() && text(body()).includes('Commit statuses:'), 'The half-read page lost its error or Retry: ' + text(body()).slice(0, 400))
    window.failStatuses = false
  }
  await check('the shortcut stays on a half-read page, and Retry shows the failed status it was hiding', async () => {
    pages = [[passing], [run(3, 'success')]]
    window.checkStatuses = [{ id: 9, context: 'Check 1', state: 'failure' }]
    await pressOnHalfReadPage()
    await click(retry())
    await until(failureShows, () => 'Retry did not show the failed status: ' + text(body()).slice(0, 400))
    ensure(pageReads() === '1', 'The failed status is on page 1, not page ' + pageReads())
  })
  await check('the shortcut walks on once Retry reads the whole page and it has no failure', async () => {
    pages = [[passing], [failing]]
    window.checkStatuses = []
    await pressOnHalfReadPage()
    await click(retry())
    await until(failureShows, () => 'The search did not go on after Retry: ' + text(body()).slice(0, 400))
    ensure(pageReads() === '2', 'The failure is on page 2, not page ' + pageReads())
  })
  await check('paging by hand from a half-read page ends the search', async () => {
    pages = [[passing], [run(3, 'success')], [failing]]
    window.checkStatuses = []
    await pressOnHalfReadPage()
    await click(button('Next page', body()))
    await until(() => pageReads() === '2', 'Page 2 did not open')
    for (let turn = 0; turn < 8; turn++) await frame()
    ensure(pageReads() === '2', 'The shortcut went on walking after Next page, to page ' + pageReads())
  })
  window.checkRuns = null; window.checkTotal = null; window.checkStatuses = null; window.failStatuses = false
}

// A popup menu must stay on the screen whichever button opens it: on a phone a row's Actions button sits well
// in from the left edge, and a menu lined up with its right edge ran off the screen.
window.runPopupFitChecks = async () => {
  const checks = []
  async function staysOnScreen(name, scope) {
    const trigger = scope.querySelector('.co-agent-menu-button')
    // A page sliding in is a transformed ancestor, and a fixed sheet would hang from it instead of the screen. This harness
    // never advances that 0.16 s entrance, so the menus are measured with it switched off.
    const still = document.createElement('style')
    still.textContent = '.co-workspace,.co-pull-page,.co-desk-envelopes,.co-directory,.co-stage-empty { animation: none !important; }'
    document.head.append(still)
    await click(trigger)
    await until(() => scope.querySelector('.co-agent-menu-list'), 'The ' + name + ' Actions menu did not open')
    const list = scope.querySelector('.co-agent-menu-list'), box = (list.closest('dialog') || list).getBoundingClientRect()
    ensure(box.left >= 0 && box.right <= window.innerWidth, 'The ' + name + ' Actions menu ran off the screen: ' + Math.round(box.left) + ' to ' + Math.round(box.right) + ' of ' + window.innerWidth + 'px')
    if (window.innerWidth <= 680) {
      // On a phone the menu is a sheet on the bottom edge. Its scrim covers the trigger, so the scrim (or Cancel) closes it.
      ensure(box.left === 0 && Math.round(box.right) === window.innerWidth && Math.abs(box.bottom - window.innerHeight) < 2, 'The ' + name + ' Actions menu is not a sheet on the bottom edge: ' + Math.round(box.left) + ' to ' + Math.round(box.right) + ', bottom ' + Math.round(box.bottom) + ' of ' + window.innerHeight)
      const cancel = scope.querySelector('.co-agent-menu-cancel')
      ensure(cancel?.getClientRects().length && text(cancel) === 'Cancel', 'The ' + name + ' Actions sheet shows no Cancel on a phone')
      trigger.focus()
      ensure(list.contains(document.activeElement), 'The covered Actions trigger took focus')
      cancel.focus()
      await nativeTab()
      ensure(list.contains(document.activeElement) || document.activeElement === document.body, 'Tab left the modal for a covered control')
      await nativeTap(window.innerWidth / 2, Math.max(1, box.top - 8))
      await until(() => !scope.querySelector('.co-agent-menu-list'), 'Pressing outside did not close the ' + name + ' Actions sheet')
      ensure(document.activeElement === trigger, 'Dismissing Actions did not restore trigger focus')
      await click(trigger)
      await until(() => scope.querySelector('.co-agent-menu-cancel'), 'The ' + name + ' Actions sheet did not open again')
      await click(scope.querySelector('.co-agent-menu-cancel'))
    } else {
      ensure(!scope.querySelector('.co-agent-menu-cancel').getClientRects().length, 'The ' + name + ' Actions popup shows a Cancel on a desktop')
      await click(trigger)
    }
    await until(() => !scope.querySelector('.co-agent-menu-list'), 'The ' + name + ' Actions menu did not close')
    still.remove()
    checks.push({ name: 'the ' + name + ' Actions menu stays on the screen', status: 'pass' })
  }
  try {
    await until(() => query('.co-source-row'), 'Project list did not render')
    await click(query('.co-source-row'))
    await until(() => document.querySelectorAll('.co-pr-row').length === 2, 'Project did not settle')
    // The shared Clear button: a 44px box a thumb can hit (the 16px icon stays small), inside a field that is no taller than it is without one.
    const search = query('input[aria-label="Find a pull request"]')
    await captureShot('pr-list-search-filters', query('.co-pr-list-controls'))
    // One box, not two: the typing area inside every search field has no edge and no fill of its own.
    const inner = [...document.querySelectorAll('.co-search input')]
    ensure(inner.length > 0, 'No search field on the screen')
    inner.forEach(input => { const style = getComputedStyle(input); ensure(style.borderTopWidth === '0px' && style.backgroundColor === 'rgba(0, 0, 0, 0)', 'The typing area of "' + input.getAttribute('aria-label') + '" draws its own box (border ' + style.borderTopWidth + ', fill ' + style.backgroundColor + ')') })
    checks.push({ name: 'a search field is one box, not two', status: 'pass' })
    // A filter with nothing in it stays pressable but steps back; the ones with PRs keep full strength.
    const filters = [...document.querySelectorAll('.co-pr-filters button')].filter(node => node.querySelector('.co-pr-filter-count'))
    ensure(filters.length > 0, 'The PR list showed no filter counts')
    filters.forEach(node => {
      const empty = text(node.querySelector('.co-pr-filter-count')) === '0'
      ensure(node.classList.contains('is-empty') === empty && (getComputedStyle(node).opacity !== '1') === empty, 'The filter "' + text(node) + '" ' + (empty ? 'has nothing in it and is not dimmed' : 'has PRs and is dimmed'))
    })
    checks.push({ name: 'a filter with a zero count is dimmed, one with PRs is not', status: 'pass' })
    const emptyHeight = search.closest('.co-search').getBoundingClientRect().height
    await fill(search, 'Contribution')
    await until(() => query('.co-pr-list-controls .co-search-clear'), 'Typing in the PR search offered no Clear')
    const clear = query('.co-pr-list-controls .co-search-clear'), field = clear.closest('.co-search')
    const clearBox = clear.getBoundingClientRect(), fieldBox = field.getBoundingClientRect()
    ensure(Math.round(clearBox.width) >= fullTap() && Math.round(clearBox.height) >= fullTap(), 'The Clear button is only ' + Math.round(clearBox.width) + 'x' + Math.round(clearBox.height) + 'px')
    ensure(Math.round(fieldBox.height) === Math.round(emptyHeight), 'The search field grew from ' + Math.round(emptyHeight) + 'px to ' + Math.round(fieldBox.height) + 'px with its Clear button')
    const top = document.elementFromPoint(clearBox.left + clearBox.width / 2, clearBox.top + 2), bottom = document.elementFromPoint(clearBox.left + clearBox.width / 2, clearBox.bottom - 2)
    ensure(clear.contains(top) && clear.contains(bottom), 'A tap near the top or bottom of the Clear box did not land on Clear')
    await click(clear)
    await until(() => search.value === '' && document.activeElement === search, 'Clear did not empty the search and give the field focus back')
    checks.push({ name: 'the shared Clear button is a full tap target', status: 'pass' })
    await staysOnScreen('row', query('.co-pr-row'))
    await click(query('input[aria-label="Select owner/project #7"]'))
    await until(() => query('.co-pr-box-head .co-agent-menu-button'), 'Selecting a PR did not offer the bulk Actions menu')
    await staysOnScreen('bulk', query('.co-pr-box-head'))
    return { status: 'pass', checks }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 2000) }
  }
}
window.runDeskFrameChecks = async () => {
  const checks = []
  const deskFrame = title => [...document.querySelectorAll('.co-frame')].find(node => text(node).includes(title))?.dataset.frame
  try {
    await mountDeskApp()
    await until(() => deskFrame('Contribution 7'), 'The Desk did not list the review request')
    ensure(deskFrame('Contribution 7') === 'idle', 'The row wore a frame before any review ran')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('[aria-label="Choose an action for PR 7"]'), 'The PR page did not open')
    await click(query('[aria-label="Choose an action for PR 7"]'))
    // Opening the menu never lands the keyboard on a destructive choice, and Close pull request sits last and apart.
    const menuItems = [...document.querySelectorAll('[role=menuitem]')], closeItem = menuItems.find(node => text(node.querySelector('strong')) === 'Close pull request')
    ensure(document.activeElement?.getAttribute('role') === 'menuitem' && !document.activeElement.hasAttribute('data-danger'), 'The Actions menu put its first focus on: ' + text(document.activeElement))
    ensure(!closeItem || (menuItems.at(-1) === closeItem && closeItem.closest('.co-agent-menu-apart')), 'Close pull request is not last and apart')
    checks.push({ name: 'the Actions menu never starts its focus on a destructive choice', status: 'pass' })
    await click([...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === 'Review'))
    await until(() => review(), 'Review window did not open')
    await captureShot('review-window')
    // The Agent list opens inside the window, which grows to show several models; the rest scroll inside the list.
    if (query('.co-agent-trigger')) { await click(query('.co-agent-trigger')); await captureShot('review-window-agent-list'); await click(query('.co-agent-trigger')) }
    // The lock (green) or globe (amber) takes its colour from --seen: a quiet button's own colour must not win over it.
    // Where the window asks who sees the result, that answer says what reaches GitHub and there is no lock or globe.
    // Any other window keeps it, and it takes its colour from --seen: a quiet button's own colour must not win over it.
    const seen = review().querySelector('.co-rw-seen'), seenButton = seen?.querySelector('.co-rw-seen-btn')
    const choosesWho = !!review().querySelector('.co-rw-choice')
    ensure(choosesWho !== !!seenButton, 'The review window must say what reaches GitHub exactly once: by the who-sees choice or by the lock or globe')
    if (seenButton) {
      seenButton.style.transition = 'none'
      seen.style.setProperty('--seen', 'rgb(1, 2, 3)')
      ensure(getComputedStyle(seenButton).color === 'rgb(1, 2, 3)', 'The lock or globe lost its colour: ' + getComputedStyle(seenButton).color)
      seen.style.removeProperty('--seen')
    }
    checks.push({ name: 'the review window says what reaches GitHub exactly once', status: 'pass' })
    const start = () => [...review().querySelectorAll('button')].find(node => text(node).startsWith('Start'))
    await until(() => start() && !start().disabled, 'The review window never offered Start')
    await click(start())
    await until(() => reviewRuns.length === 1, 'The review did not start')
    // The PR page itself knows the run, so the missing frame below is the Desk's, not the fixture's.
    await until(() => query('.co-frame[data-frame="reviewing"]'), 'The PR page did not frame the review it started')
    // The Desk is told at once, before the owner leaves the page: here only onRunsChanged reads the run list again.
    const started = calls.requests.findIndex(call => call.method === 'POST' && call.url.endsWith('/review-runs'))
    await until(() => calls.requests.slice(started + 1).some(isRunsRead), 'Starting the review did not make the Desk re-read its review runs')
    await click(query('.co-desk-back'))
    await until(() => query('.co-desk-envelopes'), 'Back did not return to the Desk')
    await until(() => deskFrame('Contribution 7') === 'reviewing', 'The Desk row has no review frame after Back: ' + deskFrame('Contribution 7'))
    // A Desk row at work wears the same wave of light, drawn from its own icon and never as a ring inside the row.
    const deskFrameNode = [...document.querySelectorAll('.co-frame')].find(node => text(node).includes('Contribution 7'))
    ensure(deskFrameNode.querySelector('.co-ripple') && !deskFrameNode.querySelector('.co-frame-svg'), 'The Desk row at work showed no wave of light, or still drew a ring')
    await captureShot('working-desk-row')
    checks.push({ name: 'a review started on a PR page leaves its Desk row framed once the owner is back', status: 'pass' })
    // A review stopped elsewhere (a chat, another device) shows when the frame is shown again.
    reviewRuns[0].execution_state = 'stopped'
    shownAgain()
    await until(() => deskFrame('Contribution 7') === 'idle', 'The Desk kept the frame of a stopped review after the frame was shown again')
    checks.push({ name: 'a review stopped elsewhere loses its Desk frame when the frame is shown again', status: 'pass' })
    // Leaving a PR page re-reads too. The Desk's 15 s poll cannot be what shows it: this scenario ends well inside the 5 s wait of each step.
    delete reviewRuns[0].execution_state
    shownAgain()
    await until(() => deskFrame('Contribution 7') === 'reviewing', 'The Desk did not frame the review again when the frame was shown again')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('[aria-label="Choose an action for PR 7"]'), 'The PR page did not open again')
    reviewRuns[0].execution_state = 'stopped'
    await click(query('.co-desk-back'))
    await until(() => deskFrame('Contribution 7') === 'idle', 'The Desk kept the frame of a review stopped while its PR page was open')
    checks.push({ name: 'leaving a PR page makes the Desk re-read the review runs', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// The whole app on a fresh page: every control drawn at the compact height (a phone's 38px, or an icon button's 38px width) is tapped a full 44px.
// What a thumb lands on is the browser's answer, so this asks it (elementFromPoint) at the edges of what is drawn and at the edges of the 44px box
// that has to be around it: a neighbour's tap area must not cover a control's face, a border or a box that clips must not cut the area short,
// and a control narrower than 44px needs its width too. Desktop draws 44px, so there the same probes show nothing covers a face.
// The review window over a bulk selection: thirty selected PRs list in the head, and the window keeps its one size,
// so the list scrolls inside the head and Start and Cancel stay on screen and reachable.
window.runBulkReviewWindowChecks = async () => {
  const checks = []
  try {
    const pulls = Array.from({ length: 30 }, (_, index) => ({ number: index + 1, title: 'Neutral change number ' + (index + 1), url: 'https://github.com/team/repo/pull/' + (index + 1),
      headRefOid: 'a'.repeat(40), baseRefName: 'main', baseRefOid: 'd'.repeat(40), baseRef: { target: { oid: 'b'.repeat(40) } }, repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' },
      author: { login: 'owner' }, assignees: { nodes: [] } }))
    const choice = { mode: 'review', intent: 'review', pulls, options: { post_review: true, propose_verdict: true } }
    const capabilities = { review_fix_merge: true, pr_machine: true, post_review: true, propose_verdict: true }
    createRoot(document.getElementById('root')).render(<div className="co-root"><style>{CSS}</style><ReviewDialog onClose={() => {}}>
      <ReviewConfirmation choice={choice} capabilities={capabilities} onConfirm={() => {}} onCancel={() => {}} onModeChange={() => {}} onOptionsChange={() => {}} />
    </ReviewDialog></div>)
    await until(() => review(), 'The review window did not open')
    await captureShot('bulk-review-window')
    const dialog = query('.co-dialog').getBoundingClientRect(), list = query('.co-rw-head .co-rw-list')
    const inside = node => { const box = node.getBoundingClientRect(); return box.top >= dialog.top - 1 && box.bottom <= dialog.bottom + 1 }
    const start = [...review().querySelectorAll('.co-rw-actions .co-btn-primary')][0], cancel = cancelButton(review())
    ensure(start && cancel && inside(start) && inside(cancel), 'Start or Cancel is clipped by the window: dialog ' + Math.round(dialog.top) + ' to ' + Math.round(dialog.bottom) + ', Start ' + Math.round(start?.getBoundingClientRect().bottom))
    const head = query('.co-rw-head').getBoundingClientRect()
    ensure(head.height < dialog.height / 2, 'The head of ' + pulls.length + ' PRs takes ' + Math.round(head.height) + ' of the window\'s ' + Math.round(dialog.height) + 'px')
    ensure(list && list.scrollHeight > list.clientHeight && getComputedStyle(list).overflowY === 'auto', 'The PR list does not scroll inside the head')
    ensure(inside(query('.co-rw-body')) && query('.co-rw-body').getBoundingClientRect().height > 80, 'The settings area is squeezed out of the window')
    list.scrollTop = list.scrollHeight
    ensure(list.scrollTop > 0 && inside(start), 'Scrolling the PR list moved the window\'s buttons off screen')
    checks.push({ name: 'a bulk review window keeps Start and Cancel on screen and scrolls its PR list', status: 'pass' })
    return { status: 'pass', checks }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('#root')).slice(0, 1000) }
  }
}

// The Post window opens before Möbius has said what would be posted: it stays the same window, open where it is, when the text or a refusal arrives.
window.runPostWindowChecks = async () => {
  const checks = [], direct = window.fetch
  const root = createRoot(document.getElementById('root'))
  const pr = { number: 7, title: 'A change', headRefOid: HEAD, repository: { nameWithOwner: 'owner/project' }, author: { login: 'teammate' } }
  const item = { repo: 'owner/project', number: 7, head_sha: HEAD }
  try {
    for (const [name, answer, shows] of [
      ['the text', () => Response.json({ body: 'Three problems in this path.', preview_sha256: 'f'.repeat(64), head_sha: HEAD }), 'Three problems in this path.'],
      ['a refusal', () => Response.json({ detail: 'The pull request changed.' }, { status: 409 }), 'The pull request changed.'],
    ]) {
      let release
      window.fetch = () => new Promise(resolve => { release = () => resolve(answer()) })
      root.render(<div className="co-root" key={name}><style>{CSS}</style><PostFindings pr={pr} run={{ id: 'run-1' }} item={item} token="t" appId={1} onClose={() => {}} onDone={() => {}} /></div>)
      await until(() => release && text(review()).includes('Reading what it would post'), 'The Post window did not open')
      const window_ = query('.co-dialog')
      let closed = 0
      window_.addEventListener('close', () => { closed += 1 })
      release()
      await until(() => text(review()).includes(shows), 'The Post window never showed ' + name + ': ' + text(review()))
      ensure(query('.co-dialog') === window_ && window_.open && !closed, 'The Post window closed and opened again when ' + name + ' arrived')
      checks.push({ name: 'the Post window stays open while ' + name + ' arrives', status: 'pass' })
    }
    return { status: 'pass', checks }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('#root')).slice(0, 1000) }
  } finally { window.fetch = direct }
}

// A prompt typed as the owner types it: the text box's own setter, then its input event.
async function typePrompt(value) {
  const box = query('.co-prompt-settings textarea')
  box.focus()
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, value)
  box.dispatchEvent(new Event('input', { bubbles: true }))
  await frame(); await frame()
}

window.runSettingsSavingChecks = async () => {
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const panel = () => query('.co-settings-workspace'), box = () => query('.co-prompt-settings textarea')
  const save = () => query('.co-prompt-foot .co-prompt-save'), question = () => query('.co-settings-unsaved')
  const off = node => node.getAttribute('aria-disabled') === 'true'
  const said = () => text(query('.co-prompt-settings > [role=status]'))
  const failure = () => text(query('.co-prompt-foot [role=alert]'))
  const stored = () => values.get('review-workflow.json')
  const open = async () => { await click(settingsButton()); await until(() => box(), 'Settings did not show its prompt editor') }
  const direct = window.mobius.storage.durableWrite
  // The next saves of the prompts (promptSaves) or of another file (writes) are answered by the scenario instead of being saved.
  const promptSaves = answer => { window.answerPromptSave = answer }
  const writes = (file, answer) => { window.mobius.storage.durableWrite = (key, ...rest) => (key === file ? answer(key, ...rest) : direct(key, ...rest)) }
  const refused = async () => { throw new Error('fixture refusal') }
  const read = window.mobius.storage.getWithVersion
  const unreadable = on => { window.mobius.storage.getWithVersion = on ? async key => { if (key === 'review-workflow.json') throw new Error('fixture: no answer'); return read(key) } : read }
  // Neither the window nor the Save button changes size, whatever the button says.
  const place = () => [query('.co-dialog'), save()].map(node => node.offsetWidth + 'x' + node.offsetHeight).join(' ')
  try {
    values.delete('review-workflow.json')
    window.fullAppAutopilot = true
    await mountDeskApp()
    await until(() => query('.co-desk-row') && settingsButton(), 'The app did not open')
    const opener = settingsButton()
    opener.focus()
    await open()
    const still = place()
    ensure(off(save()) && off(button('Reset', panel())), 'With nothing typed, Save or Reset is on')
    pass('with nothing to save, Save and Reset are off')

    await typePrompt('My review')
    ensure(!off(save()) && text(save()) === 'Save' && place() === still, 'Typing did not turn Save on in its place: ' + place() + ' was ' + still)
    const tabs = [...document.querySelectorAll('.co-prompt-choices button')].map(text)
    ensure(tabs.join('|') === 'Review (not saved)|Fix|Merge', 'The tabs do not say which prompt is not saved: ' + tabs.join('|'))
    let release
    promptSaves(async save => { await new Promise(resolve => { release = resolve }); return save() })
    save().focus()
    await click(save())
    ensure(text(save()) === 'Saving…' && off(save()) && document.activeElement === save() && place() === still, 'Saving… moved something or dropped the focus: ' + place())
    await captureShot('settings-saving')
    await typePrompt('My review, and more')
    release()
    await until(() => text(save()) === 'Save', 'The save did not settle')
    ensure(!off(save()) && said() === '' && stored().review_prompt === 'My review', 'Text typed while the save ran was called saved')
    pass('text typed while a save runs is not called saved, and Save comes back on for it')

    promptSaves(null)
    await click(save())
    await until(() => text(save()) === 'Saved', 'The button did not say Saved')
    ensure(off(save()) && said() === 'Saved' && !query('.co-prompt-dot') && place() === still && stored().review_prompt === 'My review, and more', 'Saved is not said right: ' + place() + ' was ' + still)
    await captureShot('settings-saved')
    pass('the button says Save, Saving… and Saved in one place, and the window keeps its size')

    promptSaves(refused)
    await typePrompt('Kept text')
    await click(save())
    await until(() => failure(), 'A failed save said nothing')
    const line = query('.co-prompt-foot [role=alert]').getBoundingClientRect(), beside = save().getBoundingClientRect()
    ensure(failure() === 'Couldn’t save. Your text is still here.' && box().value === 'Kept text' && !off(save()), 'A failed save lost the text or Save: ' + failure())
    ensure(line.right <= beside.left && line.top < beside.bottom && line.bottom > beside.top && place() === still, 'The reason is not on the line of the buttons')
    await captureShot('settings-save-failed')
    pass('a failed save keeps the text, says so beside the buttons and leaves Save on')

    promptSaves(null)
    await direct('review-workflow.json', { review_prompt: 'Their text' }, { ifMatch: versions.get('review-workflow.json') })
    await click(save())
    await until(() => failure().includes('changed elsewhere'), 'A change elsewhere was not said: ' + failure())
    ensure(box().value === 'Kept text' && stored().review_prompt === 'Their text' && !off(save()), 'A change elsewhere cost one of the two texts')
    // The window now also holds the notification switches, so Save may sit at the edge of its scroll: brought into view, as the owner scrolls to it.
    save().scrollIntoView({ block: 'nearest' }); await frame()
    ensure(tapsFull(save()), 'Save is not in reach beside the longer note')
    await click(button('Use the newer text', panel()))
    ensure(box().value === 'Their text' && off(save()) && document.activeElement === box(), 'The newer text did not come in when it was asked for, or the focus was dropped')
    pass('a prompt that changed elsewhere is said, and only the owner’s choice puts it over their text')

    promptSaves(refused)
    window.mobius.online = false
    await typePrompt('Typed offline')
    await click(save())
    await until(() => failure(), 'A save made offline said nothing')
    ensure(failure() === 'You’re offline, so this was not saved. Your text is still here.' && !off(save()), 'Offline is not said: ' + failure())
    ensure(tapsFull(save()) && place() === still, 'The longer note moved Save away or changed the window')
    await captureShot('settings-offline')
    window.mobius.online = true
    pass('offline is said, and the text and Save stay')

    // A save that lands while its answer is lost on the way back: the file says how it ended.
    const landsUnheard = async save => { await save(); throw new TypeError('Failed to fetch') }
    promptSaves(landsUnheard)
    await click(save())
    await until(() => text(save()) === 'Saved', 'A save that had landed was not said to be saved: ' + failure())
    ensure(!failure() && box().value === 'Typed offline' && stored().review_prompt === 'Typed offline', 'A lost answer cost the text')
    await click(button('Close settings', panel()))
    ensure(!query('dialog[open]'), 'Closing asked about text that is saved')
    await open()
    pass('a save whose answer was lost is Saved when the file holds it, and closing asks nothing')

    // The file cannot be read afterwards either.
    const doubt = 'Couldn’t confirm the save. It may have gone through. Your text is still here.'
    unreadable(true)
    await typePrompt('In doubt')
    save().scrollIntoView({ block: 'nearest' }) // opened afresh on a phone, the buttons start below the fold
    await click(save())
    await until(() => failure(), 'A save that could not be confirmed said nothing')
    ensure(failure() === doubt && box().value === 'In doubt' && !off(save()) && tapsFull(save()) && place() === still, 'A save in doubt is not said right: ' + failure())
    await captureShot('settings-unconfirmed')
    await click(button('Close settings', panel()))
    ensure(text(question()).startsWith('Couldn’t confirm the last save. It may have gone through, and Discard does not undo it.'), 'The question lets Discard sound like an undo: ' + text(question()))
    await captureShot('settings-unconfirmed-closing')
    unreadable(false)
    await click(button('Discard', question()))
    await open()
    ensure(box().value === 'In doubt' && stored().review_prompt === 'In doubt' && off(save()), 'After Discard, Settings does not show what is saved')
    pass('a save that could not be confirmed says so, and Discard is not offered as an undo')

    unreadable(true)
    await typePrompt('In doubt again')
    await click(save())
    await until(() => failure() === doubt, 'The second save in doubt said something else: ' + failure())
    unreadable(false)
    promptSaves(null)
    await typePrompt('In doubt again, and more')
    await click(save())
    await until(() => text(save()) === 'Saved' || failure().includes('elsewhere'), 'The next save did not settle: ' + failure())
    ensure(!failure() && stored().review_prompt === 'In doubt again, and more', 'His own earlier save was taken for a change elsewhere: ' + failure())
    pass('text typed after a save in doubt goes over it, and is never called a change made elsewhere')

    // The old text put back over a save in doubt, and saved from the closing question: the window waits for that answer.
    promptSaves(landsUnheard)
    unreadable(true)
    await typePrompt('Doubted, then dropped')
    await click(save())
    await until(() => failure() === doubt, 'The save was not in doubt: ' + failure())
    unreadable(false)
    await typePrompt('In doubt again, and more')
    let answer
    promptSaves(() => new Promise((_, reject) => { answer = reject }))
    await click(button('Close settings', panel()))
    await click(button('Save', question()))
    await until(() => answer, 'Save in the question sent nothing')
    await frame()
    ensure(query('dialog[open]') && question(), 'The window closed before the save had an answer')
    answer(Object.assign(new Error('Refused'), { status: 500 }))
    await until(() => text(question()).includes('Couldn’t confirm the last save'), 'A refused save said nothing: ' + text(question()))
    promptSaves(null)
    await click(button('Save', question()))
    await until(() => !query('dialog[open]'), 'The window did not close once the old text was saved')
    ensure(stored().review_prompt === 'In doubt again, and more', 'The old text is not what is saved: ' + stored().review_prompt)
    await open()
    pass('old text put back over a save in doubt keeps the window open until it is saved')

    // Each notification switch is saved by itself, onto the settings as the file holds them now.
    const news = label => [...document.querySelectorAll('.co-settings-news label')].find(line => text(line) === label)?.querySelector('[role=switch]')
    const alerts = () => values.get('settings.json')?.news_alerts || {}
    const elsewhere = values.get('settings.json') || {}
    await direct('settings.json', { ...elsewhere, news_alerts: { approved: false } }, versions.has('settings.json') ? { ifMatch: versions.get('settings.json') } : { ifNoneMatch: true })
    await click(news('My PR is ready to merge'))
    await until(() => alerts().ready_to_merge === false, 'The switch was not saved: ' + JSON.stringify(alerts()))
    ensure(alerts().approved === false, 'One switch put back another one that was switched off elsewhere')
    writes('settings.json', refused)
    await click(news('Someone asks for my review'))
    await until(() => query('.co-settings-news [role=alert]'), 'A switch that was not saved said nothing')
    window.mobius.storage.durableWrite = direct
    await click(news('Someone asks for changes on my PR'))
    await until(() => alerts().changes_requested === false, 'The next switch was not saved')
    ensure(news('Someone asks for my review').checked && alerts().review_requested !== false && query('.co-settings-news [role=alert]'), 'A switch that was not saved reads as saved after the next one')
    pass('a notification switch saves only itself, and one that failed goes back and says so whatever the next one does')

    await direct('review-workflow.json', { ...stored(), merge_prompt: 'Their merge' }, { ifMatch: versions.get('review-workflow.json') })
    await typePrompt('Mine, over another prompt of theirs')
    await click(save())
    await until(() => failure(), 'A change to another prompt was not said')
    ensure(failure() === 'These settings changed elsewhere. Your text is still here.' && box().value === 'Mine, over another prompt of theirs', 'A change to another prompt replaced his text: ' + failure())
    await click(save())
    await until(() => text(save()) === 'Saved', 'Save did not go on after a change to another prompt')
    ensure(stored().merge_prompt === 'Their merge' && stored().review_prompt === 'Mine, over another prompt of theirs', 'One of the two changes was lost')
    pass('a change elsewhere to another prompt never replaces the text he typed')

    await typePrompt('   ')
    await click(save())
    await until(() => text(save()) === 'Saved', 'An empty prompt did not save')
    ensure(box().value === 'Review fixture' && !('review_prompt' in stored()), 'An empty prompt is not shown as the built-in one its runs use: ' + box().value)
    pass('an emptied prompt is saved, and shown, as the built-in one')

    await typePrompt('Do not lose this')
    await click(button('Close settings', panel()))
    ensure(question() && document.querySelectorAll('dialog[open]').length === 1 && place() === still, 'Closing over unsaved text did not ask in the same window')
    ensure(text(question()).startsWith('The Review prompt is not saved.') && document.activeElement === button('Keep editing', question()), 'The question does not start on Keep editing')
    await captureShot('settings-asks-on-close')
    await click(button('Keep editing', question()))
    ensure(!question() && box().value === 'Do not lose this' && document.activeElement === box(), 'Keep editing did not go back to the text')
    // Asked again and again with nothing pressed in between, the browser closes the window itself: it must come back with its text.
    for (const asks of [true, false, true, false, true]) {
      await nativeEscape()
      await until(() => !!question() === asks && query('dialog[open]') && document.activeElement === (asks ? button('Keep editing', question()) : box()), 'Escape lost the window, the question or the focus')
    }
    ensure(box().value === 'Do not lose this', 'Escape lost the text')
    await click(button('Keep editing', question()))
    const card = query('.co-dialog').getBoundingClientRect()
    await nativeTap(card.left + card.width / 2, card.top / 2)
    await until(() => question(), 'A press outside did not ask')
    pass('the X, Escape and a press outside ask first, inside the window, and Keep editing goes back to the text')

    promptSaves(refused)
    await click(question().querySelector('.co-prompt-save'))
    await until(() => text(question()).startsWith('Couldn’t save.'), 'A save that failed from the question said nothing')
    promptSaves(null)
    await click(question().querySelector('.co-prompt-save'))
    await until(() => !query('dialog[open]'), 'Saving from the question did not close the window')
    ensure(stored().review_prompt === 'Do not lose this' && document.activeElement === opener, 'Save from the question did not save, or the focus did not return to Settings')
    await open()
    await typePrompt('Dropped')
    await click(button('Close settings', panel()))
    await click(button('Discard', question()))
    ensure(!query('dialog[open]') && stored().review_prompt === 'Do not lose this', 'Discard did not close, or saved the text')
    await open()
    ensure(box().value === 'Do not lose this' && off(save()), 'The saved text did not come back')
    pass('Save and Discard each close the window, and only Save saves')

    promptSaves(async save => { await new Promise(resolve => { release = resolve }); return save() })
    await typePrompt('Saved on the way out')
    await click(save())
    await click(button('Close settings', panel()))
    ensure(question() && button('Discard', question()).disabled, 'Closing during a save did not wait, or offered to drop text that is being written')
    release()
    await until(() => !query('dialog[open]'), 'The window did not close once the text was saved')
    ensure(stored().review_prompt === 'Saved on the way out', 'The save that was running was lost')
    promptSaves(null)
    await open()
    pass('closed during a save, the window waits for it and then goes')

    await typePrompt('x'.repeat(16400))
    await click(button('Close settings', panel()))
    ensure(text(question()).startsWith('The Review prompt is too long to save.') && off(question().querySelector('.co-prompt-save')), 'The question does not say why Save is off')
    await click(button('Discard', question()))
    await open()
    pass('closed over a prompt that is too long, the question says why Save is off')

    writes('settings.json', refused)
    const under = name => [...panel().querySelectorAll('.co-set-failed')].map(text).find(words => words.includes(name))
    await click(query('.co-settings-account .co-switch'))
    await until(() => under('It is still on.'), 'The switch that did not save says nothing')
    ensure(query('.co-settings-account .co-switch').checked, 'The switch did not go back')
    await captureShot('settings-switch-failed')
    await click([...panel().querySelectorAll('[role=radio]')].find(node => text(node) === 'Draft'))
    await until(() => under('New PRs still start as Ready.'), 'The stage that did not save says nothing')
    // Two presses before either is answered: the control goes back to what is saved, not to the first press.
    const stages = [...panel().querySelectorAll('[role=radio]')]
    stages.find(node => text(node) === 'Draft').click(); stages.find(node => text(node) === 'Ready').click()
    stages.find(node => text(node) === 'Draft').click(); stages.find(node => text(node) === 'Draft').click()
    await until(() => under('New PRs still start as'), 'Quick presses that did not save say nothing')
    ensure(under('New PRs still start as Ready.') && panel().querySelector('[role=radio][aria-checked=true]').textContent === 'Ready', 'Quick presses ended on a value that was never saved: ' + under('New PRs'))
    await click(panel().querySelector('.co-agent-trigger'))
    await until(() => panel().querySelectorAll('.co-model-row').length > 1, 'The agent list did not open')
    await click(panel().querySelectorAll('.co-model-row')[1])
    await until(() => under('The agent is still the one shown.'), 'The agent that did not save says nothing')
    ensure(!query('main [role=alert]'), 'The page behind the window says it too: ' + text(query('main [role=alert]')))
    window.mobius.storage.durableWrite = direct
    await click(query('.co-settings-account .co-switch'))
    await until(() => !under('It is still') && values.get('settings.json')?.autopilot_default === false, 'A save that worked did not take the note away')
    await click(button('Close settings', panel()))
    ensure(!query('main [role=alert]'), 'The note moved to the page')
    pass('a setting that did not save says so under itself, and nothing is left on the page behind')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('.co-dialog') || query('main')).slice(0, 3000), forbidden: calls.forbidden }
  } finally { promptSaves(null); unreadable(false); window.mobius.storage.durableWrite = direct; window.mobius.online = true; window.fullAppAutopilot = false }
}

window.runTapBoxChecks = async () => {
  const checks = []
  const TAP = fullTap()
  const INTERACTIVE = 'button, a[href], summary, [role=button], [role=tab], [role=menuitem], select'
  const name = node => text(node) || node.getAttribute('aria-label') || node.className || node.tagName
  const problems = []
  // A button (.co-btn) and a filter are drawn 32px tall at their own width (owner's choice, 2026-12-29); on a coarse pointer it is
  // tapped 44 tall, and an icon button 44 wide too (button-theme.js). A mouse needs no more than what is drawn.
  const coarse = matchMedia('(any-pointer: coarse)').matches
  const isButton = node => node.matches('.co-btn, .co-pr-filters button')
  // Icon-only: the icon buttons, and the PR page's named buttons where they show no word (a pointer that hovers).
  const isIcon = node => node.matches('.co-btn-icon') || node.matches('.co-pr-detail-actions .co-tip') && node.getBoundingClientRect().width < tapOf(node)
  const compactControls = (scope, drawn) => [...scope.querySelectorAll(INTERACTIVE)].filter(node => {
    const box = node.getBoundingClientRect()
    // An inert control (the opening frame's) cannot be tapped at all, so it has no tap box to prove.
    return box.width && box.height && !node.closest('[inert]') && (Math.round(box.height) === drawn || isButton(node))
  })
  // A picture of the tap boxes: each compact control's 44px box drawn over the screen for the one capture (the PR's before and after pictures).
  const shoot = async (name, scope = document) => {
    const drawn = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--co-control-height'))
    const overlays = compactControls(scope, drawn).map(node => {
      const box = node.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2
      const width = isIcon(node) ? Math.max(box.width, tapOf(node)) : box.width, height = Math.max(box.height, tapOf(node))
      const overlay = document.createElement('div')
      overlay.style.cssText = 'position:fixed;pointer-events:none;z-index:99999;box-sizing:border-box;border:1px solid rgba(220,40,40,.9);background:rgba(220,40,40,.14);left:' + (cx - width / 2) + 'px;top:' + (cy - height / 2) + 'px;width:' + width + 'px;height:' + height + 'px'
      document.body.append(overlay)
      return overlay
    })
    await captureShot(name)
    overlays.forEach(overlay => overlay.remove())
  }
  // scope is the window on top when one covers the page: what is behind it cannot be tapped.
  const tapBoxes = (label, scope = document) => {
    const drawn = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--co-control-height'))
    ensure(drawn > 0, 'The control height token is not readable')
    const controls = compactControls(scope, drawn)
    ensure(controls.length > 0, 'No button and no control drawn ' + drawn + 'px tall on ' + label + ': the check would prove nothing')
    // A screen with buttons must probe them: they are the controls drawn shorter than a tap.
    const buttons = controls.filter(isButton)
    for (const node of controls) {
      node.scrollIntoView({ block: 'center', inline: 'center' })
      const box = node.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2
      // A control drawn short is tapped a full 44px tall. An icon button is tapped 44px wide too; a text button keeps the width its words
      // give it, as it does on a desktop.
      const width = isIcon(node) ? Math.max(box.width, tapOf(node)) : box.width, height = Math.max(box.height, tapOf(node))
      const probes = {
        'the top of what is drawn': [cx, box.top + 1], 'the bottom of what is drawn': [cx, box.bottom - 1],
        'the left of what is drawn': [box.left + 1, cy], 'the right of what is drawn': [box.right - 1, cy],
        'the top of its tap box': [cx, cy - height / 2 + 1], 'the bottom of its tap box': [cx, cy + height / 2 - 1],
        'the left of its tap box': [cx - width / 2 + 1, cy], 'the right of its tap box': [cx + width / 2 - 1, cy],
      }
      for (const [where, [x, y]] of Object.entries(probes)) {
        const hit = document.elementFromPoint(x, y), owner = hit && hit.closest(INTERACTIVE)
        if (hit && (hit === node || node.contains(hit))) continue
        problems.push(label + ': a tap at ' + where + ' of "' + name(node) + '" (' + Math.round(box.width) + 'x' + Math.round(box.height) + ') lands on ' +
          (hit ? '"' + name(owner || hit) + '"' + (owner ? ' at ' + [owner.getBoundingClientRect().y, owner.getBoundingClientRect().height].map(Math.round) : '') : 'nothing'))
      }
    }
    checks.push({ name: 'on ' + label + ', every compact control (' + controls.length + ', ' + buttons.length + ' of them buttons' + (coarse ? ', on a coarse pointer' : '') + ') was probed for a full tap and for a face no neighbour covers', status: 'pass' })
  }
  try {
    reviewRuns.length = 0
    // Windows slide and scale in; this harness never advances that, and a scaled box is not the box that is being measured.
    const still = document.createElement('style')
    still.textContent = '*,*::before,*::after { animation: none !important; transition: none !important; }'
    document.head.append(still)
    window.deskRecords = [prepared] // a saved prepared PR, so the project has a Prepared PRs tab and a page to open
    await mountDeskApp()
    await until(() => query('.co-desk-row'), 'The Desk did not list the review request')
    const phone = getComputedStyle(query('.co-desk-chips')).display !== 'none'
    // A view of the Desk: a phone's tab row holds the four views, a desktop's side menu holds three of them as rows.
    const goTo = async (word, ready) => {
      await click([...document.querySelectorAll(phone ? '.co-desk-seg button' : '.co-rail-item')].find(node => (node.getAttribute('aria-label') || text(node)).startsWith(word)), 'No ' + word + ' view')
      await until(ready, 'The ' + word + ' view did not open')
    }
    tapBoxes('the Inbox')
    await shoot('tap-boxes-desk')
    await goTo('Pull requests', () => query('.co-pr-filters'))
    tapBoxes('Pull requests')
    await shoot('tap-boxes-my-prs')
    await goTo('Activity', () => query('.co-pr-filters'))
    tapBoxes('Activity')
    if (phone) {
      // The Repos tab of the bar.
      ensure(reposTab(), 'The Desk has no Repos tab')
      await click(reposTab())
    } else await click(button(NAMES.openDirectory, query('.co-rail')), 'The rail has no way to the full directory')
    await until(() => query('.co-directory-add'), 'The All repositories list did not open')
    tapBoxes('the All repositories list')
    await click(query('.co-source-row'))
    await until(() => document.querySelectorAll('.co-pr-row').length >= 1, 'The project did not open')
    tapBoxes('a repository page')
    // A prepared PR's page (owner's choice, 2026-11-23): its Back link and tabs take a full 44px tap like any control.
    const tab = word => [...document.querySelectorAll('[role=tab]')].find(node => text(node).startsWith(word))
    await click(tab('Prepared PRs'), 'The project has no Prepared PRs tab')
    await click(query('.co-prepared-tab .co-run-quiet-row'), 'The Prepared PRs tab lists no row')
    await until(() => query('.co-task-page .co-gh-pr-title'), 'The prepared PR did not open as a page')
    tapBoxes('a prepared PR page', query('.co-task-page'))
    await click(query('.co-task-back'))
    await click(tab('All PRs'))
    await until(() => document.querySelectorAll('.co-pr-row').length >= 1, 'The PR list did not come back')
    // A selected PR brings the bar with Clear selection, an icon button beside Assign and Actions.
    await click(query('input[aria-label="Select owner/project #7"]'))
    await until(() => query('.co-pr-box-head [aria-label="Clear selection"]'), 'Selecting a PR did not offer Clear selection')
    tapBoxes('a selection')
    await click(query('.co-pr-box-head [aria-label="Clear selection"]'))
    await click(query('.co-pr-open'))
    await until(() => query('.co-detail-tabs'), 'The PR page did not open')
    tapBoxes('a PR page')
    // The Commits tab: a commit with a message has a chevron beside its GitHub icon, one without keeps the chevron's place empty.
    const tapCommit = (oid, messageBody) => ({ commit: { oid: oid.repeat(40), abbreviatedOid: oid.repeat(7), url: 'https://github.com/owner/project/commit/' + oid.repeat(40), messageHeadline: 'Commit ' + oid, messageBody, committedDate: '2026-09-07T12:30:00Z',
      authors: { nodes: [{ name: 'octocat', user: { login: 'octocat' } }] }, statusCheckRollup: null } })
    window.pullCommits = { totalCount: 2, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [tapCommit('1', 'Why it changed.'), tapCommit('2', '')] }
    window.commitFiles = { ['1'.repeat(40)]: { sha: '1'.repeat(40), files: ['a.js', 'b.js'].map(filename => ({ filename, status: 'modified', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+x' })), stats: { additions: 2, deletions: 0 } } }
    await click(detailTab('Commits'))
    await until(() => document.querySelectorAll('.co-commit').length === 2, 'The commits did not list')
    tapBoxes('the Commits tab', query('.co-commits'))
    const icons = [...document.querySelectorAll('.co-commit-side a')].map(node => node.getBoundingClientRect().x)
    ensure(icons[0] === icons[1], 'The GitHub icons do not line up: ' + icons.join())
    await shoot('tap-boxes-commits', query('.co-commits'))
    await click(query('.co-commit-title'))
    await until(() => query('.co-commit-open') && query('.co-pull-files'), 'The commit did not open')
    tapBoxes('an opened commit', query('.co-pr-detail-body'))
    await shoot('tap-boxes-commit-opened', query('.co-pr-detail-body'))
    // The review window: its lock and its close are two icon buttons side by side.
    await click(query('[aria-label^="Choose an action for PR"]'))
    await click([...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === 'Review'))
    await until(() => review(), 'The review window did not open')
    tapBoxes('the review window', review())
    await shoot('tap-boxes-review-window', review())
    await closeReview()
    await until(() => !review(), 'The review window did not close')
    await click(settingsButton())
    await until(() => query('[aria-label="Close settings"]'), 'Settings did not open')
    tapBoxes('Settings', query('.co-settings-workspace'))
    // Every screen is probed before anything fails, so one run lists every miss.
    ensure(problems.length === 0, problems.length + ' taps miss:\n' + problems.join('\n'))
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// Reading a PR page. A picture that is a file in the repository shows as a picture, read through the read-only GitHub route and
// shown from a data: address; every other picture stays a labelled tile that links out, and the page never asks another host for
// an image (the harness blocks the network and fails the scenario on any request). A failed check says why. One commit opens its own
// diff in the same viewer as Files changed. The page grows with the pane. A saved escalation shows with its reason and Continue following,
// and the strip under the Review tab says whose next steps it shows.
async function fixturePicture(width, height, color) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height
  const context = canvas.getContext('2d'); context.fillStyle = color; context.fillRect(0, 0, width, height)
  context.fillStyle = '#fff'; context.fillRect(24, 24, width / 2, height / 3)
  const base64 = canvas.toDataURL('image/png').split(',')[1]
  return Uint8Array.from(atob(base64), letter => letter.charCodeAt(0))
}
window.runPullReadingChecks = async () => {
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const tab = name => detailTab(name)
  const rawPicture = path => 'https://raw.githubusercontent.com/owner/project/' + HEAD + '/' + path
  const readsOf = part => calls.requests.filter(call => call.url.includes(part))
  const escalation = { ...prepared, id: 'escalated-record', title: 'Escalated change', summary: 'Escalated change', status: 'open', number: 7, url: 'https://github.com/owner/project/pull/7', needs_attention: true,
    attention: { type: 'human_required', key: 'human_required:1', title: 'Needs your input', message: 'A reviewer raised a trade-off that needs a maintainer decision.', detected_at: '2026-09-07T13:30:00Z' }, autopilot: { enabled: true, state: 'blocked', rounds_used: 2 } }
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    window.repoFiles = { 'screenshots/before.png': await fixturePicture(480, 300, '#2454cc'), 'screenshots/later.png': await fixturePicture(300, 200, '#0a7a4b') }
    window.pullBody = () => ['Before and after.', '', '![before screen](' + rawPicture('screenshots/before.png') + ')', '', '![build badge](https://img.shields.io/badge/build-passing-green.svg)', '',
      '![sneaky](//evil.example/pixel.png)', '', '![gone](' + rawPicture('screenshots/missing.png') + ')', '', '![vector](' + rawPicture('screenshots/logo.svg') + ')'].join('\n')
    // The text may carry the app's own picture markup and the other ways to name a picture: none of it may act like the real thing.
    const forgedPicture = '<img src="data:image/png;base64,iVBORw0KGgo=" alt="forged">'
    const forgedMarkup = ['<a class="co-md-photo" href="https://evil.example/open">' + forgedPicture + '</a>', '<button class="CO-MD-photo" data-source="javascript:void(0)">forged button</button>',
      '<a class="co-md-image" href="' + rawPicture('screenshots/forged.png') + '">forged tile</a>', '<picture><source srcset="https://evil.example/s.png">' + forgedPicture + '</picture>',
      '<span style="background:url(https://evil.example/b.png)">styled</span>', '<style>p{background:url(https://evil.example/c.png)}</style>', '<input type="image" src="https://evil.example/f.png">']
    window.commentBody = [...Array.from({ length: 16 }, (_, index) => 'Line ' + (index + 1) + ' of a long comment.'), '![after screen](' + rawPicture('screenshots/later.png') + ')', ...forgedMarkup].join('\n\n')
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' } }, records: [escalation] })
    // An own PR waiting on its reviewers is no Inbox row: it is listed under Pull requests.
    await openDeskView('Pull requests')
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    // Where the header and the rail start on a list: a PR page must not move them.
    const leftOf = selector => Math.round(query(selector).getBoundingClientRect().left)
    const listLeft = { header: leftOf('.co-header-main'), view: leftOf('.co-projects-view'), rail: window.innerWidth > 900 ? leftOf('.co-rail') : null }
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-pull-page .co-pr-detail') && !query('.co-pr-detail .co-skel'), 'The PR page did not open')
    ensure(leftOf('.co-header-main') === listLeft.header && leftOf('.co-projects-view') === listLeft.view && (listLeft.rail === null || leftOf('.co-rail') === listLeft.rail),
      'Opening a PR moved the header or the rail: ' + JSON.stringify(listLeft) + ' became ' + JSON.stringify({ header: leftOf('.co-header-main'), view: leftOf('.co-projects-view'), rail: query('.co-rail') ? leftOf('.co-rail') : null }))
    ensure(query('.co-header-main').getBoundingClientRect().left <= query('.co-projects-view').getBoundingClientRect().left + 40, 'The header is not at the left, with the view')
    pass('a PR page opens with the header and the rail where they were')
    // Its facts line says the size, the way to the files.
    const size = query('.co-pull-page .co-size-link')
    ensure(size && text(size) === '+1−01 file' && size.getClientRects().length && size.getAttribute('aria-label') === '1 lines added, 0 removed. See the files', 'The PR page does not say its size: ' + text(size))
    pass('the PR page says its size on its facts line')

    // The page is as wide as the pane: the column of the lists no longer holds it.
    const page = query('.co-page'), view = query('.co-projects-view')
    ensure(view.getBoundingClientRect().width >= page.clientWidth - 1, 'The PR page is only ' + Math.round(view.getBoundingClientRect().width) + 'px of a ' + page.clientWidth + 'px screen')
    ensure(query('.co-header').getBoundingClientRect().width >= page.clientWidth - 1, 'The header stayed in its narrow column over a wide PR page')
    pass('the PR page grows with the pane')

    // A saved escalation: its reason, and Continue following, the existing way on.
    const flag = query('.co-escalation')
    ensure(flag && text(flag).includes('Autopilot stopped on this PR') && text(flag).includes('A reviewer raised a trade-off that needs a maintainer decision.'), 'The escalation was not shown with its reason: ' + text(query('.co-pr-detail')).slice(0, 400))
    await captureShot('pr-page-escalation')
    await click(button('Continue following', flag))
    await until(() => calls.autopilot.length === 1 && query('.co-pr-detail') && !query('.co-pr-detail .co-skel') && !query('.co-escalation'), 'Continue following did not reach the autopilot route, or the card stayed')
    ensure(calls.autopilot[0].enabled === true && calls.autopilot[0].url === '/api/github/contributions/fixture-app/escalated-record/autopilot', 'Continue following sent: ' + JSON.stringify(calls.autopilot))
    pass('a saved escalation shows with its reason and Continue following')

    // Pictures: the description opens unfolded, so the repository picture comes in at once from a data: address.
    await until(() => query('.co-gh-description .co-md-photo img'), 'The repository picture did not show: ' + text(query('.co-gh-description')))
    const photo = query('.co-gh-description .co-md-photo'), image = photo.querySelector('img'), shown = image.getBoundingClientRect()
    ensure(image.getAttribute('src').startsWith('data:image/png;base64,') && image.naturalWidth === 480, 'The picture is not the file from the repository')
    ensure(shown.width <= 480 && shown.width > 240 && photo.getBoundingClientRect().right <= window.innerWidth, 'The picture does not fill its line inside the screen: ' + Math.round(shown.width) + 'x' + Math.round(shown.height))
    const tiles = [...query('.co-gh-description').querySelectorAll('a.co-md-image')]
    ensure(tiles.length === 4 && tiles.every(tile => tile.target === '_blank' && /^Image: /.test(text(tile))), 'The other pictures are not labelled tiles: ' + tiles.map(text).join(' | '))
    ensure(tiles.map(tile => tile.getAttribute('href')).includes('https://img.shields.io/badge/build-passing-green.svg') && tiles.map(tile => tile.getAttribute('href')).includes('//evil.example/pixel.png'), 'A tile lost its link')
    ensure(tiles.every(tile => tile.getBoundingClientRect().height >= 44 && tile.getBoundingClientRect().right <= window.innerWidth), 'A tile is not a tappable box inside the screen')
    const wrongSources = [...document.images].map(node => node.getAttribute('src')).filter(src => !/^(data:image\/|\/(?![/\\]))/.test(src))
    ensure(wrongSources.length === 0, 'The page holds an image another host would serve: ' + wrongSources.join(', '))
    // The description is clamped: bring the last picture into view, whatever the screen size, and it is read, once.
    if (button('Show more', query('.co-gh-description'))) await click(button('Show more', query('.co-gh-description')))
    query('.co-gh-description a.co-md-image[href$="missing.png"]').scrollIntoView({ block: 'center' })
    await until(() => readsOf('/contents/screenshots/missing.png').length === 1, 'The picture brought into view was not read')
    ensure(readsOf('/contents/screenshots/before.png?ref=' + HEAD).length === 1, 'The repository picture was not read once through the route')
    ensure(readsOf('logo.svg').length === 0 && readsOf('shields.io').length === 0 && readsOf('evil.example').length === 0, 'A picture that must stay a link was requested')
    ensure(calls.forbidden.length === 0, 'Unexpected transport: ' + JSON.stringify(calls.forbidden))
    await captureShot('pr-page-pictures', photo)
    pass('a repository picture shows from the read-only route and every other picture stays a labelled tile')

    // Tapping it opens it larger, and Escape or Close gives focus back.
    photo.focus(); await click(photo)
    await until(() => query('dialog.co-picture-viewer[open]'), 'The picture did not open larger')
    const large = query('dialog.co-picture-viewer img').getBoundingClientRect()
    ensure(large.width >= shown.width && large.left >= 0 && large.right <= window.innerWidth, 'The larger picture is not larger: ' + Math.round(large.width) + ' of ' + Math.round(shown.width))
    ensure(query('.co-picture-viewer a[aria-label="Open on GitHub"]'), 'The larger picture has no way out to GitHub')
    await click(button('Close', query('.co-picture-viewer')))
    await until(() => !query('dialog.co-picture-viewer'), 'Close did not close the larger picture')
    ensure(document.activeElement === photo, 'Closing the larger picture did not give focus back')
    pass('a picture opens larger on tap and closes back to where it was')

    // A picture below the fold is not read until it scrolls into view (here: until the long comment is opened).
    ensure(readsOf('screenshots/later.png').length === 0, 'A picture hidden in a folded comment was read already')
    const comment = query('.co-gh-comment[data-comment]')
    await click(button('Show more', comment))
    comment.querySelector('a.co-md-image, .co-md-photo').scrollIntoView({ block: 'center' })
    await until(() => comment.querySelector('.co-md-photo img'), 'The picture in the opened comment did not show')
    ensure(readsOf('screenshots/later.png').length === 1, 'The later picture was read ' + readsOf('screenshots/later.png').length + ' times')
    pass('pictures load only when they come into view')

    // Forged picture markup in the text is plain text: no picture button, no read, no outside picture, and a tap never navigates the frame.
    const forgedLink = [...comment.querySelectorAll('a')].find(link => link.getAttribute('href') === 'https://evil.example/open')
    ensure(comment.querySelectorAll('.co-md-photo').length === 1 && comment.querySelectorAll('[data-source]').length === 1, 'Text passed itself off as a picture button: ' + comment.innerHTML.slice(-900))
    ensure(forgedLink && text(comment).includes('forged button') && !comment.querySelector('.co-markdown').querySelector('source, [srcset], [style], style, input[src]'), 'The forged markup was not made plain: ' + comment.innerHTML.slice(-900))
    ensure(readsOf('forged.png').length === 0, 'A picture tile forged in the text was read')
    const realOpen = window.open, opened = []
    window.open = url => { opened.push(url); return null }
    const tap = target => { const event = new MouseEvent('click', { bubbles: true, cancelable: true }); target.dispatchEvent(event); return event.defaultPrevented }
    const tapped = [tap(forgedLink), tap(button('forged button', comment))]
    window.open = realOpen
    ensure(tapped[0] && opened.join() === 'https://evil.example/open' && !query('dialog.co-picture-viewer'), 'A tap on a forged picture link did not open as an ordinary link: ' + opened.join() + ' ' + tapped)
    ensure(!tapped[1] && !query('dialog.co-picture-viewer'), 'A forged picture button opened the viewer')
    pass('picture markup in the text of a comment is plain: no picture button, no read, no viewer, no navigation')

    // Why a check failed: the failed step and the annotation, with View on GitHub as the way to the log.
    window.failedCheck = true
    window.checkJob = { id: 77, steps: [{ name: 'Set up job', conclusion: 'success' }, { name: 'Run unit tests', conclusion: 'failure' }] }
    window.checkAnnotations = [{ path: 'test/desk.test.mjs', start_line: 41, annotation_level: 'failure', message: 'not ok 412 - desk counts a ready PR once' }]
    await click(tab('Checks'))
    await until(() => query('.co-check-why'), 'The failed check did not say why: ' + text(query('.co-pr-detail-body')))
    const why = query('.co-check-why')
    ensure(text(why).includes('Failed step: Run unit tests') && text(why).includes('test/desk.test.mjs:41') && text(why).includes('not ok 412'), 'The reason read: ' + text(why))
    ensure([...query('.co-pr-detail-body').querySelectorAll('a')].some(link => link.getAttribute('aria-label') === 'View on GitHub: Unit tests' && link.dataset.tip === 'View on GitHub'), 'The check lost View on GitHub')
    ensure(readsOf('/actions/jobs/77').length === 1 && readsOf('/check-runs/77/annotations').length === 1 || readsOf('/annotations').length === 0, 'The failure was not read through the route')
    await captureShot('pr-page-check-why', query('.co-detail-tabs'))
    pass('a failing check shows its failed step and annotation, with View on GitHub')

    // One commit opens its diff in the Files changed viewer; Back returns to its row.
    const SHA_ONE = '1'.repeat(40), SHA_TWO = '2'.repeat(40)
    const commit = (oid, headline, extra = {}) => ({ commit: { oid, abbreviatedOid: oid.slice(0, 7), url: 'https://github.com/owner/project/commit/' + oid, messageHeadline: headline, messageBody: '', committedDate: '2026-09-07T12:30:00Z',
      additions: 3, deletions: 1, changedFilesIfAvailable: 2, authors: { nodes: [{ name: 'octocat', user: { login: 'octocat' } }] }, statusCheckRollup: { state: 'SUCCESS' }, ...extra } })
    window.pullCommits = { totalCount: 2, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [commit(SHA_ONE, 'Add the safe change', { messageBody: 'The old way read every file twice, once for the list and once for its\nsize.\n\n- one read\n- one list\n\nCo-authored-by: Möbius Agent <agent@example.com>' }), commit(SHA_TWO, 'Huge rewrite', { changedFilesIfAvailable: 312, additions: 900, deletions: 20 })] }
    window.commitFiles = {
      [SHA_ONE]: { sha: SHA_ONE, files: [{ filename: 'change.js', status: 'modified', additions: 2, deletions: 1, patch: '@@ -1,2 +1,3 @@\n-old\n+the first commit line\n+another' }], stats: { additions: 2, deletions: 1 } },
      [SHA_TWO]: { sha: SHA_TWO, files: Array.from({ length: 300 }, (_, index) => ({ filename: 'f' + index + '.js', status: 'added', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+x' })), stats: { additions: 300, deletions: 0 } },
    }
    await click(tab('Commits'))
    await until(() => document.querySelectorAll('.co-commit').length === 2, 'The commits did not list')
    const titleOf = oid => query('.co-commit-title[data-commit="' + oid + '"]')
    ensure(text(query('.co-commit-stats')).startsWith('2 files +3') && titleOf(SHA_ONE), 'The commit row shows no size or no title to open it by: ' + text(query('.co-commit')))
    ensure(!button('See changes') && ![...document.querySelectorAll('.co-commit a')].some(link => text(link) === 'View on GitHub'), 'The commit row still carries a See changes or a View on GitHub button')
    ensure([...document.querySelectorAll('.co-commit a')].some(link => link.getAttribute('aria-label') === 'View on GitHub: commit 1111111' && link.dataset.tip === 'View on GitHub' && !text(link)), 'The commit row lost its one GitHub icon')
    await captureShot('pr-page-commits', query('.co-detail-tabs'))
    await commitRowChecks()
    pass('a commit row opens from anywhere on it, its controls stay put when the message opens, and Tab reaches each with a ring')
    const open = titleOf(SHA_ONE); open.focus(); await click(open)
    await until(() => query('.co-commit-open') && query('.co-pr-detail-body .diff-view')?.getClientRects().length, 'The commit did not open its diff on screen: ' + text(query('.co-pr-detail-body')))
    await captureShot('pr-page-commit-diff', query('.co-detail-tabs'))
    ensure(text(query('.co-commit-open')).includes('1111111') && text(query('.co-commit-open')).includes('Add the safe change'), 'The commit head did not name the commit')
    // The short hash is the Copy control and says how it ended. On a phone this is the one place that shows it.
    await click(query('.co-commit-hash'))
    await until(() => ['Copied', 'Couldn\u2019t copy'].includes(text(query('.co-commit-hash [role=status]'))), 'Pressing the hash said nothing about the copy')
    ensure(query('.co-commit-hash').getAttribute('aria-label') === 'Copy hash 1111111', 'The hash button is not named for what it does')
    ensure(!query('.co-commit') && text(query('.co-pr-detail-body .diff-view')).includes('the first commit line') && readsOf('/commits/' + SHA_ONE).length === 1, 'The diff is not the commit\'s own')
    ensure(!text(query('.co-pr-detail-body')).includes('at most 300 files'), 'A small commit claimed to be cut short')
    await click(button('Back to commits'))
    await until(() => document.querySelectorAll('.co-commit').length === 2, 'Back did not return to the commits')
    await until(() => document.activeElement === titleOf(SHA_ONE), 'Back did not return focus to the commit that was open')
    await click(titleOf(SHA_TWO))
    await until(() => text(query('.co-pr-detail-body')).includes('GitHub lists at most 300 files for one commit'), 'A commit of 300 files did not say it may be cut short')
    await click(tab('Commits'))
    await until(() => document.querySelectorAll('.co-commit').length === 2, 'The Commits tab did not return to its list')
    pass('one commit opens its own diff in the Files changed viewer, with a notice when truncated')

    await fileListChecks(tab)
    await fileListRedrawChecks()
    pass('opening a file draws no other diff again, and clearing a filter never takes its field away')
    pass('the files keep their filter and open rows across tabs and filters, and Expand all takes only what is shown')

    // Files changed uses the whole pane, and on a wide screen the conversation keeps a reading width.
    await click(tab('Files changed'))
    await until(() => query('.co-pr-detail-body .co-file-disclosure'), 'Files did not load')
    await click(query('.co-file-disclosure summary'))
    const body = query('.co-pr-detail-body'), diff = body.querySelector('.diff-view')
    await captureShot('pr-page-files-wide', query('.co-detail-tabs'))
    ensure(diff.getBoundingClientRect().width >= body.clientWidth - 24, 'The diff is ' + Math.round(diff.getBoundingClientRect().width) + 'px of a ' + body.clientWidth + 'px pane')
    await click(tab('Conversation'))
    await until(() => query('.co-gh-comment[data-comment]'), 'The comments did not return')
    if (window.innerWidth > 1600) ensure(query('.co-gh-comment').getBoundingClientRect().width <= 1000, 'A comment runs ' + Math.round(query('.co-gh-comment').getBoundingClientRect().width) + 'px wide on a wide screen')
    pass('Files changed uses the full width and the conversation keeps a reading width')

    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The page scrolls sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    await captureShot('pr-page-reading', query('.co-detail-tabs'))
    checks.push(...await checksTabChecks())
    checks.push(...await keptPartsChecks())
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// A PR with twenty checks as GitHub reports them: one still running, twelve check runs and one commit status passed, six skipped
// (one of them neutral); with failing, one of the twelve fails. Nothing real: the names are the kind a project's tests have.
const minutesAgo = minutes => new Date(Date.now() - minutes * 60000).toISOString()
function twentyChecks({ failing = false } = {}) {
  const done = (id, name, seconds, extra = {}) => ({ id, name, head_sha: HEAD, status: 'completed', conclusion: 'success', started_at: minutesAgo(12), completed_at: new Date(Date.now() - 12 * 60000 + seconds * 1000).toISOString(),
    app: { slug: 'github-actions' }, output: { annotations_count: 0 }, details_url: 'https://github.com/owner/project/actions/runs/9/job/' + id, ...extra })
  const names = ['privacy', 'lint', 'build', 'frontend-tests'].concat([1, 2, 3, 4, 5, 6, 7, 8].map(shard => 'backend-tests (' + shard + ')'))
  // With failing, frontend-tests fails: its Actions job and one annotation are what window.checkJob and window.checkAnnotations answer.
  const broke = { conclusion: 'failure', output: { title: 'Process completed with exit code 1.', annotations_count: 1 } }
  const passed = names.map((name, index) => done(10 + index, name, 90 + index * 37, failing && name === 'frontend-tests' ? broke : {}))
  const skipped = ['e2e', 'e2e-boot', 'release-replay', 'docs-preview', 'deploy-preview'].map((name, index) => done(30 + index, name, 0, { conclusion: 'skipped' })).concat([done(40, 'coverage', 0, { conclusion: 'neutral' })])
  const running = [{ id: 50, name: 'upgrade-path', head_sha: HEAD, status: 'in_progress', conclusion: null, started_at: minutesAgo(4), completed_at: null, app: { slug: 'github-actions' }, details_url: 'https://github.com/owner/project/actions/runs/9/job/50' }]
  return { runs: passed.concat(skipped, running), statuses: [{ id: 60, context: 'ci/package', state: 'success', description: 'Package built', created_at: minutesAgo(10), updated_at: minutesAgo(9), target_url: 'https://ci.example/package/60' }] }
}

// A keyboard reaches an element and sees where it is: the ring is the element's own, or the one drawn over its whole row.
async function tabsTo(node, what) {
  await nativeTab()
  ensure(document.activeElement === node, 'Tab did not reach ' + what + ' but: ' + document.activeElement.outerHTML.slice(0, 160))
  const ringed = pseudo => { const style = getComputedStyle(node, pseudo); return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 }
  ensure(ringed(null) || ringed('::after'), 'No focus ring on ' + what)
}

// The Commits tab lists two commits, the first with a message (runPullReadingChecks).
async function commitRowChecks() {
  const [first, second] = document.querySelectorAll('.co-commit')
  const phone = window.innerWidth <= 680
  const controls = () => [...first.querySelectorAll('.co-commit-side > *'), first.querySelector('.co-commit-title')].map(node => { const box = node.getBoundingClientRect(); return [box.x, box.y, box.width, box.height].join() }).join(' ')
  const [title, hash, github, chevron] = ['.co-commit-title', '.co-commit-hash', '.co-commit-side a', '.co-commit-toggle'].map(selector => first.querySelector(selector))
  ensure((getComputedStyle(hash).display === 'none') === phone, 'The hash is in the row on a phone, or missing from it on a wide screen')
  ensure(!second.querySelector('.co-commit-toggle'), 'A commit with no message has a chevron')
  ensure(second.querySelector('.co-commit-side a').getBoundingClientRect().x === github.getBoundingClientRect().x, 'The GitHub icons do not line up')
  const before = controls()
  title.focus()
  if (!phone) await tabsTo(hash, 'the hash')
  await tabsTo(github, 'the GitHub icon')
  await tabsTo(chevron, 'the message chevron')
  await tabsTo(second.querySelector('.co-commit-title'), 'the next commit')
  await click(chevron)
  const message = first.querySelector('.co-commit-body')
  ensure(message.textContent === 'The old way read every file twice, once for the list and once for its size.\n\n- one read\n- one list', 'The message read: ' + message.textContent)
  ensure(controls() === before, 'Opening the message moved the row\'s controls: ' + before + ' to ' + controls())
  const box = message.getBoundingClientRect(), row = first.getBoundingClientRect()
  ensure(box.x === title.getBoundingClientRect().x && box.top >= first.querySelector('.co-commit-meta').getBoundingClientRect().bottom, 'The message does not stand under the row')
  // Anywhere that is not a control or the message is the row's one press.
  const at = (x, y) => document.elementFromPoint(x, y)
  const facts = first.querySelector('.co-commit-meta').getBoundingClientRect()
  first.scrollIntoView({ block: 'center' }); await frame()
  const shift = first.getBoundingClientRect().y - row.y
  ensure([[row.x + 3, row.y + 3], [facts.x + 4, facts.y + facts.height / 2], [facts.right - 4, facts.bottom - 4]].every(([x, y]) => at(x, y + shift) === title), 'A part of the row does not open the commit')
  ensure(at(box.x + 8, box.y + 8 + shift) === message, 'The message cannot be selected: the row lies over it')
  second.scrollIntoView({ block: 'center' }); await frame()
  const last = second.getBoundingClientRect()
  ensure(at(last.right - 24, last.y + 24) === second.querySelector('.co-commit-title'), 'The place of a missing chevron does not open the commit')
  ensure(getComputedStyle(second.parentElement).overflow === 'visible', 'The card cuts off the tooltips of its last row')
  await captureShot('pr-page-commit-message', query('.co-detail-tabs'))
  await click(chevron)
}

// The list on its own, handed its files: opening one draws no other file's diff again, and the filter's field stays under the reader who
// clears it on a list that has become too short to offer one.
async function fileListRedrawChecks() {
  const host = document.createElement('div')
  host.className = 'co-root'
  document.body.append(host)
  let drawn = 0
  const files = Array.from({ length: 11 }, (_, index) => ({ filename: 'ui/file' + index + '.js', status: 'modified', additions: 1, deletions: 0, get patch() { drawn += 1; return '@@ -0,0 +1 @@\n+line' } }))
  const root = createRoot(host)
  const show = async list => { root.render(<PullFiles data={{ files: list, totals: { files: list.length, additions: 1, deletions: 0 } }} />); await until(() => host.querySelectorAll('details').length === list.length, 'The list did not draw ' + list.length + ' files') }
  await show(files)
  const before = drawn
  await click(host.querySelector('summary'))
  await until(() => host.querySelector('details').open, 'The file did not open')
  await click(button('Expand all', host))
  await until(() => button('Collapse all', host), 'Expand all did not open the files')
  ensure(drawn === before, 'Opening files drew ' + (drawn - before) + ' diffs again')
  await typeInto(host.querySelector('input'), 'ui/')
  await show(files.slice(0, 3))
  await click(host.querySelector('.co-search-clear'))
  await frame()
  ensure(host.querySelector('input')?.value === '' && document.activeElement === host.querySelector('input'), 'Clearing the filter took its field away')
  root.unmount(); host.remove()
}

// Eleven files, so the list has its filter.
async function fileListChecks(tab) {
  const names = ['CONTRIBUTING.md', 'ui/PullFiles.jsx', 'ui/diff/DiffView.jsx', ...Array.from({ length: 8 }, (_, index) => 'test/file' + index + '.mjs')]
  window.pullFiles = () => names.map((filename, index) => ({ filename, additions: index ? 100 + index : 0, deletions: index ? 0 : 7, status: index === 2 ? 'added' : 'modified', patch: '@@ -1 +1 @@\n-old\n+safe change ' + index }))
  const rows = () => [...document.querySelectorAll('.co-pull-files .co-file-disclosure')]
  const nameOf = row => row.querySelector('.co-file-name strong').textContent
  const open = () => rows().filter(row => row.open).map(nameOf).join()
  const field = () => query('.co-pull-files-head input')
  const filterBy = value => typeInto(field(), value)
  await click(tab('Files changed'))
  await until(() => rows().length === 11, 'The files did not list: ' + rows().length)
  await captureShot('pr-page-files', query('.co-detail-tabs'))
  // The list has no fill and no box: each row stands on the page, parted by a hairline.
  const plain = node => { const style = getComputedStyle(node); return style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.borderLeftWidth === '0px' && style.borderRadius === '0px' }
  ensure([query('.co-pull-files'), query('.co-pull-files-head'), ...rows(), ...rows().map(row => row.querySelector('summary'))].every(plain), 'The file list draws a surface or a box')
  const phone = window.innerWidth <= 680
  const heights = rows().map(row => row.getBoundingClientRect().height)
  ensure(heights.every(height => phone ? height >= 48 : height === 37), 'The rows are ' + heights.join() + ' high')
  const [folder, name] = [...rows()[1].querySelector('.co-file-name').children].map(node => node.getBoundingClientRect())
  ensure(phone ? name.bottom <= folder.top + 1 : folder.right <= name.left + 1, 'The folder and the name stand wrong: ' + JSON.stringify([folder, name]))
  const edges = index => new Set(rows().map(row => Math.round(row.querySelectorAll('.co-file-stat b')[index].getBoundingClientRect().right))).size
  ensure(edges(0) === 1 && edges(1) === 1, 'The added and removed lines are not two columns')
  // Keyboard: the filter's field, Expand all, then each row.
  field().focus()
  await tabsTo(button('Expand all'), 'Expand all')
  await tabsTo(rows()[0].querySelector('summary'), 'the first file')
  await tabsTo(rows()[1].querySelector('summary'), 'the second file')
  // One file opened by hand, then a filter: Expand all takes what is shown, and what it hides comes back as it was.
  await click(rows()[0].querySelector('summary'))
  await until(() => open() === 'CONTRIBUTING.md', 'The file did not open')
  await filterBy('ui/')
  ensure(rows().map(nameOf).join() === 'PullFiles.jsx,DiffView.jsx' && open() === '', 'The filter showed ' + rows().map(nameOf).join())
  await click(button('Expand all'))
  await until(() => open() === 'PullFiles.jsx,DiffView.jsx' && button('Collapse all'), 'Expand all did not open the shown files: ' + open())
  // Another tab and back: the filter and the open files are as the reader left them.
  await click(tab('Checks'))
  await until(() => !rows().length, 'The Checks tab did not open')
  await click(tab('Files changed'))
  await until(() => rows().length === 2, 'The files did not come back filtered: ' + rows().length)
  ensure(field().value === 'ui/' && open() === 'PullFiles.jsx,DiffView.jsx', 'The list came back as ' + field().value + ' with ' + open())
  await filterBy('')
  ensure(rows().length === 11 && open() === 'CONTRIBUTING.md,PullFiles.jsx,DiffView.jsx', 'Without the filter these were open: ' + open())
  await captureShot('pr-page-files-open', query('.co-detail-tabs'))
  await click(button('Expand all'))
  await until(() => rows().every(row => row.open), 'Expand all left files closed')
  await click(button('Collapse all'))
  await until(() => !open(), 'Collapse all left files open: ' + open())
}

// The Checks tab of a PR page with twenty checks: one line says where they stand (the commit, when it was read, Check again), the chips of the PR
// list pick a state, the checks sit by what needs the owner with passed and skipped folded, and a failing check comes first with its reason.
async function checksTabChecks() {
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const body = () => query('.co-pr-detail-body')
  const groupStates = () => [...body().querySelectorAll('.co-check-group')].map(node => node.className.replace(/.*is-/, ''))
  const rowsIn = state => [...body().querySelectorAll('.co-check-group.is-' + state + ' .co-check')]
  const chips = () => [...body().querySelectorAll('.co-pr-filters button')]
  const chip = name => chips().find(node => text(node).replace(/\d+$/, '') === name)
  const nothingSideways = message => ensure(document.documentElement.scrollWidth <= window.innerWidth && [...body().querySelectorAll('.co-check')].every(row => row.getBoundingClientRect().right <= window.innerWidth + 1), message + ': ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
  let fixture = twentyChecks()
  window.checkRuns = () => fixture.runs; window.checkStatuses = fixture.statuses
  window.checkJob = { id: 13, steps: [{ name: 'Set up job', conclusion: 'success' }, { name: 'Run unit tests', conclusion: 'failure' }] }
  window.checkAnnotations = [{ path: 'src/ui/Drawer.test.jsx', start_line: 88, annotation_level: 'failure', message: 'expected the ring to be hidden' }]
  window.failedCheck = false
  // The same own PR as the checks above: it stays yours from one mount to the next, so it is read as yours, under Pull requests.
  await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' } } })
  await openDeskView('Pull requests')
  await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
  await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
  await until(() => query('.co-pull-page .co-pr-detail') && !query('.co-pr-detail .co-skel'), 'The PR page did not open')
  await click(detailTab('Checks'))
  await until(() => query('.co-checks-summary'), 'The checks did not load: ' + text(body()).slice(0, 300))

  // One line says where they stand, with the commit, when it was read and Check again at its top.
  const summary = query('.co-checks-summary')
  ensure(text(summary).includes('1 running · 13 passed · 6 skipped'), 'The summary read: ' + text(summary))
  ensure(text(summary).includes('For commit ' + HEAD.slice(0, 7)) && /(just now|1 min(ute)? ago)/.test(text(summary)), 'The summary did not name the commit and when it was read: ' + text(summary))
  ensure(button('Check again', summary) && [...body().querySelectorAll('button')].filter(node => text(node) === 'Check again').length === 1, 'Check again is not alone, in the summary')
  ensure(!query('.co-checks .co-pr-note'), 'The Checks tab explains itself again')
  ensure(query('.co-check-ring').getAttribute('aria-label') === '19 of 20 checks passed or skipped', 'The ring named: ' + query('.co-check-ring').getAttribute('aria-label'))
  await captureShot('checks-tab', query('.co-detail-tabs'))
  nothingSideways('The Checks tab runs past the screen edge')
  pass('the Checks tab leads with where the checks stand, the commit, when it was read and Check again')

  // The PR list's own chips, with a state that has no checks stepped back.
  ensure(chips().map(text).join('|') === 'All20|Failing0|Running1|Passed13|Skipped6', 'The chips read: ' + chips().map(text).join('|'))
  ensure(chip('Failing').classList.contains('is-empty') && !chip('Running').classList.contains('is-empty') && chip('All').getAttribute('aria-pressed') === 'true', 'The chips did not step back or show which is pressed')
  ensure(chips().every(node => node.getBoundingClientRect().right <= window.innerWidth), 'A chip is cut off by the screen edge')
  pass('the chips are the PR list\'s, All 20, Failing 0, Running 1, Passed 13, Skipped 6, and the empty one steps back')

  // Grouped by what needs the owner; passed and skipped fold; one line per check with icon, word, name and time, and a GitHub icon that names itself.
  ensure(groupStates().join() === 'running,passed,skipped', 'The groups ran: ' + groupStates())
  ensure(rowsIn('running').length === 1 && rowsIn('passed').length === 3 && rowsIn('skipped').length === 3, 'The groups showed ' + ['running', 'passed', 'skipped'].map(state => rowsIn(state).length))
  ensure(button('Show 10 more', body()) && button('Show 3 more', body()), 'The folds did not say how many are hidden')
  const running = rowsIn('running')[0]
  ensure(text(running).includes('upgrade-path') && text(running).includes('Running') && /started 4 minutes ago/.test(text(running)), 'The running check read: ' + text(running))
  ensure(rowsIn('passed').every(row => row.querySelector('.co-check-icon svg') && text(row.querySelector('.co-check-meta b')) === 'Passed' && /^\d+m \d\ds$|^\d+s$/.test(text(row.querySelector('.co-check-time')))), 'A passed check lacked its icon, its word or how long it took')
  ensure(rowsIn('skipped').every(row => text(row.querySelector('.co-check-meta')) === 'Skipped' || text(row.querySelector('.co-check-meta')) === 'Neutral'), 'A skipped check carried a time: ' + rowsIn('skipped').map(row => text(row.querySelector('.co-check-meta'))))
  const github = running.querySelector('a[aria-label="View on GitHub: upgrade-path"]')
  ensure(github && github.getAttribute('data-tip') === 'View on GitHub' && github.href.startsWith('https://github.com/') && github.target === '_blank', 'The GitHub icon is not a named link out')
  ensure(![...body().querySelectorAll('a')].some(link => text(link) === 'View on GitHub'), 'A row spends words on View on GitHub')
  ensure(rowsIn('passed').every(row => row.getBoundingClientRect().height <= 90), 'A check takes more than a line or two')
  pass('checks sit by what needs the owner, passed and skipped fold, and each line has its icon, word, name, time and a GitHub icon')

  // Show N more opens a fold, and Show fewer closes it.
  await click(button('Show 10 more', body()))
  await until(() => rowsIn('passed').length === 13 && button('Show fewer', body()), 'Show 10 more did not open the passed checks')
  ensure(button('Show fewer', body()).getAttribute('aria-expanded') === 'true' && rowsIn('passed').some(row => text(row).includes('ci/package')), 'The commit status is not among the passed checks')
  await click(button('Show fewer', body()))
  await until(() => rowsIn('passed').length === 3, 'Show fewer did not fold them again')
  pass('Show more and Show fewer fold the passed checks')

  // A chip shows only its own group, whole; a state with none says so.
  await click(chip('Passed'))
  await until(() => groupStates().join() === 'passed' && rowsIn('passed').length === 13, 'The Passed chip showed ' + groupStates() + ' ' + rowsIn('passed').length)
  ensure(!body().querySelector('.co-check-fold') && chip('Passed').getAttribute('aria-pressed') === 'true', 'A chosen state still folded')
  await click(chip('Failing'))
  await until(() => groupStates().length === 0 && text(body()).includes('No failing checks.'), 'An empty state said nothing: ' + text(body()).slice(0, 300))
  await click(chip('All'))
  await until(() => groupStates().join() === 'running,passed,skipped', 'All did not bring the groups back')
  pass('a chip shows its own checks whole, and a state with none says so')

  // Check again reads again; a failing check comes first and opens with its reason.
  const reads = () => calls.requests.filter(call => call.url.includes('/check-runs?')).length
  const before = reads()
  fixture = twentyChecks({ failing: true })
  await click(button('Check again', query('.co-checks-summary')))
  await until(() => text(query('.co-checks-summary')).includes('1 failing') && query('.co-check-group.is-failing .co-check-why'), 'The failure did not show: ' + text(body()).slice(0, 400))
  ensure(reads() === before + 1, 'Check again did not read the checks once more: ' + before + ' then ' + reads())
  ensure(text(query('.co-checks-summary')).includes('1 failing · 1 running · 12 passed · 6 skipped'), 'The summary read: ' + text(query('.co-checks-summary')))
  ensure(groupStates().join() === 'failing,running,passed,skipped', 'The groups ran: ' + groupStates())
  const failing = rowsIn('failing')[0]
  ensure(text(failing).includes('frontend-tests') && text(failing.querySelector('.co-check-meta')) === 'Failed3m 21s', 'The failing check read: ' + text(failing))
  ensure(text(failing).includes('Failed step: Run unit tests') && text(failing).includes('src/ui/Drawer.test.jsx:88') && text(failing).includes('expected the ring to be hidden'), 'The failing check did not say why: ' + text(failing))
  ensure(!chip('Failing').classList.contains('is-empty') && text(chip('Failing')) === 'Failing1', 'The Failing chip did not light')
  await captureShot('checks-tab-failing', query('.co-detail-tabs'))
  nothingSideways('The failing Checks tab runs past the screen edge')
  pass('Check again reads the checks once more, and a failing check comes first, open with its reason')

  ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
  window.checkRuns = null; window.checkStatuses = null
  return checks
}

// The parts of a PR's page that did not change stay as they are. On a fake clock, with a GitHub that takes as long as the real one: no
// placeholder ever comes over what is shown, only what moved is read again, what the reader opened stays open where it was, and files of an
// older version say so and hold the actions back until the new ones are in.
async function keptPartsChecks() {
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const clock = installClock(), direct = window.fetch
  window.fetch = async (url, options = {}) => {
    const path = String(url)
    await new Promise(resolve => window.setTimeout(resolve, path === '/api/github/graphql' ? 900 : path.startsWith('/api/github/api/') ? 350 : 80))
    return direct(url, options)
  }
  // Every placeholder of a PR's page that was on the screen for a frame, by what the page held then.
  const placeholders = []
  const watcher = new MutationObserver(changes => changes.forEach(change => change.addedNodes.forEach(node => {
    const found = node.nodeType === 1 && node.closest('.co-pull-page') && (node.matches('.co-skel') ? node : node.querySelector('.co-skel'))
    if (found) requestAnimationFrame(() => { if (found.isConnected) placeholders.push(text(page()).slice(0, 80)) })
  })))
  const stepUntil = async (shown, message, step = 250) => {
    const started = clock.now()
    while (!shown() && clock.now() - started < 30000) await clock.advance(step)
    ensure(shown(), message + ': ' + text(query('.co-pull-page') || query('main')).slice(0, 1200))
  }
  // What the page of a PR read since a point, by part.
  const NONE = { description: 0, comments: 0, reviews: 0, context: 0, files: 0, checks: 0, commits: 0 }
  const TALK = { description: 1, comments: 1, reviews: 1, context: 1 }
  const partReads = (number, from) => {
    const read = { ...NONE }
    for (const call of calls.requests.slice(from)) {
      const path = call.url.split('/api/github/api/repos/owner/project/')[1] || ''
      if (path === 'pulls/' + number) read.description += 1
      else if (path.startsWith('issues/' + number + '/comments')) read.comments += 1
      else if (path.startsWith('pulls/' + number + '/reviews')) read.reviews += 1
      else if (path.startsWith('pulls/' + number + '/files')) read.files += 1
      else if (path.includes('/check-runs?filter=latest&per_page=100')) read.checks += number === 7 ? 1 : 0
      else if (call.url === '/api/github/graphql' && call.body.query.includes('ContributePullContext') && call.body.variables.number === number) read[call.body.query.includes('commits(first') ? 'commits' : 'context'] += 1
    }
    return read
  }
  const only = (read, wanted) => JSON.stringify(read) === JSON.stringify({ ...NONE, ...wanted })
  const page = () => query('.co-pull-page')
  const row = number => [...document.querySelectorAll('.co-desk-item')].find(node => text(node).includes('#' + number + ' ·'))?.querySelector('button.co-desk-row')
  const note = () => query('.co-pull-page .co-part-updating')
  const badge = () => text(query('.co-pull-page .co-gh-pr-sub > :first-child'))
  const actions = () => query('.co-pull-page [aria-label="Choose an action for PR 7"]')
  const countOf = name => (/(\d+)$/.exec(text(detailTab(name))) || [])[1]
  const diff = () => query('.co-pull-page .co-file-disclosure[open] .diff-view')
  const comments = () => document.querySelectorAll('.co-pull-page .co-gh-comment[data-comment]')
  const saysOf = number => Array.from({ length: number }, (_, index) => ({ id: 100 + index, body: index ? 'Comment ' + (index + 1) : Array.from({ length: 16 }, (_, line) => 'Line ' + (line + 1) + ' of the first comment.').join('\n\n'), user: { login: 'reviewer' }, created_at: '2026-09-07T14:0' + index + ':00Z' }))
  const filesSaying = word => () => [{ filename: 'change.js', additions: 60, deletions: 0, status: 'modified', patch: '@@ -0,0 +1,60 @@\n' + Array.from({ length: 60 }, (_, index) => '+' + word + ' line ' + (index + 1)).join('\n') }]
  const rollup = (state, counts) => ({ totalCount: 1, nodes: [{ commit: { statusCheckRollup: { state, contexts: { totalCount: 20, checkRunCountsByState: counts, statusContextCountsByState: [] } } } }] })
  let minute = 0
  const move = change => Object.assign(pulls[0], change, { updatedAt: '2026-09-08T10:' + String(++minute).padStart(2, '0') + ':00Z' })
  const scroller = () => query('.co-page')
  // The first file open, with its middle on the screen.
  const readFiles = async () => {
    if (!diff()) await click(query('.co-file-disclosure summary'))
    const box = diff().getBoundingClientRect()
    scroller().scrollTop += box.top + box.height / 2 - window.innerHeight / 2
    await frame()
    ensure(scroller().scrollTop > 100, 'The fixture needs files long enough to scroll')
  }
  const place = () => Math.round(diff().getBoundingClientRect().top) + ' at ' + Math.round(scroller().scrollTop)
  try {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json', 'repository-lists.json']) values.delete(key)
    values.set('pinned-repositories.json', { 'owner/project': true })
    window.commentBody = null; window.pullBody = null; window.failedCheck = false
    window.issueComments = saysOf(1)
    window.pullFiles = filesSaying('first')
    let fixture = twentyChecks()
    window.checkRuns = () => fixture.runs; window.checkStatuses = fixture.statuses
    Object.assign(pulls[1], { author: { login: 'reconnected-owner' }, headRefName: 'fix/other', headRefOid: HEAD, assignees: { nodes: [] } })
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' }, commits: rollup('PENDING', [{ state: 'SUCCESS', count: 19 }, { state: 'IN_PROGRESS', count: 1 }]) } })
    window.githubInvolved = pulls.slice(0, 2)
    await stepUntil(deskOpen, 'The Desk did not open')
    await openDeskView('Pull requests')
    await stepUntil(() => row(7) && row(8), 'Pull requests did not list both PRs')
    await clock.advance(60000)
    await click(row(7))
    await stepUntil(() => page() && comments().length, 'The PR page did not open')
    await click(detailTab('Files changed'))
    await stepUntil(() => query('.co-file-disclosure'), 'Files did not load')
    await readFiles()
    watcher.observe(document.body, { childList: true, subtree: true })

    // A comment while the files are being read: the files are not asked for again, and the Comments tab has it before it is opened.
    let before = place(), from = calls.requests.length
    window.issueComments = saysOf(2); move({ comments: { totalCount: 2, nodes: [] } })
    await stepUntil(() => countOf('Conversation') === '2', 'The new comment was not counted on its tab')
    await clock.advance(20000)
    ensure(only(partReads(7, from), TALK), 'A comment read: ' + JSON.stringify(partReads(7, from)))
    ensure(place() === before && !note(), 'A comment moved the files the reader was in: ' + before + ' became ' + place())
    pass('a comment that lands while Files changed is open reads the conversation once and leaves the files alone')

    // It joins what the reader opened, and the title changes where it stands.
    await click(detailTab('Conversation'))
    ensure(comments().length === 2, 'The Comments tab was opened without the new comment')
    await click(button('Show more', comments()[0]))
    const first = comments()[0], title = query('.co-pull-page .co-gh-pr-title')
    // At the very end of a page the browser itself follows what is added below, so the reader stands a little above it.
    scroller().scrollTop -= 60
    await frame()
    before = Math.round(first.getBoundingClientRect().top)
    window.issueComments = saysOf(3); move({ title: 'A clearer title', comments: { totalCount: 3, nodes: [] } })
    await stepUntil(() => comments().length === 3, 'The third comment did not arrive')
    ensure(comments()[0] === first && button('Show less', first) && Math.round(first.getBoundingClientRect().top) === before, 'The new comment closed or moved the one the reader had opened')
    ensure(query('.co-pull-page .co-gh-pr-title') === title && text(title).includes('A clearer title'), 'The title was not replaced in place: ' + text(title))
    pass('a new comment joins the list without closing or moving what the reader opened, and a new title takes the place of the old one')

    // What the head of the page says is the newest the app knows, also of a change GitHub gives no new time to, and it never goes back while
    // the comments of the next version are still being read.
    pulls[0].isDraft = true
    await stepUntil(() => badge().includes('Draft'), 'The page did not say the PR is a draft')
    window.issueComments = saysOf(4); move({ title: 'The clearest title', comments: { totalCount: 4, nodes: [] } })
    let ahead = false
    await stepUntil(() => {
      ensure(badge().includes('Draft'), 'The badge went back to: ' + badge())
      ahead ||= text(title).includes('The clearest title') && comments().length === 3
      return comments().length === 4
    }, 'The fourth comment did not arrive')
    ensure(ahead, 'The new title waited for the comments')
    move({ isDraft: false })
    await stepUntil(() => !badge().includes('Draft'), 'The page did not say the PR is open')
    await clock.advance(3000)
    pass('the head of the page is always the newest the app knows and never goes back while the tabs are read')

    from = calls.requests.length
    await click(detailTab('Files changed'))
    ensure(text(page()).includes('change.js'), 'The files read before the comments were not there at once')
    await clock.advance(3000)
    ensure(partReads(7, from).files === 0, 'The files were read again though only comments came')
    pass('Files changed opened again after comments shows at once what was read, with no read of its own')

    // A push: the old files stay, say they are not this version's and hold the actions back, until the new ones take their place.
    await readFiles()
    before = place(); from = calls.requests.length
    ensure(!actions().disabled, 'The actions were off before the push')
    window.pullFiles = filesSaying('second'); move({ headRefOid: SECOND_HEAD })
    await stepUntil(note, 'The files of the older version did not say so')
    ensure(text(note()) === 'New version. Updating…' && note().classList.contains('is-now') && text(diff()).includes('first line 1'), 'While the new files are read the tab says: ' + text(note()))
    ensure(actions().disabled && [...page().querySelectorAll('.co-next-step .co-btn-primary, .co-decision-bar .co-btn-primary')].every(node => node.disabled), 'An action could be taken beside the files of an older version')
    ensure(place() === before, 'Saying so moved the files: ' + before + ' became ' + place())
    const words = note().firstElementChild.getBoundingClientRect()
    ensure(words.top >= 0 && words.bottom <= window.innerHeight && words.left >= 0 && words.right <= window.innerWidth, 'A reader far down the files does not see that they are old')
    await stepUntil(() => text(diff()).includes('second line 1'), 'The new files did not take their place')
    ensure(!note() && !actions().disabled && place() === before, 'The new files moved the page or left it waiting: ' + before + ' became ' + place())
    await clock.advance(20000)
    ensure(only(partReads(7, from), { ...TALK, description: 2, files: 1 }), 'A push read: ' + JSON.stringify(partReads(7, from)))
    pass('after a push the old files stay, say they are of an older version and hold the actions back, and the new ones, read once, take their place')

    // The read of the new version fails: the old files do not stand in for it.
    window.failPullRead = url => url.includes('/files?'); move({ headRefOid: HEAD })
    await stepUntil(() => button('Try again', page()), 'A failed read of the new files said nothing')
    ensure(!query('.co-file-disclosure') && !note(), 'Files of an older version were left standing after a failure')
    window.failPullRead = null; window.pullFiles = filesSaying('third')
    await click(button('Try again', page()))
    await stepUntil(() => query('.co-file-disclosure') && !button('Try again', page()), 'Try again did not bring the files')
    pass('files that could not be read for the new version say so with Try again, never the old ones in their place')

    // Just after a push GitHub still answers for the version before it: the old files stay marked, no alarm is raised, and the next try has the new ones.
    const alarm = () => [...page().querySelectorAll('[role=alert]')].map(text).join(' ')
    ensure(diff(), 'The file the reader had open came back closed after Try again')
    let caughtUp = Infinity
    from = calls.requests.length
    window.laggingHead = () => (clock.now() < caughtUp ? HEAD : null)
    window.pullFiles = filesSaying('fourth'); move({ headRefOid: SECOND_HEAD })
    await stepUntil(note, 'The files of the older version did not say so')
    caughtUp = clock.now() + 1000
    await stepUntil(() => {
      ensure(!alarm(), 'A lagging answer raised an alarm: ' + alarm())
      ensure(!!note() === text(diff()).includes('third line 1') && !!note() === actions().disabled, 'The tab showed files of one version as those of another: ' + text(note()) + ' beside ' + text(diff()).slice(0, 60))
      return text(diff()).includes('fourth line 1')
    }, 'The new files did not arrive once GitHub had caught up', 50)
    await clock.advance(5000)
    ensure(!alarm() && partReads(7, from).files === 2, 'The lagging answer took ' + partReads(7, from).files + ' reads of the files, or left: ' + alarm())
    pass('an answer that lags behind a push raises no alarm: the old files stay marked until the new ones are in')

    // One that keeps disagreeing is believed after two more tries, and a Sync reads the page again.
    window.laggingHead = () => SECOND_HEAD
    move({ headRefOid: HEAD })
    await stepUntil(note, 'The files of the older version did not say so')
    const since = clock.now()
    await stepUntil(() => { ensure(alarm() || actions().disabled, 'An action was offered while GitHub said something else'); return alarm() }, 'A GitHub that kept disagreeing was never believed')
    ensure(clock.now() - since >= 3000 && alarm().includes('This PR changed since the list was loaded.') && actions().disabled && !query('.co-file-disclosure'), 'After ' + (clock.now() - since) + ' ms the page said: ' + alarm())
    window.laggingHead = null
    await click(query('.co-toolbar-refresh'))
    await stepUntil(() => query('.co-file-disclosure') && !alarm() && !actions().disabled, 'A Sync did not bring the page back')
    await clock.advance(5000)
    pass('an answer that keeps disagreeing says This PR changed after its tries, with no action offered meanwhile')

    // A check that finishes: the open Checks tab keeps its chip, and nothing else is read. (The placeholder of its first read is right.)
    watcher.disconnect()
    await click([...query('.co-detail-tabs').querySelectorAll('button')].find(node => text(node).startsWith('Checks')))
    await stepUntil(() => query('.co-checks-summary'), 'The checks did not load')
    watcher.observe(document.body, { childList: true, subtree: true })
    await click([...page().querySelectorAll('.co-pr-filters button')].find(node => text(node).startsWith('Passed')))
    from = calls.requests.length
    fixture = twentyChecks({ failing: true })
    pulls[0].commits = rollup('FAILURE', [{ state: 'SUCCESS', count: 18 }, { state: 'FAILURE', count: 1 }, { state: 'IN_PROGRESS', count: 1 }])
    await stepUntil(() => text(query('.co-checks-summary')).includes('1 failing'), 'The finished check did not show')
    ensure(text(query('.co-pull-page .co-pr-filters [aria-pressed=true]')).startsWith('Passed') && query('.co-check-group.is-passed') && !query('.co-check-group.is-failing'), 'The chip the reader chose was dropped')
    await clock.advance(20000)
    ensure(only(partReads(7, from), { description: 1, checks: 1 }), 'A finished check read: ' + JSON.stringify(partReads(7, from)))
    pass('a check that finishes is read again in place, alone, and the chip the reader chose stays')

    // Check again gets only half an answer: the checks of this version stay, with what failed and a Retry beside them.
    const passedRows = () => page().querySelectorAll('.co-check-group.is-passed .co-check').length
    before = passedRows()
    window.failStatuses = true
    await click(button('Check again', page()))
    await stepUntil(() => button('Retry', page()), 'A failed Check again said nothing')
    ensure(passedRows() === before && text(query('.co-pull-page .co-check-group.is-passed')).includes('ci/package') && alarm().startsWith('Commit statuses:'), 'A failed Check again took the checks away, or said: ' + alarm())
    window.failStatuses = false
    await click(button('Retry', page()))
    await stepUntil(() => !button('Retry', page()), 'Retry did not read the checks')
    ensure(passedRows() === before, 'Retry lost the checks')
    pass('a Check again that fails keeps the checks and says what failed, with Retry')

    // Sync on this PR's page: the page of another PR is still there at once, and is confirmed behind it by one read of each part.
    from = calls.requests.length
    await click(query('.co-toolbar-refresh'))
    await clock.advance(8000)
    ensure(only(partReads(8, from), {}), 'A Sync read the pages nobody opened: ' + JSON.stringify(partReads(8, from)))
    ensure(partReads(7, from).comments === 1 && partReads(7, from).checks === 1, 'The Sync did not read the open page once more: ' + JSON.stringify(partReads(7, from)))
    window.mobius.nav.back(); await frame(); await frame()
    from = calls.requests.length
    await click(row(8))
    ensure(text(query('.co-pull-page .co-gh-pr-title')).includes('#8') && comments().length, 'The other PR did not open at once after the Sync: ' + text(page()).slice(0, 300))
    await clock.advance(20000)
    ensure(only(partReads(8, from), TALK), 'Its page was confirmed by: ' + JSON.stringify(partReads(8, from)))
    window.mobius.nav.back(); await frame(); await frame()
    from = calls.requests.length
    await click(row(8)); await clock.advance(20000)
    ensure(only(partReads(8, from), {}), 'A page confirmed once was read again: ' + JSON.stringify(partReads(8, from)))
    pass('after a Sync the page of another PR opens at once with its comments and is read once more behind them')

    // A page opened while its new comments are still being read ahead shows the ones it has, says so and takes no action yet, and waits for that read.
    window.mobius.nav.back(); await frame(); await frame()
    window.issueComments = saysOf(3); from = calls.requests.length
    Object.assign(pulls[1], { title: 'The other title', updatedAt: '2026-09-08T11:00:00Z' })
    await stepUntil(() => text(row(8)).includes('The other title'), 'The Desk did not show the new title', 50)
    await click(row(8))
    ensure(comments().length === 4 && note()?.classList.contains('is-now') && query('.co-pull-page [aria-label="Choose an action for PR 8"]').disabled, 'The page did not open on what it had, marked: ' + comments().length + ' comments, ' + text(note()))
    await stepUntil(() => !note(), 'The page stayed marked after its read', 50)
    ensure(comments().length === 3 && !query('.co-pull-page [aria-label="Choose an action for PR 8"]').disabled, 'The new comments did not take their place, or the actions stayed off')
    await clock.advance(20000)
    ensure(only(partReads(8, from), TALK), 'Opening a page while it is read ahead read: ' + JSON.stringify(partReads(8, from)))
    pass('a page opened while its new comments are being read ahead shows what it has, says so, and asks nothing twice')

    // A Sync whose reads of the page fail: nothing the app knows says that the comments are old, so they stay. Each is tried once for each Sync.
    for (const answered of [false, true]) {
      from = calls.requests.length
      window.failPullRead = answered ? null : () => true
      await click(query('.co-toolbar-refresh'))
      await clock.advance(30000)
      ensure(comments().length === 3 && !alarm() && !note() && query('.co-pull-page .co-gh-description'), 'A Sync that could not read the page took it away: ' + text(page()).slice(0, 400))
      ensure(only(partReads(8, from), TALK), (answered ? 'The next Sync read: ' : 'A Sync that failed read: ') + JSON.stringify(partReads(8, from)))
    }
    pass('a Sync that cannot read the page keeps what is still current, tries once, and the next Sync asks again')

    ensure(!placeholders.length, 'A placeholder came over something already shown, on: ' + placeholders.join(', '))
    pass('no placeholder came over anything already shown')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return checks
  } finally {
    watcher.disconnect()
    window.fetch = direct
    window.pullFiles = null; window.failPullRead = null; window.laggingHead = null; window.failStatuses = false; window.issueComments = null; window.checkRuns = null; window.checkStatuses = null
    clock.restore()
  }
}

// The whole app on a fresh page: the Inbox is sections by next step, each row in one layout with its button, and the rail badge is their sum;
// Activity puts the agents at work first, and its Agents filter lists what is over (a review saved without a title reads its PR's title, a review
// that did not finish on a PR that waits on others), what
// GitHub did not answer for, and a run in a repository the desk does not know, never what waits on the owner; Pull requests says Part 1 of 2
// under Mine, splits Mine and Others, and Merged lists what GitHub says merged by anyone with what only local records know, once each.
window.runDeskListChecks = async () => {
  const checks = []
  // The rows of the counted sections: the quiet ones (Waiting on others) are no part of the number.
  const rows = () => [...document.querySelectorAll('.co-desk-envelopes .co-step:not(.is-quiet) .co-desk-item')]
  const viewRows = () => [...document.querySelectorAll('.co-projects-view .co-desk-item')]
  const rowOf = (title, list = viewRows()) => list.find(node => text(node.querySelector('.co-desk-row-title')).includes(title))
  const sectionOf = node => node?.closest('.co-step')?.getAttribute('aria-label') || ''
  const heads = () => [...document.querySelectorAll('.co-desk-envelopes .co-step:not(.is-quiet) .co-step-head')].map(text)
  const wide = window.innerWidth > 680
  const NOTE = 'The follow-up agent stopped: a reviewer raised a product trade-off that needs your decision, and the way it is settled changes what the next PR in this stack has to do, so it should not be guessed. '
  try {
    const open = number => ({ isResolved: false, comments: { nodes: [{ author: { login: 'teammate' } }] }, number })
    const own = (number, title, extra = {}) => pull(number, { title, author: { login: 'reconnected-owner' }, ...extra })
    const theirs = (number, title, extra = {}) => pull(number, { title, author: { login: 'teammate' }, ...extra })
    const approved = { latestOpinionatedReviews: { nodes: [{ state: 'APPROVED', author: { login: 'teammate' }, commit: { oid: HEAD } }] } }
    window.githubInvolved = [
      own(20, 'Own change with a note', { headRefName: 'with-note', reviewThreads: { nodes: [open(1)] } }),
      own(21, 'Approved change with a title so long that it would take a second line on any screen, because it says everything the change does and why it had to be done', { headRefName: 'approved', ...approved }),
      own(24, 'Change with findings', { headRefName: 'with-findings' }),
      own(22, 'First of a chain', { headRefName: 'chain-a' }),
      own(23, 'Second of a chain', { headRefName: 'chain-b', baseRefName: 'chain-a' }),
    ]
    // PRs of someone else the owner reviewed: GitHub is read for each (the review list), one has moved on, one merged, one is being reviewed now.
    pulls.push(theirs(30, 'Reviewed again', { headRefOid: SECOND_HEAD }), theirs(31, 'Merged by its author', { state: 'MERGED' }), theirs(32, 'Being reviewed'), own(24, 'Change with findings', { headRefName: 'with-findings' }))
    // A PR of a repository the desk does not know, merged there; and PR 77, which GitHub does not answer for.
    closedPulls.push(pull(41, { title: 'Merged in another repository', state: 'MERGED', author: { login: 'teammate' }, url: 'https://github.com/elsewhere/tool/pull/41', repository: { nameWithOwner: 'elsewhere/tool', viewerPermission: 'READ' } }))
    const reviewOfPull = (number, state, extra = {}, repo = 'owner/project') => ({ id: 'run-' + number, chat_id: 'review-chat-fixture', mode: 'review', state: state === 'reviewing' ? 'reviewing' : 'complete', execution_state: state === 'reviewing' ? 'running' : 'completed', can_stop: state === 'reviewing',
      created_at: new Date(Date.now() - 3600e3).toISOString(), items: [{ repo, number, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state, ...extra }] })
    reviewRuns.length = 0
    reviewRuns.push(reviewOfPull(30, 'all_clear', { title: 'Reviewed again' }), reviewOfPull(31, 'all_clear'), reviewOfPull(32, 'reviewing', { title: 'Being reviewed' }),
      reviewOfPull(24, 'needs_you', { title: 'Change with findings', summary: 'One problem.' }),
      // A review of the owner's own PR 22 that did not finish: the PR waits on its reviewers, so it is no step of the owner's.
      { ...reviewOfPull(22, 'needs_you', { title: 'First of a chain', summary: 'The review could not read the whole change.', blocked: { reason: 'The change is too large to read.' } }), state: 'needs_you' },
      reviewOfPull(77, 'all_clear', { title: 'Unanswered by GitHub' }), reviewOfPull(41, 'all_clear', { title: 'Merged in another repository' }, 'elsewhere/tool'))
    window.deskRecords = [
      { id: 'card-20', type: 'pr', status: 'open', repo: 'owner/project', number: 20, title: 'Own change with a note', created_at: '2026-09-07T12:00:00Z', updated_at: '2026-09-07T13:00:00Z', needs_attention: true,
        attention: { type: 'human_required', message: NOTE.repeat(3).trim(), detected_at: new Date(Date.now() - 3600e3).toISOString() }, plan: { action: 'pr', repo: 'owner/project', title: 'Own change with a note' } },
      { id: 'card-24', type: 'pr', status: 'open', repo: 'owner/project', number: 24, title: 'Change with findings', created_at: '2026-09-07T12:00:00Z', updated_at: '2026-09-07T13:00:00Z', needs_attention: true,
        attention: { type: 'human_required', message: 'A reviewer left one comment.', detected_at: new Date(Date.now() - 7200e3).toISOString() }, plan: { action: 'pr', repo: 'owner/project', title: 'Change with findings' } },
      { id: 'merged-12', type: 'pr', status: 'merged', repo: 'owner/project', number: 12, title: 'Merged contribution', created_at: '2026-09-07T12:00:00Z', updated_at: new Date(Date.now() - 4 * 86400e3).toISOString(), plan: { action: 'pr', repo: 'owner/project', title: 'Merged contribution' } },
    ]
    // What GitHub's search says merged this week: PR 12, which the local record knows too, and PR 33, merged by a teammate, which only GitHub knows.
    const mergedPull = (number, title, days) => ({ number, title, url: 'https://github.com/owner/project/pull/' + number, state: 'MERGED', isDraft: false, additions: 3, deletions: 1, changedFiles: 1, createdAt: '2026-09-07T12:00:00Z',
      updatedAt: new Date(Date.now() - days * 86400e3).toISOString(), mergedAt: new Date(Date.now() - days * 86400e3).toISOString(), author: { login: 'teammate' }, mergedBy: { login: 'teammate' },
      comments: { totalCount: 0 }, reviews: { totalCount: 1 }, repository: { nameWithOwner: 'owner/project' } })
    window.githubMerges = [mergedPull(12, 'Merged contribution', 4), mergedPull(33, 'Merged by a teammate', 1)]
    await mountDeskApp()
    await until(() => heads().join('|') === 'Needs your review2|Ready to merge1|To check2', () => 'The Inbox sections were: ' + heads().join('|'))
    const railBadge = text(query('.co-rail-views .co-rail-count.is-you') || query('.co-desk-seg button[aria-pressed=true] b'))
    ensure(railBadge === '5', 'The Inbox badge was ' + railBadge + ', not the sections\' sum of 5')
    ensure(rows().length === 5, 'The Inbox listed ' + rows().length + ' rows for 5 counted')
    ensure(!query('.co-desk-pane .co-pr-filters'), 'The Inbox still has filter chips')
    checks.push({ name: 'each PR counts once under the section of its next step and the badge is the sections\' sum', status: 'pass' })
    await captureShot('needs-you-desk')
    // One layout: the quiet line that names it, the title, then the facts (the size on every screen) and the status; the button is beside it.
    // [title, the line over it, the status words (none where the section's heading says them), its section, its button's word and label]
    const expectations = [['Contribution 7', /^project · #7 · owner · /, '', 'Needs your review', 'Review', 'Review'],
      ['Own change with a note', /^project · #20 · you · /, 'feedback to answer', 'To check', 'Respond', NAMES.respond],
      ['Approved change', /^project · #21 · you · /, '', 'Ready to merge', '', ''], ['Reviewed again', /^project · #30 · teammate · /, 'new commits · review again', 'Needs your review', 'Review again', 'Review again'],
      ['Change with findings', /^project · #24 · you · /, 'findings', 'To check', 'Fix', NAMES.fixFindings]]
    for (const [title, over, status, section, word, label] of expectations) {
      const row = rowOf(title, rows())
      ensure(row, 'No Inbox row titled ' + title)
      const box = node => node.getBoundingClientRect()
      const [line, head, facts, status_, action] = ['.co-desk-row-over', '.co-desk-row-title', '.co-row-facts', '.co-row-status', '.co-desk-row-action'].map(selector => row.querySelector(selector))
      ensure(sectionOf(row) === section, title + ' is under ' + sectionOf(row) + ', not ' + section)
      ensure(over.test(text(line)), title + ' names itself as: ' + text(line))
      ensure(box(line).bottom <= box(head).top + 1 && box(head).bottom <= box(facts).top + 1, title + ' does not read its name, its title, then its facts, from the top')
      const size = facts.querySelector('.co-change-total')
      ensure(text(facts).startsWith('+1−0') && size?.getClientRects().length && box(size).width > 0, title + ' does not show its size first: ' + text(facts))
      ensure(!row.querySelector('.co-row-problem'), title + ' wears a badge although nothing is broken')
      ensure(status ? text(status_) === status : !status_, title + ' status was: ' + text(status_))
      // On a phone the button takes the place of the words; the words stay where there is room.
      if (status && wide) ensure(status_.getClientRects().length, title + ' hides its status on a wide screen')
      ensure(word ? text(action) === word && action.getAttribute('aria-label').startsWith(label + ': ') && action.getAttribute('aria-label').endsWith(text(head)) && !action.classList.contains('co-btn-primary') : !action, title + ' button was: ' + (action ? text(action) + ' (' + action.getAttribute('aria-label') + ')' : 'none'))
      ensure(!row.querySelector('.co-desk-note'), title + ' explains itself under its facts')
      ensure(box(row).left >= 0 && box(row).right <= window.innerWidth + 1 && row.scrollWidth <= row.clientWidth + 1, title + ' is wider than the screen')
    }
    ensure(!text(query('.co-desk-pane')).includes('Needs your decision'), 'A card still says Needs your decision')
    // A long title takes two lines and no more; every row is at least the row height, and the rows of one-line titles are one height.
    const longTitle = rowOf('Approved change').querySelector('.co-desk-row-title'), lineHeight = parseFloat(getComputedStyle(longTitle).lineHeight)
    ensure(Math.round(longTitle.getBoundingClientRect().height / lineHeight) <= 2, 'The long title took ' + Math.round(longTitle.getBoundingClientRect().height / lineHeight) + ' lines')
    const least = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--co-desk-row-height'))
    ensure(rows().every(node => node.getBoundingClientRect().height >= least - 1), 'A row is shorter than the row height: ' + rows().map(node => Math.round(node.getBoundingClientRect().height)).join(', '))
    const oneLine = rows().filter(node => Math.round(node.querySelector('.co-desk-row-title').getBoundingClientRect().height / lineHeight) === 1)
    const heights = [...new Set(oneLine.map(node => Math.round(node.getBoundingClientRect().height)))]
    ensure(oneLine.length >= 3 && heights.length === 1, 'The rows of one-line titles have different heights: ' + heights.join(', '))
    checks.push({ name: 'every Inbox row reads repository · #number · who · when, the title, then its size, checks and status, with the button of its next step', status: 'pass' })
    // A row's own answer (Fix these findings) sits beside it on a wide screen and under it, at its trailing edge, on a phone; never inside the button that opens the PR.
    const fixing = rowOf('Change with findings', rows()), fix = fixing.querySelector('.co-desk-row-action'), button = fixing.querySelector('button.co-desk-row')
    ensure(fix && !button.contains(fix), 'The row with findings offers no Fix beside it')
    const [fixBox, rowBox, itemBox] = [fix, button, fixing].map(node => node.getBoundingClientRect())
    ensure(wide ? fixBox.left >= rowBox.right - 1 : fixBox.top >= rowBox.bottom - 1 && fixBox.right <= itemBox.right && fixBox.right > itemBox.right - 40 && fixBox.width < rowBox.width, 'Fix sits in the wrong place: ' + JSON.stringify([fixBox, rowBox].map(box => [box.left, box.top, box.width, box.height].map(Math.round))))
    ensure(tapsFull(fix) && fixBox.right <= window.innerWidth + 1, 'Fix is not a control on the screen')
    checks.push({ name: 'a row\'s own answer sits beside it, or under it on a phone', status: 'pass' })
    // The saved note belongs to the PR page: the row says only that there is feedback to answer.
    ensure(!text(rowOf('Own change with a note')).includes('The follow-up agent stopped'), 'A row still carries its saved note')
    await captureShot('desk-needs-you')
    await captureShot('desk-needs-you-fix', rowOf('Change with findings'))
    checks.push({ name: 'a saved note stays on the PR page, not in the row', status: 'pass' })
    // Activity: the review at work first; what waits on the owner is the Inbox's and is not repeated.
    const runRows = section => [...(deskSection(section)?.querySelectorAll('.co-desk-item') || [])].map(node => text(node.querySelector('.co-desk-row-title')))
    await openDeskView('Activity')
    await until(() => runRows('Agents at work').join('|') === 'Being reviewed', () => 'Agents at work held: ' + runRows('Agents at work').join('|'))
    ensure(query('.co-desk-envelopes .co-step') === deskSection('Agents at work') && !deskSection('Finished'), 'Activity does not open on the agents at work, or lists finished runs under All')
    // The Agents filter: what is over, an unfinished review on a PR that waits on others, and a run on a repository the desk does not know; never what waits on the owner.
    await pickFilter('Agents')
    await until(() => runRows('Finished').length >= 3, () => 'Finished held: ' + runRows('Finished').join('|'))
    const finished = runRows('Finished')
    ensure(finished.includes('Merged by its author') && !finished.includes('Pull request #31'), 'The finished review saved without a title did not read its PR\'s title: ' + finished.join('|'))
    ensure(text(rowOf('Merged by its author', [...deskSection('Finished').querySelectorAll('.co-desk-item')]).querySelector('.co-row-status')).includes('merged'), 'The finished review did not say its PR merged')
    ensure(finished.includes('First of a chain'), 'A review that did not finish on a PR that waits on others is not listed: ' + finished.join('|'))
    ensure(finished.includes('Merged in another repository'), 'A run in a repository the desk does not know is not listed: ' + finished.join('|'))
    const repeated = ['Reviewed again', 'Change with findings'].filter(title => [...document.querySelectorAll('.co-desk-envelopes .co-step')].some(section => text(section).includes(title)))
    ensure(!repeated.length, 'Activity repeats what waits on the owner in the Inbox: ' + repeated.join(', '))
    // A run GitHub did not answer for is in the quiet, folded GitHub did not answer section.
    ensure(!finished.includes('Unanswered by GitHub') && deskSection('GitHub did not answer')?.classList.contains('is-quiet'), 'The run GitHub did not answer for is not set apart')
    await openSection('GitHub did not answer')
    ensure(runRows('GitHub did not answer').join('|') === 'Unanswered by GitHub', 'GitHub did not answer held: ' + runRows('GitHub did not answer').join('|'))
    await captureShot('agent-runs-finished')
    checks.push({ name: 'Activity puts the agents at work first, and Agents lists what is over by its PR\'s own title, an unfinished review on a PR that waits on others and a run in an unknown repository, sets apart what GitHub did not answer for, and repeats nothing the Inbox lists', status: 'pass' })
    // Pull requests: Mine and Others split the open PRs; a chain reads Part 1 of 2.
    await openDeskView('Pull requests')
    await pickFilter('Mine')
    await until(() => rowOf('First of a chain'), 'Mine did not list the chain')
    ensure(text(rowOf('First of a chain')).includes('Part 1 of 2') && text(rowOf('Second of a chain')).includes('Part 2 of 2'), 'The chain did not read Part 1 of 2 and Part 2 of 2')
    ensure(rowOf('Approved change') && text(rowOf('Approved change').querySelector('.co-row-status')) === 'ready to merge', 'Mine listed: ' + viewRows().map(node => text(node)).join(' | '))
    ensure(!rowOf('Contribution 7') && !rowOf('Reviewed again'), 'Mine lists someone else\'s PR: ' + viewRows().map(node => text(node.querySelector('.co-desk-row-title'))).join(' | '))
    // The soft fill behind a status keeps the row's height, and two statuses side by side do not touch.
    const status = rowOf('Approved change').querySelector('.co-row-status'), pair = status.cloneNode(true)
    const rowHeights = () => [...document.querySelectorAll('.co-desk-item')].filter(node => node.getClientRects().length).map(node => node.getBoundingClientRect().height.toFixed(1)).join(' ')
    status.after(pair)
    ensure(pair.getBoundingClientRect().left - status.getBoundingClientRect().right >= 4 - .01, 'The fills of two statuses touch')
    const filled = rowHeights(), plain = document.createElement('style')
    ensure(getComputedStyle(status).backgroundColor !== 'rgba(0, 0, 0, 0)', 'The status has no fill')
    plain.textContent = '.co-root .co-row-status { margin:0 !important; padding:0 !important; background:none !important; }'
    document.body.append(plain)
    ensure(rowHeights() === filled, 'The fill made a row taller: ' + filled + ' from ' + rowHeights())
    plain.remove(); pair.remove()
    checks.push({ name: 'the soft fill behind a status leaves its words where plain words would stand', status: 'pass' })
    await pickFilter('Others')
    await until(() => rowOf('Contribution 7'), 'Others did not list someone else\'s PR')
    ensure(!rowOf('First of a chain') && !rowOf('Approved change'), 'Others lists a PR of the owner\'s')
    const views = query('.co-desk-seg')
    ensure(window.innerWidth !== 390 || views.scrollWidth <= views.clientWidth, 'The four views do not fit a 390px phone: ' + views.scrollWidth + ' of ' + views.clientWidth)
    checks.push({ name: 'Pull requests splits the owner\'s PRs (Mine, a chain reading Part 1 of 2) from everyone else\'s (Others)', status: 'pass' })
    await captureShot('desk-my-prs')
    // Merged: what GitHub says merged this week, by anyone, and what only a local record knows, each once.
    await pickFilter('Merged')
    await until(() => rowOf('Merged by a teammate') && rowOf('Merged contribution'), () => 'Merged listed: ' + viewRows().map(node => text(node)).join(' | '))
    ensure(/^project · #33 · teammate · /.test(text(rowOf('Merged by a teammate').querySelector('.co-desk-row-over'))), 'The teammate\'s merge said: ' + text(rowOf('Merged by a teammate')))
    ensure(viewRows().filter(node => text(node.querySelector('.co-desk-row-over')).includes('#12 ')).length === 1 && viewRows().length === 2 && text(deskFilter('Merged')) === 'Merged2', 'A PR both GitHub and a local record know was listed twice, or the count is off: ' + viewRows().map(node => text(node)).join(' | ') + ' / ' + text(deskFilter('Merged')))
    checks.push({ name: 'Merged lists a merge by someone else from GitHub\'s search and what only a local record knows, with no PR twice', status: 'pass' })
    await captureShot('desk-my-prs-merged')
    await click(rowOf('Merged contribution').querySelector('button'))
    await until(() => query('.co-desk-back') && text(query('.co-pull-page')).includes('Merged contribution'), 'A merged row did not open its PR page')
    await until(() => text(query('.co-pull-page .co-pr-state')) === 'Merged', 'The merged PR page does not say Merged in its state')
    ensure(!query('.co-next-step'), 'The merged PR page drew a next-step panel: ' + text(query('.co-next-step')))
    await captureShot('merged-pr-page')
    checks.push({ name: 'a merged row opens its PR page, with nothing left to do on it', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// The Compact Desktop Rule (DESIGN.md): what the input and the pane's width each decide. The mouse set's text and controls follow the input, its
// 26px title and its tighter list air are the desktop layout's, so a pane under 681px keeps the phone's, with a mouse or without. A wide pane
// without a mouse (an iPad in landscape) keeps the old sizes. Each viewport the suite runs (desktop, narrow, touch, phone, finger) asserts its own row.
window.runDensityChecks = async () => {
  const checks = []
  const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches, wide = window.innerWidth > 680
  const kind = (mouse ? 'a mouse' : 'a touch screen') + (wide ? ' over 680px wide' : ' at 680px wide or under')
  try {
    await mountDeskApp()
    await until(() => query('.co-desk-row'), 'The Desk drew no row to measure')
    const style = (selector, make) => {
      const probe = make ? make() : document.createElement('div')
      if (!make) probe.className = selector.slice(1)
      document.body.append(probe)
      const target = make ? probe.firstElementChild : probe, computed = getComputedStyle(target)
      const read = { padTop: computed.paddingTop, padBottom: computed.paddingBottom, padSide: computed.paddingLeft, minHeight: computed.minHeight, gap: computed.gap }
      probe.remove()
      return read
    }
    const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    const seen = {
      title: token('--co-text-title'), body: token('--co-text-body'), control: token('--co-control-height'), reach: token('--co-tap-reach'),
      envelopes: style('.co-desk-envelopes').gap, deskRow: style('.co-desk-item').padTop, prRow: style('.co-pr-row').padTop, sourceRow: style('.co-source-row'),
      quiet: style('', () => { const box = document.createElement('div'); box.className = 'co-quiet-projects'; box.innerHTML = '<summary></summary>'; return box }).minHeight,
    }
    // Rows copied from the phone block's values (workspace-theme.js), the mouse block's, and the desktop layout's own for a touch screen.
    const phone = { title: '22px', envelopes: '10px', deskRow: '10px', prRow: '6px', sourceMin: '0px', sourceSide: '4px', quiet: '44px' }
    const desktop = { title: '28px', envelopes: '16px', deskRow: '11px', prRow: '8px', sourceMin: '68px', sourceSide: '12px', quiet: '52px' }
    const compact = { title: '26px', envelopes: '14px', deskRow: '9px', prRow: '7px', sourceMin: '64px', sourceSide: '10px', quiet: '46px' }
    const expected = !wide ? phone : mouse ? compact : desktop
    const actual = { title: seen.title, envelopes: seen.envelopes, deskRow: seen.deskRow, prRow: seen.prRow, sourceMin: seen.sourceRow.minHeight, sourceSide: seen.sourceRow.padSide, quiet: seen.quiet }
    ensure(JSON.stringify(actual) === JSON.stringify(expected), kind + ' measured ' + JSON.stringify(actual) + ', not ' + JSON.stringify(expected))
    checks.push({ name: kind + ' takes ' + (!wide ? 'the phone\'s title and list air' : mouse ? 'the compact title and list air' : 'the desktop title and list air'), status: 'pass' })
    // The text and the control follow the input at any width: a mouse is 14px body and a 36px control tapped 36; a touch screen keeps its own.
    const textAndControl = mouse ? { body: '14px', control: '36px', reach: '0px' } : { body: wide ? '16px' : '15px', control: wide ? '44px' : '38px', reach: wide ? '0px' : '3px' }
    ensure(seen.body === textAndControl.body && seen.control === textAndControl.control && seen.reach === textAndControl.reach,
      kind + ' text and control were ' + JSON.stringify({ body: seen.body, control: seen.control, reach: seen.reach }) + ', not ' + JSON.stringify(textAndControl))
    checks.push({ name: kind + ' takes ' + (mouse ? 'the mouse' : 'the touch') + ' text and control', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// Your own PR with nobody asked yet: Request review is a labelled button beside Actions (the person icon stays Assign), the sheet
// offers the repository's people except you, and who was asked then shows in the Review tab with one badge each.
window.runRequestReviewChecks = async () => {
  const checks = []
  const button = label => [...document.querySelectorAll('button')].find(node => text(node) === label)
  const sheetButton = label => [...(query('.co-review-window')?.querySelectorAll('button') || [])].find(node => text(node) === label)
  const sideways = () => document.documentElement.scrollWidth <= window.innerWidth
  const openPage = async () => {
    // An own PR waiting on its reviewers is no Inbox row: it is listed under Pull requests.
    await openDeskView('Pull requests')
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('.co-pr-detail-actions'), 'The PR page did not open')
  }
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    calls.reviewRequests.length = 0
    window.reviewRequestEvents = []
    window.fixtureAssignees = ['reconnected-owner', 'teammate', 'second-reviewer', 'new-colleague', 'a-reviewer-with-the-longest-login-1234']
    // 0. A Möbius whose platform cannot ask for the review yet offers no button: the page is as it always was, and Assign stays.
    window.fixtureCapabilities = { request_rereview_now: true, ask_approval_now: true, merge_now: true, pr_machine: true }
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' }, reviewRequests: { totalCount: 0, nodes: [] } } })
    await openPage()
    // A resting state draws no next-step panel: the state under the title carries the machine's label.
    ensure(text(query('.co-gh-pr-sub .co-pr-stands')).includes('No reviewer'), 'The page still said it waits on reviewers: ' + text(query('.co-gh-pr-sub')))
    ensure(![...query('.co-pr-detail-actions').querySelectorAll('button')].some(node => text(node) === 'Request review'), 'A Möbius that cannot ask for the review offered the button')
    ensure(query('.co-pr-detail-actions [aria-label="Assign"]'), 'Assign went missing on a Möbius without Request review')
    checks.push({ name: 'with nobody asked the PR says so instead of waiting on reviewers, and a Möbius whose platform cannot ask for the review yet shows no Request review button, and Assign stays', status: 'pass' })
    await captureShot('request-review-page-before')
    // 1. Nobody was asked: the button is there, and Ask for re-review has no one to name.
    window.fixtureCapabilities = { request_review_now: true, request_rereview_now: true, ask_approval_now: true, merge_now: true, pr_machine: true }
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' }, reviewRequests: { totalCount: 0, nodes: [] } } })
    await openPage()
    const toolbar = query('.co-pr-detail-actions')
    const labels = [...toolbar.querySelectorAll('button, a')].map(node => text(node) || node.getAttribute('aria-label') || '')
    ensure(labels.indexOf('Request review') === labels.indexOf('Actions') + 1 && labels.indexOf('Actions') >= 0, 'Request review was not right after Actions: ' + labels.join(' | '))
    ensure(toolbar.querySelector('[aria-label="Assign"]'), 'The Assign icon went missing: ' + labels.join(' | '))
    // A bare icon with a mouse; on a touch screen (no hover to show the tooltip) it says its own word and nothing else.
    ensure(toolbar.querySelector('[aria-label="Assign"]').innerText.trim() === (matchMedia('(hover: none)').matches ? 'Assign' : ''), 'Assign must stay a bare icon, apart from Request review, and say only Assign on a touch screen')
    ensure(!button('Request review').classList.contains('co-btn-primary'), 'Request review took the filled colour, which is the next step’s alone')
    ensure(sideways(), 'The PR page scrolls sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    const bar = toolbar.getBoundingClientRect()
    ensure(bar.left >= 0 && bar.right <= window.innerWidth, 'The buttons ran off the screen: ' + Math.round(bar.left) + ' to ' + Math.round(bar.right) + ' of ' + window.innerWidth)
    checks.push({ name: 'Request review is a labelled button right beside Actions, and the Assign icon stays apart from it', status: 'pass' })
    await captureShot('request-review-page')
    // 2. The sheet offers everyone but you, with nobody ticked.
    await click(button('Request review'))
    await until(() => query('.co-review-window') && query('.co-review-window [role=checkbox]'), 'The Request review sheet did not list people: ' + text(query('.co-review-window')))
    const sheet = () => text(query('.co-review-window'))
    const offered = [...document.querySelectorAll('.co-review-window [role=checkbox]')].map(box => box.textContent)
    ensure(offered.length === 4 && !offered.some(label => label.includes('reconnected-owner')), 'The sheet offered: ' + offered.join(' | '))
    ensure([...document.querySelectorAll('.co-review-window [role=checkbox]')].every(box => box.getAttribute('aria-checked') === 'false'), 'Somebody was ticked for the owner')
    ensure(sheetButton('Request review')?.disabled, 'The sheet did not wait for a pick: ' + sheet())
    const box = query('.co-review-window').getBoundingClientRect()
    ensure(box.left >= 0 && box.right <= window.innerWidth && sideways(), 'The sheet ran off the screen: ' + Math.round(box.left) + ' to ' + Math.round(box.right) + ' of ' + window.innerWidth)
    await captureShot('request-review-sheet')
    checks.push({ name: 'the sheet offers the repository’s people except you, nobody ticked', status: 'pass' })
    // 3. Tick two people, ask: the platform gets exactly them, and the sheet says they were asked.
    const boxes = [...document.querySelectorAll('.co-review-window [role=checkbox]')]
    await click(boxes.find(item => item.textContent.includes('new-colleague')))
    await click(boxes.find(item => item.textContent.includes('teammate')))
    ensure(sheet().includes('Request review #7'), 'The title moved with the ticks: ' + sheet())
    await captureShot('request-review-sheet-ticked')
    await click(sheetButton('Request review'))
    await until(() => calls.reviewRequests.length === 1, 'Nothing was sent to the platform')
    const sent = calls.reviewRequests[0]
    ensure(sent.repo === 'owner/project' && sent.number === 7 && sent.head_sha === HEAD && sent.reviewers.slice().sort().join() === 'new-colleague,teammate', 'The platform got: ' + JSON.stringify(sent))
    await until(() => sheet().includes('Review requested'), 'The sheet did not say it was done: ' + sheet())
    checks.push({ name: 'asking sends one review request naming only the people ticked, and says they were asked', status: 'pass' })
    await click(button('Done'))
    // 4. The Review tab lists who was asked, newest first, one badge each; an assignee is not among them.
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' }, assignees: { nodes: [{ login: 'assigned-only' }] },
      reviewRequests: { totalCount: 2, nodes: [{ requestedReviewer: { __typename: 'User', login: 'teammate' } }, { requestedReviewer: { __typename: 'User', login: 'new-colleague' } }] },
      reviews: { totalCount: 2, nodes: [{ fullDatabaseId: '901', state: 'COMMENTED', submittedAt: '2026-11-09T09:00:00Z', commit: { oid: HEAD }, author: { login: 'teammate' } },
        { fullDatabaseId: '902', state: 'APPROVED', submittedAt: '2026-11-09T10:00:00Z', commit: { oid: HEAD }, author: { login: 'second-reviewer' } }] } } })
    window.reviewRequestEvents = [
      { createdAt: '2026-11-09T08:00:00Z', requestedReviewer: { __typename: 'User', login: 'teammate' } },
      { createdAt: '2026-11-09T09:30:00Z', requestedReviewer: { __typename: 'User', login: 'second-reviewer' } },
      { createdAt: '2026-11-09T12:20:00Z', requestedReviewer: { __typename: 'User', login: 'teammate' } },
      { createdAt: '2026-11-09T12:21:00Z', requestedReviewer: { __typename: 'User', login: 'new-colleague' } }]
    window.pullReviews = [['teammate', 901, 'COMMENTED', '09'], ['second-reviewer', 902, 'APPROVED', '10']]
      .map(([login, id, state, hour]) => ({ id, state, body: 'Review of ' + login, user: { login }, submitted_at: '2026-11-09T' + hour + ':00:00Z' }))
    await openPage()
    await click([...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Review')))
    await until(() => query('.co-reviewers'), 'The Review tab did not list who reviews: ' + text(query('.co-pr-detail-body')))
    const rows = [...document.querySelectorAll('.co-reviewer')].map(node => text(node))
    ensure(rows.length === 3 && rows[0].includes('new-colleague') && rows[0].includes('Waiting') && rows[1].includes('teammate') && rows[1].includes('Requested again') && rows[1].includes('Waiting for another review') && rows[2].includes('second-reviewer') && rows[2].includes('Approved'), 'The reviewers were: ' + rows.join(' || '))
    ensure(!text(query('.co-reviewers')).includes('assigned-only'), 'An assignee was listed as a reviewer')
    const card = query('.co-reviewers').getBoundingClientRect()
    ensure(card.left >= 0 && card.right <= window.innerWidth && sideways(), 'The reviewers card ran off the screen: ' + Math.round(card.left) + ' to ' + Math.round(card.right) + ' of ' + window.innerWidth)
    ensure([...document.querySelectorAll('.co-reviewer')].every(row => row.getBoundingClientRect().right <= window.innerWidth), 'A reviewer row ran off the screen')
    await captureShot('requested-reviewers-review-tab')
    // A row whose person wrote something opens it in the comments; one that only waits is no button.
    ensure([...document.querySelectorAll('.co-reviewer')].map(row => row.tagName).join() === 'DIV,BUTTON,BUTTON', 'Not just the reviews that were written open')
    await click([...document.querySelectorAll('button.co-reviewer')].find(row => text(row).includes('teammate')))
    await until(() => document.activeElement?.dataset.comment === '901', 'The row did not open the review, focus is on: ' + text(document.activeElement).slice(0, 80))
    window.pullReviews = null
    checks.push({ name: 'a reviewer row opens what that person wrote in the comments', status: 'pass' })
    // Three approvals, of which one counts, and a team, which GitHub does not name.
    const approvedAt = (login, hour, commit, extra) => ({ fullDatabaseId: '9' + hour, state: 'APPROVED', submittedAt: '2026-11-09T' + hour + ':00:00Z', commit: { oid: commit }, authorCanPushToRepository: true, author: { login, __typename: 'User' }, ...extra })
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' },
      reviewRequests: { totalCount: 1, nodes: [{ requestedReviewer: null }] },
      reviews: { totalCount: 3, nodes: [approvedAt('teammate', '10', HEAD), approvedAt('second-reviewer', '11', 'b'.repeat(40)), approvedAt('visitor', '12', HEAD, { authorCanPushToRepository: false })] } } })
    window.reviewRequestEvents = [{ createdAt: '2026-11-09T13:00:00Z', requestedReviewer: null }]
    await openPage()
    await click([...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Review')))
    await until(() => query('.co-reviewers'), 'The Review tab did not list who reviews: ' + text(query('.co-pr-detail-body')))
    await captureShot('reviews-that-do-not-count')
    const stands = [...document.querySelectorAll('.co-reviewer')].map(row => text(row.querySelector('strong')) + ': ' + text(row.querySelector('.co-row-status'))).join(', ')
    ensure(stands === 'A team: Waiting, visitor: Approved, does not count, second-reviewer: Approved an older version, teammate: Approved', 'The reviews stood as: ' + stands)
    checks.push({ name: 'an approval that is old or does not count says so, and a team that was asked is listed', status: 'pass' })
    checks.push({ name: 'the Review tab lists who was asked with the day and one badge each, a new request after an earlier review reads as another review awaited, and an assignee is not listed', status: 'pass' })
    // 5. Someone is asked now, so the page's own button stepped aside and Actions offers asking one more.
    ensure(!query('.co-request-review'), 'The Request review button stayed although someone was already asked')
    await click(query('[aria-label="Choose an action for PR 7"]'))
    const another = () => [...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === 'Request another review')
    await until(another, 'Actions did not offer Request another review: ' + [...document.querySelectorAll('[role=menuitem] strong')].map(node => text(node)).join(' | '))
    await captureShot('request-another-review-menu')
    checks.push({ name: 'once someone was asked the page button steps aside and Actions offers Request another review', status: 'pass' })
    // 6. The longest GitHub login wraps instead of pushing the screen sideways.
    await click(another())
    await until(() => query('.co-review-window [role=checkbox]'), 'The sheet did not open for the long login')
    ensure(text(query('.co-review-window')).includes('a-reviewer-with-the-longest-login-1234'), 'The long login was not offered')
    const longBox = query('.co-review-window').getBoundingClientRect()
    ensure(longBox.left >= 0 && longBox.right <= window.innerWidth && sideways(), 'The sheet with a long login ran off the screen')
    await captureShot('request-review-long-login')
    checks.push({ name: 'the longest GitHub login wraps in the sheet without pushing the screen sideways', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    delete window.fixtureAssignees
    delete window.reviewRequestEvents
    window.fixtureCapabilities = undefined
  }
}

// The PR list of your own project: where Assign was, your own PRs offer Request review (Assign stays on PRs that are not yours), and
// ticked PRs get one Request review in the tray, each with its own request.
window.runRequestReviewListChecks = async () => {
  const checks = []
  const button = (label, scope = document) => [...scope.querySelectorAll('button')].find(node => text(node) === label)
  const sideways = () => document.documentElement.scrollWidth <= window.innerWidth
  const row = number => query('.co-pr-row[data-pr="owner/project#' + number + '"]')
  const sheet = () => text(query('.co-review-window'))
  // The side menu on a wide screen; on a phone the Projects chip opens the directory.
  const openProject = async () => {
    await until(deskOpen, 'The desk did not open')
    if (getComputedStyle(query('.co-rail')).display !== 'none') {
      await until(() => query('.co-rail-item.is-project'), 'The project was not in the side menu')
      await click(query('.co-rail-item.is-project'))
    } else {
      await click(reposTab())
      await until(() => query('.co-source-row'), 'The project directory did not open')
      await click(query('.co-source-row'))
    }
  }
  const tick = async name => click([...document.querySelectorAll('.co-review-window [role=checkbox]')].find(box => box.textContent.includes(name)))
  const facts = { mergeable: 'MERGEABLE', reviewDecision: null, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, reviewThreads: { nodes: [] }, comments: { totalCount: 2 } }
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    calls.reviewRequests.length = 0
    window.fixtureAssignees = ['reconnected-owner', 'teammate', 'second-reviewer', 'new-colleague']
    window.fixtureCapabilities = { request_review_now: true, request_rereview_now: true, ask_approval_now: true, merge_now: true, pr_machine: true }
    Object.assign(pulls[1], facts, { author: { login: 'reconnected-owner' }, reviewRequests: { totalCount: 0, nodes: [] } })
    // A third PR that is someone else's: it keeps Assign, and no selection that includes it can ask.
    pulls.push(pull(9, { ...facts, author: { login: 'someone-else' }, reviewRequests: { totalCount: 0, nodes: [] } }))
    await mountDeskApp({ pullPatch: { author: { login: 'reconnected-owner' }, reviewRequests: { totalCount: 0, nodes: [] }, comments: { totalCount: 2 } } })
    await until(deskOpen, 'The Desk did not render')
    await openProject()
    await until(() => document.querySelectorAll('.co-pr-row').length === 3, 'The PR list did not show all three PRs: ' + text(query('main')).slice(0, 400))
    // 1. Where Assign was, your own PRs offer Request review; the assignee of #8 stays visible beside it.
    ensure(row(7).querySelector('[aria-label="Request review on PR 7"]') && !row(7).querySelector('[aria-label="Assign PR 7"]'), 'PR 7 offered: ' + [...row(7).querySelectorAll('.co-pr-aside button')].map(node => node.getAttribute('aria-label')).join(' | '))
    ensure(row(8).querySelector('[aria-label="Request review on PR 8"]') && row(8).querySelector('.co-pr-aside .co-gh-avatars'), 'PR 8 lost its request button or its assignee')
    ensure(sideways(), 'The list scrolls sideways')
    checks.push({ name: 'your own PRs offer Request review where Assign was, and an assignee stays visible', status: 'pass' })
    // The comment count is the last thing before Actions, so it holds one place down the list whether a row offers the wide
    // Request review, the Assign icon or an assignee before it. A phone's rows carry no count.
    const counts = [7, 8, 9].map(number => row(number).querySelector('.co-pr-comments'))
    ensure(counts.every(Boolean), 'A row lost its comment count')
    if (getComputedStyle(counts[0]).display !== 'none') {
      const rights = counts.map(node => Math.round(node.getBoundingClientRect().right))
      ensure(new Set(rights).size === 1, 'The comment counts do not line up down the list: ' + rights.join(' | '))
      ensure(counts.every(node => node.nextElementSibling?.classList.contains('co-agent-menu')), 'A comment count is not right before Actions')
    }
    checks.push({ name: 'the comment count holds one place down the list, right before Actions', status: 'pass' })
    // #9 is someone else's and asked nobody: only a PR that asked for the owner's review says it waits for it.
    ensure(!/your review/.test(text(row(9))), 'A PR that asked nobody said it waits for the owner: ' + text(row(9)))
    await captureShot('request-review-list')
    // 2. One row: the sheet asks about that PR alone and sends one request.
    await click(row(7).querySelector('[aria-label="Request review on PR 7"]'))
    await until(() => query('.co-review-window [role=checkbox]'), 'The row sheet did not list people: ' + sheet())
    ensure(sheet().includes('Request review #7'), 'The row sheet said: ' + sheet())
    await tick('teammate')
    await click(button('Request review', query('.co-review-window')))
    await until(() => calls.reviewRequests.length === 1, 'Nothing was sent for the row')
    ensure(calls.reviewRequests[0].number === 7 && calls.reviewRequests[0].reviewers.join() === 'teammate', 'The row request was ' + JSON.stringify(calls.reviewRequests[0]))
    await until(() => sheet().includes('Review requested'), 'The row sheet did not say it was done: ' + sheet())
    await click(button('Done', query('.co-review-window')))
    checks.push({ name: 'the row button asks for one PR and sends exactly one request', status: 'pass' })
    // 3. Two PRs ticked: one Request review in the tray, each PR gets its own request.
    await click(row(7).querySelector('input[type=checkbox]')); await click(row(8).querySelector('input[type=checkbox]'))
    await until(() => button('Request review', query('.co-pr-box-head')), 'The tray offered no Request review')
    ensure(!button('Request review', query('.co-pr-box-head')).disabled && button('Assign', query('.co-pr-box-head')), 'The tray buttons were wrong')
    await captureShot('request-review-list-selected')
    await click(button('Request review', query('.co-pr-box-head')))
    await until(() => query('.co-review-window [role=checkbox]'), 'The tray sheet did not list people')
    ensure(sheet().includes('Request review 2 PRs') && sheet().includes('#7') && sheet().includes('#8'), 'The tray sheet said: ' + sheet())
    const box = query('.co-review-window').getBoundingClientRect()
    ensure(box.left >= 0 && box.right <= window.innerWidth && sideways(), 'The tray sheet ran off the screen')
    await tick('new-colleague')
    await captureShot('request-review-list-sheet')
    await click(button('Request review', query('.co-review-window')))
    await until(() => calls.reviewRequests.length === 3, 'The two requests were not sent: ' + calls.reviewRequests.length)
    ensure(calls.reviewRequests.slice(1).map(item => item.number + ':' + item.reviewers.join()).join(' ') === '7:new-colleague 8:new-colleague', 'The requests were ' + JSON.stringify(calls.reviewRequests.slice(1)))
    await until(() => sheet().includes('Review requested') && sheet().includes('2 PRs'), 'The tray sheet did not say it was done: ' + sheet())
    await click(button('Done', query('.co-review-window')))
    checks.push({ name: 'with two PRs ticked the tray asks once and each PR gets its own request', status: 'pass' })
    // 4. A PR that is not yours keeps Assign, and a selection that includes it cannot ask.
    ensure(row(7).querySelector('[aria-label="Request review on PR 7"]'), 'Your PR lost its button')
    ensure(!row(9).querySelector('[aria-label^="Request review"]') && row(9).querySelector('[aria-label="Assign PR 9"]'), 'PR 9 offered: ' + [...row(9).querySelectorAll('.co-pr-aside button')].map(node => node.getAttribute('aria-label')).join(' | '))
    await click(row(7).querySelector('input[type=checkbox]')); await click(row(9).querySelector('input[type=checkbox]'))
    await until(() => button('Request review', query('.co-pr-box-head')), 'The tray offered no Request review for a mixed selection')
    const mixed = button('Request review', query('.co-pr-box-head'))
    ensure(mixed.disabled && mixed.title === 'Only your own PRs can ask for a review.', 'A mixed selection could ask: ' + mixed.disabled + ' / ' + mixed.title)
    checks.push({ name: 'a PR that is not yours keeps Assign, and a selection that includes it cannot ask', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    delete window.fixtureAssignees
    pulls.length = 2
    Object.assign(pulls[1], { author: { login: 'owner' } })
    window.fixtureCapabilities = undefined
  }
}

// A repository with a GitHub update, or not compared yet, links to the one place that deals with it: Settings for Möbius, the
// App Store for an app. The link sits under the row's text, beside its button, and asks the host to open the place.
window.runRepositoryLinkChecks = async () => {
  const checks = []
  const asked = []
  const listen = event => { if (event.data?.type?.startsWith('moebius:open-')) asked.push(event.data) }
  window.addEventListener('message', listen)
  try {
    const base = { available: true, canonical_repo: 'owner/thing', origin: { sha: HEAD }, base_sha: HEAD }
    root.render(<div className="co-root"><style>{CSS}</style><div className="co-source-group">
      <ProjectRow project={{ ...base, key: 'platform', name: 'Möbius', kind: 'platform', incomingFiles: 2 }} selected={false} onSelect={() => {}} />
      <ProjectRow project={{ ...base, key: 'app:fixture', name: 'Fixture project', kind: 'app' }} check={{ newCommits: 3 }} selected={false} onSelect={() => {}} />
      <ProjectRow project={{ ...base, key: 'app:quiet', name: 'Quiet project', kind: 'app' }} selected={false} onSelect={() => {}} />
    </div></div>)
    await until(() => document.querySelectorAll('.co-source-row-wrap').length === 3, 'The rows did not render')
    const links = [...document.querySelectorAll('.co-source-row-link button')]
    ensure(links.length === 2 && links.map(link => text(link)).join('|') === 'Open Settings|Open App Store', 'The links were: ' + links.map(link => text(link)).join('|'))
    ensure(!document.querySelector('.co-source-row-wrap:nth-child(3) .co-source-row-link'), 'A quiet repository got a link')
    document.querySelectorAll('.co-source-row-link').forEach(link => ensure(!link.closest('.co-source-row'), 'A link sits inside the row\'s own button'))
    const row = document.querySelector('.co-source-row-wrap'), facts = row.querySelector('.co-source-row-facts span'), label = row.querySelector('.co-source-row-link button')
    ensure(Math.abs(label.getBoundingClientRect().left - facts.getBoundingClientRect().left) <= 2, 'The link is not lined up with the row\'s text: ' + Math.round(label.getBoundingClientRect().left) + ' against ' + Math.round(facts.getBoundingClientRect().left))
    ensure(row.getBoundingClientRect().bottom >= label.getBoundingClientRect().bottom, 'The link hangs below the row, outside what lights up under the pointer')
    ensure(label.getBoundingClientRect().top >= row.querySelector('.co-source-row').getBoundingClientRect().bottom - 16, 'The link is not under the row\'s text')
    await captureShot('repository-row-links')
    await click(links[0]); await click(links[1])
    ensure(asked.map(message => message.type + (message.appId || '')).join('|') === 'moebius:open-settings|moebius:open-appstore', 'The host was asked: ' + JSON.stringify(asked))
    checks.push({ name: 'a repository with an update links to Settings or the App Store', status: 'pass' })

    // The Send menu of an unsent PR's page: its button stands at the left edge, so the menu opens to the right of it and stays on the screen.
    root.render(<div className="co-root"><style>{CSS}</style><article className="co-pr-detail co-pr-page"><div className="co-pr-detail-actions"><div className="co-record-send"><OpenSplitButton stage="ready" count={1} onOpen={() => {}} /></div></div></article></div>)
    await until(() => query('.co-split-more'), 'The Send button did not render')
    await click(query('.co-split-more'))
    const menu = query('.co-split-list').getBoundingClientRect(), send = query('.co-split-main').getBoundingClientRect()
    ensure(menu.left >= 0 && menu.right <= window.innerWidth && Math.abs(menu.left - Math.max(send.left, 0)) <= 16, 'The Send menu runs from ' + Math.round(menu.left) + ' to ' + Math.round(menu.right) + ', its button starts at ' + Math.round(send.left))
    checks.push({ name: 'the Send menu of an unsent PR opens inside the screen, under its button', status: 'pass' })
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The page scrolls sideways')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main') || document.body).slice(0, 2000), forbidden: calls.forbidden }
  } finally {
    window.removeEventListener('message', listen)
  }
}

// The whole app on a fresh page: Add repository is a window over the page, opened from the side list's title row (or, on a phone where
// that list is hidden, from the All repositories list). It can be filled in and sent, and the side list's search that finds nothing offers it
// with the typed words already in the field.
window.runRepositoryPickerChecks = async () => {
  const checks = []
  // What a person can use: inside the window, inside every box that clips it, and the thing a click at its centre lands on.
  const usable = (node, label) => {
    const rect = node.getBoundingClientRect()
    ensure(rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight, label + ' is outside the window: left=' + Math.round(rect.left) + ', right=' + Math.round(rect.right))
    for (let box = node.parentElement; box; box = box.parentElement) {
      const style = getComputedStyle(box), outer = box.getBoundingClientRect()
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
      ensure(rect.left >= outer.left - 1 && rect.right <= outer.right + 1 && rect.top >= outer.top - 1 && rect.bottom <= outer.bottom + 1,
        label + ' is clipped by ' + (box.className || box.tagName) + ': ' + [rect.left, rect.right, rect.top, rect.bottom].map(Math.round) + ' not in ' + [outer.left, outer.right, outer.top, outer.bottom].map(Math.round))
      // A modal window is drawn in the top layer, above every box it sits in, so those boxes cannot clip it.
      if (box.matches('dialog:modal')) break
    }
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
    ensure(hit === node || node.contains(hit), label + ' cannot be clicked: ' + (hit?.className || hit?.tagName))
  }
  // Adding a repository opens it, which leaves the directory: come back to it, on the side list or (on a phone) the way back from the opened repository.
  const toDirectory = async () => {
    if (query('.co-directory-add')) return
    if (getComputedStyle(query('.co-rail')).display !== 'none') await click(button(NAMES.openDirectory, query('.co-rail')), 'The side list has no way to the full directory')
    else await click(button('Back to repositories') || reposTab())
    await until(() => query('.co-directory-add'), 'The All repositories list did not open')
  }
  const fillAndAdd = async (trigger, where) => {
    await click(trigger, 'No Add repository button in ' + where)
    await until(() => query('dialog[open] #co-repository-name'), 'Add repository did not open its window in ' + where)
    const dialog = query('dialog[open]'), input = query('#co-repository-name', dialog)
    usable(input, 'The repository field in ' + where); usable(button('Cancel', dialog), 'The Cancel button in ' + where)
    await fill(input, 'team/community')
    await until(() => button('Add team/community', dialog) && !button('Add team/community', dialog).disabled, 'The window did not find the repository typed in ' + where)
    usable(button('Add team/community', dialog), 'The Add button in ' + where)
    await click(button('Add team/community', dialog))
    await until(() => values.get('followed-repositories.json')?.includes('team/community'), 'The repository typed in ' + where + ' was not saved')
    await until(() => !query('dialog[open]'), 'The window in ' + where + ' stayed open after adding')
    // Back to the saved list this scenario began with, so the next window's save is waited for on its own.
    values.set('followed-repositories.json', ['owner/project'])
  }
  try {
    await mountDeskApp()
    await until(deskOpen, 'The Desk did not render')
    if (getComputedStyle(query('.co-rail')).display !== 'none') {
      await captureShot('repositories-rail')
      await fill(query('.co-rail-search input'), 'proj')
      await until(() => text(query('.co-rail-status')).startsWith('1 repository matches'), 'The search did not narrow the list')
      await captureShot('repositories-rail-search')
      await click(button('Clear search', query('.co-rail')))
      await fillAndAdd(query('.co-rail-headrow .co-repository-trigger'), 'the side list')
      checks.push({ name: 'the side list opens Add repository as a window, and it can be filled in and sent', status: 'pass' })
      // A search that finds nothing offers to look it up on GitHub, with the words already in the window.
      await fill(query('.co-rail-search input'), 'zzzz-nothing')
      await until(() => text(query('.co-rail-status')).startsWith('Nothing called'), 'The search did not say it found nothing')
      await click(button('Look it up on GitHub', query('.co-rail')))
      await until(() => query('dialog[open] #co-repository-name')?.value === 'zzzz-nothing', 'The window did not open with the typed words')
      await click(button('Cancel', query('dialog[open]')))
      await until(() => !query('dialog[open]'), 'Cancel did not close the window')
      checks.push({ name: 'a search that finds nothing offers GitHub, and the window opens with the typed words', status: 'pass' })
      await click(button('Clear search', query('.co-rail')))
      await click(button(NAMES.openDirectory, query('.co-rail')), 'The side list has no way to the full directory')
    } else {
      await click(reposTab())
    }
    await until(() => query('.co-directory-add'), 'The All repositories list did not open')
    await fillAndAdd(button(NAMES.addRepository, query('.co-directory-add')), 'the All repositories list')
    checks.push({ name: 'the All repositories list opens Add repository as a window that can be filled in and sent', status: 'pass' })
    // A name alone is searched on GitHub: the answers are listed, one is chosen, and only then can it be added.
    await toDirectory()
    await click(button(NAMES.addRepository, query('.co-directory-add')))
    await until(() => query('dialog[open] #co-repository-name'), 'Add repository did not open for a name')
    await fill(query('dialog[open] #co-repository-name'), 'community')
    await until(() => query('dialog[open] .co-add-choices'), 'The window did not list the repositories GitHub found')
    ensure(document.querySelectorAll('dialog[open] .co-add-choices button').length === 2, 'The window did not list both answers')
    ensure(button('Add repository', query('dialog[open]')).disabled, 'Add was on before a repository was chosen')
    await captureShot('add-repository-choices')
    await click([...document.querySelectorAll('dialog[open] .co-add-choices button')].find(node => text(node).startsWith('team/community-docs')))
    ensure(button('Add team/community-docs', query('dialog[open]')) && !button('Add team/community-docs', query('dialog[open]')).disabled, 'Choosing an answer did not name it on the button')
    await click([...document.querySelectorAll('dialog[open] .co-add-choices button')].find(node => text(node).startsWith('team/community') && !text(node).startsWith('team/community-docs')))
    await click(button('Add team/community', query('dialog[open]')))
    await until(() => values.get('followed-repositories.json')?.includes('team/community'), 'The repository chosen from the answers was not saved')
    await until(() => !query('dialog[open]'), 'The window stayed open after adding the chosen repository')
    values.set('followed-repositories.json', ['owner/project'])
    checks.push({ name: 'a name alone lists what GitHub found, and only a chosen repository is added', status: 'pass' })
    // A link to a pull request reads as its repository.
    await toDirectory()
    await click(button(NAMES.addRepository, query('.co-directory-add')))
    await until(() => query('dialog[open] #co-repository-name'), 'Add repository did not open for a link')
    await fill(query('dialog[open] #co-repository-name'), 'https://github.com/team/community/pull/3')
    await until(() => button('Add team/community', query('dialog[open]')) && !button('Add team/community', query('dialog[open]')).disabled, 'A pull request link was not read as its repository')
    await captureShot('add-repository-link')
    await click(button('Cancel', query('dialog[open]')))
    await until(() => !query('dialog[open]'), 'Cancel did not close the window')
    checks.push({ name: 'a link to a pull request reads as its repository', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// The whole app on a fresh page: a review hands its PR to a reviewer helper and ends its own
// turn ("completed") while the review still says "reviewing". That is a review at work, not one
// that stopped: the Desk row and the PR page show the moving frame. Only a review the platform
// reports "interrupted" (nothing will wake it any more) asks the owner to run it again.
window.runReviewHelperWaitChecks = async () => {
  const checks = []
  const deskFrame = title => [...document.querySelectorAll('.co-frame')].find(node => text(node).includes(title))?.dataset.frame
  const helperRun = execution => reviewingRun(execution)
  const openPull = async () => {
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('.co-next-hint'), 'The PR page did not open')
  }
  try {
    reviewRuns.length = 0
    reviewRuns.push(helperRun('completed'))
    await mountDeskApp()
    await until(() => deskFrame('Contribution 7'), 'The Desk did not list the review request')
    ensure(deskFrame('Contribution 7') === 'reviewing', 'The Desk row of a review waiting on its helper did not wear the moving frame: ' + deskFrame('Contribution 7'))
    await captureShot('desk-review-at-work')
    await openPull()
    ensure(query('.co-frame[data-frame="reviewing"]') && !query('.co-tab-dot.is-waiting'), 'The PR page did not frame a review waiting on its helper as at work')
    ensure(text(query('.co-next-hint')) === 'An agent is working on it', 'The PR page said: ' + text(query('.co-next-hint')))
    checks.push({ name: 'a review whose own turn ended while its helper works is shown as at work', status: 'pass' })
    // The platform reports "interrupted" once nothing can wake the review: now it is the owner's move.
    await click(query('.co-desk-back'))
    await until(() => query('.co-desk-envelopes'), 'Back did not return to the Desk')
    reviewRuns[0].execution_state = 'interrupted'
    shownAgain()
    await until(() => deskFrame('Contribution 7') === 'verdict', 'The Desk row of an interrupted review did not hold the amber frame: ' + deskFrame('Contribution 7'))
    await captureShot('desk-review-stalled')
    await openPull()
    ensure(/^Agent (stopped|did not finish)/.test(text(query('.co-next-step'))), 'The PR page said: ' + text(query('.co-next-hint')))
    await captureShot('pr-page-review-stalled')
    checks.push({ name: 'a review the platform reports interrupted is shown as stopped', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// A Respond-to-feedback conversation is no review run: the platform lists it beside the runs. When it asks you
// something the PR page's status box offers that conversation from every tab, and the Review tab does not say it again.
window.runRespondAnswerChecks = async () => {
  const checks = []
  const deskFrame = title => [...document.querySelectorAll('.co-frame')].find(node => text(node).includes(title))?.dataset.frame
  const button = label => [...document.querySelectorAll('button')].find(node => text(node) === label)
  const reviewBody = () => text(query('.co-pr-detail-body'))
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    respondChats.push({ repo: 'owner/project', number: 7, state: 'needs_answer', chat_id: 'respond-chat-fixture' })
    await mountDeskApp()
    await until(() => deskFrame('Contribution 7') === 'verdict', 'The Desk row of a Respond chat that asks you did not hold the amber frame: ' + deskFrame('Contribution 7'))
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('.co-next-hint'), 'The PR page did not open')
    ensure(text(query('.co-next-hint')).startsWith('The agent has a question for you'), 'The panel said: ' + text(query('.co-next-hint')))
    // The conversation is known, so the panel opens it straight: Answer in chat is its one filled button and there is no pointer to the Review tab,
    // nor a button for the machine's own action (#186: a question is answered in its conversation, never through a detour).
    // On a phone the same button sits in the bar at the foot of the page instead (only one of the two is on screen).
    const panelAnswer = () => [...document.querySelectorAll('.co-next-step .co-btn-primary, .co-decision-bar button')].find(node => text(node) === NAMES.answerInChat && node.getClientRects().length > 0)
    ensure(panelAnswer() && !query('.co-next-pointer'), 'The panel did not offer Answer in chat in place of a pointer: ' + text(query('.co-next-step')))
    ensure(!button('Answer the agent') && [...document.querySelectorAll('.co-decision-bar button')].every(node => text(node) === NAMES.answerInChat), 'A button for the question other than Answer in chat is offered')
    checks.push({ name: 'a question has no Answer the agent button on the PR page: its panel opens the conversation with Answer in chat', status: 'pass' })
    // The Desk opens a PR whose frame is not idle on its Review tab, where the box above it is the one that says so.
    ensure(!reviewBody().includes('Waiting for your answer'), 'The Review tab said it a second time: ' + reviewBody())
    // From another tab the panel still answers: it opens the conversation itself and leaves the owner on that tab.
    const sent = []
    Object.defineProperty(window, 'parent', { configurable: true, value: { postMessage(message, target) { sent.push([message, target]) } } })
    await click([...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Conversation')))
    await until(() => panelAnswer(), 'The panel did not keep Answer in chat on screen from the Comments tab')
    await click(panelAnswer())
    ensure(sent.length === 1 && sent[0][0].type === 'moebius:open-chat' && sent[0][0].chatId === 'respond-chat-fixture', 'The panel\'s Answer in chat sent: ' + JSON.stringify(sent))
    sent.length = 0
    checks.push({ name: 'the panel opens the question\'s conversation from another tab', status: 'pass' })
    // Where the conversation is not known there is nowhere to send the owner, so nothing is offered.
    respondChats[0].chat_id = ''
    shownAgain()
    await until(() => !panelAnswer(), 'The panel kept Answer in chat for a conversation it does not know')
    ensure(!query('.co-next-pointer') && text(query('.co-next-hint')).startsWith('The agent has a question for you'), 'The panel said: ' + text(query('.co-next-step')))
    respondChats[0].chat_id = 'respond-chat-fixture'
    shownAgain()
    await until(panelAnswer, 'The panel did not offer Answer in chat again')
    ensure(query('.co-gh-chat-link'), 'The PR header has no link to the Respond conversation')
    checks.push({ name: 'a question whose conversation is not known offers no button that leads nowhere', status: 'pass' })
    // The same chat at work: nothing to answer, and the box says an agent is on it.
    respondChats[0].state = 'running'
    shownAgain()
    await until(() => text(query('.co-next-hint')) === 'An agent is working on it', 'The panel did not follow the chat to working: ' + text(query('.co-next-hint')))
    ensure(!query('.co-next-pointer') && !reviewBody().includes('Working on feedback'), 'A working chat still showed the question state: ' + reviewBody())
    // While the agent works, the panel itself opens that agent's conversation, on a phone too.
    const openedBefore = sent.length
    ensure(text(query('.co-next-chat')) === NAMES.openChat && query('.co-next-chat').getBoundingClientRect().height >= 44, 'The working panel did not offer Open chat: ' + text(query('.co-next-step')))
    await captureShot('agent-working-open-chat', query('.co-next-step'))
    await click(query('.co-next-chat'))
    ensure(sent.length === openedBefore + 1 && sent.at(-1)[0].chatId === 'respond-chat-fixture', 'Open chat in the working panel sent: ' + JSON.stringify(sent.slice(openedBefore)))
    checks.push({ name: 'a Respond chat at work is shown as working, with its conversation one button away', status: 'pass' })
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The page scrolls sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// A Respond-to-feedback answer the helper saved: the PR reads "Draft to send", the Review tab shows the replies, and Post, Discard,
// an out-of-date answer and a busy chat each do what the card says. Nothing is posted by the app: it writes the owner's decision and
// tells the chat to run the helper.
const OWN_PULL_WITH_FEEDBACK = { author: { login: 'reconnected-owner' }, reviewDecision: 'CHANGES_REQUESTED',
  latestOpinionatedReviews: { nodes: [{ state: 'CHANGES_REQUESTED', author: { login: 'teammate', __typename: 'User' }, commit: { oid: HEAD } }] },
  latestReviews: { nodes: [{ state: 'CHANGES_REQUESTED', submittedAt: '2026-11-06T08:00:00Z', author: { login: 'teammate', __typename: 'User' }, commit: { oid: HEAD } }] } }
const savedResponse = (patch = {}) => ({ version: 1, id: 'r-3f9a1c2b04d5', repo: 'owner/project', number: 7, chat_id: 'respond-chat-fixture', created_at: '2026-11-06T08:41:00Z', asked_at: '2026-11-06T08:12:00.000Z', state: 'ready',
  pr: { head_sha: HEAD, head_ref: 'fix/fixture', base_ref: 'main', head_repo: 'owner/project' }, tip_sha: HEAD,
  points: [{ reviewer: 'teammate', title: 'A lost answer is unresolved', ending: 'fixed', commit: null, answer: 'Fixed.' }, { reviewer: 'teammate', title: 'Rename the helper', ending: 'not_valid', commit: null, answer: 'It matches its siblings.' }],
  replies: [{ body: 'Both points are answered.', reply_to: null }], description: null, rerequest: ['teammate'], tests: '10 pass, 0 fail',
  commits: [], files: [], bundle: null, digest: 'd'.repeat(64), receipts: { push: null, replies: [], description: null, rerequest: null }, error: null, ...patch })
const RESPONSE_KEY = 'respond-results/owner__project__7.json', DECISION_KEY = 'respond-decisions/owner__project__7.json'
window.runRespondResultChecks = async () => {
  window.pullReviews = [{ id: 901, state: 'CHANGES_REQUESTED', body: 'A lost answer is unresolved', user: { login: 'teammate' }, submitted_at: '2026-11-06T08:00:00Z' }]
  window.fixtureCapabilities = { review_fix_merge: false, post_review: false, owner_confirm: true } // a Möbius that confirms Post on its own sheet: Post is on
  const checks = []
  const deskFrame = title => [...document.querySelectorAll('.co-frame')].find(node => text(node).includes(title))?.dataset.frame
  const button = label => [...document.querySelectorAll('button')].find(node => text(node) === label)
  const reviewBody = () => text(query('.co-pr-detail-body'))
  const hint = () => text(query('.co-next-hint'))
  const settle = async () => { for (let turn = 0; turn < 6; turn++) await frame() }
  const answer = async (patch, decision) => {
    values.set(RESPONSE_KEY, savedResponse(patch))
    decision ? values.set(DECISION_KEY, decision) : values.delete(DECISION_KEY)
    shownAgain()
  }
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    values.set(RESPONSE_KEY, savedResponse())
    await mountDeskApp({ pullPatch: OWN_PULL_WITH_FEEDBACK })
    await until(() => deskFrame('Contribution 7') === 'verdict', 'The Desk row of a PR with a saved answer did not hold the amber frame: ' + deskFrame('Contribution 7'))
    ensure([...document.querySelectorAll('.co-desk-item')].some(node => text(node).includes('Contribution 7') && text(node).includes('draft to send')), 'The Desk row did not say Draft to send')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('.co-next-hint'), 'The PR page did not open')
    ensure(hint().startsWith('Your answer to teammate is ready'), 'The panel said: ' + hint())
    await until(() => reviewBody().includes('Replies ready'), 'The Review tab did not show the saved answer: ' + reviewBody())
    ensure(reviewBody().includes('Both points are answered.') && reviewBody().includes('A lost answer is unresolved') && reviewBody().includes('Ask teammate to review again'), 'The card is missing its content: ' + reviewBody())
    ensure(!reviewBody().includes('No review yet'), 'The tab still said No review yet')
    ensure(button(NAMES.postAnswer) && !button(NAMES.postAnswer).disabled, 'Post is not offered')
    checks.push({ name: 'a saved answer is a draft to send: the row, the panel and the Review tab all say so', status: 'pass' })
    button(NAMES.postAnswer).scrollIntoView({ block: 'center' })
    await captureShot('respond-post-on')
    // An answer that adds screenshots to the description shows them, read from the app's storage and checked against the digest the owner approves.
    {
      const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 140
      const paint = canvas.getContext('2d'); paint.fillStyle = '#0a7'; paint.fillRect(0, 0, 480, 140)
      paint.fillStyle = '#fff'; paint.font = '28px sans-serif'; paint.fillText('A fixture screenshot', 24, 80)
      const bytes = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')).then(blob => blob.arrayBuffer())
      const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('')
      const folder = '/api/storage/apps/fixture-app/respond-screenshots/r-3f9a1c2b04d5/', original = window.fetch
      const shot = { name: 'before-desktop.png', sha256, size: bytes.byteLength, alt: 'the list before, desktop' }
      window.fetch = (url, options) => (String(url) === folder + 'before-desktop.png' ? Promise.resolve(new Response(bytes.slice(0), { headers: { 'Content-Type': 'image/png' } }))
        : String(url) === folder + 'unreadable.png' ? Promise.resolve(new Response('missing', { status: 404 })) : original(url, options))
      try {
        await answer({ description: 'Adds a list.\n\n![the list before, desktop](screenshot:before-desktop.png)', screenshots: [shot] }, null)
        await until(() => query('.co-pr-detail-body .co-markdown img.co-markdown-shot')?.getAttribute('src')?.startsWith('data:image/png;base64,'), 'The answer\'s screenshot did not show in its description: ' + reviewBody())
        ensure(query('.co-pr-detail-body img.co-markdown-shot').alt === 'the list before, desktop', 'The screenshot lost its description')
        ensure(reviewBody().includes('1 screenshot will be uploaded to owner/project') && reviewBody().includes('Upload 1 screenshot to the PR’s repository'), 'The card did not say the screenshot is uploaded: ' + reviewBody())
        await until(() => query('.co-pr-detail-body .co-response-shots img.co-markdown-shot'), 'The answer’s screenshot was not listed on its own: ' + reviewBody())
        ensure(!button(NAMES.postAnswer).disabled, 'Post stayed off with its screenshot shown')
        query('.co-pr-detail-body .co-response').scrollIntoView({ block: 'start' })
        await captureShot('respond-screenshots-card')
        checks.push({ name: 'an answer with screenshots shows them in its new description and lists their upload as the first step', status: 'pass' })
        // How the description names an image decides whether it shows there (a comment or a plain link shows nothing); the answer's own
        // list shows the same checked bytes whatever it does, so the owner approves every image that is uploaded.
        for (const description of ['Adds a list.\n\n<!-- ![the list before, desktop](screenshot:before-desktop.png) -->', 'Adds a list.\n\n[the list before, desktop](screenshot:before-desktop.png)']) {
          await answer({ description, screenshots: [shot] }, null)
          await until(() => query('.co-pr-detail-body .co-response-shots img.co-markdown-shot')?.getAttribute('src')?.startsWith('data:image/png;base64,') && !query('.co-pr-detail-body .co-markdown .co-markdown-shot-pending'),
            'An image the description does not render was not listed on its own: ' + reviewBody())
          ensure(!query('.co-pr-detail-body .co-markdown img.co-markdown-shot') && !button(NAMES.postAnswer).disabled, 'The description showed an image its text does not render, or Post stayed off: ' + reviewBody())
        }
        // An image that cannot be read keeps Post off and says why: nobody approves bytes they did not see.
        await answer({ description: 'Adds a list.\n\n![the list after, desktop](screenshot:unreadable.png)', screenshots: [{ name: 'unreadable.png', sha256: 'e'.repeat(64), size: 10, alt: 'the list after, desktop' }] }, null)
        await until(() => reviewBody().includes('Post is off until the screenshot it uploads shows here') && button(NAMES.postAnswer)?.disabled, 'Post was not held back for a screenshot that could not be read: ' + reviewBody())
        checks.push({ name: 'every attached screenshot is listed on its own, even when the description does not render it, and Post waits for one that cannot be read', status: 'pass' })
      } finally {
        window.fetch = original
        await answer({}, null)
      }
    }
    // A real screenshot is wider than the card: the list of what Post uploads shows it within the card at every width, not at its natural size
    // running past the card's edge (the image outside the Markdown view has no width rule of its own, so the list needs one).
    {
      const canvas = document.createElement('canvas'); canvas.width = 1088; canvas.height = 240
      const paint = canvas.getContext('2d'); paint.fillStyle = '#0a7'; paint.fillRect(0, 0, 1088, 240)
      paint.fillStyle = '#fff'; paint.font = '40px sans-serif'; paint.fillText('A wide fixture screenshot', 40, 130)
      const bytes = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')).then(blob => blob.arrayBuffer())
      const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('')
      const folder = '/api/storage/apps/fixture-app/respond-screenshots/r-3f9a1c2b04d5/', original = window.fetch
      const shot = { name: 'wide.png', sha256, size: bytes.byteLength, alt: 'a wide screenshot' }
      window.fetch = (url, options) => (String(url) === folder + 'wide.png' ? Promise.resolve(new Response(bytes.slice(0), { headers: { 'Content-Type': 'image/png' } })) : original(url, options))
      try {
        await answer({ description: 'Adds a list.\n\n![a wide screenshot](screenshot:wide.png)', screenshots: [shot] }, null)
        await until(() => query('.co-pr-detail-body .co-response-shots img.co-markdown-shot')?.complete && query('.co-pr-detail-body .co-markdown img.co-markdown-shot')?.complete, 'The wide screenshot did not load in the list and the description: ' + reviewBody())
        const listed = query('.co-pr-detail-body .co-response-shots img.co-markdown-shot'), copy = query('.co-pr-detail-body .co-markdown img.co-markdown-shot')
        const card = query('.co-pr-detail-body .co-response'), column = query('.co-pr-detail-body .co-response-shots')
        const right = node => node.getBoundingClientRect().right
        ensure(listed.naturalWidth === 1088 && card.getBoundingClientRect().width < 1088, 'The picture is not wider than the card here: ' + listed.naturalWidth + ' in ' + card.getBoundingClientRect().width)
        ensure(right(listed) <= right(card) + 0.5 && right(listed) <= right(column) + 0.5, 'The listed screenshot runs past the card: its right edge is ' + right(listed) + ', the list ends at ' + right(column) + ' and the card at ' + right(card))
        ensure(right(copy) <= right(card) + 0.5, 'The description’s copy of the screenshot runs past the card: ' + right(copy) + ' of ' + right(card))
        ensure(Math.abs(listed.clientWidth / listed.clientHeight - 1088 / 240) < 0.1, 'The listed screenshot lost its proportions: ' + listed.clientWidth + ' x ' + listed.clientHeight)
        ensure(!button(NAMES.postAnswer).disabled, 'Post stayed off with the wide screenshot shown')
        checks.push({ name: 'a screenshot wider than the card stays inside the card in the list of what Post uploads', status: 'pass' })
      } finally {
        window.fetch = original
        await answer({}, null)
      }
    }
    // Screenshots are required for any front-end change: an answer that changes a screen without any says so where the owner decides.
    await answer({ files: [{ path: 'ui/Page.jsx', status: 'modified', added: 3, removed: 1, patch: null, patch_omitted: true }] }, null)
    await until(() => query('.co-pr-detail-body [data-missing-screenshots]'), 'An answer changing a screen without screenshots was not flagged: ' + reviewBody())
    ensure(text(query('[data-missing-screenshots]')).includes('required for any front-end change'), 'The flag said: ' + text(query('[data-missing-screenshots]')))
    query('[data-missing-screenshots]').scrollIntoView({ block: 'center' })
    await captureShot('respond-missing-screenshots')
    await answer({ files: [{ path: 'api.js', status: 'modified', added: 3, removed: 1, patch: null, patch_omitted: true }] }, null)
    await until(() => !query('.co-pr-detail-body [data-missing-screenshots]') && reviewBody().includes('Replies ready'), 'A change with no screen in it was flagged: ' + reviewBody())
    await answer({}, null)
    checks.push({ name: 'an answer that changes front-end files without screenshots is flagged; one that changes none is not', status: 'pass' })
    // Post: the owner's approval is written for exactly this answer, and the chat is told to run the helper. The reads that follow are
    // held for a moment: until the refreshed answer is on screen the card stays busy, so Post cannot be pressed twice in that gap.
    window.holdResponsesRead = true
    await click(button(NAMES.postAnswer))
    await until(() => values.get(DECISION_KEY)?.decision === 'approved', 'Post wrote no approval')
    ensure(calls.grants.length === 1 && JSON.stringify(calls.grants[0].args) === JSON.stringify(['respond_post', {}, { repo: 'owner/project', number: 7, result_id: 'r-3f9a1c2b04d5', digest: 'd'.repeat(64), chat_id: 'respond-chat-fixture' }]), 'Post did not ask the shell for this answer and chat: ' + JSON.stringify(calls.grants))
    ensure(values.get(DECISION_KEY).result_id === 'r-3f9a1c2b04d5' && values.get(DECISION_KEY).digest === 'd'.repeat(64), 'The approval named another answer: ' + JSON.stringify(values.get(DECISION_KEY)))
    await until(() => calls.respondDeliveries.length === 1, 'Post handed the chat nothing')
    const sent = calls.respondDeliveries[0]
    ensure(JSON.stringify(sent) === JSON.stringify({ repo: 'owner/project', number: 7, result_id: 'r-3f9a1c2b04d5', digest: 'd'.repeat(64), chat_id: 'respond-chat-fixture' }), 'Post handed over more or other than the approved identifiers: ' + JSON.stringify(sent))
    ensure(calls.messages.length === 0, 'The app messaged the chat itself: ' + JSON.stringify(calls.messages))
    await settle()
    ensure(button(NAMES.postAnswer)?.disabled || !button(NAMES.postAnswer), 'Post could be pressed again before the refreshed answer arrived: ' + reviewBody())
    window.releaseResponsesRead()
    await until(() => reviewBody().includes('Sent to the chat'), 'The card did not follow the approval: ' + reviewBody())
    ensure(hint() === 'Sending to GitHub…', 'The panel said: ' + hint())
    ensure(!button(NAMES.sendAgain) && button(NAMES.openChat), 'Send again was offered while the chat is starting: ' + reviewBody())
    ensure(reviewBody().includes('The chat is starting') && query('.co-pr-detail-body .co-arc'), 'The card showed no spinner: ' + reviewBody())
    checks.push({ name: 'Post writes the approval for this answer, tells the chat to run the helper, and the card says it is starting, with no Send again', status: 'pass' })
    // Thirty seconds on with nothing started, the way out comes back, in words that say why.
    values.set(DECISION_KEY, { ...values.get(DECISION_KEY), at: new Date(Date.now() - 40000).toISOString() })
    shownAgain()
    await until(() => reviewBody().includes('Not started yet') && button(NAMES.sendAgain), 'The card never offered Send again: ' + reviewBody())
    // The app wires Take back Post, so the card names it in its sentence and offers it as a button beside Send again.
    ensure(reviewBody().includes('The chat has not started yet. Send it again, take Post back, or open the chat.') && button(TAKE_BACK), 'The stalled card said: ' + reviewBody())
    await captureShot('respond-not-started-take-back-post')
    checks.push({ name: 'after 30 s with nothing started, Send again is offered', status: 'pass' })
    // The helper at work, stopped part-way (the card says where and the way out is another Post), and done.
    await answer({ state: 'posting' }, values.get(DECISION_KEY))
    await until(() => reviewBody().includes('Posting'), 'The card did not show posting: ' + reviewBody())
    await answer({ state: 'failed', error: { step: 'reply 1', message: 'GitHub refused the reply.' } }, values.get(DECISION_KEY))
    await until(() => reviewBody().includes('Posting stopped'), 'The card did not show that posting stopped: ' + reviewBody())
    await captureShot('respond-posting-stopped')
    // A stopped answer can be discarded. With a reply already on GitHub the card asks first and says that it stays there; with nothing out
    // it goes at once. Either way the answer leaves the PR, and the PR reads Feedback to answer again.
    const approved = values.get(DECISION_KEY)
    const dialog = () => query('[role="alertdialog"]')
    const dialogButton = label => [...(dialog()?.querySelectorAll('button') || [])].find(node => text(node) === label)
    await answer({ state: 'failed', error: { step: 'description', message: 'GitHub refused the description.' }, receipts: { push: null, replies: [{ index: 0, url: 'https://example.test/c/1', at: '2026-11-06T09:40:00Z' }], description: null, rerequest: null } }, approved)
    await until(() => reviewBody().includes('Posting stopped') && button(NAMES.discard), 'The stopped answer did not offer Discard: ' + reviewBody())
    ensure(!button(NAMES.discard).disabled && button(NAMES.tryAgain) && !button(NAMES.tryAgain).disabled, 'Discard or Try again was off on a stopped answer')
    button(NAMES.discard).scrollIntoView({ block: 'center' })
    await captureShot('respond-failed-discard')
    await click(button(NAMES.discard))
    await until(() => dialog(), 'Discard on an answer with a reply out asked nothing')
    ensure(text(dialog()).includes('What already went out stays on GitHub: 1 reply posted. Discard drops only what was not sent yet and takes this answer off the pull request in Contribute.'), 'The question said: ' + text(dialog()))
    ensure(values.get(DECISION_KEY)?.decision === 'approved', 'Discard wrote a decision before it was confirmed: ' + JSON.stringify(values.get(DECISION_KEY)))
    await captureShot('respond-failed-discard-question')
    await click(dialogButton('Keep'))
    await until(() => !dialog(), 'Keep did not close the question')
    ensure(values.get(DECISION_KEY)?.decision === 'approved' && reviewBody().includes('Posting stopped'), 'Keep discarded the answer: ' + reviewBody())
    await click(button(NAMES.discard))
    await until(() => dialogButton(NAMES.discard), 'The question did not come back')
    await click(dialogButton(NAMES.discard))
    await until(() => values.get(DECISION_KEY)?.decision === 'discarded', 'Discard wrote no decision')
    await until(() => !reviewBody().includes('Posting stopped') && hint().startsWith('teammate asked for changes'), 'The PR did not go back to Feedback to answer: ' + hint())
    ensure(!button(NAMES.tryAgain) && !dialog(), 'A discarded answer still offered Try again or its question')
    checks.push({ name: 'a stopped answer with a reply out asks before Discard, says it stays on GitHub, and then leaves the PR', status: 'pass' })
    values.set(DECISION_KEY, approved)
    await answer({ state: 'failed', error: { step: 'reply 1', message: 'GitHub refused the reply.' } }, approved)
    await until(() => reviewBody().includes('Posting stopped') && button(NAMES.discard), 'The stopped answer did not come back: ' + reviewBody())
    await click(button(NAMES.discard))
    await until(() => values.get(DECISION_KEY)?.decision === 'discarded', 'Discard of an answer that sent nothing wrote no decision')
    ensure(!dialog(), 'An answer that sent nothing asked a question')
    await until(() => !reviewBody().includes('Posting stopped'), 'The discarded answer stayed on the PR: ' + reviewBody())
    checks.push({ name: 'a stopped answer the helper reported with nothing sent is discarded at once', status: 'pass' })
    values.set(DECISION_KEY, approved)
    await answer({ state: 'posting' }, approved)
    await until(() => reviewBody().includes('Posting') && !button(NAMES.discard), 'The card did not show posting again, or offered Discard while posting: ' + reviewBody())
    const pullReads = () => calls.requests.filter(call => call.url === '/api/github/graphql' && call.body?.query.includes('ContributePullRequests')).length
    const readsBefore = pullReads()
    await answer({ state: 'posted', receipts: { push: null, replies: [{ index: 0, url: 'https://example.test/c/1', at: '2026-11-06T09:40:00Z' }], description: null, rerequest: { at: '2026-11-06T09:40:05Z', reviewers: ['teammate'] } } }, values.get(DECISION_KEY))
    await until(() => reviewBody().includes('Posted') && query('.co-pr-detail-body a[href="https://example.test/c/1"]'), 'The card did not show what was posted: ' + reviewBody())
    await until(() => pullReads() > readsBefore, 'The PR was not read again once the answer was posted')
    checks.push({ name: 'posting and posted follow what the helper saved, and the PR is read again once it is posted', status: 'pass' })
    // Discard.
    await answer({}, null)
    await until(() => button(NAMES.discard), 'The answer did not come back to be discarded: ' + reviewBody())
    await click(button(NAMES.discard))
    await until(() => values.get(DECISION_KEY)?.decision === 'discarded', 'Discard wrote no decision')
    await until(() => !reviewBody().includes('Replies ready') && hint().startsWith('teammate asked for changes'), 'The PR did not go back to Feedback to answer: ' + hint())
    checks.push({ name: 'Discard takes the answer off the PR, which reads Feedback to answer again', status: 'pass' })
    // From the Review tab, Read review brings the owner to the review itself: the Comments tab, its change request in view and focused.
    await click([...document.querySelectorAll('.co-next-step button')].find(node => text(node) === NAMES.readReview))
    await until(() => document.activeElement?.dataset?.comment === '901', 'Read review did not go to the change request: ' + document.activeElement?.outerHTML.slice(0, 200))
    const askedAt = () => document.activeElement.getBoundingClientRect().top
    const sticky = () => { const bar = query('.co-pr-sticky'); return bar?.dataset.shown === 'true' && bar.getClientRects().length ? bar.getBoundingClientRect().bottom : 0 }
    await until(() => askedAt() >= sticky() && askedAt() < window.innerHeight - 40, () => 'The change request is not in view: it starts at ' + Math.round(askedAt()) + ', under a title that ends at ' + Math.round(sticky()))
    checks.push({ name: 'Read review opens the comments at the change request', status: 'pass' })
    await click([...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Review')))
    // The PR moved after the answer: nothing to post, a second pass instead.
    await answer({ pr: { head_sha: 'e'.repeat(40), head_ref: 'fix/fixture', base_ref: 'main', head_repo: 'owner/project' } }, null)
    await until(() => reviewBody().includes('Out of date'), 'The card did not say it is out of date: ' + reviewBody())
    ensure(!button(NAMES.postAnswer) && button(NAMES.respondAgain), 'An out-of-date answer offered the wrong buttons')
    // A chat that waits on a card of its own cannot take the message, so Post says why instead of failing.
    respondChats.push({ repo: 'owner/project', number: 7, state: 'needs_answer', chat_id: 'respond-chat-fixture' })
    await answer({}, null)
    await until(() => button(NAMES.postAnswer) && button(NAMES.postAnswer).disabled && reviewBody().includes('waiting for your answer to its own card'), 'Post was not held back for the chat’s own card: ' + reviewBody())
    checks.push({ name: 'an out-of-date answer and a chat with a card of its own each hold Post back, in words', status: 'pass' })
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The page scrolls sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// A picture of this moment when a capture run asks for one (window.workspaceShot is a CDP binding); otherwise nothing. A run may ask for
// named pictures only (WORKSPACE_BROWSER_SHOTS_ONLY=a,b): the others cost no time, so a scenario that waits on the clock runs as it does unwatched.
// It waits up to 1.5 s for finite animations (a window fading in) to end first; a spinner never ends, so it is not waited for.
const realTimeout = window.setTimeout.bind(window) // a scenario's fake clock (installClock) stands still while a picture is taken
async function captureShot(name, focus) {
  if (!window.workspaceShot || (window.workspaceShotOnly.length && !window.workspaceShotOnly.includes(name))) return
  // The page may be scrolled past what the picture is about: bring the node to the top, below the sticky header (a phone has two bars).
  // Only the page's own scroller moves: scrollIntoView would also move the rows inside a clipped group card.
  if (focus) {
    let scroller = focus.parentElement
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    ;(scroller || document.scrollingElement).scrollBy(0, focus.getBoundingClientRect().top - 110)
  }
  const settled = Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {})))
  await Promise.race([settled, new Promise(resolve => realTimeout(resolve, 1500))])
  await new Promise(resolve => { window.finishShot = resolve; window.workspaceShot(name) })
}

// A Möbius that does not offer the owner grant (today's: the default fixture capabilities): the answer is readable and can be discussed or
// discarded, but Post is off, says why in words that fit the screen, and cannot write an approval or message the chat. The card has a real
// Copy replies button, and the Respond window warns about all this before it starts and sends a long saved review whole, as a file.
window.runRespondPostOffChecks = async () => {
  const checks = []
  const button = label => [...document.querySelectorAll('button')].find(node => text(node) === label)
  const reviewBody = () => text(query('.co-pr-detail-body'))
  const reason = 'Post is off on this Möbius: it cannot yet confirm that it was you who pressed it.'
  // Far past the 6,000 characters the brief used to keep, and ending in a line that cut text would have lost.
  const findings = Array.from({ length: 400 }, (_, index) => (index + 1) + '. Finding number ' + (index + 1) + ' with enough words to be a real line of the review.').join('\n')
  const FINDINGS_KEY = 'respond-findings/owner__project__7.md'
  try {
    reviewRuns.length = 0
    reviewRuns.push({ id: 'review-findings', chat_id: 'review-chat-fixture', mode: 'review', state: 'complete', can_stop: false,
      items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'needs_you', summary: findings }] })
    respondChats.length = 0
    values.set(RESPONSE_KEY, savedResponse())
    await mountDeskApp({ pullPatch: OWN_PULL_WITH_FEEDBACK })
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => reviewBody().includes('Replies ready') && button(NAMES.postAnswer), 'The Review tab did not show the saved answer: ' + reviewBody())
    await until(() => button(NAMES.postAnswer).disabled, 'Post stayed on without the owner grant')
    ensure(reviewBody().includes(reason) && reviewBody().includes(COPY_REPLIES + ' to post the replies yourself, or Reply in chat'), 'The card did not say why Post is off: ' + reviewBody())
    ensure(reviewBody().includes('Both points are answered.') && reviewBody().includes('A lost answer is unresolved'), 'The answer is no longer readable: ' + reviewBody())
    ensure(!button(NAMES.replyInChat).disabled && !button(NAMES.discard).disabled, 'Reply in chat or Discard was switched off with Post')
    checks.push({ name: 'without the owner grant Post is off with its reason in words, and the answer, Reply in chat and Discard stay', status: 'pass' })
    button(NAMES.postAnswer).scrollIntoView({ block: 'center' })
    await captureShot('respond-post-off')
    // The reason and the buttons fit the screen: at 390 px nothing is cut off or scrolls sideways.
    const note = [...document.querySelectorAll('.co-review-note')].find(node => text(node).startsWith(reason))
    const edge = node => node.getBoundingClientRect().right
    ensure(note && edge(note) <= window.innerWidth && edge(button(NAMES.postAnswer)) <= window.innerWidth, 'The reason or Post runs past the screen edge: ' + [note && edge(note), edge(button(NAMES.postAnswer)), window.innerWidth])
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The page scrolls sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    checks.push({ name: 'the reason and Post fit the screen width', status: 'pass' })
    // A press on the disabled Post does nothing: no approval, no message. (The click helper refuses a disabled control, so press it raw.)
    button(NAMES.postAnswer).click()
    await new Promise(resolve => setTimeout(resolve, 300))
    ensure(!values.get(DECISION_KEY) && calls.messages.length === 0 && calls.respondDeliveries.length === 0, 'Post wrote ' + JSON.stringify(values.get(DECISION_KEY)) + ' and sent ' + (calls.messages.length + calls.respondDeliveries.length) + ' messages')
    checks.push({ name: 'a press on the disabled Post writes no approval and sends the chat nothing', status: 'pass' })
    // The button the reason names copies every reply with what it answers, and says Copied only after the write worked.
    const copied = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { copied.push(value) } } })
    await click(button(COPY_REPLIES))
    await until(() => button('Copied'), 'Copy replies did not say Copied: ' + reviewBody())
    ensure(copied.length === 1 && copied[0].includes('Both points are answered.') && copied[0].includes('a new comment on the PR: https://github.com/owner/project/pull/7'), 'Copied ' + JSON.stringify(copied))
    await until(() => button(COPY_REPLIES), 'Copy replies did not come back')
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied') } } })
    await click(button(COPY_REPLIES))
    await until(() => button('Couldn’t copy') && !button('Copied'), 'A refused copy still said Copied: ' + reviewBody())
    ensure(edge(button('Couldn’t copy')) <= window.innerWidth, 'The Copy replies button runs past the screen edge')
    checks.push({ name: 'Copy replies copies every reply with what it answers, and a refused copy says so', status: 'pass' })
    // The Respond window says before Start that Post is off, and hands the agent the whole review as a file.
    await until(() => button(COPY_REPLIES), 'Copy replies did not come back')
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await click([...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === NAMES.respondAgain))
    await until(() => query('.co-review-window') && !query('.co-review-window .co-skel'), 'The Respond window did not open: ' + text(query('main')).slice(0, 300))
    const heads = query('.co-review-window [data-post-off]')
    ensure(heads && text(heads) === 'Heads-up: Post is off on this Möbius. The answer will wait in this PR’s Review tab, where you can copy the replies.', 'The window did not warn about Post: ' + text(query('.co-review-window')).slice(0, 300))
    ensure(heads.compareDocumentPosition(button(NAMES.respondAgain)) & Node.DOCUMENT_POSITION_FOLLOWING, 'The warning is not before Start')
    ensure(!text(query('.co-review-window')).includes('until you press'), 'The window still promises Post: ' + text(query('.co-review-window')))
    ensure(edge(heads) <= window.innerWidth && document.documentElement.scrollWidth <= window.innerWidth, 'The window runs past the screen edge: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    await captureShot('respond-post-off-window')
    await click(button(NAMES.respondAgain))
    await until(() => calls.messages.length === 1, 'The window sent nothing')
    ensure(values.get(FINDINGS_KEY) === findings, 'The saved review was not written whole: ' + String(values.get(FINDINGS_KEY)).length + ' of ' + findings.length + ' characters')
    ensure(calls.messages[0].content.includes('/data/apps/fixture-app/' + FINDINGS_KEY) && !calls.messages[0].content.includes('Finding number 400'), 'The brief did not name the file instead of carrying the text: ' + calls.messages[0].content.slice(0, 600))
    checks.push({ name: 'the Respond window warns that Post is off before Start, and sends the whole saved review as a file', status: 'pass' })
    await click(button('Close'))
    await until(() => !query('.co-review-window'), 'The window did not close')
    // Discard publishes nothing, so it still works.
    await click(button(NAMES.discard))
    await until(() => values.get(DECISION_KEY)?.decision === 'discarded', 'Discard wrote no decision')
    checks.push({ name: 'Discard still works', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// Respond again is delivered into the PR's conversation as a message: the platform hands back the conversation it already has for the
// PR's scope without sending the job, so a plain start would only reopen it.
window.runRespondAgainChecks = async () => {
  window.fixtureCapabilities = { review_fix_merge: false, post_review: false, owner_confirm: true } // a Möbius that confirms Post on its own sheet: the old answer's Post is held for the working chat, not by the gate
  const checks = []
  const button = label => [...document.querySelectorAll('button')].find(node => text(node) === label)
  const reviewBody = () => text(query('.co-pr-detail-body'))
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    values.set(RESPONSE_KEY, savedResponse())
    await mountDeskApp({ pullPatch: OWN_PULL_WITH_FEEDBACK })
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('[aria-label="Choose an action for PR 7"]') && reviewBody().includes('Replies ready'), 'The PR page did not open on its answer')
    await click(query('[aria-label="Choose an action for PR 7"]'))
    const item = [...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === NAMES.respondAgain)
    ensure(item, 'The Actions menu did not offer Respond again: ' + [...document.querySelectorAll('[role=menuitem]')].map(node => text(node.querySelector('strong'))).join(', '))
    await click(item)
    await until(() => query('.co-review-window'), 'The Respond window did not open')
    const window_ = text(query('.co-review-window'))
    ensure(window_.includes('Replaces the waiting answer.') && !window_.includes('How far should it go'), 'The window said: ' + window_)
    await until(() => text(query('.co-review-window [aria-label="Agent"]')).includes('Fixture model'), 'The window did not name the conversation’s agent: ' + text(query('.co-review-window')))
    const agentLine = text(query('.co-review-window [aria-label="Agent"]'))
    ensure(agentLine.includes('Extra high') && !query('.co-review-window .co-model-list'), 'The agent line said: ' + agentLine)
    ensure(calls.requests.some(call => call.url === '/api/app-chats?scope=' + encodeURIComponent('contribute-address:owner/project#7')), 'The agent was not read from the PR’s own conversation')
    checks.push({ name: 'Respond again starts on the agent the PR’s conversation keeps, with its effort, and nothing chosen', status: 'pass' })
    await captureShot('respond-again-window')
    // Another model of the same provider can be chosen; the other provider’s models are listed but cannot be picked.
    await click(query('.co-review-window .co-agent-trigger'))
    await until(() => query('.co-review-window .co-model-list'), 'The picker did not open')
    const rows = [...document.querySelectorAll('.co-review-window .co-model-row')]
    const claudeRow = rows.find(node => text(node).includes('Claude fixture'))
    ensure(claudeRow?.disabled && text(claudeRow).includes('Claude can’t continue this Codex conversation'), 'The other provider’s model was not held back: ' + rows.map(text).join(' | '))
    const sameProvider = rows.find(node => text(node).includes('Other fixture model'))
    ensure(sameProvider && !sameProvider.disabled, 'A model of the conversation’s own provider could not be picked')
    claudeRow.scrollIntoView({ block: 'center' })
    await captureShot('respond-again-picker')
    await click(sameProvider)
    checks.push({ name: 'Respond again lists the other provider’s models dimmed with the reason, and lets a model of the same provider be chosen', status: 'pass' })
    const runsReads = () => calls.requests.filter(isRunsRead).length
    const readsBefore = runsReads()
    await until(() => button(NAMES.respondAgain) && !button(NAMES.respondAgain).disabled, 'Respond again is not ready: ' + window_)
    await click(button(NAMES.respondAgain))
    await until(() => calls.messages.length === 1, 'Respond again sent the conversation nothing')
    const sent = calls.messages[0]
    ensure(sent.chatId === 'respond-chat-fixture' && /^respond-/.test(sent.cid), 'The message went to ' + sent.chatId + ' as ' + sent.cid)
    ensure(sent.content.includes('respond_result.py save --pr owner/project#7') && !/approval card/.test(sent.content), 'The brief was: ' + sent.content.slice(0, 400))
    ensure(calls.appChatStarts.length === 0, 'Respond again was bound to the conversation the picker read, so it never starts the scope again: ' + JSON.stringify(calls.appChatStarts))
    const patch = calls.requests.find(call => call.method === 'PATCH' && call.url.startsWith('/api/app-chats/'))
    ensure(patch?.url === '/api/app-chats/respond-chat-fixture' && patch.body.provider === 'codex' && patch.body.model === 'other-fixture-model', 'The chosen model was not applied to the PR’s conversation: ' + JSON.stringify(patch))
    ensure(calls.requests.indexOf(patch) < calls.requests.findIndex(call => call.method === 'POST' && /\/messages$/.test(call.url)), 'The model was applied after the message went')
    await until(() => text(query('.co-review-window')).includes('The agent is on it'), 'The window did not confirm: ' + text(query('.co-review-window')))
    checks.push({ name: 'Respond again goes into the PR’s own conversation as one message, with the new brief and the chosen model applied first', status: 'pass' })
    // The platform does not list the conversation yet (respondChats stays empty): the PR shows it at work anyway, and reads again at once.
    await until(() => runsReads() > readsBefore, 'The runs were not read again after the start')
    await click(button('Close'))
    await until(() => text(query('.co-next-hint')) === 'An agent is working on it. teammate asked for changes', 'The page did not show the agent at work: ' + text(query('.co-next-step')))
    ensure(button(NAMES.postAnswer)?.disabled && reviewBody().includes('The agent is working on this PR right now'), 'The old answer could still be posted: ' + reviewBody())
    checks.push({ name: 'once started, the page shows the agent at work at once and holds the old answer’s Post back', status: 'pass' })
    await captureShot('respond-again-review-tab')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// "Your choice": an answer that asks the owner how some points are fixed. The Desk row, the PR page and the Review tab say so; the
// questions are picked in the card; Continue saves the picks and tells the PR's own conversation once, and nothing goes to GitHub. The
// answer the agent saves next is an ordinary one whose decided points wear a note. The Respond window carries the setting, and a followed
// PR's hand-back asks its questions with the same picker.
const CHOICES_KEY = 'respond-choices/owner__project__7.json'
const forkOptions = (keep, other, third) => [
  { id: 'keep', label: keep, detail: 'The new key is saved on the side, tested, and only then swapped in. A wrong key changes nothing; you keep working on the old one.', facts: ['Keeps the PR’s promise', 'Medium · ~60 lines', 'Low risk'], recommended: true },
  { id: 'check', label: other, detail: 'The key is tested before anything is saved. Simpler, but if saving fails after the check, the old key may already be gone.', facts: ['Mostly keeps the promise', 'Small · ~20 lines', 'Rare gap'] },
  { id: 'warn', label: third, detail: 'Reconnect asks “This removes your current connection” before going ahead. The description is updated to match.', facts: ['Changes what users see', 'Tiny', 'Promise is dropped'] }]
const fixtureChoices = [
  { id: 'c1', title: 'A working connection is removed before the new one is proven', reviewer: 'teammate', where: 'ui/Connection.jsx:54',
    ask: 'The description promises the old connection goes away only after the new one works. Reconnecting with a key overwrites the key in use first, so a wrong key leaves you with nothing. How should switching work?',
    options: forkOptions('Keep the old connection until the new one passes its check', 'Check the new key first, then replace', 'Warn and replace, and change the promise') },
  { id: 'c2', title: 'A token refresh holds a lock that can freeze the whole server', reviewer: 'teammate', where: 'backend/refresh.py:146',
    ask: 'While the provider answers a refresh (up to 30 s), Sign in again and Disconnect wait on the same lock and stop the server. Which fix?',
    options: [{ id: 'free', label: 'Don’t hold the lock while the provider answers', detail: 'Read, refresh, then save only if nothing changed meanwhile.', facts: ['Same behaviour, no freeze', 'Medium', 'Low risk'], recommended: true },
      { id: 'loop', label: 'Move the locked steps off the server’s main loop', detail: 'The server stays up, but Sign in again or Disconnect still wait until the refresh ends.', facts: ['Buttons can hang 30 s', 'Small', 'Low risk'] }] }]
const askingResponse = (patch = {}) => savedResponse({ state: 'choosing', choices: fixtureChoices, replies: [], rerequest: [],
  points: [{ reviewer: 'teammate', title: 'The default model is one the provider no longer lists', ending: 'fixed', commit: null, answer: 'Fixed in a private copy · tests pass · not posted.' }], ...patch })
async function typeInto(node, value) {
  ensure(node && node.getClientRects().length, 'Expected a visible text box')
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, value)
  node.dispatchEvent(new Event('input', { bubbles: true }))
  await frame(); await frame()
}
window.runRespondChoicesChecks = async () => {
  window.fixtureCapabilities = { review_fix_merge: false, post_review: false, owner_confirm: true, autopilot_choices: true }
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const reviewBody = () => text(query('.co-pr-detail-body'))
  const card = () => query('.co-pr-detail-body .co-response')
  const count = () => text(query('.co-choice-foot small'))
  const radio = (question, value) => query('.co-choice-q:nth-of-type(' + question + ') input[value="' + value + '"]')
  const answer = async (response, picks) => {
    values.set(RESPONSE_KEY, response)
    picks ? values.set(CHOICES_KEY, picks) : values.delete(CHOICES_KEY)
    shownAgain()
  }
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    values.set(RESPONSE_KEY, askingResponse())
    await mountDeskApp({ pullPatch: OWN_PULL_WITH_FEEDBACK })
    // The Inbox row: its own status with how many, and the amber frame.
    const row = () => [...document.querySelectorAll('.co-desk-item')].find(node => text(node).includes('Contribution 7'))
    await until(() => row() && text(row()).includes('your choice · 2 points'), 'The Desk row did not say Your choice · 2 points: ' + text(query('main')).slice(0, 400))
    ensure(row().closest('.co-frame')?.dataset.frame === 'verdict', 'The row did not hold the amber frame')
    await captureShot('respond-choices-needs-you')
    pass('a saved answer that asks for choices is an Inbox row with its own status and the amber frame')
    // It opens on the Review tab, where the card is.
    await click(row().querySelector('.co-desk-row'))
    await until(() => reviewBody().includes('Waiting for your choices'), 'The PR did not open on the card: ' + reviewBody())
    ensure(text(query('.co-next-hint')).startsWith('The agent fixed what was clear and needs your choice on 2 points.') && text(query('.co-next-hint')).includes('Choose in the Review tab.'), 'The panel said: ' + text(query('.co-next-hint')))
    ensure(!button(NAMES.postAnswer) && !button(COPY_REPLIES) && !reviewBody().includes('What Post will do'), 'The card offered to post questions: ' + reviewBody())
    ensure(reviewBody().includes('The default model is one the provider no longer lists') && reviewBody().includes('2 points can be fixed more than one way'), 'The card did not list what is done and say what waits: ' + reviewBody())
    ensure(count() === '0 of 2 chosen · or let the agent choose the rest' && button('Continue with my choices').disabled, 'Nothing is chosen yet, so Continue is off: ' + count())
    ensure(document.querySelectorAll('.co-choice-q').length === 2 && [...document.querySelectorAll('.co-choice-q')].every(node => node.querySelectorAll('input[type=radio]').length >= 4), 'Each question shows its options, Something else… and Don’t change it')
    ensure([...document.querySelectorAll('.co-choice-q')].every(node => node.querySelectorAll('.co-choice-label .co-desk-chip.is-you').length === 1), 'A question did not mark exactly one option Recommended')
    ensure(!query('.co-choice-text'), 'The words box was open before Something else… was picked')
    query('.co-pr-detail-body .co-response').scrollIntoView({ block: 'start' })
    await captureShot('respond-choices-card')
    pass('the Review tab shows Waiting for your choices: what is done, each question with its options, no Post, and Continue off')

    // Let the agent choose the rest: it fills only what is unanswered and does not send anything.
    await click(button('Let the agent choose the rest'))
    ensure(count() === '2 of 2 chosen' && !button('Continue with my choices').disabled && document.querySelectorAll('.co-choice-rest').length === 2, 'Let the agent choose the rest did not answer both: ' + count())
    ensure(calls.messages.length === 0 && !values.get(CHOICES_KEY), 'It sent something before Continue')
    await click(radio(1, 'keep'))
    await click(radio(2, 'other'))
    await until(() => query('.co-choice-text'), 'Something else… did not open its words box')
    ensure(count() === '1 of 2 chosen · or let the agent choose the rest' && button('Continue with my choices').disabled, 'An empty Something else… counted as an answer, or Continue stayed on: ' + count())
    ensure(document.activeElement === query('.co-choice-text') && document.querySelectorAll('.co-choice-rest').length === 0, 'The words box did not take the focus, or the agent’s share stayed on a question the owner took back')
    await typeInto(query('.co-choice-text'), 'Keep the old key as well, and show which one is active.')
    ensure(count() === '2 of 2 chosen' && !button('Continue with my choices').disabled, 'Words did not answer the question: ' + count())
    query('.co-pr-detail-body .co-response').scrollIntoView({ block: 'start' })
    await captureShot('respond-choices-picked')
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The card scrolls the page sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    const edge = node => node.getBoundingClientRect().right
    ensure([...document.querySelectorAll('.co-choice-q, .co-choice-foot .co-btn')].every(node => edge(node) <= window.innerWidth), 'A question or a button runs past the screen edge')
    pass('Let the agent choose the rest fills only the unanswered questions; Something else… needs words; the card fits every width')

    // Continue: the picks are saved where the agent reads them, and the conversation that asked is told once. Nothing goes to GitHub.
    await click(button('Continue with my choices'))
    await until(() => values.get(CHOICES_KEY) && calls.messages.length === 1, 'Continue saved no picks or sent no message: ' + JSON.stringify({ picks: values.get(CHOICES_KEY), messages: calls.messages.length }))
    const saved = values.get(CHOICES_KEY)
    ensure(saved.version === 1 && saved.result_id === 'r-3f9a1c2b04d5' && saved.digest === 'd'.repeat(64) && /^\d{4}-\d\d-\d\dT/.test(saved.at), 'The picks file named another answer: ' + JSON.stringify(saved))
    ensure(JSON.stringify(saved.picks) === JSON.stringify([{ choice: 'c1', answer: 'keep' }, { choice: 'c2', answer: 'other', text: 'Keep the old key as well, and show which one is active.' }]), 'The picks were ' + JSON.stringify(saved.picks))
    const sent = calls.messages[0]
    ensure(sent.chatId === 'respond-chat-fixture' && sent.cid.startsWith('respond-choices-r-3f9a1c2b04d5-'), 'The message went to ' + sent.chatId + ' as ' + sent.cid)
    ensure(sent.content.includes('/data/apps/fixture-app/' + CHOICES_KEY) && sent.content.includes('Do not push, comment, reply or edit anything on GitHub by hand'), 'The message was: ' + sent.content.slice(0, 300))
    ensure(!sent.content.includes('Keep the old key as well'), 'The owner’s own words travelled in the message instead of the file')
    ensure(calls.appChatStarts.length === 0 && calls.respondDeliveries.length === 0 && calls.grants.length === 0 && !values.get(DECISION_KEY), 'Continue started a conversation, asked the owner to confirm, or wrote a decision')
    // The conversation holds the PR at once, as after a second pass: the PR reads at work, and Respond again is not offered over it.
    await until(() => reviewBody().includes('Continuing with your choices'), 'The card did not show the agent at work on the picks: ' + reviewBody())
    ensure(!query('.co-choice-q') && reviewBody().includes('Keep the old connection until the new one passes its check') && reviewBody().includes('Your own way') && !button('Send again'), 'The card kept the picker, lost what was sent, or offered Send again at once: ' + reviewBody())
    ensure(text(query('.co-next-hint')) === 'An agent is working on it. teammate asked for changes' && !button(NAMES.respondAgain), 'The PR page said ' + text(query('.co-next-hint')) + ' and offered ' + (button(NAMES.respondAgain) ? 'Respond again' : 'nothing more'))
    await captureShot('respond-choices-sent')
    pass('Continue saves the picks in the file the agent reads and tells the PR’s own conversation once, with no GitHub write')

    // The agent works on it; when it stops without saving an answer, the owner can send the same picks again, with a message of its own.
    values.set(CHOICES_KEY, { ...saved, at: new Date(Date.now() - 40000).toISOString() })
    respondChats.push({ repo: 'owner/project', number: 7, state: 'running', chat_id: 'respond-chat-fixture' })
    shownAgain()
    await until(() => reviewBody().includes('Continuing with your choices'), 'The card did not follow the agent at work: ' + reviewBody())
    ensure(!button('Send again') && !query('.co-choice-q'), 'The card offered the picker or Send again while the agent works')
    respondChats.length = 0
    // Once a read of the runs no longer names the conversation (it stopped without an answer), the hold ends and the owner can send again.
    await until(() => { shownAgain(); return button('Send again') }, 'The card never offered Send again: ' + reviewBody())
    await click(button('Send again'))
    await until(() => calls.messages.length === 2, 'Send again sent nothing')
    ensure(calls.messages[1].cid !== sent.cid && JSON.stringify(values.get(CHOICES_KEY).picks) === JSON.stringify(saved.picks), 'Send again reused the message id or rewrote the picks')
    pass('Send again resends from the saved picks with a message id of its own')

    // The platform lists the conversation at work (which ends the app's own hold on the PR), the agent finishes, and its next answer is an
    // ordinary one: the decided points wear a note, and Post is offered as it always was.
    respondChats.push({ repo: 'owner/project', number: 7, state: 'running', chat_id: 'respond-chat-fixture' })
    await until(() => { shownAgain(); return reviewBody().includes('Continuing with your choices') && !text(query('.co-next-hint')).includes('Draft') }, 'The runs did not name the conversation at work: ' + reviewBody())
    respondChats.length = 0
    await answer(savedResponse({ id: 'r-aaaaaaaaaaaa', points: [
      { reviewer: 'teammate', title: 'The default model is one the provider no longer lists', ending: 'fixed', commit: null, answer: 'Fixed.' },
      { reviewer: 'teammate', title: 'A working connection is removed before the new one is proven', ending: 'fixed', commit: null, answer: 'The old connection stays until the new one passes its check.',
        choice: { id: 'c1', answer: 'keep', label: 'Keep the old connection until the new one passes its check' } },
      { reviewer: 'teammate', title: 'A token refresh holds a lock that can freeze the whole server', ending: 'fixed', commit: null, answer: 'The lock is no longer held while the provider answers.',
        choice: { id: 'c2', answer: 'agent', label: 'Don’t hold the lock while the provider answers' } }] }), null)
    await until(() => { shownAgain(); return reviewBody().includes('Replies ready') && reviewBody().includes('Your choice') && button(NAMES.postAnswer) && !button(NAMES.postAnswer).disabled }, 'The answer that followed did not replace the questions: ' + reviewBody())
    ensure(reviewBody().includes('Your choice Keep the old connection until the new one passes its check') && reviewBody().includes('Your choice Don’t hold the lock while the provider answers (the agent’s pick)'), 'The notes were: ' + reviewBody())
    ensure(button(NAMES.postAnswer) && !button(NAMES.postAnswer).disabled && !query('.co-choice-q'), 'Post was not offered on the answer that followed')
    query('.co-pr-detail-body .co-response').scrollIntoView({ block: 'start' })
    await captureShot('respond-choices-ready')
    pass('the answer the agent saves next is Replies ready, with a small Your choice note on each point a pick decided')

    // Discard ends the questions without answering them; Reply in chat opens the conversation.
    await answer(askingResponse(), null)
    await until(() => reviewBody().includes('Waiting for your choices') && button(NAMES.discard) && button(NAMES.replyInChat), 'The questions did not come back: ' + reviewBody())
    await click(button(NAMES.discard))
    await until(() => values.get(DECISION_KEY)?.decision === 'discarded', 'Discard wrote no decision')
    await until(() => !reviewBody().includes('Waiting for your choices') && text(query('.co-next-hint')).startsWith('teammate asked for changes'), 'The PR did not go back to Feedback to answer: ' + text(query('.co-next-hint')))
    pass('Discard takes the questions off the PR, which reads Feedback to answer again')
    values.delete(DECISION_KEY)

    // The Respond window: the setting is there, Ask me is chosen, and the other one changes the brief.
    values.delete(RESPONSE_KEY)
    shownAgain()
    await until(() => query('[aria-label="Choose an action for PR 7"]') && !reviewBody().includes('Waiting for your choices'), 'The PR page did not come back without an answer')
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await click([...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === NAMES.respond))
    await until(() => query('.co-review-window') && !query('.co-review-window .co-skel'), 'The Respond window did not open: ' + text(query('main')).slice(0, 300))
    const windowText = () => text(query('.co-review-window'))
    ensure(windowText().includes('If there are several fixes') && windowText().includes('Ask me') && windowText().includes('Agent decides'), 'The window did not show the setting: ' + windowText())
    ensure(button('Ask me', query('.co-review-window')).getAttribute('aria-checked') === 'true', 'Ask me is not the one chosen')
    await captureShot('respond-choices-window')
    await click(button('Agent decides', query('.co-review-window')))
    await until(() => values.get('settings.json')?.respond_fork_mode === 'agent', 'The setting was not remembered: ' + JSON.stringify(values.get('settings.json')))
    await click(button('Start'))
    await until(() => calls.messages.length === 3, 'The window sent nothing')
    const brief = calls.messages[2].content
    ensure(brief.includes('exactly one of three ways') && brief.includes('do not ask me: take your own recommended option') && !brief.includes('put each question in a "choices" list'), 'The brief for Agent decides was: ' + brief.slice(0, 700))
    await click(button('Close'))
    pass('the Respond window carries the setting, remembers it, and the brief follows it')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// A follow-up agent hands a PR back with questions: on a Möbius that takes the picks the PR page asks them with the same picker, and
// Continue with my choices continues with the picks; Continue without choosing is today's plain call. On a Möbius that does not, the card is today's.
window.runHandBackChoicesChecks = async () => {
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const handedBack = { ...prepared, id: 'handed-back', title: 'Handed back', summary: 'Handed back', status: 'open', number: 7, url: 'https://github.com/owner/project/pull/7', needs_attention: true,
    attention: { type: 'human_required', key: 'human_required:2', title: 'Needs your input', message: 'Two reviewers asked for opposite things on the connection.', detected_at: '2026-09-07T13:30:00Z', choices: fixtureChoices.slice(0, 1) },
    autopilot: { enabled: true, state: 'blocked', rounds_used: 2, push_mode: 'auto' } }
  const open = async capabilities => {
    window.fixtureCapabilities = capabilities
    reviewRuns.length = 0
    respondChats.length = 0
    calls.autopilot.length = 0
    values.delete(RESPONSE_KEY)
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' } }, records: [handedBack] })
    await openDeskView('Pull requests')
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-pull-page .co-pr-detail') && !query('.co-pr-detail .co-skel') && query('.co-escalation'), 'The hand-back was not shown')
  }
  try {
    // A Möbius that does not take the picks: today's card, with Continue following and Stop following.
    await open({ review_fix_merge: false, post_review: false })
    ensure(!query('.co-escalation .co-choice-q') && button('Continue following', query('.co-escalation')) && !button('Continue with my choices'), 'Without the capability the hand-back was not today’s card: ' + text(query('.co-escalation')))
    pass('without the capability the hand-back is today’s card: its reason and Continue following')
    // One that does: the same picker, and two ways on.
    await open({ review_fix_merge: false, post_review: false, autopilot_choices: true })
    const flag = query('.co-escalation')
    ensure(text(flag).includes('Two reviewers asked for opposite things on the connection.') && flag.querySelectorAll('.co-choice-q').length === 1, 'The hand-back did not ask its question: ' + text(flag))
    ensure(text(flag).includes('Following: pushes on its own · 0 of 1 chosen') && button('Continue with my choices', flag).disabled && !button('Continue following', flag) && button('Continue without choosing', flag) && button('Stop following', flag), 'The hand-back’s buttons or count were: ' + text(flag))
    await captureShot('hand-back-choices')
    await captureShot('hand-back-choices-foot', flag.querySelector('.co-choice-foot'))
    ensure(document.documentElement.scrollWidth <= window.innerWidth, 'The hand-back scrolls the page sideways')
    await click(flag.querySelector('input[value="warn"]'))
    ensure(text(flag).includes('1 of 1 chosen') && !button('Continue with my choices', flag).disabled, 'A pick did not turn Continue on: ' + text(flag))
    await click(button('Continue with my choices', flag))
    await until(() => calls.autopilot.length === 1 && query('.co-pr-detail') && !query('.co-pr-detail .co-skel') && !query('.co-escalation'), 'Continue did not reach the autopilot route, or the card stayed')
    ensure(calls.autopilot[0].enabled === true && JSON.stringify(calls.autopilot[0].picks) === JSON.stringify([{ choice: 'c1', answer: 'warn' }]) && calls.autopilot[0].push_mode === undefined, 'Continue sent: ' + JSON.stringify(calls.autopilot))
    pass('Continue with my choices resumes through the autopilot route with the picks in its body')
    // Continue without choosing is today's plain call.
    await open({ review_fix_merge: false, post_review: false, autopilot_choices: true })
    await click(button('Continue without choosing', query('.co-escalation')))
    await until(() => calls.autopilot.length === 1 && query('.co-pr-detail') && !query('.co-pr-detail .co-skel') && !query('.co-escalation'), 'Continue without choosing did not reach the autopilot route, or the card stayed')
    ensure(JSON.stringify(calls.autopilot[0].enabled) === 'true' && !('picks' in calls.autopilot[0]), 'Continue without choosing sent picks: ' + JSON.stringify(calls.autopilot))
    pass('Continue without choosing is the plain call, with no picks')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// The autopilot stopped card: when it stopped, the agent's whole note (four lines, then Show full message, and the control only when text is
// hidden), and the two ways on, each with its sentence. Stop following is the same autopilot route with enabled false.
window.runStoppedCardChecks = async () => {
  const checks = []
  const pass = name => checks.push({ name, status: 'pass' })
  const longNote = Array.from({ length: 12 }, (_, index) => 'Point ' + (index + 1) + ': a check failed for a reason that is not in this PR.').join(' ') + ' Nothing here is left for the agent to fix.'
  const stoppedAt = new Date(Date.now() - 2 * 3600 * 1000).toISOString()
  const record = (message, id = 'stopped-record') => ({ ...prepared, id, title: 'Stopped change', summary: 'Stopped change', status: 'open', number: 7, url: 'https://github.com/owner/project/pull/7', needs_attention: true,
    attention: { type: 'human_required', key: 'human_required:3', title: 'Needs your input', message, detected_at: stoppedAt }, autopilot: { enabled: true, state: 'blocked', rounds_used: 1, push_mode: 'auto' } })
  const open = async (message, id, { pauseClears = true } = {}) => {
    reviewRuns.length = 0
    respondChats.length = 0
    calls.autopilot.length = 0
    window.fixtureCapabilities = { review_fix_merge: false, post_review: false, autopilot_pause_clears_handback: pauseClears }
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' } }, records: [record(message, id)] })
    await openDeskView('Pull requests')
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-pull-page .co-pr-detail') && !query('.co-pr-detail .co-skel') && query('.co-escalation'), 'The stopped card was not shown')
  }
  const tall = node => Math.round(node.getBoundingClientRect().height)
  try {
    await open('The only failing check is a flake the PR did not cause.', 'stopped-short')
    ensure(!button('Show full message', query('.co-escalation')), 'A short note offered Show full message: ' + text(query('.co-escalation')))
    ensure(text(query('.co-escalation')).includes('Stopped 2h ago · it needs a decision from you'), 'The card did not say when it stopped: ' + text(query('.co-escalation')))
    pass('a short note shows whole, with no Show full message, and the card says when it stopped')
    await open(longNote)
    const flag = query('.co-escalation'), reason = flag.querySelector('.co-escalation-reason')
    await until(() => button('Show full message', flag), 'A long note offered no Show full message')
    ensure(reason.scrollHeight > reason.clientHeight + 1 && reason.textContent === longNote, 'The long note was cut in the page, not only in view')
    await captureShot('stopped-card', flag)
    await click(button('Show full message', flag))
    ensure(reason.scrollHeight <= reason.clientHeight + 1 && button('Show less', flag).getAttribute('aria-expanded') === 'true', 'Show full message did not show the whole note')
    await captureShot('stopped-card-open', flag)
    await click(button('Show less', flag))
    ensure(reason.scrollHeight > reason.clientHeight + 1 && button('Show full message', flag), 'Show less did not fold the note again')
    pass('a long note is clamped, Show full message opens all of it and Show less folds it')
    ensure(document.documentElement.scrollWidth <= window.innerWidth && flag.scrollWidth <= flag.clientWidth + 1, 'The stopped card scrolls sideways or clips')
    for (const label of ['Continue following', 'Stop following', 'Show full message']) ensure(tapsFull(button(label, flag)), label + ' is not a full tap: drawn ' + tall(button(label, flag)) + 'px tall')
    ensure(text(flag).includes('does not replay the old review') && text(flag).includes('leaves this PR alone until you switch following on again'), 'The sentences under the buttons were missing: ' + text(flag))
    pass('the buttons are full tap targets, each with its sentence, and nothing scrolls sideways')
    await click(button('Stop following', flag))
    await until(() => calls.autopilot.length === 1 && query('.co-pr-detail') && !query('.co-pr-detail .co-skel') && !query('.co-escalation'), 'Stop following did not reach the autopilot route, or the card stayed')
    ensure(JSON.stringify(calls.autopilot[0]) === JSON.stringify({ url: '/api/github/contributions/fixture-app/stopped-record/autopilot', enabled: false }), 'Stop following sent: ' + JSON.stringify(calls.autopilot))
    // The page read the record again, so the card is gone for good: leaving the PR and opening it again does not bring it back.
    await click(button('Back to Pull requests'))
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'Back did not return to the list')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-pull-page .co-pr-detail') && !query('.co-pr-detail .co-skel'), 'The PR did not open again')
    ensure(!query('.co-escalation'), 'The stopped card came back on the next visit: ' + text(query('.co-pr-detail')).slice(0, 300))
    pass('Stop following is the autopilot route with enabled false, and the card stays gone on the next visit')
    await open(longNote)
    await click(button('Continue following', query('.co-escalation')))
    await until(() => calls.autopilot.length === 1 && query('.co-pr-detail') && !query('.co-pr-detail .co-skel') && !query('.co-escalation'), 'Continue following did not reach the autopilot route, or the card stayed')
    ensure(JSON.stringify(calls.autopilot[0]) === JSON.stringify({ url: '/api/github/contributions/fixture-app/stopped-record/autopilot', enabled: true }), 'Continue following sent: ' + JSON.stringify(calls.autopilot))
    pass('Continue following is the plain autopilot call with enabled true')
    // An older Möbius without the autopilot_pause_clears_handback capability: Stop pauses autopilot but the platform keeps the
    // flag, so after the press the card reads the record (the grant paused while it still needs the owner) and says it stopped and
    // why the card stays, instead of showing the alarm card again as if nothing happened.
    await open('A check failed for a reason the PR did not cause.', 'stopped-older', { pauseClears: false })
    window.onAutopilotPost = (body, id) => {
      const stopped = (window.mountedRecords || []).find(item => item.id === id)
      if (!stopped) return
      const cleared = body.enabled // an older platform clears the hand-back only when following resumes
      const answered = { ...stopped, needs_attention: cleared ? false : stopped.needs_attention, attention: cleared ? null : stopped.attention, autopilot: { ...stopped.autopilot, enabled: body.enabled, state: 'idle' } }
      values.set('contributions/' + id + '.json', answered); window.deskRecords = [answered]
    }
    await captureShot('stopped-card-older-before', query('.co-escalation'))
    await click(button('Stop following', query('.co-escalation')))
    await until(() => query('.co-pr-feedback-flag.is-news') && !query('.co-escalation'), 'Stop on an older Möbius left no Stopped following line, or the red card stayed')
    ensure(text(query('.co-pr-feedback-flag.is-news')).includes('Stopped following') && text(query('.co-pr-feedback-flag.is-news')).includes('keeps this card until'), 'The older-Möbius Stop line was: ' + text(query('.co-pr-feedback-flag.is-news')))
    await captureShot('stopped-card-older-stop', query('.co-pr-feedback-flag.is-news'))
    window.onAutopilotPost = undefined
    pass('on an older Möbius without the capability, Stop following says it stopped and the card does not just look inert')
    // The press took, but the record cannot be read again: the card stays as it was and says where things stand, instead of looking inert.
    await open('A check failed for a reason the PR did not cause.', 'stopped-unread')
    window.onAutopilotPost = (body, id) => { values.delete('contributions/' + id + '.json') }
    await click(button('Continue following', query('.co-escalation')))
    await until(() => calls.autopilot.length === 1 && text(query('.co-escalation')).includes('Saved. The page catches up at the next sync.'), 'A press whose record could not be read again said nothing: ' + text(query('.co-escalation')))
    ensure(!button('Continue following', query('.co-escalation')).disabled, 'The buttons stayed off after the press')
    await captureShot('stopped-card-unread', query('.co-escalation'))
    window.onAutopilotPost = undefined
    pass('when the record cannot be read again after a press, the card says it saved and the page catches up at the next sync')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  }
}

// A reviewer who looked again and only commented still holds a change request on GitHub, and an approval of an older commit
// stays good when the PR's own work did not change. The PR page says so in one voice and offers the one next step.
const OLD_HEAD = 'd'.repeat(40)
const reviewer = { login: 'teammate', __typename: 'User' }
const OWN_LOOKED_AGAIN = { author: { login: 'reconnected-owner' }, reviewDecision: 'CHANGES_REQUESTED',
  latestOpinionatedReviews: { nodes: [{ state: 'CHANGES_REQUESTED', author: reviewer, commit: { oid: OLD_HEAD } }] },
  latestReviews: { nodes: [{ state: 'COMMENTED', author: reviewer, commit: { oid: HEAD } }] } }
// The same approval at another old commit: what GitHub says about a pair of commits cannot change, so the app asks once per pair.
const approvedAt = oid => ({ author: { login: 'reconnected-owner' }, reviewDecision: 'APPROVED',
  latestOpinionatedReviews: { nodes: [{ state: 'APPROVED', author: reviewer, commit: { oid } }] } })
const OWN_APPROVED_BEFORE = approvedAt(OLD_HEAD)
const ownFile = (name, lines, hunk = '@@ -1 +1 @@') => ({ filename: name, status: 'modified', additions: lines.length, deletions: 0, patch: hunk + '\n' + lines.map(line => '+' + line).join('\n') })
window.runAskApprovalChecks = async () => {
  const checks = []
  const hint = () => text(query('.co-next-hint'))
  const pill = () => text(query('.co-next-step .co-row-problem'))
  const menuItems = () => [...document.querySelectorAll('[role=menuitem]')]
  const button = label => [...document.querySelectorAll('button')].find(node => text(node) === label)
  const sideways = () => document.documentElement.scrollWidth <= window.innerWidth
  const openPage = async () => {
    // An own PR waiting on its reviewers is no Inbox row: it is listed under Pull requests.
    await openDeskView('Pull requests')
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('.co-next-hint'), 'The PR page did not open')
  }
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    window.fixtureCapabilities = { request_rereview_now: true, ask_approval_now: true, merge_now: true, pr_machine: true }
    // 1. Looked again, not approved.
    await mountDeskApp({ own: true, pullPatch: OWN_LOOKED_AGAIN })
    await openPage()
    ensure(!pill(), 'Waiting on an approval wore the badge of a problem: ' + pill())
    ensure(hint().startsWith('teammate looked again and left a comment, but GitHub still holds their change request'), 'The panel said: ' + hint())
    ensure(button('Ask teammate to approve'), 'The next step offered no Ask button: ' + [...document.querySelectorAll('button')].map(node => text(node)).join(' | '))
    ensure(sideways(), 'The PR page scrolls sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    checks.push({ name: 'a reviewer who looked again without approving reads as one state, with Ask for approval as the next step', status: 'pass' })
    await captureShot('ask-approval-page')
    // The Actions menu puts the Ask first, and dims the re-review ask with the reason.
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await until(() => menuItems().length, 'The Actions menu did not open')
    const titles = menuItems().map(node => text(node.querySelector('strong')))
    ensure(titles[0] === 'Ask teammate to approve' && titles.includes('Ask for re-review'), 'The menu offered: ' + titles.join(', '))
    ensure(!menuItems().find(node => text(node.querySelector('strong')) === 'Ask for re-review').disabled && menuItems().find(node => text(node.querySelector('strong')) === 'Ask for re-review').getAttribute('aria-disabled') !== 'true', 'Ask for re-review was dimmed: your own asks stay on')
    await captureShot('ask-approval-menu')
    await click(menuItems()[0])
    await until(() => query('.co-review-window'), 'The confirm sheet did not open')
    const sheet = text(query('.co-review-window'))
    ensure(sheet.includes('Ask teammate to approve #7?') && sheet.includes('@teammate you left a comment on this version') && sheet.includes('Posts exactly this note, once.'), 'The sheet said: ' + sheet)
    ensure(sideways(), 'The sheet scrolls the page sideways')
    const box = query('.co-review-window').getBoundingClientRect()
    ensure(box.left >= 0 && box.right <= window.innerWidth, 'The sheet ran off the screen: ' + Math.round(box.left) + ' to ' + Math.round(box.right) + ' of ' + window.innerWidth)
    await captureShot('ask-approval-sheet')
    checks.push({ name: 'the Ask sheet shows the exact note and stays on the screen', status: 'pass' })
    await click(button('Ask for approval'))
    await until(() => calls.asks.length === 1, 'Nothing was sent to the platform')
    const asked = calls.asks[0]
    ensure(asked.repo === 'owner/project' && asked.number === 7 && asked.head_sha === HEAD && asked.people.join() === 'teammate' && asked.note.startsWith('@teammate there is a new version of this PR') && asked.note.includes('- @teammate you left a comment on this version'), 'The platform got: ' + JSON.stringify(asked))
    ensure([...new Set(asked.note.match(/@[A-Za-z0-9-]+/g))].join() === '@teammate', 'The note named someone who was not asked: ' + asked.note)
    // What was posted is what the sheet showed (markdown marks aside), not a rebuild of it.
    ensure(asked.note.split('\n').filter(line => line.trim()).every(line => sheet.includes(line.replace(/\x60/g, '').replace(/^- /, '').trim())), 'The posted note is not the one the sheet showed: ' + asked.note)
    await until(() => text(query('.co-review-window')).includes('Note posted'), 'The sheet did not say the note was posted: ' + text(query('.co-review-window')))
    checks.push({ name: 'Ask for approval sends one note naming only the person asked, and says it was posted', status: 'pass' })
    // The longest GitHub login (39 characters) in the title, the sentence and the note must wrap, never push the screen sideways.
    const longLogin = 'a-reviewer-with-the-longest-login-1234'
    ensure(longLogin.length === 38 || longLogin.length === 39, 'The long login fixture is ' + longLogin.length)
    await click(button('Done'))
    const longReviewer = { login: longLogin, __typename: 'User' }
    await mountDeskApp({ own: true, pullPatch: { ...OWN_LOOKED_AGAIN,
      latestOpinionatedReviews: { nodes: [{ state: 'CHANGES_REQUESTED', author: longReviewer, commit: { oid: OLD_HEAD } }] },
      latestReviews: { nodes: [{ state: 'COMMENTED', author: longReviewer, commit: { oid: HEAD } }] } } })
    await openPage()
    ensure(hint().includes(longLogin) && sideways(), 'A long login pushed the PR page sideways: ' + document.documentElement.scrollWidth + ' of ' + window.innerWidth)
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await until(() => menuItems().length, 'The Actions menu did not open for the long login')
    const longBox = query('.co-agent-menu-list').getBoundingClientRect()
    ensure(longBox.left >= 0 && longBox.right <= window.innerWidth && sideways(), 'The menu with a long login ran off the screen')
    await click(menuItems()[0])
    await until(() => query('.co-review-window'), 'The sheet did not open for the long login')
    const longSheet = query('.co-review-window').getBoundingClientRect()
    ensure(longSheet.left >= 0 && longSheet.right <= window.innerWidth && sideways(), 'The sheet with a long login ran off the screen')
    await captureShot('ask-approval-long-login-sheet')
    checks.push({ name: 'the longest GitHub login wraps in the page, the menu and the sheet without pushing the screen sideways', status: 'pass' })
    // Ask for re-review lists only people GitHub takes a request for (a writer whose request or approval stands), not someone who only commented.
    const commenter = { login: 'kim', __typename: 'User' }
    await mountDeskApp({ own: true, pullPatch: { ...OWN_LOOKED_AGAIN, latestReviews: { nodes: [{ state: 'COMMENTED', author: reviewer, commit: { oid: HEAD } }, { state: 'COMMENTED', author: commenter, commit: { oid: HEAD } }] } } })
    await openPage()
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await until(() => menuItems().length, 'The Actions menu did not open for the re-review ask')
    await click(menuItems().find(node => text(node.querySelector('strong')) === 'Ask for re-review'))
    await until(() => query('.co-review-window'), 'The re-review sheet did not open')
    await captureShot('ask-rereview-sheet')
    const asked2 = [...query('.co-review-window').querySelectorAll('.co-rw-check strong')].map(node => text(node))
    ensure(asked2.join() === 'teammate', 'The re-review sheet offered: ' + asked2.join(', '))
    const box2 = query('.co-review-window').getBoundingClientRect()
    ensure(box2.left >= 0 && box2.right <= window.innerWidth && sideways(), 'The re-review sheet ran off the screen')
    checks.push({ name: 'Ask for re-review lists the person GitHub holds a request for, not someone who only commented', status: 'pass' })
    // 2. An approval of an older commit whose work is the same carries over.
    window.compareAnswers = commit => ({ files: [ownFile('a.js', ['one', 'two'], commit === HEAD ? '@@ -40,0 +41,2 @@' : '@@ -3,0 +3,2 @@')] })
    await mountDeskApp({ own: true, pullPatch: OWN_APPROVED_BEFORE })
    await openPage()
    await until(() => /approved by teammate/i.test(hint()), 'The approval did not carry over: ' + hint())
    ensure(/approved by teammate/i.test(hint()) && hint().includes('lines you added and removed are the same as when they approved'), 'The panel said: ' + hint())
    await captureShot('carried-approval-page')
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await until(() => menuItems().length, 'The Actions menu did not open')
    const merge = menuItems().find(node => text(node.querySelector('strong')) === 'Merge')
    ensure(merge && merge.getAttribute('aria-disabled') !== 'true' && !merge.disabled, 'Merge was not offered for a carried approval')
    await click(merge)
    await until(() => query('.co-review-window'), 'The merge sheet did not open')
    ensure(text(query('.co-review-window')).includes('Approved by teammate on ' + OLD_HEAD.slice(0, 7) + '. The lines you added and removed have not changed since'), 'The merge sheet said: ' + text(query('.co-review-window')))
    await captureShot('carried-approval-merge-sheet')
    checks.push({ name: 'an approval of an older commit whose own work is the same carries over: Ready to merge, and the merge sheet says why', status: 'pass' })
    // 3. The work changed: the approval is old, and one comparison that cannot be read is treated the same.
    window.compareAnswers = commit => ({ files: [ownFile('a.js', commit === HEAD ? ['one', 'CHANGED'] : ['one', 'two'])] })
    await mountDeskApp({ own: true, pullPatch: approvedAt('e'.repeat(40)) })
    await openPage()
    await until(() => !hint().includes('are the same as when they approved') && /old|changed|since/i.test(hint()), 'A changed PR did not read as an old approval: ' + pill())
    window.compareAnswers = () => ({ message: 'Not Found' })
    await mountDeskApp({ own: true, pullPatch: approvedAt('f'.repeat(40)) })
    await openPage()
    await until(() => !hint().includes('are the same as when they approved') && /old|changed|since/i.test(hint()), 'An unreadable comparison did not read as an old approval: ' + pill())
    checks.push({ name: 'when the work changed, or the comparison cannot be read, the approval stays old', status: 'pass' })
    // 4. Somebody else commented on this version without approving: that comment outranks the old approval (it needs their approval too).
    await mountDeskApp({ own: true, pullPatch: { ...approvedAt('e'.repeat(40)), latestReviews: { nodes: [{ state: 'COMMENTED', author: { login: 'second-reviewer', __typename: 'User' }, commit: { oid: HEAD } }] } } })
    await openPage()
    await until(() => /comment/i.test(hint()), 'A comment on this version did not outrank the old approval: ' + hint())
    ensure(hint().includes('second-reviewer left a comment'), 'The panel said: ' + hint())
    checks.push({ name: 'a comment on this version outranks an old approval: the PR reads Commented · not approved and asks the commenter', status: 'pass' })
    // 5. Where Möbius confirms the owner's taps on its own sheet (it advertises owner_confirm), that sheet is the one confirm: Merge is one tap on
    // the action, the app draws no confirm of its own (its sheet only waits, and says Merging… once Möbius has confirmed), Möbius is asked for exactly
    // the request that is then sent, and a cancel sends nothing.
    // "Merge options…" is the way to choose how it lands first: a second, smaller choice on the Merge row, and only where the repository allows more than one way. Without owner_confirm the
    // blocks above are the proof that nothing changed: the app's own sheet, and no request to the shell.
    window.compareAnswers = commit => ({ files: [ownFile('a.js', ['one', 'two'], commit === HEAD ? '@@ -40,0 +41,2 @@' : '@@ -3,0 +3,2 @@')] })
    const landable = { nameWithOwner: 'owner/project', viewerPermission: 'WRITE', squashMergeAllowed: true, mergeCommitAllowed: true, rebaseMergeAllowed: false }
    const menuItem = title => menuItems().find(node => text(node.querySelector('strong')) === title)
    const mergeOptions = () => menuItem('Merge')?.parentElement.querySelector('.co-agent-menu-side')
    const openMenu = async () => { await click(query('[aria-label="Choose an action for PR 7"]')); await until(() => menuItems().length, 'The Actions menu did not open') }
    await mountDeskApp({ own: true, pullPatch: { ...OWN_APPROVED_BEFORE, repository: landable } })
    await openPage()
    await openMenu()
    ensure(menuItem('Merge') && !mergeOptions(), 'The menu offered Merge options… without the shell’s sheet: ' + menuItems().map(node => text(node.querySelector('strong'))).join(', '))
    await captureShot('merge-menu-app-sheet')
    window.fixtureCapabilities = { request_rereview_now: true, ask_approval_now: true, merge_now: true, pr_machine: true, owner_confirm: true }
    await mountDeskApp({ own: true, pullPatch: { ...OWN_APPROVED_BEFORE, repository: landable } })
    await openPage()
    await openMenu()
    ensure(mergeOptions()?.getAttribute('aria-label') === 'Merge options… Choose how it lands.' && !menuItem('Merge options…'), 'Merge options… is not a second choice on the Merge row: ' + menuItems().map(node => text(node.querySelector('strong')) || node.getAttribute('aria-label')).join(', '))
    const rows = query('.co-agent-menu-rows'), fits = rows.scrollHeight <= rows.clientHeight
    ensure(getComputedStyle(rows).scrollbarWidth === 'none' && (fits || getComputedStyle(rows).overflowY === 'auto' || window.innerWidth <= 680), 'The menu rows show a scrollbar or cannot scroll: ' + getComputedStyle(rows).scrollbarWidth + ' ' + getComputedStyle(rows).overflowY)
    await captureShot('merge-menu-shell-sheet')
    window.holdOwnerGrant = new Promise(resolve => { window.releaseOwnerGrant = resolve })
    await click(menuItem('Merge'))
    await until(() => calls.grants.length === 1, 'Merge did not ask the shell')
    ensure(!query('.co-review-window'), 'The app drew a window under the shell’s sheet: ' + text(query('.co-review-window')))
    ensure(query('.co-dialog.is-bare:modal'), 'The page stayed usable while Möbius asked')
    ensure(calls.merges.length === 0, 'Merge was sent before the owner confirmed')
    await captureShot('merge-one-tap-waiting')
    window.releaseOwnerGrant(); window.holdOwnerGrant = null
    await until(() => calls.merges.length === 1, 'Merge was not sent once the owner confirmed')
    const mergeBody = { repo: 'owner/project', number: 7, head_sha: HEAD }
    ensure(JSON.stringify(calls.merges[0]) === JSON.stringify(mergeBody), 'The default tap sent ' + JSON.stringify(calls.merges[0]))
    ensure(JSON.stringify(calls.grants[0].args) === JSON.stringify(['merge', {}, mergeBody]), 'The shell was asked for ' + JSON.stringify(calls.grants[0].args))
    ensure(calls.requests.findIndex(call => call.url.endsWith('/pulls/merge')) >= calls.grants[0].requestsBefore, 'The merge was sent before the shell was asked')
    await until(() => text(query('.co-review-window')).includes('Merged'), 'The sheet did not say it merged: ' + text(query('.co-review-window')))
    await click(button('Done'))
    checks.push({ name: 'where Möbius confirms on its own sheet, Merge is one tap: the app draws no window of its own meanwhile, the shell is asked for exactly the request, then it is sent', status: 'pass' })
    // The page of a PR that merged offers nothing more, though this GitHub goes on calling it open: the rest starts on a PR nobody has merged.
    ensure(text(query('.co-pull-page .co-pr-state')).startsWith('Merged') && !query('[aria-label="Choose an action for PR 7"]'), 'The merged PR still reads: ' + text(query('.co-pull-page .co-pr-state')))
    await mountDeskApp({ own: true, pullPatch: { ...OWN_APPROVED_BEFORE, repository: landable } })
    await openPage()
    window.ownerGrantAnswer = false
    await openMenu()
    await click(menuItem('Merge'))
    await until(() => calls.grants.length === 2 && !query('.co-review-window'), 'The app’s sheet stayed after the owner cancelled the shell’s')
    ensure(calls.merges.length === 1, 'A cancelled Merge was sent')
    window.ownerGrantAnswer = new Error('GitHub says this PR cannot be merged yet.')
    await openMenu()
    await click(menuItem('Merge'))
    await until(() => calls.grants.length === 3 && text(query('.co-review-window')).includes('GitHub says this PR cannot be merged yet.'), 'The platform’s sentence was not shown: ' + text(query('.co-review-window')))
    ensure(calls.merges.length === 1, 'A refused Merge was sent')
    await click(cancelButton(query('.co-review-window')))
    checks.push({ name: 'a cancel sends nothing and closes; a refusal sends nothing and shows the platform’s sentence', status: 'pass' })
    window.ownerGrantAnswer = undefined
    await openMenu()
    await click(mergeOptions())
    await until(() => query('.co-rw-rungs'), 'Merge options… did not show how it lands')
    await click([...document.querySelectorAll('[role=radio]')].find(node => text(node).includes('Create a merge commit')))
    ensure(text(query('.co-review-window .co-btn-primary')) === 'Merge', 'The sheet’s button did not name the chosen way: ' + text(query('.co-review-window .co-btn-primary')))
    await captureShot('merge-options-sheet')
    await click(query('.co-review-window .co-btn-primary'))
    await until(() => calls.merges.length === 2, 'The chosen way was not sent')
    ensure(calls.merges[1].method === 'merge' && JSON.stringify(calls.grants[3].args) === JSON.stringify(['merge', {}, calls.merges[1]]), 'The shell was asked for ' + JSON.stringify(calls.grants[3]?.args) + ' and the platform got ' + JSON.stringify(calls.merges[1]))
    checks.push({ name: 'Merge options… lets the owner choose how it lands, then the shell confirms that exact choice', status: 'pass' })
    // 6. GitHub says up front that this account can only read the repository: Merge is stopped with the reason, and no sheet opens.
    const mergesBefore = calls.merges.length
    await mountDeskApp({ own: true, pullPatch: { ...approvedAt(HEAD), repository: { ...landable, viewerPermission: 'READ' } } })
    await openPage()
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await until(() => menuItems().length, 'The Actions menu did not open')
    const stopped = menuItems().find(node => text(node.querySelector('strong')) === 'Merge')
    ensure(stopped && (stopped.getAttribute('aria-disabled') === 'true' || stopped.disabled), 'Merge was offered to an account that can only read')
    ensure(text(stopped.querySelector('small')) === 'Merging needs write access to this repository. Your account has read access.', 'Merge said: ' + text(stopped))
    await captureShot('merge-without-write-access')
    ensure(!mergeOptions(), 'Merge Options was shown even though Merge cannot run')
    await click(stopped)
    ensure(!query('.co-review-window') && calls.merges.length === mergesBefore, 'A stopped Merge still opened a sheet or sent a merge')
    checks.push({ name: 'Merge is stopped, with its reason, for an account that can only read; no sheet opens and nothing is sent', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    delete window.compareAnswers
    window.fixtureCapabilities = undefined
    window.ownerGrantAnswer = undefined; window.holdOwnerGrant = undefined
  }
}

// The whole app, on a Möbius that can switch following on after a PR was sent (it advertises follow_after_send): the Actions menu
// offers Follow this PR instead of Finish it for me, the window chooses how fixes are published, Möbius's own sheet confirms exactly the
// body that is then sent, the PR page gets one quiet Following line with Pause and Resume, and the way it pushes can be changed.
// On a Möbius without the capability nothing of this shows.
window.runFollowChecks = async () => {
  const checks = []
  const menuItems = () => [...document.querySelectorAll('[role=menuitem]')]
  const titles = () => menuItems().map(node => text(node.querySelector('strong')))
  const menuItem = title => menuItems().find(node => text(node.querySelector('strong')) === title)
  const button = (label, scope = document) => [...scope.querySelectorAll('button')].find(node => text(node) === label)
  const sideways = () => document.documentElement.scrollWidth <= window.innerWidth
  const sent = { ...prepared, id: 'followed-record', status: 'open', number: 7, url: 'https://github.com/owner/project/pull/7' }
  const target = { repo: 'owner/project', number: 7, head_sha: HEAD }
  const route = '/api/github/contributions/fixture-app/followed-record/autopilot'
  let block = null
  // What the platform's mirror would now say on the record, as the app re-reads it after each call.
  window.onAutopilotPost = body => {
    block = { enabled: body.enabled, state: 'idle', rounds_used: 0, rounds: [], push_mode: body.push_mode || block?.push_mode || 'auto' }
    const record = { ...sent, autopilot: block }
    values.set('contributions/followed-record.json', record)
    window.deskRecords = [record]
  }
  const openPage = async () => {
    // An own PR waiting on its reviewers is no Inbox row: it is listed under Pull requests.
    await openDeskView('Pull requests')
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && query('.co-pr-detail-actions'), 'The PR page did not open')
  }
  // The PR's record loads in the background after its page opens, so a menu opened at once may lack the row that depends on it: open it
  // again until the row named is in it.
  const openMenu = async (title = '') => {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      await click(query('[aria-label="Choose an action for PR 7"]'))
      await until(() => menuItems().length, 'The Actions menu did not open')
      if (!title || menuItem(title)) return
      await click(query('[aria-label="Choose an action for PR 7"]'))
      await new Promise(resolve => setTimeout(resolve, 200))
    }
    throw new Error('The Actions menu never offered ' + title + ': ' + titles().join(', '))
  }
  const line = () => text(query('.co-follow-line'))
  try {
    reviewRuns.length = 0
    respondChats.length = 0
    // The fixture's live-state check answers merged unless told otherwise: this PR is open.
    window.fixtureLiveState = 'OPEN'
    // 1. A Möbius that cannot follow after Send: the menu and the page are as they were.
    window.fixtureCapabilities = { merge_now: true, pr_machine: true }
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' } }, records: [sent] })
    await openPage()
    await openMenu()
    ensure(titles().includes('Finish it for me') && !titles().includes('Follow this PR') && !query('.co-follow-line'), 'Without follow_after_send the menu offered: ' + titles().join(', '))
    checks.push({ name: 'without follow_after_send the menu keeps Finish it for me and nothing of following shows', status: 'pass' })
    // 2. A Möbius that can: Follow this PR takes its place.
    window.fixtureCapabilities = { merge_now: true, pr_machine: true, owner_confirm: true, follow_after_send: true, follow_ask_mode: true }
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' } }, records: [sent] })
    await openPage()
    await openMenu('Follow this PR')
    ensure(titles().includes('Follow this PR') && !titles().includes('Finish it for me'), 'The menu offered: ' + titles().join(', '))
    await captureShot('follow-menu')
    await click(menuItem('Follow this PR'))
    await until(() => query('.co-review-window'), 'The Follow window did not open')
    const sheet = text(query('.co-review-window'))
    ensure(sheet.includes('Follow #7?') && sheet.includes('Ask me before each push') && sheet.includes('Push on its own') && sheet.includes('It never merges'), 'The window said: ' + sheet)
    ensure(sideways(), 'The window scrolls the page sideways')
    await captureShot('follow-window')
    await click(query('.co-review-window .co-btn-primary'))
    await until(() => calls.autopilot.length === 1, 'Following did not reach the platform: ' + text(query('.co-review-window')))
    const start = { enabled: true, push_mode: 'ask', ...target }
    ensure(JSON.stringify(calls.grants.at(-1).args) === JSON.stringify(['follow', { record_id: 'followed-record' }, start]), 'Möbius was asked for ' + JSON.stringify(calls.grants.at(-1)?.args))
    ensure(JSON.stringify(calls.autopilot[0]) === JSON.stringify({ url: route, ...start }), 'The platform got ' + JSON.stringify(calls.autopilot[0]))
    ensure(calls.requests.findIndex(call => call.url === route) >= calls.grants.at(-1).requestsBefore, 'Following was sent before Möbius was asked')
    await click(button('Done'))
    await until(() => query('.co-follow-line'), 'The PR page drew no Following line')
    ensure(line().startsWith('Following') && line().includes('asks before each push') && button('Pause', query('.co-follow-line')), 'The line said: ' + line())
    ensure(sideways(), 'The Following line scrolls the page sideways')
    await captureShot('follow-line')
    checks.push({ name: 'Follow this PR chooses how fixes are published, Möbius confirms exactly the body that is sent, and the page says Following', status: 'pass' })
    // 3. Pause and Resume are the plain call: no sheet and no mode.
    await click(button('Pause', query('.co-follow-line')))
    await until(() => calls.autopilot.length === 2 && line().startsWith('Following paused'), 'Pause did not show: ' + line())
    ensure(JSON.stringify(calls.autopilot[1]) === JSON.stringify({ url: route, enabled: false }) && calls.grants.length === 1, 'Pause sent ' + JSON.stringify(calls.autopilot[1]) + ' after ' + calls.grants.length + ' sheets')
    await click(button('Resume', query('.co-follow-line')))
    await until(() => calls.autopilot.length === 3 && line().startsWith('Following ·'), 'Resume did not show: ' + line())
    ensure(JSON.stringify(calls.autopilot[2]) === JSON.stringify({ url: route, enabled: true }) && calls.grants.length === 1, 'Resume sent ' + JSON.stringify(calls.autopilot[2]))
    checks.push({ name: 'Pause and Resume are the plain call, with no sheet and no mode', status: 'pass' })
    // 4. Another way to push is new authority: it is confirmed again, and a cancel sends nothing.
    await openMenu('Following')
    ensure(titles().includes('Following') && !titles().includes('Follow this PR'), 'A followed PR offered: ' + titles().join(', '))
    await click(menuItem('Following'))
    await until(() => query('.co-review-window'), 'The Change window did not open')
    ensure(text(query('.co-review-window')).includes('Change how #7 is followed?') && text(query('.co-review-window')).includes('Pause') && query('.co-review-window .co-btn-primary').disabled, 'The window said: ' + text(query('.co-review-window')))
    await click([...document.querySelectorAll('.co-review-window [role=radio]')].find(node => text(node).includes('Push on its own')))
    ensure(!query('.co-review-window .co-btn-primary').disabled && text(query('.co-review-window .co-btn-primary')) === 'Change', 'The button said: ' + text(query('.co-review-window .co-btn-primary')))
    window.ownerGrantAnswer = false
    await click(query('.co-review-window .co-btn-primary'))
    await until(() => calls.grants.length === 2, 'Möbius was not asked to confirm the change')
    ensure(calls.autopilot.length === 3, 'A cancelled change was sent')
    // A cancel leaves the window on its choice, so the owner can pick again.
    ensure(query('.co-review-window') && !query('.co-review-window .co-btn-primary').disabled && text(query('.co-review-window .co-btn-primary')) === 'Change', 'The window did not return to its choice: ' + text(query('.co-review-window')))
    window.ownerGrantAnswer = undefined
    await click(query('.co-review-window .co-btn-primary'))
    await until(() => calls.autopilot.length === 4, 'The change did not reach the platform')
    const change = { enabled: true, push_mode: 'auto', ...target }
    ensure(JSON.stringify(calls.grants.at(-1).args) === JSON.stringify(['follow', { record_id: 'followed-record' }, change]) && JSON.stringify(calls.autopilot[3]) === JSON.stringify({ url: route, ...change }), 'The change sent ' + JSON.stringify(calls.autopilot[3]))
    await click(button('Done'))
    await until(() => line().includes('pushes on its own'), 'The line did not follow the change: ' + line())
    checks.push({ name: 'another way to push is confirmed on Möbius’s sheet, a cancel sends nothing and leaves the choice open, and the line follows the change', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    delete window.onAutopilotPost
    delete window.fixtureLiveState
    window.fixtureCapabilities = undefined
    window.ownerGrantAnswer = undefined
  }
}

// The whole app on a fresh page: a review the owner submits answers its request on
// GitHub, so the Desk row leaves the Inbox when the verdict posts, not at the
// next Sync. Reads after that (the frame shown again, the hub's probe) keep it honest.
window.runReviewRequestChecks = async () => {
  const checks = []
  const rows = () => [...document.querySelectorAll('.co-desk-row')]
  // A request is a row of the Inbox's Needs your review section, whether it waits for your review, has a verdict ready or one GitHub did not confirm.
  const askRows = () => [...(deskSection('Needs your review')?.querySelectorAll('.co-desk-row') || [])]
  const incomingReads = () => calls.requests.filter(call => call.url === '/api/github/graphql' && call.body?.query.includes('ContributeIncomingReviews')).length
  const settle = () => new Promise(resolve => setTimeout(resolve, 150))
  const approve = () => [...document.querySelectorAll('.co-verdict button')].find(node => text(node) === 'Approve on GitHub')
  const reviewTab = () => [...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Review'))
  const openVerdict = async () => {
    await click(rows().find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && reviewTab(), 'The PR page did not open')
    if (!approve()) await click(reviewTab())
    await until(approve, 'The PR page did not offer the proposed verdict')
  }
  const approveAndLeave = async () => {
    await click(approve())
    await until(() => !approve(), 'The verdict did not go out')
    await click(query('.co-desk-back'))
    await until(() => !query('.co-desk-back'), 'Back did not return to the Desk')
  }
  const realNow = Date.now
  try {
    reviewRuns.length = 0
    reviewRuns.push(verdictRun('proposed'))
    await mountDeskApp()
    await until(() => askRows().length === 1, 'The Desk did not list the review request')
    // GitHub did not confirm the verdict: the request may still stand, so the row stays.
    window.verdictOutcome = 'unknown'
    await openVerdict()
    await approveAndLeave()
    await settle()
    ensure(askRows().length === 1, 'An unconfirmed verdict took the row out of the Inbox')
    checks.push({ name: 'a verdict GitHub did not confirm leaves the request in place', status: 'pass' })
    // The verdict posted. GitHub still lists the PR for the moment (its search lags), yet the row leaves now.
    reviewRuns[0] = verdictRun('proposed')
    window.verdictOutcome = 'posted'
    // The review chat could not be woken to carry on with the merge: the approval itself went through, so it is a notice, not an error.
    window.mergeResumed = false
    await openVerdict()
    const readsBefore = incomingReads()
    await click(approve())
    await until(() => !approve(), 'The verdict did not go out')
    const notice = () => [...document.querySelectorAll('.co-pr-note[role=status]')].map(text).join(' | ')
    await until(() => notice().includes('Approved on GitHub. The merge did not continue by itself.'), 'The approval did not say its merge did not continue: ' + notice())
    ensure(!notice().includes('Agent progress unavailable') && !query('[role=alert]'), 'A successful approval was shown as an error: ' + notice())
    await captureShot('approval-merge-not-continued')
    window.mergeResumed = undefined
    checks.push({ name: 'an approval whose merge could not carry on is a notice, not "Agent progress unavailable"', status: 'pass' })
    await click(query('.co-desk-back'))
    await until(() => !query('.co-desk-back'), 'Back did not return to the Desk')
    await until(() => askRows().length === 0, 'The row stayed in the Inbox after the verdict posted')
    ensure(incomingReads() === readsBefore, 'The row left only because GitHub was read again, not because the verdict landed')
    checks.push({ name: 'a posted verdict takes the PR out of the Inbox at once, before any new GitHub read', status: 'pass' })
    // The frame shown again: the requests are not read again within five minutes of a read (55 GitHub points each), then they are, and show what GitHub says now.
    window.githubRequests = [pulls[1]]
    shownAgain()
    await settle()
    ensure(incomingReads() === readsBefore && askRows().length === 0, 'Showing the frame read GitHub again straight after a read')
    Date.now = () => realNow() + 6 * 60000
    shownAgain()
    await until(() => askRows().length === 1 && text(askRows()[0]).includes('Contribution 8'), 'Showing the frame again did not read the requests once the cooldown was over')
    // The PR you approved is no request any more. It is someone else's PR, approved at this version: landing it is up to them (pr-machine.js
    // reviewer.mergeable, nobody's turn), so it is no Inbox row at all and the one number counts Contribution 8 alone.
    const back = rows().filter(node => text(node).includes('Contribution 7'))
    ensure(back.length === 0 && rows().length === 1, 'The reviewed PR came back as a row after the next read: ' + rows().map(node => text(node)).join(' | '))
    const needsBadge = text(query('.co-rail-views .co-rail-count.is-you') || query('.co-desk-seg button[aria-pressed=true] b'))
    ensure(needsBadge === '1', 'The Inbox counted ' + needsBadge + ', not the one request that is left')
    await captureShot('needs-you-approved-pr-of-someone-else')
    checks.push({ name: 'the frame shown again reads the requests once the five-minute cooldown is over', status: 'pass' })
    // A read that fails is not "nothing asks for your review".
    window.failIncoming = true
    const failedFrom = incomingReads()
    Date.now = () => realNow() + 12 * 60000
    shownAgain()
    await until(() => incomingReads() === failedFrom + 1, 'The failing read was never attempted')
    await settle()
    ensure(askRows().length === 1 && text(askRows()[0]).includes('Contribution 8'), 'A failed read emptied Needs your review')
    checks.push({ name: 'a failed read keeps the requests that were listed', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    Date.now = realNow
  }
}

// The header's "Last synced" stands only on reads that came back: the review requests are one of them, on the first
// load and on a manual Sync alike (the hub settles a failed read without throwing, so nothing else reports it).
window.runSyncNoteChecks = async () => {
  const checks = []
  const note = () => query('.co-sync-note')?.textContent || ''
  const syncButton = () => query('.co-toolbar-refresh')
  const incomingReads = () => calls.requests.filter(call => call.url === '/api/github/graphql' && call.body?.query.includes('ContributeIncomingReviews')).length
  const syncAgain = async () => {
    await until(() => syncButton() && !syncButton().disabled, 'The Sync button never settled')
    const before = incomingReads()
    await click(syncButton())
    await until(() => incomingReads() > before, 'Sync did not read the review requests')
    await until(() => !syncButton().disabled, 'Sync did not finish')
  }
  try {
    reviewRuns.length = 0
    window.githubRequests = [pulls[0]]
    window.failIncoming = true
    await mountDeskApp()
    await until(() => note() && !note().startsWith('Updating…'), 'The first load left no sync note')
    await captureShot('sync-note-failed-read')
    ensure(note() === 'Couldn’t sync', 'A first load whose review-request read failed said: ' + note())
    ensure(syncButton().getAttribute('aria-describedby') === query('.co-sync-note').id && !query('.co-sync-note[role]'), 'The note is not the Sync button\'s description')
    checks.push({ name: 'a first load whose review-request read failed does not say Last synced', status: 'pass' })
    await syncAgain()
    ensure(note() === 'Couldn’t sync', 'A Sync whose review-request read failed said: ' + note())
    checks.push({ name: 'a manual Sync whose review-request read failed does not say Last synced', status: 'pass' })
    window.failIncoming = false
    await syncAgain()
    await until(() => note().startsWith('Last synced'), 'A Sync that read everything did not say Last synced: ' + note())
    checks.push({ name: 'a Sync that read everything says Last synced', status: 'pass' })
    await captureShot('header-sync')
    window.failIncoming = true
    await syncAgain()
    ensure(note().startsWith('Couldn’t sync · last synced'), 'A failed retry lost the last successful time: ' + note())
    checks.push({ name: 'a failed retry keeps the last successful time beside it', status: 'pass' })
    // The button stays one short line at every width: it draws the failure, and the last good time is only read aloud.
    const drawnLast = query('.co-sync-note .co-visually-hidden')?.getBoundingClientRect().width
    ensure(drawnLast <= 1, 'The failure note draws more than that it failed: ' + drawnLast)
    checks.push({ name: 'a failed retry draws only that it could not sync', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    window.failIncoming = false
  }
}

// The whole app, on a fake clock: the owner's Sync ends with one quiet line that says what it changed on the desk and
// goes away by itself; the app shown again after a while catches up on its own (no line, no busy button, the header's time
// moves) and never sooner than the GitHub cooldown.
window.runSyncLineChecks = async () => {
  const checks = []
  const clock = installClock()
  const syncButton = () => query('.co-toolbar-refresh')
  const line = () => query('.co-sync-result')
  const repositoryReads = () => calls.requests.filter(call => call.url === '/api/github/graphql' && call.body?.query.includes('ContributeRepositories')).length
  const incomingReads = () => calls.requests.filter(call => call.url === '/api/github/graphql' && call.body?.query.includes('ContributeIncomingReviews')).length
  const syncedAt = () => Date.parse(query('.co-sync-note time')?.getAttribute('datetime') || '')
  const advance = async seconds => { for (let step = 0; step < seconds; step++) await clock.advance(1000) }
  try {
    reviewRuns.length = 0
    window.githubRequests = [pulls[0]]
    await mountDeskApp()
    await until(() => query('.co-sync-note')?.textContent.startsWith('Last synced') && !syncButton().disabled, 'The first load did not settle')
    ensure(!line(), 'The first load said what it changed')
    // The owner's Sync: a new review request arrives with it.
    window.githubRequests = [pulls[0], pulls[1]]
    await click(syncButton())
    await until(() => line(), 'Sync did not say what it changed')
    ensure(text(line()).startsWith('Synced.') && text(line()).includes('1 new review request'), 'The line said: ' + text(line()))
    line().style.animation = 'none' // the picture shows the line while it stays, not as it fades out
    await captureShot('sync-result-line')
    ensure(line().closest('[role=status]'), 'The line is not announced politely')
    checks.push({ name: 'a Sync says what it changed on the desk, in a status line', status: 'pass' })
    await advance(7)
    ensure(!line(), 'The line stayed on screen')
    checks.push({ name: 'the line goes away by itself after a few seconds', status: 'pass' })
    await click(syncButton())
    await until(() => line(), 'A Sync that changed nothing said nothing')
    ensure(text(line()) === 'Synced. Nothing new for you.', 'A Sync with nothing new said: ' + text(line()))
    await advance(7)
    checks.push({ name: 'a Sync with nothing new says so', status: 'pass' })
    // Shown again soon: nothing to catch up on. After a while: one quiet sync.
    window.setFrameVisible(false)
    await advance(60)
    let reads = repositoryReads()
    window.setFrameVisible(true)
    await advance(5)
    ensure(repositoryReads() === reads, 'The app shown again after a minute synced everything')
    window.setFrameVisible(false)
    await advance(10 * 60)
    reads = repositoryReads()
    const inboxReads = incomingReads()
    const before = syncedAt()
    window.setFrameVisible(true)
    for (let step = 0; step < 30 && repositoryReads() === reads; step++) await advance(1)
    ensure(repositoryReads() > reads, 'The app shown again after ten minutes did not catch up on its own')
    await advance(5)
    // The inbox read costs 55 GitHub points: the catch-up shares the hub's one read of it and never queues a second behind it.
    ensure(incomingReads() === inboxReads + 1, 'The app shown again once read the review requests ' + (incomingReads() - inboxReads) + ' times, not once')
    ensure(!line() && syncButton().getAttribute('aria-busy') !== 'true', 'The catch-up showed progress or a line: it is meant to be quiet')
    ensure(syncedAt() > before, 'The header\'s time did not move with the catch-up')
    checks.push({ name: 'the app shown again after a while syncs quietly and the header time follows', status: 'pass' })
    // The review requests are read once, and the header's time follows that read's own outcome: not before it answers, and not at all when it fails.
    for (const outcome of ['answers', 'fails']) {
      window.setFrameVisible(false)
      await advance(10 * 60)
      let release
      window.holdIncoming = () => new Promise(resolve => { release = resolve })
      const stamped = syncedAt(), asked = incomingReads(), reposBefore = repositoryReads()
      window.setFrameVisible(true)
      for (let step = 0; step < 30 && !release; step++) await advance(1)
      ensure(release && incomingReads() === asked + 1, 'The app shown again did not read the review requests on its return')
      await advance(10)
      ensure(repositoryReads() > reposBefore, 'The catch-up did not go on to read the rest while the review requests were out')
      ensure(syncedAt() === stamped, 'The header\'s time moved while the review requests were still out (' + outcome + ')')
      ensure(incomingReads() === asked + 1, 'The catch-up queued a second review-request read behind the first')
      release(outcome === 'fails'); window.holdIncoming = undefined
      await advance(10)
      ensure(incomingReads() === asked + 1, 'The catch-up read the review requests again once the first settled')
      if (outcome === 'answers') ensure(syncedAt() > stamped, 'The header\'s time did not follow the review requests that answered')
      else ensure(syncedAt() === stamped, 'The header\'s time moved on a review-request read that failed')
      ensure(!line() && syncButton().getAttribute('aria-busy') !== 'true', 'The catch-up showed progress or a line (' + outcome + ')')
      checks.push({ name: outcome === 'answers' ? 'a catch-up waits for the review requests the hub is reading before the header\'s time moves' : 'a catch-up whose review-request read fails leaves the last good time to age', status: 'pass' })
    }
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 3000), forbidden: calls.forbidden }
  } finally {
    clock.restore()
  }
}

// The whole app, opened the way an owner opens it every day: from the last-known copy, with the update reading quietly.
// Records other writers change while the owner looks at them: the row and the open page change where they stand, what the owner opened, chose and
// typed stays, no Send goes away for a moment, and a confirmation sends only what it was opened on, in the version it showed.
async function ledgerInPlaceChecks(checks) {
  const HEAD_OF = { first: HEAD, second: SECOND_HEAD, third: 'd'.repeat(40) }
  const change = (id, title, extra = {}) => ({ ...prepared, id, chat_id: 'fixture-chat', title, created_at: '2026-09-08T10:00:00Z', updated_at: '2026-09-08T10:00:00Z', ...extra,
    plan: { ...prepared.plan, title, branch: 'fix/' + id, head_sha: HEAD_OF[id], ...extra.plan }, quality_review: { state: 'all_clear', reviewed_head_sha: HEAD_OF[id] } })
  const tab = name => [...document.querySelectorAll('[role=tab]')].find(node => text(node).startsWith(name))
  const rows = () => [...document.querySelectorAll('.co-prepared-tab .co-run-quiet-row')]
  const rowOf = title => rows().find(node => text(node).includes(title))
  const page = () => query('.co-pr-page')
  const sendBar = () => query('.co-run-primary.is-send .co-split-main')
  const confirmation = () => query('.co-run-approval')
  const sent = () => calls.requests.filter(call => call.method === 'POST' && /\/submit/.test(call.url))
  const saved = id => values.get('feed-cache.json')?.records.find(record => record.id === id)
  const readOf = id => calls.ledger.filter(call => call === 'contributions/' + id + '.json').length
  // The app looks at once when the frame is shown again; the change has landed once the saved feed holds it.
  const lookNow = async landed => { shownAgain(); await until(landed, 'The change never reached the app') }
  const merged = { ...prepared, id: 'merged-elsewhere', status: 'open', number: 60, url: 'https://github.com/owner/project/pull/60', title: 'Merged on GitHub', created_at: '2026-09-08T09:00:00Z', updated_at: '2026-09-08T09:00:00Z' }
  try {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json']) values.delete(key)
    window.deskRecords = []
    window.checkEveryRecord = true
    // The project differs from GitHub, so it has a Local changes tab. Every read of the sources has a time of its own, as on Möbius.
    let reads = 0
    const sources = (paths, head = HEAD) => { window.fixtureApps = [{ ...projects[0], head_sha: head, reconciliation: { available: true, local_only_count: paths.length, local_only_paths: paths } }] }
    const diffOf = files => Object.entries(files).map(([path, line]) => 'diff --git a/' + path + ' b/' + path + '\n--- a/' + path + '\n+++ b/' + path + '\n@@ -1 +1 @@\n-old\n+' + line + '\n').join('')
    sources(['local.js', 'other.js'])
    window.fixtureSourceTime = () => 'read ' + (++reads)
    window.fixtureSourceDiff = diffOf({ 'local.js': 'local improvement', 'other.js': 'first try' })
    writeRecord(change('first', 'First change')); writeRecord(merged)
    await mountDeskApp()
    await until(() => deskOpen() && saved('merged-elsewhere')?.status === 'merged', 'GitHub did not say that the open record had merged')
    const phone = getComputedStyle(query('.co-desk-chips')).display !== 'none'
    await click(phone ? reposTab() : query('.co-rail-item.is-project'))
    if (phone) { await until(() => query('.co-source-row'), 'The repositories did not open'); await click(query('.co-source-row')) }
    await until(() => tab('Prepared PRs') && sendBar(), 'The project did not open with its prepared PR')
    await click(tab('Prepared PRs'))

    // A second PR becomes ready while the check of its source is still out: nothing about the first one changes, and the new row comes complete.
    const firstRow = rowOf('First change')
    const lost = []
    const watcher = new MutationObserver(() => { if (!sendBar() || sendBar().disabled || rowOf('First change') !== firstRow) lost.push(text(query('.co-decisions'))) })
    watcher.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    window.holdReviewStatus = true
    writeRecord(change('second', 'Second change'))
    shownAgain()
    await until(() => window.releaseReviewStatus, 'The new prepared record was not checked')
    for (let turn = 0; turn < 5; turn++) await frame()
    ensure(!rowOf('Second change') && sendBar() && !sendBar().disabled, 'The new row came before its check, or Send went away meanwhile')
    window.holdReviewStatus = false; window.releaseReviewStatus(); window.releaseReviewStatus = null
    await until(() => rowOf('Second change') && text(sendBar()).startsWith(stageWords('ready').action(2)), 'The second PR did not come ready to send: ' + text(query('main')).slice(0, 600))
    watcher.disconnect()
    ensure(!lost.length, 'Send or the first row went away while the second PR arrived: ' + lost[0])
    checks.push({ name: 'a PR an agent prepares arrives ready, once, and no Send or row beside it goes away meanwhile', status: 'pass' })

    // A check GitHub or Möbius does not answer takes no Send away from the others.
    window.failReviewStatus = true
    writeRecord(change('third', 'Third change'))
    await lookNow(() => saved('third'))
    window.failReviewStatus = false
    ensure(text(sendBar()).startsWith(stageWords('ready').action(2)) && text(rowOf('Third change')).includes('Source check unavailable'), 'An unanswered check said: ' + text(query('main')).slice(0, 600))
    removeRecord('third')
    await lookNow(() => !saved('third'))
    ensure(!rowOf('Third change') && rowOf('First change') === firstRow, 'The withdrawn PR stayed, or took another row with it')
    checks.push({ name: 'an unanswered check is said on the new row alone, and a withdrawn PR leaves by itself', status: 'pass' })

    // The page the owner reads: its words change, its tab, its place and the page itself stay.
    await click(firstRow)
    await until(page, 'The prepared PR did not open')
    await click([...document.querySelectorAll('.co-pr-page .co-detail-tabs button')].find(node => text(node) === 'Activity'))
    const opened = page()
    writeRecord(change('first', 'First change, said better'))
    await lookNow(() => text(page()?.querySelector('.co-gh-pr-title')) === 'First change, said better')
    ensure(page() === opened && opened.querySelector('.co-detail-tabs [aria-pressed=true]').textContent === 'Activity', 'The open page was drawn anew')
    checks.push({ name: 'an open prepared PR changes where it stands, on the tab the owner is on', status: 'pass' })

    // A quiet write (Autopilot's state, with the record's time as it was) shows, and the status GitHub moved ahead stays.
    writeRecord({ ...merged, autopilot: { enabled: true, state: 'idle', rounds_used: 2 } })
    await lookNow(() => saved('merged-elsewhere')?.autopilot)
    ensure(saved('merged-elsewhere').status === 'merged', 'A quiet write brought the merged PR back as ' + saved('merged-elsewhere').status)
    checks.push({ name: 'a write that leaves the record\'s time alone is taken, and a merged PR stays merged', status: 'pass' })

    // The local changes, while an agent edits the files and stages a PR from this project, which reads its sources again. The reader closed the
    // first file and opened the second. Whatever moved (nothing, only the files being edited, or the commit too), what is shown stays until the
    // new diff is there and the reader's files stay as they were; a diff that could not be read is never shown as the current one.
    await click(query('.co-task-back'))
    await openTab('Local changes')
    const files = () => query('.co-project-files'), placeholder = () => query('.co-project-diff-loading')
    const fileRow = path => [...document.querySelectorAll('.co-project-files .file-diff-list__row')].find(node => text(node).includes(path))
    const isOpen = path => fileRow(path)?.getAttribute('aria-expanded') === 'true'
    await until(() => fileRow('other.js'), 'The local changes did not show their diff')
    await click(fileRow('local.js')); await click(fileRow('other.js'))
    ensure(!isOpen('local.js') && isOpen('other.js') && text(files()).includes('first try'), 'The files did not open and close')
    const openFile = fileRow('other.js')
    const diffReads = () => calls.requests.filter(call => call.url.startsWith('/api/github/source-diff?')).length
    // An agent stages from another commit each time, so the app compares the sources again by itself. The answer to the diff is held.
    const sourcesReadAgain = async commit => {
      const before = diffReads()
      window.holdSourceDiff = true
      writeRecord(change('third', 'Third change', { plan: { source_sha: commit.repeat(40) } }))
      await lookNow(() => window.releaseSourceDiff && diffReads() > before)
    }
    const answer = async () => { window.holdSourceDiff = false; window.releaseSourceDiff(); window.releaseSourceDiff = null; for (let turn = 0; turn < 5; turn++) await frame() }
    await sourcesReadAgain('1')
    const drawn = []
    const watchFiles = new MutationObserver(list => drawn.push(...list))
    watchFiles.observe(files(), { subtree: true, childList: true, attributes: true, characterData: true })
    await answer()
    watchFiles.disconnect()
    ensure(!drawn.length, 'An equal diff was drawn again: ' + drawn.length + ' changes')
    // Only the files moved: another one joins before both, and the open one is edited. No commit moved.
    sources(['added.js', 'local.js', 'other.js'])
    window.fixtureSourceDiff = diffOf({ 'added.js': 'a new file', 'local.js': 'local improvement', 'other.js': 'second try' })
    await sourcesReadAgain('2')
    ensure(!placeholder() && text(files()).includes('first try') && fileRow('other.js') === openFile, 'The diff went away before the new one was there: ' + text(files()))
    await answer()
    await until(() => fileRow('added.js') && text(files()).includes('second try'), 'The edited files never showed: ' + text(files()))
    ensure(!text(files()).includes('first try') && fileRow('other.js') === openFile && isOpen('other.js') && !isOpen('local.js') && !isOpen('added.js'), 'The reader\'s files did not stay as they were')
    // The agent commits: a new head.
    sources(['local.js', 'other.js'], SECOND_HEAD)
    window.fixtureSourceDiff = diffOf({ 'local.js': 'local improvement', 'other.js': 'committed' })
    await sourcesReadAgain('3')
    ensure(!placeholder() && text(files()).includes('second try') && fileRow('other.js') === openFile, 'A new commit took the diff away before the new one was there: ' + text(files()))
    ensure(calls.requests.filter(call => call.url.startsWith('/api/github/source-diff?')).at(-1).url.includes('head=' + SECOND_HEAD), 'The diff was not read for the new commit')
    await answer()
    await until(() => text(files()).includes('committed') && !fileRow('added.js'), 'The committed files never showed: ' + text(files()))
    ensure(fileRow('other.js') === openFile && isOpen('other.js') && !isOpen('local.js'), 'The reader\'s files did not stay as they were over a new commit')
    // A reader who closed every file finds none opened again.
    await click(openFile)
    window.fixtureSourceDiff = diffOf({ 'local.js': 'local improvement', 'other.js': 'edited after that', 'last.js': 'one more' })
    await sourcesReadAgain('4')
    await answer()
    await until(() => fileRow('last.js'), 'The file added last never showed')
    ensure(!isOpen('local.js') && !isOpen('other.js') && !isOpen('last.js'), 'A closed file opened by itself')
    checks.push({ name: 'the local changes follow edited files and a new commit in place, with the reader\'s files open, and an equal diff draws nothing', status: 'pass' })
    // The project moved on between the two reads: the old diff is not left as if it were current, and the owner's press brings the new one.
    window.sourceMoved = true
    await sourcesReadAgain('5')
    await answer()
    await until(() => button('Project changed · check again'), 'A diff of a project that moved was still shown: ' + text(files()))
    ensure(!fileRow('other.js'), 'The old diff stayed beside the way to read it again')
    window.sourceMoved = false
    await click(button('Project changed · check again'))
    await until(() => fileRow('other.js'), 'Reading again did not bring the diff back')
    checks.push({ name: 'a diff that could not be read again gives way to the button that reads it', status: 'pass' })
    removeRecord('third')
    await lookNow(() => !saved('third'))
    await until(() => !query('.co-toolbar-refresh').disabled, 'The Sync did not end')

    // An open confirmation: another PR that becomes ready is not added to it, and a version that changed is refused.
    await until(() => text(sendBar()).startsWith(stageWords('ready').action(2)), 'The two prepared PRs were not offered together')
    await click(sendBar())
    await until(confirmation, 'The confirmation did not open')
    const asked = confirmation(), listed = text(asked)
    writeRecord(change('third', 'Third change'))
    await lookNow(() => saved('third'))
    ensure(confirmation() === asked && text(asked) === listed, 'The open confirmation changed to: ' + text(confirmation()))
    writeRecord(change('first', 'First change, said better', { updated_at: '2026-09-08T12:00:00Z', plan: { body_draft: 'Words the owner has not seen.' } }))
    writeRecord(change('second', 'Second change', { updated_at: '2026-09-08T12:00:00Z', plan: { body_draft: 'Words the owner has not seen.' } }))
    await lookNow(() => saved('first').plan.body_draft === 'Words the owner has not seen.' && saved('second').plan.body_draft === 'Words the owner has not seen.')
    await click(asked.querySelector('.co-run-approval-actions .co-btn-primary'))
    await until(() => (text(confirmation()).match(/changed after this window loaded it/g) || []).length === 2, 'An older version was not refused: ' + text(confirmation()))
    ensure(!sent().length, 'Something was sent: ' + JSON.stringify(sent().map(call => call.url)))
    checks.push({ name: 'an open confirmation takes no PR that arrives meanwhile, and refuses a version that changed under it', status: 'pass' })
  } finally {
    Object.assign(window, { checkEveryRecord: false, holdReviewStatus: false, failReviewStatus: false, fixtureApps: undefined, fixtureSourceTime: undefined, fixtureSourceDiff: undefined, holdSourceDiff: false, sourceMoved: false })
    window.releaseSourceDiff?.()
    for (const id of ['first', 'second', 'third', 'merged-elsewhere']) if ((window.deskRecords || []).some(record => record.id === id)) removeRecord(id)
    window.deskRecords = undefined
  }
}

// A long list of prepared PRs in the Inbox, scrolled to its middle, then searched: a record that arrives, one that changes and one that leaves (above
// what is on screen and below it) move neither the row the owner looks at nor what they typed.
async function ledgerKeepsPlaceChecks(checks) {
  const two = number => String(number).padStart(2, '0')
  const row = (number, extra = {}) => ({ ...prepared, id: 'row-' + two(number), chat_id: 'fixture-chat', title: 'Row ' + two(number), quality_review: undefined, created_at: '2026-09-08T09:00:00Z',
    updated_at: '2026-09-08T09:' + two(59 - number) + ':00Z', ...extra, plan: { ...prepared.plan, title: 'Row ' + two(number), branch: 'fix/row-' + two(number), ...extra.plan } })
  const rowOf = title => [...document.querySelectorAll('.co-desk-item')].find(node => text(node.querySelector('.co-desk-row-title')) === title)
  const saved = id => values.get('feed-cache.json')?.records.find(record => record.id === id)
  const lookNow = async landed => { shownAgain(); await until(landed, 'The change never reached the app'); await frame(); await frame() }
  try {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json']) values.delete(key)
    window.deskRecords = []
    for (let number = 1; number <= 40; number++) writeRecord(row(number))
    await mountDeskApp()
    await until(deskOpen, 'The Desk did not open')
    // Not reviewed yet, they wait in the Inbox's quiet Being prepared section: opened, and shown whole.
    await openSection(NAMES.beingPrepared)
    await until(() => button('Show 32 more'), 'The 40 prepared PRs did not fold behind Show 32 more')
    await click(button('Show 32 more'))
    await until(() => rowOf('Row 40'), 'The prepared PRs are not all listed')
    const list = query('.co-page')
    const looked = rowOf('Row 20')
    looked.scrollIntoView({ block: 'center' })
    await frame(); await frame()
    ensure(list.scrollTop > 300 && list.scrollTop < list.scrollHeight - list.clientHeight - 300, 'The list is not scrolled to its middle: ' + list.scrollTop + ' of ' + list.scrollHeight)
    const place = Math.round(looked.getBoundingClientRect().top)
    const stays = what => {
      const now = rowOf('Row 20') === looked ? Math.round(looked.getBoundingClientRect().top) : 'another element'
      ensure(Math.abs(now - place) <= 1, what + ' moved the row the owner looks at from ' + place + ' to ' + now)
    }
    writeRecord(row(41, { updated_at: '2026-09-08T10:00:00Z' }))
    await lookNow(() => rowOf('Row 41'))
    ensure(rowOf('Row 41').getBoundingClientRect().top < 0, 'The newest PR did not join above what is on screen')
    stays('A record that arrived above')
    writeRecord(row(42, { updated_at: '2026-09-08T08:00:00Z' }))
    await lookNow(() => rowOf('Row 42'))
    stays('A record that arrived below')
    // A record that is written again becomes the newest one; its row stays where it is.
    writeRecord(row(5, { updated_at: '2026-09-08T11:00:00Z', plan: { title: 'Row 05, said better' } })); writeRecord(row(35, { updated_at: '2026-09-08T11:01:00Z', plan: { title: 'Row 35, said better' } }))
    await lookNow(() => rowOf('Row 05, said better') && rowOf('Row 35, said better'))
    stays('A record that changed')
    writeRecord(row(20, { updated_at: '2026-09-08T11:02:00Z', summary: 'New words on the row itself.' }))
    await lookNow(() => saved('row-20').summary === 'New words on the row itself.')
    stays('A change of the row itself')
    const titles = [...document.querySelectorAll('.co-desk-item')].map(node => text(node.querySelector('.co-desk-row-title')))
    ensure(titles.indexOf('Row 05, said better') === titles.indexOf('Row 04') + 1 && titles.indexOf('Row 35, said better') === titles.indexOf('Row 34') + 1 && titles.indexOf('Row 20') === titles.indexOf('Row 19') + 1, 'A changed record left its place: ' + titles.join(' | '))
    removeRecord('row-03'); removeRecord('row-37')
    await lookNow(() => !rowOf('Row 03') && !rowOf('Row 37'))
    stays('A record that left')
    checks.push({ name: 'a scrolled Desk list keeps its place while records arrive, change and leave above and below it', status: 'pass' })

    // The owner is in the middle of typing, the caret between two letters.
    const search = query('[aria-label="Find a PR, person or repository"]')
    search.focus()
    await fill(search, 'Row 2')
    search.setSelectionRange(1, 3)
    await until(() => !rowOf('Row 10') && rowOf('Row 21'), 'The search did not narrow the list')
    const typed = what => ensure(query('[aria-label="Find a PR, person or repository"]') === search && search.value === 'Row 2' && document.activeElement === search
      && search.selectionStart === 1 && search.selectionEnd === 3 && !rowOf('Row 10'), what + ' disturbed the search: ' + JSON.stringify([search.value, document.activeElement?.tagName, search.selectionStart, search.selectionEnd]))
    writeRecord(row(2, { id: 'row-2x', plan: { title: 'Row 2, one more' } }))
    await lookNow(() => rowOf('Row 2, one more'))
    typed('A record that arrived')
    writeRecord(row(21, { plan: { title: 'Row 21, said better' } }))
    await lookNow(() => rowOf('Row 21, said better'))
    typed('A record that changed')
    removeRecord('row-22')
    await lookNow(() => !rowOf('Row 22'))
    typed('A record that left')
    checks.push({ name: 'what is typed in the Desk search, its caret and its results stay while records arrive, change and leave', status: 'pass' })
  } finally {
    for (const record of window.deskRecords || []) values.delete('contributions/' + record.id + '.json')
    window.deskRecords = undefined
  }
}

// Each GitHub read is held (window.holdIncomingFull, holdRunsRead) so the scenario sees the desk before it
// answers: the desk is there at once, a row that changed is replaced where it stands, nothing is empty or spinning,
// and the header says what is happening. A first visit, with nothing saved, keeps its opening screen until the first
// answer. A failed update says so in plain words and Sync with GitHub is the way out.
window.runInstantOpenChecks = async () => {
  const checks = []
  const owner = 'reconnected-owner'
  const hoursAgo = hours => new Date(Date.now() - hours * 3600e3).toISOString()
  const note = () => text(query('.co-sync-note'))
  const rows = () => [...document.querySelectorAll('.co-desk-item')]
  const rowOf = title => rows().find(node => text(node.querySelector('.co-desk-row-title')) === title)
  const statusOf = title => text(rowOf(title)?.querySelector('.co-row-status, .co-row-problem'))
  // The copy holds a PR a reviewer only commented on; GitHub then says it has feedback to answer. Both are Needs fixing, so the row stays where it is.
  const commentedBy = { latestReviews: { nodes: [{ state: 'COMMENTED', author: { login: 'teammate' }, commit: { oid: HEAD } }] } }
  const feedback = { reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: { login: 'teammate' } }] } }] } }
  const mine = extra => pull(21, { title: 'Commented change', author: { login: owner }, headRefName: 'approved', ...extra })
  const release = name => { window['hold' + name] = false; window['release' + name]?.() }
  // The copy a previous visit saved, written the way the app writes it.
  const saveCopy = async () => {
    values.set('feed-cache.json', { schema: 4, saved_at: hoursAgo(2), records: [], index: {} })
    values.set('source-cache.json', { schema: 1, saved_at: hoursAgo(2), snapshot: { apps: [], platform: null } })
    await saveDeskCopy({ login: owner, syncedAt: hoursAgo(2), incoming: [mine(commentedBy)], repositories: { repositories: [], hasNextPage: false }, reviewRows: [], reviewPulls: [] })
  }
  const reset = () => {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json']) values.delete(key)
    Object.assign(window, { holdIncomingFull: false, failIncoming: false })
    reviewRuns.length = 0
    window.githubRequests = []
    window.githubInvolved = [mine(feedback)]
  }
  const noSpinnerOrRetry = where => {
    ensure(!query('.co-desk-envelopes .ma-spinner, .co-run .ma-spinner'), where + ' showed a spinner inside a list')
    ensure(![...document.querySelectorAll('button')].some(node => /retry|try again/i.test(text(node))), where + ' offered a Retry')
  }
  try {
    // A returning open: the saved desk is on screen before anything answers.
    reset(); await saveCopy()
    // The saved feed here has no rows (the owner has no proposals): it is still a known feed, so the saved desk
    // opens while the live ledger read is still out.
    await mountDeskApp({ hold: { holdIncomingFull: true, holdProbe: true, holdRunsRead: true, holdLedgerRead: true } })
    await until(() => rowOf('Commented change'), 'The desk did not open from the last-known copy while the ledger read was held')
    ensure(!query('.co-opening'), 'The opening screen showed although a saved copy exists')
    ensure(statusOf('Commented change').includes('commented · not approved') && rowOf('Commented change').closest('.co-step')?.getAttribute('aria-label') === 'Needs fixing', 'The saved row said: ' + statusOf('Commented change'))
    ensure(note().startsWith('Updating…') && note().includes('last synced') && /2h ago/.test(note()), 'The header said: ' + note())
    await captureShot('header-sync-updating')
    noSpinnerOrRetry('The saved desk')
    await captureShot('instant-open-saved-desk')
    window.releaseLedgerRead()
    checks.push({ name: 'a returning open shows the saved desk at once, with one quiet line saying it is updating and how old the copy is, even when the saved feed has no rows', status: 'pass' })

    // GitHub answers: the row changes where it stands, with one soft highlight, and nothing moves.
    const row = rowOf('Commented change')
    release('IncomingFull'); release('Probe')
    await until(() => statusOf('Commented change').includes('feedback to answer'), 'The answer did not change the row: ' + statusOf('Commented change'))
    ensure(rowOf('Commented change') === row, 'The changed row was replaced by another element instead of changing where it stands')
    const changed = row.querySelector('.co-row-status.is-changed, .co-row-problem.is-changed')
    ensure(changed, 'The changed status had no soft highlight')
    ensure(getComputedStyle(changed).animationName === 'co-chip-changed' && getComputedStyle(changed).backgroundColor !== 'rgba(0, 0, 0, 0)', 'The highlight took the fill behind the status away')
    ensure(note().startsWith('Updating…'), 'The header stopped updating before the last read answered: ' + note())
    checks.push({ name: 'a status that changed is replaced in its own row with one soft highlight', status: 'pass' })

    // The update ends when the last read answers.
    release('RunsRead')
    await until(() => note().startsWith('Last synced just now'), 'The header never said Last synced just now: ' + note())
    noSpinnerOrRetry('The updated desk')
    await until(() => values.get('desk-cache.json')?.synced_at > hoursAgo(1), 'The updated copy was not saved')
    ensure(JSON.stringify(values.get('desk-cache.json').incoming).includes('"isResolved":false'), 'The saved copy still held the old PR')
    checks.push({ name: 'the update ends with Last synced just now, and the copy for the next open is saved', status: 'pass' })

    // A row that arrives later fades in once while the rows already there stay still; one that leaves is gone with the next read.
    ensure(!rows().some(node => node.classList.contains('is-arriving')), 'A row of the first screen faded in')
    window.githubRequests = [pulls[0]]
    await click(query('.co-toolbar-refresh'))
    await until(() => rowOf('Contribution 7'), 'A new review request did not arrive in the list')
    ensure(rowOf('Contribution 7').classList.contains('is-arriving'), 'The arriving row did not fade in')
    ensure(!rowOf('Commented change').classList.contains('is-arriving') && rowOf('Commented change') === row, 'A row that was already there moved or faded')
    window.githubRequests = []
    await click(query('.co-toolbar-refresh'))
    await until(() => !rowOf('Contribution 7'), 'A request that is gone stayed in the list')
    checks.push({ name: 'a row that arrives fades in once and the rows already there do not move', status: 'pass' })

    // A first visit has nothing saved: the opening screen stays until the first answer, then the desk opens and keeps updating.
    reset()
    Object.assign(window, { holdIncomingFull: true })
    await mountDeskApp()
    await until(() => query('.co-opening'), 'A first visit showed no opening screen')
    await frame(); await frame()
    ensure(query('.co-opening') && !rowOf('Commented change'), 'A first visit opened before its first answer')
    await captureShot('instant-open-opening-screen')
    // Nothing the opening frame drew moves when the desk replaces it: what is read later keeps its place from the start.
    const places = () => Object.fromEntries([['title', '.co-view-heading h2'], ['search', '.co-desk-pane .co-search'], ['views', '.co-rail-views'], ['repositories', '.co-rail-head'], ['repository search', '.co-rail-search']]
      .map(([name, selector]) => [name, Math.round(query(selector).getBoundingClientRect().top)]))
    const drawn = places()
    release('IncomingFull')
    await until(() => !query('.co-opening') && rowOf('Commented change'), 'The first answer did not open the desk')
    ensure(JSON.stringify(places()) === JSON.stringify(drawn), 'The page moved when the desk opened: from ' + JSON.stringify(drawn) + ' to ' + JSON.stringify(places()))
    ensure(statusOf('Commented change').includes('feedback to answer'), 'The first answer was not complete for the owner\'s row: ' + statusOf('Commented change'))
    await until(() => note().startsWith('Last synced just now'), 'The first visit never finished updating: ' + note())
    checks.push({ name: 'a first visit keeps its opening screen until what concerns the owner has answered, then opens and finishes updating', status: 'pass' })

    // An update that fails says so in plain words, keeps the copy's age, and Sync with GitHub is the way out.
    reset(); await saveCopy()
    window.failIncoming = true
    await mountDeskApp()
    await until(() => note().startsWith('Couldn’t sync'), 'A failed update did not say so: ' + note())
    ensure(rowOf('Commented change') && statusOf('Commented change').includes('commented · not approved'), 'A failed update dropped the last-known rows')
    ensure(note().includes('last synced') || window.innerWidth <= 480, 'A failed update lost the copy\'s age: ' + note())
    ensure(![...document.querySelectorAll('button')].some(node => /retry|try again/i.test(text(node))), 'A failed update offered a Retry')
    window.failIncoming = false
    await click(query('.co-toolbar-refresh'))
    await until(() => note().startsWith('Last synced just now'), 'Sync with GitHub did not recover the update: ' + note())
    await until(() => statusOf('Commented change').includes('feedback to answer'), 'Sync did not read the owner\'s PR again')
    checks.push({ name: 'a failed update says so in plain words, keeps the last-known rows, and Sync with GitHub recovers it', status: 'pass' })
    reset()
    await ledgerInPlaceChecks(checks)
    reset()
    await ledgerKeepsPlaceChecks(checks)
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    Object.assign(window, { holdIncomingFull: false, holdProbe: false, holdRunsRead: false, holdLedgerRead: false, failIncoming: false })
    window.releaseIncomingFull?.(); window.releaseProbe?.(); window.releaseRunsRead?.(); window.releaseLedgerRead?.()
  }
}

// The whole app: a repository's list of open PRs opens from its last-known copy and updates in place, a repository with no copy shows its titles
// first and the details behind them, the lists are read in the background only after the desk's own reads have answered, a repository
// nothing is open in shows its empty list without a read, the always-load switch is the owner's, and every action reads its PR as it starts.
window.runRepositoryListChecks = async () => {
  const checks = []
  const owner = 'reconnected-owner'
  const hoursAgo = hours => new Date(Date.now() - hours * 3600e3).toISOString()
  const row = number => query('.co-pr-row[data-pr="owner/project#' + number + '"]')
  const note = () => text(query('.co-sync-note'))
  const rowCount = () => document.querySelectorAll('.co-pr-row').length
  const listReads = repo => calls.requests.filter(call => /query ContributePullRequests|query ContributeListTitles/.test(call.body?.query || '') && (call.body.query.includes('repo:' + repo + ' '))).length
  const releaseDetails = () => { window.holdDetails = false; (window.releaseDetails || []).splice(0).forEach(resolve => resolve()) }
  const whole = number => ({ ...pull(number, { mergeable: 'MERGEABLE', reviewDecision: null, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, reviewThreads: { nodes: [] } }) })
  const openProject = async name => {
    if (getComputedStyle(query('.co-rail')).display !== 'none') {
      const inList = () => [...document.querySelectorAll('.co-rail-item.is-project')].find(node => text(node).includes(name))
      await until(() => inList() || query('.co-rail-more[aria-expanded=false]'), 'The repository was not in the side menu')
      // A repository the owner never worked in sits behind the fold: unfold it, as a person would.
      if (!inList()) await click(query('.co-rail-more[aria-expanded=false]'))
      await click(inList())
    } else {
      await click(reposTab())
      await until(() => query('.co-source-row'), 'The directory did not open')
      await click([...document.querySelectorAll('.co-source-row')].find(node => text(node).includes(name)))
    }
  }
  // What a previous visit saved: the desk, and the first page of this repository's list as it was three hours ago.
  const saveCopies = async lists => {
    values.set('feed-cache.json', { schema: 4, saved_at: hoursAgo(3), records: [], index: {} })
    values.set('source-cache.json', { schema: 1, saved_at: hoursAgo(3), snapshot: { apps: [], platform: null } })
    await saveDeskCopy({ login: owner, syncedAt: hoursAgo(3), incoming: [], repositories: { repositories: [], hasNextPage: false }, reviewRows: [], reviewPulls: [] })
    if (lists) await saveListCopy(listCopyOf({ login: owner, lists }))
  }
  const reset = () => {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json', 'repository-lists.json', 'pinned-repositories.json']) values.delete(key)
    Object.assign(window, { holdPulls: false, holdDetails: false, holdIncomingFull: false, emptyPulls: false, failPulls: false, exactHeadChanged: false })
    window.releasePulls?.(); window.releasePulls = null
    releaseDetails()
    reviewRuns.length = 0
    window.githubRequests = [pulls[0]]
    window.githubInvolved = []
    calls.requests.length = 0; calls.reviewRequests.length = 0
  }
  try {
    // 1. A returning visit: the repository opens from its last-known list at once, a quiet line says it is updating and how old the copy is,
    // and the rows change where they stand when the answer arrives.
    reset()
    await saveCopies([{ repo: 'owner/project', syncedAt: hoursAgo(3), openedAt: '', total: 2, hasNextPage: false, endCursor: null, pulls: [whole(7), { ...whole(8), title: 'Title three hours ago', updatedAt: '2026-09-07T12:30:00Z' }] }])
    window.holdPulls = true
    await mountDeskApp()
    await until(deskOpen, 'The desk did not open')
    await openProject('owner/project')
    await until(() => rowCount() === 2, 'The repository did not open from its saved list: ' + text(query('main')).slice(0, 300))
    ensure(!query('.co-skel'), 'The saved list showed placeholder rows')
    ensure(text(row(8)).includes('Title three hours ago'), 'The saved list showed: ' + text(row(8)))
    // It is read again once the owner has stayed a second.
    await until(() => note().startsWith('Updating…') && note().includes('last synced') && /3h ago/.test(note()), 'The list said: ' + note())
    await captureShot('repository-list-from-copy')
    const kept = row(8)
    await until(() => window.releasePulls, 'The list was not updated behind the saved rows')
    window.holdPulls = false; window.releasePulls(); window.releasePulls = null
    await until(() => text(row(8)).includes('Contribution 8') && note().startsWith('Last synced just now'), 'The update did not land: ' + text(row(8)) + ' / ' + note())
    ensure(row(8) === kept && rowCount() === 2, 'The updated row was replaced by another element instead of changing where it stood')
    checks.push({ name: 'a repository opens from its last-known list with no placeholder rows, says it is updating and how old the copy is, and the rows change in place', status: 'pass' })

    // 2. Sync updates the list in place: the rows stay on screen while it is read again.
    window.holdPulls = true
    await click(query('.co-toolbar-refresh'))
    await until(() => window.releasePulls, 'Sync did not read the list again')
    ensure(rowCount() === 2 && !query('.co-skel') && row(8) === kept, 'Sync emptied the list or replaced its rows')
    await until(() => note().startsWith('Updating…'), 'The list said during Sync: ' + note())
    window.holdPulls = false; window.releasePulls(); window.releasePulls = null
    await until(() => note().startsWith('Last synced just now'), 'The list never finished updating after Sync: ' + note())
    ensure(row(8) === kept, 'Sync replaced the row')
    checks.push({ name: 'Sync updates the list in place instead of emptying it', status: 'pass' })

    // 3. A repository nothing is known of shows its titles first, and the details fill into the same rows.
    reset(); await saveCopies(null)
    Object.assign(window, { holdDetails: true })
    await mountDeskApp({ followed: ['owner/project'] })
    await until(deskOpen, 'The desk did not open')
    await openProject('owner/project')
    await until(() => rowCount() === 2, 'The titles did not show: ' + text(query('main')).slice(0, 300))
    ensure(!query('.co-skel') && text(row(7)).includes('Contribution 7'), 'The titles row said: ' + text(row(7)))
    ensure(!row(7).querySelector('.co-agent-menu-button, .co-pr-assign') && row(7).querySelector('input[type=checkbox]').disabled, 'A row that holds only its titles offered an action')
    ensure(!row(7).querySelector('.co-gh-checks, .co-row-labels, .co-row-problem') && !text(row(7)).includes('Couldn’t read'), 'A row that holds only its titles showed a badge: ' + text(row(7)))
    await captureShot('repository-list-titles-first')
    const light = row(7)
    releaseDetails()
    await until(() => row(7)?.querySelector('.co-agent-menu-button') && !row(7).querySelector('input[type=checkbox]').disabled, 'The details did not arrive in the rows')
    ensure(row(7) === light, 'The row was replaced instead of filling in')
    checks.push({ name: 'a repository with no saved list shows its titles at once with no action on them, and the details fill into the same rows', status: 'pass' })

    // 3b. Another account's saved list is not shown: the repository opens as a first visit does.
    reset()
    await saveCopies([{ repo: 'owner/project', syncedAt: hoursAgo(3), openedAt: '', total: 1, hasNextPage: false, endCursor: null, pulls: [{ ...whole(7), title: 'Somebody else\'s saved title' }] }])
    values.set('repository-lists.json', { ...values.get('repository-lists.json'), login: 'somebody-else' })
    window.holdPulls = true; window.holdDetails = true
    await mountDeskApp({ followed: ['owner/project'] })
    await until(deskOpen, 'The desk did not open')
    await openProject('owner/project')
    await until(() => window.releasePulls || window.releaseDetails?.length || query('.co-skel') || rowCount(), 'The repository did not start loading')
    ensure(!text(query('main')).includes('Somebody else'), 'Another account\'s saved list was shown')
    checks.push({ name: 'a list saved for another account is not shown', status: 'pass' })

    // 4. Background reading starts only after the desk's own reads have answered, never before.
    reset(); await saveCopies(null)
    Object.assign(window, { holdIncomingFull: true })
    await mountDeskApp()
    await until(() => query('.co-rail') || reposTab() || query('.co-opening'), 'The app did not start')
    for (let waited = 0; waited < 25; waited += 1) await frame()
    await new Promise(resolve => setTimeout(resolve, 400))
    ensure(listReads('owner/project') === 0, 'A list was read while the desk\'s own reads were still out')
    window.holdIncomingFull = false; window.releaseIncomingFull?.();
    await until(() => listReads('owner/project') >= 1, 'The list was never read in the background')
    const desk = calls.requests.map((call, index) => [index, call.body?.query || call.url]).filter(([, what]) => /ContributeIncomingReviews/.test(what)).map(([index]) => index)
    const first = calls.requests.findIndex(call => /query ContributeListTitles/.test(call.body?.query || ''))
    ensure(desk.length && first > Math.max(...desk), 'The first list read came before the desk\'s review requests: ' + JSON.stringify({ desk, first }))
    checks.push({ name: 'the lists are read in the background only after the desk\'s own reads have answered', status: 'pass' })

    // 5. A repository nothing is open in shows its empty list at once, without a read of its list.
    reset(); await saveCopies(null)
    await mountDeskApp({ followed: ['owner/project', 'owner/other'] })
    await until(deskOpen, 'The desk did not open')
    await until(() => calls.requests.some(call => /query ContributeOpenCounts/.test(call.body?.query || '')), 'The counts of open PRs were not asked for')
    ensure(calls.requests.filter(call => /query ContributeOpenCounts/.test(call.body?.query || '')).length === 1, 'The counts were asked for more than once')
    await openProject('owner/other')
    await until(() => text(query('.co-pr-empty')).includes('No pull requests'), 'The empty list did not show at once: ' + text(query('main')).slice(0, 300))
    ensure(listReads('owner/other') === 0, 'A repository known to have no open PRs was read when opened')
    checks.push({ name: 'a repository with no open PRs shows its empty list at once, from one count asked for all of them', status: 'pass' })

    // 6. The always-load switch is the owner's: saved as a preference, read at once, and its repository is watched.
    reset(); await saveCopies(null)
    await mountDeskApp({ followed: ['owner/project', 'owner/other'] })
    await until(deskOpen, 'The desk did not open')
    await openProject('owner/other')
    await until(() => query('.co-pin [role=switch]'), 'The repository had no pin button')
    const pin = () => query('.co-pin [role=switch]')
    const pressed = () => pin().checked
    ensure(!pressed() && text(query('.co-pin')) === 'Auto-sync', 'The switch said: ' + text(query('.co-pin')))
    ensure(pin().closest('.co-workspace-name-row'), 'The pin button was not on the repository title row')
    ensure(listReads('owner/other') === 0, 'A repository was read although nobody pinned it')
    await captureShot('repository-always-load')
    await click(pin())
    ensure(!query('.co-review-window'), 'Auto-sync asked first, although a second press takes it back')
    await until(() => values.get('pinned-repositories.json')?.['owner/other'] === true && pressed(), 'The choice was not saved: ' + JSON.stringify(values.get('pinned-repositories.json')))
    // Its list was counted already, so what moved is asked for, not the list.
    await until(() => calls.requests.some(call => /query ContributeListProbe[^]*repo:owner\/other /.test(call.body?.query || '')), 'A pinned repository was not read at once')
    await captureShot('repository-pinned')
    await click(pin())
    await until(() => values.get('pinned-repositories.json')?.['owner/other'] === false && !pressed(), 'Turning it off was not saved')
    checks.push({ name: 'the Auto-sync switch is saved as a preference, reads the repository, and turns off again', status: 'pass' })

    // 7. Every action reads its PR as it starts: a PR that changed since the list showed it is refused, and nothing is sent.
    reset(); await saveCopies(null)
    window.fixtureCapabilities = { request_review_now: true, request_rereview_now: true, ask_approval_now: true, merge_now: true, pr_machine: true }
    window.fixtureAssignees = [owner, 'teammate']
    Object.assign(pulls[0], { author: { login: owner }, reviewRequests: { totalCount: 0, nodes: [] } })
    pulls.push(pull(9, { ...whole(9), author: { login: 'someone-else' }, reviewRequests: { totalCount: 0, nodes: [] } }))
    await mountDeskApp({ pullPatch: { author: { login: owner }, reviewRequests: { totalCount: 0, nodes: [] } } })
    await until(deskOpen, 'The desk did not open')
    await openProject('owner/project')
    await until(() => row(7)?.querySelector('[aria-label="Request review on PR 7"]'), 'The list did not offer Request review: ' + text(query('main')).slice(0, 300))
    window.exactHeadChanged = true
    await click(row(7).querySelector('[aria-label="Request review on PR 7"]'))
    await until(() => query('.co-review-window [role=checkbox]'), 'The sheet did not list people')
    await click([...document.querySelectorAll('.co-review-window [role=checkbox]')].find(box => box.textContent.includes('teammate')))
    await click([...query('.co-review-window').querySelectorAll('button')].find(node => text(node) === 'Request review'))
    await until(() => text(query('.co-review-window')).includes('changed since this list loaded'), 'A changed PR was not refused: ' + text(query('.co-review-window')))
    ensure(calls.reviewRequests.length === 0, 'A review was asked for on a PR that had changed')
    await click([...query('.co-review-window').querySelectorAll('button')].find(node => text(node) === 'Cancel'))
    // Assigning someone reads the PR the same way.
    await click(row(9).querySelector('[aria-label="Assign PR 9"]'))
    await until(() => query('[aria-label="Assign to teammate"]'), 'The assignment did not offer people')
    await captureShot('assign-picker')
    await click(query('[aria-label="Assign to teammate"]'))
    await until(() => text(query('.co-pr-assignment')).includes('changed since this list loaded'), 'A changed PR was assigned or not refused: ' + text(query('.co-pr-assignment')))
    ensure(!calls.requests.some(call => call.url.endsWith('/assign-review')), 'Someone was assigned on a PR that had changed')
    // Try again after a pick that failed keeps the list as it was read, and the next pick goes through.
    const peopleReads = () => calls.requests.filter(call => call.url.includes('/assignees?')).length
    const readsBefore = peopleReads()
    window.exactHeadChanged = false
    await click([...query('.co-pr-assignment').querySelectorAll('button')].find(node => text(node) === 'Try again'))
    await until(() => !query('.co-pr-assignment [role=alert]'), 'Try again left the failed pick on screen')
    ensure(query('[aria-label="Assign to teammate"]') && !query('[aria-label="Assign to teammate"]').disabled, 'After Try again nobody could be picked')
    ensure(peopleReads() === readsBefore, 'Try again after a failed pick read the people again')
    await click(query('[aria-label="Assign to teammate"]'))
    await until(() => calls.requests.some(call => call.url.endsWith('/assign-review') && call.body.number === 9), 'The pick after Try again was not sent')
    checks.push({ name: 'an action reads its PR as GitHub has it when the owner confirms, and a changed PR is refused with nothing sent', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 4000), forbidden: calls.forbidden }
  } finally {
    Object.assign(window, { holdPulls: false, holdDetails: false, holdIncomingFull: false, exactHeadChanged: false })
    window.releasePulls?.(); window.releaseIncomingFull?.(); releaseDetails()
    const extra = pulls.findIndex(pr => pr.number === 9)
    if (extra >= 0) pulls.splice(extra, 1)
  }
}

// The whole app, on a fake clock: a pinned repository's list is kept current by one cheap probe every ten seconds and only the PRs that moved are
// read again (a PR that came is taken in, one that closed goes), and every rule of the sync hub's budget holds for it: nothing while the
// frame is hidden, a catch-up when it is shown again, and nothing automatic once the account runs low, while the owner's Sync still reads.
window.runListCadenceChecks = async () => {
  const checks = []
  const clock = installClock()
  const original = pulls.slice()
  const owner = 'reconnected-owner'
  const row = number => query('.co-pr-row[data-pr="owner/project#' + number + '"]')
  const named = name => calls.requests.filter(call => call.url === '/api/github/graphql' && new RegExp('query ' + name + '\\b').test(call.body?.query || ''))
  const probes = () => named('ContributeListProbe').length
  const advance = async seconds => { for (let step = 0; step < seconds; step++) await clock.advance(1000) }
  const openProject = async () => {
    await until(deskOpen, 'The desk did not open')
    if (getComputedStyle(query('.co-rail')).display !== 'none') {
      await until(() => query('.co-rail-item.is-project'), 'The repository was not in the side menu')
      await click(query('.co-rail-item.is-project'))
    } else {
      await click(reposTab()); await until(() => query('.co-source-row'), 'The directory did not open'); await click(query('.co-source-row'))
    }
  }
  try {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json', 'repository-lists.json']) values.delete(key)
    values.set('pinned-repositories.json', { 'owner/project': true })
    reviewRuns.length = 0
    window.githubRequests = [pulls[0]]; window.githubInvolved = []
    await mountDeskApp()
    await openProject()
    await until(() => row(7) && row(8) && named('ContributeListDetails').length > 0 && !query('.co-sync-note')?.textContent.startsWith('Updating'), 'The pinned list was not read in the background')
    await until(() => probes() >= 1, 'The pinned repository was not probed')
    const firstProbes = probes()
    ensure(named('ContributePullRequests').length + named('ContributeListTitles').length === 1, 'The pinned list was read more than once at the open')
    checks.push({ name: 'a pinned repository is read in full when the app opens and probed straight after', status: 'pass' })

    // Quiet minutes: the free question every ten seconds, one probe a minute, a point each, and nothing else read of the list.
    const pointsBefore = window.githubPoints, readsBefore = calls.requests.filter(call => /ContributeList(Titles|Details)|ContributePullRequests/.test(call.body?.query || '')).length
    await advance(3 * 60)
    ensure(probes() - firstProbes >= 3 && probes() - firstProbes <= 6, 'The probe ran ' + (probes() - firstProbes) + ' times in three minutes')
    ensure(calls.requests.filter(call => /ContributeList(Titles|Details)|ContributePullRequests/.test(call.body?.query || '')).length === readsBefore, 'The list was read again though nothing moved')
    // The probes of the pinned list and those of the Desk's PRs, a point each: nothing else.
    ensure(window.githubPoints - pointsBefore <= 6 + 6, 'Three quiet minutes cost ' + (window.githubPoints - pointsBefore) + ' points')
    checks.push({ name: 'a quiet list costs about one probe a minute and no read', status: 'pass' })

    // A PR moves on GitHub: only that PR is read, and its row changes where it stands.
    const kept = row(8)
    pulls[1] = { ...pulls[1], title: 'Edited on GitHub', updatedAt: '2026-11-13T10:00:00Z' }
    const detailsBefore = named('ContributeListDetails').length, fullBefore = named('ContributePullRequests').length
    await advance(61)
    await until(() => text(row(8)).includes('Edited on GitHub'), 'The row did not change: ' + text(row(8)))
    ensure(row(8) === kept, 'The row was replaced instead of changing where it stood')
    const read = named('ContributeListDetails').slice(detailsBefore)
    ensure(read.length === 1 && (read[0].body.query.match(/pullRequest\(number:\d+\)/g) || []).join() === 'pullRequest(number:8)', 'More than the PR that moved was read: ' + read.map(call => call.body.query.slice(0, 200)).join(' | '))
    ensure(named('ContributePullRequests').length === fullBefore, 'The whole list was read for one PR that moved')
    checks.push({ name: 'a PR that moved is read again, alone, and its row changes in place', status: 'pass' })

    // One closes and a new one opens: noticed by the probe, the closed row goes and the new row arrives.
    pulls.splice(1, 1, pull(9, { title: 'A new PR', mergeable: 'MERGEABLE', reviewDecision: null, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, reviewThreads: { nodes: [] } }))
    const before = named('ContributeListDetails').length
    await advance(61)
    await until(() => row(9) && !row(8), 'The new PR did not arrive or the closed one stayed: ' + [...document.querySelectorAll('.co-pr-row')].map(node => node.dataset.pr).join())
    const added = named('ContributeListDetails').slice(before)
    ensure(added.length === 1 && added[0].body.query.includes('pullRequest(number:9)') && !added[0].body.query.includes('number:7'), 'The probe read more than the new PR')
    checks.push({ name: 'a PR that came is taken in and one that closed goes, reading only the new one', status: 'pass' })

    // Hidden: not one probe. Shown again: the catch-up is at once.
    window.setFrameVisible(false)
    const hiddenAt = calls.requests.length
    await advance(6 * 60)
    ensure(calls.requests.length === hiddenAt, 'The hidden app made ' + (calls.requests.length - hiddenAt) + ' reads')
    const hiddenProbes = probes()
    window.setFrameVisible(true)
    await advance(3)
    ensure(probes() === hiddenProbes + 1, 'The app shown again did not catch up with one probe')
    checks.push({ name: 'a hidden app reads nothing and catches up with one probe when shown again', status: 'pass' })

    // Low on points: nothing automatic; the owner's Sync still reads.
    window.githubRemaining = 900
    await advance(60); await advance(60)
    const lowProbes = probes()
    await advance(5 * 60)
    ensure(probes() === lowProbes, 'The probe went on with the account low on points')
    pulls[0] = { ...pulls[0], title: 'Moved while low' }
    await click(query('.co-toolbar-refresh'))
    await until(() => text(row(7)).includes('Moved while low'), 'The owner\'s Sync did not read the list while the account was low: ' + text(row(7)))
    checks.push({ name: 'with the account low on points nothing is read by itself, and the owner\'s Sync still reads the list', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 4000), forbidden: calls.forbidden }
  } finally {
    clock.restore()
    pulls.splice(0, pulls.length, ...original)
    window.githubRemaining = 5000
    window.setFrameVisible(true)
  }
}

// The whole app, on a Möbius that answers the short list of review runs: the PR page's Review tab and the run's own page read the run
// itself before they show a document, so a long review is never shown cut and a drafted verdict never shows without its words.
window.runShortRunsChecks = async () => {
  const checks = []
  const FINDINGS = 'The saved review found one problem, and this sentence is part of the whole findings. '.repeat(6).trim()
  const reviewTab = () => [...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Review'))
  const approve = () => [...document.querySelectorAll('.co-verdict button')].find(node => text(node) === 'Approve on GitHub')
  try {
    window.summaryRuns = true
    reviewRuns.length = 0
    reviewRuns.push(verdictRun('proposed'))
    reviewRuns[0].items[0].summary = FINDINGS
    await mountDeskApp()
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the review request')
    ensure(calls.requests.some(call => call.url.endsWith('/review-runs?view=summary')), 'The runs were not asked for as the short list')
    ensure(!calls.requests.some(call => call.url.endsWith('/review-runs') && call.method === 'GET'), 'The runs were also read in full')
    checks.push({ name: 'the review runs are asked for as the short list', status: 'pass' })

    // Open the PR on its Review tab with the run's own read held: the box waits, and shows nothing cut.
    window.holdSingleRun = true
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && reviewTab(), 'The PR page did not open')
    await click(reviewTab())
    await until(() => text(query('.co-review-box .co-skel')).includes('Reading the review'), 'The Review tab did not wait for the run: ' + text(query('.co-pull-page')).slice(0, 300))
    ensure(!approve() && !text(query('.co-pull-page')).includes('open this run for the full findings'), 'The Review tab showed the cut review, or a verdict, before the run was read')
    checks.push({ name: 'the Review tab waits for the run itself instead of showing a cut review', status: 'pass' })

    window.holdSingleRun = false; window.releaseSingleRun?.()
    await until(() => approve(), 'The drafted verdict did not show after the run was read')
    ensure(text(query('.co-pull-page')).includes(FINDINGS), 'The whole findings were not shown: ' + text(query('.co-review-box')).slice(0, 400))
    ensure(text(query('.co-verdict')).includes('Looks right.'), 'The drafted verdict showed without its words: ' + text(query('.co-verdict')).slice(0, 300))
    ensure(calls.exactRuns.includes('review-verdict'), 'The run was never read by its id')
    checks.push({ name: 'the Review tab shows the whole findings and the drafted verdict from the run itself', status: 'pass' })

    // The list is read again every few seconds: the page keeps the whole review on screen meanwhile.
    shownAgain()
    await new Promise(resolve => setTimeout(resolve, 300))
    ensure(approve() && !text(query('.co-review-box .co-skel')).includes('Reading the review'), 'A new read of the list put the page back to waiting')
    checks.push({ name: 'a later read of the list does not take the whole review off the page', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    window.summaryRuns = false; window.holdSingleRun = false; window.releaseSingleRun?.()
  }
}

// The earlier (held/moved) review card carries the same verdict handling as a current one, through the whole app. When its verdict GitHub never
// confirmed, the card keeps Check again and Discard: the observation handler is resolved from the earlier run, not only a current-head one. And its
// decision controls wait while the card's own reader re-reads a changed run, so an unread update can never be confirmed from a stale proposal.
window.runEarlierVerdictChecks = async () => {
  const checks = []
  const OLD = 'd'.repeat(40)
  const reviewTab = () => [...document.querySelectorAll('.co-detail-tabs button')].find(node => text(node).startsWith('Review'))
  const verdictBtn = label => [...document.querySelectorAll('.co-verdict button')].find(node => text(node) === label)
  // A finished review of PR 7 against an old commit, so the current PR (head HEAD) carries it as the earlier card, verdict and all.
  const earlierRun = verdict => { const run = verdictRun(verdict); run.id = 'review-earlier'; run.items[0].head_sha = OLD; run.items[0].verdict_proposal.head_sha = OLD; return run }
  const earlierReads = () => calls.exactRuns.filter(id => id === 'review-earlier').length
  const openReview = async () => {
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the PR')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('.co-desk-back') && reviewTab(), 'The PR page did not open')
    await click(reviewTab())
    await until(() => text(query('.co-review-box')).includes('Checked'), 'The earlier review card did not open: ' + text(query('.co-pull-page')).slice(0, 300))
  }
  try {
    window.summaryRuns = true
    // An unknown verdict on the earlier card keeps its read-only recovery (the held submission's unknown result).
    reviewRuns.length = 0; reviewRuns.push(earlierRun('unknown'))
    await mountDeskApp(); await openReview()
    await until(() => verdictBtn('Check again'), 'The unconfirmed earlier verdict offered no Check again: ' + text(query('.co-review-box')).slice(0, 400))
    ensure(!verdictBtn('Check again').disabled, 'Check again was disabled on the earlier card')
    ensure(verdictBtn('Discard') && !verdictBtn('Discard').disabled, 'Discard was missing or disabled on the earlier card')
    ensure(text(query('.co-verdict')).includes('GitHub did not confirm the verdict'), 'The earlier card did not say its verdict is unconfirmed: ' + text(query('.co-verdict')).slice(0, 200))
    checks.push({ name: 'an unknown verdict on the earlier card keeps Check again and Discard, the held submission’s recovery', status: 'pass' })

    // A proposed verdict on the earlier card offers Approve and Discard, enabled.
    reviewRuns.length = 0; reviewRuns.push(earlierRun('proposed'))
    await mountDeskApp(); await openReview()
    await until(() => verdictBtn('Approve on GitHub'), 'The earlier card did not offer the proposed verdict’s Approve')
    ensure(!verdictBtn('Approve on GitHub').disabled && !verdictBtn('Discard').disabled, 'The proposed earlier verdict was disabled before any refresh')
    checks.push({ name: 'a proposed verdict on the earlier card offers Approve and Discard, enabled', status: 'pass' })

    // The list announces a changed earlier run and its re-read is held: the controls wait on that reader (not on the current-head reader, which has no
    // run here and is always current), so the stale proposal cannot be confirmed meanwhile.
    const before = earlierReads()
    window.holdSingleRun = true
    reviewRuns[0] = { ...earlierRun('proposed'), state: 'complete' }
    shownAgain()
    await until(() => earlierReads() > before, 'The earlier run was not re-read after the list changed')
    // While the reader is held, the submit is disabled (it reads "Working…", so its idle label is gone) and Discard is disabled too.
    await until(() => verdictBtn('Discard')?.disabled, 'The earlier verdict stayed enabled while its reader re-read a changed run: ' + text(query('.co-verdict')).slice(0, 300))
    ensure(!verdictBtn('Approve on GitHub'), 'Approve was still offered as live while its reader re-read a changed run')
    ensure([...document.querySelectorAll('.co-verdict button')].some(node => text(node) === 'Working…'), 'The submit did not enter its waiting state during the refresh')
    checks.push({ name: 'a proposed earlier verdict waits while its own reader re-reads a changed run', status: 'pass' })

    // The re-read lands: the card reads as current again and its decision is live once more.
    window.holdSingleRun = false; window.releaseSingleRun?.()
    await until(() => verdictBtn('Approve on GitHub') && !verdictBtn('Approve on GitHub').disabled, 'The earlier verdict stayed disabled after its reader settled')
    checks.push({ name: 'the earlier verdict is live again once its reader settles', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 5000), calls, forbidden: calls.forbidden }
  } finally {
    window.summaryRuns = false; window.holdSingleRun = false; window.releaseSingleRun?.()
  }
}

// The whole app: three states the lifecycle machine added show on the Desk. Your own PR in the merge queue is a Pull requests row that says so; a review that
// did not finish says "Review not finished" on its PR's row and is the owner's move; a list of review runs that is cut says so, with the way to read the older ones.
window.runLifecycleViewsChecks = async () => {
  const checks = []
  const rows = () => [...document.querySelectorAll('.co-projects-view .co-desk-item')]
  const rowOf = title => rows().find(node => text(node.querySelector('.co-desk-row-title')).includes(title))
  const notFinished = { id: 'review-not-finished', chat_id: 'review-chat-fixture', mode: 'review', state: 'needs_you', execution_state: 'completed', can_stop: false,
    created_at: new Date(Date.now() - 3600e3).toISOString(),
    items: [{ repo: 'owner/project', number: 7, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'needs_you', title: 'Contribution 7', summary: 'The review could not read the whole change.', blocked: { reason: 'The change is too large to read.' } }] }
  try {
    reviewRuns.length = 0
    await mountDeskApp({ own: true, pullPatch: { author: { login: 'reconnected-owner' }, mergeQueueEntry: { id: 'queue-entry' } } })
    await openDeskView('Pull requests')
    await pickFilter('Mine')
    await until(() => rowOf('Contribution 7'), 'Mine did not list the PR in the merge queue')
    ensure(text(rowOf('Contribution 7').querySelector('.co-row-status')) === 'in merge queue', 'The row said: ' + text(rowOf('Contribution 7')))
    await captureShot('desk-my-prs-in-merge-queue')
    checks.push({ name: 'your own PR in the merge queue is a Pull requests row that says In merge queue', status: 'pass' })
    reviewRuns.push(notFinished)
    // PR 7 is someone else's again, and out of the queue.
    const theirs = { author: { login: 'owner' }, mergeQueueEntry: null }
    await mountDeskApp({ pullPatch: theirs })
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the review request')
    await until(() => text(rowOf('Contribution 7')).includes('Review not finished'), () => 'The request said: ' + text(rowOf('Contribution 7')))
    await captureShot('needs-you-not-finished')
    await openDeskView('Activity')
    await pickFilter('Agents')
    ensure(!rows().some(node => node.closest('.co-step') && text(node).includes('Contribution 7')), 'Activity\'s Agents repeats the request that the Inbox lists')
    checks.push({ name: 'a request whose review did not finish says Review not finished in the Inbox, and Activity\'s Agents does not repeat it', status: 'pass' })
    reviewRuns.length = 0
    reviewRuns.push({ ...notFinished, state: 'complete', items: [{ ...notFinished.items[0], state: 'all_clear', blocked: undefined }] })
    window.runsHasMore = true
    await mountDeskApp({ pullPatch: theirs })
    await openDeskView('Activity')
    await until(() => text(query('main')).includes('Older finished reviews are not shown here'), 'Activity did not say its list of runs is cut: ' + text(query('main')).slice(0, 400))
    ensure([...document.querySelectorAll('button')].some(node => text(node) === 'Show older reviews'), 'The cut list offered no way to read the older reviews')
    await captureShot('agent-runs-cut-list')
    checks.push({ name: 'a cut list of review runs says so in Activity and offers Show older reviews', status: 'pass' })
    // An installed project whose agent run stopped is an Inbox row under To check, and opens its project.
    reviewRuns.length = 0
    window.runsHasMore = undefined
    window.fixtureApps = [projects[0]]
    await saveCycleState({ chat_id: 'run-chat-stopped', started_at: '2026-11-18T09:00:00Z', k: 1, scope: 'contribute-cycle:fixture', title: 'Fix the flaky test' }, 'repo:owner/project')
    window.mobius.chat.status = async id => ({ running: false, status: 'stopped', updated_at: '2026-11-18T09:30:00Z' })
    await mountDeskApp({ pullPatch: theirs, followed: [] })
    await until(() => text(deskSection('To check')).includes('The agent’s run stopped'), 'The Inbox did not list the stopped project run under To check: ' + text(query('main')).slice(0, 400))
    await captureShot('desk-needs-you-project-run-stopped')
    checks.push({ name: 'a project run that stopped is an Inbox row under To check', status: 'pass' })
    // Dismiss is the row's button, outlined like every row's; it records the dismissal on the project's cycle record and the row leaves, also after the app is opened again.
    const stoppedRow = () => rowOf('The agent’s run stopped')
    const dismiss = stoppedRow().querySelector('.co-desk-row-action')
    ensure(dismiss && text(dismiss) === 'Dismiss' && !dismiss.classList.contains('co-btn-primary'), 'The stopped run had no Dismiss on its row: ' + text(stoppedRow()))
    dismiss.click()
    await until(() => !stoppedRow(), 'Dismiss did not take the stopped run out of the Inbox: ' + text(query('main')).slice(0, 400))
    await mountDeskApp({ pullPatch: theirs, followed: [] })
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the review request again')
    ensure(!stoppedRow(), 'The dismissed run came back when the app was opened again')
    checks.push({ name: 'Dismiss takes a stopped project run out of the Inbox for good', status: 'pass' })
    // A run the platform says the owner stopped (its run status is "stopped") is dismissed from the start; one that was cut off (interrupted) is not.
    await saveCycleState({ chat_id: 'run-chat-stopped', started_at: '2026-11-18T09:00:00Z', k: 1, scope: 'contribute-cycle:fixture', title: 'Fix the flaky test' }, 'repo:owner/project')
    window.mobius.chat.status = async id => ({ running: false, status: 'stopped', run_status: 'stopped', updated_at: '2026-11-18T09:30:00Z' })
    await mountDeskApp({ pullPatch: theirs, followed: [] })
    await until(() => [...document.querySelectorAll('.co-desk-row')].some(node => text(node).includes('Contribution 7')), 'The Desk did not list the review request')
    ensure(!stoppedRow(), 'A run the owner stopped was an Inbox row')
    window.mobius.chat.status = async id => ({ running: false, status: 'stopped', run_status: 'interrupted', updated_at: '2026-11-18T09:30:00Z' })
    await mountDeskApp({ pullPatch: theirs, followed: [] })
    await until(() => stoppedRow(), 'A run that was cut off was no Inbox row: ' + text(query('main')).slice(0, 400))
    checks.push({ name: 'a run the owner stopped is not an Inbox row, one that was cut off still is', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 4000), forbidden: calls.forbidden }
  } finally {
    window.runsHasMore = undefined
    window.fixtureApps = undefined
  }
}

// A finished PR that still waits on the owner is an Inbox row, not an accepted contribution: its row opens the record on its card with the
// exits its state allows, and an exit is one checked write that takes the row out again (the records here are neutral fixtures).
window.runHeldRecordChecks = async () => {
  const checks = []
  const rows = () => [...document.querySelectorAll('.co-desk-envelopes .co-desk-item')]
  const rowOf = title => rows().find(node => text(node.querySelector('.co-desk-row-title')).includes(title))
  const nowSeconds = Math.floor(Date.now() / 1000)
  const iso = seconds => new Date(seconds * 1000).toISOString()
  const vector = (publication, update) => ({ v: 1, history: [], attention: { flags: [] }, regions: {
    publication: { state: publication, since: nowSeconds - 3600, deadline: null },
    update: { state: update, since: nowSeconds - 3600, deadline: update === 'STRANDED_UPDATE' ? nowSeconds + 6 * 86400 : null },
    followup: { state: 'CLOSED_OUT', since: nowSeconds - 3600, deadline: null } } })
  const held = (id, number, title, publication, update, attention) => ({ id, type: 'pr', status: 'merged', repo: 'owner/project', number, title, summary: title, chat_id: 'fixture-chat',
    url: 'https://github.com/owner/project/pull/' + number, plan: { action: update === 'NONE' ? 'pr' : 'pr_update', repo: 'owner/project', title },
    created_at: iso(nowSeconds - 5 * 86400), updated_at: iso(nowSeconds - 3600), needs_attention: true,
    attention: { type: 'owner_request', detected_at: iso(nowSeconds - 3600), announced_at: iso(nowSeconds - 3500), ...attention }, lifecycle: vector(publication, update) })
  const stranded = held('held-stranded', 40, 'Retry the failed sync', 'MERGED', 'STRANDED_UPDATE', { key: 'owner_request:update:STRANDED_UPDATE:' + (nowSeconds - 3600), title: 'The update can no longer go out', message: 'The pull request finished before the update was sent. Open it to choose what to do with the prepared changes.' })
  const orphaned = held('held-orphaned', 41, 'Land the share sheet', 'ORPHANED', 'NONE', { key: 'owner_request:publication:ORPHANED:' + (nowSeconds - 3600), title: 'Merged into a branch that never landed', message: 'The change was merged into another branch that did not reach the default branch. Open it to decide what to do.' })
  try {
    reviewRuns.length = 0
    window.deskRecords = [stranded, orphaned]
    for (const record of window.deskRecords) values.set('contributions/' + record.id + '.json', structuredClone(record))
    await mountDeskApp()
    await openDeskView('Inbox')
    await until(() => rowOf('Retry the failed sync') && rowOf('Land the share sheet'), 'The Inbox did not list the two held records: ' + text(query('main')).slice(0, 500))
    ensure(text(rowOf('Retry the failed sync')).includes('Update not sent') && text(rowOf('Land the share sheet')).includes('Merged elsewhere'), 'The rows said: ' + rows().map(text).join(' | '))
    await captureShot('desk-needs-you-held-records')
    checks.push({ name: 'a stranded update and a merge that never landed are Inbox rows, each saying why', status: 'pass' })
    await click(rowOf('Retry the failed sync').querySelector('.co-desk-row-main, button'))
    await until(() => button('Already in the merge') && button('Keep as new work') && button('Discard'), 'The record did not offer its exits: ' + text(query('main')).slice(0, 600))
    ensure(!button('Land it again'), 'A stranded update offered the exit of a merge that never landed')
    await captureShot('held-record-exits')
    checks.push({ name: 'the stranded update opens on its card with Already in the merge, Keep as new work and Discard', status: 'pass' })
    await click(button('Discard'))
    await until(() => button('Keep'), 'Discard asked nothing first')
    await click([...document.querySelectorAll('[role="alertdialog"] button')].find(node => text(node) === 'Discard'))
    await until(() => values.get('contributions/held-stranded.json')?.update_outcome, 'Discard wrote nothing')
    const saved = values.get('contributions/held-stranded.json')
    ensure(saved.update_outcome.exit === 'DISCARD_UPDATE' && saved.status === 'merged' && saved.lifecycle.regions.update.state === 'NONE' && saved.needs_attention === false, 'The record was saved as ' + JSON.stringify(saved))
    await click(button('Back to Inbox'))
    await openDeskView('Inbox')
    await until(() => !rowOf('Retry the failed sync') && rowOf('Land the share sheet'), 'The settled record stayed in the Inbox, or the other one left: ' + rows().map(text).join(' | '))
    checks.push({ name: 'Discard is one checked write: the outcome and the lifecycle are saved and the row leaves the Inbox, the other stays', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 4000), forbidden: calls.forbidden }
  } finally {
    window.deskRecords = undefined
  }
}

// The whole app, on a Möbius that confirms a publication on its own sheet: Send on an Inbox row asks that sheet for exactly this record before
// anything goes out, opens no window of the app's own, a cancel sends nothing, and the confirmed send is the one submit, of what was confirmed.
window.runInboxSendChecks = async () => {
  const checks = []
  const ready = { ...structuredClone(prepared), id: 'to-send', chat_id: 'fixture-chat', path: 'contributions/to-send.json', updated_at: '2026-10-20T10:00:00Z' }
  const submits = () => calls.requests.filter(call => call.method === 'POST' && call.url.endsWith('/to-send/submit'))
  const row = () => [...(deskSection(NAMES.readyToSend)?.querySelectorAll('.co-desk-item') || [])].find(node => text(node).includes('Reviewed local change'))
  const settle = async () => { for (let turn = 0; turn < 8; turn++) await frame() }
  try {
    reviewRuns.length = 0
    values.set('contributions/to-send.json', structuredClone(ready))
    window.deskRecords = [ready]
    window.checkEveryRecord = true // Möbius's check of the source says it is ready to send
    window.fixtureCapabilities = { review_fix_merge: false, post_review: false, owner_confirm: true, publish_confirm: true }
    window.fullAppSubmit = () => {
      const sent = { ...ready, status: 'open', number: 9, url: 'https://github.com/owner/project/pull/9', updated_at: '2026-10-20T11:00:00Z' }
      values.set('contributions/to-send.json', structuredClone(sent)); window.deskRecords = [sent]
      return { record: sent, url: sent.url }
    }
    await mountDeskApp()
    await until(() => row()?.querySelector('.co-desk-row-action'), () => 'The reviewed PR is not under Ready to send with its button: ' + text(query('main')).slice(0, 600))
    const send = () => row().querySelector('.co-desk-row-action')
    ensure(text(send()) === NAMES.send && send().getAttribute('aria-label') === NAMES.sendToGitHub + ': Reviewed local change' && !send().classList.contains('co-btn-primary'), 'The row\'s button was: ' + send().outerHTML.slice(0, 200))
    checks.push({ name: 'a reviewed PR not on GitHub yet is a Ready to send row with an outlined Send', status: 'pass' })
    window.ownerGrantAnswer = false
    await click(send())
    await until(() => calls.grants.length === 1, 'Send did not ask Möbius\'s sheet')
    ensure(calls.grants[0].args[0] === 'publish' && JSON.stringify(calls.grants[0].args[1]) === JSON.stringify({ record_id: 'to-send' }) && calls.grants[0].args[2].operation === 'submit', 'Möbius was asked for ' + JSON.stringify(calls.grants[0].args))
    await settle()
    ensure(!submits().length && !query('.co-run-approval') && !query('.co-review-window') && !row().querySelector('[role=alert]'), 'A cancelled sheet sent something, opened a window of the app\'s own or raised an alarm')
    checks.push({ name: 'Send on the row asks Möbius\'s own sheet for exactly this record, and a cancel sends nothing', status: 'pass' })
    window.ownerGrantAnswer = true
    await click(send())
    await until(() => submits().length === 1, 'The confirmed Send did not go out')
    const { operation, ...confirmedBody } = calls.grants[1].args[2]
    ensure(calls.grants.length === 2 && calls.requests.indexOf(submits()[0]) >= calls.grants[1].requestsBefore && JSON.stringify(submits()[0].body) === JSON.stringify(confirmedBody), 'The send went out before Möbius asked, or not as it was confirmed: ' + JSON.stringify([calls.grants[1]?.args, submits()[0].body]))
    await until(() => !row(), 'The sent PR stayed under Ready to send')
    await settle()
    ensure(submits().length === 1, 'The PR was sent ' + submits().length + ' times')
    checks.push({ name: 'the confirmed Send is one submit of what was confirmed, and the row leaves Ready to send', status: 'pass' })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 4000), forbidden: calls.forbidden }
  } finally {
    window.deskRecords = undefined; window.fullAppSubmit = undefined; window.ownerGrantAnswer = undefined; window.fixtureCapabilities = undefined; window.checkEveryRecord = false
  }
}

// A fake clock for the sync scenario: the app's timers and Date.now run on it, so a minute of waiting
// costs a few milliseconds. Animation frames stay real, so the harness helpers keep working.
function installClock() {
  const real = { setTimeout: window.setTimeout, clearTimeout: window.clearTimeout, setInterval: window.setInterval, clearInterval: window.clearInterval, now: Date.now }
  const timers = new Map()
  let now = real.now(), serial = 0
  window.setTimeout = (callback, ms = 0) => { const id = ++serial; timers.set(id, { at: now + Math.max(0, ms), callback }); return id }
  window.setInterval = (callback, ms = 0) => { const id = ++serial; timers.set(id, { at: now + Math.max(1, ms), callback, every: Math.max(1, ms) }); return id }
  window.clearTimeout = window.clearInterval = id => { timers.delete(id) }
  Date.now = () => now
  const settle = async () => { for (let turn = 0; turn < 4; turn++) await new Promise(resolve => real.setTimeout.call(window, resolve, 0)); await frame() }
  async function advance(ms) {
    const target = now + ms
    for (;;) {
      const next = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0]
      if (!next) break
      const [id, timer] = next
      now = Math.max(now, timer.at)
      if (timer.every) timer.at += timer.every; else timers.delete(id)
      timer.callback()
      await settle()
    }
    now = target
    await settle()
  }
  const restore = () => Object.assign(window, { setTimeout: real.setTimeout, clearTimeout: real.clearTimeout, setInterval: real.setInterval, clearInterval: real.clearInterval }) && (Date.now = real.now)
  return { advance, restore, now: () => now }
}

// The whole app, on a frame nobody ever focuses (a pane tiled beside a chat, or a drawer switched to): only the
// shell's visibility signal is real. Five changes happen outside the app; each must show within its bound with
// no Sync, no focus and no click. Hidden means no reads at all; a busy hour stays inside a GitHub budget.
window.runSyncChecks = async () => {
  const timeline = [], reads = {}
  const clock = installClock()
  const graphqlReads = name => calls.requests.filter(call => call.url === '/api/github/graphql' && call.body?.query.includes(name)).length
  const runReads = () => calls.requests.filter(isRunsRead).length
  const rowOf = title => [...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes(title))
  const asks = title => !!rowOf(title)
  const deskFrame = title => [...document.querySelectorAll('.co-frame')].find(node => text(node).includes(title))?.dataset.frame
  const minutes = count => clock.advance(count * 60000)
  const startedAt = clock.now()
  // How long (fake seconds) until shown() holds; null when it never does within the cap.
  async function timed(event, bound, shown, capSeconds = 400) {
    const started = clock.now()
    for (let second = 0; second < capSeconds && !shown(); second++) await clock.advance(1000)
    timeline.push({ event, bound, seconds: shown() ? Math.round((clock.now() - started) / 1000) : null })
  }
  try {
    reviewRuns.length = 0
    reviewRuns.push(reviewingRun(undefined, 'review-open'))
    window.githubRequests = [pulls[0]]
    await mountDeskApp()
    await until(() => asks('Contribution 7') && deskFrame('Contribution 7') === 'reviewing', 'The Desk did not list the review request with its review at work')
    // 0. The Desk shows a review at work; it ends in its chat. This is the one case that was polled before.
    reviewRuns[0] = verdictRun('proposed')
    await timed('a review the Desk shows at work ends: the row holds the amber frame', 11, () => deskFrame('Contribution 7') === 'verdict')
    reviewRuns.length = 0
    // 1. A review starts in a chat; nothing in the app is active, nothing is clicked.
    reviewRuns.unshift(reviewingRun(undefined, 'review-chat'))
    await timed('a review starts elsewhere: the row wears its frame', 31, () => deskFrame('Contribution 7') === 'reviewing')
    // 2. It finishes with a verdict waiting on the owner.
    reviewRuns[0] = { ...verdictRun('proposed'), id: 'review-chat' }
    const reviewShown = deskFrame('Contribution 7') === 'reviewing'
    await timed('the review ends: the row holds the amber frame', 11, () => reviewShown && deskFrame('Contribution 7') === 'verdict')
    // 3. The verdict is posted on GitHub: the request is answered and the run is complete.
    reviewRuns[0] = { ...verdictRun('posted'), id: 'review-chat' }; window.githubRequests = []
    await timed('the verdict is posted: the row leaves the Inbox', 31, () => !asks('Contribution 7'))
    // GitHub confirms by the probe and the read it asks for once the cooldown allows; then five quiet minutes.
    await minutes(12)
    // 4. A new review request arrives on GitHub.
    window.githubRequests = [pulls[1]]
    await timed('a new review request: the row appears', 15, () => asks('Contribution 8'))
    await minutes(6)
    // 5. That PR is merged or closed elsewhere.
    window.githubRequests = []
    const listed = !!rowOf('Contribution 8')
    await timed('a PR is merged or closed elsewhere: the row leaves', 15, () => listed && !rowOf('Contribution 8'))
    reads.githubUntilHidden = calls.requests.filter(call => call.url === '/api/github/graphql').map(call => Math.round((call.at - startedAt) / 1000) + ' s ' + /query (\w+)/.exec(call.body.query)[1].replace('Contribute', ''))
    // 6. A new request arrives and the full read of the requests fails once: the probe reports the change
    // only once, so the app must read again on its own after the cooldown, with no Sync.
    const fullReads = () => graphqlReads('ContributeIncomingReviews')
    const readsBeforeFailure = fullReads()
    window.githubRequests = [pulls[1]]; window.failIncomingFull = true
    for (let second = 0; second < 400 && fullReads() === readsBeforeFailure; second++) await clock.advance(1000)
    window.failIncomingFull = false
    await timed('a new request whose first read failed: the row appears on a later read', 301, () => asks('Contribution 8'), 400)
    window.githubRequests = []
    await minutes(6)
    // 7. An agent prepares a PR in its chat, writes it again (its time stays, as with much of what the platform writes) and withdraws it: files in
    // the app's storage, which nothing tells the app about. The Inbox lists it in its quiet Being prepared section, unfolded here as it comes.
    const staged = title => ({ ...prepared, id: 'staged-by-agent', chat_id: 'fixture-chat', title, plan: { ...prepared.plan, title }, created_at: '2026-09-08T10:00:00Z', updated_at: '2026-09-08T10:00:00Z' })
    const lists = title => {
      const head = deskSection(NAMES.beingPrepared)?.querySelector('.co-step-head')
      if (head?.getAttribute('aria-expanded') === 'false') head.click()
      return text(deskSection(NAMES.beingPrepared)?.querySelector('.co-envelope-body')).includes(title)
    }
    writeRecord(staged('Prepared by an agent'))
    await timed('an agent prepares a PR: the Inbox lists it under Being prepared', 31, () => lists('Prepared by an agent'), 60)
    writeRecord(staged('Prepared again, better'))
    await timed('the agent prepares it again: the row says so', 31, () => lists('Prepared again, better') && !lists('Prepared by an agent'), 60)
    const quietFrom = calls.ledger.length
    await minutes(10)
    reads.quietLedger = askedOfLedger(quietFrom)
    // While an agent is at work on a PR the looks come closer together; the run that starts is itself looked at once.
    respondChats.push({ chat_id: 'respond-at-work', repo: 'owner/project', number: 7, title: 'Contribution 7' })
    await clock.advance(40000)
    writeRecord(staged('Prepared while an agent works'))
    await timed('the same while an agent run is under way', 11, () => lists('Prepared while an agent works'), 60)
    respondChats.length = 0
    await minutes(1)
    const withdrawn = lists('Prepared while an agent works')
    removeRecord('staged-by-agent')
    await timed('the prepared PR is withdrawn: the row leaves', 31, () => withdrawn && !lists('Prepared while an agent works'), 60)
    // Hidden: not one read, however long. Visible again: the read comes at once.
    window.setFrameVisible(false)
    const hiddenFrom = calls.requests.length, ledgerFrom = calls.ledger.length
    await minutes(2)
    writeRecord(staged('Prepared while you were away'))
    await minutes(8)
    reads.whileHidden = calls.requests.length - hiddenFrom + calls.ledger.length - ledgerFrom
    window.githubRequests = [pulls[0]]; reviewRuns.unshift(reviewingRun(undefined, 'review-again'))
    window.setFrameVisible(true)
    await timed('the frame is shown again: both changes show at once', 3, () => asks('Contribution 7') && deskFrame('Contribution 7') === 'reviewing', 30)
    // Back after two minutes, much sooner than the app syncs by itself. (The section came back folded: the first look unfolds it.)
    lists('Prepared while you were away'); await frame(); await frame()
    const wasAway = lists('Prepared while you were away')
    window.setFrameVisible(false)
    await minutes(2)
    writeRecord(staged('Prepared in the last two minutes'))
    window.setFrameVisible(true)
    await timed('the frame is shown again soon after: what was prepared meanwhile is there', 1, () => wasAway && lists('Prepared in the last two minutes'), 30)
    // A busy hour: GitHub reports a change every minute and nothing stops it. The account's points are the budget.
    // A review is at work on PR 7 the whole hour; its conversation ends a turn every other minute (no change of state).
    reviewRuns.length = 0
    reviewRuns.push(reviewingRun('running', 'review-busy'))
    await minutes(1)
    window.githubPoints = 0
    for (let minute = 0; minute < 60; minute++) {
      pulls[0].updatedAt = '2026-09-07T14:' + String(minute).padStart(2, '0') + ':00Z'
      window.githubRequests = minute % 2 ? [pulls[0]] : [pulls[0], pulls[1]]
      reviewRuns[0].execution_state = minute % 2 ? 'running' : 'completed'
      await minutes(1)
    }
    reads.busyHourPoints = window.githubPoints
    // Low on points, automatic GitHub reads stop; the platform's own reads go on; Sync still reads.
    window.githubRemaining = 900
    await minutes(2) // the next answer tells the app how many points are left
    const githubBefore = calls.requests.filter(call => call.url === '/api/github/graphql').length, runsBefore = runReads()
    await minutes(10)
    reads.lowBudgetGithubReads = calls.requests.filter(call => call.url === '/api/github/graphql').length - githubBefore
    reads.lowBudgetRunReads = runReads() - runsBefore
    const incomingBefore = graphqlReads('ContributeIncomingReviews')
    await click(query('.co-toolbar-refresh'))
    reads.syncReadsWhenLow = graphqlReads('ContributeIncomingReviews') - incomingBefore
    const late = timeline.filter(row => row.seconds === null || row.seconds > row.bound)
    const problems = late.map(row => row.event + ': ' + (row.seconds === null ? 'never' : row.seconds + ' s') + ' (bound ' + row.bound + ' s)')
    if (reads.whileHidden !== 0) problems.push('a hidden frame made ' + reads.whileHidden + ' requests')
    if (reads.quietLedger.bodies || reads.quietLedger.reads.length || reads.quietLedger.names < 19 || reads.quietLedger.names > 21) problems.push('ten quiet minutes asked the ledger for ' + JSON.stringify(reads.quietLedger) + ' (only its names, every 30 s)')
    if (reads.busyHourPoints < 60 || reads.busyHourPoints >= 800) problems.push('a busy hour cost ' + reads.busyHourPoints + ' GitHub points (it must read, and stay under 800)')
    if (reads.lowBudgetGithubReads !== 0) problems.push('low on points, ' + reads.lowBudgetGithubReads + ' automatic GitHub reads still ran')
    if (reads.lowBudgetRunReads < 10) problems.push('low on points, only ' + reads.lowBudgetRunReads + ' platform reads ran in ten minutes')
    if (reads.syncReadsWhenLow < 1) problems.push('Sync did not read GitHub while the budget was low')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    const report = { timeline, reads }
    if (problems.length) return { status: 'fail', error: problems.join('\n'), ...report, forbidden: calls.forbidden }
    return { status: 'pass', checks: [{ name: 'every outside change shows inside its bound on a frame nobody focuses', status: 'pass' }], ...report, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', error: error.stack, timeline, reads, dom: text(query('main')).slice(0, 3000), forbidden: calls.forbidden }
  } finally {
    clock.restore()
  }
}

// The whole app, on a fake clock and a network that takes its time: the Desk, a repository's list, Activity and an open PR page show one copy
// of each PR (pull-store.js). What any of them learns shows on all of them in the same moment, a move is read once however many screens
// have the PR, and an older answer that lands late changes nothing. What the owner does to a PR shows on all of them as it is confirmed, and
// nothing goes back while GitHub catches up. Each part opens the app again with PR 7 as the owner's own.
window.runSharedStateChecks = async () => {
  const checks = [], owner = 'reconnected-owner'
  const original = pulls.slice(), ended = closedPulls.slice(), direct = window.fetch
  const approved = { reviewDecision: 'APPROVED', viewerLatestReview: null, reviewRequests: { totalCount: 0 },
    latestOpinionatedReviews: { nodes: [{ state: 'APPROVED', author: { login: 'teammate', __typename: 'User' }, commit: { oid: HEAD } }] },
    latestReviews: { nodes: [{ state: 'APPROVED', author: { login: 'teammate', __typename: 'User' }, commit: { oid: HEAD } }] } }
  const reviewed = number => ({ id: 'review-own-' + number, chat_id: 'chat-' + number, mode: 'review', state: 'complete', can_stop: false, created_at: '2026-09-07T13:30:00Z',
    items: [{ repo: 'owner/project', number, title: 'Contribution ' + number, head_sha: HEAD, base_ref: 'main', base_sha: BASE, state: 'all_clear', summary: 'Looks right.' }] })
  // GitHub's GraphQL answers in 0.9 s, its REST in 0.35 s and the platform in 0.08 s of the fake clock.
  const slowly = async (url, options = {}) => {
    const ms = url === '/api/github/graphql' ? 900 : String(url).startsWith('/api/github/api/') ? 350 : 80
    await new Promise(resolve => window.setTimeout(resolve, ms))
    return direct(url, options)
  }
  const deskRow = number => [...document.querySelectorAll('.co-desk-item')].find(node => text(node).includes('#' + number + ' ·'))
  const deskTitle = number => text(deskRow(number)?.querySelector('.co-desk-row-title'))
  // The Inbox's badge, in the rail or in the phone's tab row.
  const inboxCount = () => Number(text([...document.querySelectorAll('.co-rail-views .co-rail-count.is-you, .co-desk-seg button[aria-label^="Inbox"] b')].find(node => node.getClientRects().length)) || 0)
  // How many open PRs of the owner's there are: Mine's count on Pull requests, otherwise the repository's in the rail (a phone has no rail).
  const wide = () => getComputedStyle(query('.co-rail')).display !== 'none'
  const mineCount = () => (deskFilter('Mine') ? Number(text(deskFilter('Mine').querySelector('.co-pr-filter-count'))) : Number(text(query('.co-rail-item.is-project .co-rail-total')) || 0))
  const pageTitle = () => text(query('.co-pull-page .co-gh-pr-title'))
  // The reads of a PR in full (every field of its row) since a point.
  const fullReads = (from, number = 7) => calls.requests.slice(from).map(call => call.body?.query || '').filter(asked => /query Contribute(ExactPull|ReviewPulls|ListDetails|MovedOwnPulls)\b/.test(asked) && asked.includes('number:' + number + ')')).length
  // Steps the fake clock until the condition holds; the fake milliseconds it took, or null at the cap.
  async function within(clock, capMs, shown, stepMs = 100) {
    const from = clock.now()
    while (!shown() && clock.now() - from < capMs) await clock.advance(stepMs)
    return shown() ? clock.now() - from : null
  }
  // Opens the app on Pull requests, with the project's list read in the background and kept current when it is watched.
  async function openMine(clock, { count = 2, runs = [], watched = true, asksMobius = true } = {}) {
    for (const key of ['feed-cache.json', 'source-cache.json', 'desk-cache.json', 'repository-lists.json']) values.delete(key)
    values.set('pinned-repositories.json', { 'owner/project': watched })
    pulls.splice(0, pulls.length, ...Array.from({ length: count }, (_, index) => pull(7 + index, { author: { login: owner }, headRefName: 'fix/' + (7 + index), ...structuredClone(approved) })))
    closedPulls.splice(0, closedPulls.length, ...ended)
    reviewRuns.splice(0, reviewRuns.length, ...runs)
    window.fixtureCapabilities = { merge_now: true, close_now: true, back_to_draft_now: true, mark_ready_now: true, request_review_now: true, pr_machine: true, owner_confirm: asksMobius }
    await mountDeskApp({ own: true, pullPatch: { author: { login: owner }, ...structuredClone(approved) } })
    window.githubInvolved = pulls.slice()
    await within(clock, 30000, deskOpen)
    await openDeskView('Pull requests')
    ensure(await within(clock, 30000, () => deskRow(7)) !== null, 'Pull requests did not list PR 7')
    await clock.advance(95000) // every read of the opening has answered, and the lists are watched
  }
  const moveOnGithub = (number, change) => Object.assign([...pulls, ...closedPulls].find(pr => pr.number === number), change)
  const openPage = async (clock, number) => { await click(deskRow(number).querySelector('button.co-desk-row')); ensure(await within(clock, 20000, () => pageTitle() && query('.co-detail-tabs')) !== null, 'The page of PR ' + number + ' did not open') }
  const back = async () => { window.mobius.nav.back(); await frame(); await frame() }
  // The way out of a repository, to the Desk.
  const openDesk = async () => { const exit = query('.co-header-back') || query('.co-desk-back'); if (exit?.getClientRects().length) await click(exit) }
  // The project's list, from the rail or, where there is none, from the directory.
  async function openList() {
    if (getComputedStyle(query('.co-rail')).display !== 'none') await click(query('.co-rail-item.is-project'))
    else { await click(reposTab()); await until(() => query('.co-source-row'), 'The directory did not open'); await click(query('.co-source-row')) }
    await until(() => query('.co-pr-row'), 'The list did not open')
  }
  // What the owner does: the platform confirms it at once with "answer"; GitHub's servers answer as if nothing had happened for some seconds
  // more (then "change" is what they hold of the PR), and its search names a PR that is over for twenty.
  const LAG = 3000, SEARCH_LAG = 20000
  function lagging(route, answer, change = null, { lag = LAG, number = null } = {}) {
    const before = window.fetch
    window.fetch = async (url, options = {}) => {
      if (!String(url).endsWith(route)) return before(url, options)
      const asked = { number, ...JSON.parse(options.body) }
      await new Promise(resolve => window.setTimeout(resolve, 80))
      if (change) window.setTimeout(() => moveOnGithub(asked.number, change), lag)
      if (change?.state) window.setTimeout(() => {
        closedPulls.push(...pulls.splice(pulls.findIndex(pr => pr.number === asked.number), 1))
        window.githubInvolved = pulls.slice()
      }, SEARCH_LAG)
      return answer instanceof Response ? answer : response({ observed_head_sha: asked.head_sha, ...answer })
    }
  }
  const page = () => query('.co-pull-page'), listRow = number => query('.co-pr-row[data-pr="owner/project#' + number + '"]')
  // Picks an action from the PR's own menu, on its page or its row ("scope()").
  async function chooseAction(clock, title, scope) {
    const menu = () => scope().querySelector('[aria-label^="Choose an action for PR"]')
    ensure(await within(clock, 5000, () => menu() && !menu().disabled) !== null, 'There is no Actions menu to choose ' + title + ' from')
    await click(menu())
    await click([...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === title), 'The menu has no ' + title + ' but ' + [...document.querySelectorAll('[role=menuitem] strong')].map(text).join(', '))
  }
  const confirmed = async clock => ensure(await within(clock, 10000, () => review() && button('Done', review()), 20) !== null, 'The sheet did not say it was done: ' + text(review()))
  const closeSheet = () => click(button('Done', review()))
  async function askTeammate(clock, opener) {
    await click(opener)
    ensure(await within(clock, 5000, () => review()?.querySelector('[role=checkbox]')) !== null, 'The sheet listed nobody')
    await click([...review().querySelectorAll('[role=checkbox]')].find(box => text(box).includes('teammate')))
    await click(button(NAMES.requestReview, review()))
  }
  const badge = () => text(query('.co-pull-page .co-pr-state'))
  const listNumbers = () => [...document.querySelectorAll('.co-pr-row')].map(node => node.dataset.pr.split('#')[1]).join()
  const deskNumbers = () => [...document.querySelectorAll('.co-desk-item')].map(node => /#(\d+) ·/.exec(text(node))?.[1]).join()
  // What the row says of the PR, as a sentence of its own.
  const deskPills = number => {
    const words = [...(deskRow(number)?.querySelectorAll('.co-row-status, .co-row-problem') || [])].map(text).join(' · ')
    return words.charAt(0).toUpperCase() + words.slice(1)
  }
  const startingWith = (selector, name) => [...document.querySelectorAll(selector)].find(node => text(node).startsWith(name))
  const tabOf = name => startingWith('[role=tab]', name), filterOf = name => startingWith('.co-pr-filters button', name)
  // Every state "look()" goes through in the next "ms", a lasting one once: a screen that is settled says one.
  async function statesOf(clock, ms, look) {
    const seen = [look()]
    for (const from = clock.now(); clock.now() - from < ms;) { await clock.advance(100); if (look() !== seen.at(-1)) seen.push(look()) }
    return seen
  }
  async function holds(clock, ms, expected, look, message) {
    const seen = await statesOf(clock, ms, look)
    ensure(seen.length === 1 && seen[0] === expected, message + ': ' + seen.join('  >  ') + '  (expected ' + expected + ')')
  }
  const at = minute => '2026-09-08T10:' + String(minute).padStart(2, '0') + ':00Z'
  const unreviewed = { reviewDecision: null, latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, reviewRequests: { totalCount: 0, nodes: [] } }
  const check = async (name, run) => {
    const clock = installClock()
    window.fetch = slowly
    try { await run(clock) } finally { window.fetch = direct; clock.restore() }
    checks.push({ name, status: 'pass' })
  }
  try {
    await check('what the page of a PR learned is on its Desk row when the owner goes Back, and that is the one read of the PR', async clock => {
      await openMine(clock)
      // Just after a probe, so the page is the first to see the change.
      const pulses = () => calls.requests.filter(call => call.url.includes('/pulls?state=all')).length, before = pulses()
      await within(clock, 15000, () => pulses() > before)
      await clock.advance(1500)
      moveOnGithub(7, { title: 'Renamed on GitHub', comments: { totalCount: 3, nodes: [] }, updatedAt: '2026-09-08T10:00:00Z' })
      const from = calls.requests.length, row = deskRow(7)
      await openPage(clock, 7)
      ensure(await within(clock, 10000, () => pageTitle().includes('Renamed on GitHub')) !== null, 'The page kept: ' + pageTitle())
      await back()
      ensure(deskTitle(7) === 'Renamed on GitHub' && text(deskRow(7).querySelector('.co-pr-comments')) === '3', 'Back showed: ' + text(deskRow(7)))
      ensure(deskRow(7) === row, 'The row was replaced instead of changing where it stood')
      await clock.advance(90000)
      ensure(fullReads(from) === 1, 'The PR was read in full ' + fullReads(from) + ' times')
    })
    await check('while nothing happens the times on the screen go on', async clock => {
      await openMine(clock)
      const note = () => text(query('.co-sync-note')), before = note()
      await clock.advance(5 * 60000)
      ensure(/Last synced [4-9]m ago/.test(note()), 'Five idle minutes after "' + before + '" the header said: ' + note())
    })
    await check('a read asked before a newer one and answered after it does not bring the old title back', async clock => {
      // With the project's list not watched, the Desk's own read of the PR that moved is the one that is late.
      await openMine(clock, { watched: false })
      let letGo = null
      window.fetch = async (url, options = {}) => {
        const answer = await slowly(url, options)
        if (!letGo && String(options.body || '').includes('ContributeMovedOwnPulls')) await new Promise(resolve => { letGo = resolve })
        return answer
      }
      moveOnGithub(7, { title: 'The older title', updatedAt: '2026-09-08T10:00:00Z' })
      ensure(await within(clock, 40000, () => letGo) !== null, 'The PR that moved was not read by itself')
      moveOnGithub(7, { title: 'The newer title', updatedAt: '2026-09-08T10:01:00Z' })
      await click(query('.co-toolbar-refresh'))
      ensure(await within(clock, 8000, () => deskTitle(7) === 'The newer title') !== null, 'Sync waited for the slow read: ' + deskTitle(7))
      letGo()
      for (let step = 0; step < 100; step++) { await clock.advance(100); ensure(deskTitle(7) === 'The newer title', 'The late answer put back: ' + deskTitle(7)) }
    })
    await check('when GitHub answers the read of a PR that moved with its state before the move, the next check reads it again', async clock => {
      await openMine(clock, { watched: false })
      const before = structuredClone(pulls[0]), lagged = []
      window.fetch = async (url, options = {}) => {
        if (lagged.length || !/Contribute(MovedOwnPulls|ReviewPulls|ListDetails)/.test(String(options.body || ''))) return slowly(url, options)
        lagged.push(clock.now())
        // One of GitHub's servers has not heard of the change yet.
        const now = pulls[0]
        await new Promise(resolve => window.setTimeout(resolve, 900))
        pulls[0] = before
        try { return await direct(url, options) } finally { pulls[0] = now }
      }
      moveOnGithub(7, { title: 'Renamed, and one server did not know', updatedAt: '2026-09-08T10:00:00Z' })
      const from = calls.requests.length
      ensure(await within(clock, 15000, () => lagged.length) !== null, 'The PR that moved was not read')
      const took = await within(clock, 60000, () => deskTitle(7) === 'Renamed, and one server did not know')
      ensure(took !== null && took <= 13000, 'The new title showed ' + (took === null ? 'never' : took + ' ms after the read that lagged'))
      await clock.advance(90000)
      ensure(fullReads(from) === 2, 'The PR was read in full ' + fullReads(from) + ' times')
    })
    await check('one comment on a PR that the Desk, its list, Activity and its open page all have is read once, and shows on all of them', async clock => {
      await openMine(clock, { runs: [reviewed(7)] })
      await openPage(clock, 7)
      await clock.advance(25000)
      moveOnGithub(7, { title: 'Renamed with a comment', comments: { totalCount: 1, nodes: [] }, updatedAt: '2026-09-08T10:00:00Z' })
      const from = calls.requests.length
      ensure(await within(clock, 15000, () => deskTitle(7) === 'Renamed with a comment') !== null, 'The Desk behind the page did not follow within 15 s')
      await clock.advance(45000)
      ensure(fullReads(from) === 1, 'The PR was read in full ' + fullReads(from) + ' times')
      ensure(pageTitle().includes('Renamed with a comment'), 'The page said: ' + pageTitle())
      await back()
      await openList()
      const row = query('.co-pr-row[data-pr="owner/project#7"]')
      ensure(text(row.querySelector('.co-pr-title')) === 'Renamed with a comment' && text(row.querySelector('.co-pr-comments')) === '1', 'Its list opened on: ' + text(row))
    })
    await check('a PR merged elsewhere leaves the owner\'s count, and Activity\'s Agents says Merged, in the same moment', async clock => {
      await openMine(clock, { count: 3, runs: [reviewed(7)] })
      await openDeskView('Activity')
      await pickFilter('Agents')
      // The read of the PR itself takes longer than the search that no longer lists it.
      window.fetch = async (url, options = {}) => {
        if (/Contribute(MovedOwnPulls|ReviewPulls|ListDetails)/.test(String(options.body || ''))) await new Promise(resolve => window.setTimeout(resolve, 1000))
        return slowly(url, options)
      }
      // The rail counts the owner's PRs beside Activity; a phone shows that count only on Pull requests.
      const mine = count => (wide() ? count + ' of mine, ' : '')
      const state = () => (wide() ? mine(mineCount()) : '') + deskPills(7)
      const seen = [state()]
      ensure(seen[0] === mine(3), 'Activity repeats a PR that waits on you in the Inbox: ' + seen[0])
      const [merged] = pulls.splice(0, 1)
      closedPulls.push({ ...merged, state: 'MERGED', updatedAt: '2026-09-08T10:00:00Z' })
      window.githubInvolved = pulls.slice()
      for (let step = 0; step < 300; step++) { await clock.advance(100); if (state() !== seen.at(-1)) seen.push(state()) }
      ensure(seen.length === 2 && seen[1] === mine(2) + 'Merged', 'The screens went through: ' + seen.join(' > '))
    })
    await check('a merge the owner confirms on the page shows there, under Pull requests, in Mine\'s count and in Activity in the same moment, and nothing comes back or moves while GitHub catches up', async clock => {
      await openMine(clock, { count: 3, runs: [reviewed(7)] })
      await openPage(clock, 7)
      lagging('/pulls/merge', { state: 'merged', merge_sha: HEAD }, { state: 'MERGED', updatedAt: at(1) })
      await chooseAction(clock, 'Merge', page)
      await confirmed(clock)
      const sheet = review(), said = sheet.outerHTML
      ensure(!query('.co-pull-page [aria-label^="Choose an action for PR"]'), 'The page of a merged PR still offers actions')
      // The page and the sheet over it, and the Desk behind them, through the reads that follow.
      await holds(clock, 30000, 'Merged, 8,9, the same sheet', () => [badge(), deskNumbers(), review() === sheet && sheet.outerHTML === said ? 'the same sheet' : 'another sheet'].join(', '), 'After the merge the page and the Desk went through')
      await closeSheet()
      await back()
      const place = () => [8, 9].map(number => Math.round(deskRow(number).getBoundingClientRect().top)).join()
      await holds(clock, 30000, '2, 8,9, ' + place(), () => [mineCount(), deskNumbers(), place()].join(', '), 'Back on Pull requests the rows went through')
      await openDeskView('Activity')
      await pickFilter('Agents')
      ensure(deskPills(7) === 'Merged', 'Activity\'s Agents said: ' + deskPills(7))
      await openList()
      ensure(listNumbers() === '8,9' && text(tabOf('All PRs')) === 'All PRs2', 'The list opened on ' + listNumbers() + ', ' + text(tabOf('All PRs')))
    })
    await check('a PR merged or closed from its list leaves the list, its count and the rail\'s count of the owner\'s PRs at once, once', async clock => {
      await openMine(clock, { count: 4 })
      await openList()
      const state = () => [listNumbers(), text(query('.co-pr-box-count')), text(tabOf('All PRs')), ...(wide() ? [mineCount()] : [])].join(' | ')
      lagging('/pulls/merge', { state: 'merged', merge_sha: HEAD }, { state: 'MERGED', updatedAt: at(1) })
      await chooseAction(clock, 'Merge', () => listRow(8))
      await confirmed(clock)
      await holds(clock, 60000, '7,9,10 | 3 open | All PRs3' + (wide() ? ' | 3' : ''), state, 'After the merge the list went through')
      await closeSheet()
      lagging('/pulls/close', { state: 'closed' }, { state: 'CLOSED', updatedAt: at(2) })
      await chooseAction(clock, NAMES.closePr, () => listRow(9))
      await confirmed(clock)
      await holds(clock, 60000, '7,10 | 2 open | All PRs2' + (wide() ? ' | 2' : ''), state, 'After the close the list went through')
      await closeSheet()
      const from = calls.requests.length
      await clock.advance(120000)
      ensure(!calls.requests.slice(from).some(call => /ContributeListDetails|ContributePullRequests/.test(call.body?.query || '')), 'The list went on reading PRs that left it')
    })
    await check('closing the only PR a repository is here for leaves the owner where they are: the sheet, then the repository with an empty list', async clock => {
      await openMine(clock, { count: 1 })
      await openList()
      lagging('/pulls/close', { state: 'closed' }, { state: 'CLOSED', updatedAt: at(1) })
      await chooseAction(clock, NAMES.closePr, () => listRow(7))
      await confirmed(clock)
      const sheet = review(), state = () => [listNumbers() || 'no rows', text(tabOf('All PRs')), review() ? (review() === sheet ? 'the sheet' : 'another sheet') : 'no sheet'].join(', ')
      await holds(clock, 30000, 'no rows, All PRs0, the sheet', state, 'The repository went through')
      await closeSheet()
      await holds(clock, 30000, 'no rows, All PRs0, no sheet', state, 'Once the sheet was closed the repository went through')
    })
    await check('back to draft, open for review and a review request show on the page and on the Desk as they are confirmed, and stay', async clock => {
      window.fixtureAssignees = [owner, 'teammate', 'second-reviewer']
      await openMine(clock)
      moveOnGithub(8, { ...structuredClone(unreviewed), updatedAt: at(1) })
      ensure(await within(clock, 40000, () => deskPills(8) === 'No reviewer') !== null, 'PR 8 said: ' + deskPills(8))
      await openPage(clock, 8)
      const state = () => [badge(), text(deskRow(8).querySelector('.co-gh-state')), deskPills(8) || 'no pill'].join(', ')
      lagging('/pulls/draft', { state: 'draft' }, { isDraft: true, updatedAt: at(2) })
      await chooseAction(clock, NAMES.backToDraft, page)
      await confirmed(clock)
      await holds(clock, 30000, 'Draft, Draft, no pill', state, 'Back to draft went through')
      await closeSheet()
      lagging('/pulls/ready', { state: 'ready' }, { isDraft: false, updatedAt: at(3) })
      await chooseAction(clock, NAMES.openForReview, page)
      await confirmed(clock)
      await holds(clock, 30000, 'Open, Open, No reviewer', state, 'Open for review went through')
      await closeSheet()
      lagging('/pulls/request-review', { state: 'requested' }, { reviewRequests: { totalCount: 1, nodes: [] }, updatedAt: at(4) })
      await askTeammate(clock, button(NAMES.requestReview, page()))
      await confirmed(clock)
      await holds(clock, 30000, 'Open, Open, Waiting on reviewers, asked', () => state() + (query('.co-pull-page .co-request-review') ? ', offers to ask' : ', asked'), 'The request went through')
      await closeSheet()
    })
    await check('a review asked for on several PRs shows on each as it is asked, also when another is refused', async clock => {
      window.fixtureAssignees = [owner, 'teammate']
      await openMine(clock, { count: 3 })
      pulls.forEach((pr, index) => moveOnGithub(pr.number, { ...structuredClone(unreviewed), updatedAt: at(index + 1) }))
      ensure(await within(clock, 40000, () => [7, 8, 9].every(number => deskPills(number) === 'No reviewer')) !== null, 'The PRs said: ' + [7, 8, 9].map(deskPills).join())
      await openList()
      lagging('/pulls/request-review', { state: 'requested' })
      const asking = window.fetch
      window.fetch = async (url, options = {}) => (String(url).endsWith('/pulls/request-review') && JSON.parse(options.body).number === 8 ? new Response(JSON.stringify({ detail: 'GitHub refused.' }), { status: 409 }) : asking(url, options))
      for (const number of [7, 8, 9]) await click(listRow(number).querySelector('input[type=checkbox]'))
      await askTeammate(clock, button(NAMES.requestReview, query('.co-pr-box-head')))
      ensure(await within(clock, 10000, () => text(review()).includes('Not asked: #8')) !== null, 'The sheet said: ' + text(review()))
      await click(cancelButton(review()))
      await openDesk()
      await openDeskView('Pull requests')
      await holds(clock, 30000, 'Waiting on reviewers, No reviewer, Waiting on reviewers', () => [7, 8, 9].map(deskPills).join(', '), 'Pull requests went through')
      await openPage(clock, 9)
      ensure(!query('.co-pull-page .co-request-review'), 'The page of PR 9 offers to ask again')
    })
    await check('an assignment made on the page is on its row in the list and in the filters at once, and stays', async clock => {
      await openMine(clock)
      await openList()
      await click(listRow(7).querySelector('.co-pr-open'))
      ensure(await within(clock, 20000, () => pageTitle() && query('.co-detail-tabs')) !== null, 'The page of PR 7 did not open')
      window.fixtureAssignees = [owner, 'teammate']
      lagging('/assign-review', { ok: true }, { assignees: { nodes: [{ login: owner }] }, updatedAt: at(1) }, { lag: 10000 })
      await click(query('.co-pull-page button[aria-label=Assign]'))
      ensure(await within(clock, 5000, () => query('.co-pull-page .co-person-option, dialog .co-person-option')) !== null, 'The people did not load')
      await click(query('.co-pull-page [aria-label="Assign to me"], dialog [aria-label="Assign to me"]'))
      ensure(await within(clock, 10000, () => !query('.co-person-option'), 20) !== null, 'The window did not close')
      await click(query('.co-toolbar-refresh')) // GitHub does not know of it yet
      const state = () => [listRow(7).querySelector('[aria-label*="Assigned to ' + owner + '"], .co-gh-avatars[title*="' + owner + '"]') ? 'assigned' : 'nobody', ...['Unassigned', 'Assigned to me'].map(name => text(filterOf(name)))].join(', ')
      await holds(clock, 30000, 'assigned, Unassigned1, Assigned to me1', state, 'The list behind the page went through')
      await back()
      ensure(state() === 'assigned, Unassigned1, Assigned to me1', 'Back in the list: ' + state())
    })
    await check('a verdict the owner posts takes the request away everywhere, and a search that still names it does not bring it back', async clock => {
      await openMine(clock)
      reviewRuns.splice(0, reviewRuns.length, verdictRun('proposed'))
      window.verdictOutcome = 'posted'
      Object.assign(pulls[0], { author: { login: 'contributor' }, ...structuredClone(unreviewed), reviews: { totalCount: 1 }, updatedAt: at(1) })
      window.githubRequests = [pulls[0]]
      window.githubInvolved = [pulls[1]]
      await openDeskView('Inbox')
      // A request with a verdict ready is under Needs your review, its button the way to the draft.
      ensure(await within(clock, 60000, () => deskSection('Needs your review')?.contains(deskRow(7)) && text(deskRow(7).querySelector('.co-desk-row-action')) === 'Read the draft') !== null, 'The request did not arrive: ' + deskNumbers() + ' ' + text(deskRow(7)))
      await click(deskRow(7).querySelector('button.co-desk-row'))
      const approve = () => startingWith('.co-verdict button', 'Approve on GitHub')
      ensure(await within(clock, 20000, approve) !== null, 'The page did not offer the verdict')
      const before = window.fetch
      window.fetch = async (url, options = {}) => {
        const answer = await before(url, options)
        if (String(url).endsWith('/verdict')) window.setTimeout(() => moveOnGithub(7, { updatedAt: at(2), viewerLatestReview: { state: 'APPROVED', commit: { oid: HEAD } }, reviews: { totalCount: 2 } }), LAG)
        return answer
      }
      await click(approve())
      ensure(await within(clock, 5000, () => !approve() && !startingWith('.co-verdict button', 'Working'), 20) !== null, 'The verdict did not go out')
      await back()
      // The request leaves Needs your review and the Inbox's count; PR 8, the owner's own approved PR, stays under Ready to merge.
      const requests = () => [...(deskSection('Needs your review')?.querySelectorAll('.co-desk-item') || [])].map(node => /#(\d+) ·/.exec(text(node))?.[1]).join()
      const look = () => [requests() || 'no requests', inboxCount()].join(', ')
      await holds(clock, 5000, 'no requests, 1', look, 'The Inbox went through')
      await click(query('.co-toolbar-refresh')) // GitHub's search names the PR still
      await holds(clock, 40000, 'no requests, 1', look, 'After a Sync the Inbox went through')
      await openList()
      ensure(text(tabOf('Review requests')) === 'Review requests0', 'The project still counts the request: ' + text(tabOf('Review requests')))
      ensure(!text(listRow(7)).includes('Your review requested'), 'Its row said: ' + text(listRow(7)))
    })
    await check('an action GitHub has not confirmed is shown nowhere as done until a read says so', async clock => {
      await openMine(clock, { count: 3 })
      await openPage(clock, 7)
      lagging('/pulls/merge', new Response(JSON.stringify({ detail: 'Bad gateway' }), { status: 502 }))
      await chooseAction(clock, 'Merge', page)
      ensure(await within(clock, 20000, () => text(review()).includes('GitHub may have merged it')) !== null, 'The sheet said: ' + text(review()))
      const state = () => [badge(), deskNumbers()].join(', ')
      await holds(clock, 20000, 'Open, 7,8,9', state, 'Without a confirmation the screens went through')
      const [merged] = pulls.splice(0, 1)
      closedPulls.push({ ...merged, state: 'MERGED', updatedAt: at(1) })
      window.githubInvolved = pulls.slice()
      const seen = await statesOf(clock, 30000, state)
      ensure(seen.join(' > ') === 'Open, 7,8,9 > Merged, 8,9', 'Once GitHub had merged it the screens went through: ' + seen.join('  >  '))
    })
    await check('a conflict another merge made and a place in the merge queue show within the probe, on the Desk and on the open page, and nothing flickers while GitHub works them out', async clock => {
      await openMine(clock, { watched: false })
      const state = () => deskPills(7), from = calls.requests.length
      ensure(state() === 'Ready to merge', 'Before the other merge the row said: ' + state())
      // Another PR of the repository moves; this one does not, but for a while GitHub does not know whether it still merges.
      moveOnGithub(8, { updatedAt: at(1) })
      moveOnGithub(7, { mergeable: 'UNKNOWN' })
      await holds(clock, 12000, 'Ready to merge', state, 'While GitHub worked it out the row went through')
      ensure(fullReads(from) === 0, 'The PR was read in full ' + fullReads(from) + ' times while GitHub did not know')
      moveOnGithub(7, { mergeable: 'CONFLICTING' })
      ensure(await within(clock, 13000, () => state().includes('Conflict')) !== null, 'The conflict did not show: ' + state())
      await clock.advance(30000)
      ensure(fullReads(from) === 1, 'The conflict was read in full ' + fullReads(from) + ' times')
      await openPage(clock, 7)
      const says = () => text(query('.co-pull-page'))
      ensure(says().includes('Has merge conflicts') || says().includes('Conflict'), 'The page does not say that it conflicts')
      moveOnGithub(7, { mergeable: 'MERGEABLE' })
      ensure(await within(clock, 13000, () => !/conflict/i.test(says())) !== null, 'The page kept the conflict')
      moveOnGithub(7, { mergeQueueEntry: { id: 'MQE_1' } })
      ensure(await within(clock, 13000, () => /merge queue/i.test(says())) !== null, 'The page did not say that the PR is in the merge queue')
      moveOnGithub(7, { mergeQueueEntry: null })
      ensure(await within(clock, 13000, () => !/merge queue/i.test(says()) && state() === 'Ready to merge') !== null, 'The page kept the merge queue: ' + state())
    })
    // How long until the screen says so, in seconds of the fake clock; at most "limit".
    async function shows(clock, limit, what, shown) {
      const took = await within(clock, 200000, shown)
      ensure(took !== null && took <= limit * 1000, what + ' showed ' + (took === null ? 'never' : 'after ' + took / 1000 + ' s'))
    }
    const queueable = { isMergeQueueEnabled: true, mergeQueueEntry: null }
    // A PR of someone else's that only the repository's list has.
    const listOnly = () => pulls.push(pull(9, { author: { login: 'contributor' }, headRefName: 'fix/9', ...structuredClone(approved), ...queueable }))
    await check('an approved PR that joins or leaves the merge queue says so on the Desk and in the open list, with no page open', async clock => {
      await openMine(clock, { watched: false })
      moveOnGithub(7, { ...queueable, updatedAt: at(1) })
      await clock.advance(95000)
      moveOnGithub(7, { mergeQueueEntry: { id: 'MQE_1' } })
      await shows(clock, 15, 'Joining the queue on the Desk', () => /merge queue/i.test(deskPills(7)))
      await clock.advance(95000)
      moveOnGithub(7, { mergeQueueEntry: null })
      await shows(clock, 15, 'Leaving the queue on the Desk', () => deskPills(7) === 'Ready to merge')
      listOnly()
      await openList()
      ensure(await within(clock, 30000, () => listRow(9)) !== null, 'The list did not take PR 9 in')
      await clock.advance(95000)
      moveOnGithub(9, { mergeQueueEntry: { id: 'MQE_2' } })
      await shows(clock, 15, 'Joining the queue in the list', () => /merge queue/i.test(text(listRow(9))))
    })
    // GitHub starts to work out whether a PR merges when it is first asked after its base moved, and here knows six seconds later.
    async function baseMoves(clock, number, probe) {
      const asked = () => calls.requests.filter(call => new RegExp('query ' + probe).test(call.body?.query || '')).length, before = asked()
      moveOnGithub(number, { mergeable: 'UNKNOWN' })
      ensure(await within(clock, 95000, () => asked() > before) !== null, 'Nothing asked GitHub')
      await clock.advance(6000)
      moveOnGithub(number, { mergeable: 'CONFLICTING' })
    }
    await check('a conflict from a push straight to the base shows soon after GitHub knows it, on the Desk and in the open list', async clock => {
      await openMine(clock, { watched: false })
      await baseMoves(clock, 7, 'ContributeChangeProbe')
      await shows(clock, 15, 'The conflict on the Desk', () => deskPills(7).includes('Conflict'))
      listOnly()
      Object.assign(pulls[2], { isMergeQueueEnabled: false })
      await openList()
      ensure(await within(clock, 30000, () => listRow(9)) !== null, 'The list did not take PR 9 in')
      await clock.advance(95000)
      await baseMoves(clock, 9, 'ContributeListProbe')
      await shows(clock, 15, 'The conflict in the list', () => text(listRow(9)).includes('Conflict'))
    })
    await check('the Merge window claims nothing about conflicts while GitHub works them out, and follows what it then says', async clock => {
      await openMine(clock, { asksMobius: false })
      await openPage(clock, 7)
      moveOnGithub(7, { mergeable: 'UNKNOWN' })
      await clock.advance(13000)
      await chooseAction(clock, 'Merge', page)
      ensure(text(review()).includes('Approved at this version') && !/conflict/i.test(text(review())), 'The window said: ' + text(review()))
      moveOnGithub(7, { mergeable: 'CONFLICTING' })
      ensure(await within(clock, 13000, () => text(review()).includes('It conflicts with main')) !== null, 'Once GitHub knew, the window said: ' + text(review()))
    })
    // A request the platform holds until the scenario answers it. "sent()" says whether it went out.
    function holding(route) {
      const before = window.fetch
      let answer = null
      window.fetch = (url, options = {}) => (String(url).endsWith(route) && options.method === 'POST' ? new Promise(resolve => { answer = resolve }) : before(url, options))
      return { sent: () => !!answer, answer: value => answer(value) }
    }
    const refusal = detail => new Response(JSON.stringify({ detail }), { status: 409 })
    // A real tap, as the browser asks the page before it closes a window only once the owner has touched it.
    const tap = node => { const box = node.getBoundingClientRect(); return nativeTap(box.left + box.width / 2, box.top + box.height / 2) }
    const windowOpen = () => !!query('.co-dialog:modal .co-review-window')
    async function triesToLeave() {
      await nativeEscape(); await frame()
      if (windowOpen()) await nativeTap(3, 3)
      // Twice: the first Back must not use up what holds the window against the second.
      for (let press = 0; press < 2 && windowOpen(); press += 1) { window.mobius.nav.back(); await frame(); await frame() }
      await frame(); await frame()
    }
    // With an outcome and its window closed, Back leaves the page as ever.
    async function backLeaves(gone, message) { window.mobius.nav.back(); await frame(); await frame(); ensure(gone(), message) }
    for (const asksMobius of [false, true]) await check('the window of a merge ' + (asksMobius ? 'Möbius confirmed ' : '') + 'stays while it is sent, whatever asks it to close, and says what GitHub refused', async clock => {
      await openMine(clock, { asksMobius })
      await openPage(clock, 7)
      const merge = holding('/pulls/merge'), shot = asksMobius ? 'merge-confirmed-by-mobius' : 'merge'
      let confirmOnSheet = null
      if (asksMobius) window.holdOwnerGrant = new Promise(resolve => { confirmOnSheet = resolve })
      await chooseAction(clock, 'Merge', page)
      if (asksMobius) {
        ensure(await within(clock, 10000, () => calls.grants.length && query('.co-dialog:modal')) !== null, 'Möbius was not asked')
        window.mobius.nav.back(); await frame(); await frame()
        ensure(query('.co-pull-page') && query('.co-dialog:modal'), 'Back took the page away while Möbius asked')
        window.holdOwnerGrant = null; confirmOnSheet()
      }
      if (!asksMobius) await tap(review().querySelector('.co-rw-actions .co-btn-primary'))
      ensure(await within(clock, 10000, merge.sent) !== null, 'The merge was not sent')
      if (asksMobius) await tap(review())
      await triesToLeave()
      await captureShot(shot + '-closed-while-sending')
      const stayed = windowOpen()
      merge.answer(refusal('GitHub still requires a review.'))
      await clock.advance(1000)
      await captureShot(shot + '-refused')
      ensure(stayed, 'The window closed while the merge was on its way')
      ensure(windowOpen() && text(review()).includes('GitHub still requires a review.'), 'Nothing says that GitHub refused: ' + text(review()))
      await tap(cancelButton(review())); await frame()
      ensure(!query('.co-dialog'), 'With an outcome the window does not close')
      await backLeaves(() => !query('.co-pull-page'), 'Back no longer leaves the page once the window is closed')
    })
    await check('a merge from a repository’s list keeps its window over Back too, and says what GitHub refused', async clock => {
      await openMine(clock, { asksMobius: false })
      await openList()
      const merge = holding('/pulls/merge')
      await chooseAction(clock, 'Merge', () => listRow(7))
      await tap(review().querySelector('.co-rw-actions .co-btn-primary'))
      ensure(await within(clock, 10000, merge.sent) !== null, 'The merge was not sent')
      await triesToLeave()
      const stayed = windowOpen()
      merge.answer(refusal('GitHub still requires a review.'))
      await clock.advance(1000)
      ensure(stayed && windowOpen() && text(review()).includes('GitHub still requires a review.'), 'Nothing says that GitHub refused: ' + text(review()))
    })
    await check('with several PRs the window waits for every question Möbius asks, however long the owner reads one', async clock => {
      window.fixtureAssignees = [owner, 'teammate']
      await openMine(clock)
      pulls.forEach((pr, index) => moveOnGithub(pr.number, { ...structuredClone(unreviewed), updatedAt: at(index + 1) }))
      ensure(await within(clock, 40000, () => [7, 8].every(number => deskPills(number) === 'No reviewer')) !== null, 'The PRs said: ' + [7, 8].map(deskPills).join())
      await openList()
      for (const number of [7, 8]) await click(listRow(number).querySelector('input[type=checkbox]'))
      const before = calls.grants.length, questions = () => calls.grants.length - before
      const answers = [], hold = () => { window.holdOwnerGrant = new Promise(resolve => answers.push(resolve)) }
      hold()
      await askTeammate(clock, button(NAMES.requestReview, query('.co-pr-box-head')))
      ensure(await within(clock, 10000, () => questions() === 1) !== null, 'Möbius was not asked about the first PR')
      hold(); answers[0]()
      ensure(await within(clock, 10000, () => questions() === 2) !== null, 'Möbius was not asked about the second PR')
      await clock.advance(62000)
      window.mobius.nav.back(); await frame(); await frame()
      const waits = query('.co-dialog.is-bare:modal'), said = text(query('.co-dialog'))
      window.holdOwnerGrant = null; answers[1]()
      ensure(waits && !said.includes('No answer yet'), 'While Möbius asked, the app said: ' + (said || 'nothing, its window was gone'))
      ensure(await within(clock, 10000, () => text(review()).includes('Review requested')) !== null, 'The result shows nowhere: ' + text(review()))
      await closeSheet()
    })
    await check('a merge that is never answered says after a minute that nobody knows, lets the owner close it, and still shows an answer that comes late', async clock => {
      await openMine(clock)
      await openPage(clock, 7)
      const merge = holding('/pulls/merge')
      await chooseAction(clock, 'Merge', page)
      ensure(await within(clock, 10000, merge.sent) !== null, 'The merge was not sent')
      await clock.advance(58000)
      ensure(!button('Close', review()), 'The window let go before the minute was over')
      await clock.advance(3000)
      await captureShot('merge-no-answer')
      ensure(text(review()).includes('No answer yet. It may have happened') && !/failed|not merged|nothing changed/i.test(text(review())), 'The window said: ' + text(review()))
      await click(button('Close', review()))
      ensure(!query('.co-dialog') && badge() === 'Open', 'The window stayed, or the page claims an outcome: ' + badge())
      merge.answer(response({ state: 'merged', merge_sha: HEAD }))
      ensure(await within(clock, 2000, () => badge() === 'Merged') !== null, 'The late answer did not show: ' + badge())
    })
    await check('the window that starts a review stays while it starts and says why it did not', async clock => {
      await openMine(clock)
      await openPage(clock, 7)
      const start = holding('/review-runs')
      await chooseAction(clock, NAMES.review, page)
      const press = () => review()?.querySelector('.co-rw-actions .co-btn-primary')
      ensure(await within(clock, 10000, () => press() && !press().disabled) !== null, 'The review window did not get ready')
      await tap(press())
      ensure(await within(clock, 10000, start.sent) !== null, 'The start was not sent')
      await triesToLeave()
      const stayed = windowOpen()
      await clock.advance(61000)
      ensure(!stayed || button('Close', review()), 'A start that is not answered holds the owner')
      ensure(!stayed || text(review()).includes('No answer yet about the review of #7. It may have started'), 'The window said: ' + text(review()))
      start.answer(refusal('This version is already being reviewed.'))
      await clock.advance(1000)
      await captureShot('review-start-refused')
      ensure(stayed, 'The window closed while the review was starting')
      ensure(windowOpen() && text(review()).includes('This version is already being reviewed.'), 'Nothing says why it did not start: ' + text(review()))
    })
    await check('after a review start nobody answered, the next Review window opens and closes, says that one may have started, and does not offer to start it again', async clock => {
      await openMine(clock)
      await openPage(clock, 7)
      const start = holding('/review-runs'), press = () => review()?.querySelector('.co-rw-actions .co-btn-primary')
      const ready = async () => ensure(await within(clock, 10000, () => press() && !press().disabled) !== null, 'The review window did not get ready: ' + text(review()))
      await chooseAction(clock, NAMES.review, page)
      await ready()
      await tap(press())
      ensure(await within(clock, 10000, start.sent) !== null, 'The start was not sent')
      await clock.advance(61000)
      await click(button('Close', review()))
      await chooseAction(clock, NAMES.review, page)
      await clock.advance(3000)
      await captureShot('review-again-unanswered')
      ensure(text(review()).includes('No answer yet about the review of #7. It may have started') && press().disabled && text(press()) !== 'Starting…', 'The second window said: ' + text(review()))
      ensure(!cancelButton(review()).disabled, 'The second window cannot be closed')
      await tap(review().querySelector('h3')); await nativeEscape(); await frame()
      ensure(!query('.co-dialog'), 'Escape did not close the second window')
      await chooseAction(clock, NAMES.review, page)
      await clock.advance(1000)
      start.answer(refusal('This version is already being reviewed.'))
      await clock.advance(1000)
      ensure(review() && !text(review()).includes('already being reviewed') && !text(review()).includes('No answer yet'), 'The second window tells the end of the first: ' + text(review()))
      await ready()
      await click(cancelButton(review()))
      ensure(text(page()).includes('The review of #7 did not start: This version is already being reviewed.'), 'The page does not say that the first did not start')
    })
    await check('a review start nobody answered leaves the rest of a list to use: another row opens its Review window, which says why it does not start', async clock => {
      await openMine(clock)
      await openList()
      const start = holding('/review-runs'), press = () => review()?.querySelector('.co-rw-actions .co-btn-primary')
      await chooseAction(clock, NAMES.review, () => listRow(7))
      ensure(await within(clock, 10000, () => press() && !press().disabled) !== null, 'The review window did not get ready: ' + text(review()))
      await tap(press())
      ensure(await within(clock, 10000, start.sent) !== null, 'The start was not sent')
      await clock.advance(61000)
      await click(button('Close', review()))
      await chooseAction(clock, NAMES.review, () => listRow(8))
      await clock.advance(3000)
      ensure(text(review()).includes('No answer yet about the review of #7. It may have started') && press().disabled, 'The window of another row said: ' + text(review()))
      await click(cancelButton(review()))
      start.answer(refusal('This version is already being reviewed.'))
      await clock.advance(1000)
      ensure(text(query('main')).includes('The review of #7 did not start: This version is already being reviewed.'), 'The list does not say that it did not start')
    })
    await check('a PR the owner just sent is listed under Pull requests within two seconds, before the search names it, and does not come and go; a draft sent from here opens for review at once too', async clock => {
      const ready = { ...structuredClone(prepared), id: 'to-send', chat_id: 'fixture-chat', path: 'contributions/to-send.json', updated_at: '2026-10-20T10:00:00Z' }
      values.set('contributions/to-send.json', structuredClone(ready))
      window.deskRecords = [ready]
      const before = window.fetch
      window.fetch = async (url, options) => (String(url).includes('/review-status') ? response({ records: [{ id: 'to-send', state: 'ready' }] }) : before(url, options))
      await openMine(clock)
      window.fullAppSubmit = () => {
        const sent = { ...ready, status: 'draft', last_submit_push_sha: HEAD, last_submit_base_branch: 'main', number: 9, url: 'https://github.com/owner/project/pull/9', updated_at: '2026-10-20T11:00:00Z' }
        values.set('contributions/to-send.json', structuredClone(sent)); window.deskRecords = [sent]
        const made = pull(9, { isDraft: true, title: 'Reviewed local change', author: { login: owner }, headRefName: 'fix/fixture', updatedAt: at(1), mergeable: 'MERGEABLE', commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, reviewThreads: { nodes: [] }, ...structuredClone(unreviewed) })
        closedPulls.push(made) // an exact read finds it; the searches name it only later
        window.setTimeout(() => { closedPulls.pop(); pulls.unshift(made); window.githubInvolved = pulls.slice() }, SEARCH_LAG)
        return { record: sent, url: sent.url }
      }
      await openList()
      await click(tabOf('Prepared PRs'))
      ensure(await within(clock, 10000, () => query('.co-run-primary button')) !== null, 'Nothing offered to send it: ' + text(query('main')).slice(0, 600))
      await click(query('.co-run-primary button'))
      ensure(await within(clock, 5000, () => query('.co-run-approval-actions .co-btn-primary')) !== null, 'The send asked nothing')
      const from = calls.requests.length
      await click(query('.co-run-approval-actions .co-btn-primary'))
      ensure(await within(clock, 10000, () => button('Done')) !== null, 'The send did not end')
      await click(button('Done'))
      await openDesk()
      await openDeskView('Pull requests')
      ensure(await within(clock, 2000, () => deskRow(9)) !== null, 'Pull requests did not list it: ' + deskNumbers())
      ensure(fullReads(from, 9) === 1, 'It was read in full ' + fullReads(from, 9) + ' times')
      // This draft is opened through the app's own record of it.
      await openPage(clock, 9)
      lagging('/to-send/ready', { record: { ...window.deskRecords[0], status: 'open' } }, { isDraft: false, updatedAt: at(2) }, { number: 9 })
      await chooseAction(clock, NAMES.openForReview, page)
      ensure(await within(clock, 5000, () => button(NAMES.openForReview, review())) !== null, 'The app asked nothing before it opened its own draft: ' + text(review()))
      await click(button(NAMES.openForReview, review()))
      await confirmed(clock)
      await holds(clock, 10000, 'Open, Open, No reviewer', () => [badge(), text(deskRow(9).querySelector('.co-gh-state')), deskPills(9)].join(', '), 'The draft went through')
      await closeSheet()
      await back()
      await click(query('.co-toolbar-refresh'))
      await holds(clock, 40000, '9,7,8, 3', () => deskNumbers() + ', ' + mineCount(), 'Pull requests went through')
    })
    await check('a run opened from a chat that is older than the list of runs is followed while the list stays the same', async clock => {
      await openMine(clock)
      const run = { ...reviewed(7), id: 'older-than-the-list', state: 'reviewing', execution_state: 'running', can_stop: true }
      run.items[0].state = 'reviewing'
      window.oldRuns = new Map([[run.id, run]])
      window.dispatchEvent(new MessageEvent('message', { origin: window.location.origin, source: window.parent, data: { type: 'moebius:app-intent', intent: 'review-run:' + run.id, nonce: 'older-run' } }))
      const pane = () => query('[data-task="task:run:older-than-the-list"]')
      ensure(await within(clock, 10000, () => text(pane()).includes('Recorded status: Reviewing')) !== null, 'The run did not open: ' + text(query('main')).slice(0, 300))
      await clock.advance(20000)
      window.oldRuns.set(run.id, { ...run, state: 'complete', execution_state: 'completed', can_stop: false, items: [{ ...run.items[0], state: 'all_clear' }] })
      ensure(await within(clock, 11000, () => pane() && !text(pane()).includes('Recorded status: Reviewing')) !== null, 'The run on screen stayed as it was opened: ' + text(pane()))
    })
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 3000), forbidden: calls.forbidden }
  } finally {
    pulls.splice(0, pulls.length, ...original)
    closedPulls.splice(0, closedPulls.length, ...ended)
    reviewRuns.length = 0
    window.oldRuns = null
    Object.assign(window, { deskRecords: undefined, fullAppSubmit: null, fixtureAssignees: undefined })
    values.delete('contributions/to-send.json')
  }
}

// The whole app: a slow read of the review runs, begun before the owner starts a review on the PR page,
// answers with the list as it was (no review). It must never hide the review the owner just started.
window.runStaleAnswerChecks = async () => {
  const checks = []
  const reviewing = () => query('.co-frame[data-frame="reviewing"]')
  const settle = async () => { for (let turn = 0; turn < 6; turn++) await frame() }
  try {
    reviewRuns.length = 0
    await mountDeskApp()
    await until(() => [...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')), 'The Desk did not list the review request')
    await click([...document.querySelectorAll('.co-desk-row')].find(node => text(node).includes('Contribution 7')))
    await until(() => query('[aria-label="Choose an action for PR 7"]'), 'The PR page did not open')
    // Sync reads the runs; the answer is held on the way.
    window.holdRunsRead = true
    await click(query('.co-toolbar-refresh'))
    await until(() => !window.holdRunsRead, 'Sync never read the review runs')
    const releaseSlowRead = window.releaseRunsRead
    // The owner starts a review while that read is out.
    await click(query('[aria-label="Choose an action for PR 7"]'))
    await click([...document.querySelectorAll('[role=menuitem]')].find(node => text(node.querySelector('strong')) === 'Review'))
    await until(() => review(), 'Review window did not open')
    const start = () => [...review().querySelectorAll('button')].find(node => text(node).startsWith('Start'))
    await until(() => start() && !start().disabled, 'The review window never offered Start')
    await click(start())
    await until(reviewing, 'The PR page did not frame the review it started')
    // The slow read lands now, with no review in it. The read the start asked for waits behind it, held too.
    window.holdRunsRead = true
    releaseSlowRead()
    await until(() => !window.holdRunsRead, 'The read after the slow one never started')
    await settle()
    ensure(reviewing(), 'An older list of the runs hid the review the owner had just started')
    checks.push({ name: 'a read begun before the owner started a review never hides it when it lands', status: 'pass' })
    // Sync ends once the newer read lands and reloads the PR list, so the frame returns a moment later.
    window.releaseRunsRead()
    await until(reviewing, 'The review was lost once the newer read landed')
    ensure(calls.forbidden.length === 0, 'Unexpected runtime/transport: ' + JSON.stringify(calls.forbidden))
    return { status: 'pass', checks, forbidden: calls.forbidden }
  } catch (error) {
    return { status: 'fail', checks, error: error.stack, dom: text(query('main')).slice(0, 3000), forbidden: calls.forbidden }
  }
}
`
async function chromiumPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  for (const path of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome']) {
    if (existsSync(path)) return path
  }
  const directory = '/opt/agent-browser/browsers'
  if (existsSync(directory)) for (const name of (await readdir(directory)).sort().reverse()) {
    const path = join(directory, name, 'chrome')
    if (existsSync(path)) return path
  }
  throw new Error('No installed Chromium found; set CHROMIUM_PATH. This test never installs a browser.')
}

function cdp(browser) {
  let serial = 0, buffer = ''
  const pending = new Map(), events = [], listeners = new Set()
  browser.stdio[4].on('data', chunk => {
    buffer += chunk.toString()
    let end
    while ((end = buffer.indexOf('\0')) !== -1) {
      const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1)
      if (message.id) {
        const entry = pending.get(message.id)
        if (!entry) continue
        pending.delete(message.id); clearTimeout(entry.timer)
        message.error ? entry.reject(new Error(JSON.stringify(message.error))) : entry.resolve(message.result)
      } else { events.push(message); for (const listener of listeners) listener(message) }
    }
  })
  return { events, onEvent(listener) { listeners.add(listener); return () => listeners.delete(listener) }, send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++serial
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timed out: ' + method)) }, 300000)
      pending.set(id, { resolve, reject, timer })
      browser.stdio[3].write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0')
    })
  } }
}

const shotsFolder = process.env.WORKSPACE_BROWSER_SHOTS || ''
async function captureShots(protocol, sessionId, viewportName) {
  await protocol.send('Runtime.addBinding', { name: 'workspaceShot' }, sessionId)
  return protocol.onEvent(event => {
    if (event.sessionId !== sessionId || event.method !== 'Runtime.bindingCalled' || event.params.name !== 'workspaceShot') return
    void (async () => {
      const { data } = await protocol.send('Page.captureScreenshot', { format: 'png' }, sessionId)
      await writeFile(join(shotsFolder, `${event.params.payload}-${viewportName}.png`), Buffer.from(data, 'base64'))
      await protocol.send('Runtime.evaluate', { expression: 'window.finishShot()' }, sessionId)
    })()
  })
}

// One headless Chromium per kind of input. Headless has no pointing device, so no hover or pointer media query would ever match; the desktop
// viewports get a mouse (the platform's capture wrapper does the same), 'touch' and 'finger' a finger (a coarse pointer that does not hover,
// as a tablet or a phone reports, so (any-pointer: coarse) rules are exercised), and the phone keeps none, as the suite always had it.
const POINTERS = { mouse: 'primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
  finger: 'primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2',
  both: 'primaryHoverType=2,availableHoverTypes=3,primaryPointerType=4,availablePointerTypes=6' }
async function launchBrowser(input, temporary) {
  const browser = spawn(await chromiumPath(), ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps', '--disable-extensions',
    '--no-first-run', '--no-default-browser-check', '--host-resolver-rules=MAP * ~NOTFOUND',
    ...(POINTERS[input] ? ['--blink-settings=' + POINTERS[input]] : []),
    '--remote-debugging-pipe', '--user-data-dir=' + join(temporary, 'profile-' + input), 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] })
  browser.stderr.resume()
  return { browser, protocol: cdp(browser) }
}

async function main() {
  if (!frontendModules) throw new Error('MOBIUS_FRONTEND_NODE_MODULES is required')
  const require = createRequire(join(frontendModules, 'package.json'))
  const { rolldown } = await import(pathToFileURL(require.resolve('rolldown')).href)
  const build = await rolldown({ input: ENTRY, platform: 'browser', tsconfig: false,
    transform: { jsx: 'react-jsx', define: { 'process.env.NODE_ENV': JSON.stringify('production') } },
    resolve: { modules: [frontendModules, 'node_modules'] },
    plugins: [{ name: 'workspace-browser-fixture',
      resolveId(id, importer) { if (id === ENTRY) return id; if (importer === ENTRY && id.startsWith('.')) return join(root, id) },
      load(id) { if (id === ENTRY) return { code: fixture, moduleType: 'jsx' } },
    }],
  })
  const { output } = await build.generate({ format: 'iife' })
  await build.close()
  const temporary = await mkdtemp(join(tmpdir(), 'contribute-workspace-browser-'))
  const browsers = {}
  try {
    const page = join(temporary, 'fixture.html')
    await writeFile(page, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'">' +
      '<style>:root{--bg:#fff;--surface:#f5f5f5;--surface-2:#eee;--text:#222;--muted:#666;--border:#ddd;--accent:#2454cc;--accent-dim:#eef;--font:Arial;--green:#059669;--green-text:#046c4e;--danger:#ef4444;--danger-text:#c42341;--warning:#8f5a00;--warning-text:#8f5a00}html,body,#root{height:100%;margin:0}</style>' +
      '</head><body><div id="root"></div><script>window.workspaceShotOnly = ' + JSON.stringify((process.env.WORKSPACE_BROWSER_SHOTS_ONLY || '').split(',').filter(Boolean)) + ';\n' + output[0].code.replace(/<\/script/gi, '<\\/script') + '</script></body></html>')
    const reports = []
    // Each scenario gets a fresh page, so the whole-app Desk scenario never inherits the project fixture's state.
    // WORKSPACE_BROWSER_ONLY=runDeskFrameChecks runs one scenario.
    const scenarios = process.env.WORKSPACE_BROWSER_ONLY ? [process.env.WORKSPACE_BROWSER_ONLY] : ['runPullBackPosition', 'runFailedChecksShortcut', 'runPullIntentChecks', 'runWorkspaceChecks', 'runPopupFitChecks', 'runBulkReviewWindowChecks', 'runPostWindowChecks', 'runDeskFrameChecks', 'runDeskListChecks', 'runPullReadingChecks', 'runReviewRequestChecks', 'runSyncNoteChecks', 'runInstantOpenChecks', 'runRepositoryListChecks', 'runListCadenceChecks', 'runShortRunsChecks', 'runEarlierVerdictChecks', 'runReviewHelperWaitChecks', 'runRespondAnswerChecks', 'runRespondResultChecks', 'runRespondPostOffChecks', 'runRespondAgainChecks', 'runRespondChoicesChecks', 'runHandBackChoicesChecks', 'runStoppedCardChecks', 'runAskApprovalChecks', 'runFollowChecks', 'runRequestReviewChecks', 'runRequestReviewListChecks', 'runRepositoryPickerChecks', 'runTapBoxChecks', 'runSettingsSavingChecks', 'runSyncChecks', 'runSharedStateChecks', 'runSyncLineChecks', 'runRepositoryLinkChecks', 'runStaleAnswerChecks', 'runProjectScreenChecks', 'runRepositoryGroupChecks', 'runLifecycleViewsChecks', 'runHeldRecordChecks', 'runInboxSendChecks', 'runDensityChecks']
    // 'wide' (a 2560 screen) runs only when asked for with WORKSPACE_BROWSER_VIEWPORT=wide: the PR page's width is shown there.
    // Each viewport says its input: a mouse (the platform's capture wrapper gives its screenshots one) or a finger. The suite's own run is the desktop
    // with a mouse and the phone without; 'narrow' is a tiled pane (600px) with a mouse, 'touch' a wide screen with a finger (an iPad in landscape)
    // and 'finger' the phone with a finger, so a button's 44px tap on a coarse pointer is proved on a phone too; these run only the scenarios
    // that read the input and the width, as the others say nothing more there. 'laptop' has a mouse and a touch screen: icons show no word, yet are tapped.
    const viewports = [{ name: 'desktop', width: 1280, height: 900, input: 'mouse' }, { name: 'phone', width: 390, height: 844, input: 'none' },
      { name: 'narrow', width: 600, height: 900, input: 'mouse', only: ['runDensityChecks', 'runDeskListChecks', 'runTapBoxChecks'] },
      { name: 'touch', width: 1280, height: 900, input: 'finger', only: ['runDensityChecks', 'runDeskListChecks', 'runTapBoxChecks'] },
      { name: 'laptop', width: 1280, height: 900, input: 'both', only: ['runTapBoxChecks'] },
      { name: 'finger', width: 390, height: 844, input: 'finger', only: ['runDensityChecks', 'runDeskListChecks', 'runTapBoxChecks'] },
      { name: 'wide', width: 2560, height: 1300, input: 'mouse' }].filter(size => process.env.WORKSPACE_BROWSER_VIEWPORT ? size.name === process.env.WORKSPACE_BROWSER_VIEWPORT : size.name !== 'wide')
    for (const [viewport, scenario] of viewports.flatMap(size => scenarios.filter(name => !size.only || size.only.includes(name)).map(name => [size, name]))) {
      const { protocol } = browsers[viewport.input] ??= await launchBrowser(viewport.input, temporary)
      const { targetId } = await protocol.send('Target.createTarget', { url: 'about:blank' })
      const { sessionId } = await protocol.send('Target.attachToTarget', { targetId, flatten: true })
      const inputErrors = []
      const unsubscribeInput = protocol.onEvent(event => {
        if (event.sessionId !== sessionId || event.method !== 'Runtime.bindingCalled' || event.params.name !== 'workspaceNativeKey') return
        void (async () => {
          let error = ''
          try {
            const input = JSON.parse(event.params.payload)
            if (input.code === 'Tap') {
              for (const type of ['mousePressed', 'mouseReleased']) await protocol.send('Input.dispatchMouseEvent', {
                type, x: input.x, y: input.y, button: 'left', clickCount: 1,
              }, sessionId)
            } else {
              if (!['Space', 'Escape', 'Tab'].includes(input.code)) throw new Error('Unknown native input request')
              for (const type of ['keyDown', 'keyUp']) await protocol.send('Input.dispatchKeyEvent', {
                type, key: input.key, code: input.code, windowsVirtualKeyCode: input.keyCode, nativeVirtualKeyCode: input.keyCode,
              }, sessionId)
            }
          } catch (failure) { error = failure.message }
          await protocol.send('Runtime.evaluate', { expression: `window.finishNativeKey(${JSON.stringify(error)})` }, sessionId)
        })().catch(error => inputErrors.push(error.message))
      })
      await protocol.send('Runtime.enable', {}, sessionId)
      await protocol.send('Runtime.addBinding', { name: 'workspaceNativeKey' }, sessionId)
      // WORKSPACE_BROWSER_SHOTS=<folder> saves a PNG wherever a scenario calls captureShot(name): the PR's before and after pictures.
      const unsubscribeShots = shotsFolder ? await captureShots(protocol, sessionId, viewport.name) : () => {}
      await protocol.send('Network.enable', {}, sessionId)
      await protocol.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*'] }, sessionId)
      await protocol.send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.width < 600 }, sessionId)
      await protocol.send('Page.enable', {}, sessionId)
      await protocol.send('Page.navigate', { url: pathToFileURL(page).href }, sessionId)
      const evaluated = await protocol.send('Runtime.evaluate', { expression: `new Promise((resolve, reject) => {
        const deadline = Date.now() + 5000;
        function ready() { if (window[${JSON.stringify(scenario)}]) window[${JSON.stringify(scenario)}]().then(resolve, reject);
          else if (Date.now() > deadline) reject(new Error('Fixture did not load'));
          else setTimeout(ready, 20); }
        ready();
      })`, awaitPromise: true, returnByValue: true }, sessionId)
      const report = evaluated.result?.value || { status: 'fail', error: evaluated.exceptionDetails || evaluated }
      unsubscribeInput()
      unsubscribeShots()
      if (inputErrors.length) { report.status = 'fail'; report.nativeInputErrors = inputErrors }
      const network = protocol.events.filter(event => event.sessionId === sessionId && event.method === 'Network.requestWillBeSent'
        && !/^(file|data):/.test(event.params.request.url)).map(event => event.params.request.url)
      if (network.length) { report.status = 'fail'; report.unexpectedNetwork = network }
      reports.push({ viewport, scenario, ...report })
      await protocol.send('Target.closeTarget', { targetId })
    }
    const passed = reports.every(report => report.status === 'pass')
    console.log(JSON.stringify({ status: passed ? 'pass' : 'fail', reports }, null, 2))
    if (!passed) process.exitCode = 1
    for (const { protocol } of Object.values(browsers)) await protocol.send('Browser.close')
  } finally {
    for (const { browser } of Object.values(browsers)) if (browser.exitCode === null && browser.signalCode === null) {
      // Browser.close owns graceful shutdown, including profile writers. Do
      // not interrupt that shutdown and race its child processes during rm.
      await new Promise(resolve => {
        const timer = setTimeout(() => browser.kill('SIGKILL'), 3000)
        browser.once('exit', () => { clearTimeout(timer); resolve() })
      })
    }
    await rm(temporary, { recursive: true, force: true })
  }
}
main().catch(error => { console.error(JSON.stringify({ status: 'fail', error: error.stack })); process.exitCode = 1 })
