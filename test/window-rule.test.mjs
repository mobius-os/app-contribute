import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const css = read('workspace-theme.js')

// DESIGN.md, The Window Rule: every pop-up over the page is one blurred, darkened backdrop and one round card.
test('every window backdrop is darkened and blurred, and every window card takes the window radius', () => {
  for (const selector of ['.co-dialog::backdrop', '.co-picture-viewer::backdrop', '  .co-agent-menu-scrim']) {
    const rule = css.split('\n').find(line => line.startsWith(`${selector} {`)) || ''
    assert.match(rule, /background:rgba\(0,0,0,\.7\); -webkit-backdrop-filter:blur\(8px\); backdrop-filter:blur\(8px\);/, `${selector} is darkened and blurred`)
  }
  for (const selector of ['.co-dialog', '.co-picture-viewer']) {
    const rule = css.split('\n').find(line => line.startsWith(`${selector} {`)) || ''
    assert.match(rule, /border-radius:var\(--co-radius-window\)/, `${selector} is a round card`)
    assert.match(rule, /border:1px solid color-mix\(in srgb,var\(--accent\) 28%,var\(--border\)\)/, `${selector} has the faint accent edge`)
  }
  assert.match(css, /border-top:1px solid color-mix\(in srgb,var\(--accent\) 28%,var\(--border\)\); border-radius:var\(--co-radius-window\) var\(--co-radius-window\) 0 0;/, 'the phone Actions sheet has the same edge and a round top, and no accent line')
})

test('the pop-ups all open in the one shared window, and none draws its own backdrop', () => {
  assert.match(read('ui/TaskPane.jsx'), /dock \? <ReviewDialog label="Project action" onClose=\{task\.close\}>\{pane\}<\/ReviewDialog> : pane/, 'Send to GitHub and Mark ready')
  assert.match(read('ui/ConfirmWindow.jsx'), /<ReviewDialog role="alertdialog"/, 'Withdraw and Discard')
  for (const file of ['ui/PullRequests.jsx']) assert.match(read(file), /<ReviewDialog onClose=/, `${file} opens the agent, confirm and Set aside windows in it`)
  const backdrops = ['theme.js', 'workspace-theme.js', 'button-theme.js'].flatMap(file => read(file).split('\n').filter(line => /^\s*\.[\w-]*(backdrop|scrim)[\w-]*\s*\{/.test(line)).map(line => line.trim().split(' ')[0]))
  assert.deepEqual([...new Set(backdrops)].sort(), ['.co-agent-menu-scrim'], 'the other backdrops are the windows\' own native ::backdrop (the shared window and the picture viewer)')
})

// Buttons keep their natural width at the window's trailing edge (owner's choice, 2026-12-24: no large buttons, it replaced the wide pair).
test('a window keeps its foot on screen; its buttons sit at their own width at the trailing edge, and labels too long for one line stack, the main one on top', () => {
  assert.match(css, /\.co-rw-foot \{ position:sticky; bottom:0;/)
  assert.match(css, /\.co-rw-actions \{ display:flex; justify-content:flex-end; gap:10px; \}/)
  assert.match(css, /\.co-rw-actions \{ flex-wrap:wrap-reverse; \}/)
  assert.doesNotMatch(css, /\.co-rw-actions > \.co-btn[^{]*\{[^}]*flex(-grow)?:/, 'no button in the foot grows to fill it')
  assert.match(css, /\.co-task-dock > \.co-run-approval \.co-run-approval-actions \{ display:flex; flex-direction:column-reverse; align-items:flex-end; \}/)
})

test('a sized window keeps its foot reachable over a bulk selection: the PR list in the head scrolls in its own box', () => {
  assert.match(css, /\.co-dialog > \.co-review-window\.is-sized > \.co-rw-head \.co-rw-list \{ max-height:min\(168px,24vh\); overflow-y:auto;/)
})

test('a window opened from a button in a repository\'s title is not styled by the title\'s own line rules', () => {
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  // The Auto-sync window sits inside the title in the page: a rule on every paragraph of the title would grey its purple repository line.
  assert.doesNotMatch(css, /\.co-workspace-title p[ {]/)
  assert.match(css, /\.co-workspace-title > div > p \{/)
})

test('a window whose action is under way is never closed straight from the browser\'s own close request', () => {
  const sheet = read('ui/ActionConfirm.jsx')
  assert.doesNotMatch(sheet, /<ReviewDialog[^>]*onClose=\{onClose\}/, 'a refusal that arrives after the window went would show nowhere')
  assert.match(sheet, /const close = \(\) => \{ if \(!held\) onClose\(\) \}/)
  assert.match(sheet, /const \{ held, overdue \} = useHeldWindow\(atWork \? phase : '', phase === 'asking'\)/, 'also while Möbius asks')
  assert.match(read('ui/PullRequests.jsx'), /<ReviewDialog onClose=\{\(\) => \{ if \(!starting\.held\) closeReview\(\) \}\}>/, 'starting a review')
})
