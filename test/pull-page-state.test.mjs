// One page is kept for each PR (pull-parts.js), told by every read of its list what the PR has moved on from; what the page covers stays
// mounted under it; the page is one entry of the app's own Back navigation.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'

let renderer
async function ui(t) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { SourceMap } from './ui/SourceMap.jsx'
    export { pullPage } from './ui/useRepositoryList.js'
    export { createRepositoryLists } from './repository-lists.js'
    export const map = props => renderToStaticMarkup(React.createElement(SourceMap, props))
  `)
  return renderer
}

const HEAD = 'a'.repeat(40)
const pr = (extra = {}) => ({ number: 7, repository: { nameWithOwner: 'Acme/Widgets' }, headRefOid: HEAD, baseRefOid: 'b'.repeat(40), baseRefName: 'main', updatedAt: '2026-11-02T08:00:00Z', ...extra })

// What a read shows of a PR lands in its repository's list, as every read does.
const publish = (lists, row, issued) => lists.publish(lists.entry('acme/widgets'), [row], issued, { inventory: ['acme/widgets#7', 'acme/widgets#8'] })
const threads = (...resolved) => ({ reviewThreads: { nodes: resolved.map(isResolved => ({ isResolved })) } })

test('one page is kept for a PR, however often it moves, with one answer for each part', async t => {
  const api = await ui(t)
  if (!api) return
  const lists = api.createRepositoryLists()
  const first = api.pullPage(lists, pr())
  for (let version = 1; version <= 50; version += 1) {
    const row = pr({ headRefOid: String(version).padStart(40, '0'), updatedAt: `2026-11-02T09:${String(version).padStart(2, '0')}:00Z` })
    publish(lists, row, version)
    const page = api.pullPage(lists, row)
    for (const key of ['description:1', 'activity:1', 'files:1', 'checks:1']) if (page.needs(key, row)) await page.read(key, row, async () => ({ version }))
  }
  assert.equal(api.pullPage(lists, pr({ repository: { nameWithOwner: 'acme/widgets' } })), first, 'letter case is not another PR')
  assert.equal(lists.entry('acme/widgets').details.size, 1, 'nothing of the older versions is left')
  assert.deepEqual(Object.values(first.entries()).map(entry => entry.data.version), [50, 50, 50, 50])
  assert.notEqual(api.pullPage(lists, pr({ number: 8 })), first, 'another PR has its own, though both have the same commits')
})

test('a count of open discussions that comes back does not make the discussions kept under it current again', async t => {
  const api = await ui(t)
  if (!api) return
  const lists = api.createRepositoryLists()
  const page = api.pullPage(lists, pr()), others = api.pullPage(lists, pr({ number: 8 }))
  publish(lists, pr(threads(false, true)), 1); publish(lists, pr({ number: 8, ...threads(false, true) }), 2)
  await page.read('threads:', pr(threads(false, true)), async () => ({ threads: [] }))
  await others.read('threads:', pr({ number: 8, ...threads(false, true) }), async () => ({ threads: [] }))
  publish(lists, pr(threads(false, true)), 3)
  assert.equal(page.needs('threads:', pr(threads(false, true))), false, 'the same count keeps them')
  publish(lists, pr(threads(true, true)), 4)
  assert.equal(page.needs('threads:', pr(threads(false, true))), true, 'the page hears of the version just read, not of the one before it')
  publish(lists, pr(threads(true, false)), 5)
  assert.equal(page.needs('threads:', pr(threads(true, false))), true)
  assert.equal(others.needs('threads:', pr({ number: 8, ...threads(true, false) })), false, 'another PR keeps its own')
})

test('the page of a PR that is not in its repository\'s list hears that the PR moved too', async t => {
  const api = await ui(t)
  if (!api) return
  const lists = api.createRepositoryLists(), before = pr({ number: 9, ...threads(false, true) })
  lists.pulls.take([before], lists.pulls.issue())
  const page = api.pullPage(lists, before)
  await page.read('threads:', before, async () => ({ threads: [] }))
  lists.pulls.take([pr({ number: 9, ...threads(true, true) })], lists.pulls.issue())
  assert.equal(page.needs('threads:', before), true, 'the same count of open discussions may come back with another one open')
})

test('a read of the list that lands late, or holds only titles, puts nothing of the page out of date', async t => {
  const api = await ui(t)
  if (!api) return
  const lists = api.createRepositoryLists(), now = pr({ updatedAt: '2026-11-02T09:00:00Z', ...threads(true) })
  publish(lists, now, 5)
  const page = api.pullPage(lists, now)
  await page.read('threads:', now, async () => ({ threads: [] }))
  publish(lists, pr({ updatedAt: '2026-11-02T09:00:00Z', ...threads(false) }), 4)
  publish(lists, { number: 7, repository: { nameWithOwner: 'acme/widgets' }, titlesOnly: true, updatedAt: '2026-11-02T10:00:00Z' }, 6)
  assert.equal(page.needs('threads:', now), false)
})

const project = { key: 'app:1', kind: 'app', name: 'Fixture', available: true, canonical_repo: 'owner/repo', base_sha: 'b'.repeat(40), reviewRequests: [], contributions: [] }
const desk = pull => ({ view: 'projects', onView: () => {}, counts: {}, login: 'owner', records: [], lastLooked: '', decisionsFor: () => [], onOpenPull() {}, pull, onClosePull() {}, renderPull: () => 'THE-PR-PAGE' })

test('with a PR page open the project pane stays in the page, hidden, and Back shows it as it was', async t => {
  const api = await ui(t)
  if (!api) return
  const props = { projects: [project], conn: { state: 'connected' }, attention: {} }
  const closed = api.map({ ...props, desk: desk(null) })
  assert.match(closed, /class="co-desk-under" style="display:contents"/, 'with no page open the pane lays out as it did')
  assert.doesNotMatch(closed, /co-pull-page|THE-PR-PAGE/)
  const open = api.map({ ...props, desk: desk({ key: 'app:1', repo: 'owner/repo', number: 7 }) })
  assert.match(open, /class="co-pull-page"[\s\S]*THE-PR-PAGE/)
  assert.match(open, /class="co-desk-under" style="display:none"/, 'hidden, not unmounted: its tab, filter, search and selection live on')
  assert.match(open, /co-project-index/, 'the list under the page is still in the page')
})

test('the PR page is one entry of the app\'s own Back navigation', () => {
  const app = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8')
  assert.match(app, /window\.mobius\.nav\.open\('contribute-pull', \{/)
  assert.match(app, /onBack: \(\) => \{ if \(pullNav\.current !== handle\) return; pullNav\.current = null; pullFocusRef\.current = null; setPullPage\(null\) \}/)
  assert.match(app, /onForward: \(\) => \{ pullNav\.current = handle; setPullPage\(lastPullPage\.current\) \}/)
  assert.match(app, /if \(!pullOpen\) \{\s*const finished = pullNav\.current/, 'closing the page closes its entry')
})
