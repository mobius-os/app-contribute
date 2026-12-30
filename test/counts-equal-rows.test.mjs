import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'
import { attachSourceProjects } from '../source-map.js'
import { INBOX_STEPS, deskCounts, projectNeedsCount, needsCount, railBadge } from '../desk.js'

// A badge, a tab number and a label each equal the rows they open (finding M4).
let renderer
async function ui(t) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { DeskView } from './ui/DeskViews.jsx'
    import { ProjectTabs } from './ui/ProjectTabs.jsx'
    export const view = props => renderToStaticMarkup(React.createElement(DeskView, props))
    export const tabs = props => renderToStaticMarkup(React.createElement(ProjectTabs, props))
  `)
  return renderer
}

const HEAD = 'a'.repeat(40)
// A PR GitHub read completely: the shared decision reads a PR without these facts as "could not be read".
const pull = (number, extra = {}) => ({ number, title: `Thing ${number}`, author: { login: 'maker' }, repository: { nameWithOwner: 'acme/widgets', viewerPermission: 'WRITE' }, labels: { nodes: [] }, comments: { totalCount: 0 }, headRefName: `h${number}`, baseRefName: 'main', updatedAt: '2026-11-02T08:00:00Z', isDraft: false,
  headRefOid: HEAD, state: 'OPEN', mergeable: 'MERGEABLE', latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null, reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, ...extra })
const opinion = state => ({ latestOpinionatedReviews: { nodes: [{ state, author: { login: 'octocat' }, commit: { oid: HEAD } }] } })
// A review of someone else's PR that comes back to its owner: new commits since the review (the shared decision's "review again").
const reviewAgain = { role: 'reviewer', turn: 'you', state: 'reviewer.re_review', next: 'review' }
const entry = (number, repo, bucket) => ({ id: `${repo}#${number}`, bucket, at: number, run: { created_at: '2026-11-03T08:00:00Z' }, item: { repo, number, title: `Run ${number}` }, chips: [{ label: 'Needs you', tone: 'owner' }], decision: reviewAgain })
// The Inbox's sections as { label, quiet, count, rows }. The quiet ones (nobody asked, being prepared, waiting on others) are no part of
// what waits on you (The One Count Rule): they start folded, and no badge counts their rows.
const sectionsIn = html => html.split('<section class="co-envelope co-step').slice(1).map(part => ({
  label: /aria-label="([^"]+)"/.exec(part)[1], quiet: part.startsWith(' is-quiet'), count: Number(/<b>(\d+)<\/b>/.exec(part)[1]),
  rows: (part.match(/class="co-desk-row(?: is-[a-z_]+)*"/g) || []).length,
}))
const rowsIn = html => sectionsIn(html).filter(section => !section.quiet).reduce((total, section) => total + section.rows, 0)

// Review requests (1, 2), feedback card on #3, own PRs: #4 fails, #5 ready (a row each), #6 just waiting,
// and agent runs: on #1 (already a row), #7 waiting (a row), #8 stalled (a row), #9 running (not waiting).
function scene() {
  const incoming = [
    pull(1, { reviewRequested: true, author: { login: 'octocat' } }), pull(2, { reviewRequested: true, author: { login: 'octocat' } }),
    pull(3, opinion('CHANGES_REQUESTED')), pull(4, opinion('CHANGES_REQUESTED')), pull(5, opinion('APPROVED')), pull(6),
  ]
  const feedback = { id: 'f3', kind: 'public_attention', label: 'Feedback on three', record: { repo: 'acme/widgets', number: 3 } }
  const entries = [entry(1, 'acme/widgets', 'waiting'), entry(7, 'acme/widgets', 'waiting'), entry(8, 'acme/widgets', 'stalled'), entry(9, 'acme/widgets', 'running')]
  const projects = attachSourceProjects({ apps: [{ key: 'widgets', name: 'Widgets', canonical_repo: 'acme/widgets', available: true }] }, [], incoming, [], [])
  return { incoming, feedback, entries, projects }
}

test('a repository\'s rail badge is exactly the rows the Inbox shows for it, agent runs included', async t => {
  const api = await ui(t)
  if (!api) return
  const { incoming, feedback, entries, projects } = scene()
  const [project] = projects
  const badge = projectNeedsCount(project, [feedback], 'maker', entries)
  assert.equal(badge, 2 + 1 + 2 + 2, '2 requests, 1 feedback card, #4 and #5, runs #7 and #8')
  const html = api.view({ projects, records: [], login: 'maker', decisionsFor: () => [feedback], lastLooked: '', query: '', reviews: { entries }, counts: {}, view: 'needs', onOpenProject() {}, onOpenPull() {}, onOpenRecord() {} })
  assert.equal(rowsIn(html), badge)
  // The same rows the desk sums into its Needs you badge.
  const counts = deskCounts({ projects, decisions: [{ ...feedback }], incoming, records: [], login: 'maker', reviewEntries: entries })
  // The feedback card on #3 sits under the step of its PR's own decision: fixing it.
  assert.deepEqual([counts.requests, counts.questions, counts.fix, counts.merge, counts.again], [2, 0, 2, 1, 2])
  assert.equal(needsCount(counts), badge, 'the rail badge is the sections\' sum')
})

test('each section\'s number is the rows it shows, empty steps are left out, and the steps together are the rail badge', async t => {
  const api = await ui(t)
  if (!api) return
  const { incoming, feedback, entries, projects } = scene()
  const counts = deskCounts({ projects, decisions: [feedback], incoming, records: [], login: 'maker', reviewEntries: entries })
  const html = api.view({ projects, records: [], login: 'maker', decisionsFor: () => [feedback], lastLooked: '', query: '', reviews: { entries }, counts: {}, view: 'needs', onOpenProject() {}, onOpenPull() {}, onOpenRecord() {} })
  const sections = sectionsIn(html)
  const steps = INBOX_STEPS.filter(step => step.count(counts)).map(step => step.label)
  assert.deepEqual(sections.filter(section => !section.quiet).map(section => section.label), steps, 'in INBOX_STEPS order')
  assert.deepEqual(steps, ['Needs your review', 'Ready to merge', 'Needs fixing'])
  for (const step of INBOX_STEPS.filter(step => step.count(counts))) {
    const section = sections.find(item => item.label === step.label)
    assert.deepEqual([section.count, section.rows], [step.count(counts), step.count(counts)], step.label)
  }
  assert.equal(rowsIn(html), railBadge('needs', counts))
  // Waiting on others (#6) says how many it holds, folded, and adds to no number.
  assert.deepEqual(sections.filter(section => section.quiet).map(({ label, count, rows }) => [label, count, rows]), [['Waiting on others', 1, 0]])
})

test('without agent runs the badge and the rows still agree', async t => {
  const api = await ui(t)
  if (!api) return
  const { feedback, projects } = scene()
  const html = api.view({ projects, records: [], login: 'maker', decisionsFor: () => [feedback], lastLooked: '', query: '', reviews: { entries: [] }, counts: {}, view: 'needs', onOpenProject() {}, onOpenPull() {}, onOpenRecord() {} })
  assert.equal(rowsIn(html), projectNeedsCount(projects[0], [feedback], 'maker', []))
})

test('a waiting run on a repository nothing else involves still gets a project, so its row has a card', async t => {
  const api = await ui(t)
  if (!api) return
  const entries = [entry(7, 'someone/else', 'waiting')]
  const none = attachSourceProjects({ apps: [] }, [], [], [], [])
  assert.deepEqual(none.map(project => project.canonical_repo), [])
  const projects = attachSourceProjects({ apps: [] }, [], [], [], [], ['someone/else'])
  assert.deepEqual(projects.map(project => project.canonical_repo), ['someone/else'])
  const badge = projectNeedsCount(projects[0], [], 'maker', entries)
  assert.equal(badge, 1)
  const html = api.view({ projects, records: [], login: 'maker', decisionsFor: () => [], lastLooked: '', query: '', reviews: { entries }, counts: {}, view: 'needs', onOpenProject() {}, onOpenPull() {}, onOpenRecord() {} })
  assert.equal(rowsIn(html), 1)
  assert.equal(needsCount(deskCounts({ projects, decisions: [], incoming: [], records: [], login: 'maker', reviewEntries: entries })), 1)
  assert.equal(railBadge('needs', deskCounts({ reviewEntries: entries })), 1)
})

test('the Local changes tab counts files, in words, not a bare number beside review counts', async t => {
  const api = await ui(t)
  if (!api) return
  const props = { reviewCount: 2, renderPullRequests: () => 'LIST', edits: 'FILES', editsCount: 53 }
  assert.match(api.tabs(props), /Local changes<span class="co-tab-count">53 files<\/span>/)
  assert.match(api.tabs({ ...props, editsCount: 1 }), /<span class="co-tab-count">1 file<\/span>/)
})

test('Activity never lists what the Inbox lists, and prepared work waits in the Inbox, folded and counted apart', async t => {
  const api = await ui(t)
  if (!api) return
  const { feedback, entries, projects } = scene()
  const saved = [feedback, { id: 'f9', kind: 'private_review', label: 'Saved review', record: { repo: 'acme/widgets', number: 9 } }]
  const show = (view, decisions = saved) => api.view({ projects, records: [], login: 'maker', decisionsFor: () => decisions, lastLooked: '', query: '', reviews: { entries, counts: {} }, counts: {}, view, onOpenProject() {}, onOpenPull() {}, onOpenRecord() {} })
  const html = show('runs')
  assert.deepEqual(sectionsIn(html).map(({ label, count, rows }) => [label, count, rows]), [['Agents at work', 1, 1]], 'only the run at work: the waiting ones are the Inbox\'s')
  assert.match(html, /aria-pressed="false">Agents<span class="co-pr-filter-count">1</, 'the Agents filter counts the agents at work')
  const inbox = sectionsIn(show('needs'))
  assert.deepEqual(inbox.filter(section => section.quiet).map(({ label, count }) => [label, count]), [['Being prepared', 1], ['Waiting on others', 1]])
  assert.equal(rowsIn(show('needs')), rowsIn(show('needs', [feedback])), 'the private review adds to no number')
  // The two pages themselves: no PR title is on both.
  const titles = page => [...page.matchAll(/co-desk-row-title">(?:<span[\s\S]*?<\/span>)?([^<]+)</g)].map(match => match[1])
  const needs = titles(show('needs'))
  assert.ok(needs.length > 0)
  assert.deepEqual(titles(html).filter(title => needs.includes(title)), [])
})
