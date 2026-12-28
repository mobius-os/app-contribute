import assert from 'node:assert/strict'
import test from 'node:test'
import { decide } from '../pr-machine.js'
import { feedbackFlagOf, searchStep } from '../feedback-flag.js'

const facts = (reviews, extra = {}) => ({ role: 'author', author: 'sam', head: 'h2', lifecycle: 'open', checks: 'pass', mergeable: 'yes', permission: 'WRITE',
  reviews, openThreads: 0, myReview: null, job: null, result: null, outbox: null, readComplete: true, ...extra })
const review = (by, state, commit = 'h2') => ({ by, state, commit })
const saved = { type: 'changes_requested', url: 'https://github.com/o/r/pull/48#pullrequestreview-1' }
const flag = (reviews, extra, attention = saved) => feedbackFlagOf({ attention, decision: decide(facts(reviews, extra)) })

test('an approval of this version replaces the saved changes-requested flag with a green notice naming the approver', () => {
  // GitHub lists one standing opinion per person: Dana's approval has replaced their earlier request.
  const result = flag([review('dana', 'APPROVED')])
  assert.deepEqual([result.tone, result.text], ['clear', 'dana approved this version'])
})

test('a change request that still stands keeps the red flag and names who asked', () => {
  const result = flag([review('dana', 'CHANGES_REQUESTED')])
  assert.deepEqual([result.tone, result.text], ['blocker', 'dana asked for changes'])
})

test('one reviewer approving does not lift another reviewer’s standing request', () => {
  const result = flag([review('dana', 'CHANGES_REQUESTED'), review('lee', 'APPROVED')])
  assert.equal(result.tone, 'blocker')
  assert.equal(result.text, 'dana asked for changes')
})

test('a request on an older version still stands until the reviewer looks again', () => {
  assert.equal(flag([review('dana', 'CHANGES_REQUESTED', 'h1')]).tone, 'blocker')
})

test('a dismissed request that nobody approved leaves no flag', () => {
  assert.equal(flag([]), null)
  assert.equal(flag([review('dana', 'DISMISSED')]), null)
})

test('several approvers are named in one sentence', () => {
  const result = flag([review('dana', 'APPROVED'), review('lee', 'APPROVED')])
  assert.equal(result.text, 'dana and lee approved this version')
})

test('reviews that could not be read leave the saved flag speaking: a warning is never hidden on a guess', () => {
  const result = flag([review('dana', 'APPROVED')], { readComplete: false })
  assert.deepEqual([result.tone, result.text], ['blocker', 'Changes were requested'])
})

test('on someone else’s PR the machine does not speak for the saved flag', () => {
  assert.equal(flag([review('dana', 'APPROVED')], { role: 'reviewer' }).tone, 'blocker')
})

test('new feedback keeps its own flag, and an approving review or an all-clear run makes it green', () => {
  const attention = { type: 'github_activity', url: 'https://github.com/o/r/pull/48#issuecomment-2' }
  assert.equal(feedbackFlagOf({ attention, decision: null }).text, 'New feedback')
  assert.equal(feedbackFlagOf({ attention: { ...attention, type: 'outside_activity' }, decision: null }).text, 'New feedback', 'a comment from outside the project too')
  assert.equal(feedbackFlagOf({ attention, decision: null, approvedInFeedback: true }).tone, 'clear')
  assert.equal(feedbackFlagOf({ attention: null, decision: null }), null)
})

test('a comment from before the agent was given its points is not new, and one that came later is', () => {
  const attention = { type: 'github_activity', event_at: '2026-11-06T08:00:00Z', detected_at: '2026-11-06T08:30:00Z' }
  const newAfter = (askedAt, note = attention) => feedbackFlagOf({ attention: note, decision: null, askedAt })?.text ?? null
  assert.equal(newAfter('2026-11-06T08:10:00.000Z'), null, 'GitHub’s own time counts, not when Contribute noticed it')
  assert.equal(newAfter('2026-11-06T07:00:00Z'), 'New feedback')
  assert.equal(newAfter('2026-11-06T09:00:00Z', { type: 'outside_activity', detected_at: '2026-11-06T08:00:00Z' }), null, 'without GitHub’s time, when it was noticed')
  assert.equal(newAfter(undefined), 'New feedback', 'an answer that does not say when it was asked hides nothing')
  assert.equal(newAfter('2026-11-06T07:00:00Z', { type: 'github_activity' }), 'New feedback', 'an undated note is not dropped on a guess')
})

test('a comment that arrives while the agent works is new, although the answer was saved after it', () => {
  const attention = { type: 'github_activity', event_at: '2026-11-06T08:11:00Z' }
  const answer = { asked_at: '2026-11-06T08:00:00.000Z', created_at: '2026-11-06T08:20:00Z' }
  assert.equal(feedbackFlagOf({ attention, decision: null, askedAt: answer.asked_at }).text, 'New feedback')
})

// The whole walk over a PR's pages of comments: the page and the comment it ends on.
const by = (id, login, state = 'CHANGES_REQUESTED') => ({ id, state, user: { login } })
function walk(pages, target) {
  let look = { who: [], reference: '', ...target }, number = 1
  for (let turn = 0; turn < 20; turn++) {
    const step = searchStep(look, { items: pages[number - 1], number, hasMore: number < pages.length })
    if (!step.go) return [number, step.show]
    number = step.go; look = step.look
  }
  throw new Error('the walk never ends')
}

test('Read review goes to the comment the note names, else to the newest change request of the people the box names, else to the newest comment', () => {
  const pages = [[by(1, 'kim'), by(2, 'lee')], [by(3, 'Kim'), by(4, 'lee', 'APPROVED'), { id: 5, user: { login: 'bob' } }], [{ id: 6, user: { login: 'bob' } }]]
  assert.deepEqual(walk(pages, { reference: '5' }), [2, 5])
  assert.deepEqual(walk(pages, { who: ['kim'] }), [2, 3], 'the request that stands, not her first one')
  assert.deepEqual(walk(pages, { who: ['kim'], reference: '1' }), [1, 1], 'the note names her own request')
  assert.deepEqual(walk(pages, { who: ['kim'], reference: '5' }), [2, 3], 'never another person’s comment')
  assert.deepEqual(walk(pages, {}), [3, 6])
  assert.deepEqual(walk(pages, { reference: '5', only: true }), [2, 5])
  assert.deepEqual(walk(pages, { reference: '99', only: true }), [3, null], 'one review that is not among them is nobody else’s')
  assert.deepEqual(walk(pages, { who: ['ana'], reference: '99' }), [3, 6])
})

test('a last page with nothing on it never leaves the reader on an empty list', () => {
  assert.deepEqual(walk([[by(1, 'kim'), { id: 2 }], []], {}), [1, 2])
  assert.deepEqual(walk([[by(1, 'kim'), { id: 2 }], []], { who: ['kim'] }), [1, 1])
  assert.deepEqual(walk([[]], {}), [1, null])
})
