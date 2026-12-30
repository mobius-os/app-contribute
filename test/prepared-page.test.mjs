import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'

// The page of a prepared PR, drawn inside its tab (owner's choice, 2026-11-23; DESIGN.md "The Prepared PR page"): it is
// laid out like a sent PR's page, and keeps every part the card had.

const modules = () => renderModule(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { FocusedCard } from './ui/PreparedPage.jsx'
  import { ProjectTabs } from './ui/ProjectTabs.jsx'
  export const renderPage = props => renderToStaticMarkup(React.createElement(FocusedCard, props))
  export const renderTabs = props => renderToStaticMarkup(React.createElement(ProjectTabs, props))
`)
const count = (html, pattern) => (html.match(pattern) || []).length

const DESCRIPTION = [
  '## Why', '', 'Opening a report took ten seconds.', '', '- the list was read twice;', '- nothing was cached.', '',
  '## What changes', '',
  '- **Reader** (`reader.py`, route `GET /reports`): reads each report once.',
  '- **Cache.** Keeps the last answer for a minute.',
  '- **Sending**: nothing new is sent.', '',
  '### Before and after', '', 'Same report, two sizes.', '',
  '## Tests', '', 'New tests cover the cache.',
].join('\n')

const record = (overrides = {}) => ({
  id: 'one', type: 'pr', status: 'prepared', repo: 'owner/project', title: 'Keep reports fast', summary: 'Reports open in a second.',
  updated_at: new Date().toISOString(),
  plan: { action: 'pr', repo: 'owner/project', branch: 'fix/fast-reports', title: 'Keep reports fast', body_draft: DESCRIPTION,
    labels: ['bug', 'area: ui'], diff_stat: '10 files changed, 692 insertions(+), 23 deletions(-)', head_sha: 'a'.repeat(40) },
  quality_review: { state: 'all_clear', reviewed_head_sha: 'a'.repeat(40) },
  ...overrides,
})

test('a prepared PR page keeps every part of the card in a page order, with one All clear', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR')
  const { renderPage } = await modules()
  const html = renderPage({ rec: record(), chats: '<b data-chats>Open chat</b>', loadDiff: async () => '' })
  assert.match(html, /<h3 class="co-gh-pr-title">Keep reports fast<\/h3>/, 'no number: it is not on GitHub')
  assert.match(html, /<span class="co-pr-state is-draft">[\s\S]*?<\/svg>Not sent<\/span>/)
  assert.equal(count(html, /All clear/g), 1, 'the review result is said once')
  assert.match(html, /co-chip is-all_clear/)
  assert.doesNotMatch(html, /co-quality-pill|class="co-card/, 'no second All clear and no card around the page')
  assert.match(html, /<span class="co-pr-merge">Goes to <b>owner\/project<\/b> from <code>fix\/fast-reports<\/code><\/span>/)
  assert.match(html, /<b>\+692<\/b><em>−23<\/em><\/span><span>10 files<\/span>/, 'the size of the change')
  assert.match(html, /<span class="co-label" title="bug">[\s\S]*?<span>bug<\/span><\/span><span class="co-label" title="area: ui">[\s\S]*?<span>ui<\/span>/, 'the labels look as on a sent PR')
  const order = ['co-gh-pr-title', 'co-gh-pr-sub', 'co-pr-detail-actions', '&lt;b data-chats&gt;', 'co-pr-page-next', 'co-detail-tabs', 'co-gh-description']
    .map(part => html.indexOf(part))
  assert.ok(order.every((index, i) => index > -1 && (i === 0 || index > order[i - 1])), `title, state, buttons, chats, what waits, tabs, description: ${order}`)
  assert.match(html, /Waiting for your OK|Ready for you|Private/, 'the state sits in the panel with the summary')
  assert.match(html, /<p>Reports open in a second\.<\/p>/)
  assert.doesNotMatch(html, /Hide details/, 'the tabs are always there, as on a sent PR')
  assert.match(html, /<header>As it will read on GitHub · updated just now<\/header>/)
  assert.match(html, />Description<[\s\S]*>Files<span class="co-tab-more"> changed<\/span><\/span><span class="co-tab-count">10<\/span>[\s\S]*>Activity</, 'Files carries its count')
})

test('a record that is not a prepared plan keeps its card, with the source chats above it', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR')
  const { renderPage } = await modules()
  const published = renderPage({ rec: record({ status: 'open', url: 'https://github.com/owner/project/pull/7', number: 7 }), chats: '<b data-chats>Open chat</b>', loadDiff: async () => '' })
  assert.match(published, /class="co-card/)
  assert.doesNotMatch(published, /co-pr-page/)
  assert.ok(published.indexOf('data-chats') < published.indexOf('class="co-card'))
})

test('a PR opened from another tab brings its own tab to the front, and the list is not drawn under it', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR')
  const { renderTabs } = await modules()
  const props = { renderPullRequests: () => 'PR-LIST', inventory: 'SAVED-WORK', myJobs: 'JOBS', myWork: 'FINISHED', preparedCount: 1, prepared: 'PREPARED-PAGE' }
  const opened = renderTabs({ ...props, defaultTab: 'all', openTab: 'prepared', openKey: 'one' })
  assert.match(opened, /aria-selected="true"[^>]*>Prepared PRs/)
  assert.match(opened, /PREPARED-PAGE/)
  assert.doesNotMatch(opened, /SAVED-WORK/)
  const closed = renderTabs({ ...props, defaultTab: 'all' })
  assert.match(closed, /aria-selected="true"[^>]*>All PRs/, 'with nothing open the project stays on the tab it was on')
})
