import test from 'node:test'
import assert from 'node:assert/strict'
import { decide } from '../pr-machine.js'
import { askedNow, nextStepModel, readTarget, stageWord } from '../next-step.js'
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
  ['their PR, not reviewed yet', { role: 'reviewer' }, '', 'Waiting for your review', 'Review', 'menu'],
  ['their PR, new commits', { role: 'reviewer', myReview: { state: 'COMMENTED', commit: 'old' } }, '', 'New commits since your review. Review again', 'Review again', 'menu'],
  ['your PR, approved', { reviews: [{ by: 'kim', state: 'APPROVED', commit: 'h' }] }, '', 'Approved by kim, checks green', 'Merge', 'menu'],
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

// The page's one status box: a change request or new feedback is said in it, never in a second box.
const byKim = (state, commit = 'h') => [{ by: 'kim', state, commit }]
const said = (extra, flag = null) => { const model = step(extra, { capabilities, flag }); return model && [model.problem, [model.hint, model.more].filter(Boolean).join('. '), model.read] }
const respond = state => ({ kind: 'respond', state })

test('a change request is named in the one sentence, whatever is happening to it', () => {
  const requested = { reviews: byKim('CHANGES_REQUESTED') }
  assert.deepEqual(said(requested), ['', 'kim asked for changes', true])
  assert.deepEqual(said({ ...requested, job: respond('running') }), ['', 'An agent is working on it. kim asked for changes', true])
  assert.deepEqual(said({ ...requested, outbox: { kind: 'answer', head: 'h', state: 'drafted' } }), ['', 'A draft is ready. Read it, then send it or throw it away. kim asked for changes', true])
  assert.deepEqual(said({ reviews: byKim('CHANGES_REQUESTED', 'old') }), ['', 'Fixes pushed. Waiting on kim to review again', false])
  const two = { reviews: [...byKim('CHANGES_REQUESTED'), { by: 'lee', state: 'CHANGES_REQUESTED', commit: 'h' }] }
  assert.equal(said(two)[1], 'kim and lee asked for changes')
  assert.equal(said({ openThreads: 1 })[1], 'Feedback is waiting. Answer every point', 'open discussions name nobody')
})

test('nothing more urgent ever hides a change request: the box says both', () => {
  const requested = { reviews: byKim('CHANGES_REQUESTED') }
  assert.deepEqual(said({ ...requested, checks: 'fail' }), ['Checks or conflicts', 'kim also asked for changes', false])
  assert.deepEqual(said({ ...requested, job: respond('stalled') }), ['Agent did not finish', 'kim also asked for changes', false])
  const others = { 'another agent job': { job: { kind: 'review', state: 'running' } }, 'a fix to push': { outbox: { kind: 'repair', head: 'h', state: 'drafted' } }, 'the merge queue': { queued: true },
    'an unconfirmed send': { outbox: { kind: 'repair', head: 'h', state: 'unconfirmed' } }, 'own findings': { result: { head: 'h', outcome: 'findings' } }, 'a draft': { lifecycle: 'draft' } }
  for (const [name, extra] of Object.entries(others)) assert.match(said({ ...requested, ...extra })[1], /kim also asked for changes$/, name)
})

test('every state of your PR with a standing request says so once', () => {
  for (const checks of ['pass', 'fail', 'pending']) for (const mergeable of ['yes', 'conflict', 'unknown']) for (const lifecycle of ['open', 'draft']) for (const queued of [false, true])
    for (const job of [null, respond('running'), respond('needs_answer'), respond('stalled'), { kind: 'review', state: 'running' }]) {
      const extra = { checks, mergeable, lifecycle, queued, job, reviews: byKim('CHANGES_REQUESTED') }
      const [problem, text] = said(extra)
      const aboutIt = job?.kind === 'respond' && job.state === 'needs_answer' && !queued
      assert.equal((text.match(/kim/g) || []).length, aboutIt ? 0 : 1, `${JSON.stringify(extra)}: ${problem} ${text}`)
    }
})

test('only a request on this version names the box; one the pushed fixes answer never takes the place of somebody else’s comment', () => {
  const older = { reviews: byKim('CHANGES_REQUESTED', 'old'), openThreads: 1 }
  assert.deepEqual(said(older), ['', 'Feedback is waiting. Answer every point. kim asked for changes before the last fixes', true])
  assert.deepEqual(said({ ...older, job: respond('running') }), ['', 'An agent is working on it', false])
  assert.deepEqual(askedNow(decide(facts({ reviews: [...byKim('CHANGES_REQUESTED', 'old'), { by: 'lee', state: 'CHANGES_REQUESTED', commit: 'h' }] }))), ['lee'])
})

const DRAFTED = { outbox: { kind: 'answer', head: 'h', state: 'drafted' } }
const at = time => `2026-11-06T${time}:00Z`
// The box over a waiting answer that read its points at 08:00, with each reviewer's newest review on the PR.
function answerBox(newest, askedAt = at('08:00')) {
  const reviews = Object.keys(newest).map(by => ({ by, state: 'CHANGES_REQUESTED', commit: 'h' }))
  const pr = { latestReviews: { nodes: Object.entries(newest).map(([login, [time, state = 'CHANGES_REQUESTED']]) => ({ state, submittedAt: at(time), author: { login } })) } }
  const decision = decide(facts({ ...DRAFTED, reviews }))
  const model = nextStepModel(decision, { capabilities, pr, askedAt })
  return [[model.hint, model.more].filter(Boolean).join('. '), model.read, readTarget(decision, null, { pr, askedAt, reference: '7' })]
}

test('a waiting answer is said to be for those who had asked when it read its points, and a later request is said beside it', () => {
  assert.deepEqual(answerBox({ kim: ['07:00'] }), ['Your answer to kim is ready', false, { who: ['kim'], reference: '7' }])
  assert.deepEqual(answerBox({ kim: ['07:00'], bob: ['09:30'] }), ['Your answer to kim is ready. bob asked for changes since', true, { who: ['bob'], reference: '' }])
  assert.deepEqual(answerBox({ kim: ['09:30'] }), ['Your answer is ready. kim asked for changes since', true, { who: ['kim'], reference: '' }], 'the same person asking again')
})

test('where the times cannot say who the answer is for, it names nobody as answered and lists who asked', () => {
  const unsure = 'A draft is ready. Read it, then send it or throw it away. kim asked for changes'
  assert.deepEqual(answerBox({ kim: ['07:00'] }, '').slice(0, 2), [unsure, true], 'the answer does not say when it read its points')
  assert.deepEqual(answerBox({ kim: ['09:00', 'COMMENTED'] }).slice(0, 2), [unsure, true], 'a later comment replaced the request, so its time is gone')
})

const NEWS = { tone: 'news', text: 'New feedback', sure: true }
test('a new comment is said beside whatever else is true, and offers to be read', () => {
  assert.deepEqual(said({}, NEWS), ['', 'New feedback', true], 'a resting PR has no sentence of its own')
  assert.deepEqual(said({ mergeable: 'conflict' }, NEWS), ['Checks or conflicts', 'New feedback', true])
  assert.deepEqual(said({ mergeable: 'conflict', reviews: byKim('CHANGES_REQUESTED') }, NEWS), ['Checks or conflicts', 'kim also asked for changes. New feedback', true])
  const also = { 'an older approval': { reviews: byKim('APPROVED', 'old') }, 'a stopped agent': { job: respond('stalled') }, 'a draft to send': { outbox: { kind: 'answer', head: 'h', state: 'drafted' } },
    'own findings': { result: { head: 'h', outcome: 'findings' } }, 'your draft': { lifecycle: 'draft' }, 'an agent that asks': { job: respond('needs_answer') }, 'an unread PR': { readComplete: false } }
  for (const [name, extra] of Object.entries(also)) assert.match(said(extra, NEWS)[1], /New feedback$/, name)
})

test('where the sentence already says someone left a comment, the box says it once and still offers to read it', () => {
  const states = { 'left a comment': byKim('COMMENTED'), 'looked again': [...byKim('CHANGES_REQUESTED', 'old'), ...byKim('COMMENTED')] }
  for (const [name, reviews] of Object.entries(states)) {
    const [, text, read] = said({ reviews }, NEWS)
    assert.match(text, /kim .*left a comment/, name)
    assert.doesNotMatch(text, /New feedback/, name)
    assert.equal(read, true, name)
    assert.equal(said({ reviews })[2], false, `${name}, with nothing new to read`)
  }
})

test('a new comment is not said twice, nor while an agent or the merge queue has the PR', () => {
  for (const extra of [{ openThreads: 1 }, { reviews: byKim('COMMENTED') }, { queued: true }, { job: respond('running') }]) assert.doesNotMatch(said(extra, NEWS)[1], /New feedback/)
  const approved = { reviews: byKim('APPROVED') }
  assert.equal(said(approved, { ...NEWS, sure: false })[1], 'Approved by kim, checks green', 'the new feedback may be that approval, until the comments are read')
  assert.equal(said(approved, NEWS)[1], 'Approved by kim, checks green. New feedback', 'read, and it is another')
  assert.equal(said(approved, { tone: 'clear', text: 'kim approved this version' })[1], 'Approved by kim, checks green', 'the approval is said once')
  assert.equal(nextStepModel(null, { flag: NEWS }).more, 'New feedback', 'with no decision yet the note still speaks')
})

test('a merged or closed PR has nothing left to answer', () => {
  for (const lifecycle of ['merged', 'closed']) assert.equal(said({ lifecycle, reviews: byKim('CHANGES_REQUESTED') }, { tone: 'blocker', text: 'kim asked for changes' }), null)
})

test('a conflict or a failing check is said beside a badge that is about something else', () => {
  const pr = failingPull({ mergeable: 'CONFLICTING' })
  const stuck = { 'Agent did not finish': { job: respond('stalled') }, 'Not confirmed': { outbox: { kind: 'repair', head: 'h', state: 'unconfirmed' } }, 'Couldn’t read': { readComplete: false } }
  for (const [badge, extra] of Object.entries(stuck)) {
    const model = nextStepModel(decide(facts(extra)), { capabilities, pr })
    assert.equal(model.problem, badge)
    assert.match(model.more, /It also has a conflict/, badge)
  }
  assert.match(nextStepModel(decide(facts(stuck['Agent did not finish'])), { capabilities, pr: failingPull() }).more, /Also 2 checks failing/)
})

test('a conflict on a PR that asks nothing of you is still in the box', () => {
  const model = nextStepModel(decide(facts({ role: 'reviewer', lifecycle: 'draft' })), { capabilities, pr: failingPull({ mergeable: 'CONFLICTING', isDraft: true }) })
  assert.deepEqual([model.problem, model.hint, model.primary], ['Conflict', '', null])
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
  const approved = [{ by: 'kim', state: 'APPROVED', commit: 'h' }]
  assert.equal(word({}, { reviews: approved }), '', 'the panel names who approved, so the state line does not say it again')
  assert.equal(word({}, { reviews: approved, queued: true }), 'Approved', 'in the merge queue the panel says something else')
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
  assert.match(html, /Approved by kim, checks green</, 'the button says Merge, so the sentence does not')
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
// menu button for it, and keeps the Review-tab pointer for a review whose conversation is not known; a Respond conversation has nothing there.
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
    assert.equal(model.pointer, extra.job.kind === 'respond' ? '' : 'Answer it in the Review tab.')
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
  const decision = decide(facts({ job: { kind: 'review', state: 'needs_answer' } }))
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
