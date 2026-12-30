import test from 'node:test'
import assert from 'node:assert/strict'
import { chatBlockTarget } from '../intents.js'
import { jobChatId, pullConversations, recordsForPull, workingChatId } from '../provenance.js'
import { createPullStore } from '../pull-store.js'
import { emptyPullView, invalidatedSelection, isOpenPull, observePulls, pullsInView } from '../pull-view.js'
import { receiptChange } from '../receipt-change.js'

const pr = (number, extra = {}) => ({ number, title: `PR ${number}`, headRefOid: 'a', baseRefOid: 'b', baseRefName: 'main',
  repository: { nameWithOwner: 'owner/repo' }, assignees: { nodes: [] }, ...extra })

test('a review-run link names one run and starts nothing', () => {
  assert.deepEqual(chatBlockTarget('review-run:run-12345678'), { kind: 'run', id: 'run-12345678' })
  for (const intent of ['review-run:short', 'review-run:../run-12345678', 'chat-review-run:run-12345678', `review-run:${'r'.repeat(65)}`]) {
    assert.equal(chatBlockTarget(intent), null, intent)
  }
})

test('chat PR links resolve only exact, bounded PR identities', () => {
  assert.deepEqual(chatBlockTarget('pull-request:owner/repo#7'), { kind: 'pull', repo: 'owner/repo', number: 7 })
  for (const intent of ['pull-request:../repo#7', 'pull-request:owner/..#7', 'pull-request:owner/repo#0',
    'pull-request:owner/repo#07', 'pull-request:owner/repo/x#7', 'pull-request:owner/repo#7 ', `pull-request:${'o'.repeat(101)}/repo#7`,
    'pull-request:owner/repo#12345678901', 'chat-pull:owner/repo#7', 'chat-review-run:run-1', 'review_fix_merge:owner/repo#7', null]) {
    assert.equal(chatBlockTarget(intent), null, String(intent))
  }
})

test('a notification-safe PR link opens the same exact PR identity', () => {
  assert.deepEqual(chatBlockTarget('pr:mobius-os:mobius:2041'), { kind: 'pull', repo: 'mobius-os/mobius', number: 2041 })
  for (const intent of ['pr:..:repo:7', 'pr:owner:..:7', 'pr:owner:repo:0', 'pr:owner:repo:07', 'pr:owner:repo',
    'pr:owner:repo:7:x', 'pr:owner/repo:7', `pr:${'o'.repeat(101)}:repo:7`, 'pr:owner:repo:12345678901']) {
    assert.equal(chatBlockTarget(intent), null, intent)
  }
})

// "Have my agent review" in a review-request notification (news_alerts.py): the PR, with the agent review window open on it.
test('a pr-review link opens that exact PR on the agent review window, and starts nothing by itself', async () => {
  assert.deepEqual(chatBlockTarget('pr-review:mobius-os:mobius:2041'), { kind: 'pull', repo: 'mobius-os/mobius', number: 2041, job: 'review' })
  assert.equal(chatBlockTarget('pr:mobius-os:mobius:2041').job, undefined, 'a plain link only opens the PR')
  for (const intent of ['pr-review:..:repo:7', 'pr-review:owner:repo:0', 'pr-review:owner:repo', 'pr-review:owner/repo:7', 'pr-reviews:owner:repo:7', 'pr-review:owner:repo:7:x']) {
    assert.equal(chatBlockTarget(intent), null, intent)
  }
  const { readFileSync } = await import('node:fs')
  const app = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8')
  assert.match(app, /setPullPage\(\{ key: project\?\.key \|\| external\.key, project: external, repo: target\.repo, number: target\.number, tab: 'conversation', intent: target\.job \|\| '', nonce \}\)/)
  // The page runs its intent once, through the same choice as its Actions menu: the review window, where the owner presses Start.
  assert.match(readFileSync(new URL('../ui/PullRequests.jsx', import.meta.url), 'utf8'), /<RunOnce ready=\{!!detailPr && \(!!capabilities \|\| !YOUR_INTENTS\.has\(focusPull\.intent\)\)\} nonce=\{focusPull\.nonce\} run=\{\(\) => choose\(\[detailPr\], focusPull\.intent, prKey\(detailPr\)\)\} \/>/)
})

test('a link to one piece of work opens that work: its PR page, or the page of what is not on GitHub yet, also when it updates a PR; only work with neither opens its repository', async () => {
  const { readFileSync } = await import('node:fs')
  const app = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8')
  const routed = app.slice(app.indexOf('routedFocusRef.current = reviewFocus.nonce'))
  assert.match(routed, /^routedFocusRef\.current = reviewFocus\.nonce[\s\S]{0,600}const pr = focusedRecord && focusedRecord\.status !== 'prepared' && recordPull\(focusedRecord\)\s*if \(pr \? openPullPage\(project, pr\) : item && openRecordPage\(project, item\)\) return consumeReviewFocus\(reviewFocus\.nonce\)\s*setProjectFocus\(\{ key: focusedProjectKey, nonce: reviewFocus\.nonce \}\)/)
})

test('provenance names one link per conversation for the exact repository and PR', () => {
  const records = [
    { repo: 'owner/repo', number: 7, chat_id: 'source-1', chat_title: 'Fix login', chat_ids: ['source-1', 'source-2'],
      quality_review: { chat_id: 'review-1' }, autopilot: { chat_id: 'fix-1', rounds: [{ chat_id: 'fix-1' }] } },
    { repo: 'other/repo', number: 7, chat_id: 'wrong-repo' },
    { plan: { repo: 'OWNER/REPO' }, number: 8, chat_id: 'wrong-number' },
  ]
  assert.equal(recordsForPull(records, pr(7)).length, 1)
  const runs = [{ chat_id: 'run-1', items: [{ repo: 'Owner/Repo', number: 7 }] }, { chat_id: 'source-1', items: [{ repo: 'owner/repo', number: 7 }] },
    { chat_id: 'run-other', items: [{ repo: 'other/repo', number: 7 }] }]
  const links = pullConversations(records, runs, pr(7))
  assert.deepEqual(links.map(link => [link.chat_id, link.role]), [['source-1', 'source'], ['source-2', 'source'], ['review-1', 'review'], ['fix-1', 'fix'], ['run-1', 'review']])
  assert.equal(links[0].title, 'Fix login')
  assert.equal(links[1].title, 'Source conversation')
  assert.deepEqual(pullConversations([{ repo: 'owner/repo', number: 7, chat_id: 'bad id!' }], [], pr(7)), [])
})

test('a live Respond conversation is one of the PR’s conversations, for that exact repository and PR only', () => {
  const chats = [{ repo: 'owner/repo', number: 7, state: 'needs_answer', chat_id: 'respond-1' }, { repo: 'owner/repo', number: 8, state: 'running', chat_id: 'other-pr' },
    { repo: 'other/repo', number: 7, state: 'running', chat_id: 'other-repo' }]
  const links = pullConversations([], [], pr(7), chats)
  assert.deepEqual(links.map(link => [link.chat_id, link.role]), [['respond-1', 'respond']])
  assert.equal(links[0].title, 'Respond conversation')
  assert.deepEqual(pullConversations([], [], pr(7), []), [])
  // One link per conversation: the same chat is never listed twice.
  assert.equal(pullConversations([{ repo: 'owner/repo', number: 7, chat_id: 'respond-1' }], [], pr(7), chats).length, 1)
})

test('the working chat is the job’s own conversation, and only while an agent works', () => {
  const links = [{ chat_id: 'source-1', role: 'source' }, { chat_id: 'respond-1', role: 'respond' }]
  const run = { chat_id: 'run-1' }
  assert.equal(workingChatId({ state: 'working', jobKind: 'review' }, run, links), 'run-1')
  assert.equal(workingChatId({ state: 'working', jobKind: 'respond' }, run, links), 'respond-1', 'a Respond job is its conversation, not an older run')
  assert.equal(workingChatId({ state: 'working', jobKind: 'respond' }, null, []), '', 'a job whose conversation is not listed yet offers no chat')
  assert.equal(workingChatId({ state: 'needs_answer', jobKind: 'review' }, run, links), '', 'a job that asks is not at work: the chats menu does not mark it')
  assert.equal(workingChatId(null, run, links), '')
  // The job's conversation is also known while it waits on your answer: that is where the question is answered.
  assert.equal(jobChatId({ state: 'needs_answer', jobKind: 'review' }, run, links), 'run-1')
  assert.equal(jobChatId({ state: 'needs_answer', jobKind: 'respond' }, run, links), 'respond-1')
  assert.equal(jobChatId({ state: 'working', jobKind: 'review' }, run, links), 'run-1')
  assert.equal(jobChatId({ state: 'reviewer.to_review' }, run, links), '')
  assert.equal(workingChatId({ state: 'working', jobKind: 'review' }, { chat_id: 'bad id!' }, links), '')
})

// A list as its readers fill it: each read takes its number when it is asked, answers into the one copy of each PR, and the view shows that.
const reader = () => {
  const store = createPullStore()
  let view = emptyPullView()
  const show = showing => { view = observePulls(view, store, showing); return view }
  return {
    store, view: () => view, issue: () => store.issue(),
    observe: (pulls, issued, showing) => { store.take(pulls, issued); return show(showing) },
    assign: (keys, login) => { keys.forEach(key => store.settle(key, pull => receiptChange(pull, { state: 'assigned', login }))); return show() },
  }
}

test('newest-issued read owns a PR regardless of reader or completion order', () => {
  const list = reader()
  const [first, second, third, fourth] = [list.issue(), list.issue(), list.issue(), list.issue()]
  // A list read issued first completes after a newer exact read.
  list.observe([pr(7, { title: 'exact, newer' })], second, { inventory: [], pinned: 'owner/repo#7' })
  list.observe([pr(7, { title: 'list, older' }), pr(8)], first, { inventory: ['owner/repo#7', 'owner/repo#8'], pinned: 'owner/repo#7' })
  assert.deepEqual(pullsInView(list.view()).map(item => item.title), ['exact, newer', 'PR 8'])
  // A late exact read for an older navigation never replaces a newer list row.
  list.observe([pr(7, { title: 'list, newest' })], fourth, { inventory: ['owner/repo#7', 'owner/repo#8'] })
  list.observe([pr(7, { title: 'late exact' })], third)
  assert.equal(pullsInView(list.view())[0].title, 'list, newest')
})

test('a pinned destination stays visible only while pinned and keeps list order', () => {
  const list = reader()
  list.observe([pr(7), pr(8)], list.issue(), { inventory: ['owner/repo#7', 'owner/repo#8'] })
  list.observe([pr(11, { state: 'CLOSED' })], list.issue(), { pinned: 'owner/repo#11' })
  assert.deepEqual(pullsInView(list.view(), 'owner/repo#11').map(item => item.number), [7, 8, 11])
  assert.deepEqual(pullsInView(list.view()).map(item => item.number), [7, 8])
  // Once released, the next observation drops it entirely.
  list.observe([pr(7), pr(8)], list.issue(), { inventory: ['owner/repo#7', 'owner/repo#8'] })
  assert.equal(list.view().rows.has('owner/repo#11'), false)
  assert.equal(isOpenPull(pr(11, { state: 'CLOSED' })), false)
  assert.equal(isOpenPull(pr(11, { state: 'MERGED' })), false)
  assert.equal(isOpenPull(pr(7)), true)
})

test('an assignment survives reads that do not know of it and yields to GitHub’s newer word', () => {
  const list = reader(), inventory = ['owner/repo#7'], at = updatedAt => ({ updatedAt })
  list.observe([pr(7, at('2026-11-12T08:00:00Z'))], list.issue(), { inventory })
  // Read issued before the assignment, completing after it.
  const staleIssued = list.issue()
  list.assign(['owner/repo#7', 'owner/repo#99'], 'teammate')
  assert.equal(list.view().rows.has('owner/repo#99'), false)
  list.observe([pr(7, { title: 'older read', ...at('2026-11-12T08:00:00Z') })], staleIssued, { inventory })
  assert.deepEqual(pullsInView(list.view())[0].assignees.nodes.map(user => user.login), ['teammate'])
  assert.equal(pullsInView(list.view())[0].title, 'older read')
  // A read issued after it can still be answered from a copy of GitHub's that has not heard of the assignment.
  list.observe([pr(7, at('2026-11-12T08:00:00Z'))], list.issue(), { inventory })
  assert.deepEqual(pullsInView(list.view())[0].assignees.nodes.map(user => user.login), ['teammate'])
  // An answer updated since is authoritative, even if empty.
  list.observe([pr(7, at('2026-11-12T09:00:00Z'))], list.issue(), { inventory })
  assert.deepEqual(pullsInView(list.view())[0].assignees.nodes, [])
})

test('selection drops only PRs whose exact version changed, closed or left', () => {
  const before = [pr(7), pr(8), pr(9)]
  const after = [pr(7), pr(8, { headRefOid: 'new' }), pr(10)]
  assert.deepEqual(invalidatedSelection(new Set(['owner/repo#7', 'owner/repo#8', 'owner/repo#9']), before, after), ['owner/repo#8', 'owner/repo#9'])
  assert.deepEqual(invalidatedSelection(new Set(['owner/repo#7']), before, [pr(7, { state: 'CLOSED' })]), ['owner/repo#7'])
  assert.deepEqual(invalidatedSelection(new Set(['owner/repo#7']), before, [pr(7, { title: 'renamed' })]), [])
})
