import assert from 'node:assert/strict'
import test from 'node:test'
import { CSS } from '../theme.js'
import { showOpenTab } from '../ui/stripScroll.js'

const strip = (width, scrollLeft = 40) => ({ offsetLeft: 0, clientWidth: width, scrollLeft })
const tab = (left, width) => ({ offsetLeft: left, offsetWidth: width })

test('a tab strip starts at its first tab when the open tab fits, and scrolls only as far as it must when not', () => {
  const fits = strip(380)
  showOpenTab(fits, tab(120, 90))
  assert.equal(fits.scrollLeft, 0, 'nothing clipped on the left while the open tab is in view')
  const far = strip(380)
  showOpenTab(far, tab(400, 100))
  assert.equal(far.scrollLeft, 120, 'the open tab\'s right edge meets the strip\'s')
  assert.doesNotThrow(() => showOpenTab(null, tab(0, 10)))
})

test('every row of tabs and the filter chips fade at the edge on a phone', () => {
  const rule = /@media\(max-width:680px\) \{\s*([^{}]*)\{[^}]*mask-image/.exec(CSS)?.[1] || ''
  for (const selector of ['.co-tabs', '.co-pr-filters']) assert.ok(rule.includes(selector), `${selector} fades`)
})

test('the text tabs are styled in one place, so no older rule changes them on a phone', () => {
  const rules = CSS.match(/\.co-tabs\b[^{}]*(?=\{)/g) || []
  assert.equal(rules.filter(rule => /^\.co-tabs > button $/.test(rule)).length, 1)
  assert.deepEqual(rules.filter(rule => /^\.co-tabs button/.test(rule)), [])
})

test('the repo page\'s search toggle stays hidden while its field shows, whatever the button class says', () => {
  assert.match(CSS, /\.co-pr-list-controls \.co-pr-search-toggle \{ display:none; \}/)
  assert.doesNotMatch(CSS, /font-size: 0/, 'no label-hiding font-size hack is left')
})

test('the PR page\'s icon tooltips open above their buttons, off the facts line', () => {
  assert.match(CSS, /\.co-pr-detail-actions \.co-tip::after \{ top:auto; bottom:calc\(100% \+ 6px\); \}/)
})

test('on a phone a tooltip hangs from its button\'s right edge, so the longest one cannot push the page sideways', () => {
  // Centred under the last button of the PR page's action row, "Open chat · 3 where it started" ran
  // past the screen's edge: invisible, but it still made the whole page scroll sideways.
  assert.match(CSS, /@media \(max-width:680px\) \{ \.co-tip::after \{ left:auto; right:0; transform:none; \} \}/)
})

test('on a phone Actions has a full-width modal sheet with Cancel; the desktop popup has no Cancel', () => {
  assert.match(CSS, /\.co-agent-menu-scrim,\.co-agent-menu-list \.co-agent-menu-cancel \{ display:none; \}/, 'the popup has no scrim or Cancel')
  const sheet = /@media\(max-width:680px\) \{[^@]*?\.co-agent-menu > \.co-dialog \{([^}]*)\}/.exec(CSS)?.[1] || ''
  assert.match(sheet, /position:fixed; inset:auto 0 0; width:auto/, 'the top-layer dialog spans the viewport at the bottom, regardless of trigger alignment')
  assert.match(CSS, /\.co-agent-menu > \.co-dialog > \.co-agent-menu-list \{ position:static/, 'the list stays in the dialog instead of anchoring to the page')
  assert.match(CSS, /\.co-dialog::backdrop \{ background:rgba\(0,0,0,\.7\)/, 'the shared dialog dims the page')
  assert.match(CSS, /\.co-agent-menu-list \.co-agent-menu-cancel \{ display:flex;/)
})

test('the nonmodal Chats list still uses the bottom sheet layout and its own scrim on a phone', () => {
  const phone = /@media\(max-width:680px\) \{\s*\.co-agent-menu-scrim \{[^}]*position:fixed[^}]*\}\s*\.co-agent-menu \.co-agent-menu-list,\.co-agent-menu\.is-align-start \.co-agent-menu-list \{([^}]*)\}/.exec(CSS)?.[1] || ''
  assert.match(phone, /position:fixed/)
  assert.match(phone, /bottom:0/)
  assert.match(phone, /left:0; right:0/, 'the sheet spans the screen, so no side can be cut off')
})

test('the Actions button has the strong edge on every width, in the one sheet that owns button borders', async () => {
  const { BUTTON_CSS } = await import('../button-theme.js')
  assert.match(BUTTON_CSS, /\n\.co-agent-menu-button \{ border-color: var\(--co-edge\); \}/)
  assert.match(CSS, /\.co-agent-menu-list \{ position:absolute;[^}]*border:1\.5px solid var\(--co-edge\)/, 'the desktop popup has the same edge as the phone sheet')
  assert.match(CSS, /--co-edge: color-mix\(in srgb, var\(--text\) 32%, var\(--border\)\)/)
})
