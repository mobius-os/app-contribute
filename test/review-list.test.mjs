import assert from 'node:assert/strict'
import test from 'node:test'
import { DESK_VIEWS, deskCounts, railBadge } from '../desk.js'
import { standingFor } from '../pr-standing.js'
import { changedReviewRuns, classifyReview, loadReviewPulls, pendingRespondStarts, readReviewPulls, respondEntries, reviewCounts, reviewEntries, reviewKey, reviewNotes, reviewedPulls, withRespondStart, withReviewRun } from '../review-list.js'
import { SAVED, createPullStore } from '../pull-store.js'

const HEAD = 'a'.repeat(40)
const run = (extra = {}) => ({ id: 'r', state: 'complete', execution_state: 'completed', chat_id: 'c', created_at: '2026-11-03T22:00:00Z', ...extra })
const item = (state, extra = {}) => ({ repo: 'mobius-os/mobius', number: 2019, head_sha: HEAD, base_ref: 'main', title: 'Update bundled agent runtimes', state, ...extra })
// The PR as GitHub returns it now (PR_FIELDS).
const live = (extra = {}) => ({ number: 2019, state: 'OPEN', headRefOid: HEAD, baseRefName: 'main', mergeable: 'MERGEABLE', author: { login: 'someone-else' },
  repository: { nameWithOwner: 'mobius-os/mobius', viewerPermission: 'WRITE' }, latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null,
  reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, ...extra })
const read = (review, pr = live(), login = 'owner') => {
  const entry = { run: review.run || run({ items: [review.item || review] }), item: review.item || review }
  if (!entry.run.items) entry.run.items = [entry.item]
  return classifyReview(entry, { login, live: pr, runs: [entry.run] })
}
const labels = result => result.chips.map(chip => chip.label)

test('a live Respond conversation on a reviewed PR reads as an agent working on it', () => {
  const entry = { run: run({ items: [item('all_clear')] }), item: item('all_clear') }
  const chats = [{ repo: 'Mobius-OS/Mobius', number: 2019, state: 'running', chat_id: 'c2' }]
  assert.equal(classifyReview(entry, { login: 'owner', live: live(), runs: [entry.run], chats }).bucket, 'running')
  assert.notEqual(classifyReview(entry, { login: 'owner', live: live(), runs: [entry.run] }).bucket, 'running')
})

test('each PR appears once, with its newest review, newest first', () => {
  const runs = [
    run({ id: 'old', created_at: '2026-11-01T10:00:00Z', items: [item('all_clear'), item('all_clear', { number: 7 })] }),
    run({ id: 'new', created_at: '2026-11-03T10:00:00Z', items: [item('needs_you')] }),
  ]
  const entries = reviewEntries(runs)
  assert.deepEqual(entries.map(entry => [entry.id, entry.run.id]), [['mobius-os/mobius#2019', 'new'], ['mobius-os/mobius#7', 'old']])
  assert.equal(reviewKey('Mobius-OS/Mobius', 5), 'mobius-os/mobius#5')
  assert.deepEqual(reviewEntries(null), [])
})

test("a request for changes is the author's move, until the PR is pushed again", () => {
  const requested = item('needs_you', { verdict_proposal: { state: 'posted', event: 'REQUEST_CHANGES', head_sha: HEAD } })
  const waiting = read(requested)
  assert.equal(waiting.bucket, 'done')
  assert.deepEqual(labels(waiting), ['Waiting on someone-else'])
  const pushed = read(requested, live({ headRefOid: 'b'.repeat(40), viewerLatestReview: { state: 'CHANGES_REQUESTED', commit: { oid: HEAD } } }))
  assert.deepEqual([pushed.bucket, labels(pushed)], ['waiting', ['New commits · review again']])
})

test('new commits after an approval bring it back too; a reply alone does not', () => {
  const approved = item('all_clear', { verdict_proposal: { state: 'posted', event: 'APPROVE', head_sha: HEAD } })
  assert.equal(read(approved, live({ headRefOid: 'b'.repeat(40), viewerLatestReview: { state: 'APPROVED', commit: { oid: HEAD } } })).bucket, 'waiting')
  const requested = item('needs_you', { verdict_proposal: { state: 'posted', event: 'REQUEST_CHANGES', head_sha: HEAD } })
  assert.equal(read(requested, live({ reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: { login: 'someone-else' } }] } }] } })).bucket, 'done')
})

test('what waits on you stays in progress: a draft to send, findings on your own PR, a question', () => {
  const drafted = read(item('verdict_pending', { verdict_proposal: { state: 'proposed', event: 'APPROVE', head_sha: HEAD } }))
  assert.deepEqual([drafted.bucket, drafted.confirm, labels(drafted)], ['waiting', true, ['Draft to send']])
  assert.deepEqual(labels(read(item('needs_you', { summary: 'P1' }), live({ author: { login: 'Owner' } }))), ['Findings'], 'your own PR: the fixing is yours')
  const question = read({ run: run({ state: 'running', execution_state: 'awaiting_owner' }), item: item('needs_you') })
  assert.equal(question.bucket, 'waiting')
})

test('an agent at work is running, even while its chat waits on its reviewer helper; one that was interrupted or failed has stalled; one you stopped is done', () => {
  const working = read({ run: run({ state: 'running', execution_state: 'running' }), item: item('reviewing') })
  assert.deepEqual([working.bucket, labels(working)], ['running', ['Agent working']])
  const waitingOnHelper = read({ run: run({ state: 'reviewing', execution_state: 'completed', created_at: new Date(Date.now() - 5 * 60000).toISOString() }), item: item('reviewing') })
  assert.deepEqual([waitingOnHelper.bucket, labels(waitingOnHelper)], ['running', ['Agent working']])
  const parked = read({ run: run({ state: 'reviewing', execution_state: 'completed' }), item: item('reviewing') })
  assert.deepEqual([parked.bucket, labels(parked)], ['running', ['Agent waiting']], 'a review whose chat waits is not said to be working')
  const stuck = read({ run: run({ state: 'reviewing', execution_state: 'interrupted' }), item: item('reviewing') })
  assert.deepEqual([stuck.bucket, labels(stuck)], ['stalled', ['Agent did not finish']])
  assert.equal(read({ run: run({ state: 'running', execution_state: 'stopped' }), item: item('reviewing') }).bucket, 'done')
})

test('a PR that is no longer open is history, whatever its review said', () => {
  assert.deepEqual(labels(read(item('needs_you'), live({ state: 'MERGED' }))), ['Merged'])
  assert.deepEqual(labels(read(item('verdict_pending'), live({ state: 'CLOSED' }))), ['Closed'])
  assert.equal(read(item('verdict_pending'), live({ state: 'CLOSED' })).bucket, 'done')
})

test('a clean private review is done, and a push after it puts the PR back to review', () => {
  const clean = item('all_clear')
  const done = read(clean)
  assert.deepEqual([done.bucket, done.confirm, labels(done)], ['done', false, ['Kept private']], 'nothing to send: it does not wait on you')
  const moved = read(clean, live({ headRefOid: 'b'.repeat(40) }))
  assert.deepEqual([moved.bucket, labels(moved)], ['waiting', ['New commits · review again']])
  assert.equal(read(clean, live({ headRefOid: 'b'.repeat(40), author: { login: 'owner' } })).bucket, 'done', 'your own PR is not nagged about an older clean check')
})

test('a review saved without its PR\'s title reads it from GitHub once the PR is read, and keeps a saved one', () => {
  const untitled = { ...item('all_clear'), title: '' }
  const entry = { run: run({ items: [untitled] }), item: untitled }
  const read = classifyReview(entry, { login: 'owner', live: live({ title: 'Real title on GitHub' }), runs: [entry.run] })
  assert.equal(read.item.title, 'Real title on GitHub')
  assert.equal(read.pull.title, 'Real title on GitHub', 'the row also reads the PR\'s author and state from it')
  assert.equal(untitled.title, '', 'the saved review is not changed')
  const saved = { run: run({ items: [item('all_clear')] }), item: item('all_clear') }
  assert.equal(classifyReview(saved, { login: 'owner', live: live({ title: 'Renamed on GitHub' }), runs: [saved.run] }).item.title, 'Update bundled agent runtimes')
  assert.equal(classifyReview(entry, { login: 'owner', live: null, runs: [entry.run] }).item, undefined, 'a PR GitHub did not return stays as saved')
})

test('a PR GitHub did not return is unknown, never classified from the saved review', () => {
  const entry = { run: run(), item: item('verdict_pending') }
  const unknown = classifyReview(entry, { login: 'owner', live: null, runs: [entry.run] })
  assert.deepEqual([unknown.bucket, unknown.confirm, labels(unknown)], ['unknown', false, ['Couldn’t read']])
  assert.deepEqual(reviewCounts([{ bucket: 'waiting' }, { bucket: 'waiting', confirm: true }, { bucket: 'running' }, { bucket: 'done' }, { bucket: 'unknown' }, { bucket: 'checking' }]),
    { waiting: 2, confirm: 1, running: 1, stalled: 0, unknown: 1, done: 1 })
})

test('every PR is read live in batches of 25, together, and only what GitHub returned is known', async () => {
  const sent = []
  const previous = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    const query = JSON.parse(options.body).query
    sent.push(query)
    const first = sent.length === 1
    const count = (query.match(/p\d+:repository/g) || []).length
    return { ok: true, json: async () => ({ data: Object.fromEntries(Array.from({ length: count }, (_, index) => [`p${index}`, { pullRequest: index === 1 && first ? null : live({ number: index }) }])) }) }
  }
  try {
    const refs = [...Array.from({ length: 30 }, (_, index) => ({ repo: 'o/r', number: index + 1 })), { repo: 'not a repo', number: 1 }, { repo: 'o/r', number: -3 }]
    const { pulls: read, failed } = await loadReviewPulls('token', refs)
    assert.equal(sent.length, 2, 'two bounded batches for 30 PRs')
    assert.deepEqual(failed, [])
    assert.match(sent[0], /latestOpinionatedReviews/, 'the read carries what the PR machine needs')
    assert.doesNotMatch(sent.join(' '), /not a repo|number:-3/)
    assert.equal(read.size, 29, 'the PR GitHub did not return stays unknown')
    assert.equal(read.has('o/r#2'), false)
    assert.equal((await loadReviewPulls('token', [])).pulls.size, 0)
    // A batch GitHub does not answer is asked once more; one that fails twice is `failed`, and every answered batch still counts.
    let calls = 0
    let refuse = query => false
    globalThis.fetch = async (url, options) => {
      calls += 1
      if (refuse(JSON.parse(options.body).query)) return { ok: false }
      const count = (JSON.parse(options.body).query.match(/p\d+:repository/g) || []).length
      return { ok: true, json: async () => ({ data: Object.fromEntries(Array.from({ length: count }, (_, index) => [`p${index}`, { pullRequest: live({ number: index }) }])) }) }
    }
    refuse = () => calls === 2
    assert.deepEqual((await loadReviewPulls('token', refs)).failed, [], 'a batch that failed once is read again')
    refuse = query => query.includes('number:30)')
    const half = await loadReviewPulls('token', refs)
    assert.deepEqual([half.pulls.size, half.failed.length], [25, 5], 'the answered batch counts; the one that failed twice is failed')
    assert.equal(half.pulls.has('o/r#30'), false)
    // Nothing answered at all is a failed read.
    globalThis.fetch = async () => ({ ok: false })
    await assert.rejects(() => loadReviewPulls('token', [{ repo: 'o/r', number: 1 }]), /Could not read/)
  } finally { globalThis.fetch = previous }
})

test('a read of some PRs replaces just those: one GitHub did not return is unknown again, the others keep their last read', async () => {
  const previous = globalThis.fetch
  let missing = new Set()
  const answering = async (url, options) => {
    const query = JSON.parse(options.body).query
    const numbers = [...query.matchAll(/pullRequest\(number:(\d+)\)/g)].map(match => Number(match[1]))
    return { ok: true, json: async () => ({ data: Object.fromEntries(numbers.map((number, index) => [`p${index}`, { pullRequest: missing.has(number) ? null : live({ number, state: 'OPEN' }) }])) }) }
  }
  globalThis.fetch = answering
  const refs = [1, 2, 3].map(number => ({ repo: 'o/r', number }))
  // The app's one copy of each PR, and what the reads said that it cannot (reviewNotes); a read answers the PRs known after it.
  const store = createPullStore()
  let notes = new Map()
  const knownAfter = async keys => {
    notes = reviewNotes(notes, await readReviewPulls('token', refs, keys, null, { store }))
    return reviewedPulls(refs.map(ref => reviewKey(ref.repo, ref.number)), { store, saved: new Map(), notes })
  }
  const keysOf = pulls => [...pulls.keys()].sort()
  try {
    const everything = await knownAfter(null)
    assert.deepEqual(keysOf(everything), ['o/r#1', 'o/r#2', 'o/r#3'])
    // GitHub no longer returns PR 1 (permission lost, deleted): the targeted read of PRs 1 and 2 finds only PR 2.
    missing = new Set([1])
    const partial = await knownAfter(new Set(['o/r#1', 'o/r#2']))
    assert.deepEqual(keysOf(partial), ['o/r#2', 'o/r#3'], 'PR 1 kept its old read instead of becoming unknown')
    assert.equal(partial.get('o/r#3'), everything.get('o/r#3'), 'a PR nobody asked about lost its last read')
    assert.deepEqual(keysOf(everything), ['o/r#1', 'o/r#2', 'o/r#3'], 'the earlier read was changed')
    // A read GitHub cannot answer fails, whether it asked for some PRs or all (see loadReviewPulls): the hub's failed handler keeps what the last read said.
    globalThis.fetch = async () => ({ ok: false })
    await assert.rejects(() => knownAfter(new Set(['o/r#3'])), /Could not read/)
    await assert.rejects(() => knownAfter(null), /Could not read/)
    // Another screen's later read does return PR 1: it is known again, as that read found it.
    store.take([live({ number: 1, title: 'Back again', repository: { nameWithOwner: 'o/r' } })], store.issue())
    assert.equal(reviewedPulls(['o/r#1'], { store, saved: new Map(), notes }).get('o/r#1').title, 'Back again')
    // A read of everything that GitHub answers replaces the whole set.
    globalThis.fetch = answering
    missing = new Set([1, 2, 3])
    assert.equal((await knownAfter(null)).size, 0)
  } finally { globalThis.fetch = previous }
})

test('Activity holds the agent runs: its Agents count says how many are running; a run waiting on you counts in the Inbox', () => {
  assert.ok(DESK_VIEWS.some(view => view.key === 'runs' && view.label === 'Activity'))
  assert.equal(railBadge('runs', { reviewsRunning: 3 }), 3)
  assert.equal(railBadge('runs', {}), 0)
  // A review of someone else's PR with new commits since it: its shared decision is "review again".
  const again = { role: 'reviewer', turn: 'you', state: 'reviewer.re_review', next: 'review' }
  const entries = [{ ...row(7, 'o/r', 'waiting', []), decision: again }, row(8, 'o/r', 'running', []), row(9, 'o/r', 'done', [])]
  const counts = deskCounts({ reviews: reviewCounts(entries), reviewEntries: entries })
  assert.deepEqual([counts.again, counts.reviewsRunning, counts.reviewsFinished], [1, 1, 1], 'Finished is only what is over: not what waits on you')
  assert.deepEqual([deskCounts().again, deskCounts().reviewsRunning], [0, 0])
})

import { frontendModules, renderModule } from './render-harness.mjs'

// SSR cannot press a filter: `pressed` starts Activity's filter on it instead.
let renderer
const screens = () => (renderer ||= renderModule(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { DeskRail } from './ui/Desk.jsx'
  import { DeskView } from './ui/DeskViews.jsx'
  export const rail = props => renderToStaticMarkup(React.createElement(DeskRail, props))
  export const view = (props, pressed = '') => {
    const useState = React.useState
    React.useState = initial => useState(pressed && initial === 'all' ? pressed : initial)
    try { return renderToStaticMarkup(React.createElement(DeskView, props)) } finally { React.useState = useState }
  }
`))

const projects = [
  { key: 'mobius', name: 'Möbius', kind: 'platform', canonical_repo: 'mobius-os/mobius', reviewRequests: [] },
  { key: 'you', name: 'mobius.you', kind: 'platform', canonical_repo: 'mobius-os/mobius.you', reviewRequests: [] },
]
const row = (number, repo, bucket, chips, extra = {}) => ({ id: reviewKey(repo, number), at: 1, bucket, chips, run: { created_at: '2026-11-03T22:00:00Z' }, item: { repo, number, title: `Review of ${number}`, ...extra } })
const reviews = (entries, checking = false) => ({ entries, checking, counts: reviewCounts(entries) })
const base = { view: 'runs', projects, records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', runs: [], onOpenProject() {}, onOpenPull() {} }

// Activity's sections as "label count", and the filter that is pressed.
const sectionsOf = html => [...html.matchAll(/<section class="co-envelope co-step(?: is-quiet)?" aria-label="([^"]+)"><h3><button[^>]*><span>[^<]*<\/span><b>(\d+)<\/b>/g)].map(([, label, count]) => `${label} ${count}`)
const pressedOf = html => /aria-pressed="true">([A-Za-z]+)/.exec(html)?.[1]

test('Activity shows the agents at work first, keeps the finished runs under Agents, leaves what waits on you to the Inbox, and loses no run the Inbox does not list', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { view } = await screens()
  const running = row(2021, 'mobius-os/mobius', 'running', [{ label: 'Reviewing', tone: 'running' }])
  const waiting = row(2005, 'mobius-os/mobius', 'waiting', [{ label: 'Needs you', tone: 'owner' }])
  // A review that did not finish on a PR that waits on its reviewers: the PR's next move is not yours, so the Inbox leaves it out.
  const unfinished = { ...row(2007, 'mobius-os/mobius', 'stalled', [{ label: 'Review not finished', tone: 'problem' }]), decision: { state: 'author.waiting_review', turn: 'other' } }
  const done = row(239, 'mobius-os/mobius.you', 'done', [{ label: 'Merged', tone: 'good' }])
  const entries = reviews([running, waiting, unfinished, done])
  const all = view({ ...base, reviews: entries })
  assert.equal(pressedOf(all), 'All', 'the view opens on everything')
  assert.deepEqual(sectionsOf(all), ['Agents at work 1'])
  assert.match(all, /aria-pressed="false">Agents<span class="co-pr-filter-count">1</)
  assert.match(all, /Review of 2021/)
  assert.doesNotMatch(all, /Review of (2005|2007|239)/, 'what is over is one filter away, not in the way')
  const agents = view({ ...base, reviews: entries }, 'agents')
  assert.deepEqual(sectionsOf(agents), ['Agents at work 1', 'Finished 2'])
  assert.match(agents, /Review of 2007/)
  assert.match(agents, /co-row-status is-good"><svg[\s\S]*?<\/svg>merged/)
  assert.doesNotMatch(agents, /Review of 2005/)
  assert.match(view({ ...base, view: 'needs', reviews: entries, projects: [{ ...projects[0], incomingReviews: [] }] }), /Review of 2005/, 'it is in the Inbox instead')
  assert.deepEqual(sectionsOf(view({ ...base, reviews: reviews([waiting]) }, 'agents')), [])
  assert.match(view({ ...base, reviews: reviews([]) }, 'agents'), /No agent runs/)
})

test('a PR GitHub could not be read has a quiet section of its own under Agents, with Try again, not among the finished', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { view } = await screens()
  const unread = row(2008, 'mobius-os/mobius', 'unknown', [{ label: 'Couldn’t read', tone: 'quiet' }])
  const html = view({ ...base, reviews: { ...reviews([unread, row(239, 'mobius-os/mobius.you', 'done', [])]), retry() {} } }, 'agents')
  assert.deepEqual(sectionsOf(html), ['Finished 1', 'GitHub did not answer 1'])
  assert.match(html, /<section class="co-envelope co-step is-quiet" aria-label="GitHub did not answer">/, 'folded: an old repository that is gone keeps them here')
  assert.match(html, />Try reading them again</)
  // GitHub answered for this one, but not with its reviews: where it stands is as unknown as before.
  const partly = { ...row(2009, 'mobius-os/mobius', 'waiting', [{ label: 'Couldn’t read', tone: 'problem' }]), decision: { state: 'unknown', turn: 'you' } }
  assert.deepEqual(sectionsOf(view({ ...base, reviews: { ...reviews([partly]), retry() {} } }, 'agents')), ['GitHub did not answer 1'])
  assert.doesNotMatch(view({ ...base, reviews: reviews([unread]) }), /GitHub did not answer/, 'All lists only the agents at work')
})

test('a repository the desk does not know still lists its runs, and the search and the read say so', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { view } = await screens()
  const html = view({ ...base, reviews: reviews([row(239, 'mobius-os/mobius.you', 'done', [{ label: 'Approved', tone: 'good' }]), row(5, 'someone/else', 'done', [{ label: 'Review clear', tone: 'good' }])]) }, 'agents')
  assert.deepEqual(sectionsOf(html), ['Finished 2'])
  assert.match(html, /co-desk-row-over">mobius\.you · #239/)
  assert.match(html, /co-desk-row-over">else · #5/)
  assert.match(html, /co-row-status is-good"><svg[\s\S]*?<\/svg>approved/)
  assert.match(view({ ...base, query: 'zzz', reviews: reviews([row(239, 'mobius-os/mobius.you', 'done', [])]) }, 'agents'), /Nothing matches your search/)
  assert.match(view({ ...base, reviews: reviews([row(1, 'o/r', 'checking', [])], true) }, 'agents'), /Reading what happened/)
})

test('a review row reads like every desk row: repository · #number · who · when, the title, its status; a missing title reads Pull request #n only until its PR is read', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { view } = await screens()
  const pull = { title: 'Read from GitHub', author: { login: 'someone-else' }, state: 'MERGED' }
  const html = view({ ...base, reviews: reviews([{ ...row(112, 'mobius-os/mobius', 'done', [{ label: 'Merged', tone: 'good' }], { title: 'Read from GitHub' }), pull }]) }, 'agents')
  assert.match(html, /co-desk-row-over">Möbius · #112 · <span class="co-who">[\s\S]*?someone-else<\/span> · you reviewed <time/)
  assert.match(html, /co-desk-row-title">Read from GitHub</)
  assert.ok(html.indexOf('co-desk-row-title') < html.indexOf('co-row-status'))
  assert.match(view({ ...base, reviews: reviews([row(113, 'mobius-os/mobius', 'done', [], { title: '' })]) }, 'agents'), /Pull request #113/, 'a PR GitHub could not read keeps the plain fallback')
})

test('a long list of runs shows eight and the way to the rest, and the rail names Activity with a spinner while agents work', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { view, rail } = await screens()
  const many = Array.from({ length: 11 }, (_, index) => row(100 + index, 'mobius-os/mobius', 'done', [{ label: 'Approved', tone: 'good' }]))
  const html = view({ ...base, reviews: reviews(many) }, 'agents')
  assert.match(html, /Show 3 more/)
  assert.equal((html.match(/co-desk-row"/g) || []).length, 8)
  const sidebar = rail({ view: 'runs', counts: { reviewsRunning: 1 }, projects: [], attention: {}, selectedKey: '', onView() {}, onOpenProject() {} })
  assert.match(sidebar, /Activity/)
  assert.match(sidebar, /co-arc/)
  assert.match(sidebar, /co-rail-total">1 running</)
  const idle = rail({ view: 'needs', counts: {}, projects: [], attention: {}, selectedKey: '', onView() {}, onOpenProject() {} })
  assert.doesNotMatch(idle, /co-arc|running</)
})

test('an Inbox row offers the fix when your own review of your own PR found problems at its current version', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { view } = await screens()
  const head = 'a'.repeat(40)
  const pr = { number: 2005, title: 'Follow a lost update', headRefOid: head, baseRefName: 'main', author: { login: 'owner' }, repository: { nameWithOwner: 'mobius-os/mobius', viewerPermission: 'WRITE' }, comments: { totalCount: 1 }, isDraft: false, labels: { nodes: [] },
    state: 'OPEN', mergeable: 'MERGEABLE', latestOpinionatedReviews: { nodes: [] }, reviewThreads: { nodes: [] } }
  const project = { ...projects[0], incomingReviews: [pr] }
  const feedback = { id: 'f', kind: 'public_attention', label: 'Feedback on 2005', record: { repo: 'mobius-os/mobius', number: 2005 } }
  const found = { id: 'r', created_at: '2026-11-04T07:00:00Z', state: 'needs_you', execution_state: 'completed', items: [{ repo: 'mobius-os/mobius', number: 2005, base_ref: 'main', head_sha: head, state: 'needs_you', summary: 'Three problems.' }] }
  const base = { view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [feedback], lastLooked: '', query: '', runs: [found], onOpenProject() {}, onOpenPull() {}, onOpenRecord() {} }
  const html = view(base)
  // The row's own button, outlined like every row's, says it in one word; its full name is for a screen reader and the tooltip.
  assert.match(html, /<button type="button" class="co-btn co-desk-row-action" aria-label="Fix these findings: Feedback on 2005" title="Fix these findings">Fix<\/button>/)
  // Not on a version the review did not see, not when set aside, not when it found nothing, not on a PR that is not yours.
  assert.doesNotMatch(view({ ...base, projects: [{ ...project, incomingReviews: [{ ...pr, headRefOid: 'b'.repeat(40) }] }] }), /Fix these findings/)
  assert.doesNotMatch(view({ ...base, ignored: { [`mobius-os/mobius#2005@${head}`]: { reason: 'Not a problem' } } }), /Fix these findings/)
  assert.doesNotMatch(view({ ...base, runs: [{ ...found, items: [{ ...found.items[0], state: 'all_clear' }] }] }), /Fix these findings/)
  assert.doesNotMatch(view({ ...base, login: 'someone-else' }), /Fix these findings/)
  // The machine owns the button: a prepared fix waiting for your Push already deals with these findings.
  const fix = { id: 'a', state: 'proposed', head_sha: 'f'.repeat(40), from_sha: head }
  assert.doesNotMatch(view({ ...base, runs: [{ ...found, items: [{ ...found.items[0], repair_attempts: [fix] }] }] }), /Fix these findings/)
  assert.doesNotMatch(view({ ...base, runs: [] }), /Fix these findings/)
})

test('only a review that changed state moves its PR: not a new run, not a turn of its conversation', () => {
  const working = run({ id: 'a', state: 'reviewing', execution_state: 'running', items: [item('reviewing')] })
  assert.deepEqual(changedReviewRuns(null, [working]), [], 'the first read has nothing to compare with')
  assert.deepEqual(changedReviewRuns([working], [working, run({ id: 'b', items: [item('reviewing', { number: 7 })] })]), [], 'a new run is not a change')
  const turnEnded = { ...working, execution_state: 'completed' }
  assert.deepEqual(changedReviewRuns([working], [turnEnded]), [], 'a review chat ending its turn moves nothing on the PR')
  const verdictReady = { ...working, state: 'needs_you', items: [item('verdict_pending', { verdict_proposal: { state: 'proposed' } })] }
  assert.deepEqual(changedReviewRuns([working], [verdictReady]), [{ repo: 'mobius-os/mobius', number: 2019, verdictPosted: false }])
  const posted = { ...verdictReady, state: 'complete', items: [item('all_clear', { verdict_proposal: { state: 'posted' } })] }
  assert.deepEqual(changedReviewRuns([verdictReady], [posted]), [{ repo: 'mobius-os/mobius', number: 2019, verdictPosted: true }])
})

test('an action\'s answer replaces its run in place, or comes first when the run is new', () => {
  const [a, b] = [run({ id: 'a' }), run({ id: 'b' })]
  const changed = { ...a, state: 'reviewing' }
  assert.deepEqual(withReviewRun([a, b], changed), [changed, b])
  assert.deepEqual(withReviewRun([b], a).map(entry => entry.id), ['a', 'b'])
})

// ---- a Respond conversation the owner just started
const startedChat = (extra = {}) => ({ repo: 'mobius-os/mobius', number: 2019, chat_id: 'c', state: 'running', at: 1000, ...extra })

test('a started Respond conversation stands in for its PR until the platform lists it', () => {
  const started = [startedChat()]
  assert.deepEqual(pendingRespondStarts(started, [], 5000, 60000), started, 'not listed yet: still shown as at work')
  assert.deepEqual(pendingRespondStarts(started, [{ repo: 'Mobius-OS/Mobius', number: 2019, chat_id: 'c', state: 'running' }], 5000, 60000), [],
    'once a read names the PR (in any letter case), the platform answer is the one shown')
  assert.deepEqual(pendingRespondStarts(started, [{ repo: 'mobius-os/mobius', number: 2020, chat_id: 'd', state: 'running' }], 5000, 60000), started,
    'another PR listed does not answer for this one')
})

test('a started Respond conversation the platform never lists stops looking busy after the grace', () => {
  assert.deepEqual(pendingRespondStarts([startedChat()], [], 1000 + 60000, 60000), [])
  assert.deepEqual(pendingRespondStarts(undefined, undefined, 0, 60000), [])
})

test('starting Respond again on the same PR replaces the earlier start, never doubles it', () => {
  const first = startedChat({ at: 1 })
  const next = withRespondStart([first, startedChat({ number: 7, chat_id: 'e' })], startedChat({ repo: 'MOBIUS-OS/mobius', at: 2 }))
  assert.deepEqual(next.map(chat => [chat.number, chat.at]), [[7, 1000], [2019, 2]], 'the other PR stays; this PR keeps only its newest start')
  assert.ok(!next.includes(first))
})

// ---- a Respond conversation on a PR with no review of its own is an agent run, whatever it is doing
const respondOn = (state, extra = {}) => ({ repo: 'Mobius-OS/Mobius', number: 2019, chat_id: 'c', state, at: 500, ...extra })

test('a standalone Respond conversation stays a visible agent run when its question turns it from working to waiting on you', () => {
  const pulls = [{ repository: { nameWithOwner: 'mobius-os/mobius' }, number: 2019, title: 'Update bundled agent runtimes' }]
  const own = live({ author: { login: 'owner' } })
  const at = state => {
    const entries = respondEntries([respondOn(state)], [], pulls)
    return { entries, counts: reviewCounts(entries), standing: standingFor({ pr: own, login: 'owner', chats: [respondOn(state)] }) }
  }
  const working = at('running')
  assert.deepEqual(working.entries.map(entry => [entry.id, entry.bucket, entry.chips[0].label, entry.item.title]), [['mobius-os/mobius#2019', 'running', 'Agent working', 'Update bundled agent runtimes']])
  assert.deepEqual([working.counts.running, working.counts.waiting, working.standing.state], [1, 0, 'working'])
  const asking = at('needs_answer')
  assert.deepEqual(asking.entries.map(entry => [entry.id, entry.bucket, entry.chips[0], entry.at]), [['mobius-os/mobius#2019', 'waiting', { label: 'Agent asks you', tone: 'owner' }, 500]])
  assert.deepEqual([asking.counts.running, asking.counts.waiting, asking.standing.state], [0, 1, 'needs_answer'])
  assert.equal(asking.entries[0].chips[0].label, asking.standing.label, 'the row and the PR frame say the same thing')
  assert.deepEqual(respondEntries([], [], pulls), [], 'a conversation that ended leaves no row')
})

test('a Respond conversation that asks you is an agent run, counted in the Inbox, and never twice with its PR\'s review', () => {
  const entries = respondEntries([respondOn('needs_answer')], [], [])
  assert.equal(entries[0].item.title, '', 'the PR was not read: the row still stands, without a title')
  assert.equal(deskCounts({ reviewEntries: entries, reviews: reviewCounts(entries) }).fix, 1, 'it waits on the owner, on their own PR')
  assert.equal(deskCounts({ reviewEntries: respondEntries([respondOn('running')], [], []) }).fix, 0, 'one at work waits on nobody')
  assert.deepEqual(respondEntries([respondOn('needs_answer')], [{ id: 'mobius-os/mobius#2019' }], []), [], 'a PR with a review of its own is classified with it')
})

// GitHub as the reads see it: each heavy read and each probe is logged; `pulls` says what GitHub holds for every number.
function fakeGithub(pulls) {
  const heavy = [], probes = []
  let inFlight = 0, mostAtOnce = 0
  globalThis.fetch = async (url, options) => {
    const query = JSON.parse(options.body).query
    const numbers = [...query.matchAll(/pullRequest\(number:(\d+)\)/g)].map(match => Number(match[1]))
    if (query.includes('ContributeChangeProbe')) {
      probes.push(numbers)
      return { ok: true, json: async () => ({ data: { requested: { nodes: [] }, ...Object.fromEntries(numbers.map((number, index) => [`p${index}`, { pullRequest: pulls[number] ? { updatedAt: pulls[number].updatedAt, state: pulls[number].state } : null }])) } }) }
    }
    heavy.push(numbers)
    inFlight += 1; mostAtOnce = Math.max(mostAtOnce, inFlight)
    await new Promise(resolve => setImmediate(resolve))
    inFlight -= 1
    return { ok: true, json: async () => ({ data: Object.fromEntries(numbers.map((number, index) => [`p${index}`, { pullRequest: pulls[number] ?? null }])) }) }
  }
  return { heavy, probes, mostAtOnce: () => mostAtOnce }
}
const pullAt = (number, updatedAt = '2026-11-13T08:00:00Z', state = 'MERGED') => live({ number, updatedAt, state })

test('the batches of a long history are read together, a few at a time', async () => {
  const previous = globalThis.fetch
  try {
    const pulls = Object.fromEntries(Array.from({ length: 230 }, (_, index) => [index + 1, pullAt(index + 1)]))
    const github = fakeGithub(pulls)
    const read = await loadReviewPulls('token', Array.from({ length: 230 }, (_, index) => ({ repo: 'o/r', number: index + 1 })))
    assert.equal(github.heavy.length, 10)
    assert.equal(github.mostAtOnce(), 4, 'together, but never dozens at once')
    assert.equal(read.pulls.size, 230)
  } finally { globalThis.fetch = previous }
})

test('a PR that is over, which the change probe says did not move, keeps its last read; every other PR is read again', async () => {
  const previous = globalThis.fetch
  try {
    const github = fakeGithub({ 1: pullAt(1), 2: pullAt(2, '2026-11-13T10:00:00Z'), 3: pullAt(3), 4: pullAt(4, undefined, 'OPEN') })
    const refs = [1, 2, 3, 4].map(number => ({ repo: 'o/r', number }))
    // PR 1 and 2 (merged) were read before; GitHub's PR 2 has moved since. PR 3 was never read. PR 4 was read open and has not
    // moved either, yet is read again: its checks and merge state change without GitHub updating the PR.
    const known = new Map([['o/r#1', pullAt(1)], ['o/r#2', pullAt(2, '2026-11-13T08:00:00Z')], ['o/r#4', pullAt(4, undefined, 'OPEN')]])
    const { pulls, everything, asked } = await readReviewPulls('token', refs, null, known)
    assert.deepEqual(github.probes, [[1, 2]], 'only the PRs that are over and have a last read are probed')
    assert.deepEqual(github.heavy, [[2, 3, 4]], 'the moved PR, the new one and the open one are read; the unchanged one is not')
    assert.equal(pulls.get('o/r#1'), known.get('o/r#1'), 'the unchanged PR is the very read it had')
    assert.equal(pulls.get('o/r#2').updatedAt, '2026-11-13T10:00:00Z')
    assert.deepEqual([everything, asked], [true, ['o/r#1', 'o/r#2', 'o/r#3', 'o/r#4']])
  } finally { globalThis.fetch = previous }
})

test('on the owner\'s Sync a PR that is over keeps its last read without asking GitHub; open and new PRs are read', async () => {
  const previous = globalThis.fetch
  try {
    const github = fakeGithub({ 1: pullAt(1), 2: pullAt(2, '2026-11-13T10:00:00Z'), 3: pullAt(3), 4: pullAt(4, undefined, 'OPEN') })
    const refs = [1, 2, 3, 4].map(number => ({ repo: 'o/r', number }))
    const known = new Map([['o/r#1', pullAt(1)], ['o/r#2', pullAt(2, '2026-11-13T08:00:00Z')], ['o/r#4', pullAt(4, undefined, 'OPEN')]])
    const { pulls, everything, failed } = await readReviewPulls('token', refs, null, known, { probe: false })
    assert.deepEqual(github.probes, [], 'no probe at all')
    assert.deepEqual(github.heavy, [[3, 4]], 'only the new PR and the open one are read')
    assert.equal(pulls.get('o/r#2'), known.get('o/r#2'), 'finished history keeps its read until the daily probe')
    assert.deepEqual([everything, failed], [true, []])
  } finally { globalThis.fetch = previous }
})

test('a read of everything whose batch failed twice still says it is a read of everything, and those PRs keep their last read', async () => {
  const previous = globalThis.fetch
  try {
    fakeGithub(Object.fromEntries(Array.from({ length: 30 }, (_, index) => [index + 1, pullAt(index + 1, undefined, 'OPEN')])))
    const base = globalThis.fetch
    globalThis.fetch = async (url, options) => JSON.parse(options.body).query.includes('number:30)') ? { ok: false } : base(url, options)
    const refs = Array.from({ length: 30 }, (_, index) => ({ repo: 'o/r', number: index + 1 }))
    const result = await readReviewPulls('token', refs, null, null)
    assert.equal(result.everything, true, 'the read answered; the caller sees the failure in `failed`')
    assert.equal(result.failed.length, 5)
    assert.equal(result.asked.includes('o/r#30'), false)
    const before = { ...pullAt(30, undefined, 'OPEN'), repository: { nameWithOwner: 'o/r' } }, store = createPullStore(), unread = createPullStore(), notes = reviewNotes(new Map(), result)
    store.take([before], store.issue())
    assert.equal(reviewedPulls(['o/r#30'], { store, saved: new Map(), notes }).get('o/r#30'), before, 'its last read stands')
    assert.equal(reviewedPulls(['o/r#30'], { store: unread, saved: new Map(), notes }).has('o/r#30'), false, 'and a PR never read stays unknown')
  } finally { globalThis.fetch = previous }
})

test('a reviewed PR whose repository was renamed is found under the name a read returned it with', async () => {
  const previous = globalThis.fetch
  try {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ data: { p0: { pullRequest: live({ number: 1, repository: { nameWithOwner: 'o/renamed' } }) } } }) })
    const store = createPullStore()
    const notes = reviewNotes(new Map(), await readReviewPulls('token', [{ repo: 'o/r', number: 1 }], null, null, { store }))
    const known = () => reviewedPulls(['o/r#1'], { store, saved: new Map(), notes })
    assert.equal(known().get('o/r#1').repository.nameWithOwner, 'o/renamed')
    store.take([live({ number: 1, title: 'Read by its list', repository: { nameWithOwner: 'o/renamed' } })], store.issue())
    assert.equal(known().get('o/r#1').title, 'Read by its list')
  } finally { globalThis.fetch = previous }
})

test('what only a saved copy says of a reviewed PR is not its live state, and one that was over at the last visit stands until a read', () => {
  const store = createPullStore(), over = { number: 2, state: 'MERGED', title: 'Over', repository: { nameWithOwner: 'o/r' } }
  const at = (number, extra) => live({ number, repository: { nameWithOwner: 'o/r' }, ...extra })
  store.take([at(1), at(2)], SAVED)
  store.take([at(3, { titlesOnly: true })], store.issue())
  const known = () => reviewedPulls(['o/r#1', 'o/r#2', 'o/r#3'], { store, saved: new Map([['o/r#2', over]]), notes: new Map() })
  assert.deepEqual([...known()], [['o/r#2', over]], 'not a row of yesterday\'s list, and not a row that holds only its titles')
  store.take([at(1), at(2, { state: 'CLOSED' })], store.issue())
  assert.deepEqual([...known().values()].map(pr => pr.state), ['OPEN', 'CLOSED'])
})

test('without a last read, or with a probe GitHub does not answer, every PR is read', async () => {
  const previous = globalThis.fetch
  try {
    const github = fakeGithub({ 1: pullAt(1), 2: pullAt(2) })
    const refs = [1, 2].map(number => ({ repo: 'o/r', number }))
    await readReviewPulls('token', refs, null, null)
    assert.deepEqual([github.probes.length, github.heavy], [0, [[1, 2]]], 'nothing known, nothing to probe')
    const known = new Map([['o/r#1', pullAt(1)], ['o/r#2', pullAt(2)]])
    const base = globalThis.fetch
    globalThis.fetch = async (url, options) => JSON.parse(options.body).query.includes('ContributeChangeProbe') ? { ok: false } : base(url, options)
    github.heavy.length = 0
    await readReviewPulls('token', refs, null, known)
    assert.deepEqual(github.heavy, [[1, 2]], 'a failed probe skips nothing')
  } finally { globalThis.fetch = previous }
})

test('a PR the probe finds gone is read again rather than kept', async () => {
  const previous = globalThis.fetch
  try {
    const github = fakeGithub({ 2: pullAt(2) })
    const known = new Map([['o/r#1', pullAt(1)]])
    const { pulls } = await readReviewPulls('token', [{ repo: 'o/r', number: 1 }], null, known)
    assert.deepEqual(github.heavy, [[1]])
    assert.equal(pulls.size, 0, 'GitHub no longer returns it: unknown again')
  } finally { globalThis.fetch = previous }
})
