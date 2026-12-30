// A list says there is nothing only once everything it is made of was read. The two reads it stands on are stubbed here.
import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'

const stub = (file, name) => ({ name: `stub-${name}`, resolveId: id => (id === `./${file}` ? `\0${name}` : null), load: id => (id === `\0${name}` ? `export const ${name} = () => globalThis.${name}` : null) })
const WHOLE = { rows: [], reading: 0, failed: 0, cut: [] }
const project = { key: 'r', name: 'r', canonical_repo: 'o/r', reviewRequests: [], incomingReviews: [] }
const ago = hours => new Date(Date.now() - hours * 3600000).toISOString()
const pull = (number, extra = {}) => ({ project, pr: { number, title: `Change ${number}`, state: 'OPEN', author: { login: 'ada' }, createdAt: ago(2), updatedAt: ago(1), repository: { nameWithOwner: 'o/r' }, comments: { totalCount: 0, nodes: [] }, reviews: { totalCount: 0 }, latestReviews: { nodes: [] }, ...extra } })

test('a read that failed or is not over is never shown as "there is nothing"', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { show } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { PullsView } from './ui/PullsView.jsx'
    import { ActivityView } from './ui/ActivityView.jsx'
    export const show = (view, filter, props) => {
      const useState = React.useState
      React.useState = initial => useState(initial === 'all' ? filter : initial)
      const context = { query: '', login: 'me', records: [], token: 't', connected: true, refreshKey: 0, onOpenPull() {}, ...props }
      const shared = { projects: props.projects, repository: '', onRepository() {}, renderTop: filters => filters }
      try { return renderToStaticMarkup(view === 'pulls' ? React.createElement(PullsView, { ...shared, context }) : React.createElement(ActivityView, { ...shared, ...context })) } finally { React.useState = useState }
    }
  `, [stub('useOpenPulls.js', 'useOpenPulls'), stub('useRecentMerges.js', 'useRecentMerges')])
  t.after(() => { delete globalThis.useOpenPulls; delete globalThis.useRecentMerges })
  const said = (view, filter, { open = {}, merges = {}, ...props } = {}) => {
    globalThis.useOpenPulls = { ...WHOLE, ...open }
    globalThis.useRecentMerges = { rows: [], reading: false, failed: false, cut: false, ...merges }
    return show(view, filter, { projects: [project], ...props })
  }
  const NOTHING = /No open PRs|Nothing merged|Nothing happened|No discussion|merge queue is empty/
  // Everything read: each says there is nothing.
  for (const [view, filter] of [['pulls', 'all'], ['pulls', 'queue'], ['pulls', 'merged'], ['activity', 'all'], ['activity', 'talk'], ['activity', 'merge']]) {
    assert.match(said(view, filter), NOTHING, `${view} ${filter}`)
    assert.doesNotMatch(said(view, filter), /could not be read|did not answer/, `${view} ${filter}`)
  }
  // [view, filter, what did not come, the note that names it]
  const failures = [
    ['pulls', 'merged', { merges: { failed: true } }, /What merged could not be read/],
    ['pulls', 'all', { open: { failed: 1 } }, /One repository could not be read/],
    ['pulls', 'queue', { open: { failed: 2 } }, /2 repositories could not be read/],
    ['activity', 'all', { open: { failed: 2 } }, /2 repositories could not be read/],
    ['activity', 'talk', { open: { failed: 1 } }, /One repository could not be read/],
    ['activity', 'merge', { merges: { failed: true } }, /What merged could not be read/],
  ]
  for (const [view, filter, state, note] of failures) {
    const html = said(view, filter, state)
    assert.doesNotMatch(html, NOTHING, `${view} ${filter}`)
    assert.match(html, /GitHub did not answer/, `${view} ${filter}`)
    assert.match(html, note, `${view} ${filter}`)
  }
  assert.match(said('activity', 'merge', { open: { failed: 1 } }), /Nothing merged this week/, 'the open PRs have no part in what merged')
  // Not over yet: the loading rows.
  for (const state of [{ open: { reading: 1 } }, { open: { reading: 1, rows: [pull(1)] } }, { open: { rows: [pull(1, { isMergeQueueEnabled: true })] } }]) {
    assert.match(said('pulls', 'queue', state), /Reading your repositories/, 'the queue is not empty before it is read')
  }
  // Rows that came are shown, with what is missing said under them.
  const merged = pull(3, { state: 'MERGED', mergedAt: ago(1) })
  assert.match(said('pulls', 'merged', { merges: { failed: true, rows: [merged] } }), /Change 3[\s\S]*Some of what merged could not be read/)
  assert.match(said('pulls', 'merged', { merges: { cut: true, rows: [merged] } }), /Change 3[\s\S]*More merged than fits here/)
  assert.match(said('activity', 'all', { open: { failed: 1, rows: [pull(4)] } }), /Change 4[\s\S]*One repository could not be read/)
})
