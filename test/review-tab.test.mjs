import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { normalizeResult } from '../respond-result.js'
import { frontendModules, renderModule } from './render-harness.mjs'
import { standingFor } from '../pr-standing.js'

let renderer
async function render(t, name, props) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { ReviewTab } from './ui/ReviewTab.jsx'
    import { PullRequestDetail } from './ui/PullRequestDetail.jsx'
    const components = { ReviewTab, PullRequestDetail }
    export function render(name, props) { return renderToStaticMarkup(React.createElement(components[name], props)) }
  `)
  return (await renderer).render(name, withStanding(name, props))
}

// The PR list hands every Review tab the PR machine's decision for its PR. The harness
// does the same from the props a test gives (its status, whose PR, ignore notes).
function withStanding(name, props) {
  if (!['ReviewTab', 'PullRequestDetail'].includes(name) || props.standing || props.review?.standing) return props
  const own = name === 'ReviewTab' ? props.own : props.review?.own
  const ignored = name === 'ReviewTab' ? props.ignored : props.review?.ignored
  const live = { ...props.pr, state: props.readOnly ? 'CLOSED' : 'OPEN', author: { login: own ? 'me' : 'sam' }, mergeable: 'MERGEABLE',
    repository: { ...props.pr.repository, viewerPermission: 'WRITE' }, latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null,
    reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }
  const standing = standingFor({ pr: live, login: 'me', runs: props.status ? [{ ...props.status.run, items: [props.status.item] }] : [], ignored })
  return name === 'ReviewTab' ? { ...props, standing } : { ...props, review: { ...props.review, standing } }
}
const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
const status = (state, item = {}, run = {}) => ({ run: { id: 'r1', state: 'running', execution_state: 'running', mode: 'review', chat_id: 'chat-1', can_stop: true, created_at: new Date().toISOString(), ...run }, item: { repo: 'team/repo', number: 9, head_sha: 'a'.repeat(40), base_ref: 'main', state, ...item } })

test('a PR nobody reviewed still has its Review tab and says so, without start buttons', async t => {
  const html = await render(t, 'ReviewTab', { pr, status: null, onStart: () => {} })
  if (!html) return
  assert.match(html, /No review yet/)
  // The title is enough: the Actions menu above starts a review, so the empty tab explains nothing and adds no second set of buttons.
  assert.doesNotMatch(html, /<button|<p/)
})

test('a running review shows a smooth spinner, the clock, the version and Stop inside the comet frame', async t => {
  const html = await render(t, 'ReviewTab', { pr, status: status('reviewing'), onStop: () => {} })
  if (!html) return
  assert.match(html, /co-arc/)
  assert.match(html, /<h4>Reviewing<\/h4>/)
  assert.match(html, /co-review-elapsed/)
  assert.match(html, /aaaaaaa → main/)
  assert.match(html, /Stop review/)
  assert.match(html, /Open chat/)
  assert.match(html, /data-frame="reviewing"/)
})

test('a review whose own turn ended while a helper works still offers Stop', async t => {
  const html = await render(t, 'ReviewTab', { pr, status: status('reviewing', {}, { execution_state: 'completed' }), onStop: () => {} })
  if (!html) return
  assert.match(html, /<h4>Reviewing<\/h4>/)
  assert.match(html, /Stop review/)
})

test('a run nothing is working on says so and offers to start again instead of "Reviewing"', async t => {
  const summary = 'Nothing is working on this review any more: its reviewer stopped before it reported.'
  const html = await render(t, 'ReviewTab', { pr, status: status('reviewing', {}, { state: 'needs_you', execution_state: 'interrupted', summary }), onRetry: () => {}, onStop: () => {} })
  if (!html) return
  assert.match(html, /Not finished/)
  assert.doesNotMatch(html, /<h4>Reviewing<\/h4>/)
  assert.match(html, /Nothing is working on this review any more/)
  assert.match(html, /Review again/)
  assert.doesNotMatch(html, /Stop review/, 'a halted run has nothing left to stop')
})

test('a verdict GitHub never confirmed offers a read-only check on the card itself, not just the conversation', async t => {
  const unconfirmed = status('verdict_unknown', { summary: 'Changes needed.', verdict_proposal: { id: 'p1', state: 'unknown', event: 'REQUEST_CHANGES', body: 'Fix it.' } }, { state: 'needs_you', execution_state: 'completed' })
  const html = await render(t, 'ReviewTab', { pr, status: unconfirmed, onCheck: () => {} })
  if (!html) return
  assert.match(html, /Verdict outcome needs checking/)
  assert.match(html, />Check again</)
  assert.doesNotMatch(html, />Dismiss</, 'dismissing needs the owner decision handler')
  assert.match(html, /nothing will be sent again/)
  assert.match(html, /an hour after you submitted, it is dropped/)
  assert.doesNotMatch(html, /Request changes on GitHub|>Discard</, 'an unconfirmed verdict is never offered for sending again')
  assert.match(await render(t, 'ReviewTab', { pr, status: unconfirmed, onCheck: () => {}, onVerdict: () => {} }), />Discard</, 'with the owner decision handler it can be discarded')
  assert.doesNotMatch(await render(t, 'ReviewTab', { pr, status: unconfirmed }), /Check again/, 'no handler, no button')
  const posted = status('verdict_pending', { verdict_proposal: { id: 'p1', state: 'posted', event: 'REQUEST_CHANGES', url: 'https://github.com/team/repo/pull/9#pullrequestreview-5' } })
  assert.doesNotMatch(await render(t, 'ReviewTab', { pr, status: posted, onCheck: () => {} }), /Check again/)
})

test('a verdict waiting for you offers Submit; on your own PR GitHub refuses it, so only Discard remains', async t => {
  const proposal = { id: 'p1', state: 'proposed', event: 'APPROVE', body: 'Looks right.' }
  const waiting = status('verdict_pending', { summary: 'No blockers.', verdict_proposal: proposal })
  const others = await render(t, 'ReviewTab', { pr, status: waiting, onVerdict: () => {} })
  if (!others) return
  assert.match(others, /Verdict waiting for you/)
  assert.match(others, /Approve on GitHub/)
  assert.match(others, /data-frame="verdict"/)
  const own = await render(t, 'ReviewTab', { pr, status: waiting, own: true, onVerdict: () => {} })
  assert.doesNotMatch(own, /Approve on GitHub/)
  assert.match(own, /This is your own PR, so it cannot be approved or sent back to yourself/)
  assert.match(own, />Discard</)
})

test('a clear review is green with its copyable id; blockers and halted runs read as changes', async t => {
  const clear = await render(t, 'ReviewTab', { pr, status: status('all_clear', { summary: 'No blocking problems.', verdict_proposal: { state: 'posted', event: 'APPROVE', review_id: 5681065396, url: 'https://github.com/team/repo/pull/9#pullrequestreview-5681065396' } }, { state: 'complete', execution_state: 'completed' }) })
  if (!clear) return
  assert.match(clear, /co-review-box is-clear/)
  assert.match(clear, /Review clear/)
  assert.match(clear, /Copy review id 5681065396/)
  assert.doesNotMatch(clear, /data-frame="reviewing"|data-frame="verdict"/, 'finished work keeps no frame')
  const changes = await render(t, 'ReviewTab', { pr, status: status('needs_you', { summary: 'P1 problem', verdict_proposal: { state: 'discarded', event: 'REQUEST_CHANGES' } }) })
  assert.match(changes, /Changes found/)
  assert.match(changes, /is-changes/)
  const halted = await render(t, 'ReviewTab', { pr, status: status('reviewing', {}, { execution_state: 'stopped' }), onRetry: () => {} })
  assert.match(halted, /Not finished/)
  assert.match(halted, /Review again/)
})

test('the PR page carries a fourth Review tab with its state, and opens on it when asked', async t => {
  const plain = await render(t, 'PullRequestDetail', { pr, status: null })
  if (!plain) return
  assert.match(plain, />Review<\/button>/)
  const running = await render(t, 'PullRequestDetail', { pr, status: status('reviewing'), initialTab: 'review', review: { onStop: () => {} } })
  assert.match(running, /aria-pressed="true"><svg[^>]*>.*?<\/svg><span class="co-tab-word">Review<\/span><span class="co-arc"/)
  assert.match(running, /Reviewing/)
  const done = { state: 'complete', execution_state: 'completed' }
  const ownClear = await render(t, 'PullRequestDetail', { pr, status: status('all_clear', {}, done), review: { own: true } })
  assert.match(ownClear, /Review<\/span><span class="co-tab-dot is-success"/, 'your clear check is simply green')
  const theirClear = await render(t, 'PullRequestDetail', { pr, status: status('all_clear', {}, done) })
  assert.match(theirClear, /Review<\/span><span class="co-tab-dot is-success"/, 'a clean private review of their PR is settled: there is no verdict to send and nothing to set aside')
})

test('a PR that changed after its review says so and shows the old findings; starting over is the page’s one Review again button', async t => {
  const earlier = status('all_clear', { head_sha: 'b'.repeat(40), summary: 'No blockers at the old commit.' }, { state: 'complete', execution_state: 'completed' })
  const html = await render(t, 'ReviewTab', { pr, status: null, earlier, onStart: () => {} })
  if (!html) return
  assert.match(html, /<h4>Checked the version of [^<]*\d\d:\d\d<\/h4><span class="co-review-version">bbbbbbb<\/span>/, 'the day first, the commit id small beside it')
  assert.doesNotMatch(html, /before aaaaaaa|Checked bbbbbbb/)
  assert.match(html, /Nobody answered them/)
  assert.match(html, /No blockers at the old commit/)
  assert.doesNotMatch(html, /Review aaaaaaa|Review again|co-btn-primary/, 'the page has one Review again button (the next step, or Actions): the card has none')
  assert.deepEqual(html.match(/<button[^>]*>[^<]*<\/button>/g), ['<button type="button" class="co-btn co-btn-quiet">Open chat</button>'], 'only the conversation stays')
  assert.doesNotMatch(html, /No review yet/, 'an earlier review exists, so it was reviewed')
})

test('a review whose request-changes verdict is posted reads as handed to the author, not as waiting on you', async t => {
  const posted = status('needs_you', { summary: 'P1 problem', verdict_proposal: { state: 'posted', event: 'REQUEST_CHANGES', url: 'https://github.com/team/repo/pull/9#pullrequestreview-1' } }, { state: 'complete', execution_state: 'completed' })
  const html = await render(t, 'ReviewTab', { pr, status: posted, onVerdict: () => {} })
  if (!html) return
  assert.match(html, /<h4>Changes requested<\/h4>/)
  assert.doesNotMatch(html, /Answer in chat|is-verdict|data-frame="verdict"/, 'nothing here waits on you')
  assert.match(html, />Ask the reviewer something</, 'the conversation stays one button away, as a button')
  // The run page says the same: a finding is not a question for the conversation.
  const answering = status('needs_you', {}, { state: 'running', execution_state: 'awaiting_owner' })
  const asked = await render(t, 'ReviewTab', { pr, status: answering })
  assert.match(asked, /Answer in chat/, 'a conversation that asked something still needs the answer')
})

test('a finished review that found problems offers what to do about them, never "answer" or "stop"', async t => {
  const found = status('needs_you', { summary: 'Three problems in the lost-reply path.', public_review: { state: 'posted', url: 'https://github.com/team/repo/pull/9#issuecomment-1' } }, { state: 'needs_you', execution_state: 'completed', can_stop: true })
  const own = await render(t, 'ReviewTab', { pr, status: found, own: true, onStart: () => {}, onFix: () => {}, onIgnore: () => {} })
  if (!own) return
  assert.match(own, /<h4>Your check found problems<\/h4>/)
  for (const label of ['Fix these findings', 'Set aside…', 'Review again', 'Ask the reviewer something']) assert.match(own, new RegExp(`>${label}<`), label)
  assert.doesNotMatch(own, /Answer in chat|Stop review/)
  assert.match(own, /co-btn co-btn-primary">Fix these findings/, 'the fix is the one next step')
  // Someone else's PR has no fix to offer, and a closed PR offers nothing to start.
  const privateFound = status('needs_you', { summary: 'Three problems in the lost-reply path.' }, { state: 'needs_you', execution_state: 'completed', can_stop: true })
  const others = await render(t, 'ReviewTab', { pr, status: privateFound, own: false, onStart: () => {}, onFix: () => {}, onIgnore: () => {} })
  assert.doesNotMatch(others, /Fix these findings/)
  assert.match(others, />Set aside…</)
  // Once your review is posted on someone else's PR, the move is theirs: only the question stays.
  const handedOver = await render(t, 'ReviewTab', { pr, status: found, own: false, onStart: () => {}, onFix: () => {}, onIgnore: () => {} })
  assert.match(handedOver, /<h4>Review posted<\/h4>/)
  assert.doesNotMatch(handedOver, />Set aside…<|Fix these findings/)
  const closed = await render(t, 'ReviewTab', { pr, status: found, own: true, readOnly: true, onStart: () => {}, onFix: () => {}, onIgnore: () => {} })
  assert.doesNotMatch(closed, /Fix these findings|Set aside…|Review again/)
  assert.match(closed, />Ask the reviewer something</)
  // The tab dot is amber while it waits on you.
  const detail = await render(t, 'PullRequestDetail', { pr, status: found, review: { own: true } })
  assert.match(detail, /Review<\/span><span class="co-tab-dot is-waiting"/)
})

test('an ignored finding says so for this version, quietly, and can be taken back', async t => {
  const found = status('needs_you', { summary: 'Three problems.' }, { state: 'needs_you', execution_state: 'completed' })
  // The note is made on this review, so it is not older than the run it sets aside.
  const ignored = { [`team/repo#9@${'a'.repeat(40)}`]: { reason: 'Not a problem', at: new Date().toISOString() } }
  const html = await render(t, 'ReviewTab', { pr, status: found, own: true, ignored, onStart: () => {}, onFix: () => {}, onIgnore: () => {}, onUndoIgnore: () => {} })
  if (!html) return
  assert.match(html, /<h4>Set aside<\/h4>/)
  assert.match(html, /Set aside: Not a problem\. Only for this version/)
  assert.match(html, />Undo set aside</)
  assert.doesNotMatch(html, /Fix these findings|data-frame="verdict"/)
  const detail = await render(t, 'PullRequestDetail', { pr, status: found, review: { own: true, ignored } })
  assert.doesNotMatch(detail, /co-tab-dot is-waiting/)
})

test('a private finding offers Post to GitHub only when the platform can post it and nothing of it is on GitHub yet', async t => {
  const done = { state: 'needs_you', execution_state: 'completed', can_stop: true }
  const privateFound = status('needs_you', { summary: 'Three problems in the lost-reply path.' }, done)
  const common = { pr, status: privateFound, onStart: () => {}, onFix: () => {}, onIgnore: () => {}, onPost: () => {} }
  const others = await render(t, 'ReviewTab', { ...common, own: false, canPost: true })
  if (!others) return
  assert.match(others, /co-btn co-btn-primary">Post to GitHub</, 'on someone else\'s PR posting is the next step')
  const own = await render(t, 'ReviewTab', { ...common, own: true, canPost: true })
  assert.match(own, /co-btn co-btn-primary">Fix these findings</)
  assert.doesNotMatch(own, /Post to GitHub/, 'on your own PR nothing is posted as a review of yourself')
  assert.doesNotMatch(await render(t, 'ReviewTab', { ...common, own: false, canPost: false }), /Post to GitHub/, 'not until the platform offers it')
  assert.doesNotMatch(await render(t, 'ReviewTab', { ...common, own: false, canPost: true, onPost: undefined }), /Post to GitHub/)
  assert.doesNotMatch(await render(t, 'ReviewTab', { ...common, own: false, canPost: true, readOnly: true }), /Post to GitHub/, 'a closed PR posts nothing')
  const posted = status('needs_you', { summary: 'Three problems.', public_review: { state: 'posted', url: 'https://github.com/team/repo/pull/9#pullrequestreview-1' } }, done)
  const afterwards = await render(t, 'ReviewTab', { ...common, status: posted, own: true, canPost: true })
  assert.doesNotMatch(afterwards, /Post to GitHub/, 'once it is on GitHub there is nothing left to post')
  assert.match(afterwards, /View the posted review on GitHub/)
})

// ---- an agent that waits on you is answered here, whatever kind of job it is
const asking = (itemState, run = {}) => status(itemState, {}, { state: 'running', execution_state: 'awaiting_owner', ...run })

test('a review that asked you something says "Waiting for your answer" with Answer in chat, whatever it was doing', async t => {
  for (const itemState of ['reviewing', 'repairing', 'pushing', 'needs_you']) {
    const html = await render(t, 'ReviewTab', { pr, status: asking(itemState), onStop: () => {} })
    if (!html) return
    assert.match(html, /<h4>Waiting for your answer<\/h4>/, itemState)
    assert.match(html, /co-btn co-btn-primary">Answer in chat</, itemState)
    assert.match(html, />Stop review</, `${itemState}: a question can still be stopped`)
    assert.doesNotMatch(html, /Ask the reviewer something|<h4>Reviewing<\/h4>|<h4>Needs you<\/h4>/, itemState)
  }
  for (const mode of ['review_merge', 'review_fix_merge']) {
    assert.match(await render(t, 'ReviewTab', { pr, status: asking('reviewing', { mode }) }), /Answer in chat/, mode)
  }
})

test('a step whose outcome GitHub has not confirmed keeps saying so while a question also waits', async t => {
  const html = await render(t, 'ReviewTab', { pr, status: asking('merge_unknown') })
  if (!html) return
  assert.match(html, /<h4>Outcome needs checking<\/h4>/, 'the unconfirmed outcome is the more urgent thing to read')
  assert.match(html, /Answer in chat/)
})

test('a review that works, stopped or is settled reads as before, even if its conversation once asked', async t => {
  const working = await render(t, 'ReviewTab', { pr, status: status('reviewing') })
  if (!working) return
  assert.match(working, /<h4>Reviewing<\/h4>/)
  assert.match(working, />Open chat</)
  assert.doesNotMatch(working, /Waiting for your answer|Answer in chat/)
  const stopped = await render(t, 'ReviewTab', { pr, status: status('reviewing', {}, { state: 'reviewing', execution_state: 'interrupted' }), onRetry: () => {} })
  assert.match(stopped, /<h4>Not finished<\/h4>/)
  assert.doesNotMatch(stopped, /Waiting for your answer|Answer in chat/)
  const clear = await render(t, 'ReviewTab', { pr, status: status('all_clear', {}, { state: 'complete', execution_state: 'awaiting_owner' }) })
  assert.match(clear, /<h4>Review clear<\/h4>/, 'a settled review has nothing left to answer')
  assert.doesNotMatch(clear, /Waiting for your answer/)
})

// ---- a Respond-to-feedback conversation is no review run: the Review tab still has to say what the agent is doing
const livePr = { ...pr, state: 'OPEN', author: { login: 'me' }, mergeable: 'MERGEABLE', repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' },
  latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null, reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }
const respondChat = (state, extra = {}) => ({ repo: 'team/repo', number: 9, state, chat_id: 'respond-chat-1', ...extra })
const respondProps = (state, extra = {}) => {
  const chat = respondChat(state)
  const runs = extra.status ? [{ ...extra.status.run, items: [extra.status.item] }] : []
  return { pr, status: null, own: true, respondChat: chat, standing: standingFor({ pr: livePr, login: 'me', runs, chats: [chat] }), ...extra }
}

const asked = (name, status, label, tone, { requestedAt = '', reviewedAt = '', again = false, reviewId = '' }) => ({ key: name.toLowerCase(), name, status, label, tone, requestedAt, reviewedAt, again, reviewId })
const reviewersRead = (...reviewers) => ({ loading: false, data: { reviewers, errors: [] } })

test('while an agent answers the feedback the tab adds no second status: the box above the tabs says it', async t => {
  const reviewers = reviewersRead(asked('dana', 'changes', 'Changes requested', 'is-problem', { reviewedAt: '2026-11-09T09:15:00Z' }))
  for (const state of ['needs_answer', 'running']) {
    const html = await render(t, 'ReviewTab', respondProps(state, { reviewers }))
    if (!html) return
    assert.match(html, /dana/)
    assert.doesNotMatch(html, /No review yet|Waiting for your answer|Working on feedback|data-frame/, state)
  }
  assert.match(await render(t, 'ReviewTab', respondProps('running', { reviewers: reviewersRead() })), /No review yet/, 'an agent that fixes a conflict on a PR nobody reviewed leaves no empty tab')
})

test('an older saved review stays plain while an agent answers the feedback, and an earlier-version review is still there', async t => {
  const older = status('all_clear', {}, { state: 'complete', execution_state: 'completed' })
  for (const state of ['needs_answer', 'running']) {
    const html = await render(t, 'ReviewTab', respondProps(state, { status: older }))
    if (!html) return
    assert.match(html, /Review clear/)
    assert.match(html, /data-frame="idle"/, 'the travelling frame would say this review runs again')
  }
  const earlier = { run: { id: 'r0', created_at: '2026-11-01T10:00:00Z', chat_id: 'old-chat' }, item: { repo: 'team/repo', number: 9, head_sha: 'c'.repeat(40), base_ref: 'main', summary: 'No blockers at the old commit.' } }
  assert.match(await render(t, 'ReviewTab', respondProps('needs_answer', { earlier })), /Checked the version of/)
})

test('a review that runs is the tab’s own, whatever conversation waits beside it', async t => {
  const running = status('reviewing')
  const chat = respondChat('needs_answer')
  const standing = standingFor({ pr: livePr, login: 'me', runs: [{ ...running.run, items: [running.item] }], chats: [chat] })
  const html = await render(t, 'ReviewTab', { pr, status: running, own: true, respondChat: chat, standing })
  if (html) assert.match(html, /<h4>Reviewing<\/h4>/)
})

test('a fix waiting for Push is the one decision on the card, naming its commit on top of the PR version', async t => {
  const repair = { id: 'a1', state: 'proposed', head_sha: 'e'.repeat(40), from_sha: 'a'.repeat(40), files: ['api.js'], summary: 'Fixed two findings.' }
  const html = await render(t, 'ReviewTab', { pr, own: true, status: status('needs_you', { repair_attempts: [repair], summary: 'A repair is ready for you.' }, { state: 'needs_you', execution_state: 'completed', mode: 'review_fix_merge' }),
    onRepair: () => {}, onFix: () => {}, onIgnore: () => {}, onStart: () => {} })
  if (!html) return
  assert.match(html, /<h4>A fix is ready to push<\/h4>/)
  assert.match(html, /Pushes commit <code>eeeeeee<\/code> on top of <code>aaaaaaa<\/code>/)
  assert.match(html, /Push fix/)
  assert.match(html, />Discard</, 'turning a fix down is Discard, not a third word')
  assert.doesNotMatch(html, /Don’t push/)
  for (const gone of ['Fix these findings', 'Set aside…', 'Review again', 'A repair is ready for you']) assert.doesNotMatch(html, new RegExp(gone), gone)
})

test('an earlier check shows Answered only when the answer above took its findings on', async t => {
  const HEAD = 'e'.repeat(40)
  const earlier = { run: { id: 'r0', created_at: '2026-11-06T08:00:00Z', mode: 'review_fix_merge', chat_id: 'old' }, item: { repo: 'team/repo', number: 9, head_sha: HEAD, base_ref: 'main', summary: 'Found things.' } }
  const example = JSON.parse(readFileSync(new URL('./fixtures/respond-result.example.json', import.meta.url), 'utf8'))
  const view = reviewer => ({ status: 'posted', slug: 's', decision: null, result: normalizeResult({ ...example, state: 'posted', pr: { ...example.pr, head_sha: HEAD }, points: [{ ...example.points[0], reviewer }] }) })
  const shown = async reviewer => (await render(t, 'ReviewTab', { pr, own: true, status: null, earlier, response: view(reviewer) }))
  const yes = await shown('Agent review'); if (!yes) return
  assert.match(yes, /Answered/); assert.match(yes, /Finish it for me ·/)
  assert.doesNotMatch(await shown('alex'), /Answered/)
})

test('the Review tab lists who reviews the PR, with the day and one badge each, and says "No review yet" beside none of them', async t => {
  const html = await render(t, 'ReviewTab', { pr, status: null, reviewers: reviewersRead(
    asked('second-reviewer', 'waiting_again', 'Waiting for another review', '', { requestedAt: '2026-11-09T12:20:00Z', again: true }),
    asked('teammate', 'approved', 'Approved', 'is-good', { reviewedAt: '2026-11-09T09:15:00Z', reviewId: '42' })) })
  if (!html) return
  assert.match(html, /Reviews <span class="co-tab-count">2<\/span>/)
  assert.match(html, /<div class="co-reviewer">.*?<strong>second-reviewer<\/strong><small>Requested again <time/)
  assert.match(html, /<button type="button" class="co-reviewer">.*?<strong>teammate<\/strong><small><time.*?Read review<\/span><\/button>/)
  assert.match(html, /<span class="co-row-status">Waiting for another review<\/span>/)
  assert.match(html, /<span class="co-row-status is-good">Approved<\/span>/)
  assert.doesNotMatch(html, /No review yet/)
  assert.doesNotMatch(html, /Assign/, 'assigning is not asking, so it is not shown here')
})

test('"No review yet" waits until who reviewed is known, and is not said when that could not be read', async t => {
  const nobody = await render(t, 'ReviewTab', { pr, status: null, reviewers: reviewersRead() })
  if (!nobody) return
  assert.match(nobody, /No review yet/)
  assert.doesNotMatch(nobody, /co-reviewers/)
  const loading = await render(t, 'ReviewTab', { pr, status: null, reviewers: { loading: true } })
  assert.match(loading, /Reading who reviewed this/)
  assert.doesNotMatch(loading, /No review yet/)
  const failed = await render(t, 'ReviewTab', { pr, status: null, reviewers: { loading: false, error: 'GitHub did not answer.' }, onRetryReviewers: () => {} })
  assert.match(failed, /role="alert">Could not read who reviewed this\. <button class="co-btn">Try again<\/button>/)
  assert.doesNotMatch(failed, /No review yet/)
  const partly = reviewers => ({ loading: false, data: { reviewers, errors: ['Who reviewed this is unavailable.'] } })
  const none = await render(t, 'ReviewTab', { pr, status: null, reviewers: partly([]), onRetryReviewers: () => {} })
  assert.match(none, /Could not read who reviewed this/)
  assert.doesNotMatch(none, /No review yet/, 'an answer with parts missing proves nothing')
  const some = await render(t, 'ReviewTab', { pr, status: null, reviewers: partly([asked('dana', 'approved', 'Approved', 'is-good', { reviewedAt: '2026-11-09T09:15:00Z' })]), onRetryReviewers: () => {} })
  assert.match(some, /Could not read who reviewed this[\s\S]*dana/, 'what was read stays on the page')
})

test('a review that named an obstacle says it did not finish and why, and offers another review, never a verdict', async t => {
  const blocked = status('needs_you', { summary: 'I could not read the diff.', blocked: 'GitHub refuses the diff (404)' }, { state: 'needs_you', execution_state: 'completed' })
  const html = await render(t, 'ReviewTab', { pr, status: blocked, own: false, canPost: true, onStart: () => {}, onPost: () => {}, onIgnore: () => {} })
  if (html === null) return
  assert.match(html, /Review not finished/)
  assert.match(html, /GitHub refuses the diff \(404\)/)
  assert.match(html, /Review again/)
  assert.doesNotMatch(html, /Problems found|Post to GitHub|Set aside…/)
})

// A review the platform held back because the PR moved first: the reason, the machine's button and the proposal card.
const HELD_HEAD = 'c'.repeat(40)
const heldReview = (extra = {}) => ({ run: { id: 'r0', created_at: '2026-11-01T10:00:00Z', mode: 'review', state: 'complete', execution_state: 'completed', chat_id: 'old-chat' },
  item: { repo: 'team/repo', number: 9, head_sha: HELD_HEAD, base_ref: 'main', state: 'needs_you', summary: 'Blocking bug in the reader.',
    live_blocker: 'This pull request no longer matches the approved selection.', post_findings: { allowed: true, held_back: true }, ...extra } })
const standingOfHeld = earlier => standingFor({ pr: { ...pr, state: 'OPEN', author: { login: 'sam' }, mergeable: 'MERGEABLE', repository: { ...pr.repository, viewerPermission: 'WRITE' },
  latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null, reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] } },
  login: 'me', runs: [{ ...earlier.run, items: [earlier.item] }] })

test('a held-back review says why it was not sent and offers the machine’s Post it anyway', async t => {
  const earlier = heldReview()
  const html = await render(t, 'ReviewTab', { pr, status: null, earlier, standing: standingOfHeld(earlier), onHeld: () => {}, onVerdict: () => {} })
  if (!html) return
  assert.match(html, /The pull request moved from ccccccc to aaaaaaa before this review could be sent, so nothing was sent to GitHub\./)
  assert.match(html, /Sent against the commit you reviewed, never as a verdict on the new version\./)
  assert.match(html, /<button[^>]*class="co-btn co-btn-primary"[^>]*>Post it anyway<\/button>/)
})

test('Post it anyway is absent on a closed PR and without the handler', async t => {
  const earlier = heldReview()
  const standing = standingOfHeld(earlier)
  const noHandler = await render(t, 'ReviewTab', { pr, status: null, earlier, standing })
  if (!noHandler) return
  assert.doesNotMatch(noHandler, /Post it anyway/)
  const closed = await render(t, 'ReviewTab', { pr, status: null, earlier, standing, readOnly: true, onHeld: () => {} })
  assert.doesNotMatch(closed, /Post it anyway/)
})

test('a held review whose verdict GitHub never confirmed keeps Check again and Discard on the earlier card', async t => {
  const earlier = heldReview({ live_blocker: undefined, post_findings: { allowed: false, code: 'has_verdict' },
    verdict_proposal: { id: 'p1', state: 'unknown', event: 'REQUEST_CHANGES', head_sha: HELD_HEAD, body: 'Blocking bug.' } })
  const standing = standingOfHeld(earlier)
  const html = await render(t, 'ReviewTab', { pr, status: null, earlier, standing, onHeld: () => {}, onVerdict: () => {}, onCheck: () => {} })
  if (!html) return
  assert.match(html, /GitHub did not confirm the verdict/)
  assert.match(html, />Check again</)
  assert.match(html, />Discard</, 'the owner can still dismiss the unconfirmed held verdict from the earlier card')
  // Without the observation handler (the regression: reviewProps gave it only for a current-head run) the recovery disappears.
  const noCheck = await render(t, 'ReviewTab', { pr, status: null, earlier, standing, onHeld: () => {}, onVerdict: () => {} })
  assert.doesNotMatch(noCheck, />Check again</)
})

test('once the held review has its proposal the card shows the exact words to send and no second Post it anyway', async t => {
  const earlier = heldReview({ live_blocker: undefined, post_findings: { allowed: false, code: 'has_verdict' },
    verdict_proposal: { id: 'p1', state: 'proposed', event: 'REQUEST_CHANGES', head_sha: HELD_HEAD, moved_to: 'a'.repeat(40),
      body: '**Möbius review: Changes requested**\n\nBlocking bug.\n\n_Reviewed at cccccccccccc; the pull request has since moved to aaaaaaaaaaaa._', comment_body: 'x' } })
  const html = await render(t, 'ReviewTab', { pr, status: null, earlier, standing: standingOfHeld(earlier), onHeld: () => {}, onVerdict: () => {} })
  if (!html) return
  assert.match(html, /What it would post/)
  assert.match(html, /has since moved to aaaaaaaaaaaa/)
  assert.doesNotMatch(html, /Post it anyway/)
  assert.doesNotMatch(html, /so nothing was sent to GitHub/, 'the refusal sentence ends with the proposal')
})
