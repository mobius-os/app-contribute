import test from 'node:test'
import assert from 'node:assert/strict'
import { decide } from '../pr-machine.js'
import { nextStepModel, stageWord } from '../next-step.js'
import { decisionHint, decisionWords, standingFor } from '../pr-standing.js'
import { frontendModules, renderModule } from './render-harness.mjs'

const facts = (extra = {}) => ({ author: 'sam', head: 'h', lifecycle: 'open', checks: 'pass', mergeable: 'yes', permission: 'WRITE', reviews: [],
  openThreads: 0, myReview: null, job: null, result: null, outbox: null, readComplete: true, role: 'author', ...extra })
const capabilities = { merge_now: true, mark_ready_now: true, back_to_draft_now: true, close_now: true, request_rereview_now: true }
const step = (extra, options = { capabilities }) => nextStepModel(decide(facts(extra)), options)

// What each state's panel says: the badge (only when something is wrong), the sentence and the button.
const GALLERY = [
  ['your draft', { lifecycle: 'draft' }, '', 'A draft. Check it first', 'Review', 'menu'],
  ['your draft, clean', { lifecycle: 'draft', result: { head: 'h', outcome: 'clear' } }, '', 'Checked and clean. Open it for review', 'Open for review', 'menu'],
  ['your PR, checks fail', { checks: 'fail' }, 'Checks or conflicts', '', 'Respond to feedback', 'menu'],
  ['their PR, not reviewed yet', { role: 'reviewer' }, '', 'Ready for your review', 'Review', 'menu'],
  ['their PR, new commits', { role: 'reviewer', myReview: { state: 'COMMENTED', commit: 'old' } }, '', 'New commits since your review. Review again', 'Review again', 'menu'],
  ['your PR, approved', { reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }] }, '', 'Approved by kim at this version, checks green. Merge it', 'Merge', 'menu'],
  ['agent did not finish', { job: { kind: 'review', state: 'stalled' } }, 'Agent did not finish', '', 'Review again', 'menu'],
]
for (const [name, extra, problem, hint, button, route] of GALLERY) {
  test(`next step, ${name}: a badge only for what is wrong, one sentence and the one button`, () => {
    const model = nextStepModel(decide(facts(extra)), { capabilities })
    assert.deepEqual([model.problem, model.hint, model.primary?.title ?? null, model.primary?.route ?? null], [problem, hint, button, route])
  })
}

// GitHub clears a review request once the person reviews, so "nobody is asked now" is only "No reviewer" before a first review.
test('No reviewer is said only of a PR that waits for a first review', () => {
  const asked = extra => decisionWords(decide(facts({ asked: 0, ...extra })))
  assert.equal(asked({}), 'No reviewer')
  assert.equal(asked({ reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }] }), 'Ready to merge')
  for (const extra of [{ openThreads: 1 }, { lifecycle: 'draft' }, { lifecycle: 'draft', result: { head: 'h', outcome: 'clear' } }]) {
    const decision = decide(facts({ asked: 0, ...extra }))
    assert.deepEqual([decisionWords(decision), /No reviewer/.test(decisionHint(decision))], [decision.label, false])
  }
})

const failingPull = extra => ({
  number: 7, state: 'OPEN', author: { login: 'sam' }, headRefOid: 'h', mergeable: 'MERGEABLE',
  repository: { nameWithOwner: 'owner/project', viewerPermission: 'WRITE' },
  commits: { nodes: [{ commit: { statusCheckRollup: { contexts: { totalCount: 2,
    checkRunCountsByState: [{ state: 'FAILURE', count: 2 }], statusContextCountsByState: [] } } } }] },
  latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, reviewThreads: { nodes: [] },
  ...extra,
})
const detailStep = (extra, failedChecks = 2) => nextStepModel(standingFor({ pr: failingPull(extra), login: 'sam' }), { capabilities, failedChecks })
test('only failed checks: the PR detail names the count and opens Checks, not an agent action', () => {
  const view = detailStep()
  assert.equal(view.problem, '2 checks failing')
  assert.deepEqual(view.primary, { intent: 'see_checks', route: 'checks', title: 'See failing checks' })
  assert.equal(detailStep({}, 1).problem, '1 check failing')
})
test('feedback, conflicts or an incomplete read never get the checks-only shortcut', () => {
  const reviewer = { login: 'kim', __typename: 'User' }
  const feedback = { comments: { nodes: [{ author: reviewer, createdAt: '2026-09-01T10:00:00Z' }] } }
  for (const extra of [feedback, { mergeable: 'CONFLICTING' }, { mergeable: 'UNKNOWN' },
    { reviewDecision: 'REVIEW_REQUIRED' }, { latestReviews: { pageInfo: { hasNextPage: true }, nodes: [] } },
    { reviewThreads: { pageInfo: { hasPreviousPage: true }, nodes: [] } },
    { latestOpinionatedReviews: { nodes: [{ author: reviewer, state: 'CHANGES_REQUESTED', commit: { oid: 'h' } }] } },
  ]) assert.notEqual(detailStep(extra).primary?.route, 'checks', JSON.stringify(extra))
})

test('a next step this Möbius cannot run for you has no button, and a refused one never gets it', () => {
  assert.equal(step({ reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }] }, { capabilities: {} }).primary, null)
  assert.equal(step({ lifecycle: 'draft', result: { head: 'h', outcome: 'clear' } }, { capabilities: {} }).primary, null)
  // Merge needs write rights: without them the machine does not name it, nothing to offer.
  assert.equal(step({ reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }], permission: 'READ' }).primary, null)
  assert.equal(nextStepModel(null), null)
})

test('the badge names exactly what is wrong with the PR the page holds', () => {
  const step = extra => nextStepModel(standingFor({ pr: failingPull(extra), login: 'sam' }), { capabilities, pr: failingPull(extra) }).problem
  assert.equal(step({ mergeable: 'CONFLICTING' }), 'Conflict')
  assert.equal(step({}), '2 checks failing')
})

test('a resting state draws no panel: the state badge says it', () => {
  // Waiting on reviewers, merged, closed and someone else's draft have no step for anyone here.
  assert.equal(nextStepModel(decide(facts()), { capabilities }), null)
  assert.equal(nextStepModel(decide(facts({ lifecycle: 'merged' })), { capabilities }), null)
  assert.equal(nextStepModel(decide(facts({ role: 'reviewer', lifecycle: 'draft' })), { capabilities }), null)
  // Your own draft and an agent at work are not resting: one has a step of yours, the other is under way.
  assert.equal(nextStepModel(decide(facts({ lifecycle: 'draft' })), { capabilities }).hint, 'A draft. Check it first')
  assert.equal(nextStepModel(decide(facts({ job: { kind: 'review', state: 'working' } })), { capabilities }).hint, 'An agent is working on it')
  // Only an agent at work offers its conversation in the panel.
  assert.equal(nextStepModel(decide(facts({ job: { kind: 'review', state: 'working' } })), { capabilities }).chat, true)
  assert.equal(nextStepModel(decide(facts({ lifecycle: 'draft' })), { capabilities }).chat, false)
})

test('the state line of an open PR adds where it stands when the panel under it does not: the resting words or Approved', () => {
  const word = (pr, extra = {}) => stageWord({ state: 'OPEN', ...pr }, decide(facts(extra)))
  assert.equal(word({}), 'Waiting on reviewers', 'a resting PR says the machine’s own label, never In review')
  assert.equal(word({}, { checks: 'fail' }), '', 'the next-step panel says it')
  assert.equal(word({}, { reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }] }), 'Approved')
  // An approval of an older version is not an approval of this one.
  assert.equal(word({}, { reviews: [{ by: 'kim', state: 'APPROVED', commit: 'old' }] }), '')
  // Draft, merged and closed are already the badge's own word.
  assert.equal(word({ isDraft: true }, { lifecycle: 'draft' }), '')
  assert.equal(word({ state: 'MERGED', mergedAt: '2026-11-01T00:00:00Z' }, { lifecycle: 'merged' }), '')
  assert.equal(word({ state: 'CLOSED' }, { lifecycle: 'closed' }), '')
  assert.equal(stageWord({ state: 'OPEN' }, null), '', 'no decision yet, nothing to add')
})

test('the panel shows the hint and a filled button that runs the next step, with a badge only when something is wrong', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { render } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { NextStep } from './ui/NextStep.jsx'
    export const render = props => renderToStaticMarkup(React.createElement('div', null, React.createElement(NextStep, props)))
  `)
  const html = render({ decision: decide(facts({ reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }] })), capabilities })
  assert.match(html, /class="co-next-step"/)
  assert.doesNotMatch(html, /co-row-problem/)
  assert.match(html, /Approved by kim at this version, checks green\. Merge it/)
  assert.match(render({ decision: decide(facts({ checks: 'fail' })), capabilities }), /<span class="co-row-problem">Checks or conflicts<\/span>/)
  assert.match(html, /<button type="button" class="co-btn co-btn-primary">Merge<\/button>/)
  const waiting = render({ decision: decide(facts()), capabilities })
  assert.doesNotMatch(waiting, /co-btn-primary/)
})

test('a stopped job starts over as the same job, through the menu action it came from', () => {
  const again = extra => nextStepModel(decide(facts({ job: { state: 'stalled' }, ...extra })), { capabilities }).primary
  const cases = [
    [{ role: 'author', job: { kind: 'review', state: 'stalled' } }, 'check_my_pr', 'Review again'],
    [{ role: 'reviewer', job: { kind: 'review', state: 'stalled' } }, 'review', 'Review again'],
    [{ role: 'author', openThreads: 1, job: { kind: 'respond', state: 'stalled' } }, 'respond', 'Run it again'],
    [{ role: 'author', job: { kind: 'review_fix_merge', state: 'stalled' } }, 'finish_it', 'Run it again'],
    [{ role: 'reviewer', permission: 'ADMIN', job: { kind: 'review_fix_merge', state: 'stalled' } }, 'take_over', 'Run it again'],
  ]
  for (const [extra, intent, title] of cases) assert.deepEqual([again(extra).route, again(extra).intent, again(extra).title], ['menu', intent, title], intent)
  // Someone else's take over needs maintainer rights: without them there is no button to press.
  assert.equal(again({ role: 'reviewer', permission: 'WRITE', job: { kind: 'review_fix_merge', state: 'stalled' } }), null)
})

// A question from an agent is answered in its conversation, so the panel's next step opens it (`answer`). The model has no
// menu button for it, and keeps the Review-tab pointer for a conversation that is not known.
// The hint stays the machine's own sentence; the pointer is a separate line owned by this panel.
const ASKS = [
  ['your PR, a review run asks', { role: 'author', job: { kind: 'review', state: 'needs_answer' } }],
  ['their PR, a review run asks', { role: 'reviewer', job: { kind: 'review', state: 'needs_answer' } }],
  ['your PR, Finish it asks', { role: 'author', job: { kind: 'review_fix_merge', state: 'needs_answer' } }],
  ['their PR, Take over asks', { role: 'reviewer', permission: 'ADMIN', job: { kind: 'review_fix_merge', state: 'needs_answer' } }],
  ['your PR, a Respond conversation asks', { role: 'author', job: { kind: 'respond', state: 'needs_answer' } }],
]
for (const [name, extra] of ASKS) {
  test(`an agent's question, ${name}: the machine's sentence, its conversation as the next step, and the Review-tab pointer as the fallback`, () => {
    const decision = decide(facts(extra))
    const model = nextStepModel(decision, { capabilities })
    assert.equal(decision.state, 'needs_answer')
    assert.equal(model.problem, '', 'a question is not a problem')
    assert.equal(model.hint, decision.headline, 'the sentence is the machine’s own, so its twin in the platform stays the single source')
    assert.equal(model.primary, null)
    assert.equal(model.answer, true)
    assert.equal(model.pointer, 'Answer it in the Review tab.')
  })
}

test('only a question carries a pointer: every other state keeps its own button or none, and the Review-tab buttons stay', () => {
  const jumps = [
    ['a draft to send', { role: 'reviewer', result: { head: 'h', outcome: 'findings' }, outbox: { kind: 'verdict', head: 'h', state: 'drafted', event: 'APPROVE' } }, 'Read the draft'],
    ['GitHub did not confirm', { role: 'reviewer', outbox: { kind: 'verdict', head: 'h', state: 'unconfirmed', event: 'APPROVE' } }, 'Check GitHub'],
    ['a review is ready', { role: 'reviewer', result: { head: 'h', outcome: 'findings', setAside: false } }, 'See the review'],
  ]
  for (const [name, extra, button] of jumps) {
    const model = step(extra)
    assert.equal(model.primary?.route, 'review', name)
    assert.equal(model.primary?.title, button, name)
    assert.equal(model.pointer, '', name)
  }
  for (const [, extra] of GALLERY) assert.equal(nextStepModel(decide(facts(extra)), { capabilities }).pointer, '')
  for (const [, extra] of GALLERY) assert.equal(nextStepModel(decide(facts(extra)), { capabilities })?.answer || false, false)
})

test('a question whose conversation is not known points to the Review tab, and the phone bar has nothing to repeat', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { render } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { NextStep } from './ui/NextStep.jsx'
    export const render = props => renderToStaticMarkup(React.createElement(NextStep, props))
  `)
  const decision = decide(facts({ job: { kind: 'respond', state: 'needs_answer' } }))
  const panel = render({ decision, capabilities })
  assert.match(panel, /The agent has a question for you/)
  assert.match(panel, /Answer it in the Review tab\./)
  assert.doesNotMatch(panel, /Answer the agent/, 'one place to answer: the Review tab')
  assert.equal(panel.match(/<button/g)?.length, 1, 'the only control is the pointer, which opens the Review tab')
  assert.match(panel, /<button type="button" class="co-next-pointer">Answer it in the Review tab\.<\/button>/)
  assert.equal(render({ decision, capabilities, bar: true }), '', 'no bottom bar on a phone for a state with no button')
})

test('an agent question opens its conversation from the panel and the phone bar: Answer in chat, never a detour through the Review tab', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { render } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { NextStep } from './ui/NextStep.jsx'
    export const render = props => renderToStaticMarkup(React.createElement(NextStep, props))
  `)
  const decision = decide(facts({ role: 'reviewer', job: { kind: 'review', state: 'needs_answer' } }))
  const onOpenChat = () => {}
  const panel = render({ decision, capabilities, onOpenChat, disabled: true })
  assert.match(panel, /The agent has a question for you/)
  assert.doesNotMatch(panel, /Answer it in the Review tab/)
  assert.equal(panel.match(/<button/g)?.length, 1, 'one next step')
  assert.match(panel, /<button type="button" class="co-btn co-btn-primary">Answer in chat<\/button>/, 'answering is never disabled by a stale page')
  assert.match(render({ decision, capabilities, onOpenChat, bar: true }), /co-decision-bar.*Answer in chat/)
  // An agent at work keeps its plain link, and its own next step.
  const working = render({ decision: decide(facts({ job: { kind: 'review', state: 'working' } })), capabilities, onOpenChat })
  assert.doesNotMatch(working, /Answer in chat/)
})
