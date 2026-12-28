import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { addressBrief, addressItems } from '../address-feedback.js'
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
const point = reviewer => ({ reviewer, title: 'A point', ending: 'not_valid', commit: null, answer: 'Why it stays.' })
const answer = (reviewers, patch = {}) => [{ slug: 'team__repo__7', decision: null, result: normalizeResult({ ...example, repo: 'team/repo', state: 'posted', tip_sha: HEAD, asked_at: READ, points: reviewers.map(point), ...patch }) }]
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
  const decision = standing(pull([asked('Sam')]), answer(['sam']))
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
    'a request made after the points were read': [pull([asked('sam', AFTER)]), answer(['sam'])],
    'a reviewer the answer does not name': [pull([asked('sam'), asked('kim')]), answer(['sam'])],
    'an answer that does not say when it read the points': [pull([asked('sam')]), answer(['sam'], { asked_at: undefined })],
    'an answer that was not posted': [pull([asked('sam')]), answer(['sam'], { state: 'failed' })],
    'an answer to another version': [pull([asked('sam')]), answer(['sam'], { tip_sha: OLD, pr: { ...example.pr, head_sha: OLD } })],
    'a discussion that waits on you': [pull([asked('sam')], { reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: person('sam') }] } }] } }), answer(['sam'])],
  }
  for (const [name, [pr, responses]] of Object.entries(cases)) assert.notEqual(standing(pr, responses).state, 'author.waiting_rereview', name)
  const [pr, responses] = cases['a reviewer the answer does not name']
  assert.match(feedbackFlagOf({ attention, decision: standing(pr, responses) }).text, /^kim asked for changes/, 'only who still waits is named')
  assert.equal(nextStepModel(standing(pr, responses), { pr }).hint, 'kim asked for changes')
})

test('a request your pushed fixes answered reads as answered in the flag too', () => {
  const decision = standing(pull([asked('sam', BEFORE, OLD)]), answer(['sam']))
  assert.equal(decision.label, 'Fixes pushed')
  assert.equal(feedbackFlagOf({ attention, decision }).tone, 'answered')
  assert.equal(feedbackFlagOf({ attention, decision: standing(pull([asked('sam', BEFORE, OLD)]), []) }).tone, 'blocker')
})

test('failing checks you answered offer another run on GitHub, never another answer', () => {
  const pr = pull([], failing(BEFORE)), decision = standing(pr, answer(['GitHub checks']))
  const step = nextStepModel(decision, { pr, failedChecks: 3 })
  assert.deepEqual([step.problem, step.hint], ['3 checks failing', 'You already answered these'])
  assert.deepEqual(step.primary, { intent: 'rerun_checks', route: 'github', title: 'Re-run on GitHub', href: 'https://github.com/team/repo/pull/7/checks' })
  assert.equal(rowStep(decision), null, 'a row has no swipe for a page on GitHub')
  assert.equal(stageWord(pr, decision), '')
  const both = pull([asked('sam')], failing(BEFORE))
  const done = nextStepModel(standing(both, answer(['sam', 'GitHub checks'])), { pr: both, failedChecks: 3 })
  assert.deepEqual([done.hint, done.more], ['Answered. Waiting on sam to review again', ''])
})

test('checks that failed again, or whose time is not known, are not answered', () => {
  const covered = (extra, reviewers = ['GitHub checks']) => answeredFor(answer(reviewers), pull([], extra)).checks
  assert.equal(covered(failing(BEFORE)), true)
  assert.equal(covered(failing(AFTER)), false, 'they ran again and failed')
  assert.equal(covered(failing(BEFORE), ['sam']), false, 'the answer says nothing about them')
  assert.equal(covered(failing(BEFORE, { totalCount: 30 })), false, 'a list that is not whole')
  assert.equal(covered(failing(BEFORE, { statuses: [{ state: 'ERROR', count: 1 }] })), false, 'a commit status has no time')
  assert.equal(covered(failing(BEFORE, { conclusion: 'SUCCESS' })), false)
  assert.equal(covered({ commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }), false)
  assert.match(PR_FIELDS, /checkSuites\(last:20\) \{ totalCount nodes \{ conclusion updatedAt \} \}/, 'the PR read asks for what this needs')
  const unanswered = pull([asked('kim')], failing(BEFORE))
  assert.equal(nextStepModel(standing(unanswered, answer(['GitHub checks'])), { pr: unanswered, failedChecks: 3 }).primary.intent, 'respond')
  assert.equal(standing(unanswered, answer(['GitHub checks'])).answeredChecks, false, 'kim still waits for an answer')
  assert.equal(standing(pull([], { ...failing(BEFORE), mergeable: 'CONFLICTING' }), answer(['GitHub checks'])).answeredChecks, false, 'a conflict is still to fix')
})

test('the Respond window lists what you answered unticked, beside what is new', () => {
  const pr = pull([], failing(BEFORE))
  const review = (login, date, state = 'CHANGES_REQUESTED') => ({ kind: 'review', user: { login, type: 'User' }, state, date, body: 'P1', html_url: `https://example.test/${login}` })
  const activity = [review('sam', BEFORE), review('kim', AFTER), review('lee', BEFORE, 'COMMENTED')]
  const items = addressItems(pr, { activity, answered: answeredFor(answer(['sam', 'lee', 'GitHub checks']), pr) })
  assert.deepEqual(items.map(item => [item.key, item.checked]), [['changes', true], ['changes_answered', false], ['reviews_answered', false], ['checks', false]])
  assert.deepEqual(items.slice(0, 2).map(item => item.label), ['Changes requested by kim', 'Changes requested by sam'])
  assert.deepEqual(items.map(item => item.detail), ['1 review', 'You answered this', 'You answered this', 'You answered these. Run them again on GitHub'])
  assert.equal(addressBrief({ pr, items, appId: 1 }).count, 1)
  assert.ok(addressItems(pr, { activity }).every(item => item.checked), 'nothing answered: everything starts ticked, as before')
})

test('the brief has the agent name the checks the way the next look finds them', () => {
  const pr = pull([], failing(BEFORE)), brief = addressBrief({ pr, items: addressItems(pr), appId: 1 }).draft
  assert.match(brief, /name the reviewer of each point about these checks "GitHub checks"/)
  assert.doesNotMatch(addressBrief({ pr: pull(), items: addressItems(pull(), { activity: [] }), appId: 1 }).draft, /GitHub checks/)
})

test('the page draws the step as a link to GitHub, in the panel and in the phone bar', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { render } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { NextStep } from './ui/NextStep.jsx'
    export const render = props => renderToStaticMarkup(React.createElement(NextStep, props))
  `)
  const pr = pull([], failing(BEFORE)), decision = standing(pr, answer(['GitHub checks']))
  for (const bar of [false, true]) assert.match(render({ decision, pr, failedChecks: 3, bar }), /<a class="co-btn co-btn-primary" href="https:\/\/github\.com\/team\/repo\/pull\/7\/checks" target="_blank" rel="noopener noreferrer">Re-run on GitHub<\/a>/)
})
