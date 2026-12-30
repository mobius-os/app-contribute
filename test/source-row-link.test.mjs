import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'

const render = () => renderModule(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { ProjectRow } from './ui/SourceMap.jsx'
  export const row = (project, check = null, needs = 0) => renderToStaticMarkup(React.createElement(ProjectRow, { project, selected: false, onSelect: () => {}, check, needs }))
`)

const base = { available: true, canonical_repo: 'owner/thing', origin: { sha: 'a'.repeat(40) }, base_sha: 'a'.repeat(40) }
const platform = { ...base, key: 'platform', name: 'Möbius', kind: 'platform', incomingFiles: 2 }
const app = { ...base, key: 'app:contribute', name: 'Contribute', kind: 'app', base_sha: 'b'.repeat(40), sourceComparisonRequired: true }

test('a repository with a GitHub update links to where it is dealt with, beside its button', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { row } = await render()
  const moved = row(platform)
  assert.match(moved, /GitHub has updates for this project\./)
  assert.match(moved, /<div class="co-source-row-link"><button type="button" class="co-btn co-btn-quiet">Open Settings</, 'Möbius updates are applied in Settings')
  assert.ok(moved.indexOf('</button><div class="co-source-row-link">') > 0, 'the link is beside the row\'s button, never inside it')
  assert.match(row(app, { newCommits: 3 }), /3 new commits on GitHub since the last check\.[\s\S]*co-source-row-link"><button type="button" class="co-btn co-btn-quiet">Open App Store</, 'an app is updated in the App Store')
  const notCompared = row(app)
  assert.match(notCompared, /aria-label="[^"]*Not compared with GitHub yet\./)
  assert.doesNotMatch(notCompared, /co-source-row-link|co-source-shared/, 'nothing to do about it, so the row spends no line on it')
})

test('a quiet repository, or one that cannot be updated from here, shows no link', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { row } = await render()
  assert.doesNotMatch(row({ ...base, key: 'quiet', name: 'Quiet', kind: 'app' }), /co-source-row-link/)
  assert.doesNotMatch(row({ ...platform, builtHere: true, canonical_repo: '' }), /co-source-row-link/, 'a project that only lives on this Möbius has nothing to update from')
  assert.doesNotMatch(row({ ...platform, available: false }), /co-source-row-link/)
})

test('a repository is one line of plain counts with how many things are for you, and a second line only for an update, a conflict or files it cannot read', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { row } = await render()
  const facts = html => html.match(/<span class="co-source-row-facts">([\s\S]*?)<\/span><span class="co-source-row-cue"/)[1]
  const quiet = { ...base, key: 'quiet', name: 'Quiet', kind: 'app', localFiles: 6 }
  const busy = row(quiet, null, 3)
  assert.equal(facts(busy).replace(/<[^>]+>/g, ''), '6 edited files · 3 for you', 'one line, no sentences')
  assert.match(busy, /<span class="co-source-attention"> · 3 for you<\/span>/)
  assert.doesNotMatch(facts(busy), /<b|co-rail-count|co-badge/, 'no badge: the Inbox carries the one number that asks')
  assert.doesNotMatch(busy, /co-source-shared/)
  assert.doesNotMatch(row(quiet), /for you/)
  for (const [why, project] of [['a conflict', { ...quiet, conflictFiles: 1, state: 'conflict' }], ['files it cannot read', { ...quiet, available: false }], ['an update', platform]]) {
    assert.match(row(project), /co-source-shared">/, why)
  }
})
