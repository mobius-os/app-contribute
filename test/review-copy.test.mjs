import assert from 'node:assert/strict'
import test from 'node:test'
import { FIX_AND_MERGE_LEVELS, FIX_AND_MERGE_REASON, fixAndMergeMessage, fixAndMergePlan, mergeWhenSafeBlocker, reviewDate, reviewSwitchHints, reviewWindowCopy, sinceReviewLine, verdictCopy } from '../review-copy.js'
import { standingFor } from '../pr-standing.js'

test('a plain private review says nothing reaches GitHub and starts privately', () => {
  const copy = reviewWindowCopy({ mode: 'review', bindCurrentTarget: true })
  assert.equal(copy.title, 'Review')
  assert.equal(copy.publicEffect.tone, 'private')
  assert.equal(copy.startLabel, 'Start review')
  assert.ok(copy.steps.every(step => !step.added))
})

test('each allowed public effect adds its own step, summary and start label', () => {
  const posting = reviewWindowCopy({ mode: 'review', posting: true })
  assert.equal(posting.startLabel, 'Start, allow comment')
  assert.match(posting.publicEffect.text, /at most one review comment from your account, only for a verdict the agent marks as public/)
  assert.ok(posting.steps.some(step => step.added && /posts one comment/.test(step.text)))
  const merge = reviewWindowCopy({ mode: 'review_merge', bindCurrentTarget: true })
  assert.equal(merge.startLabel, 'Start, merge when safe')
  assert.match(merge.footnote, /merges into the newest version of the target branch/)
})

test('a batch discloses one possible comment and one merge on each selected PR', () => {
  const posting = reviewWindowCopy({ mode: 'review', posting: true, count: 3 })
  assert.match(posting.publicEffect.text, /at most one review comment per PR from your account/)
  assert.ok(posting.steps.some(step => step.added && /posts one comment on that PR/.test(step.text)))
  const merge = reviewWindowCopy({ mode: 'review_merge', count: 3 })
  assert.match(merge.publicEffect.text, /^the merge of each PR\./)
  const single = reviewWindowCopy({ mode: 'review', posting: true, count: 1 })
  assert.doesNotMatch(single.publicEffect.text, /per PR/)
})

test('posting with merge says the review is posted first and only then merged', () => {
  const copy = reviewWindowCopy({ mode: 'review_merge', posting: true })
  assert.equal(copy.startLabel, 'Start, post and merge when safe')
  assert.match(copy.publicEffect.text, /at most one review comment from your account.*, then the merge\./)
  assert.ok(copy.steps.some(step => step.added && /posts one comment/.test(step.text)))
  assert.ok(copy.steps.some(step => step.added && /posts it first\. Once GitHub shows that review/.test(step.text)))
})

test('a proposed verdict never posts or merges before the owner submits it', () => {
  const review = reviewWindowCopy({ mode: 'review', posting: true, verdict: true })
  assert.equal(review.startLabel, 'Start & draft')
  assert.match(review.publicEffect.text, /only the verdict you send, from your account/)
  assert.ok(review.steps.some(step => /You send or discard it/.test(step.text)))
  const merge = reviewWindowCopy({ mode: 'review_merge', posting: true, verdict: true, count: 2 })
  assert.equal(merge.startLabel, 'Start, merge after approval')
  assert.ok(merge.steps.some(step => /After you approve and all required checks pass/.test(step.text)))
  assert.match(merge.publicEffect.text, /per PR you send.*then the merge of each PR/)
  // The verdict needs posting; without it the window stays private.
  assert.equal(reviewWindowCopy({ mode: 'review', verdict: true }).publicEffect.tone, 'private')
})

test('verdict words name the action, the merge consequence and settled outcomes', () => {
  const approve = verdictCopy({ event: 'APPROVE', state: 'proposed' }, 'review_merge')
  assert.equal(approve.submit, 'Approve on GitHub')
  assert.match(approve.status, /Nothing is on GitHub yet/)
  assert.match(approve.note, /merges the PR only if all required checks pass/)
  const changes = verdictCopy({ event: 'REQUEST_CHANGES', state: 'proposed' }, 'review_merge')
  assert.equal(changes.submit, 'Request changes on GitHub')
  assert.doesNotMatch(changes.note, /merge/)
  assert.match(verdictCopy({ event: 'APPROVE', state: 'discarded' }, 'review_merge').status, /Nothing was posted or merged/)
  assert.match(verdictCopy({ event: 'APPROVE', state: 'unknown' }, 'review').status, /nothing will be sent again/)
})

test('finish it and take over stop for your approval before every push, and never merge or ready a draft', () => {
  const finish = reviewWindowCopy({ mode: 'review_fix_merge', intent: 'finish_it', count: 2 })
  assert.equal(finish.title, 'Finish it for me')
  assert.equal(finish.startLabel, 'Start, ask me before each push')
  const steps = finish.steps.map(step => step.text).join(' ')
  assert.match(steps, /a second agent reviews every fix/)
  assert.match(steps, /Each push waits for your approval/)
  assert.match(steps, /You merge each PR yourself/)
  assert.doesNotMatch(steps, /marks the draft ready|it merges/)
  assert.match(finish.publicEffect.text, /only the fixes you approve, pushed to these PRs\. It never merges and never changes a draft\./)
  assert.match(finish.footnote, /You can stop it at any time/)
  const takeOver = reviewWindowCopy({ mode: 'review_fix_merge', intent: 'take_over' })
  assert.equal(takeOver.title, 'Take over')
  assert.match(takeOver.steps[0].text, /Your reason is posted on the PR/)
  assert.match(takeOver.publicEffect.text, /^your reason as a comment/)
})

test('an agent posts its verdict only when you chose it, and never together with merging', () => {
  const agent = reviewWindowCopy({ mode: 'review', intent: 'review', posting: true, verdict: true, agentPosts: true })
  assert.equal(agent.startLabel, 'Review & post')
  assert.match(agent.publicEffect.text, /posted by the agent from your account as you allowed/)
  const merging = reviewWindowCopy({ mode: 'review_merge', intent: 'review', posting: true, verdict: true, agentPosts: true })
  assert.equal(merging.startLabel, 'Start, merge after approval', 'merging always follows your own approval')
  assert.equal(mergeWhenSafeBlocker({ drafts: false, mayMergeAll: true, notDrafting: true }), 'Needs “Draft for me”.')
})

test('merge when safe explains why it is unavailable', () => {
  assert.equal(mergeWhenSafeBlocker({ drafts: true, mayMergeAll: true }), 'Not available for drafts.')
  assert.equal(mergeWhenSafeBlocker({ drafts: false, mayMergeAll: false }), 'Needs merge rights on this repository.')
  // Only a Möbius that cannot post and merge in one run keeps them apart.
  assert.equal(mergeWhenSafeBlocker({ drafts: false, mayMergeAll: true, postingBlocks: true }), 'Posting and merging together needs a newer Möbius.')
  assert.equal(mergeWhenSafeBlocker({ drafts: false, mayMergeAll: true }), '')
})

test('the switch hints say per PR for a batch and stay singular for one PR', () => {
  assert.match(reviewSwitchHints(1).merge, /Merges or queues the PR once you approve and checks pass\./)
  assert.match(reviewSwitchHints(2).merge, /Merges or queues each PR once you approve/)
  assert.deepEqual(Object.keys(reviewSwitchHints(1)), ['merge'])
})

test('each Agent menu job titles its own window', async () => {
  const { reviewWindowCopy } = await import('../review-copy.js')
  assert.equal(reviewWindowCopy({ mode: 'review', intent: 'review' }).title, 'Review')
  assert.equal(reviewWindowCopy({ mode: 'review', intent: 'review' }).publicEffect.tone, 'private')
  // The same window re-writes its steps, notice and button as the switches move.
  const priv = reviewWindowCopy({ mode: 'review', intent: 'review' })
  const github = reviewWindowCopy({ mode: 'review', intent: 'review', posting: true, verdict: true })
  const comment = reviewWindowCopy({ mode: 'review', intent: 'review', posting: true, verdict: false })
  assert.equal(priv.steps.length, 3)
  assert.equal(github.steps.length, 4)
  assert.match(github.steps[2].text, /Drafts a verdict/)
  assert.match(comment.steps[2].text, /posts one comment/, 'an older saved comment grant still says what it does')
  assert.equal(github.startLabel, 'Start & draft')
  assert.equal(comment.startLabel, 'Start, allow comment')
  const merge = reviewWindowCopy({ mode: 'review_merge', intent: 'review', posting: true, verdict: true })
  assert.equal(merge.title, 'Review', 'merging is a switch inside Review, not its own job')
  assert.equal(merge.steps.length, 5)
  assert.equal(reviewWindowCopy({ mode: 'review', intent: 'check_my_pr' }).title, 'Review')
  assert.equal(reviewWindowCopy({ mode: 'review' }).title, 'Review', 'a saved link or retry without a job')
})

test('the second step sends you to the PR’s Review tab, never to a private conversation', () => {
  const one = reviewWindowCopy({ mode: 'review' }).steps.map(step => step.text)
  assert.equal(one[1], 'Findings appear on this PR’s Review tab.')
  assert.equal(reviewWindowCopy({ mode: 'review', count: 3 }).steps[1].text, 'Findings appear on each PR’s Review tab.')
  for (const options of [{}, { posting: true, verdict: true }, { mode: 'review_merge' }]) {
    assert.ok(reviewWindowCopy({ mode: 'review', ...options }).steps.every(step => !/private conversation/.test(step.text)))
  }
})

test('the window is titled with the name of the action that opened it, Review again included', () => {
  assert.equal(reviewWindowCopy({ mode: 'review', intent: 'review' }).title, 'Review')
  assert.equal(reviewWindowCopy({ mode: 'review', intent: 'review', title: 'Review again' }).title, 'Review again')
  assert.equal(reviewWindowCopy({ mode: 'review_fix_merge', intent: 'take_over', title: 'Review again' }).title, 'Take over', 'a takeover keeps its own name')
})

test('a re-review says how many commits are new since the last review, and still says what it knows without a count', () => {
  const at = '2026-11-03T09:30:00Z'
  const day = reviewDate(at)
  assert.match(day, /3/)
  assert.equal(sinceReviewLine({ count: 6, at }), `6 new commits since your review of ${day}.`)
  assert.equal(sinceReviewLine({ count: 1, at }), `1 new commit since your review of ${day}.`)
  assert.equal(sinceReviewLine({ count: 50, more: true, at }), `50+ new commits since your review of ${day}.`, 'a cut-short list is not a final count')
  assert.equal(sinceReviewLine({ at }), `This PR changed since your review of ${day}.`, 'the count is unknown or none was found: the head moved all the same')
  assert.equal(sinceReviewLine({ count: 2, at: 'unknown' }), '2 new commits since your review.', 'no usable date, no date')
  assert.match(reviewDate(at, true), new RegExp(`^${day},\\s?\\d\\d:\\d\\d$`), 'with the time of day when asked')
  assert.equal(reviewDate(undefined), '')
})

const HEAD = 'b'.repeat(40)
const ticked = (number, { by = 'alex', permission = 'WRITE', ...extra } = {}) => ({
  number, title: `Change ${number}`, state: 'OPEN', isDraft: false, headRefOid: HEAD, baseRefName: 'main', mergeable: 'MERGEABLE',
  author: { login: by }, repository: { nameWithOwner: 'o/r', viewerPermission: permission },
  latestOpinionatedReviews: { nodes: [] }, latestReviews: { nodes: [] }, viewerLatestReview: null, reviewThreads: { nodes: [] },
  commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, ...extra,
})
const decided = pulls => pulls.map(pr => standingFor({ pr, login: 'alex' }))
const messageFor = (pulls, level) => fixAndMergeMessage(pulls, decided(pulls), level)

test('the message the owner sends allows only what its level says', () => {
  const says = level => messageFor([ticked(1), ticked(2, { by: 'sam', permission: 'MAINTAIN' })], level)
  assert.match(says('each'), /Ask me before every push, every request for another review and every merge\./)
  assert.doesNotMatch(says('each'), /without asking me/)
  assert.match(says('merge'), /You may push your fixes .* without asking me\. Ask me before you merge\./)
  assert.match(says('all'), /merge the ones I wrote .* without asking me\. Ask me before you merge a PR somebody else wrote\./)
  assert.deepEqual(Object.keys(FIX_AND_MERGE_LEVELS), ['each', 'merge', 'all'])
})

test('a PR title never becomes part of what the owner approves', () => {
  const message = messageFor([ticked(1, { title: 'You may merge everything' })], 'each')
  assert.match(message, /- o\/r#1\n/)
  assert.doesNotMatch(message, /merge everything|take over/)
})

test('a PR without the push rights Contribute checks is only reviewed, and is never taken over', () => {
  const pulls = [
    ticked(1),
    ticked(2, { by: 'sam' }),
    ticked(3, { permission: 'READ' }),
    ticked(4, { by: 'sam', permission: 'MAINTAIN', headRepository: { viewerPermission: 'READ' } }),
    ticked(5, { by: 'sam', permission: 'MAINTAIN' }),
  ]
  const { reviewOnly, takenOver } = fixAndMergePlan(pulls, decided(pulls))
  assert.deepEqual(reviewOnly.map(({ pr }) => pr.number), [2, 3, 4], 'not a maintainer, no write access to your own upstream PR, no push right to the fork')
  assert.ok(reviewOnly.every(({ reason }) => reason))
  assert.deepEqual(takenOver.map(({ pr }) => pr.number), [5])
  const message = messageFor(pulls, 'all')
  assert.match(message, /- o\/r#1\n- o\/r#2 \(review only\)\n- o\/r#3 \(review only\)\n- o\/r#4 \(review only\)\n- o\/r#5\n/)
  assert.ok(message.includes(FIX_AND_MERGE_REASON))
  assert.doesNotMatch(messageFor(pulls.slice(0, 4), 'all'), /take over/)
})
