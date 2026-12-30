import assert from 'node:assert/strict'
import test from 'node:test'
import { CSS } from '../theme.js'
import { keptPage } from './kept-page.mjs'
import { frontendModules, renderModule } from './render-harness.mjs'
import { standingFor } from '../pr-standing.js'
let renderer
async function render(t, name, props) {
  if (!frontendModules) { t.skip('MOBIUS_FRONTEND_NODE_MODULES is required for real React SSR'); return null }
  renderer ||= renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { decide } from './pr-machine.js'
    import { PullRequestDetail, PullFiles, PullThreads, PullRelated } from './ui/PullRequestDetail.jsx'
    import { PullChecks } from './ui/PullChecks.jsx'
    import { PullEscalation } from './ui/PullEscalation.jsx'
    const components = { decide, PullRequestDetail, PullFiles, PullChecks, PullThreads, PullRelated, PullEscalation }
    export function render(name, props) { return name === 'decide' ? decide(props) : renderToStaticMarkup(React.createElement(components[name], props)) }
  `)
  // A test names the parts its page has read (`cacheStore: { entries }`); the page gets them as the app keeps them.
  if (typeof props.cacheStore?.entries === 'object') props = { ...props, cacheStore: await keptPage(props.pr, props.cacheStore.entries) }
  return (await renderer).render(name, props)
}
test('detail opens on the GitHub-style Conversation tab with Files changed and Checks beside it', async t => {
  const html = await render(t, 'PullRequestDetail', { pr: { number: 7, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/7' } })
  if (!html) return
  assert.match(html, /aria-pressed="true"><svg[^>]*>.*?<\/svg><span class="co-tab-word">Conversation/)
  assert.match(html, />Files changed</)
  assert.match(html, />Checks<\/span><\/button>/)
  // GitHub's head: the title with its number after it, the state, then who wants to merge what into where.
  assert.match(html, /<h3 class="co-gh-pr-title">.* <span class="co-pr-title-num">#7<\/span><\/h3>/)
  assert.match(html, /<span class="co-pr-merge"><span class="co-gh-avatar"[^>]*>S<\/span> <b>Someone<\/b> wants to merge into <code>main<\/code><\/span>/)
  assert.doesNotMatch(html, /co-state-line/, 'the four-step line is gone: the state badge says where the PR stands')
  assert.match(html, /Loading the conversation/)
  assert.match(html, /aria-label="Choose an action for PR \d+"/)
  assert.match(html, /class="co-pr-detail-body"[^>]*data-tab="conversation"/, 'the page tells its CSS which tab is open')
})

test('an open PR page lifts the lists\' column and its header, Files changed keeps the whole width and every other tab a reading width', () => {
  assert.match(CSS, /\.co-projects-view:has\(\.co-pull-page\) \{ max-width:none; \}/)
  assert.doesNotMatch(CSS, /\.co-root:has\(\.co-pull-page\) \.co-header/, 'the header never changes with the page: it is full width and left on every screen')
  assert.match(CSS, /\.co-pr-detail-body:not\(\[data-tab="files"\]\) > \* \{ max-width:var\(--co-read-width\); \}/)
  assert.match(CSS, /\.co-projects-view \{ width:100%; max-width:1400px; margin:0;/, 'the lists keep their own column, from the same left edge as the PR page')
  assert.match(CSS, /\.co-pr-detail \{ --co-read-width:960px; \}/, 'the reading tabs share the lists\' column width')
})
for (const items of [[], [{ __typename: 'Issue', number: 2, title: 'Usable issue', url: 'https://github.com/team/repo/issues/2', repository: { nameWithOwner: 'team/repo' }, relationships: ['May close'] }]]) {
  test(`partial related context warns and retries with ${items.length} usable items`, async t => {
    const html = await render(t, 'PullRequestDetail', {
      pr: { number: 7, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/7' },
      cacheStore: { entries: {
        'description:1': { data: { body: 'Description' }, loading: false },
        'activity:1': { data: { items: [] }, loading: false },
        'threads:': { data: { threads: [] }, loading: false },
        related: { data: { items, errors: ['Cross-references are unavailable.'] }, loading: false },
      } },
    })
    if (!html) return
    assert.match(html, /Cross-references are unavailable\./)
    assert.match(html, /role="alert"/)
    assert.match(html, />Retry<\/button>/)
    assert.match(html, /View on GitHub/)
    if (items.length) {
      // A boxed row with the issue icon, the title leading, and the reference line under it.
      assert.match(html, /class="co-related-row"/)
      assert.match(html, /co-related-icon is-issue/)
      assert.match(html, /<strong>Usable issue<\/strong>/)
      assert.match(html, /Issue team\/repo#2 · May close/)
    }
    else assert.doesNotMatch(html, /Related issues &amp; PRs/)
  })
}
test('check outcomes stay written and partial source absence never claims success', async t => {
  const html = await render(t, 'PullChecks', { data: { head: 'a'.repeat(40), page: 2, groups: [{ name: 'Check runs', total: 102, hasMore: false, items: [{ id: 1, name: 'Unit tests', status: 'completed', conclusion: 'failure', details_url: 'javascript:alert(1)' }, { id: 2, name: 'Build', status: 'queued' }] }] } })
  if (!html) return
  assert.match(html, /Unit tests/)
  assert.match(html, /<b>Failed<\/b>/)
  assert.match(html, /<b>Queued<\/b>/)
  assert.match(html.replace(/<!-- -->/g, ''), /Page 2/)
  assert.doesNotMatch(html, /href="javascript:/)
  assert.doesNotMatch(html, /<a /, 'a check whose link is not safe has no link')
})

test('a read that found no checks says so, and one that could not read them never says there were none', async t => {
  const none = await render(t, 'PullChecks', { data: { head: 'a'.repeat(40), page: 1, groups: [{ name: 'Check runs', total: 0, hasMore: false, items: [] }, { name: 'Commit statuses', total: 0, hasMore: false, items: [] }], errors: [] } })
  if (!none) return
  assert.match(none, /No checks reported for this version/)
  assert.doesNotMatch(none, /co-check-ring|co-pr-filters/, 'nothing to draw or filter')
  assert.doesNotMatch(none, />0</, 'a count of nothing is never printed as a bare 0')
  const failed = await render(t, 'PullChecks', { data: { head: 'a'.repeat(40), page: 1, groups: [], errors: ['Check runs: Could not load this information from GitHub (HTTP 503). Try again.'] } })
  assert.match(failed, /Checks could not be read/)
  assert.doesNotMatch(failed, /No checks reported/)
})

test('the Checks tab leads with a summary and Check again, then the chips, then the checks by what needs the owner', async t => {
  const at = minutes => new Date(Date.now() - minutes * 60000).toISOString()
  const run = (id, name, extra = {}) => ({ id, name, status: 'completed', conclusion: 'success', started_at: at(12), completed_at: new Date(Date.parse(at(12)) + 363000).toISOString(), details_url: 'https://github.com/team/repo/actions/runs/9/job/' + id, ...extra })
  const passed = Array.from({ length: 8 }, (_, index) => run(10 + index, 'backend-tests (' + (index + 1) + ')'))
  const items = [...passed, run(30, 'e2e', { conclusion: 'skipped' }), run(40, 'upgrade-path', { status: 'in_progress', conclusion: null, completed_at: null, started_at: at(4) })]
  const data = { head: 'a1b2c3d4e5'.repeat(4), page: 1, readAt: at(1), groups: [{ name: 'Check runs', total: items.length, hasMore: false, items },
    { name: 'Commit statuses', total: 1, hasMore: false, items: [{ id: 60, context: 'ci/package', state: 'pending', created_at: at(10), updated_at: at(9), target_url: 'https://ci.example/package/60' }] }], errors: [] }
  const html = await render(t, 'PullChecks', { data, onCheckAgain: () => {} })
  if (!html) return
  assert.match(html, /<strong>2 running · 8 passed · 1 skipped<\/strong>/)
  assert.match(html, /For commit <code>a1b2c3d<\/code> · <time[^>]*><span class="co-time-long">1 min ago/)
  assert.match(html, /aria-label="9 of 11 checks passed or skipped"/, 'the ring says it as the tab badge does')
  assert.ok(html.indexOf('co-checks-summary') < html.indexOf('co-pr-filters') && html.indexOf('co-pr-filters') < html.indexOf('co-check-group'), 'summary, then the chips, the checks')
  assert.match(html, /<\/svg>.*Check again<\/button>/, 'Check again is in the summary')
  const chips = [...html.matchAll(/<button type="button"( class="is-empty")? aria-pressed="(\w+)">(\w+)<span class="co-pr-filter-count">(\d+)/g)].map(match => [match[3], match[4], !!match[1], match[2]])
  assert.deepEqual(chips, [['All', '11', false, 'true'], ['Failing', '0', true, 'false'], ['Running', '2', false, 'false'], ['Passed', '8', false, 'false'], ['Skipped', '1', false, 'false']], 'a state with no checks steps back')
  assert.deepEqual([...html.matchAll(/<section class="co-check-group is-(\w+)"/g)].map(match => match[1]), ['running', 'passed', 'skipped'], 'running first, then passed, then skipped; no failing group when nothing fails')
  assert.equal((html.match(/class="co-check is-passed"/g) || []).length, 3, 'eight passed checks show three and fold the rest')
  assert.match(html, /aria-expanded="false">Show 5 more</)
  assert.match(html, /<b><span class="co-shine"[^>]*>Running<\/span><\/b><span class="co-check-time"><time[^>]*>started 4 minutes ago/, 'a running check shines and says when it started')
  assert.match(html, /<b>Passed<\/b><span class="co-check-time">6m 03s<\/span>/, 'a finished one says how long it took')
  assert.match(html, /<b>Skipped<\/b><\/span>/, 'a skipped check has no time')
  assert.match(html, /<span class="co-check-name">ci\/package<\/span><span class="co-check-meta"><b>Pending<\/b><\/span>/, 'a commit status is a row like the others, and one still pending reads Pending')
  assert.match(html, /aria-label="View on GitHub: upgrade-path" data-tip="View on GitHub"/, 'the GitHub icon names itself, and the tooltip says the same')
  assert.doesNotMatch(html, />View on GitHub</, 'no row spends a line on the words')
})

test('a failed check shows why: failed step names and annotations as text, with View on GitHub as the way to the log', async t => {
  const why = { steps: ['Run unit tests', 'Upload <b>report</b>'], annotations: [{ where: 'test/a.test.mjs:12', text: 'not ok 412 - desk counts a ready PR once' }] }
  const html = await render(t, 'PullChecks', { data: { head: 'a'.repeat(40), page: 1, groups: [{ name: 'Check runs', total: 2, hasMore: false, items: [
    { id: 1, name: 'Unit tests', status: 'completed', conclusion: 'failure', details_url: 'https://github.com/team/repo/actions/runs/9/job/1', why },
    { id: 2, name: 'Lint', status: 'completed', conclusion: 'failure', details_url: 'https://github.com/team/repo/actions/runs/9/job/2' }] }] } })
  if (!html) return
  assert.match(html, /Failed steps: <code>Run unit tests<\/code><code>Upload &lt;b&gt;report&lt;\/b&gt;<\/code>/)
  assert.match(html, /<code>test\/a\.test\.mjs:12<\/code> not ok 412 - desk counts a ready PR once/)
  assert.equal((html.match(/co-check-why/g) || []).length, 1, 'a failed check with no readable reason shows no empty box')
  assert.equal((html.match(/aria-label="View on GitHub: (Unit tests|Lint)"/g) || []).length, 2, 'every check keeps its link out')
  assert.doesNotMatch(html, /View result/)
})

test('inline review UI distinguishes resolution, old lines, outdated location and truncated replies', async t => {
  const html = await render(t, 'PullThreads', { data: { threads: [
    { id: 't1', path: 'src/file.js', line: 17, startLine: 15, diffSide: 'LEFT', isResolved: true, isOutdated: true, comments: { nodes: [{ id: 'c1', body: 'Please test this', author: { login: 'reviewer' }, url: 'https://github.com/team/repo/pull/7#discussion_r1' }], totalCount: 60, pageInfo: { hasNextPage: true } } },
    { id: 't2', path: 'other.js', originalLine: 9, comments: null },
    { id: 't3', path: 'mixed.js', startLine: 4, startDiffSide: 'LEFT', line: 6, diffSide: 'RIGHT', isResolved: false, comments: { nodes: [] } },
    { id: 't4', path: 'whole-file.js', subjectType: 'FILE', isResolved: false, comments: { nodes: [] } },
  ] } })
  if (!html) return
  assert.match(html, /old line 15–17/)
  assert.match(html, /Resolved/)
  assert.match(html, /Outdated location/)
  assert.match(html, /original line 9/)
  assert.match(html, /Resolution unknown/)
  assert.match(html, /Unresolved/)
  assert.match(html, /old line 4 → new line 6/)
  assert.match(html, /file discussion/)
  assert.match(html, /First 50 of 60 comments/)
  assert.match(html, /Thread comments are unavailable/)
  assert.match(html, /Please test this/)
})
test('related links distinguish issue/PR and disclose bounded reference scope', async t => {
  const html = await render(t, 'PullRelated', { data: { truncated: true, items: [
    { __typename: 'Issue', number: 2, title: 'Issue title', url: 'https://github.com/team/repo/issues/2', repository: { nameWithOwner: 'team/repo' }, relationships: ['May close'] },
    { __typename: 'PullRequest', number: 3, title: 'PR title', url: 'https://github.com/team/repo/pull/3', repository: { nameWithOwner: 'team/repo' }, relationships: ['Mentions this PR'] },
  ] } })
  if (!html) return
  assert.match(html, /Issue team\/repo#2/)
  assert.match(html, /PR team\/repo#3/)
  assert.match(html, /first 50 cross-reference events/)
})
test('PR files use canonical rendered diff, preserve LOC totals and missing patch limitations', async t => {
  const html = await render(t, 'PullFiles', { data: { page: 3, totals: { files: 204, additions: 600, deletions: 220 }, files: [
    { filename: 'file.js', status: 'modified', additions: 1, deletions: 1, patch: '@@ -1 +1 @@\n-old\n+new' },
    { filename: 'binary.png', status: 'added', additions: 0, deletions: 0 },
  ] } })
  if (!html) return
  assert.match(html.replace(/<!-- -->/g, ''), /204 files<\/strong><b class="co-file-add">\+600<\/b><b class="co-file-del">−220<\/b><span>Page 3<\/span>/)
  assert.match(html, /diff-view__line--add/)
  assert.match(html, /Diff for file.js/)
  assert.match(html, /binary or too large/)
})

for (const [additions, deletions, expected] of [
  [2, null, '1 file+2'], [null, 3, '1 file−3'], [null, null, '1 file'], [0, 0, '1 file+0−0'],
]) {
  test(`file summary preserves unknown counts (${additions}, ${deletions})`, async t => {
    const html = await render(t, 'PullFiles', { data: { totals: { files: 1, additions, deletions }, files: [] } })
    if (!html) return
    assert.equal(/<p class="co-files-total">(.*?)<\/p>/.exec(html)[1].replace(/<[^>]+>/g, ''), expected, 'a count GitHub did not give is left out, never guessed')
  })
}

const loadedConversation = (items = []) => ({ entries: {
  'description:1': { data: { body: 'Body' }, loading: false },
  'activity:1': { data: { items }, loading: false },
  'threads:': { data: { threads: [] }, loading: false },
  related: { data: { items: [] }, loading: false },
} })

// The page's one status box: its words, and whether it offers to go and read the comment.
// The Assign dropdown stands in as text: what it holds is tested on its own (desk-view, people-and-pictures and the browser suite).
const assignMenu = ([pull], { disabled }) => `[Assign ${pull.number}${disabled ? ' off' : ''}]`
const statusBox = html => { const box = html.match(/<section class="co-next-step"[\s\S]*?<\/section>/)?.[0] || ''; return { text: box.replace(/<button[\s\S]*?<\/button>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(' .', '.').trim(), reads: box.includes('Read review') } }

test('the description starts unfolded and unanswered feedback stays visible in the status box, its review id copyable from the review itself', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const requested = [{ kind: 'review', id: 777, state: 'CHANGES_REQUESTED', user: { login: 'miljanm' }, date: '2026-11-01T10:00:00Z', body: 'Please fix' }]
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(requested),
    record: { attention: { type: 'changes_requested', url: 'https://github.com/team/repo/pull/9#pullrequestreview-777' } } })
  if (!html) return
  assert.ok(html.indexOf('co-gh-description') > html.indexOf('data-tab="conversation"') && html.indexOf('co-gh-description') < html.indexOf('data-comment='), 'the description is the first box of the conversation')
  assert.deepEqual(statusBox(html), { text: 'Changes were requested', reads: true })
  assert.match(html, /data-comment="777" tabindex="-1"/, 'Read review has a place to go')
  assert.match(html, /Copy review id 777/)
})

test('an approving review or a recorded all-clear is good news, not something to read', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const approving = [{ kind: 'review', id: 555, state: 'APPROVED', user: { login: 'irfan' }, date: '2026-11-01T10:00:00Z', body: 'LGTM' }]
  const viaReview = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(approving),
    record: { attention: { type: 'github_activity', url: 'https://github.com/team/repo/pull/9#pullrequestreview-555' } } })
  if (!viaReview) return
  assert.deepEqual(statusBox(viaReview), { text: 'The review found no blocking problems', reads: false })
  assert.match(viaReview, /Copy review id 555/)
  const viaRun = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(),
    record: { attention: { type: 'github_activity', url: 'https://github.com/team/repo/pull/9#pullrequestreview-888' } },
    status: { item: { state: 'all_clear', public_review: { state: 'posted', url: 'https://github.com/team/repo/pull/9#pullrequestreview-888' } } } })
  assert.deepEqual(statusBox(viaRun), { text: 'The review found no blocking problems', reads: false })
})

test('an all-clear run speaks only for the review it posted, never for a later comment', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const run = { item: { state: 'all_clear', public_review: { state: 'posted', url: 'https://github.com/team/repo/pull/9#pullrequestreview-888' } } }
  const later = [{ kind: 'comment', id: 999, user: { login: 'irfan' }, date: '2026-11-02T10:00:00Z', body: 'There is still a bug in the diff view.' }]
  const afterwards = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(later), status: run,
    record: { attention: { type: 'github_activity', url: 'https://github.com/team/repo/pull/9#issuecomment-999' } } })
  if (!afterwards) return
  assert.deepEqual(statusBox(afterwards), { text: 'New feedback', reads: true })
  // An all-clear run that posted nothing public cannot vouch for a GitHub event either.
  const unposted = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), status: { item: { state: 'all_clear', public_review: null } },
    record: { attention: { type: 'github_activity', url: 'https://github.com/team/repo/pull/9#pullrequestreview-888' } } })
  assert.equal(statusBox(unposted).text, 'New feedback')
})

test('the head of a page is the PR as it is now, though its comments are still those of the version before, and the actions wait for them', async t => {
  const pr = { ...authored([]), title: 'Old title', updatedAt: '2026-11-02T08:00:00Z' }
  const kept = await keptPage(pr, loadedConversation([{ kind: 'comment', id: 1, user: { login: 'dana' }, date: '2026-11-01T10:00:00Z', body: 'The comment read before' }]).entries)
  const show = now => render(t, 'PullRequestDetail', { pr: now, cacheStore: kept, canAssign: true, assignMenu, readOnly: now.state !== 'OPEN', review: { standing: standingFor({ pr: now, login: 'me' }) } })
  const still = await show(pr)
  if (!still) return
  assert.match(still, /The comment read before/)
  assert.doesNotMatch(still, /co-part-updating/)
  assert.match(still, /\[Assign 9\]/)
  // The same version in another object (an action the app showed at once), then the version GitHub gave it: the head stays with the newest.
  for (const now of [{ ...pr, state: 'MERGED', title: 'New title' }, { ...pr, state: 'MERGED', title: 'New title', updatedAt: '2026-11-02T09:00:00Z' }]) {
    const html = await show(now)
    assert.match(html, /New title <span class="co-pr-title-num">/)
    assert.match(html, /Merged/)
    assert.doesNotMatch(html, /Choose an action for PR 9|\[Assign/, 'read-only as the PR is')
    assert.match(html, /The comment read before/, 'the comments stay until the new ones are in')
    assert.equal(/co-part-updating is-now/.test(html), now.updatedAt !== pr.updatedAt, 'and say so when the PR has moved on from them')
  }
  const pushed = await show({ ...pr, headRefOid: 'c'.repeat(40), updatedAt: '2026-11-02T09:00:00Z' })
  assert.match(pushed, /New version\. Updating…/)
  assert.match(pushed, /\[Assign 9 off\]/)
  assert.match(pushed, /disabled=""[^>]*aria-haspopup="menu"|aria-haspopup="menu"[^>]*disabled=""/)
})

test('a PR without your tracked record, or with answered feedback, has nothing to say about feedback', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const bare = await render(t, 'PullRequestDetail', { pr })
  if (!bare) return
  assert.equal(statusBox(bare).text, '')
  const answered = await render(t, 'PullRequestDetail', { pr, record: { attention: null } })
  assert.equal(statusBox(answered).text, '')
})

test('comments carry their verdict color, a clock time, a Show more clamp, and no View link', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: { entries: {
    'description:1': { data: { body: 'Body' }, loading: false },
    'activity:1': { data: { items: [
      { kind: 'review', id: 1, state: 'CHANGES_REQUESTED', user: { login: 'miljanm' }, date: '2026-10-30T21:40:00Z', body: 'Please fix', html_url: 'https://github.com/x' },
      { kind: 'review', id: 2, state: 'APPROVED', user: { login: 'irfan' }, date: '2026-10-30T22:05:00Z', body: 'LGTM', html_url: 'https://github.com/y' },
      { kind: 'comment', id: 3, user: { login: 'armin' }, date: '2026-10-31T08:15:00Z', body: 'Note', html_url: 'https://github.com/z' },
    ] }, loading: false },
    'threads:': { data: { threads: [] }, loading: false },
    related: { data: { items: [] }, loading: false },
  } } })
  if (!html) return
  assert.match(html, /co-gh-comment is-changes/)
  assert.match(html, /co-gh-comment is-approved/)
  assert.match(html, /class="co-gh-comment"[\s\S]*?armin/) // plain comment keeps the quiet border
  assert.match(html, /<time dateTime="2026-10-30T21:40:00Z" title="[^"]*21:40[^"]*">/) // how long ago, the exact time in its tooltip
  assert.doesNotMatch(html, />View<\/a>/)
  assert.match(html, /co-comment-body/)
  assert.match(html, /class="co-desc-body/)
  // Every comment header carries its copyable id after the time.
  assert.match(html, /Copy review id 1/)
  assert.match(html, /Copy comment id 3/)
})

test('a fresh read shows a skeleton, never a Loading sentence', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const html = await render(t, 'PullRequestDetail', { pr })
  if (!html) return
  // The page itself is there at once, from what the list knows; one skeleton stands in for the open tab's text.
  assert.match(html, /class="co-skel" role="status"><span class="co-visually-hidden">Loading the conversation<\/span>/)
  assert.doesNotMatch(html, /Loading comments…|Loading description…/)
  for (const part of ['co-pr-state', 'co-pr-detail-actions', 'co-gh-description', 'co-detail-tabs']) assert.ok(html.includes(part), part)
  assert.equal((html.slice(html.indexOf('co-pr-detail-body')).match(/class="co-skel"/g) || []).length, 1)
})

test('more than four comments fold to the first four, Show all reveals the rest in order', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const items = [1, 2, 3, 4, 5, 6].map(n => ({ kind: 'comment', id: n, user: { login: `user${n}` }, date: `2026-10-0${n}T10:00:00Z`, body: `Comment ${n}` }))
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(items) })
  if (!html) return
  assert.match(html, /Show all 6 comments/)
  assert.match(html, /user1\b/)
  assert.match(html, /user4\b/)
  assert.doesNotMatch(html, /user5\b|user6\b/) // the later ones wait behind Show all
  const few = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(items.slice(0, 4)) })
  assert.doesNotMatch(few, /Show all|co-comments-toggle/)
})

test('tabs carry GitHub-style count pills: comments, files and a checks dot; the size is on the facts line', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', headRefName: 'fix/thing', url: 'https://github.com/team/repo/pull/9', changedFiles: 11, additions: 637, deletions: 45, comments: { totalCount: 2 },
    commits: { nodes: [{ commit: { statusCheckRollup: { state: 'FAILURE', contexts: { totalCount: 42, checkRunCountsByState: [{ state: 'SUCCESS', count: 38 }, { state: 'FAILURE', count: 4 }], statusContextCountsByState: [] } } } }] } }
  const items = [1, 2, 3, 4].map(n => ({ kind: 'comment', id: n, user: { login: `u${n}` }, date: `2026-10-0${n}T10:00:00Z`, body: `C${n}` }))
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(items) })
  if (!html) return
  assert.match(html, /Conversation<\/span><span class="co-tab-count">4<\/span>/)
  assert.match(html, /Files changed<\/span><span class="co-tab-count">11<\/span>/)
  assert.match(html, /co-tab-dot is-failure/)
  // Passed over total stays readable beside the dot.
  assert.match(html, /Checks<\/span><span[^>]*class="co-tab-dot is-failure"[^>]*><\/span><span class="co-tab-count">4<span class="co-tab-more"> failing<\/span><\/span>/)
  // The size is in the facts line under the title, exact, and leads to the files; the tabs carry no diff stats.
  const tabs = html.slice(html.indexOf('co-detail-tabs'))
  assert.doesNotMatch(tabs.slice(0, tabs.indexOf('</nav>')), /co-change-total/)
  assert.match(html, /co-gh-pr-sub[\s\S]*<button type="button" class="co-size-link" aria-label="637 lines added, 45 removed\. See the files"><span class="co-change-total"[^>]*><b>\+637<\/b><em>−45<\/em><\/span><span>11 files<\/span><\/button>/)
  const big = await render(t, 'PullRequestDetail', { pr: { ...pr, additions: 12345, deletions: 0, changedFiles: 1 }, cacheStore: loadedConversation(items) })
  assert.match(big, /<b>\+12,345<\/b><em>−0<\/em><\/span><span>1 file<\/span>/, 'the page has the exact number')
})

test('several chats share one Chats button whatever their kind, one chat stays a plain button', async t => {
  const pr = { number: 9, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/9' }
  const three = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), provenance: [
    { chat_id: 'c1', role: 'source', title: 'Build the thing' },
    { chat_id: 'c2', role: 'source', title: 'Fix the thing' },
    { chat_id: 'c3', role: 'review', title: 'Review it' },
  ] })
  if (!three) return
  assert.equal(three.match(/co-gh-chat-link/g).length, 1, 'three chats of two kinds are one button, never one per kind')
  assert.match(three, /aria-haspopup="menu" aria-expanded="false" aria-label="Chats 3"/)
  assert.doesNotMatch(three, /Build the thing|Where it started/) // the list opens on demand, closed by default
  const one = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), provenance: [{ chat_id: 'c1', role: 'source', title: 'Build the thing' }] })
  assert.match(one, /aria-label="Open chat" data-tip="Open chat · Build the thing"/, 'a PR with one chat says Open chat, then that chat\'s title')
  const plain = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), provenance: [{ chat_id: 'c1', role: 'source', title: 'Source conversation' }] })
  assert.match(plain, /aria-label="Open chat" data-tip="Open chat"/, 'a stand-in role title is not repeated in the tooltip')
  assert.doesNotMatch(one, /aria-haspopup="menu" aria-expanded="false" aria-label="Chats/)
})

test('files read as one line each, coloured by change, and filter once the list is long', async t => {
  const file = (name, extra = {}) => ({ filename: name, status: 'modified', additions: 4, deletions: 1, patch: '@@ -1 +1 @@\n-a\n+b', ...extra })
  const few = await render(t, 'PullFiles', { data: { totals: { files: 2, additions: 8, deletions: 2 }, files: [file('a.js'), file('b.js', { status: 'added' })] } })
  if (!few) return
  assert.match(few, /<span class="co-file-name"><strong>a\.js<\/strong><\/span><span class="co-file-stat"><b class="co-file-add">\+4<\/b><b class="co-file-del">−1<\/b>/)
  // A plain modified file needs no status; an added one says so.
  assert.equal((few.match(/co-file-status/g) || []).length, 1)
  assert.match(few, /co-file-status">new</)
  assert.doesNotMatch(few, /Filter files by name/)
  const many = await render(t, 'PullFiles', { data: { totals: { files: 12, additions: 48, deletions: 12 }, files: Array.from({ length: 12 }, (_, index) => file(`f${index}.js`)) } })
  assert.match(many, /aria-label="Filter files by name"/)
  assert.match(many, />Expand all</)
})

test('a changed file is its folder and its name, what happened to it in a word, and a zero count that steps back', async t => {
  const file = (filename, status, additions, deletions, extra = {}) => ({ filename, status, additions, deletions, patch: '@@ -1 +1 @@\n-a\n+b', ...extra })
  const html = await render(t, 'PullFiles', { data: { totals: { files: 3, additions: 120, deletions: 9 }, files: [
    file('ui/diff/DiffView.jsx', 'added', 114, 0), file('old.css', 'removed', 0, 9), file('ui/new.js', 'renamed', 6, 0, { previous_filename: 'ui/before.js' }),
  ] } })
  if (!html) return
  assert.match(html, /<span class="co-file-name"><span>ui\/diff\/<\/span><strong>DiffView\.jsx<\/strong><\/span>/)
  assert.match(html, /<span class="co-file-name"><strong>old\.css<\/strong><\/span>/, 'a file at the top has no folder')
  assert.deepEqual([...html.matchAll(/co-file-status">([^<]+)</g)].map(match => match[1]), ['new', 'deleted', 'renamed'])
  assert.match(html, /<b class="co-file-add">\+114<\/b><b class="is-none">−0<\/b>/)
  assert.match(html, /Previously ui\/before\.js/)
  assert.doesNotMatch(html, /<details[^>]* open/, 'the files arrive closed')
  assert.match(html, /aria-expanded="false">Expand all</)
})

test('a page that keeps how a list was left gives back its open files and its filter, even on a list too short to offer one', async t => {
  const file = name => ({ filename: name, status: 'modified', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+b' })
  const data = { totals: { files: 3, additions: 3, deletions: 0 }, files: [file('ui/a.js'), file('ui/b.js'), file('test/a.js')] }
  const kept = await render(t, 'PullFiles', { data, look: { filter: 'UI/', open: { 'ui/b.js': true } } })
  if (!kept) return
  assert.deepEqual([...kept.matchAll(/<details class="co-file-disclosure"( open="")?>.*?<strong>(.*?)</g)].map(match => [match[2], !!match[1]]), [['a.js', false], ['b.js', true]])
  assert.match(kept, /type="search"[^>]*value="UI\/"/, 'a filter that hides files is always in sight')
  // Every file that is shown is open, so the one button closes them; the hidden one does not count.
  assert.match(await render(t, 'PullFiles', { data, look: { filter: 'ui/', open: { 'ui/a.js': true, 'ui/b.js': true } } }), /aria-expanded="true">Collapse all</)
  // A short commit arrives open, and a file the reader closed there stays closed.
  const commit = await render(t, 'PullFiles', { data, startOpen: true, look: { filter: '', open: { 'ui/a.js': false } } })
  assert.equal((commit.match(/<details[^>]* open=""/g) || []).length, 2)
})

test('the secondary PR actions are icon buttons that keep a name for screen readers and show it in a tooltip', async t => {
  const html = await render(t, 'PullRequestDetail', { pr: { number: 7, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/7' } })
  if (!html) return
  assert.match(html, /aria-label="View on GitHub: PR 7" data-tip="View on GitHub"/)
  const css = (await import('node:fs')).readFileSync(new URL('../workspace-theme.js', import.meta.url), 'utf8')
  assert.match(css, /\.co-pr-detail \.co-tab-more \{ display:none/)
  // The checks dot says pass or fail on a phone; the passed/total pill needs room the Review tab uses.
  assert.doesNotMatch(css, /\.co-tab-dot \+ \.co-tab-count \{ display:none/, 'a phone keeps the Checks number beside its dot')
})

test('the Commits banner hands its Review again to the foot bar on a phone only when the next step is the same', async t => {
  const facts = { author: 'sam', head: 'h', lifecycle: 'open', checks: 'pass', mergeable: 'yes', permission: 'WRITE', reviews: [], openThreads: 0, myReview: null, job: null, result: null, outbox: null, readComplete: true, role: 'reviewer' }
  const commit = (id, title) => ({ oid: id.repeat(40), abbreviatedOid: id.repeat(7), url: 'https://github.com/team/repo/commit/' + id, messageHeadline: title, messageBody: '', committedDate: '2026-11-04T10:00:00Z', authors: { nodes: [{ name: 'sam', user: { login: 'sam' } }] }, statusCheckRollup: null })
  const entries = { 'description:1': { data: { body: 'B' }, loading: false }, 'activity:1': { data: { items: [] }, loading: false }, 'threads:': { data: { threads: [] }, loading: false }, related: { data: { items: [] }, loading: false }, 'commits:': { data: { commits: [commit('a', 'One'), commit('b', 'Two')], hasMore: false }, loading: false } }
  const props = standing => ({ pr: { number: 7, repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/7', commits: { totalCount: 2, nodes: [] } }, initialTab: 'commits', cacheStore: { entries }, capabilities: {}, review: { standing, earlier: { item: { head_sha: 'a'.repeat(40) } } } })
  const standing = await render(t, 'decide', { ...facts, myReview: { state: 'COMMENTED', commit: 'old' } })
  if (!standing) return
  const html = await render(t, 'PullRequestDetail', props(standing))
  assert.match(html, /co-commits-again is-pinned/, 'the foot bar offers Review again, so the banner copy hides on a phone')
  assert.match(html, /class="co-decision-bar"[^>]*>.*Review again/)
  const quiet = await render(t, 'PullRequestDetail', props(await render(t, 'decide', { ...facts, role: 'author', author: 'sam' })))
  assert.doesNotMatch(quiet, /co-commits-again is-pinned/)
})

test('your own PR page has a Request review button beside Actions, apart from the Assign icon, and theirs does not', async t => {
  const mine = { number: 7, state: 'OPEN', author: { login: 'me' }, repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main',
    url: 'https://github.com/team/repo/pull/7', latestOpinionatedReviews: { nodes: [] }, viewerLatestReview: null, reviewThreads: { nodes: [] }, commits: { nodes: [{ commit: { statusCheckRollup: null } }] } }
  const open = (pr, extra = {}) => render(t, 'PullRequestDetail', { pr, canAssign: true, assignMenu, onReview: () => {}, capabilities: { request_review_now: true },
    review: { standing: standingFor({ pr, login: 'me' }) }, ...extra })
  const html = await open(mine)
  if (!html) return
  const buttons = html.slice(html.indexOf('co-pr-detail-actions'))
  assert.match(buttons, /Choose an action for PR 7[\s\S]*class="co-btn co-request-review"[^>]*>[\s\S]*Request review<\/button>[\s\S]*\[Assign 7\]/, 'Actions, then Request review, then the Assign icon')
  assert.doesNotMatch(buttons.slice(0, buttons.indexOf('[Assign')), /co-btn-primary/, 'a plain button: the filled colour is the next step’s alone')
  assert.doesNotMatch(await open({ ...mine, reviewRequests: { totalCount: 1 } }), /co-request-review/, 'once someone is asked the button steps aside; Actions offers asking one more')
  assert.doesNotMatch(buttons, /aria-label="Request review"/, 'it is a labelled button, not a bare icon')
  assert.doesNotMatch(await open({ ...mine, author: { login: 'sam' } }), /Request review/, 'only the author asks')
  assert.doesNotMatch(await open(mine, { capabilities: {} }), /Request review/, 'a Möbius that cannot ask does not offer it')
  assert.doesNotMatch(await open(mine, { readOnly: true }), /Request review/)
  assert.match(await open({ ...mine, state: 'CLOSED' }), /<button class="co-btn co-request-review" disabled="" title="This PR is no longer open\."/, 'dimmed, with the reason, once the PR is closed')
})

// The card answers through the page's own handler, which reads the record again: a card that only called the platform kept the old record and came back.
const follow = async () => ({ ok: true })

test('a saved escalation shows on the PR page with its reason as plain text, and Continue following and Stop following, each saying what it does', async t => {
  const escalated = { id: 'rec-1', needs_attention: true, attention: { type: 'human_required', message: 'A reviewer raised a trade-off. <b>Decide</b> first.' } }
  const html = await render(t, 'PullEscalation', { record: escalated, onSetAutopilot: follow })
  if (!html) return
  assert.match(html, /aria-label="Autopilot stopped on this PR"/)
  assert.match(html, /<b>Autopilot stopped on this PR<\/b>/)
  assert.doesNotMatch(html, /Stopped [^<]*·/, 'no stopped-at time when the record has none')
  assert.match(html, /It needs a decision from you/)
  assert.match(html, /A reviewer raised a trade-off\. &lt;b&gt;Decide&lt;\/b&gt; first\./, 'the reason is text, never markup')
  assert.match(html, /<button type="button" class="co-btn co-btn-primary">Continue following<\/button><p class="co-escalation-help">Autopilot goes back to watching this PR as it is now\. It does not replay the old review\. If a problem is still there on the current commit, it starts a fresh round\.<\/p>/)
  assert.match(html, /<button type="button" class="co-btn">Stop following<\/button><p class="co-escalation-help">Autopilot leaves this PR alone until you switch following on again\.<\/p>/)
  assert.doesNotMatch(html, />Resume</)
  // Nothing to resume: no record, another kind of attention, an escalation already cleared, or a PR that is closed.
  for (const props of [{ record: undefined }, { record: { id: 'r', needs_attention: true, attention: { type: 'github_activity' } } },
    { record: { ...escalated, needs_attention: false } }, { record: escalated, readOnly: true }]) {
    assert.equal(await render(t, 'PullEscalation', { onSetAutopilot: follow, ...props }), '')
  }
  assert.equal(await render(t, 'PullEscalation', { record: escalated }), '', 'no card where the page cannot carry the answer')
})

test('a long hand-back note is in the page whole, never cut at a length, as text the clamp only hides from view', async t => {
  const note = Array.from({ length: 40 }, (_, index) => `Sentence ${index + 1} of a long hand-back note.`).join(' ') + ' The last word is decisive.'
  const html = await render(t, 'PullEscalation', { record: { id: 'rec-1', needs_attention: true, attention: { type: 'human_required', message: note } }, onSetAutopilot: follow })
  if (!html) return
  assert.ok(html.includes(note), 'every character of the note reaches the page')
  assert.match(html, /<p class="co-clamped-text co-escalation-reason">Sentence 1 /, 'plain text in a clamped paragraph')
  assert.doesNotMatch(html, /Show full message/, 'the control waits for a measurement that finds hidden text')
  assert.match(await render(t, 'PullEscalation', { record: { id: 'rec-1', needs_attention: true, attention: { type: 'human_required' } }, onSetAutopilot: follow }), /It did not say why\./)
})

test('the card says when autopilot stopped, from the time the platform recorded', async t => {
  const detected = new Date(Date.now() - 3 * 3600 * 1000).toISOString()
  const html = await render(t, 'PullEscalation', { record: { id: 'rec-1', needs_attention: true, attention: { type: 'human_required', message: 'Needs a call.', detected_at: detected } }, onSetAutopilot: follow })
  if (!html) return
  assert.match(html, /Stopped 3h ago · it needs a decision from you/)
})

test('a detail page for an escalated PR carries the escalation above its tabs', async t => {
  const html = await render(t, 'PullRequestDetail', {
    pr: { number: 7, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/7' },
    record: { id: 'rec-1', needs_attention: true, attention: { type: 'human_required', message: 'Needs a call.' } }, appId: 5, token: 'x', onSetAutopilot: follow,
    cacheStore: { entries: {
      'description:1': { data: { body: 'Description' }, loading: false },
      'activity:1': { data: { items: [] }, loading: false },
      'threads:': { data: { threads: [] }, loading: false },
      related: { data: { items: [] }, loading: false },
    } },
  })
  if (!html) return
  assert.ok(html.indexOf('Needs a call.') < html.indexOf('co-detail-tabs'), 'above the tabs')
  assert.match(html, />Continue following<\/button>/)
})

// The page shows the PR machine's live answer, so a saved "Changes requested" note that the sync has not cleared yet cannot contradict it.
const authored = (reviews, extra = {}) => ({ number: 9, state: 'OPEN', isDraft: false, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', mergeable: 'MERGEABLE',
  author: { login: 'me' }, repository: { nameWithOwner: 'team/repo', viewerPermission: 'WRITE' }, url: 'https://github.com/team/repo/pull/9',
  latestOpinionatedReviews: { nodes: reviews }, viewerLatestReview: null, reviewThreads: { nodes: [] },
  commits: { nodes: [{ commit: { statusCheckRollup: null } }] }, ...extra })
const opinion = (login, state, oid = 'a'.repeat(40)) => ({ state, author: { login, __typename: 'User' }, commit: { oid } })
const staleNote = { attention: { type: 'changes_requested', url: 'https://github.com/team/repo/pull/9#pullrequestreview-777' } }

test('a saved Changes requested note says nothing once the machine says the PR was approved', async t => {
  const pr = authored([opinion('dana', 'APPROVED')])
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), record: staleNote, review: { standing: standingFor({ pr, login: 'me' }) } })
  if (!html) return
  assert.deepEqual(statusBox(html), { text: 'Approved by dana, no checks', reads: false })
  assert.doesNotMatch(html, /is-blocker/)
  assert.match(html, /co-sticky-mark co-icon is-clear|co-icon co-sticky-mark is-clear/, 'the phone title bar follows the same flag')
})

test('a change request that still stands names who asked, once, and offers to read it', async t => {
  const pr = authored([opinion('dana', 'CHANGES_REQUESTED')])
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), record: staleNote, review: { standing: standingFor({ pr, login: 'me' }) } })
  if (!html) return
  assert.deepEqual(statusBox(html), { text: 'dana asked for changes', reads: true })
  assert.equal(html.match(/asked for changes</g).length, 1, 'no second box and no line under the comments')
})

test('a dismissed request leaves nothing to say, and unread reviews leave the saved note', async t => {
  const dismissed = authored([])
  const none = await render(t, 'PullRequestDetail', { pr: dismissed, cacheStore: loadedConversation(), record: staleNote, review: { standing: standingFor({ pr: dismissed, login: 'me' }) } })
  if (!none) return
  assert.equal(statusBox(none).text, '')
  const unread = authored(undefined, { latestOpinionatedReviews: null })
  const kept = await render(t, 'PullRequestDetail', { pr: unread, cacheStore: loadedConversation(), record: staleNote, review: { standing: standingFor({ pr: unread, login: 'me' }) } })
  assert.match(statusBox(kept).text, /^Couldn’t read .*Changes were requested$/)
})

test('an agent answering the feedback is said in the status box, with its conversation, even when that chat also wrote the PR', async t => {
  const pr = authored([opinion('dana', 'CHANGES_REQUESTED')])
  const respondChat = { repo: 'team/repo', number: 9, state: 'running', chat_id: 'source-and-respond' }
  const standing = standingFor({ pr, login: 'me', chats: [respondChat] })
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), record: staleNote, review: { standing, respondChat }, provenance: [{ role: 'source', chat_id: 'source-and-respond', title: 'Wrote it' }] })
  if (!html) return
  assert.equal(statusBox(html).text, 'An agent is working on it. dana asked for changes')
  assert.match(html, /class="co-next-chat">Open chat</)
})

test('a question of the agent is offered beside something more urgent, and nothing is offered twice', async t => {
  const pr = authored([opinion('dana', 'CHANGES_REQUESTED')], { mergeQueueEntry: { id: 'entry' } })
  const respondChat = { repo: 'team/repo', number: 9, state: 'needs_answer', chat_id: 'asks-you' }
  const show = shown => render(t, 'PullRequestDetail', { pr: shown, cacheStore: loadedConversation(), review: { standing: standingFor({ pr: shown, login: 'me', chats: [respondChat] }), respondChat } })
  const queued = await show(pr)
  if (!queued) return
  assert.equal(statusBox(queued).text, 'In the merge queue. dana also asked for changes. The agent has a question for you')
  assert.match(queued, /class="co-next-chat">Answer in chat</)
  const asks = await show(authored([opinion('dana', 'CHANGES_REQUESTED')]))
  assert.equal(statusBox(asks).text, 'The agent has a question for you')
  assert.doesNotMatch(asks, /class="co-next-chat">Answer in chat</, 'there it is the filled button')
})

test('the page says who opened it and when on its description, the day nowhere else, and nothing under the comments repeats where it stands', async t => {
  const pr = authored([], { createdAt: '2026-11-01T10:00:00Z', reviewDecision: 'REVIEW_REQUIRED' })
  const html = await render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), review: { standing: standingFor({ pr, login: 'me' }) } })
  if (!html) return
  assert.match(html, /<b>me<\/b> opened this <time[^>]*>/)
  assert.equal((html.match(/dateTime="2026-11-01T10:00:00Z"/g) || []).length, 1)
  assert.doesNotMatch(html, /Review required/)
})

test('a detail page hands the host’s capabilities to the escalation, so the hand-back asks its questions only where Möbius takes the picks', async t => {
  const shared = JSON.parse((await import('node:fs')).readFileSync(new URL('./fixtures/respond-choices.cases.json', import.meta.url), 'utf8'))
  const record = { id: 'rec-1', needs_attention: true, attention: { type: 'human_required', message: 'Two ways to fix it.', choices: shared.valid.slice(0, 1) } }
  const page = capabilities => render(t, 'PullRequestDetail', {
    pr: { number: 7, repository: { nameWithOwner: 'team/repo' }, headRefOid: 'a'.repeat(40), baseRefOid: 'b'.repeat(40), baseRefName: 'main', url: 'https://github.com/team/repo/pull/7' },
    record, appId: 5, token: 'x', capabilities, onSetAutopilot: follow,
    cacheStore: { entries: {
      'description:1': { data: { body: 'Description' }, loading: false },
      'activity:1': { data: { items: [] }, loading: false },
      'threads:': { data: { threads: [] }, loading: false },
      related: { data: { items: [] }, loading: false },
    } },
  })
  const asking = await page({ autopilot_choices: true })
  if (!asking) return
  assert.match(asking, />Continue with my choices<\/button>/)
  assert.match(asking, />Continue without choosing<\/button>/)
  assert.match(asking, />Stop following<\/button>/)
  const today = await page({})
  assert.match(today, />Continue following<\/button>/)
  assert.doesNotMatch(today, /Continue with my choices|type="radio"/)
})

test('the facts line of someone else\'s PR says GitHub\'s own verdict; on your own PR the machine\'s words do, and a closed PR says neither', async t => {
  const theirs = authored([opinion('lee', 'CHANGES_REQUESTED')], { author: { login: 'sam' }, reviewDecision: 'CHANGES_REQUESTED' })
  const state = pr => render(t, 'PullRequestDetail', { pr, cacheStore: loadedConversation(), review: { standing: standingFor({ pr, login: 'me' }) } }).then(html => html && [...html.matchAll(/<span class="co-pr-(?:state|stands|verdict)[^>]*>([\s\S]*?)<\/span>/g)].map(part => part[1].replace(/<[\s\S]*?>/g, '')).join(' · '))
  const said = await state(theirs)
  if (!said) return
  assert.equal(said, 'Open · Changes requested')
  assert.equal(await state({ ...theirs, reviewDecision: 'REVIEW_REQUIRED' }), 'Open', 'no verdict, no word')
  assert.doesNotMatch(await state(authored([], { reviewDecision: 'CHANGES_REQUESTED' })), /Changes requested/, 'GitHub\'s raw decision is not the verdict on your own PR')
  assert.equal(await state({ ...theirs, state: 'CLOSED' }), 'Closed')
})
