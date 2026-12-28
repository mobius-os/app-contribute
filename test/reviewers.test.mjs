import assert from 'node:assert/strict'
import test from 'node:test'
import { countedRows, pendingReviewers, reviewersOf } from '../reviewers.js'

const user = login => ({ __typename: 'User', login })
// GitHub leaves the reviewer empty where a team was asked and the token may not read the organisation.
const team = null
const HEAD = 'a'.repeat(40), OLD = 'b'.repeat(40)
const asked = (who, createdAt) => ({ createdAt, requestedReviewer: who })
const reviewed = (login, state, submittedAt) => ({ state, submittedAt, author: { login } })
const pull = ({ pending = [], events = [], reviews = [] } = {}) => ({
  reviewRequests: { nodes: pending.map(requestedReviewer => ({ requestedReviewer })) },
  timelineItems: { nodes: events },
  reviews: { nodes: reviews },
})
const row = (rows, name) => rows.find(item => item.name === name)

test('a request nobody has answered is waiting, with the day it was made', () => {
  const rows = reviewersOf(pull({ pending: [user('sam')], events: [asked(user('sam'), '2026-11-09T11:20:00Z')] }))
  assert.deepEqual(rows.map(({ name, status, label, tone, again, requestedAt }) => ({ name, status, label, tone, again, requestedAt })),
    [{ name: 'sam', status: 'waiting', label: 'Waiting', tone: '', again: false, requestedAt: '2026-11-09T11:20:00Z' }])
})

test('a new request after an earlier review says another review is awaited, and is never an approval', () => {
  const rows = reviewersOf(pull({
    pending: [user('sam')],
    events: [asked(user('sam'), '2026-11-09T08:00:00Z'), asked(user('sam'), '2026-11-09T12:20:00Z')],
    reviews: [reviewed('sam', 'APPROVED', '2026-11-09T09:00:00Z')],
  }))
  assert.equal(rows.length, 1)
  assert.deepEqual({ status: rows[0].status, label: rows[0].label, again: rows[0].again, requestedAt: rows[0].requestedAt },
    { status: 'waiting_again', label: 'Waiting for another review', again: true, requestedAt: '2026-11-09T12:20:00Z' })
})

test('once they answer, the row carries that one answer', () => {
  const events = [asked(user('ana'), '2026-11-09T08:00:00Z'), asked(user('bo'), '2026-11-09T08:00:00Z'), asked(user('cy'), '2026-11-09T08:00:00Z'), asked(user('di'), '2026-11-09T08:00:00Z')]
  const rows = reviewersOf(pull({ events, reviews: [
    reviewed('ana', 'APPROVED', '2026-11-09T09:00:00Z'), reviewed('bo', 'CHANGES_REQUESTED', '2026-11-09T09:00:00Z'),
    reviewed('cy', 'COMMENTED', '2026-11-09T09:00:00Z'), reviewed('di', 'DISMISSED', '2026-11-09T09:00:00Z')] }))
  assert.deepEqual(['ana', 'bo', 'cy', 'di'].map(name => [row(rows, name).label, row(rows, name).tone]),
    [['Approved', 'is-good'], ['Changes requested', 'is-problem'], ['Commented', ''], ['Dismissed', '']])
})

test('someone who reviewed without being asked is listed with their answer and its day, and the author’s own replies are not', () => {
  const data = pull({ reviews: [reviewed('sam', 'APPROVED', '2026-11-09T09:00:00Z'), reviewed('Me', 'COMMENTED', '2026-11-09T10:00:00Z')] })
  assert.deepEqual(reviewersOf(data, 'me').map(({ name, status, reviewedAt, requestedAt }) => ({ name, status, reviewedAt, requestedAt })),
    [{ name: 'sam', status: 'approved', reviewedAt: '2026-11-09T09:00:00Z', requestedAt: '' }])
})

test('an assignee is never listed: only review requests are', () => {
  const data = { ...pull(), assignees: { nodes: [{ login: 'sam' }] } }
  assert.deepEqual(reviewersOf(data), [])
})

test('a request withdrawn before any answer is not listed; a review that came before it still stands', () => {
  const rows = reviewersOf(pull({
    events: [asked(user('gone'), '2026-11-09T08:00:00Z'), asked(user('old'), '2026-11-09T12:00:00Z')],
    reviews: [reviewed('old', 'APPROVED', '2026-11-09T09:00:00Z')],
  }))
  assert.deepEqual(rows.map(item => [item.name, item.status, item.again, item.reviewedAt]), [['old', 'approved', false, '2026-11-09T09:00:00Z']])
})

test('pending requests come first, then the newest request; a team that was asked is listed without its name', () => {
  const rows = reviewersOf(pull({
    pending: [team, user('late')],
    events: [asked(user('early'), '2026-11-09T07:00:00Z'), asked(team, '2026-11-09T09:00:00Z'), asked(user('late'), '2026-11-09T10:00:00Z')],
    reviews: [reviewed('early', 'COMMENTED', '2026-11-09T08:00:00Z')],
  }))
  assert.deepEqual(rows.map(item => [item.name, item.status, item.requestedAt]), [['late', 'waiting', '2026-11-09T10:00:00Z'], ['A team', 'waiting', '2026-11-09T09:00:00Z'], ['early', 'commented', '2026-11-09T07:00:00Z']])
  assert.deepEqual(pendingReviewers(rows), ['late'], 'a new request can name people only')
})

test('a pending request the events no longer reach is still listed, without a day', () => {
  const rows = reviewersOf(pull({ pending: [user('sam')] }))
  assert.deepEqual(rows.map(item => [item.name, item.status, item.requestedAt]), [['sam', 'waiting', '']])
})

test('logins match whatever their case, and missing pieces of GitHub’s answer change nothing', () => {
  const rows = reviewersOf(pull({ pending: [user('Sam')], events: [asked(user('SAM'), '2026-11-09T11:00:00Z')], reviews: [reviewed('sAm', 'COMMENTED', '2026-11-09T09:00:00Z')] }))
  assert.deepEqual(rows.map(item => [item.status, item.again]), [['waiting_again', true]])
  assert.deepEqual(reviewersOf(null), [])
  assert.deepEqual(reviewersOf({ reviewRequests: null, timelineItems: { nodes: [null, { requestedReviewer: null }] }, reviews: { nodes: [null] } }), [])
})

test('only people still waiting need not be asked again', () => {
  const rows = reviewersOf(pull({ pending: [user('sam')], events: [asked(user('sam'), '2026-11-09T11:00:00Z'), asked(user('ana'), '2026-11-09T11:00:00Z')], reviews: [reviewed('ana', 'APPROVED', '2026-11-09T12:00:00Z')] }))
  assert.deepEqual(pendingReviewers(rows), ['sam'])
  assert.deepEqual(pendingReviewers(null), [])
})

test('the whole review history is read: GitHub’s own latest reviews leave out anyone asked again', () => {
  // The shape of a real PR whose two reviewers were asked again after commenting twice.
  const rows = reviewersOf(pull({
    pending: [user('ana'), user('bo')],
    events: [asked(user('ana'), '2026-11-06T08:00:00Z'), asked(user('bo'), '2026-11-06T08:00:00Z'), asked(user('ana'), '2026-11-09T11:20:00Z'), asked(user('bo'), '2026-11-09T08:15:00Z')],
    reviews: [reviewed('bo', 'COMMENTED', '2026-11-06T09:01:00Z'), reviewed('bo', 'COMMENTED', '2026-11-06T10:51:00Z'), reviewed('ana', 'COMMENTED', '2026-11-06T11:46:00Z'), reviewed('ana', 'COMMENTED', '2026-11-09T08:27:00Z')],
  }))
  assert.deepEqual(rows.map(item => [item.name, item.status, item.again, item.requestedAt]),
    [['ana', 'waiting_again', true, '2026-11-09T11:20:00Z'], ['bo', 'waiting_again', true, '2026-11-09T08:15:00Z']])
})

test('a later comment does not withdraw a verdict, and the latest verdict wins', () => {
  const events = [asked(user('ana'), '2026-11-09T08:00:00Z'), asked(user('bo'), '2026-11-09T08:00:00Z')]
  const rows = reviewersOf(pull({ events, reviews: [
    reviewed('ana', 'APPROVED', '2026-11-09T09:00:00Z'), reviewed('ana', 'COMMENTED', '2026-11-09T10:00:00Z'),
    reviewed('bo', 'CHANGES_REQUESTED', '2026-11-09T09:00:00Z'), reviewed('bo', 'APPROVED', '2026-11-09T11:00:00Z')] }))
  assert.deepEqual(['ana', 'bo'].map(name => row(rows, name).status), ['approved', 'approved'])
  const held = reviewersOf(pull({ events, reviews: [reviewed('ana', 'CHANGES_REQUESTED', '2026-11-09T09:00:00Z'), reviewed('ana', 'COMMENTED', '2026-11-09T10:00:00Z')] }))
  assert.equal(row(held, 'ana').status, 'changes', 'GitHub keeps holding the change request')
})

test('a review that was never submitted (a draft) says nothing', () => {
  const draft = { state: 'PENDING', submittedAt: null, author: { login: 'sam' } }
  assert.deepEqual(reviewersOf(pull({ pending: [user('sam')], events: [asked(user('sam'), '2026-11-09T08:00:00Z')], reviews: [draft] })).map(item => item.status), ['waiting'])
})

test('several teams are one row, and a team that is asked no more has none', () => {
  const events = [asked(team, '2026-11-09T09:00:00Z'), asked(team, '2026-11-09T08:00:00Z')]
  assert.deepEqual(reviewersOf(pull({ pending: [team, team], events })).map(item => [item.name, item.requestedAt]), [['2 teams', '2026-11-09T09:00:00Z']])
  assert.deepEqual(reviewersOf(pull({ events })), [])
})

test('a bot that was asked waits like anyone', () => {
  const rows = reviewersOf(pull({ pending: [{ __typename: 'Bot', login: 'copilot' }] }))
  assert.deepEqual(rows.map(item => [item.name, item.label]), [['copilot', 'Waiting']])
})

// An approval as GitHub lists it, by `by` on `commit`.
const approval = (by, commit, extra = {}) => ({ ...reviewed(by, 'APPROVED', '2026-11-09T09:00:00Z'), fullDatabaseId: '6506187252', authorCanPushToRepository: true, commit: commit && { oid: commit }, ...extra })
const labels = (reviews, standing) => countedRows(reviewersOf(pull({ reviews }), 'me', HEAD), standing).map(item => [item.label, item.tone])

test('an approval that does not count towards the merge never reads Approved', () => {
  assert.deepEqual(labels([approval('sam', HEAD)]), [['Approved', 'is-good']])
  assert.deepEqual(labels([approval('sam', OLD)]), [['Approved an older version', '']])
  assert.deepEqual(labels([approval('sam', null)]), [['Approved an older version', '']], 'the commit is gone after a force-push')
  assert.deepEqual(labels([approval('sam', HEAD, { authorCanPushToRepository: false })]), [['Approved, does not count', '']], 'no write access')
  assert.deepEqual(labels([approval('helper', HEAD, { author: { login: 'helper', __typename: 'Bot' } })]), [['Approved, does not count', '']])
})

test('an older approval of the same work counts, and on a PR that is over nothing is counted any more', () => {
  const older = [approval('Sam', OLD)], good = [['Approved', 'is-good']]
  assert.deepEqual(labels(older, { state: 'author.approved', carriedFrom: [{ by: 'sam', commit: OLD }] }), good)
  assert.deepEqual(labels(older, { state: 'author.approval_stale', carriedFrom: [{ by: 'ana', commit: OLD }] }), [['Approved an older version', '']])
  for (const state of ['merged', 'closed']) assert.deepEqual(labels(older, { state, carriedFrom: [] }), good, state)
  assert.deepEqual(labels([reviewed('sam', 'CHANGES_REQUESTED', '2026-11-09T09:00:00Z')], { state: 'merged' }), [['Changes requested', 'is-problem']])
})

test('a row names the review it can open, also while the same person is asked again', () => {
  const rows = reviewersOf(pull({ pending: [user('sam'), user('new')], events: [asked(user('sam'), '2026-11-09T12:00:00Z')], reviews: [approval('sam', OLD)] }), 'me', HEAD)
  assert.deepEqual(rows.map(item => [item.name, item.reviewId]), [['sam', '6506187252'], ['new', '']])
})
