import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { normalizeAppSettings } from '../storage.js'

const appSource = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8')
const cardSource = readFileSync(
  new URL('../ui/ContributionCard.jsx', import.meta.url),
  'utf8',
)
const connectionSource = readFileSync(
  new URL('../ui/ConnectionCard.jsx', import.meta.url),
  'utf8',
)

test('autopilot defaults on and lives only in Contribute settings', () => {
  assert.match(appSource, /useState\(true\)/)
  assert.match(appSource, /autopilotDefault=\{autopilotDefault\}/)
  assert.match(appSource, /onToggleAutopilotDefault=\{onToggleAutopilotDefault\}/)
  assert.doesNotMatch(appSource, /className="co-autopilot-default/)
  // One row of the settings card: a switch whose name says what it allows, with nothing to open.
  assert.match(connectionSource, /<Switch label=\{NAMES\.followSentPrs\} checked=\{autopilotDefault\} onChange=\{onToggleAutopilotDefault\} \/>/)
  assert.doesNotMatch(connectionSource, /What Follow sent PRs does|co-setting-popover/)
  assert.equal(normalizeAppSettings(null).autopilot_default, true)
  assert.doesNotMatch(cardSource, /After you send, autopilot answers reviews/)
  assert.doesNotMatch(cardSource, /autopilotOn/)
})
