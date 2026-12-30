import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'
import { NAMES } from '../names.js'
import { standingFor } from '../pr-standing.js'

let renderer
async function ui(t) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { DeskRail, projectRailCount } from './ui/Desk.jsx'
    import { DeskView } from './ui/DeskViews.jsx'
    import { RepositorySelect } from './ui/RepositorySelect.jsx'
    export { projectRailCount }
    export const picker = props => renderToStaticMarkup(React.createElement(RepositorySelect, { onChange: () => {}, ...props }))
    export const rail = props => renderToStaticMarkup(React.createElement(DeskRail, props))
    // SSR cannot press a filter: \`pressed\` starts the view's filter on it instead.
    export const view = (props, pressed = '') => {
      const useState = React.useState
      React.useState = initial => useState(pressed && initial === 'all' ? pressed : initial)
      try { return renderToStaticMarkup(React.createElement(DeskView, props)) } finally { React.useState = useState }
    }
  `)
  return renderer
}

// The row buttons of a rendered view, as a function that presses one by its full name: SSR has no clicks, so each button leaves its step here.
const pressable = () => renderModule(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { DeskView } from './ui/DeskViews.jsx'
  export const press = props => {
    const buttons = globalThis.rowButtons = new Map()
    try { renderToStaticMarkup(React.createElement(DeskView, props)) } finally { delete globalThis.rowButtons }
    return name => buttons.get(name)()
  }
`, [{ name: 'row-buttons', transform: (code, id) => (id.endsWith('ui/DeskPullRow.jsx')
  ? { code: code.replace(/(export function RowButton\([^)]*\) \{)/, '$1 globalThis.rowButtons?.set(step.label + ": " + of, step.run);'), moduleType: 'jsx' } : null) }])

const HEAD = 'a'.repeat(40)
// A PR GitHub read completely: the shared decision reads a PR without these facts as "could not be read".
const pullFixture = (number, extra = {}) => ({
  number,
  title: `Improve thing ${number}`,
  author: { login: 'teammate' },
  repository: { nameWithOwner: 'o/r', viewerPermission: 'WRITE' },
  headRefOid: HEAD,
  state: 'OPEN',
  mergeable: 'MERGEABLE',
  latestOpinionatedReviews: { nodes: [] },
  viewerLatestReview: null,
  reviewThreads: { nodes: [] },
  commits: { nodes: [{ commit: { statusCheckRollup: null } }] },
  labels: { nodes: [{ name: 'enhancement', color: 'a2eeef' }] },
  comments: { totalCount: 2 },
  headRefName: `head-${number}`,
  baseRefName: 'main',
  updatedAt: '2026-11-02T08:00:00Z',
  isDraft: false,
  additions: 10,
  deletions: 3,
  ...extra,
})

const projectFixture = (key, extra = {}) => ({
  key,
  name: key === 'mobius' ? 'Möbius' : key,
  kind: 'app',
  available: true,
  localFiles: 0,
  compatibleFiles: 0,
  conflictFiles: 0,
  workingFiles: 0,
  incomingReviews: [],
  reviewRequests: [],
  ...extra,
})

const changesRequested = { latestOpinionatedReviews: { nodes: [{ state: 'CHANGES_REQUESTED', author: { login: 'teammate' }, commit: { oid: HEAD } }] } }
const countsFixture = { questions: 1, requests: 2, merge: 3, fix: 1, again: 0, drafts: 0, mine: 4, merged: 0, reviewsRunning: 0 }

test('the rail shows the views with their counts, the Repositories block apart, and marks the open project', async t => {
  const api = await ui(t)
  if (!api) return
  const project = projectFixture('mobius', { reviewRequests: [pullFixture(1)] })
  const html = api.rail({ view: 'needs', counts: countsFixture, projects: [project], attention: { mobius: 2 }, selectedKey: 'mobius', onView: () => {}, onOpenProject: () => {} })
  const views = [...html.matchAll(/co-rail-label">([^<]+)</g)].map(match => match[1])
  // The repositories are listed under the views, so the Repositories view is the phone's alone.
  assert.deepEqual(views.slice(0, 3), ['Inbox', 'Pull requests', 'Activity'])
  assert.doesNotMatch(html, /Needs you|Review requests|My PRs|Agent runs|Merged this week|To confirm|PR reviews|My work|Your edits/)
  // The repositories are a block of their own under the views: a labelled nav whose title row comes first, then the search.
  assert.match(html, /<nav class="co-rail-projects" aria-labelledby="co-rail-projects-head"><div class="co-rail-headrow"><h2 class="co-rail-head" id="co-rail-projects-head">Repositories<\/h2><\/div><label class="co-search co-rail-search">/)
  assert.match(html, /Möbius/)
  assert.match(html, /aria-current="page"[^>]*>[\s\S]*?Möbius|Möbius[\s\S]*?aria-current/)
})

test('a repository row counts only the owner\'s own open PRs there, not what waits on them', async t => {
  const api = await ui(t)
  if (!api) return
  const mine = (number, extra = {}) => pullFixture(number, { author: { login: 'me' }, ...extra })
  const project = projectFixture('mobius', { incomingReviews: [mine(1), mine(2), mine(3, { state: 'MERGED' }), pullFixture(4)] })
  assert.equal(api.projectRailCount(project, 'me'), 2, 'merged PRs and a teammate\'s PR are left out')
  // Something waiting on the owner (attention) never becomes the repository's number, and the number is a quiet one.
  const html = api.rail({ view: 'needs', counts: countsFixture, projects: [project], attention: { mobius: 3 }, login: 'me', selectedKey: '', onView: () => {}, onOpenProject: () => {} })
  assert.match(html, /<span class="co-rail-total" title="2 open PRs of yours in Möbius">2<\/span>/)
  assert.doesNotMatch(html, />3</)
  const nothing = api.rail({ view: 'needs', counts: countsFixture, projects: [projectFixture('mobius', { incomingReviews: [pullFixture(4)] })], attention: { mobius: 3 }, login: 'me', selectedKey: '', onView: () => {}, onOpenProject: () => {} })
  assert.doesNotMatch(nothing, /in Möbius"/)
})

test('the repository list is title row with Add, then search, then the worked-in repositories and one fold; no second menu, no All repositories row', async t => {
  const api = await ui(t)
  if (!api) return
  const worked = key => projectFixture(key, { lastWorkedAt: 1000 })
  const quiet = key => projectFixture(key, { lastWorkedAt: null })
  const html = api.rail({ view: 'needs', counts: countsFixture, projects: [worked('a'), quiet('b'), quiet('c')], attention: {}, selectedKey: '', onView: () => {}, onOpenProject: () => {},
    addProject: ({ variant }) => `ADD-${variant}` })
  assert.match(html, /<h2 class="co-rail-head"[^>]*>Repositories<\/h2>ADD-heading<\/div><label class="co-search co-rail-search">/, 'Add sits on the title row, above the search')
  assert.match(html, /aria-label="Search repositories"[^>]*autoComplete="off"|autocomplete="off"/i, 'the search is told not to be remembered or suggested')
  assert.match(html, /class="co-search-go" aria-label="Search"/, 'the magnifier is a button at the right end')
  assert.match(html, /aria-expanded="false">[\s\S]*?<span>Show 2 more<\/span><\/button>/, 'the rest sits behind one fold that counts it')
  assert.doesNotMatch(html, /More repositories|All repositories|co-rail-quiet|co-rail-add/)
})

test('the Add repository window is the shared window, not a form that opens in the side list', () => {
  const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  assert.match(read('ui/AddRepositoryWindow.jsx'), /<ReviewDialog label=\{NAMES\.addRepository\} onClose=\{onClose\}>/)
  assert.match(read('ui/RepositoryPicker.jsx'), /<AddRepositoryWindow /)
  assert.doesNotMatch(read('workspace-theme.js'), /\.co-rail-add|\.co-repository-picker form/, 'no panel rules are left for a form in the side list')
  assert.doesNotMatch(read('ui/AddRepositoryWindow.jsx'), /<form/, 'no form: nothing is submitted, so nothing is remembered')
})

// The Inbox's sections as "label count", the quiet ones (no badge counts them, folded at first) marked with a ~.
const sectionsOf = html => [...html.matchAll(/<section class="co-envelope co-step( is-quiet)?" aria-label="([^"]+)"><h3><button type="button" class="co-step-head" aria-expanded="(true|false)"><span>[^<]*<\/span><b>(\d+)<\/b>/g)]
  .map(([, quiet, label, open, count]) => `${quiet ? '~' : ''}${label} ${count}${(open === 'true') === !quiet ? '' : ' (wrongly folded or open)'}`)

test('the Inbox is sections by next step, in order, with no filter chips; empty steps are left out, and what is not urgent is folded at the end', async t => {
  const api = await ui(t)
  if (!api) return
  const approvedBy = { latestOpinionatedReviews: { nodes: [{ state: 'APPROVED', author: { login: 'teammate' }, commit: { oid: HEAD } }] } }
  const mine = (number, extra = {}) => pullFixture(number, { author: { login: 'owner' }, ...extra })
  const draft = mine(9, { isDraft: true })
  const checked = { id: 'run', created_at: '2026-11-03T22:00:00Z', state: 'complete', execution_state: 'completed', items: [{ repo: 'o/r', number: 9, head_sha: HEAD, state: 'all_clear' }] }
  const project = projectFixture('mobius', { canonical_repo: 'o/r', reviewRequests: [pullFixture(1)], incomingReviews: [mine(2, approvedBy), mine(3, changesRequested), draft, mine(4, { reviewRequests: { totalCount: 0 } })] })
  const publish = { id: 'p1', kind: 'publish', label: 'Reviewed work', record: { id: 'r1', repo: 'o/r', status: 'prepared' } }
  const html = api.view({ view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [publish], lastLooked: '', query: '', runs: [checked], onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  assert.deepEqual(sectionsOf(html), ['Needs your review 1', 'Ready to send 1', 'Ready to merge 1', 'Needs fixing 1', '~Nobody asked to review 1', '~Being prepared 1'])
  assert.doesNotMatch(html, /co-pr-filters|What needs you, by next step/, 'the sections are the filter')
  // The draft whose check came back clean is counted where it waits, folded, and in no badge.
  assert.doesNotMatch(html, /Improve thing 9/, 'folded until it is opened')
  assert.match(api.view({ view: 'needs', projects: [projectFixture('mobius')], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }), /Nothing waits on you/)
})

test('an Inbox row names its repository on its quiet line, with no card around each app', async t => {
  const api = await ui(t)
  if (!api) return
  const asked = pullFixture(1915, { updatedAt: '2026-11-02T08:00:00Z' })
  const project = projectFixture('mobius', { reviewRequests: [asked], incomingReviews: [asked] })
  const html = api.view({
    view: 'needs', projects: [project, projectFixture('quietapp')], records: [], login: 'owner',
    decisionsFor: () => [], lastLooked: '2026-11-01T00:00:00Z', query: '',
    onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {},
  })
  assert.doesNotMatch(html, /co-envelope-head|co-envelope-open/, 'no card header per app')
  assert.match(html, /co-desk-row-over">Möbius · #1915 · <span class="co-who">[\s\S]*?teammate<\/span> · <time/)
  assert.match(html, /Improve thing 1915/)
  // Its heading says what it waits for, so the row does not say it again.
  assert.match(html, /aria-label="Needs your review"/)
  assert.doesNotMatch(html, /co-row-status is-you">waiting for your review</)
  // Changed after the last visit, so the quiet dot is on.
  assert.match(html, /co-newdot/)
  // The quiet app has nothing to show, so it has no row at all.
  assert.doesNotMatch(html, /quietapp/)
})

test('my PRs read as a stack in merge order when they chain, on Pull requests', async t => {
  const api = await ui(t)
  if (!api) return
  const mine = [
    pullFixture(44, { author: { login: 'owner' }, baseRefName: 'head-43' }),
    pullFixture(43, { author: { login: 'owner' } }),
  ]
  const project = projectFixture('kanban', { canonical_repo: 'o/r', incomingReviews: mine })
  const html = api.view({
    view: 'pulls', projects: [project], records: [], login: 'owner',
    decisionsFor: () => [], lastLooked: '', query: '',
    onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {},
  }, 'mine')
  assert.match(html, />Part 1 of 2</)
  assert.match(html, />Part 2 of 2</)
  assert.match(html, /waiting on reviewers/)
})

// Merged lists what GitHub says merged this week, whoever wrote it, then what only this Möbius knows of. Its read is stubbed here.
const mergesUi = () => renderModule(`
  import React from 'react'
  import { renderToStaticMarkup } from 'react-dom/server'
  import { DeskView } from './ui/DeskViews.jsx'
  export const merged = props => {
    const useState = React.useState
    React.useState = initial => useState(initial === 'all' ? 'merged' : initial)
    try { return renderToStaticMarkup(React.createElement(DeskView, props)) } finally { React.useState = useState }
  }
`, [{ name: 'recent-merges', resolveId: id => (id === './useRecentMerges.js' ? '\0recent-merges' : null),
  load: id => (id === '\0recent-merges' ? 'export const useRecentMerges = () => globalThis.recentMerges' : null) }])

test('Merged lists what GitHub says merged by anyone, then what only local records know, newest first and each PR once', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { merged } = await mergesUi()
  const ago = hours => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
  const project = projectFixture('mobius', { canonical_repo: 'o/r' })
  const github = (number, login, hours) => ({ project, pr: pullFixture(number, { state: 'MERGED', mergedAt: ago(hours), author: { login }, title: `GitHub merge ${number}`, additions: 120, deletions: 4 }) })
  globalThis.recentMerges = { rows: [github(10, 'teammate', 1), github(11, 'owner', 5)], reading: false, failed: false }
  const record = (id, number, hours) => ({ id, repo: 'o/r', status: 'merged', number, title: `Local record ${id}`, updated_at: ago(hours) })
  const html = merged({ view: 'pulls', projects: [project], records: [record('same', 11, 4), record('only-here', 12, 3)], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  const titles = [...html.matchAll(/co-desk-row-title">(?:<span[\s\S]*?<\/span>)?([^<]+)</g)].map(match => match[1])
  assert.deepEqual(titles, ['GitHub merge 10', 'Local record only-here', 'GitHub merge 11'], 'the record of #11 is GitHub\'s merge of #11, listed once')
  assert.match(html, /aria-pressed="true">Merged<span class="co-pr-filter-count">3</)
  assert.match(html, /co-desk-row-over">Möbius · #10 · <span class="co-who">[\s\S]*?teammate<\/span> · <time/, 'someone else\'s merge is listed too')
  assert.match(html, /<span class="co-change-total"[^>]*><b>\+120<\/b><em>−4<\/em><\/span>/, 'with its size')
  globalThis.recentMerges = { rows: [], reading: true, failed: false }
  assert.match(merged({ view: 'pulls', projects: [project], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }), /Reading your repositories’ pull requests/)
  delete globalThis.recentMerges
})

test('a row\'s facts are its size on every screen, its checks, and its comments with who wrote last', async t => {
  const api = await ui(t)
  if (!api) return
  const talk = { comments: { totalCount: 3, nodes: [{ author: { login: 'teammate' }, createdAt: '2026-11-02T07:00:00Z' }, { author: { login: 'owner' }, createdAt: '2026-11-02T08:00:00Z' }] }, reviews: { totalCount: 1 } }
  const big = pullFixture(5, { additions: 195432, deletions: 12000, ...talk })
  const html = api.view({ view: 'pulls', projects: [projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [big] })], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  assert.match(html, /<span class="co-change-total" title="195432 lines added, 12000 removed"><b>\+195k<\/b><em>−12k<\/em><\/span>/, 'a list says how big; the page has the exact number')
  assert.match(html, /co-pr-comments" title="4 in the conversation: comments and reviews\. you wrote last">[\s\S]*?4<span class="co-last-word"><span class="co-gh-avatar"[^>]*>O<\/span><time/)
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /co-change-total[^{]*\{[^}]*display:none/, 'the size is never hidden on a phone')
})

test('your own draft with a conflict or failing checks offers its fix on Pull requests, and its row says Fix', async t => {
  const api = await ui(t)
  if (!api) return
  const failing = { commits: { nodes: [{ commit: { statusCheckRollup: { state: 'FAILURE', contexts: { totalCount: 1, checkRunCountsByState: [{ state: 'FAILURE', count: 1 }], statusContextCountsByState: [] } } } }] } }
  const view = extra => api.view({ view: 'pulls', projects: [projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [pullFixture(5, { author: { login: 'owner' }, isDraft: true, ...extra })] })], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  for (const broken of [{ mergeable: 'CONFLICTING' }, failing]) {
    assert.match(view(broken), new RegExp(`<button type="button" class="co-btn co-desk-row-action" aria-label="${NAMES.respond}: Improve thing 5" title="${NAMES.respond}">Fix</button>`), 'the step is Respond, said as Fix')
  }
  assert.doesNotMatch(view({}), />Fix<\/button>/, 'a draft with nothing wrong is not something to fix')
})

test('a Send that waits for its source check stays in sight, off, and says it is checking', async t => {
  const api = await ui(t)
  if (!api) return
  const item = { id: 'c1', kind: 'checking_source', label: 'Reviewed work', record: { id: 'r1', repo: 'o/r', status: 'prepared' } }
  const html = api.view({ view: 'needs', projects: [projectFixture('mobius', { canonical_repo: 'o/r' })], records: [], login: 'owner', decisionsFor: () => [item], lastLooked: '', query: '', onSend: () => ({ ok: true }), onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  assert.match(html, /aria-label="Ready to send"/)
  assert.match(html, /<button type="button" class="co-btn co-desk-row-action" aria-label="Send to GitHub: Reviewed work" title="Send to GitHub" disabled="">Checking…<\/button>/)
})

test('the search filters rows and an empty view explains itself', async t => {
  const api = await ui(t)
  if (!api) return
  const project = projectFixture('mobius', { reviewRequests: [pullFixture(7)] })
  const base = { view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }
  assert.match(api.view({ ...base, query: 'thing 7' }), /Improve thing 7/)
  assert.doesNotMatch(api.view({ ...base, query: 'zzz' }), /co-envelope/)
  assert.match(api.view({ ...base, view: 'pulls', projects: [{ ...project, incomingReviews: [pullFixture(7)] }], query: 'zzz' }), /Nothing matches your search/)
  assert.match(api.view({ ...base, query: 'zzz' }), /Nothing matches your search/)
})

test('a project name in the search keeps that project’s rows in every view, and an author name finds their PRs', async t => {
  const api = await ui(t)
  if (!api) return
  const authored = pullFixture(5, { author: { login: 'owner' }, ...changesRequested })
  const project = projectFixture('kanban', {
    canonical_repo: 'o/r', incomingReviews: [authored, pullFixture(6, { author: { login: 'owner' }, ...changesRequested })], reviewRequests: [pullFixture(7, { author: { login: 'reviewer-person' } })],
  })
  const other = projectFixture('pages', { incomingReviews: [pullFixture(8, { author: { login: 'owner' }, ...changesRequested })] })
  const feedback = { id: 'f5', kind: 'public_attention', label: 'Feedback on five', record: { repo: 'o/r', number: 5 } }
  const prepared = { id: 'p9', kind: 'publish', label: 'Prepared for nine', record: { repo: 'o/r' } }
  const merged = { id: 'm1', repo: 'o/r', status: 'merged', title: 'Landed work', number: 3, updated_at: new Date().toISOString() }
  const base = { projects: [project, other], records: [merged], login: 'owner', decisionsFor: item => (item === project ? [feedback, prepared] : []), lastLooked: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }
  // [view, filter pressed, what it finds]
  const found = [['needs', '', /Improve thing 7[\s\S]*Prepared for nine[\s\S]*Feedback on five[\s\S]*Improve thing 6/], ['pulls', '', /Improve thing 5/], ['pulls', 'mine', /Improve thing 5/], ['pulls', 'merged', /Landed work/]]
  for (const [view, pressed, expected] of found) {
    const html = api.view({ ...base, view, query: 'kanban' }, pressed)
    assert.match(html, expected, `${view} ${pressed}`)
    // The other project's rows stay out: the name narrows the list.
    assert.doesNotMatch(html, /Improve thing 8/, `${view} ${pressed}`)
  }
  // The advertised person search reaches a PR's displayed author.
  assert.match(api.view({ ...base, view: 'needs', query: 'reviewer-person' }), /Improve thing 7/)
  assert.match(api.view({ ...base, view: 'pulls', query: 'owner' }, 'mine'), /Improve thing 5/)
  assert.match(api.view({ ...base, view: 'needs', query: 'nobody-here' }), /Nothing matches your search/)
})

test('each Inbox section folds from its heading: what waits on you starts open, what is quiet starts folded', async t => {
  const api = await ui(t)
  if (!api) return
  const base = { view: 'needs', records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }
  const two = api.view({ ...base, projects: [projectFixture('mobius', { reviewRequests: [pullFixture(7), pullFixture(8)], incomingReviews: [pullFixture(9, { author: { login: 'owner' }, reviewRequests: { totalCount: 0 } })] })] })
  assert.match(two, /<h3><button type="button" class="co-step-head" aria-expanded="true"><span>Needs your review<\/span><b>2<\/b><svg/)
  assert.match(two, /Improve thing 7/)
  assert.match(two, /<h3><button type="button" class="co-step-head" aria-expanded="false"><span>Nobody asked to review<\/span><b>1<\/b><svg/)
  assert.doesNotMatch(two, /Improve thing 9/)
})

test('a PR with a feedback card is listed once in the Inbox, and Pull requests keeps it', async t => {
  const api = await ui(t)
  if (!api) return
  const authored = pullFixture(5, { author: { login: 'owner' }, ...changesRequested })
  const quiet = pullFixture(6, { author: { login: 'owner' }, ...changesRequested })
  const project = projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [authored, quiet] })
  const feedback = { id: 'f5', kind: 'public_attention', label: 'Feedback on five', record: { repo: 'o/r', number: 5 } }
  const base = { projects: [project], records: [], login: 'owner', decisionsFor: () => [feedback], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }
  const needs = api.view({ ...base, view: 'needs' })
  assert.equal((needs.match(/Improve thing 5/g) || []).length, 0)
  assert.match(needs, /Feedback on five/)
  // A PR with no feedback card still gets its own row.
  assert.match(needs, /Improve thing 6/)
  assert.match(api.view({ ...base, view: 'pulls' }), /Improve thing 5/)
})

test('the project screen has no status panel or warning row, and no action is a text link', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /co-project-position|co-status-|co-upstream-warning/)
  assert.doesNotMatch(css, /co-link-action/)
})

// Möbius asks the owner only about what goes out as them, so nothing may send from Möbius's own account in one press.
test('Send on a row is one press only where Möbius asks first; otherwise it opens the work', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const api = await pressable()
  const send = record => {
    let sent = null, opened = null
    const press = api.press({ view: 'needs', projects: [projectFixture('mobius', { canonical_repo: 'o/r' })], records: [], login: 'owner', decisionsFor: () => [{ id: 'p1', kind: 'publish', label: 'Reviewed work', record: { id: 'r1', repo: 'o/r', status: 'prepared', ...record } }], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => { opened = true }, onSend: async () => { sent = true; return { ok: true } } })
    press('Send to GitHub: Reviewed work')
    return { sent, opened }
  }
  assert.deepEqual(send({}), { sent: true, opened: null })
  assert.deepEqual(send({ submission_mode: 'mobius-bot' }), { sent: null, opened: true })
})

test('"See why" on a send that failed opens the unsent work, not the PR it updates', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const api = await pressable()
  let opened = ''
  const item = { id: 'u1', kind: 'private_review', needs: 'send', label: '#9 Update', record: { id: 'r9', repo: 'o/r', number: 9, status: 'prepared', last_submit_error: 'no' } }
  api.press({ view: 'needs', projects: [projectFixture('mobius', { canonical_repo: 'o/r' })], records: [], login: 'owner', decisionsFor: () => [item], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => { opened = 'pull' }, onOpenRecord: () => { opened = 'record' } })('See why: #9 Update')
  assert.equal(opened, 'record')
})

test('the repository list counts what the badge counts, and names a repository with only quiet rows without a number', async t => {
  const api = await ui(t)
  if (!api) return
  let shown = null
  const mine = number => pullFixture(number, { author: { login: 'owner' }, reviewRequests: { totalCount: 0 } })
  api.view({ view: 'needs', projects: [projectFixture('mobius', { canonical_repo: 'o/r', reviewRequests: [pullFixture(1)], incomingReviews: [mine(4)] }), projectFixture('notes', { canonical_repo: 'o/r', incomingReviews: [mine(5)] }), projectFixture('idle')], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {}, renderTop: (filter, repositories) => { shown = repositories; return null } })
  assert.deepEqual(shown.options.map(({ count, hasQuiet }) => [count, hasQuiet]), [[1, true], [0, true], [0, false]])
  assert.deepEqual([...api.picker(shown).matchAll(/<option[^>]*>([^<]*)</g)].map(match => match[1]), ['All repositories', 'Möbius (1)', 'notes'])
})

test('a feedback card is shaped like a PR row: repository and #number, the title, then why it is listed, no second button', async t => {
  const api = await ui(t)
  if (!api) return
  const project = projectFixture('mobius')
  const item = { id: 'f1', kind: 'public_attention', label: '#9 Feedback title', detail: 'A GitHub review requested changes.', record: { repo: 'o/r', number: 9, attention: { type: 'changes_requested', detected_at: '2026-11-02T08:00:00Z' } } }
  const html = api.view({ view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [item], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  assert.match(html, /<button type="button" class="co-desk-row">/)
  assert.match(html, /co-desk-row-title">Feedback title</, 'the number moves to the quiet line, so the title is the title alone')
  assert.match(html, /co-desk-row-over">Möbius · #9 · <time/)
  assert.match(html, /aria-label="Needs fixing"/, 'a change request is fixing to do')
  assert.match(html, /co-row-status is-you">changes requested</)
  assert.doesNotMatch(html, /A GitHub review requested changes\./, 'the row says it in two words, not in a sentence under them')
  assert.doesNotMatch(html, /View PR/)
})

// One PR, three screens, one label and one group (finding B1). The label is the shared decision's own words.
test('a PR says the same thing in the Inbox, in a feedback card, and on Pull requests: the label of its shared decision', async t => {
  const api = await ui(t)
  if (!api) return
  const feedbackOn = { reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: { login: 'teammate' } }] } }] } }
  const own = pullFixture(5, { author: { login: 'owner' }, ...feedbackOn })
  const project = projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [own] })
  const label = standingFor({ pr: own, login: 'owner' }).label
  assert.equal(label, 'Feedback to answer')
  const base = { projects: [project], records: [], login: 'owner', lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} }
  const needs = api.view({ ...base, view: 'needs', decisionsFor: () => [] })
  const mine = api.view({ ...base, view: 'pulls', decisionsFor: () => [] })
  const said = new RegExp('co-row-status is-you">feedback to answer<')
  assert.match(needs, said, 'Inbox')
  assert.match(mine, said, 'Pull requests')
  // The same PR as a saved feedback card: it was "Needs your decision"; now it reads as the PR does.
  const card = { id: 'f5', kind: 'public_attention', label: '#5 Improve thing 5', detail: 'A reviewer commented after the approval.', record: { repo: 'o/r', number: 5 } }
  const carded = api.view({ ...base, view: 'needs', decisionsFor: () => [card] })
  assert.match(carded, said, 'in the same words the PR wears on Pull requests')
  assert.doesNotMatch(carded, /Needs your decision/)
  assert.match(carded, /co-desk-row-title">Improve thing 5</, 'the PR\'s own title, with no number in front')
  assert.match(carded, /co-desk-row-over">Möbius · #5 · <span class="co-who">[\s\S]*?you<\/span><\/span>/)
})

test('a saved card says that an agent needs you, and not a failure GitHub now says is over', async t => {
  const api = await ui(t)
  if (!api) return
  const checksAre = state => ({ mergeable: 'MERGEABLE', commits: { nodes: [{ commit: { statusCheckRollup: { state, contexts: { totalCount: 1, checkRunCountsByState: [{ state, count: 1 }], statusContextCountsByState: [] } } } }] } })
  const row = (type, extra, record = {}) => {
    const project = projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [pullFixture(5, { author: { login: 'owner' }, ...extra })] })
    const card = { id: 'f5', kind: 'public_attention', label: '#5 Improve thing 5', record: { repo: 'o/r', number: 5, needs_attention: true, attention: { type, message: 'A trade-off.' }, ...record } }
    return api.view({ view: 'needs', projects: [project], records: [], login: 'owner', lastLooked: '', query: '', decisionsFor: () => [card], onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  }
  const held = row('human_required', checksAre('SUCCESS'))
  assert.match(held, /co-row-problem">Agent needs you</)
  assert.doesNotMatch(held, /co-row-status/, 'it does not name somebody else\'s turn beside it')
  const answer = { reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: { login: 'teammate' } }] } }] } }
  assert.match(row('human_required', { ...checksAre('SUCCESS'), ...answer }), /co-row-status is-you">feedback to answer</, 'the PR already says what to do')
  const draft = { ...checksAre('SUCCESS'), isDraft: true }
  assert.match(row('human_required', draft), /co-row-problem">Agent needs you</, 'a draft has no words of its own')
  const blocked = { needs_attention: false, attention: null, autopilot: { enabled: true, state: 'blocked' } }
  assert.match(row('', checksAre('SUCCESS'), blocked), /co-row-problem">Agent needs you</, 'the agent stopped without a note')
  for (const pr of [checksAre('SUCCESS'), draft]) assert.match(row('outside_activity', pr), /co-row-status is-you">new feedback</)
  const onlyCommented = { ...checksAre('SUCCESS'), latestReviews: { nodes: [{ state: 'COMMENTED', submittedAt: '2026-11-02T08:00:00Z', body: '', author: { login: 'teammate', __typename: 'User' }, commit: { oid: HEAD } }] } }
  const comment = row('github_activity', onlyCommented)
  assert.match(comment, /co-row-status is-you">commented · not approved</)
  assert.doesNotMatch(comment, /new feedback/, 'one comment is said once')
  const attentions = ['merge_conflict', 'checks_failed', 'changes_requested', 'github_activity', 'human_required', 'outside_activity', 'something_new']
  // On this PR of yours that waits on its reviewers, only a card whose matter is dealt with has no row; every other row says why it is there.
  const dealtWith = (type, state, isDraft) => !isDraft && state !== 'FAILURE' && ['merge_conflict', 'checks_failed', 'changes_requested'].includes(type)
  for (const type of attentions) for (const state of ['SUCCESS', 'FAILURE', 'IN_PROGRESS']) for (const isDraft of [false, true]) {
    const html = row(type, { ...checksAre(state), isDraft }), name = `${type}, checks ${state}, draft ${isDraft}`
    assert.equal(html.includes('data-desk-row="decision:'), !dealtWith(type, state, isDraft), name)
    if (!dealtWith(type, state, isDraft)) assert.match(html, /co-row-(status|problem)/, `${name}: the row says nothing`)
  }
  assert.match(row('checks_failed', checksAre('FAILURE')), /co-row-problem">/)
  assert.doesNotMatch(row('checks_failed', checksAre('IN_PROGRESS')), /co-row-problem/, 'the checks run again')
  assert.doesNotMatch(row('merge_conflict', checksAre('SUCCESS')), /co-row-problem/)
  assert.match(row('merge_conflict', { ...checksAre('SUCCESS'), mergeable: 'UNKNOWN' }), /co-row-problem">Conflict</, 'GitHub is still working it out')
})

test('a running review is the frame alone, with no tag on the row; one that stopped says so', async t => {
  const api = await ui(t)
  if (!api) return
  const project = projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [pullFixture(5, { author: { login: 'owner' } })] })
  const run = execution => ({ id: 'run', created_at: '2026-11-03T22:00:00Z', state: 'running', execution_state: execution, chat_id: 'c', items: [{ repo: 'o/r', number: 5, head_sha: HEAD, state: 'reviewing' }] })
  const mine = runs => api.view({ view: 'pulls', projects: [project], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', runs, onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  const working = mine([run('running')])
  assert.match(working, /data-frame="reviewing"/)
  assert.doesNotMatch(working, /Agent working|Waiting on reviewers/, 'the frame says it; no tag does')
  const stopped = mine([run('failed')])
  assert.match(stopped, /data-frame="verdict"/)
  assert.match(stopped, /co-row-problem">Agent did not finish</, 'a stopped agent is an exception, so it is the row\'s badge')
})

test('an approved PR is a Merge row, whatever GitHub\'s own decision says; pending checks are not', async t => {
  const api = await ui(t)
  if (!api) return
  const approvedBy = { latestOpinionatedReviews: { nodes: [{ state: 'APPROVED', author: { login: 'teammate' }, commit: { oid: HEAD } }] } }
  const ready = pullFixture(5, { author: { login: 'owner' }, reviewDecision: null, ...approvedBy })
  const running = pullFixture(6, { author: { login: 'owner' }, ...approvedBy, commits: { nodes: [{ commit: { statusCheckRollup: { state: 'PENDING', contexts: { totalCount: 1, checkRunCountsByState: [{ state: 'PENDING', count: 1 }], statusContextCountsByState: [] } } } }] } })
  const project = projectFixture('mobius', { canonical_repo: 'o/r', incomingReviews: [ready, running] })
  const html = api.view({ view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [], lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  const merge = html.slice(html.indexOf('aria-label="Ready to merge"'))
  assert.match(merge.slice(0, merge.indexOf('</section>')), /Improve thing 5/)
  assert.doesNotMatch(html, /Improve thing 6/, 'approved, but its checks are still running')
  assert.doesNotMatch(html, /co-desk-row-action/, 'no button where this Möbius cannot merge')
  const able = api.view({ view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [], capabilities: { merge_now: true }, lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  assert.match(able, /<button type="button" class="co-btn co-desk-row-action" aria-label="Merge: Improve thing 5" title="Merge">Merge<\/button>/, 'where it can, the row has its button')
})

// Every Inbox row, whatever it is, has one layout (finding B4), so every row has one height.
test('every Inbox row has one layout: a quiet line with repository · #number · who · when, the title, then one facts line with its status', async t => {
  const api = await ui(t)
  if (!api) return
  const feedbackOn = { reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: { login: 'teammate' } }] } }] } }
  const project = projectFixture('mobius', { canonical_repo: 'o/r', reviewRequests: [pullFixture(1)], incomingReviews: [pullFixture(2, { author: { login: 'owner' }, ...changesRequested, ...feedbackOn })] })
  const note = 'The follow-up agent stopped: a reviewer raised a product trade-off that needs your decision. '.repeat(5).trim()
  const card = { id: 'f3', kind: 'public_attention', label: '#3 Card title', detail: note, record: { repo: 'o/r', number: 3, attention: { type: 'github_activity', detected_at: '2026-11-02T08:00:00Z' } } }
  const reviewedPull = pullFixture(4, { headRefOid: 'b'.repeat(40), viewerLatestReview: { state: 'APPROVED', commit: { oid: HEAD } } })
  const entry = { id: 'o/r#4', at: 1, bucket: 'waiting', run: { created_at: '2026-11-03T22:00:00Z' }, item: { repo: 'o/r', number: 4, title: 'Reviewed title' }, chips: [{ label: 'New commits · review again', tone: 'owner' }], pull: reviewedPull, decision: standingFor({ pr: reviewedPull, login: 'owner' }) }
  const html = api.view({ view: 'needs', projects: [project], records: [], login: 'owner', decisionsFor: () => [card], lastLooked: '', query: '', reviews: { entries: [entry] }, onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {} })
  const items = html.split('<div class="co-desk-item').slice(1)
  assert.equal(items.length, 4, 'a request, a card, an own PR that needs a step, a PR to review again')
  for (const row of items) {
    const at = marker => row.indexOf(marker)
    assert.ok(at('co-desk-row-over') > -1 && at('co-desk-row-over') < at('co-desk-row-title'), 'the quiet line, then the title')
    assert.ok(at('co-desk-row-title') < at('co-row-facts'), 'the title, then the facts')
    // A request's heading already says it waits for your review, so only its facts show.
    if (at('co-row-status') > -1) assert.ok(at('co-row-facts') < at('co-row-status'), 'the status is part of the facts line')
    assert.doesNotMatch(row, /co-row-problem|co-desk-note/, 'nothing is wrong with these, so none wears a badge or a line of its own')
  }
  assert.equal(items.filter(row => row.includes('co-row-status')).length, 3)
  assert.ok(!html.includes(note), 'a saved note is read on the PR, not in the list')
  const again = items.find(row => row.includes('Reviewed title'))
  assert.match(again, /co-desk-row-over">Möbius · #4 · <span class="co-who">[\s\S]*?teammate<\/span> · you reviewed <time/)
  assert.match(again, /co-row-status is-you">new commits · review again</)
  assert.doesNotMatch(html, /Pull request #4/)
})

test('only the Inbox wears a badge; every other number is plain', async t => {
  const api = await ui(t)
  if (!api) return
  const html = api.rail({ view: 'needs', counts: countsFixture, projects: [], attention: {}, selectedKey: '', onView: () => {}, onOpenProject: () => {} })
  assert.match(html, /co-rail-label">Inbox<\/span><b class="co-rail-count is-you">7</)
  // Pull requests lists everything open, so it carries no number; Activity says how many agents are running.
  assert.match(html, /co-rail-label">Pull requests<\/span><\/button>/)
  assert.match(html, /co-rail-label">Activity<\/span><\/button>/)
  assert.equal(html.match(/co-rail-count/g).length, 1)
  const running = api.rail({ view: 'needs', counts: { ...countsFixture, reviewsRunning: 2 }, projects: [], attention: {}, selectedKey: '', onView: () => {}, onOpenProject: () => {} })
  assert.match(running, /co-rail-total">2 running</)
})

test('the sync note keeps the last successful time visible beside a failed retry, including on phones', () => {
  const guard = readFileSync(new URL('../ui/GithubParts.jsx', import.meta.url), 'utf8')
  assert.match(guard, /note\.failed \? 'Couldn’t sync'/)
  assert.match(guard, /Last synced /)
  const theme = readFileSync(new URL('../theme.js', import.meta.url), 'utf8')
  // Sync is one short line, the size of Settings (owner's request, 2026-12-29): only the time or the failure is drawn after the word.
  assert.match(theme, /\.co-sync-copy \{ display:flex; align-items:baseline;/)
  assert.match(guard, /<span className="co-visually-hidden">Last synced <\/span><TimeAgo compact value=\{note\.at\} \/>/)
  assert.match(guard, /<span className="co-visually-hidden"><TimeAgo compact prefix=" · last synced "/)
  assert.doesNotMatch(theme, /\.co-btn\.co-toolbar-refresh \{[^}]*min-height/, 'no height of its own')
})

test('each label is its word beside a dot of its GitHub colour, a bot says bot, and GitHub\'s own verdict is a word too', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { labels } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { PullLabels } from './ui/GithubParts.jsx'
    export const labels = pr => renderToStaticMarkup(React.createElement(PullLabels, { pr }))
  `)
  const { githubVerdict: verdict } = await import('../review-list.js')
  const node = name => ({ name, color: '0075ca' })
  assert.equal(labels({ author: { login: 'owner' }, labels: { nodes: [node('area: ui'), node('bug'), node('maintenance')] } }), '<span class="co-row-labels" role="group" aria-label="Labels">' + [['area: ui', 'ui'], ['bug', 'bug'], ['maintenance', 'maintenance']].map(([name, word]) => `<span class="co-label" title="${name}"><i aria-hidden="true" style="background:#0075ca"></i><span>${word}</span></span>`).join('') + '</span>', 'the colour is a dot beside the word')
  assert.match(labels({ author: { login: 'dependabot' }, labels: { nodes: [node('dependencies'), node('javascript')] } }), />bot</)
  assert.equal(labels({ author: { login: 'owner' }, labels: { nodes: [] } }), '')
  assert.equal(verdict({ reviewDecision: 'APPROVED' }).label, 'Approved')
  assert.equal(verdict({ reviewDecision: 'REVIEW_REQUIRED' }), null)
})

test('a row of every open PR says GitHub\'s verdict on someone else\'s PR, never on yours, and says a review is wanted only where you were asked', async () => {
  const { listChips } = await import('../review-list.js')
  const labelsOf = (pr, login, requested = false) => listChips(pr, standingFor({ pr, login }), requested).map(chip => chip.label)
  const theirs = pullFixture(5, { reviewDecision: 'CHANGES_REQUESTED', ...changesRequested })
  assert.equal(labelsOf(theirs, 'owner')[0], 'Changes requested')
  assert.deepEqual(labelsOf(pullFixture(6, { author: { login: 'owner' } , reviewDecision: 'APPROVED' }), 'owner').filter(label => label === 'Approved'), [], 'on your own PR the machine\'s words are the verdict')
  assert.deepEqual(labelsOf(pullFixture(7), 'owner'), [], 'nearly every PR could be reviewed: a row says so only where you were asked')
  assert.deepEqual(labelsOf(pullFixture(7), 'owner', true), ['Waiting for your review'])
  assert.deepEqual(listChips({ reviewDecision: 'APPROVED' }, null, false), [{ label: 'Approved', tone: 'good' }], 'a row that holds only its titles knows no more than that')
})

test('rows keep their checkbox and Assign out of sight until wanted, and the header checkbox stays', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-pr-row \.co-pr-select \{ opacity:0/)
  // Keyboard focus reveals them; a mouse user who closed a picker is not left with them showing.
  assert.match(css, /html\[data-input="keyboard"\] \.co-pr-row:has\(:focus-visible\) \.co-pr-select/)
  assert.match(css, /\.co-pr-assign\.is-quiet \{ opacity:0/)
  assert.match(css, /@media \(hover:none\) \{ \.co-pr-row \.co-pr-select, \.co-pr-assign\.is-quiet \{ opacity:1/)
  assert.doesNotMatch(css, /\n\.co-pr-select \{ opacity:0/)
})

test('the hover Assign is an icon so the row keeps its width', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-pr-headline \{ display:flex;[^}]*justify-content:space-between/)
  assert.match(css, /\.co-pr-assign\.is-quiet span \{ display:none; \}/)
  assert.match(css, /\.co-pr-assign\.is-quiet span \{ display:inline; \}/)
})

test('one row everywhere: the app\'s icon, the line that names it, the title, then a facts line that never wraps, with what is wrong first in it', () => {
  const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  const css = read('workspace-theme.js')
  assert.match(read('ui/DeskRow.jsx'), /<ProjectIcon project=\{project\} className="co-desk-glyph" \/>\s*<span className="co-desk-row-main">\s*<span className="co-desk-row-line">\{icon\}<span className="co-desk-row-over">\{over\}<\/span><\/span>\s*<span className="co-desk-row-title">\{title\}<\/span>/)
  assert.match(read('ui/DeskRow.jsx'), /<div className="co-desk-row-foot"><span className="co-row-facts">\{facts\}<RowProblem chips=\{chips\} \/><RowStatus chips=\{chips\} \/>\{labels\}<\/span><\/div>/)
  assert.match(read('ui/PullRequests.jsx'), /<div className="co-row-facts">[\s\S]*?<RowStatus chips=\{chips\} \/>\s*<PullLabels pr=\{pr\} \/>\s*<\/div>\s*<\/div>\s*<div className="co-pr-aside">\s*<RowProblem chips=\{chips\} \/>/)
  assert.match(css, /\.co-row-facts \{[^}]*white-space:nowrap;/)
  for (const row of ['co-pr-row', 'co-skel-row']) assert.match(css, new RegExp(`\\.${row} \\{[^}]*min-height:var\\(--co-row-height\\)`), row)
  assert.match(css, /\n\.co-desk-item \{[^}]*min-height:var\(--co-desk-row-height\)/, 'a desk row has three lines, so a height of its own')
})

test('the whole row of a repository list opens the PR, and its own controls stay above that', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-pr-row \{ position:relative;/)
  assert.match(css, /\.co-pr-open::after \{ content:''; position:absolute; inset:0; \}/)
  assert.match(css, /\.co-pr-row > \.co-pr-select, \.co-pr-aside button, \.co-pr-row > \.co-task-content \{ position:relative; z-index:1; \}/)
})

test('the attention bar does not sit inside a second border', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-decisions:has\(> \.co-attn:only-child\) \{ border:0; \}/)
})

test('the decisions box does not clip, so a menu can open past its bottom edge', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  const box = css.match(/\n\.co-decisions \{[^}]*\}/)?.[0] || ''
  assert.ok(box && !/overflow/.test(box), 'The box around the prepared-PR bar clips its open-for-review menu')
})

test('Assign is a list that drops from its own button, a sheet on a phone: no pane opens inside a row or above the list', () => {
  const list = readFileSync(new URL('../ui/PullRequests.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(list, /task:assign|assignAnchor|is-assigning/, 'no row holds a pane or wears a state for it')
  assert.match(list, /<AssignMenu /)
  const menu = readFileSync(new URL('../ui/AssignMenu.jsx', import.meta.url), 'utf8')
  assert.match(menu, /open && sheet \? <ReviewDialog label="Assign" onClose=\{close\}>\{list\}<\/ReviewDialog> : list/)
  assert.match(menu, /useKeepOnScreen\(popup, open && !sheet\)/, 'the list never opens past the edge of the page')
})

test('the attention bar toggle has no frame and swaps its word with the chevron', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  const toggle = css.match(/\.co-attn-toggle \{[^}]*\}/)?.[0] || ''
  assert.ok(toggle && !/border|background/.test(toggle))
  assert.match(css, /\.co-attn-hide, \.co-attn\[open\] \.co-attn-show \{ display:none; \}/)
  assert.match(css, /\.co-attn\[open\] \.co-attn-toggle \.co-icon \{ transform:rotate\(180deg\)/)
})

test('attention rows and the show-more control stay inside the bar', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-attention-row \{ box-sizing:border-box;/)
  assert.match(css, /\.co-attn-more \{ box-sizing:border-box;/)
})

test('on a phone the four views are one row of tabs with every tab on screen, the repositories one of them', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderToStaticMarkup, React, DeskChips } = await (await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { DeskChips } from './ui/Desk.jsx'
    export { React, renderToStaticMarkup, DeskChips }
  `))
  const html = renderToStaticMarkup(React.createElement(DeskChips, { view: 'needs', counts: { questions: 1, requests: 2, merge: 3, fix: 1, mine: 17, reviewsRunning: 0 }, onView() {} }))
  assert.equal((html.match(/<button/g) || []).length, 4, 'four views, no scrolling row of nine')
  assert.match(html, /aria-pressed="true" aria-label="Inbox, 7"><span>Inbox<\/span><b>7<\/b>/)
  assert.match(html, /aria-label="Pull requests"><span>PRs<\/span><\/button>/, 'a short word where a phone has little room; the full name is read aloud')
  assert.match(html, /aria-label="Activity"><span>Activity<\/span><\/button>/, 'a zero shows no number at all, not a stray 0 or dot')
  assert.match(html, /aria-label="Repositories"><span>Repos<\/span><\/button>/)
  assert.match(renderToStaticMarkup(React.createElement(DeskChips, { view: 'runs', counts: { reviewsRunning: 2 }, onView() {} })), /aria-label="Activity, 2"><span>Activity<\/span><b>2<\/b>/, 'agents at work are counted')
  assert.doesNotMatch(html, /·|To confirm|Merged this week|PR reviews|My work|Your edits|Needs you|My PRs/)
})

test('the phone keeps Sync and Settings labelled, a sticky review footer and decision bar', () => {
  const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  const theme = read('theme.js'), work = read('workspace-theme.js'), app = read('index.jsx')
  assert.match(app, /<span className="co-sync-label">\{refreshingAll \? <Shine>Syncing…<\/Shine> : NAMES\.syncShort\}<\/span>/)
  assert.equal(NAMES.syncShort, 'Sync', 'the header says only Sync; the accessible name and other sentences keep Sync with GitHub')
  assert.match(theme, /\.co-sync-note:not\(\.is-failed\) \{ position: absolute;/, 'on a phone only the last-sync note is hidden from sight (still read aloud); the word Sync stays visible')
  assert.doesNotMatch(theme, /\.co-sync-label[^{]*\{ position: absolute;/, 'the word Sync is never visually hidden, so the mark is not the only hint')
  assert.match(theme, /\.co-btn\.co-toolbar-settings \{[^}]*display: none/, 'the header has no Settings where the rail has one')
  assert.match(work, /\.co-rail \{ display:none; \}\n  \.co-btn\.co-toolbar-settings \{ display:inline-flex; \}/, 'below 980px the rail is gone and the header takes Settings, with its word')
  assert.match(work, /\.co-rw-foot \{ position:sticky; bottom:0;/, 'the review window\'s button stays on screen at every width: the card scrolls, its footer does not (finding 3)')
  assert.match(work, /\.co-decision-bar \{ display:flex; position:sticky; bottom:0;/)
})

// Every view and Repositories are one layout: the title with its filter line, then the same search field, then the list.
test('every view and Repositories share one top: the title with its filter line, then one search field', () => {
  const source = readFileSync(new URL('../ui/SourceMap.jsx', import.meta.url), 'utf8')
  assert.equal((source.match(/<SearchField /g) || []).length, 2, 'both screens use the one search component')
  assert.doesNotMatch(source, /type="search"/, 'no screen draws its own search field')
  assert.match(source, /const renderTop = \(filterLine, searchField, repositories = null\) => <>\s*<header className=\{'co-view-heading'[^>]*><h2>\{viewLabel\}<\/h2>\{filterLine\}<\/header>\s*<div className="co-desk-find">\{searchField\}/)
  assert.match(source, /<DeskView view=\{desk\.view\} renderTop=\{\(filterLine, repositories\) => renderTop\(filterLine, <SearchField label="Find a PR, person or repository"/)
  const directory = source.slice(source.indexOf('<div className="co-directory">'))
  assert.ok(directory.indexOf('renderTop(<FilterLine') > -1 && directory.indexOf('renderTop(<FilterLine') < directory.indexOf('<SearchField'), 'Repositories: filters, then search')
  for (const view of ['DeskViews.jsx', 'PullsView.jsx', 'ActivityView.jsx']) assert.match(readFileSync(new URL(`../ui/${view}`, import.meta.url), 'utf8'), /renderTop\(/, view)
})

// Every search in the app is one component, so none looks like a different control (the Assign window's field once was a bare browser input).
test('every search in the app is the one SearchField, with Clear while there is text', async t => {
  const { readdirSync } = await import('node:fs')
  const ui = new URL('../ui/', import.meta.url)
  const own = readdirSync(ui).filter(name => name.endsWith('.jsx') && name !== 'SearchField.jsx')
    .filter(name => /type=["']search["']/.test(readFileSync(new URL(name, ui), 'utf8')))
  assert.deepEqual(own, [], 'a screen draws its own search input')
  for (const [file, label] of [['PeopleList.jsx', 'Find a person'], ['PullRequests.jsx', 'Find a pull request'], ['PullFiles.jsx', 'Filter files by name']]) {
    assert.match(readFileSync(new URL(file, ui), 'utf8'), new RegExp(`<SearchField [^>]*label="${label}"`), `${label} uses SearchField`)
  }
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { renderToStaticMarkup, React, SearchField } = await (await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { SearchField } from './ui/SearchField.jsx'
    export { React, renderToStaticMarkup, SearchField }
  `))
  const empty = renderToStaticMarkup(React.createElement(SearchField, { label: 'Find a person', value: '', onChange() {} }))
  assert.match(empty, /placeholder="Find a person"[^>]*aria-label="Find a person"|aria-label="Find a person"[^>]*placeholder="Find a person"/)
  assert.doesNotMatch(empty, /co-search-clear/, 'no Clear on an empty field')
  const typed = renderToStaticMarkup(React.createElement(SearchField, { label: 'Find a person', value: 'ada', onChange() {} }))
  assert.match(typed, /co-search-clear" aria-label="Clear search"/)
  const off = renderToStaticMarkup(React.createElement(SearchField, { label: 'Find a person', value: 'ada', disabled: true, onChange() {} }))
  assert.doesNotMatch(off, /co-search-clear/, 'a disabled field cannot be cleared')
})

// ---- Your choice in the Inbox ----

test('a PR whose saved answer asks the owner to choose is an Inbox row that says how many points wait, and opens on the Review tab', async t => {
  const api = await ui(t)
  if (!api) return
  const { normalizeResult } = await import('../respond-result.js')
  const example = JSON.parse(readFileSync(new URL('./fixtures/respond-result.example.json', import.meta.url), 'utf8'))
  const shared = JSON.parse(readFileSync(new URL('./fixtures/respond-choices.cases.json', import.meta.url), 'utf8'))
  const own = pullFixture(7, { author: { login: 'owner' }, headRefOid: example.pr.head_sha, repository: { nameWithOwner: 'owner/repo', viewerPermission: 'WRITE' },
    reviewThreads: { nodes: [{ isResolved: false, comments: { nodes: [{ author: { login: 'teammate' } }] } }] } })
  const project = projectFixture('repo', { canonical_repo: 'owner/repo', incomingReviews: [own] })
  const answer = state => ({ slug: 'owner__repo__7', result: normalizeResult({ ...example, state, ...(state === 'choosing' ? { choices: shared.valid.slice(0, 2) } : {}) }), decision: null, picks: null })
  const base = { projects: [project], records: [], login: 'owner', lastLooked: '', query: '', onOpenProject: () => {}, onOpenPull: () => {}, onOpenRecord: () => {}, view: 'needs', decisionsFor: () => [] }
  const html = api.view({ ...base, responses: [answer('choosing')] })
  assert.match(html, /co-row-status is-you">your choice · 2 points</)
  assert.match(html, /data-frame="verdict"/, 'the amber frame: the Review tab, where the card is')
  // The same PR with an ordinary ready answer keeps its own words.
  const ready = api.view({ ...base, responses: [answer('ready')] })
  assert.match(ready, /draft to send/)
})
