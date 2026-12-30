// Activity's feed: who did what to which PR, newest first, by day, out of what the app already holds.
import assert from 'node:assert/strict'
import test from 'node:test'
import { activityEvents, byDay } from '../activity.js'

// Days are the reader's own; these tests read them in UTC.
process.env.TZ = 'UTC'

const NOW = Date.parse('2026-12-29T15:00:00Z')
const at = hours => new Date(NOW - hours * 60 * 60 * 1000).toISOString()
const project = { key: 'widgets', name: 'Widgets' }
const pr = (number, extra = {}) => ({ number, title: `Change ${number}`, repository: { nameWithOwner: 'acme/widgets' }, author: { login: 'sam' }, createdAt: at(1), ...extra })
const said = events => events.map(event => `${event.who} ${event.verb}${event.times > 1 ? ` ×${event.times}` : ''} #${event.pr.number}`)

test('a PR tells who opened it, each person\'s newest review, its comments and its merge, newest first', () => {
  const merged = pr(1, {
    createdAt: at(30), mergedAt: at(1), mergedBy: { login: 'lee' },
    latestReviews: { nodes: [{ state: 'APPROVED', author: { login: 'lee' }, submittedAt: at(3) }, { state: 'CHANGES_REQUESTED', author: { login: 'kim' }, submittedAt: at(4) },
      { state: 'COMMENTED', author: { login: 'ana' }, submittedAt: at(5) }, { state: 'PENDING', author: { login: 'me' }, submittedAt: at(2) }, { state: 'DISMISSED', author: { login: 'bob' }, submittedAt: at(2) }] },
    comments: { nodes: [{ author: { login: 'sam' }, createdAt: at(6) }, null] },
  })
  const events = activityEvents([{ project, pr: merged }], NOW)
  assert.deepEqual(said(events), ['lee merged #1', 'lee approved #1', 'kim asked for changes #1', 'ana reviewed #1', 'sam commented #1', 'sam opened #1'],
    'a pending or dismissed review is not news')
  assert.deepEqual(events.map(event => event.kind), ['merge', 'review', 'review', 'review', 'comment', 'open'])
  assert.equal(events[1].state, 'APPROVED', 'a review keeps its state, for its mark')
  assert.ok(events.every(event => event.project === project && event.pr === merged))
  // A draft says so; nobody named is Someone; a merge GitHub did not attribute is its author's.
  assert.deepEqual(said(activityEvents([{ project, pr: pr(2, { isDraft: true, author: null, createdAt: at(2), mergedAt: at(1) }) }], NOW)), ['Someone merged #2', 'Someone opened a draft #2'])
})

test('what one person did to one PR in the same way on the same day is one row, with how many times', () => {
  const comments = (...hours) => ({ nodes: hours.map(hour => ({ author: { login: 'sam' }, createdAt: at(hour) })) })
  const rows = [
    { project, pr: pr(1, { createdAt: at(200), comments: comments(1, 2, 3, 20) }) },
    { project, pr: pr(2, { createdAt: at(200), comments: { nodes: [{ author: { login: 'sam' }, createdAt: at(2) }, { author: { login: 'kim' }, createdAt: at(2.5) }] } }) },
  ]
  const events = activityEvents(rows, NOW)
  // Today (15:00 UTC, the hours before) three comments on #1 are one row; yesterday's is its own; another PR or person is another row.
  assert.deepEqual(said(events), ['sam commented ×3 #1', 'sam commented #2', 'kim commented #2', 'sam commented #1'])
  assert.equal(new Set(events.map(event => event.key)).size, events.length, 'each row has a key of its own')
  assert.equal(events[0].at, Date.parse(at(1)), 'the folded row stands at its newest time')
})

test('a PR that merged a moment ago and is still among the open ones is told once', () => {
  const open = pr(1, { createdAt: at(2), comments: { nodes: [{ author: { login: 'sam' }, createdAt: at(1) }] } })
  const events = activityEvents([{ project, pr: open }, { project, pr: { ...pr(1, { createdAt: at(2), mergedAt: at(0.5), mergedBy: { login: 'lee' } }) } }], NOW)
  assert.deepEqual(said(events), ['lee merged #1', 'sam commented #1', 'sam opened #1'])
})

test('the feed keeps the last week only, and leaves out what has no time', () => {
  const rows = [{ project, pr: pr(1, { createdAt: at(7 * 24 + 1), comments: { nodes: [{ author: { login: 'sam' }, createdAt: at(7 * 24 - 1) }, { author: { login: 'kim' }, createdAt: '' }] } }) }]
  assert.deepEqual(said(activityEvents(rows, NOW)), ['sam commented #1'])
  assert.deepEqual(activityEvents([], NOW), [])
})

test('the rows stand under their day: Today, Yesterday, then the day\'s name, in their order', () => {
  const events = activityEvents([{ project, pr: pr(1, { createdAt: at(50), comments: { nodes: [{ author: { login: 'sam' }, createdAt: at(1) }, { author: { login: 'kim' }, createdAt: at(2) }, { author: { login: 'ana' }, createdAt: at(20) }] } }) }], NOW)
  const days = byDay(events, NOW)
  assert.deepEqual(days.map(day => [day.label, day.events.map(event => event.who)]), [['Today', ['sam', 'kim']], ['Yesterday', ['ana']], [days[2].label, ['sam']]])
  assert.match(days[2].label, /Sun/, 'an older day says which day it was')
  assert.equal(new Set(days.map(day => day.key)).size, 3)
})
