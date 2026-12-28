import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { addressBrief, addressItems, respondAction } from '../address-feedback.js'
import { answeredFor } from '../answered.js'
import { PR_FIELDS } from '../api.js'
import { feedbackFlagOf } from '../feedback-flag.js'
import { nextStepModel, rowStep, stageWord } from '../next-step.js'
import { chipOf, standingFor, waitsOnReviewers } from '../pr-standing.js'
import { normalizeResult } from '../respond-result.js'
import { frontendModules, renderModule } from './render-harness.mjs'

// GitHub keeps a change request and a failing check standing after you answered them. These are the ways Contribute must not ask again, and
// the ways it still must.
const HEAD = 'b'.repeat(40), OLD = 'a'.repeat(40)
const BEFORE = '2026-12-18T14:00:00Z', READ = '2026-12-18T14:30:00.000Z', AFTER = '2026-12-18T15:00:00Z'
const example = JSON.parse(readFileSync(new URL('./fixtures/respond-result.example.json', import.meta.url), 'utf8'))
// A posted answer, by what was ticked for it.
const answer = (asked, patch = {}) => [{ slug: 'team__repo__7', decision: null, result: normalizeResult({ ...example, repo: 'team/repo', state: 'posted', tip_sha: HEAD, asked_at: READ, asked, ...patch }) }]
const person = login => ({ login, __typename: 'User' })
const asked = (login, at = BEFORE, oid = HEAD) => ({ state: 'CHANGES_REQUESTED', body: 'P1', submittedAt: at, author: person(login), commit: { oid } })
const failing = (updatedAt, { statuses = [], conclusion = 'FAILURE', totalCount = 2 } = {}) => ({ commits: { nodes: [{ commit: {
  statusCheckRollup: { contexts: { totalCount: 3, checkRunCountsByState: [{ state: 'FAILURE', count: 3 }], statusContextCountsByState: statuses } },
  checkSuites: { totalCount, nodes: [{ conclusion: 'SUCCESS', updatedAt: AFTER }, { conclusion, updatedAt }] } } }] } })
const pull = (reviews = [], extra = {}) => ({ number: 7, state: 'OPEN', url: 'https://github.com/team/repo/pull/7', headRefOid: HEAD, baseRefName: 'main', mergeable: 'MERGEABLE', author: { login: 'me' },
  repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' }, reviewThreads: { nodes: [] }, comments: { nodes: [{ createdAt: AFTER, author: person('me') }] },
  latestOpinionatedReviews: { nodes: reviews }, latestReviews: { nodes: reviews }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, ...extra })
const standing = (pr, responses) => standingFor({ pr, login: 'me', responses })
const attention = { type: 'changes_requested' }

test('a change request you answered waits on its reviewer: no Respond step, and the flag says so', () => {
  const decision = standing(pull([asked('Sam')]), answer(['changes:sam']))
  assert.equal(decision.state, 'author.waiting_rereview')
  assert.deepEqual(chipOf(decision), { label: 'Answered', tone: 'waiting' })
  assert.equal(waitsOnReviewers(decision), true)
  const step = nextStepModel(decision, { pr: pull([asked('Sam')]) })
  assert.deepEqual([step.hint, step.primary], ['Answered. Waiting on Sam to review again', null])
  const flag = feedbackFlagOf({ attention, decision })
  assert.deepEqual(flag, { tone: 'answered', text: 'Waiting on Sam to review again' })
  assert.deepEqual([nextStepModel(decision, { pr: pull([asked('Sam')]), flag }).more, nextStepModel(decision, { flag: { tone: 'news', text: 'New feedback' } }).more], ['', 'New feedback'], 'said once, and a new comment still shows')
  assert.equal(decision.actions.find(action => action.id === 'respond').enabled, true, 'answering again stays possible')
})

test('what the answer does not cover is still to answer', () => {
  const cases = {
    'a request made after the points were read': [pull([asked('sam', AFTER)]), answer(['changes:sam'])],
    'a reviewer who was not ticked': [pull([asked('sam'), asked('kim')]), answer(['changes:sam'])],
    'an answer that does not say what was ticked': [pull([asked('sam')]), answer(undefined)],
    'an answer that does not say when it read the points': [pull([asked('sam')]), answer(['changes:sam'], { asked_at: undefined })],
    'an answer that was not posted': [pull([asked('sam')]), answer(['changes:sam'], { state: 'failed' })],
    'an answer to another version': [pull([asked('sam')]), answer(['changes:sam'], { tip_sha: OLD, pr: { ...example.pr, head_sha: OLD } })],
    'a discussion that waits on you': [pull([asked('sam')], { reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: person('sam') }] } }] } }), answer(['changes:sam'])],
  }
  for (const [name, [pr, responses]] of Object.entries(cases)) assert.notEqual(standing(pr, responses).state, 'author.waiting_rereview', name)
  const [pr, responses] = cases['a reviewer who was not ticked']
  assert.match(feedbackFlagOf({ attention, decision: standing(pr, responses) }).text, /^kim asked for changes/, 'only who still waits is named')
  assert.equal(nextStepModel(standing(pr, responses), { pr }).hint, 'kim asked for changes')
})

test('a request your pushed fixes answered reads as answered in the flag too', () => {
  const decision = standing(pull([asked('sam', BEFORE, OLD)]), answer(['changes:sam']))
  assert.equal(decision.label, 'Fixes pushed')
  assert.equal(feedbackFlagOf({ attention, decision }).tone, 'answered')
  assert.equal(feedbackFlagOf({ attention, decision: standing(pull([asked('sam', BEFORE, OLD)]), []) }).tone, 'blocker')
})

test('failing checks you answered offer another run on GitHub, never another answer', () => {
  const pr = pull([], failing(BEFORE)), decision = standing(pr, answer(['checks']))
  const step = nextStepModel(decision, { pr, failedChecks: 3 })
  assert.deepEqual([step.problem, step.hint], ['3 checks failing', 'You already answered these'])
  assert.deepEqual(step.primary, { intent: 'rerun_checks', route: 'github', title: 'Re-run on GitHub', href: 'https://github.com/team/repo/pull/7/checks' })
  assert.equal(rowStep(decision), null, 'a row has no swipe for a page on GitHub')
  assert.equal(stageWord(pr, decision), '')
  const both = pull([asked('sam')], failing(BEFORE))
  const done = nextStepModel(standing(both, answer(['changes:sam', 'checks'])), { pr: both, failedChecks: 3 })
  assert.deepEqual([done.hint, done.more], ['Answered. Waiting on sam to review again', ''])
})

test('checks that failed again, or whose time is not known, are not answered', () => {
  const covered = (extra, asked = ['checks']) => answeredFor(answer(asked), pull([], extra)).checks
  assert.equal(covered(failing(BEFORE)), true)
  assert.equal(covered(failing(AFTER)), false, 'they ran again and failed')
  assert.equal(covered(failing(BEFORE), ['changes:sam']), false, 'the answer says nothing about them')
  assert.equal(covered(failing(BEFORE, { totalCount: 30 })), false, 'a list that is not whole')
  assert.equal(covered(failing(BEFORE, { statuses: [{ state: 'ERROR', count: 1 }] })), false, 'a commit status has no time')
  assert.equal(covered(failing(BEFORE, { conclusion: 'SUCCESS' })), false)
  assert.equal(covered({ commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }), false)
  assert.match(PR_FIELDS, /checkSuites\(last:20\) \{ totalCount nodes \{ conclusion updatedAt \} \}/, 'the PR read asks for what this needs')
  const unanswered = pull([asked('kim')], failing(BEFORE))
  assert.equal(nextStepModel(standing(unanswered, answer(['checks'])), { pr: unanswered, failedChecks: 3 }).primary.intent, 'respond')
  assert.equal(standing(unanswered, answer(['checks'])).answeredChecks, false, 'kim still waits for an answer')
  assert.equal(standing(pull([], { ...failing(BEFORE), mergeable: 'CONFLICTING' }), answer(['checks'])).answeredChecks, false, 'a conflict is still to fix')
})

test('the Respond window lists what you answered unticked, beside what is new', () => {
  const pr = pull([], failing(BEFORE))
  const review = (login, date, state = 'CHANGES_REQUESTED') => ({ kind: 'review', user: { login, type: 'User' }, state, date, body: 'P1', html_url: `https://example.test/${login}` })
  const comment = (login, date) => ({ ...review(login, date), kind: 'comment', state: undefined })
  const activity = [review('sam', BEFORE), review('kim', AFTER), review('lee', BEFORE, 'COMMENTED'), comment('lee', BEFORE), comment('ann', AFTER)]
  const items = addressItems(pr, { activity, answered: answeredFor(answer(['changes:sam', 'reviews:lee', 'comments:lee', 'checks']), pr) })
  assert.deepEqual(items.map(item => [item.key, item.checked]), [['changes', true], ['changes_answered', false], ['reviews_answered', false], ['comments', true], ['comments_answered', false], ['checks', false]])
  assert.deepEqual(items.slice(0, 2).map(item => item.label), ['Changes requested by kim', 'Changes requested by sam'])
  assert.deepEqual(items.map(item => item.detail), ['1 review', 'You answered this', 'You answered this', '1 comment', 'You answered this', 'You answered these. Run them again on GitHub'])
  assert.equal(addressBrief({ pr, items, appId: 1 }).count, 2)
  assert.ok(addressItems(pr, { activity }).every(item => item.checked), 'nothing answered: everything starts ticked, as before')
})

// What the brief tells the agent to save as `asked`.
const askedIn = items => JSON.parse(respondAction({ pr: pull(), items, appId: 1, readAt: READ }).draft.match(/Put "asked": (\[.*?\]) there too/)[1])

test('the brief carries what was ticked, by name, and a point left unticked is never among it', () => {
  const pr = pull([], failing(BEFORE)), said = (kind, login, date = BEFORE) => ({ kind, user: { login, type: 'User' }, state: kind === 'review' ? 'CHANGES_REQUESTED' : undefined, date, body: 'P1' })
  const items = addressItems(pr, { activity: [said('review', 'Sam'), said('comment', 'kim')], threads: [{ isResolved: false, path: 'a.js' }] })
  assert.deepEqual(askedIn(items), ['changes:sam', 'comments:kim', 'checks'])
  assert.deepEqual(askedIn(items.map(item => ({ ...item, checked: item.key === 'threads' }))), [])
  assert.deepEqual(normalizeResult({ ...example, asked_at: READ, asked: askedIn(items) }).asked, askedIn(items), 'the app reads back what the brief gave')
  const again = addressItems(pr, { activity: [said('comment', 'kim'), said('comment', 'kim', AFTER)], answered: answeredFor(answer(['comments:kim']), pr) })
  assert.deepEqual(askedIn(again.map(item => ({ ...item, checked: item.key === 'comments_answered' }))), [], 'an answered comment ticked again does not take the newer one with it')
  assert.doesNotMatch(addressBrief({ pr, items, appId: 1, readAt: '' }).draft, /"asked/, 'a list that was not read whole says neither when nor what')
})

test('the hint for the owner on an answered point stays out of the brief', () => {
  const pr = pull([], failing(BEFORE)), items = addressItems(pr, { answered: answeredFor(answer(['checks']), pr) })
  assert.match(items[0].detail, /Run them again on GitHub/)
  const brief = addressBrief({ pr, items: items.map(item => ({ ...item, checked: true })), appId: 1 }).draft
  assert.match(brief, /^- 3 failing checks$/m)
  assert.doesNotMatch(brief, /Run them again/)
})

test('a second answer keeps what the first one covered, before it is posted, after it, and when it is discarded', () => {
  const pr = pull([asked('sam'), asked('kim', AFTER)], failing(BEFORE)), LATER = '2026-12-18T15:30:00Z'
  const second = (state, decision = null) => [{ slug: 'team__repo__7', decision, result: normalizeResult({ ...example, repo: 'team/repo', state, tip_sha: HEAD, asked_at: LATER, asked: ['changes:kim'], covered: { 'changes:sam': READ, checks: READ } }) }]
  const both = standing(pr, second('posted'))
  assert.deepEqual([both.answered, both.answeredChecks], [['sam', 'kim'], true])
  for (const [name, responses] of Object.entries({ waiting: second('ready'), discarded: second('ready', { result_id: example.id, digest: example.digest, decision: 'discarded' }) })) {
    const { covers, checks } = answeredFor(responses, pr)
    assert.deepEqual([covers('changes', 'sam', BEFORE), covers('changes', 'kim', AFTER), checks], [true, false, true], name)
  }
  assert.equal(answeredFor(second('posted'), pr).covers('changes', 'sam', AFTER), false, 'the first answer still counts from its own time')
  assert.equal(answeredFor(second('posted'), { ...pr, headRefOid: OLD }).covers('changes', 'sam', BEFORE), false, 'another version has none of it')
})

test('a review with words answered only in its threads is answered, and later words still wait', () => {
  const silent = { comments: { nodes: [] } }, answered = answer(['changes:sam', 'checks'])
  const pr = pull([asked('sam')], silent)
  assert.equal(standing(pr, []).state, 'author.feedback')
  assert.equal(standing(pr, answered).state, 'author.waiting_rereview')
  const withChecks = pull([asked('sam')], { ...silent, ...failing(BEFORE) })
  assert.equal(nextStepModel(standing(withChecks, answered), { pr: withChecks, failedChecks: 3 }).primary.title, 'Re-run on GitHub')
  const spoke = (login, createdAt) => pull([asked('sam')], { comments: { nodes: [{ createdAt, author: person(login) }] } })
  assert.equal(standing(spoke('sam', AFTER), answered).state, 'author.feedback', 'a comment made since')
  assert.equal(standing(spoke('kim', BEFORE), answered).state, 'author.feedback', 'a comment nobody ticked')
  assert.equal(standing(spoke('kim', BEFORE), answer(['changes:sam', 'comments:kim'])).state, 'author.waiting_rereview')
})

test('a change request left unticked still waits for you, whatever else of that person was answered', () => {
  const pr = pull([asked('sam')]), covered = answeredFor(answer(['comments:sam', 'reviews:sam']), pr)
  assert.equal(standing(pr, answer(['comments:sam', 'reviews:sam'])).state, 'author.feedback')
  const activity = [{ kind: 'review', user: { login: 'sam', type: 'User' }, state: 'CHANGES_REQUESTED', date: BEFORE, body: 'P1' }]
  assert.deepEqual(addressItems(pr, { activity, answered: covered }).map(item => [item.key, item.checked]), [['changes', true]])
})

test('a comment review sent after the change request does not hide that both were answered', () => {
  const then = at => pull([asked('sam')], { latestReviews: { nodes: [{ ...asked('sam', at), state: 'COMMENTED', body: '' }] } })
  assert.deepEqual(standing(then(BEFORE), answer(['changes:sam'])).answered, ['sam'])
  assert.deepEqual(standing(then(AFTER), answer(['changes:sam'])).answered, [], 'a comment made since still asks')
})

test('the page draws the step as a link to GitHub, in the panel and in the phone bar', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { render } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { NextStep } from './ui/NextStep.jsx'
    export const render = props => renderToStaticMarkup(React.createElement(NextStep, props))
  `)
  const pr = pull([], failing(BEFORE)), decision = standing(pr, answer(['checks']))
  for (const bar of [false, true]) assert.match(render({ decision, pr, failedChecks: 3, bar }), /<a class="co-btn co-btn-primary" href="https:\/\/github\.com\/team\/repo\/pull\/7\/checks" target="_blank" rel="noopener noreferrer">Re-run on GitHub<\/a>/)
})
