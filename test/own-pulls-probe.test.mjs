// The Desk keeps merged PRs open. Only open PRs of the owner's are counted, the owner's own PRs are watched by the one probe a minute the
// hub already makes (never a second timer), and a merge or close made on GitHub reads the list at once; Open for review refreshes it.
// What the app holds of a PR (pull-store.js) decides whether the probe finds it behind, and one reader reads it, once, for every screen.
import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { authoredPulls, deskCounts, deskPullRefs, requestsWaiting, waitingOnOthers } from '../desk.js'
import { createPullStore } from '../pull-store.js'
import { receiptChange } from '../receipt-change.js'
import { syncFacts } from '../sync-summary.js'
import { classifyReview, heldPull, respondEntries, reviewCounts, reviewEntries, reviewKey, reviewNotes, reviewedPulls } from '../review-list.js'
import { SYNC_POLICY, createSyncHub } from '../refresh.js'
import { failedSuites, isAsProbed, pullSignature } from '../api.js'
import { isNearMergeQueue } from '../pull-view.js'
import { onceLanded, refKey } from '../pull-reads.js'

const HEAD = 'a'.repeat(40)
const pull = (number, extra = {}) => ({ number, title: `Mine ${number}`, author: { login: 'owner' }, repository: { nameWithOwner: 'acme/widgets', viewerPermission: 'WRITE' }, labels: { nodes: [] }, comments: { totalCount: 0 }, headRefName: `h${number}`, baseRefName: 'main', updatedAt: '2026-11-02T08:00:00Z', isDraft: false,
  headRefOid: HEAD, state: 'OPEN', mergeable: 'MERGEABLE', latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null, reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, ...extra })

test('a merged or closed PR of yours that a lagging search still lists is no open PR, row or count', () => {
  const incoming = [pull(1), pull(2, { state: 'MERGED' }), pull(3, { state: 'CLOSED' }), pull(4, { state: undefined })]
  assert.deepEqual(authoredPulls(incoming, 'owner').map(pr => pr.number), [1, 4], 'a PR with no state read is as it was: open')
  assert.deepEqual(deskPullRefs(incoming), [{ repo: 'acme/widgets', number: 1 }, { repo: 'acme/widgets', number: 4 }])
  assert.deepEqual(waitingOnOthers({ incomingReviews: [pull(2, { state: 'MERGED', updatedAt: '2026-10-01T08:00:00Z' })], canonical_repo: 'acme/widgets' }, [], 'owner'), [], 'a merged PR is not waiting on reviewers')
})

// ---- The probe, with the real hook and the real hub.
const source = readFileSync(new URL('../ui/useReviewList.js', import.meta.url), 'utf8')
const unmounts = []
after(() => unmounts.forEach(unmount => unmount()))

// `read(refs)` answers an exact read: the PRs GitHub returns. `reads` lists the reads in order: 'incoming' (the lists) and the PRs asked for.
function harness({ probe, read = () => new Promise(() => {}), pulse = async () => null, policy = {} }) {
  const slots = [], effects = [], watched = []
  let cursor = 0, props = {}, rendering = false, queued = [], view = null
  const reads = [], store = createPullStore()
  const hub = createSyncHub({ policy: { ...SYNC_POLICY, probeMs: 1, ...policy }, host: { mobius: { onVisibilityChange: listener => { listener(true); return () => {} } } } })
  const stopHub = hub.start()
  hub.fact('incoming', { github: true, read: async () => { reads.push('incoming'); return [] }, apply: () => {} })
  const memo = (compute, deps) => {
    const slot = slots[cursor] ||= { deps: null, value: undefined }
    cursor += 1
    if (!slot.deps || deps.some((value, n) => !Object.is(value, slot.deps[n]))) { slot.deps = deps; slot.value = compute() }
    return slot.value
  }
  const context = vm.createContext({
    useMemo: memo, useCallback: (callback, deps) => memo(() => callback, deps),
    useRef(initial) { const slot = slots[cursor] ||= { value: { current: initial } }; cursor += 1; return slot.value },
    useState(initial) { const slot = slots[cursor] ||= { value: initial }; cursor += 1; return [slot.value, next => { slot.value = typeof next === 'function' ? next(slot.value) : next; if (!rendering) render() }] },
    useSyncExternalStore(subscribe, get) {
      const slot = slots[cursor] ||= {}
      cursor += 1
      slot.get = get
      slot.stop ||= subscribe(() => { if (!rendering && slot.get() !== slot.value) render() })
      return (slot.value = get())
    },
    useEffect(run, deps) { queued.push({ index: cursor++, run, deps }) },
    createContext: () => ({}), useContext: () => null,
    failedSuites, isAsProbed, pullSignature, isNearMergeQueue, classifyReview, heldPull, respondEntries, reviewCounts, reviewEntries, reviewKey, reviewNotes, reviewedPulls, onceLanded, refKey,
    githubPulse: pulse, runningHead: () => undefined,
    fetchChangeProbe: async (token, pulls) => { watched.push(pulls.map(item => item.key)); return probe(pulls) },
    readReviewPulls: async (token, refs, keys) => {
      const asked = refs.map(refKey), issued = store.issue()
      reads.push(keys ? asked.join() : 'everything')
      const pulls = await read(refs)
      store.take(pulls, issued)
      const answered = new Map(pulls.map(pr => [refKey({ repo: pr.repository.nameWithOwner, number: pr.number }), pr]))
      return { everything: !keys, asked, pulls: answered, absent: new Map(asked.filter(key => !answered.has(key)).map(key => [key, issued])), failed: [] }
    },
  })
  vm.runInContext(source.replace(/^import .*\n/gm, '').replace(/export (const|function) /g, '$1 '), context)
  function render(next) {
    if (next) props = { ...props, hub, store, enabled: true, ...next }
    rendering = true; cursor = 0; queued = []
    view = context.useReviewList(props)
    rendering = false
    for (const effect of queued) {
      const before = effects[effect.index]
      if (before && !effect.deps.some((value, n) => !Object.is(value, before.deps[n]))) continue
      before?.cleanup?.()
      effects[effect.index] = { deps: effect.deps, cleanup: effect.run() }
    }
  }
  unmounts.push(() => { effects.forEach(effect => effect?.cleanup?.()); stopHub() })
  return { render, hub, store, watched, reads, last: () => view, flush: () => new Promise(resolve => setTimeout(resolve, 5)) }
}

const base = { token: 't', runs: [], ignored: null, login: 'owner', ownPulls: [{ repo: 'acme/widgets', number: 1 }] }

// The probe is answered by the test, one answer at a time, so each is seen before the next is given.
const controlled = () => {
  const waiting = []
  return { probe: () => new Promise(resolve => waiting.push(resolve)), waiting, answer: async map => { while (!waiting.length) await new Promise(resolve => setTimeout(resolve, 2)); waiting.shift()(map); await new Promise(resolve => setTimeout(resolve, 8)) } }
}
// GitHub's answer to the probe: the review requests, and PR 1 as it is there now.
const signatures = (now, requests = '') => new Map([['requests', requests], ['acme/widgets#1', now === 'gone' ? now : pullSignature(now)]])
const at = (stamp, extra = {}) => pull(1, { updatedAt: stamp, ...extra })

test('the one probe a minute also asks about the owner\'s own open PRs, each once however many screens watch it', async () => {
  const control = controlled()
  const h = harness({ probe: control.probe })
  const runs = [{ id: 'r1', state: 'complete', execution_state: 'completed', chat_id: 'c', created_at: '2026-11-03T22:00:00Z', items: [{ repo: 'acme/widgets', number: 1, head_sha: HEAD, title: 'Mine 1', state: 'all_clear' }] }]
  h.store.take([at('t1')], h.store.issue())
  h.render({ ...base, runs, openRows: () => [at('t1')] })
  await control.answer(signatures(at('t1')))
  assert.deepEqual([...h.watched[0]], ['acme/widgets#1'], 'the Desk, a review and an open page watch it: one question')
})

test('a reviewed PR that is over is finished history, so the probe asks only about the open ones', async () => {
  const control = controlled()
  const h = harness({ probe: control.probe })
  const item = number => ({ repo: 'o/r', number, head_sha: HEAD, title: 'A PR', state: 'all_clear' })
  const runs = [{ id: 'r1', state: 'complete', execution_state: 'completed', chat_id: 'c', created_at: '2026-11-03T22:00:00Z', items: [item(7), item(8), item(9)] }]
  // #8 is held open; #9 is known only by its review and its first whole read is still out, so that read answers for it, not the probe.
  h.store.take([{ ...pull(8), repository: { nameWithOwner: 'o/r' } }], h.store.issue())
  h.render({ ...base, runs, knownPulls: [{ number: 7, state: 'MERGED', updatedAt: '2026-11-10T10:00:00Z', headRefOid: HEAD, author: { login: 'sam' }, repository: { nameWithOwner: 'o/r' } }] })
  await control.answer(signatures(at('t1')))
  assert.deepEqual([...h.watched[0]], ['o/r#8', 'acme/widgets#1'], 'the merged one, and one that is being read in full, cost the probe nothing')
})

test('a PR the app does not hold as GitHub does is read by itself, from the first answer on; one that was merged or closed reads the lists too', async () => {
  const control = controlled()
  let now = at('t2')
  const h = harness({ probe: control.probe, read: async () => [now] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  await h.hub.refresh('incoming')
  h.reads.length = 0
  await control.answer(signatures(now))
  assert.deepEqual(h.reads, ['acme/widgets#1'], 'a change made between the first read and the first probe counts, and never reads the lists')
  await control.answer(signatures(now))
  assert.equal(h.reads.length, 1, 'the app holds it as GitHub does')
  now = at('t3', { state: 'MERGED' })
  await control.answer(signatures(now))
  assert.deepEqual(h.reads.slice(1).sort(), ['acme/widgets#1', 'incoming'], 'merged on GitHub: read for every screen, and the Desk\'s list is asked for again')
  assert.equal(h.store.get('acme/widgets#1').state, 'MERGED')
})

test('a PR any screen has read as GitHub has it is not read again by the probe', async () => {
  const control = controlled()
  const h = harness({ probe: control.probe, read: async () => [] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  await control.answer(signatures(at('t1')))
  h.store.take([at('t2')], h.store.issue()) // the PR's page read it
  await control.answer(signatures(at('t2')))
  assert.deepEqual(h.reads, [])
  // A page reads it while the probe is out: that read was asked after the probe, so it is newer than what the probe says.
  while (!control.waiting.length) await new Promise(resolve => setTimeout(resolve, 2))
  h.store.take([at('t4')], h.store.issue())
  await control.answer(signatures(at('t3')))
  assert.deepEqual(h.reads, [])
})

// Another PR's merge moves nothing of this one but whether it still merges, and the merge queue nothing but its entry.
for (const [name, change] of Object.entries({ 'a new conflict': { mergeable: 'CONFLICTING' }, 'joining the merge queue': { mergeQueueEntry: { id: 'MQE_1' } } })) {
  test(`${name}, and its end, is read at the next probe though the PR itself was not updated`, async () => {
    const control = controlled()
    let now = at('t1', change)
    const h = harness({ probe: control.probe, read: async () => [now] })
    h.store.take([at('t1')], h.store.issue())
    h.render(base)
    await control.answer(signatures(now))
    assert.deepEqual([h.reads.length, h.store.get('acme/widgets#1')], [1, now])
    now = at('t1')
    await control.answer(signatures(now))
    assert.deepEqual([h.reads.length, h.store.get('acme/widgets#1')], [2, now])
  })
}

test('while GitHub works out whether a PR merges nothing is read and nothing drawn, and its answer is read once', async () => {
  const control = controlled(), working = at('t1', { mergeable: 'UNKNOWN' }), conflict = at('t1', { mergeable: 'CONFLICTING' })
  const h = harness({ probe: control.probe, read: async () => [conflict] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  let drawn = 0
  h.store.subscribe(() => { drawn += 1 })
  for (let probe = 0; probe < 5; probe += 1) await control.answer(signatures(working))
  assert.deepEqual([h.reads.length, drawn], [0, 0])
  for (let probe = 0; probe < 3; probe += 1) await control.answer(signatures(conflict))
  assert.deepEqual([h.reads.length, drawn, h.store.get('acme/widgets#1').mergeable], [1, 1, 'CONFLICTING'])
})

test('a PR first read while GitHub still works out whether it merges settles at the first probe that knows', async () => {
  const control = controlled(), working = at('t1', { mergeable: 'UNKNOWN' })
  const h = harness({ probe: control.probe, read: async () => [at('t1')] })
  h.store.take([working], h.store.issue())
  h.render(base)
  for (let probe = 0; probe < 3; probe += 1) await control.answer(signatures(working))
  assert.equal(h.reads.length, 0)
  for (let probe = 0; probe < 3; probe += 1) await control.answer(signatures(at('t1')))
  assert.deepEqual([h.reads.length, h.store.get('acme/widgets#1').mergeable], [1, 'MERGEABLE'])
})

// GitHub's servers do not all learn of a change at once: a read can answer with the PR as it was before what the probe saw.
test('a read that answers with the state before the change is made again at the next probe, and a PR that is current is not', async () => {
  const control = controlled(), answers = [at('t1'), at('t2')]
  const h = harness({ probe: control.probe, read: async () => [answers.shift()] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  await control.answer(signatures(at('t2')))
  assert.deepEqual([h.reads.length, h.store.get('acme/widgets#1').updatedAt], [1, 't1'], 'the first answer lags')
  await control.answer(signatures(at('t2')))
  assert.deepEqual([h.reads.length, h.store.get('acme/widgets#1').updatedAt], [2, 't2'])
  for (let probe = 0; probe < 4; probe += 1) await control.answer(signatures(at('t2')))
  assert.equal(h.reads.length, 2)
})

test('one state is read three times at most, and the next one is asked for again', async () => {
  const control = controlled()
  const h = harness({ probe: control.probe, read: async () => [at('t1')] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  for (let probe = 0; probe < 6; probe += 1) await control.answer(signatures(at('t2')))
  assert.equal(h.reads.length, 3, 'no loop')
  await control.answer(signatures(at('t3')))
  assert.equal(h.reads.length, 4)
})

test('what the owner did stays while GitHub does not know of it: read three times at most, nothing drawn, and GitHub\'s newer word ends it', async () => {
  const control = controlled(), key = 'acme/widgets#1', before = at('2026-12-01T10:00:00Z')
  let now = before
  const h = harness({ probe: control.probe, read: async () => [now] })
  h.store.take([before], h.store.issue())
  h.render(base)
  await control.answer(signatures(now))
  assert.deepEqual(h.reads, [])
  const shown = h.store.settle(key, pr => receiptChange(pr, { state: 'closed' }))
  let moved = 0
  h.store.subscribe(() => { moved += 1 })
  for (let probe = 0; probe < 6; probe += 1) await control.answer(signatures(now))
  assert.deepEqual(h.reads, [key, key, key])
  assert.equal(h.store.get(key), shown)
  assert.equal(moved, 0)
  now = at('2026-12-01T10:05:00Z', { state: 'CLOSED' })
  await control.answer(signatures(now))
  assert.deepEqual([h.reads.filter(read => read === key).length, h.store.get(key).updatedAt, moved], [4, now.updatedAt, 1])
  await control.answer(signatures(now))
  assert.equal(h.reads.filter(read => read === key).length, 4)
})

test('a probe that finds the read of a state still out counts nothing and asks for nothing', async () => {
  const control = controlled(), waiting = []
  const h = harness({ probe: control.probe, read: () => new Promise(resolve => waiting.push(resolve)) })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  for (let probe = 0; probe < 5; probe += 1) await control.answer(signatures(at('t2')))
  assert.equal(h.reads.length, 1, 'a slow read is not made again')
  for (let read = 1; read <= 4; read += 1) { waiting.shift()?.([at('t1')]); await h.flush(); await control.answer(signatures(at('t2'))) }
  assert.equal(h.reads.length, 3, 'three answers that lag, however many probes there were meanwhile')
  // A review that changed state asks for its PR whatever the app holds: that read is one of them, and leaves nothing waiting.
  await control.answer(signatures(at('t3')))
  h.last().pullsMoved([{ repo: 'acme/widgets', number: 1 }])
  waiting.shift()([at('t1')]); await h.flush()
  waiting.shift()([at('t1')]); await h.flush()
  await control.answer(signatures(at('t3')))
  assert.equal(waiting.length, 0, 'this probe was asked before that read, so it says nothing of it')
  await control.answer(signatures(at('t3')))
  assert.equal(waiting.length, 1, 'still behind, so asked for again')
})

const failedAt = updatedAt => ({ commits: { nodes: [{ commit: { statusCheckRollup: { state: 'FAILURE', contexts: { totalCount: 1, checkRunCountsByState: [{ state: 'FAILURE', count: 1 }], statusContextCountsByState: [] } },
  checkSuites: { totalCount: 1, nodes: [{ conclusion: 'FAILURE', updatedAt }] } } }] } })
test('checks that ran again and failed again while nobody looked have the PR read again, though nothing else about it moved', async () => {
  const control = controlled(), again = at('t1', failedAt('2026-11-10T12:00:00Z'))
  const h = harness({ probe: control.probe, read: async () => [again] })
  h.store.take([at('t1', failedAt('2026-11-10T10:00:00Z'))], h.store.issue())
  h.render(base)
  await control.answer(signatures(again))
  assert.deepEqual(h.reads, ['acme/widgets#1'])
  await control.answer(signatures(again))
  assert.equal(h.reads.length, 1, 'read once')
})

test('after a read that lags the next probe is made however still the pulse stands, and the pulse counts again once the PR is current', async () => {
  const answers = [at('t1'), at('t2')]
  let probes = 0
  const h = harness({ policy: { probeAfterMoveMs: 1, probeAfterChecksMs: 1 }, pulse: async () => ({ pulls: 'still', checks: '' }),
    probe: async () => { probes += 1; return signatures(at('t2')) }, read: async () => [answers.shift()] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  const until = async (done, tries = 100) => { while (!done() && tries--) await new Promise(resolve => setTimeout(resolve, 3)); return done() }
  assert.ok(await until(() => h.store.get('acme/widgets#1').updatedAt === 't2'), 'the PR stayed as it was, with ' + probes + ' probes')
  await new Promise(resolve => setTimeout(resolve, 60))
  const settled = probes
  await new Promise(resolve => setTimeout(resolve, 120))
  assert.equal(probes, settled, 'nothing is behind: the free question is enough')
})

test('while the pulse stands still the probe goes on only for a PR near the merge queue, and only at the price of one point', async () => {
  const queue = { isMergeQueueEnabled: true, reviewDecision: 'APPROVED' }
  const probesOf = async (extra, count = 1, others = {}) => {
    let probes = 0
    const pulls = Array.from({ length: count }, (_, index) => pull(index + 1, index ? others : extra))
    const h = harness({ policy: { probeAfterMoveMs: 1, probeAfterChecksMs: 1 }, pulse: async () => ({ pulls: 'still', checks: '' }),
      probe: async () => { probes += 1; return new Map([['requests', ''], ...pulls.map(pr => [`acme/widgets#${pr.number}`, pullSignature(pr)])]) } })
    h.store.take(pulls, h.store.issue())
    h.render({ ...base, ownPulls: pulls.map(({ number }) => ({ repo: 'acme/widgets', number })) })
    await new Promise(resolve => setTimeout(resolve, 60))
    const settled = probes
    await new Promise(resolve => setTimeout(resolve, 120))
    return probes - settled
  }
  for (const [name, extra] of Object.entries({ approved: queue, queued: { mergeQueueEntry: { id: 'MQE_1' } } })) assert.ok(await probesOf(extra) > 3, name)
  for (const [name, extra] of Object.entries({ 'no queue': { ...queue, isMergeQueueEnabled: false }, 'not approved': { ...queue, reviewDecision: 'REVIEW_REQUIRED' }, draft: { ...queue, isDraft: true } })) assert.equal(await probesOf(extra), 0, name)
  // A repository with a queue and no required reviews: GitHub gives no decision, only the reviews.
  const reviewed = (...states) => ({ ...queue, reviewDecision: null, latestOpinionatedReviews: { nodes: states.map(state => ({ state })) } })
  assert.ok(await probesOf(reviewed('APPROVED')) > 3, 'approved without a decision')
  assert.equal(await probesOf(reviewed('APPROVED', 'CHANGES_REQUESTED')), 0, 'a standing change request')
  assert.equal(await probesOf(reviewed()), 0, 'nobody reviewed')
  assert.ok(await probesOf(queue, 74) > 3)
  assert.equal(await probesOf(queue, 75), 0, 'a probe that costs two points is made when something moves, or once a minute')
  assert.equal(await probesOf(queue, 74, failedAt('2026-11-10T10:00:00Z')), 0, 'asking when failed checks ran costs more')
  assert.ok(await probesOf(queue, 49, failedAt('2026-11-10T10:00:00Z')) > 3)
})

test('the exact read already out for a PR that moved is waited for, not made again', async () => {
  const control = controlled()
  const h = harness({ probe: control.probe, read: async () => [at('t2')] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  const issued = h.store.issue()
  let land
  h.store.reading(['acme/widgets#1'], issued, new Promise(resolve => { land = resolve }).then(() => h.store.take([at('t2')], issued)))
  await control.answer(signatures(at('t2')))
  assert.deepEqual(h.reads, [], 'its list is reading it')
  land()
  await h.flush()
  assert.deepEqual(h.reads, [], 'and brought what the probe saw')
})

test('Open for review reads the owner\'s PRs at once, and the Desk\'s own-PR list is the probe\'s', () => {
  const app = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8')
  const markReady = app.match(/const onMarkReady = useCallback\(async \(rec, [\s\S]*?\n  \}, \[appId, token, shellConfirm, applyRecordUpdates, refreshReviewStatus, onOpened\]\)/)[0]
  assert.equal((markReady.match(/onOpened\(next\)/g) || []).length, 3, 'every path that ends with the PR open shows it and reads the list again')
  const opened = app.match(/const onOpened = useCallback\(record => \{[\s\S]*?\n  \}, \[/)[0]
  assert.match(opened, /repositoryLists\.confirm\(pr, \{ state: 'ready' \}\)[\s\S]*void refreshIncomingReviews\(\)/)
  assert.match(app, /const ownPulls = useMemo\(\(\) => \[\.\.\.deskPullRefs\(incomingReviews\), \.\.\.unreadSent\], \[incomingReviews, unreadSent\]\)/)
  assert.match(app, /pulls: incomingReviews, ownPulls, store: pullStore, ignored: ignoredReviews, login/)
})

// ---- A PR of the owner's own that GitHub also lists as a review request (a team the owner belongs to was asked): it is still theirs.
test('an own PR that GitHub also lists as a review request stays under My PRs and is no request to the owner', () => {
  const both = pull(1, { reviewRequested: true, updatedAt: '2026-10-01T08:00:00Z' })
  const theirs = pull(2, { reviewRequested: true, author: { login: 'sam' } })
  const incoming = [both, theirs]
  assert.deepEqual(authoredPulls(incoming, 'owner').map(item => item.number), [1], 'it was no row under My PRs')
  assert.deepEqual(deskPullRefs(incoming), [{ repo: 'acme/widgets', number: 1 }, { repo: 'acme/widgets', number: 2 }], 'the probe watches both: every open PR of the Desk')
  assert.deepEqual(requestsWaiting(incoming, 'owner').map(item => item.number), [2], 'only someone else\u2019s PR is a request')
  const counts = deskCounts({ incoming, login: 'owner' })
  assert.equal(counts.requests, 1)
  assert.equal(syncFacts({ incoming, login: 'owner' }).requests.size, 1, 'a Sync does not announce it as a new review request')
  const waiting = waitingOnOthers({ incomingReviews: [both], canonical_repo: 'acme/widgets' }, [], 'owner', [], {}, Date.parse('2026-11-18T00:00:00Z'))
  assert.deepEqual(waiting.map(({ pr }) => pr.number), [1], 'waiting on its reviewers, as an own PR does')
})

// ---- A move of an own PR reads that PR, never the lists.
test('a review request that came or went reads the lists, and the PRs that stand still are not read', async () => {
  const control = controlled()
  const h = harness({ probe: control.probe, read: async () => [] })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  await h.hub.refresh('incoming')
  h.reads.length = 0
  await control.answer(signatures(at('t1'), 'one'))
  assert.deepEqual(h.reads, [], 'the first answer is only the baseline of the requests')
  await control.answer(signatures(at('t1'), 'one,two'))
  assert.deepEqual(h.reads, ['incoming'], 'a new request: the lists, at once')
})

test('a read of a PR that moved and failed is asked for again by the hub, not by every probe', async () => {
  const control = controlled()
  let down = true
  const h = harness({ probe: control.probe, read: async () => { if (down) throw new Error('offline'); return [at('t2')] } })
  h.store.take([at('t1')], h.store.issue())
  h.render(base)
  await control.answer(signatures(at('t2')))
  await control.answer(signatures(at('t2')))
  assert.deepEqual(h.reads, ['acme/widgets#1'], 'the cooldown keeps the next one')
  assert.equal(h.last().failed, false, 'a PR only the Desk shows says nothing of the reviewed PRs as a list')
  down = false
  await h.hub.refresh('pulls')
  assert.deepEqual(h.reads, ['acme/widgets#1', 'acme/widgets#1'], 'the PR was still asked for')
  assert.equal(h.store.get('acme/widgets#1').updatedAt, 't2')
})

test('the PR of an open page is read when the probe answers other than its row, from the first answer on', async () => {
  const control = controlled()
  const open = pull(9, { reviewThreads: { nodes: [{ isResolved: false }] } })
  const resolved = { ...open, reviewThreads: { nodes: [{ isResolved: true }] } }
  const h = harness({ probe: control.probe, read: async () => [resolved] })
  h.store.take([open], h.store.issue())
  h.render({ ...base, ownPulls: [], openRows: () => [h.store.get('acme/widgets#9')] })
  const answer = signature => control.answer(new Map([['requests', ''], ['acme/widgets#9', signature]]))
  await answer(pullSignature(open))
  assert.deepEqual([...h.watched[0]], ['acme/widgets#9'])
  assert.deepEqual(h.reads, [], 'the row shows what GitHub holds')
  await answer('gone')
  assert.deepEqual(h.reads, [], 'a PR GitHub does not return is not asked for again and again')
  await answer(pullSignature(resolved))
  assert.deepEqual(h.reads, ['acme/widgets#9'], 'a resolved discussion moves nothing else, and reads just that PR')
})

test('a PR whose review was just asked for joins Waiting on others with GitHub\'s own date, never for a moment with the old one', () => {
  const at = Date.parse('2026-11-18T00:00:00Z'), store = createPullStore(), before = pull(1, { updatedAt: '2026-11-10T00:00:00Z', reviewRequests: { totalCount: 0 } })
  const waiting = () => waitingOnOthers({ incomingReviews: [store.get('acme/widgets#1')], canonical_repo: 'acme/widgets' }, [], 'owner', [], {}, at).map(row => row.days)
  store.take([before], store.issue())
  assert.deepEqual(waiting(), [], 'nobody was asked')
  store.settle('acme/widgets#1', pr => receiptChange(pr, { state: 'requested', people: ['sam'] }))
  assert.deepEqual(waiting(), [], 'asked a second ago, not eight days')
  store.take([{ ...before, reviewRequests: { totalCount: 1 }, updatedAt: '2026-11-15T00:00:00Z' }], store.issue())
  assert.deepEqual(waiting(), [3])
})
