// A screen that shows a review's documents reads the run itself when the list only has its short form.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { SYNC_POLICY } from '../refresh.js'
import { reviewReading } from '../review-reading.js'

// The real hook with minimal stand-ins for useState, useRef and useEffect (as use-review-list.test.mjs does);
// `collaborationRequest` is the only fake: every call waits until the test answers it.
const source = readFileSync(new URL('../ui/useRunDocuments.js', import.meta.url), 'utf8')
function harness() {
  const slots = [], effects = [], reads = [], tickers = new Set()
  let cursor = 0, props = {}, view = null, rendering = false, queued = []
  const context = vm.createContext({
    useState(initial) {
      const slot = slots[cursor] ||= { value: initial }
      cursor += 1
      return [slot.value, next => { slot.value = typeof next === 'function' ? next(slot.value) : next; if (!rendering) render() }]
    },
    useRef(initial) {
      const slot = slots[cursor] ||= { value: { current: initial } }
      cursor += 1
      return slot.value
    },
    useEffect(run, deps) { queued.push({ index: cursor++, run, deps }) },
    SYNC_POLICY, reviewReading,
    useSyncHub: () => ({ every(read, ms) { const ticker = { read, ms }; tickers.add(ticker); return () => tickers.delete(ticker) } }),
    collaborationRequest: (token, appId, path) => new Promise((resolve, reject) => reads.push({ path, resolve, reject })),
  })
  vm.runInContext(source.replace(/^import .*\n/gm, '').replace(/export (const|function) /g, '$1 '), context)
  function render(next) {
    if (next) props = { token: 't', appId: 1, ...next }
    rendering = true; cursor = 0; queued = []
    view = context.useRunDocuments(props)
    rendering = false
    for (const effect of queued) {
      const before = effects[effect.index]
      if (before && !effect.deps.some((value, n) => !Object.is(value, before.deps[n]))) continue
      before?.cleanup?.()
      effects[effect.index] = { deps: effect.deps, cleanup: effect.run() }
    }
    return view
  }
  const flush = () => new Promise(resolve => setImmediate(resolve))
  // The hub's next beat for the one repeating read, and how far apart they are.
  const beat = () => { const [{ read, ms }] = tickers; void read(); return ms }
  return { render, reads, flush, beat, repeats: () => tickers.size, view: () => view }
}

const item = extra => ({ repo: 'o/r', number: 7, state: 'verdict_pending', ...extra })
const shortRun = (extra = {}) => ({ id: 'run-1', summary_only: true, state: 'needs_you', items: [item({ summary: 'cut… open this run for the full findings', summary_truncated: true })], ...extra })
const wholeRun = (extra = {}) => ({ id: 'run-1', state: 'needs_you', items: [item({ summary: 'the whole findings', verdict_proposal: { body: 'the drafted words' } })], ...extra })
const shown = view => [view.reading, view.failed, view.current, view.run.items?.[0]?.summary]

test('a short run holds until the run itself is read, then shows its documents', async () => {
  const h = harness()
  const first = h.render({ run: shortRun(), item: item() })
  assert.deepEqual([first.reading, first.current], [true, false], 'no cut copy is shown meanwhile')
  assert.equal(h.reads[0].path, 'review-runs/run-1')
  h.reads[0].resolve({ run: wholeRun() }); await h.flush()
  assert.deepEqual(shown(h.view()), [false, false, true, 'the whole findings'])
  assert.equal(h.view().item.verdict_proposal.body, 'the drafted words')
})

test('a full run, from an older Möbius or an action, is shown as it is with nothing read', () => {
  const h = harness()
  const view = h.render({ run: wholeRun(), item: item() })
  assert.deepEqual([view.reading, view.current, h.reads.length], [false, true, 0])
})

test('when the list says the run changed, the last full copy stays but nothing decides on it until it is read again', async () => {
  const h = harness()
  h.render({ run: shortRun(), item: item() })
  h.reads[0].resolve({ run: wholeRun() }); await h.flush()
  h.render({ run: shortRun({ state: 'complete' }), item: item() })
  assert.equal(h.reads.length, 2, 'a changed run is read again')
  assert.deepEqual(shown(h.view()), [false, false, false, 'the whole findings'], 'the old copy stays on screen, not current')
  h.reads[1].resolve({ run: wholeRun({ state: 'complete' }) }); await h.flush()
  assert.deepEqual(shown(h.view()).slice(0, 3), [false, false, true])
  h.render({ run: shortRun({ state: 'complete' }), item: item() })
  assert.equal(h.reads.length, 2, 'the same short list is not read again')
})

test('a read that fails after a good one keeps the good copy; with none it says so', async () => {
  const h = harness()
  h.render({ run: shortRun(), item: item() })
  h.reads[0].resolve({ run: wholeRun() }); await h.flush()
  h.render({ run: shortRun({ state: 'complete' }), item: item() })
  h.reads[1].reject(new Error('offline')); await h.flush()
  assert.deepEqual(shown(h.view()), [false, false, false, 'the whole findings'])
  const fresh = harness()
  fresh.render({ run: shortRun(), item: item() })
  fresh.reads[0].reject(new Error('offline')); await fresh.flush()
  assert.deepEqual([fresh.view().reading, fresh.view().failed], [false, true])
})

test('an action\'s own full answer survives the list going back to the short form until the run is read again', async () => {
  const h = harness()
  h.render({ run: wholeRun({ state: 'complete' }), item: item() })
  const flipped = h.render({ run: shortRun({ state: 'complete' }), item: item() })
  assert.deepEqual([flipped.reading, flipped.current, flipped.run.items[0].summary], [false, false, 'the whole findings'], 'no flash of waiting, no decision on a copy older than the list')
  h.reads[0].resolve({ run: wholeRun({ state: 'complete' }) }); await h.flush()
  assert.equal(h.view().current, true)
})

const working = make => make({ state: 'running', execution_state: 'running', items: [item({ state: 'reviewing', summary: '' })] })
const done = make => make({ state: 'complete', execution_state: 'completed', items: [item({ state: 'needs_you', summary: 'the whole findings' })] })

test('a review that is done never goes on saying that it is at work when its one read fails: it is read again until it answers', async () => {
  const h = harness()
  h.render({ run: working(shortRun), item: item() })
  h.reads[0].resolve({ run: working(wholeRun) }); await h.flush()
  h.render({ run: done(shortRun), item: item() })
  h.reads[1].reject(new Error('offline')); await h.flush()
  assert.deepEqual([h.view().failed, h.view().current, h.view().run.state], [true, false, 'complete'], 'it says the review could not be read')
  assert.equal(h.beat(), SYNC_POLICY.runsLiveMs)
  assert.equal(h.reads.length, 3)
  h.reads[2].resolve({ run: null }); await h.flush()
  assert.equal(h.view().failed, true, 'an answer without the run is a failed read too')
  h.beat()
  h.reads[3].resolve({ run: done(wholeRun) }); await h.flush()
  assert.deepEqual(shown(h.view()), [false, false, true, 'the whole findings'])
  assert.equal(h.repeats(), 0, 'and is not read again')
})

test('Try again reads at once, and an answer ends the repeating', async () => {
  const h = harness()
  h.render({ run: shortRun(), item: item() })
  h.reads[0].reject(new Error('offline')); await h.flush()
  assert.deepEqual([h.view().failed, h.repeats()], [true, 1])
  h.view().retry()
  assert.equal(h.reads.length, 2)
  h.reads[1].resolve({ run: wholeRun() }); await h.flush()
  assert.deepEqual([...shown(h.view()), h.repeats()], [false, false, true, 'the whole findings', 0])
})

test('a run the platform refuses is asked for again only by the owner', async () => {
  for (const status of [403, 404]) {
    const h = harness()
    h.render({ run: shortRun(), item: item() })
    h.reads[0].reject(Object.assign(new Error('No'), { status })); await h.flush()
    assert.deepEqual([h.view().failed, h.repeats()], [true, 0], String(status))
    void h.view().retry()
    assert.equal(h.reads.length, 2)
  }
})

test('a review that is done says so although another pull request of its run is still at work', async () => {
  const h = harness()
  const both = (make, first) => make({ state: 'running', execution_state: 'running', items: [item({ state: first }), item({ number: 8, state: 'reviewing' })] })
  h.render({ run: both(shortRun, 'reviewing'), item: item() })
  h.reads[0].resolve({ run: both(wholeRun, 'reviewing') }); await h.flush()
  h.render({ run: both(shortRun, 'needs_you'), item: item() })
  h.reads[1].reject(new Error('offline')); await h.flush()
  assert.equal(h.view().failed, true)
  h.render({ run: both(shortRun, 'needs_you'), item: item({ number: 8 }) })
  assert.equal(h.view().failed, false, 'the other one is at work in both')
})

test('Try again asks only for a review that could not be read', async () => {
  const none = harness()
  none.render({ run: undefined }).retry()
  const read = harness()
  read.render({ run: shortRun(), item: item() })
  read.reads[0].resolve({ run: wholeRun() }); await read.flush()
  read.view().retry()
  await none.flush()
  assert.deepEqual([none.reads.length, read.reads.length], [0, 1])
})
