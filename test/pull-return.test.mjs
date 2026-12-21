import assert from 'node:assert/strict'
import test from 'node:test'
import { frontendModules, renderModule } from './render-harness.mjs'

test('PR Back follows a moved row, then falls back in the previous list order', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { nearestReturnRow } = await renderModule(`
    export { nearestReturnRow } from './ui/SourceMap.jsx'
  `)
  const row = (key, attr = 'deskRow') => ({ dataset: key ? { [attr]: key } : {} })
  const before = row('pull:owner/project#7')
  const origin = row('pull:owner/project#8')
  const after = row('pull:owner/project#9')
  const following = row('decision:10')
  const replacement = row('pull:owner/project#8')
  const duplicateNumber = row('pull:owner/other#8')
  const previous = [before, origin, after, following]
  assert.equal(nearestReturnRow(previous, 1, [following, before, origin, after]), origin)
  assert.equal(nearestReturnRow(previous, 1, [before, duplicateNumber, after, replacement]), replacement)
  assert.equal(nearestReturnRow(previous, 1, [before, duplicateNumber, following, after]), after)
  assert.equal(nearestReturnRow(previous, 1, [following, duplicateNumber, before]), before)
  assert.equal(nearestReturnRow(previous, 1, [duplicateNumber]), null)

  const repoOrigin = row('owner/project#8', 'pr')
  const repoReplacement = row('owner/project#8', 'pr')
  assert.equal(nearestReturnRow([repoOrigin], 0, [repoReplacement]), repoReplacement)
  const unmarked = row()
  assert.equal(nearestReturnRow([unmarked], 0, [row(), unmarked]), unmarked)
})
