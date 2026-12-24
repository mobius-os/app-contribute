// What the owner's confirmed action changes on the shared copy of a PR (receipt-change.js), and that the next step it leads to is the
// one GitHub's own answer leads to a moment later: a screen that shows the action at once must not have to correct itself.
import assert from 'node:assert/strict'
import test from 'node:test'
import { mergePull, postFindings, pullAction, requestReviewMany } from '../collaboration.js'
import { reviewRequested } from '../actions-menu.js'
import { standingFor } from '../pr-standing.js'
import { receiptChange } from '../receipt-change.js'
import { createPullStore } from '../pull-store.js'

const HEAD = 'b'.repeat(40), OLD = 'a'.repeat(40)
const BEFORE = '2026-12-01T10:00:00Z', AFTER = '2026-12-01T10:05:00Z'
const review = (state, login, oid = HEAD) => ({ state, author: { login, __typename: 'User' }, commit: { oid } })
const nodes = list => ({ pageInfo: { hasNextPage: false }, nodes: list })
// A PR as api.js PR_FIELDS answers it; the owner of the app is `me`.
const pull = (extra = {}) => ({
  number: 7, title: 'Change', state: 'OPEN', isDraft: false, updatedAt: BEFORE, headRefOid: HEAD, baseRefName: 'main', author: { login: 'me' },
  repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' }, assignees: { nodes: [] }, comments: { totalCount: 2, nodes: [] }, reviews: { totalCount: 1 },
  reviewRequests: { totalCount: 0 }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, reviewDecision: null, mergeable: 'MERGEABLE', mergeQueueEntry: null,
  latestOpinionatedReviews: nodes([]), latestReviews: nodes([]), viewerLatestReview: null, reviewThreads: { nodes: [] }, ...extra,
})
const theirs = extra => pull({ author: { login: 'someone-else' }, ...extra })
const after = (pr, receipt) => ({ ...pr, ...receiptChange(pr, receipt) })
const standing = (pr, facts = {}) => standingFor({ pr, login: 'me', ...facts })
const said = (pr, facts) => { const { state, turn, label, headline, next } = standing(pr, facts); return { state, turn, label, headline, next } }
const approved = { latestOpinionatedReviews: nodes([review('APPROVED', 'teammate')]), latestReviews: nodes([review('APPROVED', 'teammate')]), reviewDecision: 'APPROVED' }

test('each receipt changes only the fields it proves', () => {
  const pr = pull()
  assert.deepEqual(receiptChange(pr, { state: 'merged' }), { state: 'MERGED' })
  assert.deepEqual(receiptChange(pr, { state: 'closed' }), { state: 'CLOSED' })
  assert.deepEqual(receiptChange(pr, { state: 'draft' }), { isDraft: true })
  assert.deepEqual(receiptChange(pull({ isDraft: true }), { state: 'ready' }), { isDraft: false })
  assert.deepEqual(Object.keys(receiptChange(pr, { state: 'queued' })), ['mergeQueueEntry'])
  assert.deepEqual(receiptChange(pr, { state: 'requested', people: ['ana', 'ben'] }), { reviewRequests: { totalCount: 2 } })
  assert.deepEqual(receiptChange(pr, { state: 'assigned', login: 'ana' }), { assignees: { nodes: [{ login: 'ana' }] } })
  assert.deepEqual(receiptChange(theirs(), { state: 'posted', event: 'APPROVE', head: HEAD }), { viewerLatestReview: { state: 'APPROVED', commit: { oid: HEAD } }, reviews: { totalCount: 2 } })
  assert.deepEqual(pr, pull(), 'the PR handed in is not edited')
})

test('a copy that already says so is left as it is, so GitHub’s own answer is never changed twice', () => {
  const says = [
    [pull({ state: 'MERGED' }), { state: 'merged' }],
    [pull({ state: 'CLOSED' }), { state: 'closed' }],
    [pull({ isDraft: true }), { state: 'draft' }],
    [pull({ isDraft: false }), { state: 'ready' }],
    [pull({ mergeQueueEntry: { id: 'MQE_1' } }), { state: 'queued' }],
    [pull({ reviewRequests: { totalCount: 3 } }), { state: 'requested', people: ['ana', 'ben'] }],
    [pull({ assignees: { nodes: [{ login: 'Ana' }] } }), { state: 'assigned', login: 'ana' }],
    [theirs({ viewerLatestReview: { state: 'APPROVED', commit: { oid: HEAD }, sameWork: true } }), { state: 'posted', event: 'APPROVE', head: HEAD }],
  ]
  for (const [pr, receipt] of says) assert.equal(receiptChange(pr, receipt), null, receipt.state)
  for (const receipt of [{ state: 'queued' }, { state: 'requested', people: ['ana'] }, { state: 'assigned', login: 'ana' }, { state: 'posted', event: 'COMMENT', head: HEAD }]) {
    assert.equal(receiptChange(after(pull(), receipt), receipt), null, `${receipt.state}, applied again`)
  }
})

test('a PR that is over stands above every receipt but a merge', () => {
  const over = pull({ state: 'MERGED', isDraft: false })
  for (const receipt of [{ state: 'closed' }, { state: 'draft' }, { state: 'queued' }, { state: 'requested', people: ['ana'] }, { state: 'assigned', login: 'ana' }]) {
    assert.equal(receiptChange(over, receipt), null, receipt.state)
  }
  assert.deepEqual(receiptChange(pull({ state: 'CLOSED' }), { state: 'merged' }), { state: 'MERGED' })
})

test('assigning keeps whoever was assigned, and a review asked again of someone counts them once', () => {
  assert.deepEqual(after(pull({ assignees: { nodes: [{ login: 'ben' }] } }), { state: 'assigned', login: 'ana' }).assignees.nodes.map(user => user.login), ['ben', 'ana'])
  assert.deepEqual(after(pull({ reviewRequests: { totalCount: 1 } }), { state: 'requested', people: ['ana'] }).reviewRequests, { totalCount: 1 })
})

test('a row with its titles only learns of no review count it never had', () => {
  const { reviews, ...titles } = theirs({ titlesOnly: true })
  assert.deepEqual(Object.keys(receiptChange(titles, { state: 'posted', event: 'COMMENT', head: HEAD })), ['viewerLatestReview'])
})

// ---- The next step: what the receipt leads to is what GitHub's answer leads to.
const settledSame = (name, before, receipt, github, facts = {}) => {
  const shown = said(after(before, receipt), facts)
  assert.notDeepEqual(shown, said(before, facts.before || facts), `${name}: the step changes at once`)
  assert.deepEqual(shown, said({ ...before, ...github, updatedAt: AFTER }, facts), `${name}: GitHub’s answer changes nothing more`)
  return shown
}

test('merged and closed: the PR is over, and nothing may be done to it any more', () => {
  const ready = pull(approved)
  assert.equal(said(ready).next, 'merge')
  assert.equal(settledSame('merged', ready, { state: 'merged' }, { state: 'MERGED' }).state, 'merged')
  assert.equal(settledSame('closed', ready, { state: 'closed' }, { state: 'CLOSED' }).state, 'closed')
  for (const state of ['merged', 'closed']) {
    assert.deepEqual(standing(after(ready, { state })).actions.filter(action => action.enabled && action.id !== 'retry').map(action => action.id), [], state)
  }
})

test('in the merge queue: nobody’s step but GitHub’s, and Merge is off', () => {
  const shown = settledSame('queued', pull(approved), { state: 'queued' }, { mergeQueueEntry: { id: 'MQE_1' } })
  assert.equal(shown.state, 'in_merge_queue')
  assert.equal(standing(after(pull(approved), { state: 'queued' })).actions.find(action => action.id === 'merge').enabled, false)
})

test('opened for review and back to draft: the step is that of an open PR, or of a draft', () => {
  const draft = pull({ isDraft: true })
  assert.equal(settledSame('ready', draft, { state: 'ready' }, { isDraft: false }).label, 'Nobody asked yet')
  assert.equal(settledSame('ready, checks failing', pull({ isDraft: true, mergeable: 'CONFLICTING' }), { state: 'ready' }, { isDraft: false }).next, 'respond')
  assert.equal(settledSame('ready, approved before', pull({ ...approved, isDraft: true }), { state: 'ready' }, { isDraft: false }).next, 'merge')
  assert.equal(settledSame('draft', pull(approved), { state: 'draft' }, { isDraft: true }).next, 'check_my_pr')
})

test('a review asked for the first time: the PR waits on its reviewers, and its row no longer offers to ask', () => {
  const before = pull(), receipt = { state: 'requested', people: ['ana', 'ben'] }
  assert.equal(said(before).label, 'Nobody asked yet')
  assert.equal(settledSame('requested', before, receipt, { reviewRequests: { totalCount: 2 } }).headline, 'Your PR · waiting on reviewers')
  assert.deepEqual([reviewRequested(before), reviewRequested(after(before, receipt))], [false, true])
})

test('a review asked again leaves the step GitHub’s answer leaves: it waits on that reviewer still', () => {
  const before = pull({ latestOpinionatedReviews: nodes([review('CHANGES_REQUESTED', 'ana', OLD)]), latestReviews: nodes([review('CHANGES_REQUESTED', 'ana', OLD)]) })
  assert.equal(said(before).state, 'author.waiting_rereview')
  assert.deepEqual(said(after(before, { state: 'requested', people: ['ana'] })), said({ ...before, reviewRequests: { totalCount: 1 } }))
})

test('a posted verdict: the step moves on with the PR, and stays with the run that posted it', () => {
  const run = proposal => [{ id: 'r', created_at: '2026-12-01T09:00:00Z', state: 'complete', execution_state: 'completed', items: [{ repo: 'team/repo', number: 7, head_sha: HEAD, base_ref: 'main', state: 'needs_you', verdict_proposal: proposal }] }]
  for (const [event, state, expected] of [['APPROVE', 'APPROVED', 'reviewer.mergeable'], ['REQUEST_CHANGES', 'CHANGES_REQUESTED', 'reviewer.waiting_author'], ['COMMENT', 'COMMENTED', 'reviewer.reviewed']]) {
    const receipt = { state: 'posted', event, head: HEAD }
    // GitHub's lists of opinions leave plain comments out.
    const opinions = state === 'COMMENTED' ? [] : [review(state, 'me')]
    const github = { viewerLatestReview: { state, commit: { oid: HEAD } }, latestOpinionatedReviews: nodes(opinions), latestReviews: nodes([review(state, 'me')]), reviews: { totalCount: 2 } }
    const shown = settledSame(event, theirs(), receipt, github, { runs: run({ state: 'posted', event, head_sha: HEAD }), before: { runs: run({ state: 'proposed', event, head_sha: HEAD }) } })
    assert.equal(shown.state, expected)
    // Without that run in the list (an older one, on a later page) the PR alone says it is no longer the owner's turn.
    assert.equal(standing(theirs()).turn, 'you')
    assert.notEqual(standing(after(theirs(), receipt)).turn, 'you', event)
  }
})

test('findings posted as a comment on your own PR lengthen its conversation and leave the step to the read', () => {
  const before = pull({ comments: { totalCount: 1, nodes: [{ createdAt: BEFORE, author: { login: 'ana', __typename: 'User' } }] } })
  assert.equal(said(before).state, 'author.feedback')
  const shown = after(before, { state: 'posted', event: 'COMMENT', head: HEAD })
  assert.equal(shown.reviews.totalCount, 2)
  assert.deepEqual(said(shown), said(before))
})

// ---- What the platform's own answers become.
const answering = (t, body, status = 200) => t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(body), { status }))
const settled = (pr, outcome, more = {}) => receiptChange(pr, { ...outcome, ...more })

test('the confirmed outcomes of the platform’s routes are receipts as they are', async t => {
  const mock = answering(t, { state: 'merged', merge_sha: OLD })
  assert.deepEqual(settled(pull(), await mergePull('token', 'app', pull())), { state: 'MERGED' })
  mock.mock.restore()
  for (const [action, state, change] of [['ready', 'ready', null], ['draft', 'draft', { isDraft: true }], ['close', 'closed', { state: 'CLOSED' }]]) {
    const route = answering(t, { state, observed_head_sha: HEAD })
    assert.deepEqual(settled(pull(), await pullAction('token', 'app', pull(), action)), change, action)
    route.mock.restore()
  }
  const posting = answering(t, { state: 'posted', url: '' })
  const outcome = await postFindings('token', 'app', { id: 'r' }, { repo: 'team/repo', number: 7, head_sha: HEAD }, { preview_sha256: 'x' })
  assert.equal(settled(theirs(), outcome, { event: 'COMMENT', head: HEAD }).viewerLatestReview.state, 'COMMENTED')
  posting.mock.restore()
})

test('an outcome that is pending, refused or cancelled changes nothing, nor does a note that asks for approval', async t => {
  const people = { people: ['ana'], login: 'ana', event: 'APPROVE', head: HEAD }
  const outcomes = []
  const act = async shell => {
    outcomes.push(await mergePull('token', 'app', pull(), shell))
    for (const action of ['ready', 'draft', 'close', 'request-review', 'request-reviewers']) outcomes.push(await pullAction('token', 'app', pull(), action, {}, shell))
    outcomes.push(await requestReviewMany('token', 'app', [pull()], ['ana'], { shell }))
  }
  const lost = answering(t, { detail: 'gateway' }, 502)
  await act()
  lost.mock.restore()
  const refused = answering(t, { detail: 'GitHub refused it.' }, 409)
  await act()
  await act({ shellConfirm: async () => ({ cancelled: true }) })
  refused.mock.restore()
  assert.deepEqual([outcomes.filter(outcome => outcome.pending).length, outcomes.filter(outcome => outcome.error && !outcome.pending).length, outcomes.filter(outcome => outcome.cancelled).length], [7, 7, 7])
  for (const outcome of outcomes) for (const pr of [pull(), pull({ isDraft: true })]) assert.equal(settled(pr, outcome, people), null, JSON.stringify(outcome))
  const asked = answering(t, { state: 'asked', observed_head_sha: HEAD })
  assert.equal(settled(pull(), await pullAction('token', 'app', pull(), 'ask-approval'), people), null)
  asked.mock.restore()
  for (const nothing of [undefined, null, {}, { state: 'constructor' }]) assert.equal(receiptChange(pull(), nothing), null)
})

// ---- With the store: GitHub's first answer after the action is the PR as it was before.
test('held by the store, no action of the owner’s is taken back by an answer that does not know of it, and GitHub’s own word follows', () => {
  const cases = [
    [pull(approved), { state: 'merged' }, { state: 'MERGED' }],
    [pull(), { state: 'closed' }, { state: 'CLOSED' }],
    [pull({ isDraft: true }), { state: 'ready' }, { isDraft: false }],
    [pull(), { state: 'draft' }, { isDraft: true }],
    [pull(approved), { state: 'queued' }, { mergeQueueEntry: { id: 'MQE_1' } }],
    [pull(), { state: 'requested', people: ['ana'] }, { reviewRequests: { totalCount: 1 } }],
    [pull(), { state: 'assigned', login: 'ana' }, { assignees: { nodes: [{ login: 'ana' }] } }],
    [theirs(), { state: 'posted', event: 'APPROVE', head: HEAD }, { viewerLatestReview: { state: 'APPROVED', commit: { oid: HEAD } }, reviews: { totalCount: 2 } }],
  ]
  for (const [before, receipt, github] of cases) {
    const store = createPullStore(), key = 'team/repo#7'
    store.take([before], store.issue())
    const shown = store.settle(key, pr => receiptChange(pr, receipt))
    assert.notEqual(shown, before, receipt.state)
    store.take([before], store.issue())
    assert.equal(store.get(key), shown, `${receipt.state}: the same object, so no screen is drawn again`)
    store.take([{ ...before, ...github, updatedAt: AFTER }], store.issue())
    assert.deepEqual(store.get(key), { ...before, ...github, updatedAt: AFTER }, `${receipt.state}: GitHub's answer replaces it whole`)
  }
})
