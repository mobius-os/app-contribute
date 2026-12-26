// "4 running" in the side list is one press from the four that are running: Agent runs opens on its Running tab
// when it was pressed while saying so (first-use feedback, 8 Dec 2026), and on the first tab with rows when it was not.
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
    import { AgentRunsView } from './ui/ReviewsView.jsx'
    export const render = props => renderToStaticMarkup(React.createElement(AgentRunsView, props))
  `)
  return renderer
}

const project = { key: 'app:1', kind: 'app', name: 'Fixture', canonical_repo: 'o/r' }
const entry = (number, bucket) => ({ id: `o/r#${number}`, at: number, bucket, chips: [{ label: bucket === 'running' ? 'Agent working' : 'Review it', tone: 'quiet' }], item: { repo: 'o/r', number, title: `Change number ${number}` }, run: { created_at: '2026-12-08T08:00:00Z' }, pull: null })
const base = { reviews: { entries: [entry(1, 'done'), entry(2, 'running')], counts: {}, checking: false }, projects: [project], query: '', login: 'me', renderWork: () => [], onOpenProject() {}, onOpenPull() {} }
const pressedTab = html => html.match(/<button type="button" aria-pressed="true">([A-Za-z ]+)<span/)?.[1]

test('Agent runs opens on the tab it was asked for, and on the first tab with rows otherwise', async t => {
  const { render } = await ui(t) || {}
  if (!render) return
  assert.equal(pressedTab(render({ ...base, renderWork: () => ['a prepared PR'] })), 'Prepared work')
  const running = render({ ...base, openTab: { tab: 'running' } })
  assert.equal(pressedTab(running), 'Running')
  assert.match(running, /Change number 2/)
  assert.doesNotMatch(running, /Change number 1/, 'the finished one is one tab away, not in the way')
})

test('the side list asks for the Running tab only while it says "running"', () => {
  const rail = readFileSync(new URL('../ui/Desk.jsx', import.meta.url), 'utf8')
  assert.match(rail, /onClick=\{\(\) => onView\(view\.key, running \? RUNNING_TAB : undefined\)\}/)
  assert.match(rail, /onView\(item\.key, item\.key === 'runs' && badge \? RUNNING_TAB : undefined\)/, 'the phone bar too')
})
