// The look of a PR: its state in words, icon buttons that name themselves in a
// tooltip, and one window head.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'

let renderer
async function load(t) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { PullStateLine } from './ui/GithubParts.jsx'
    import { CloseWindowButton, WindowHead } from './ui/WindowHead.jsx'
    const html = (component, props) => renderToStaticMarkup(React.createElement(component, props))
    export const state = (pr, note) => html(PullStateLine, { pr, note })
    export const head = ({ withClose, ...props }) => html(WindowHead, { ...props, tools: withClose ? React.createElement(CloseWindowButton, { onClick() {} }) : null })
  `)
  return renderer
}

test('the PR page says its state in words beside GitHub\'s icon, and what the state does not say after it', async t => {
  const mod = await load(t)
  if (!mod) return
  const words = html => html.replace(/<span class="co-visually-hidden">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '')
  for (const [name, pr] of Object.entries({ Open: {}, Draft: { isDraft: true }, Merged: { state: 'MERGED' }, Closed: { state: 'CLOSED' } })) {
    assert.equal(words(mod.state(pr)), name)
    assert.match(mod.state(pr), new RegExp(`co-gh-state is-${name.toLowerCase()}"`))
  }
  assert.equal(words(mod.state({}, 'Approved')), 'Open · Approved')
})

test('an icon-only button names itself after 2 s of hover, at once on keyboard focus, and while a finger holds it', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-tip::after \{ content:attr\(data-tip\);/)
  assert.match(css, /\.co-tip:hover::after \{ opacity:1; transition-delay:2s; \}/)
  assert.match(css, /\.co-tip:focus-visible::after \{ opacity:1; transition-delay:0s; \}/)
  assert.match(css, /@media \(hover:none\) \{.*\.co-tip:active::after \{ opacity:1; transition-delay:0s; \}/)
  // Reduced motion shortens the fade, never the 2 s wait that stops a tooltip flashing past.
  assert.match(css, /prefers-reduced-motion:reduce\) \{ \.co-tip::after \{ transition-duration:0s; \}/)
})

test('Escape hides an icon button tooltip until the pointer or focus leaves that button', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-pr-detail-actions\.is-tips-off \.co-tip::after \{ opacity:0; transition-delay:0s; \}/)
  const hook = readFileSync(new URL('../ui/useTipDismiss.js', import.meta.url), 'utf8')
  assert.match(hook, /event\.key === 'Escape'\) setDismissed\(true\)/)
  assert.match(hook, /onPointerOut: event => /)
  assert.match(hook, /onBlur: rearm/)
  const detail = readFileSync(new URL('../ui/PullRequestDetail.jsx', import.meta.url), 'utf8')
  assert.match(detail, /className=\{'co-pr-detail-actions' \+ tips\.className\} onPointerOut=\{tips\.onPointerOut\} onBlur=\{tips\.onBlur\}/)
})

test('every agent and confirm window starts with the same head: the repository, then the job with the number, then the branches on one line', async t => {
  const mod = await load(t)
  if (!mod) return
  const pr = { number: 1923, title: 'Example PR name', repository: { nameWithOwner: 'team/repo' } }
  const one = mod.head({ title: 'Review', titleId: 'x', pulls: [pr], withClose: true })
  assert.match(one, /<p class="co-rw-eyebrow">team\/repo<\/p><h3 id="x">Review #1923<\/h3><\/div>/)
  assert.doesNotMatch(one, /Example PR name/, 'the PR’s name is not repeated: the window was opened from that PR')
  assert.match(one, /class="co-rw-tools"><button[^>]*aria-label="Close"/)
  // The branches the PR merges from and into sit under the job, as on the PR page (one shared BranchFlow).
  const branched = mod.head({ title: 'Merge #1923 into main?', pulls: [{ ...pr, headRefName: 'feat/window', baseRefName: 'main' }] })
  assert.match(branched, /<h3>Merge #1923 into main\?<\/h3><p class="co-branch-flow" aria-label="Branches"><code>feat\/window<\/code><span class="co-branch-to">[\s\S]*?<code>main<\/code><\/span><\/p>/, 'a job that already names the number is not given it twice')
  // A long name is split in the markup, whole in the page: its start may shrink behind an ellipsis, its end never does.
  const long = mod.head({ title: 'Review', pulls: [{ ...pr, headRefName: 'dependabot/npm_and_yarn/frontend/frontend-minor-patch-626b2fc4c8', baseRefName: 'main' }] })
  assert.match(long, /<code><span class="co-branch-start">dependabot\/npm_and_yarn\/frontend\/frontend-minor-patch<\/span>-626b2fc4c8<\/code>/)
  const sheet = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(sheet, /\.co-rw-lines \.co-branch-flow \{[^}]*flex-wrap:nowrap;/, 'the branches always share one line in a window')
  assert.match(sheet, /\.co-rw-lines \.co-branch-start \{ min-width:2ch; overflow:hidden; text-overflow:ellipsis; \}/)
  assert.doesNotMatch(one, /co-branch-flow/, 'a PR whose branches are not known shows no branch line')
  const several = mod.head({ title: 'Review', pulls: [{ ...pr, headRefName: 'a', baseRefName: 'main' }, { ...pr, number: 2, headRefName: 'b', baseRefName: 'main' }] })
  assert.doesNotMatch(several, /co-branch-flow/, 'a window over several PRs lists them and names no one branch')
  assert.match(several, /<p class="co-rw-eyebrow">2 PRs<\/p>/)
  const detail = readFileSync(new URL('../ui/PullRequestDetail.jsx', import.meta.url), 'utf8')
  assert.match(detail, /<BranchFlow pr=\{pr\}( inline)? \/>/, 'the PR page and the windows draw the branches with the same component')
  assert.match(mod.head({ title: 'Withdraw this pull request?', eyebrow: 'team/repo #4' }), /<p class="co-rw-eyebrow">team\/repo #4<\/p><h3>Withdraw this pull request\?<\/h3><\/div>/, 'a record that is not a PR on GitHub names itself and shows no PR line')
  const dir = new URL('../ui/', import.meta.url)
  const own = readdirSync(dir).filter(file => file.endsWith('.jsx') && file !== 'WindowHead.jsx')
    .filter(file => readFileSync(new URL(file, dir), 'utf8').includes('className="co-rw-head'))
  assert.deepEqual(own, [], 'a window that draws its own head can drift from the other three lines')
})
