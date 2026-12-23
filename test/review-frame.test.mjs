import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { COMET_LAYERS, COMET_SPEED, RIPPLE_FALLBACK_X, cometLayers, cometSeconds, frameState, rippleWave, roundedRectPerimeter } from '../review-frame.js'

const status = (state, run = {}) => ({ run: { state: 'running', execution_state: 'running', ...run }, item: { state } })

test('a rounded outline is its four sides plus four quarter circles', () => {
  assert.equal(roundedRectPerimeter(100, 50, 0), 300)
  assert.ok(Math.abs(roundedRectPerimeter(100, 50, 10) - (300 - 80 + 20 * Math.PI)) < 1e-9)
  // A radius larger than the box can hold is clamped, never negative.
  assert.ok(roundedRectPerimeter(20, 20, 50) > 0)
})

test('one comet fades linearly from a bright head to a clear tail', () => {
  const layers = cometLayers(2400)
  assert.equal(layers.length, COMET_LAYERS)
  const combined = depth => 1 - layers.filter(layer => layer.length >= depth).reduce((clear, layer) => clear * (1 - layer.opacity), 1)
  const tail = layers[0].length
  // Where m of N layers overlap the opacity is exactly m / N.
  assert.ok(Math.abs(combined(0.0001) - 1) < 1e-9)
  assert.ok(Math.abs(combined(tail * 0.5 + 0.001) - 0.5) < 1 / COMET_LAYERS)
  assert.ok(combined(tail - 0.001) <= 1 / COMET_LAYERS + 1e-9)
  // Every layer repeats once around the card: one comet, one lap.
  layers.forEach(layer => assert.ok(Math.abs(layer.length + layer.gap - 2400) < 1e-9))
})

test('the comet keeps a slow steady pace whatever the card size', () => {
  assert.equal(COMET_SPEED, 160)
  assert.ok(Math.abs(cometSeconds(2400) - 15) < 1e-9)
  assert.ok(Math.abs(cometSeconds(800) - 5) < 1e-9)
  assert.ok(cometLayers(300)[0].length >= 40) // a small card still gets a visible tail
})

test('the frame travels while an agent works and names the owner\'s turn while the review waits on them', () => {
  assert.equal(frameState(null), 'idle')
  assert.equal(frameState(status('reviewing')), 'reviewing')
  assert.equal(frameState(status('repairing')), 'reviewing')
  assert.equal(frameState(status('verdict_pending')), 'verdict')
  assert.equal(frameState(status('needs_you')), 'verdict')
  // Finished work, failures and halted runs carry no frame; the chip says it.
  for (const done of ['all_clear', 'merged', 'queued', 'complete', 'failed']) assert.equal(frameState(status(done)), 'idle', done)
  assert.equal(frameState(status('reviewing', { execution_state: 'stopped' })), 'idle')
})

test('a review that waits on the owner draws no frame: the tag says so, and an amber frame read as if something were wrong', () => {
  const component = readFileSync(new URL('../ui/ReviewFrame.jsx', import.meta.url), 'utf8')
  assert.match(component, /const ring = working && !rippling/, 'only an agent at work draws the comet')
  assert.match(component, /data-frame=\{state\}/, 'the state still marks the box')
  const css = readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /data-frame="verdict"\]/, 'no style is left for the amber frame')
})

test('the desk polls only while a review is working, and finds a saved record\'s review by repository and number', async () => {
  const { hasActiveReview, reviewForRecord } = await import('../review-frame.js')
  const working = { id: 'a', state: 'running', execution_state: 'running', created_at: '2026-11-03T09:00:00Z', items: [{ repo: 'team/repo', number: 9, state: 'reviewing' }] }
  const done = { id: 'b', state: 'complete', execution_state: 'completed', created_at: '2026-11-03T08:00:00Z', items: [{ repo: 'team/repo', number: 9, state: 'all_clear' }] }
  const stopped = { id: 'c', state: 'running', execution_state: 'stopped', items: [{ repo: 'team/repo', number: 3, state: 'reviewing' }] }
  assert.equal(hasActiveReview([done]), false)
  assert.equal(hasActiveReview([done, working]), true)
  assert.equal(hasActiveReview([stopped]), false, 'a stopped run is not working')
  const ended = { id: 'd', state: 'repairing', execution_state: 'completed', items: [{ repo: 'team/repo', number: 5, state: 'repairing' }] }
  assert.equal(hasActiveReview([ended]), false, 'a run whose conversation ended without reporting does not hold the fast cadence')
  assert.equal(hasActiveReview([{ ...working, execution_state: undefined }]), true, 'a just-admitted run with no turn yet is working')
  assert.equal(hasActiveReview([]), false)
  assert.equal(reviewForRecord([done, working], { repo: 'Team/Repo', number: 9 }).run.id, 'a')
  assert.equal(reviewForRecord([done, working], { plan: { repo: 'team/repo' }, number: 9 }).run.id, 'a')
  assert.equal(reviewForRecord([done, working], { repo: 'team/repo', number: 4 }), null)
  assert.equal(reviewForRecord([working], {}), null)
})

test('the wave starts at the status icon and grows until it has crossed the farthest corner of the row', () => {
  const frame = { left: 100, top: 50, width: 1000, height: 100 }
  const icon = { left: 150, top: 70, width: 20, height: 20 }
  const wave = rippleWave(frame, icon)
  assert.deepEqual([wave.x, wave.y], [60, 30])
  // The icon is near the left edge, so the far corner is the bottom right one.
  assert.equal(wave.diameter, Math.ceil(2 * Math.hypot(940, 70)))
  // A taller row, or a different icon, changes the size: it is measured, never fixed.
  assert.ok(rippleWave({ ...frame, height: 300 }, icon).diameter > wave.diameter)
})

test('a row without a status icon starts its wave at the left edge, level with the middle', () => {
  const wave = rippleWave({ left: 0, top: 0, width: 600, height: 80 })
  assert.deepEqual([wave.x, wave.y], [RIPPLE_FALLBACK_X, 40])
  assert.ok(wave.diameter >= 2 * (600 - RIPPLE_FALLBACK_X))
})
