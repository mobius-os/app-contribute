// Same-origin fetch helpers for the platform's GitHub surface. The GitHub
// token never reaches this app: /api/github/* holds it server-side, and the
// manifest's github_access permission gates data/reviewed-submit calls, while
// github_connect separately gates credential status and mutation. Read helpers
// degrade to a quiet fallback
// so the feed still renders from the ledger when GitHub is unreachable; the
// connect helpers return the raw Response so the connection card can branch
// on res.ok and surface the server's error detail verbatim.

import { markCarriedApprovals } from './carried-approvals.js'
import { FAILING_CHECKS } from './collaboration.js'
import { REVIEW_FIELDS, completeReviewers } from './review-pages.js'
import { UNCONFIRMED_SUBMIT_CODES, uncertainPublication } from './domain.js'
import { toBase64 } from './image-source.js'

function authHeaders(token) {
  return { Authorization: 'Bearer ' + token }
}

// Background reads must never hold the interface in "checking" forever when
// the platform restarts mid-request. Public mutation calls deliberately do NOT
// use this helper: aborting a Send client-side could hide a successful upstream
// action and invite an unsafe retry.
async function fetchRead(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function responseDetail(response, fallback) {
  const body = await response.json().catch(() => ({}))
  if (typeof body?.detail === 'string' && body.detail.trim()) {
    return body.detail.trim()
  }
  if (typeof body?.detail?.message === 'string' && body.detail.message.trim()) {
    return body.detail.message.trim()
  }
  return fallback
}

// Answers that say a publication may already be public. They are never a
// refusal: the attempt keeps its signed receipt, the record stays locked, and
// only a read-only observation settles it (observeContributionPublication).
// Certainty comes from structure, never from wording: an unconfirmed code, a
// returned record the platform left possibly public (a 409 after the branch
// push), or any 5xx that does not certify a definite refusal.
const DEFINITE_5XX_CODES = new Set(['publication_failed'])
function unconfirmedCode(status, detail) {
  const fields = detail && typeof detail === 'object' ? detail : {}
  const code = String(fields.code || '')
  if (UNCONFIRMED_SUBMIT_CODES.has(code)) return code
  if ([fields.record, ...(Array.isArray(fields.records) ? fields.records : [])].some(uncertainPublication)) return code || 'possibly_public'
  if (status >= 500 && !DEFINITE_5XX_CODES.has(code) && fields.not_attempted !== true) return code || 'server_error'
  return ''
}
const unconfirmed = (status, code, message) => ({
  uncertain: true,
  error: message || 'GitHub hasn’t confirmed the result yet. Checking it now…',
  failure: { owner: 'automatic', status, code },
})

// Read-only settlement of one uncertain personal publication (mobius #2083,
// #2084). The server reads GitHub against the record's signed attempt receipt
// and saves only an exact outcome; it never pushes, opens or retries. The
// answer is one of:
//   settled      — the exact effect is saved; `record` is the settled record
//   pending      — the exact branch is published, its PR is not confirmed yet
//   unavailable  — nothing could be confirmed; the attempt stays locked
//   changed      — GitHub or the record no longer matches the signed attempt
//   not_eligible — not ours to observe (Autopilot recovers its own update)
// and two that are this client's own:
//   unsupported  — this Möbius has no observe route (an older host)
//   transport    — no answer reached us; try again later with backoff
// A missing answer, a 404 or a timeout never means that nothing was sent.
// The timeout covers the whole answer, body included, so a stalled body
// cannot hold the shared observer.
export const OBSERVE_OUTCOMES = Object.freeze(['settled', 'pending', 'unavailable', 'changed', 'not_eligible'])
export async function observeContributionPublication({ appId, token, recordId, timeoutMs = 30000 }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let r, body
  try {
    r = await fetch(
      '/api/github/contributions/' + encodeURIComponent(appId) + '/' + encodeURIComponent(recordId) + '/observe',
      { method: 'POST', headers: { ...authHeaders(token), 'Content-Type': 'application/json' }, body: '{}', signal: controller.signal },
    )
    body = await r.json().catch(error => { if (controller.signal.aborted) throw error; return null })
  } catch {
    return { outcome: 'transport' }
  } finally {
    clearTimeout(timer)
  }
  // An older host has no such route: the framework's own 404 or a 405. A 404
  // about the record or app is only no answer.
  if (r.status === 405 || r.status === 404 && body?.detail === 'Not Found') return { outcome: 'unsupported' }
  if (!r.ok || !OBSERVE_OUTCOMES.includes(body?.outcome)) return { outcome: 'transport', status: r.status }
  const record = Array.isArray(body.records) && body.records[0]?.id === recordId ? body.records[0] : null
  // A settlement without its record is not one we can show; ask again.
  if (body.outcome === 'settled' && !record) return { outcome: 'transport', status: r.status }
  return { outcome: body.outcome, record, message: typeof body.message === 'string' ? body.message : '', effect: typeof body.effect === 'string' ? body.effect : '' }
}

// The instance GitHub account, owned by Möbius Settings. Contribute needs only
// whether it is connected, as whom, and whether review follow-up is available.
export async function fetchGithubStatus(token) {
  try {
    const r = await fetchRead('/api/github/status', { headers: authHeaders(token) })
    if (!r.ok) {
      return {
        state: 'unknown',
        message: await responseDetail(r, `Could not check GitHub connection (HTTP ${r.status}).`),
      }
    }
    const s = await r.json()
    return {
      state: s.connected ? 'connected' : 'disconnected',
      login: s.login || '',
      autopilotAvailable: s.autopilot_available === true,
      // The server binds a Send to the exact record the owner confirmed.
      frozenBinding: Array.isArray(s.frozen_publication_binding?.record_fields),
    }
  } catch (error) {
    // Network failure (offline, backend restarting) — not a platform verdict.
    return {
      state: 'unknown',
      message: error?.name === 'AbortError'
        ? 'The GitHub connection check timed out.'
        : 'Could not reach the GitHub connection service.',
    }
  }
}

// Fetch-free local Git metadata for the Projects view. The endpoint returns
// refs, ancestry/diff magnitudes, working-tree counts, and bounded path names,
// plus which local paths moved since each active proposal's recorded source.
export async function fetchSourceStatus(token, since = []) {
  const query = new URLSearchParams()
  for (const sha of since) query.append('since', sha)
  const suffix = since.length ? '?' + query.toString() : ''
  try {
    const r = await fetchRead('/api/github/source-status' + suffix, {
      headers: authHeaders(token),
    })
    if (!r.ok) {
      return {
        ok: false,
        unsupported: r.status === 404,
        status: r.status,
      }
    }
    const body = await r.json()
    return { ok: true, data: body }
  } catch {
    return { ok: false, offline: true, status: 0 }
  }
}

// Source contents remain behind an explicit, project-bound read. The caller
// supplies only the opaque project key + endpoint commits it already inspected;
// the platform chooses the repository/ref and caps the returned unified patch.
export async function fetchSourceDiff(token, project) {
  if (!project?.key || !project?.head_sha) {
    return { ok: false, status: 422 }
  }
  const query = new URLSearchParams({
    project: project.key,
    head: project.head_sha,
  })
  const comparison = project.comparison_sha || project.base_sha
  if (comparison) query.set('comparison', comparison)
  try {
    const response = await fetchRead('/api/github/source-diff?' + query, {
      headers: authHeaders(token),
    })
    if (!response.ok) {
      return {
        ok: false,
        stale: response.status === 409,
        unsupported: response.status === 404,
        status: response.status,
      }
    }
    return { ok: true, data: await response.json() }
  } catch {
    return { ok: false, offline: true, status: 0 }
  }
}

// Read-only local validation for every prepared review. This catches branch,
// worktree, and stored-diff drift before the owner reaches the public Send
// action. A failed check keeps the feed usable and preserves any stronger
// submit error already persisted on the record.
// `recordIds` asks for exactly those records, however old;
// without it the platform checks its recent records.
// The platform checks every prepared record in turn, about two seconds each and more on a busy server, so the whole list
// gets far longer than an ordinary read. Cutting it short made every reviewed PR look impossible to send.
const REVIEW_STATUS_TIMEOUT_MS = 90000
export async function fetchReviewStatus(token, appId, recordIds = []) {
  const query = recordIds.length ? '?' + recordIds.map(id => 'record_id=' + encodeURIComponent(id)).join('&') : ''
  try {
    const r = await fetchRead(
      '/api/github/contributions/' + encodeURIComponent(appId) + '/review-status' + query,
      { headers: authHeaders(token) },
      REVIEW_STATUS_TIMEOUT_MS,
    )
    if (!r.ok) {
      return {
        ok: false,
        status: r.status,
      }
    }
    const body = await r.json()
    return { ok: true, data: body }
  } catch {
    return { ok: false, offline: true, status: 0 }
  }
}

// One staged screenshot of a prepared record, as a data:image/png URL for the
// review card, or null when it cannot be read. The route serves the record's
// current entry for that name, which a restage can replace while this plan is on
// screen, so the bytes are shown only when they hash to the plan's own sha256.
// Send uploads from the platform's own copy.
export function fetchContributionScreenshot(token, appId, recordId, shot) {
  return fetchVerifiedScreenshot(token, shot, '/api/github/contributions/' + encodeURIComponent(appId) + '/' +
    encodeURIComponent(recordId) + '/screenshots/' + encodeURIComponent(shot.name))
}

// One screenshot of a saved Respond answer, read from the app's own storage (the helper wrote it there, respond-result.md).
export function fetchStoredScreenshot(token, appId, shot) {
  return fetchVerifiedScreenshot(token, shot, appFileUrl(appId, shot.storagePath))
}
const appFileUrl = (appId, path) => '/api/storage/apps/' + encodeURIComponent(appId) + '/' + path.split('/').map(encodeURIComponent).join('/')

// Saves one of the app's own files straight to Möbius, against the version that was read (null for a file that did not exist), and resolves
// to its new version. The runtime's own write is not used where the owner is told how a save ended: it keeps what it cannot send and sends it
// later, after he read that it failed. Here it throws unless Möbius said it was saved; `status` 412 means another view saved first. A lost
// answer (no `status`, or a proxy's 502, 503 or 504) throws too, although the file may have been written: only reading it again tells
// (prompt-drafts.js saveDrafts). Trying again is safe, because the version then no longer fits.
export async function saveAppFile(token, appId, path, value, version) {
  const response = await fetch(appFileUrl(appId, path), {
    method: 'PUT', signal: AbortSignal.timeout(20000), body: JSON.stringify(value),
    headers: { ...authHeaders(token), 'Content-Type': 'application/json', ...(version ? { 'If-Match': version } : { 'If-None-Match': '*' }) },
  })
  if (!response.ok) throw Object.assign(new Error(await responseDetail(response, `Could not save (HTTP ${response.status}).`)), { status: response.status })
  return response.headers.get('ETag')
}

async function fetchVerifiedScreenshot(token, shot, url) {
  try {
    const r = await fetchRead(url, { headers: authHeaders(token) }, 20000)
    if (!r.ok) return null
    const bytes = new Uint8Array(await r.arrayBuffer())
    const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))
    const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('')
    if (hex !== shot.sha256) return null
    return 'data:image/png;base64,' + toBase64(bytes)
  } catch {
    return null
  }
}

// One file of a repository as its bytes, read through the platform's read-only GitHub route: the frame itself never asks GitHub's other
// hosts for anything. It asks for the raw file, because GitHub's own JSON answer is empty above 1 MB, which an ordinary phone screenshot
// passes. `repo` and `ref` come from image-source.js already checked; null when it cannot be read.
export async function fetchRepoFile(token, { repo, ref, path }) {
  const url = `/api/github/api/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref)}`
  try {
    const response = await fetchRead(url, { headers: { ...authHeaders(token), Accept: 'application/vnd.github.raw+json' } })
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null
  } catch {
    return null
  }
}

// What a PR's row says of its repository.
export const REPOSITORY_FIELDS = 'repository { nameWithOwner viewerPermission squashMergeAllowed mergeCommitAllowed rebaseMergeAllowed defaultBranchRef { name } }'

// POSTs one read-only GraphQL document; returns response.data or null.
// Callers leave records stale on null — the refresh is best-effort polish,
// and GitHub returns null nodes (not errors) for anything inaccessible.

// When each check suite last ran and how it ended (answered.js).
const CHECK_SUITES = 'checkSuites(last:20) { totalCount nodes { conclusion updatedAt } }'
// The one PR shape every live list shares: lists, incoming reviews and the
// Desk home all read these fields. collaboration.js re-exports it. The two merge queue fields say whether
// its base branch merges through a queue at all and whether GitHub's queue holds the PR now (the PR machine's "In merge queue"): the
// same two fields the platform reads.
export const PR_FIELDS = `id number title url state headRefOid headRefName baseRefName baseRefOid baseRef { target { oid } } isDraft
  additions deletions changedFiles createdAt updatedAt
  author { login } assignees(first:100) { nodes { login } }
  ${REPOSITORY_FIELDS}
  headRepository { nameWithOwner viewerPermission isArchived }
  labels(first:20) { nodes { name color } totalCount }
  comments(last:10) { totalCount nodes { createdAt author { login __typename } } }
  reviews { totalCount }
  reviewRequests(first:10) { totalCount nodes { requestedReviewer { __typename ... on User { login } } } }
  commits(last:1) { totalCount nodes { commit { statusCheckRollup { state contexts {
    totalCount checkRunCountsByState { state count } statusContextCountsByState { state count }
  } } ${CHECK_SUITES} } } }
  reviewDecision mergeable isMergeQueueEnabled mergeQueueEntry { id position state }
  latestOpinionatedReviews(first:30, writersOnly:true) { pageInfo { hasNextPage } nodes { state author { login __typename } commit { oid } } }
  latestReviews(first:30) { pageInfo { hasNextPage endCursor } nodes { ${REVIEW_FIELDS} } }
  viewerLatestReview { state commit { oid } }
  reviewThreads(last:50) { pageInfo { hasPreviousPage } nodes { isResolved comments(last:1) { nodes { author { login __typename } } } } }`

// A short stamp of these fields. Saved copies of PRs (desk-copy.js, repository-list-copy.js) carry it, and a copy
// stamped with other fields than this version asks for is not shown: its rows would lack what the app now reads.
export const PR_FIELDS_STAMP = String([...PR_FIELDS].reduce((hash, character) => ((hash << 5) + hash + character.charCodeAt(0)) | 0, 5381) >>> 0)

// The account's GitHub points left, as the last answer that carried a rateLimit
// said: one budget for the whole app. The sync hub reads it to stop automatic
// GitHub reads when the account runs low (refresh.js SYNC_POLICY.lowPoints).
let githubPointsLeft = null
export const githubRemainingPoints = () => githubPointsLeft

// Every read of PRs passes through here, so every screen sees the same marks on an approval of an older
// commit (whether the PR's own work is still the same: same-work.js) and decides alike.
export async function fetchLiveStates(token, query) {
  const data = await runGraphql(token, query)
  return data ? await markCarriedApprovals(token, await completeReviewers(ask => runGraphql(token, ask), data)) : data
}

// Möbius passes on 60 of these reads a minute, and a first open followed by a visit to every repository's PRs asks for more. A read that is
// refused for that is only early: every read then waits, and goes on by itself within the minute, instead of a screen saying that GitHub
// could not be read. GitHub refuses a burst with a 403 that says so and wants a whole minute of quiet, as asking sooner makes it last longer.
const TURN_MS = 10000
const QUIET_MS = 60000
const GIVE_UP_MS = 60000
let refusedUntil = 0
const waitTurn = () => new Promise(resolve => setTimeout(resolve, refusedUntil - Date.now()))
async function earlyBy(response) {
  if (response.status === 429) return TURN_MS
  return response.status === 403 && /rate limit/i.test(await response.clone().text()) ? QUIET_MS : 0
}
async function postInTurn(token, query) {
  const asked = Date.now()
  for (;;) {
    while (Date.now() < refusedUntil) await waitTurn()
    const response = await fetchRead('/api/github/graphql', {
      method: 'POST',
      headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    })
    const wait = response.ok ? 0 : await earlyBy(response)
    if (!wait || Date.now() - asked >= GIVE_UP_MS) return response
    refusedUntil = Math.max(refusedUntil, Date.now() + wait)
  }
}

// One read-only GraphQL document: response.data, or null.
export async function runGraphql(token, query) {
  try {
    const r = await postInTurn(token, query)
    if (!r.ok) return null
    const body = await r.json()
    const data = body && typeof body === 'object' ? body.data || null : null
    const left = data?.rateLimit?.remaining
    if (Number.isFinite(left)) githubPointsLeft = left
    return data
  } catch {
    return null
  }
}

// The ETag GitHub gives its answer at `path`, or null when there is no answer. Asked with the ETag known so far, an answer
// that did not change is a 304, which GitHub does not count.
export async function fetchEtag(token, path, known) {
  try {
    const response = await fetchRead(`/api/github/api/${path}`, { headers: { ...authHeaders(token), ...(known ? { 'If-None-Match': known } : {}) } })
    void response.body?.cancel()
    if (response.status === 304) return known
    return response.ok ? response.headers.get('ETag') : null
  } catch {
    return null
  }
}

export const validPullRef = ref => /^[\w.-]+\/[\w.-]+$/.test(ref.repo) && Number.isSafeInteger(ref.number) && ref.number > 0

// One aliased read per PR (p0, p1, ...): GitHub answers them in a single request.
// `fields` is the same for all of them, or what to ask of each ref.
export function aliasedPulls(refs, fields) {
  return refs.map((ref, index) => {
    const [owner, name] = ref.repo.split('/')
    return `p${index}:repository(owner:${JSON.stringify(owner)},name:${JSON.stringify(name)}) { pullRequest(number:${ref.number}) { ${typeof fields === 'function' ? fields(ref) : fields} } }`
  }).join(' ')
}

// Exact PRs, one aliased read: each ref ({ repo, number }) answers its PR, or null when GitHub returned none. The read
// fails as a whole (a half-read list is never taken for a whole one). `name` only labels the question in GitHub's logs.
export async function readExactPulls(token, refs, name = 'ContributeReviewPulls') {
  const data = await fetchLiveStates(token, `query ${name} { rateLimit { remaining } ${aliasedPulls(refs, PR_FIELDS)} }`)
  if (!data) throw new Error('Could not read the pull requests. Try again.')
  return refs.map((ref, index) => data[`p${index}`]?.pullRequest || null)
}

// The PRs that merged lately in these repositories, whoever wrote them. It is a search, because asking every repository in one read passes GitHub's
// resource limit and GitHub then answers only a part without failing. An account with many repositories here is searched as a whole, the others by
// name, so a large organisation's other work does not fill the answer. `onPulls` hears what is known so far, the newest first in a small quick page;
// the answer says whether a search
// `failed` before its end and whether the list is `cut` at the last page read here; what was found before that is still heard.
const REPOS_BY_NAME = 5
const REPOS_PER_SEARCH = 20
const MERGED_PAGES = [40, 100, 100, 100]
const MERGED_FIELDS = `number title url state isDraft additions deletions changedFiles createdAt updatedAt mergedAt author { login } mergedBy { login }
  comments { totalCount } reviews { totalCount } repository { nameWithOwner }`
export function mergedSearches(repos, since) {
  const byOwner = new Map()
  for (const repo of repos) if (validPullRef({ repo, number: 1 })) byOwner.set(repo.split('/')[0], [...(byOwner.get(repo.split('/')[0]) || []), repo])
  const places = [...byOwner].flatMap(([owner, own]) => (own.length > REPOS_BY_NAME ? [`user:${owner}`] : own.map(repo => `repo:${repo}`)))
  const searches = []
  for (let from = 0; from < places.length; from += REPOS_PER_SEARCH) searches.push(`${places.slice(from, from + REPOS_PER_SEARCH).join(' ')} is:pr is:merged merged:>=${since} sort:updated-desc`)
  return searches
}
export async function fetchRecentMerges(token, repos, since, onPulls) {
  const wanted = new Set(repos.map(repo => repo.toLowerCase()))
  let found = [], failed = false, cut = false
  await Promise.all(mergedSearches(repos, since).map(async text => {
    let after = ''
    for (const size of MERGED_PAGES) {
      const data = await runGraphql(token, `query ContributeRecentMerges { rateLimit { remaining } search(type:ISSUE,first:${size},query:${JSON.stringify(text)}${after}) { pageInfo { hasNextPage endCursor } nodes { ... on PullRequest { ${MERGED_FIELDS} } } } }`)
      if (!data?.search) { failed = true; return }
      // A PR somebody writes on while the pages are read moves to a page read before or after it, so it can come twice.
      const page = data.search.nodes.filter(pr => pr?.mergedAt && pr.repository && wanted.has(pr.repository.nameWithOwner.toLowerCase()))
      found = [...new Map([...found, ...page].map(pr => [`${pr.repository.nameWithOwner}#${pr.number}`, pr])).values()]
      onPulls(found)
      if (!data.search.pageInfo.hasNextPage) return
      after = `,after:${JSON.stringify(data.search.pageInfo.endCursor)}`
    }
    cut = true
  }))
  return { failed, cut }
}

// Which of these PRs are merged or closed, by key (collaboration.js prKey). Null when GitHub did not answer.
export async function fetchEndedPulls(token, refs) {
  const data = await runGraphql(token, `query ContributeEndedPulls { rateLimit { remaining } ${aliasedPulls(refs, 'state')} }`)
  return data && new Set(refs.filter((ref, index) => ['MERGED', 'CLOSED'].includes(data[`p${index}`]?.pullRequest?.state)).map(ref => `${ref.repo.toLowerCase()}#${ref.number}`))
}

// Which of the two searches GitHub says it stopped short of, as the Desk's note names it: 'requests' (the review requests), 'involved' (the PRs
// that involve the owner), '' when neither has more, and null when the read carries no answer (an older read, or none): the Desk then reads
// a full page as "there may be more" (desk.js incomingCutOf). A page of exactly 50 with nothing after it is not cut.
export function searchCutOf(pageInfo) {
  if (!pageInfo?.requested && !pageInfo?.involved) return null
  if (pageInfo.requested?.hasNextPage === true) return 'requests'
  return pageInfo.involved?.hasNextPage === true ? 'involved' : ''
}

// How a PR's checks stand, as a probe asks and compares it: their state and how many are in each, so a row follows
// "6/18" to "8/18" (GitHub moves neither the update time nor the state while checks finish one by one).
const PROBE_ROLLUP = 'statusCheckRollup { state contexts { totalCount checkRunCountsByState { state count } statusContextCountsByState { state count } } }'
export function rollupSignature(pr) {
  const rollup = pr.commits?.nodes?.at(-1)?.commit?.statusCheckRollup
  const counts = [...(rollup?.contexts?.checkRunCountsByState || []), ...(rollup?.contexts?.statusContextCountsByState || [])].map(item => `${item.state}:${item.count}`).sort()
  return [rollup?.state, rollup?.contexts?.totalCount, ...counts].join('|')
}

// The check suites of a PR that failed, each with when it last ran: the same number of checks failing again leaves the counts above as they were.
// GitHub charges for this list, so the change probe asks for it only for a PR held as failed (`failed`): only that one can fail again.
export const failedSuites = pr => (pr?.commits?.nodes?.at(-1)?.commit?.checkSuites?.nodes || []).filter(suite => FAILING_CHECKS.has(suite?.conclusion)).map(suite => `${suite.conclusion}:${suite.updatedAt}`).sort().join('|')
const withoutSuites = pr => ({ ...pr, commits: { nodes: (pr.commits?.nodes || []).map(node => ({ commit: { ...node?.commit, checkSuites: null } })) } })

// How many discussions still wait: resolving one moves nothing else on the PR, not even its update time.
export const PROBE_THREADS = 'reviewThreads(last:50) { nodes { isResolved } }'
export const openThreads = pr => (pr.reviewThreads?.nodes || []).filter(thread => !thread.isResolved).length

// What GitHub answers differently to another account: a row read earlier or saved stands only while this matches, so
// one account's review verdict or rights are never shown as another's.
export const viewerSignature = pr => [pr.viewerLatestReview?.state, pr.viewerLatestReview?.commit?.oid, pr.repository?.viewerPermission, pr.headRepository?.viewerPermission].join('|')

// What an open PR looks like to every probe: the facts of PR_FIELDS that move on GitHub and show on a row, as one string. The
// update time covers comments, reviews, labels and assignees; the head covers pushes; the check counts, whether it
// merges and its place in the merge queue move without the PR being updated. Discussions that were resolved move nothing of it (openThreads).
// It reads the same from a whole PR and from a probe's answer (MOVE_FIELDS).
export const moveSignature = pr => [pr.updatedAt, pr.headRefOid, pr.isDraft, pr.mergeable, pr.reviewDecision, pr.mergeQueueEntry?.id, viewerSignature(pr), rollupSignature(pr)].join('|')
const moveFields = checks => `updatedAt headRefOid isDraft mergeable reviewDecision mergeQueueEntry { id } viewerLatestReview { state commit { oid } } repository { viewerPermission } headRepository { viewerPermission } commits(last:1) { nodes { commit { ${checks} } } }`
export const MOVE_FIELDS = moveFields(PROBE_ROLLUP)
// With when the failed checks ran, in the same list of commits: a second one would be charged again.
const FAILED_FIELDS = moveFields(`${PROBE_ROLLUP} ${CHECK_SUITES}`)

// What a PR looked like at one moment, as the change probe compares it: what moves it, how many discussions wait, when its failed checks ran and
// whether it is open. A PR that is over is past all but its update time.
export const pullSignature = pr => `${pr.state === 'OPEN' ? `${moveSignature(pr)}|${openThreads(pr)}|${failedSuites(pr)}` : pr.updatedAt}|${pr.state}`

// Whether the copy held of a PR is what a probe saw (`signature`, made by `signatureOf`). GitHub's UNKNOWN only says that it is still working out
// whether the PR merges, so it agrees with whatever is held; a PR held as UNKNOWN is behind once a probe knows. A probe that did not ask when the
// failed checks ran says nothing of them, so it agrees with the times held.
export const isAsProbed = (held, signature, signatureOf = pullSignature) => [held, withoutSuites(held)].flatMap(pr => [pr, { ...pr, mergeable: 'UNKNOWN' }]).some(pr => signatureOf(pr) === signature)
export const isWorkingOut = signature => signature.includes('|UNKNOWN|')

const PROBE_BATCH = 100
const PROBE_REQUESTED = 'requested: search(query: "is:pr is:open review-requested:@me", type: ISSUE, first: 100) { nodes { ... on PullRequest { id } } }'

function probeQuery(batch, withRequests, checks) {
  return `query ContributeChangeProbe {
    rateLimit { remaining }
    ${withRequests ? PROBE_REQUESTED : ''}
    ${aliasedPulls(batch, ref => (checks ? `state ${ref.failed ? FAILED_FIELDS : MOVE_FIELDS} ${PROBE_THREADS}` : 'updatedAt state'))}
  }`
}

// What changed on GitHub, for one point per hundred PRs: which PRs ask for the
// owner's review (key `requests`: one coming or going moves it) and a signature of
// each PR the caller watches (its `key`). Only these are watched; every other list
// is read when opened or synced. `failed` on a PR asks when its failed checks last ran. Null when GitHub did not answer, so a failed probe is never a change.
// `checks: false` for PRs that are over: their checks and discussions say nothing more, and asking for them of a long history is slow.
export async function fetchChangeProbe(token, pulls, { checks = true } = {}) {
  const wanted = pulls.filter(validPullRef)
  const count = Math.max(1, Math.ceil(wanted.length / PROBE_BATCH))
  const batches = Array.from({ length: count }, (_, index) => wanted.slice(index * PROBE_BATCH, (index + 1) * PROBE_BATCH))
  const answers = await Promise.all(batches.map((batch, index) => fetchLiveStates(token, probeQuery(batch, index === 0, checks))))
  if (answers.some(data => !data) || !Array.isArray(answers[0].requested?.nodes)) return null
  const requests = answers[0].requested.nodes.map(node => node.id).sort().join(',')
  const signatures = new Map([['requests', requests]])
  answers.forEach((data, batchIndex) => batches[batchIndex].forEach((pull, index) => {
    const pr = data[`p${index}`]?.pullRequest
    signatures.set(pull.key, pr ? pullSignature(pr) : 'gone')
  }))
  return signatures
}

// Ask the owner to confirm one publication on Möbius's own sheet (`shellConfirm`: owner-grant.js askOwner), for exactly the request
// then sent. null: confirmed, or this Möbius does not ask. Otherwise the certified outcome to return, nothing having been sent;
// `cancelled` says the owner closed the sheet. `onAsking(true)` runs as the sheet opens and `onAsking(false)` once it is confirmed.
async function confirmPublication(shellConfirm, recordId, body, onAsking) {
  if (!shellConfirm) return null
  onAsking?.(true)
  const stopped = await shellConfirm('publish', { record_id: recordId }, body)
  if (!stopped) { onAsking?.(false); return null }
  return {
    notAttempted: true,
    ...(stopped.cancelled ? { cancelled: true } : {}),
    error: stopped.error || 'You closed Möbius’s confirmation, so nothing was sent.',
    failure: { owner: 'owner' },
  }
}

// Send button path: the platform claims the prepared PR record, recomputes the
// actual branch diff, adapts it to a strictly-behind reusable fork without
// changing that fork's default branch, pushes the topic branch, opens the PR on
// GitHub, and writes the URL back to the record. The token stays server-side;
// this app receives only the updated ledger record or an actionable error plus
// the rolled-back record when available.
export async function submitContribution({
  appId,
  token,
  rec,
  autopilot = true,
  publicationStage = 'ready',
  expectedRecord = null,
  shellConfirm = null,
  onAsking = null,
}) {
  // The one-click grant: a successful submit authorizes the background
  // review-response loop for this PR (see review-followup.md). The owner
  // can flip the global default off in the app's Autopilot setting.
  const request = {
    autopilot: !!autopilot,
    publication_stage: publicationStage === 'draft' ? 'draft' : 'ready',
    ...(expectedRecord ? { expected_record: expectedRecord } : {}),
  }
  const stopped = await confirmPublication(shellConfirm, rec.id, { operation: 'submit', ...request }, onAsking)
  if (stopped) return stopped
  try {
    const r = await fetch(
      '/api/github/contributions/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(rec.id) +
        '/submit',
      {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      }
    )
    let body = null
    try {
      body = await r.json()
    } catch {
      body = null
    }
    if (r.ok) {
      if (!body?.record) {
        return {
          uncertain: true,
          error: 'We could not confirm the result. Checking the saved contribution now…',
          failure: { owner: 'automatic' },
        }
      }
      return {
        ok: body.record,
        url: body?.url || '',
      }
    }
    const detail = body?.detail
    if (
      r.status === 409
      && detail === 'This contribution is no longer waiting for approval.'
    ) {
      return { alreadyHandled: true }
    }
    if (approvalRefusal(detail)) return approvalRefusal(detail)
    const unsure = unconfirmedCode(r.status, detail)
    if (unsure) return { ...unconfirmed(r.status, unsure, typeof detail === 'string' ? detail : detail?.message), record: detail?.record || null }
    if (detail && typeof detail === 'object') {
      return {
        error: detail.message || 'Could not submit this PR.',
        record: detail.record || null,
        failure: { status: r.status, code: detail.code || '' },
      }
    }
    return {
      error: typeof detail === 'string' ? detail : 'Could not submit this PR.',
      failure: { status: r.status, code: '' },
    }
  } catch (err) {
    return {
      uncertain: true,
      error: 'The response was lost. Checking the saved contribution before offering a retry…',
      failure: { owner: 'automatic' },
    }
  }
}

// A server refusal that the confirmed snapshot changed. Only its certified
// `not_attempted` releases the action for a fresh confirmation.
function approvalRefusal(detail) {
  // Möbius holds no confirmation for this request (it expired, or this page is older than the need for one): it refuses before anything else.
  if (detail?.code === 'owner_grant_required') return { notAttempted: true, error: detail.message, failure: { owner: 'owner', code: detail.code } }
  if (detail?.code !== 'approval_changed') return null
  return {
    ...(detail.not_attempted === true ? { notAttempted: true } : {}),
    // The current rows the server compared, so the app shows them at once.
    ...(detail.record && typeof detail.record === 'object' ? { record: detail.record } : {}),
    ...(Array.isArray(detail.records) ? { records: detail.records } : {}),
    error: detail.not_attempted === true
      ? 'This pull request changed after this window loaded it (for example a reviewer commented or GitHub updated it), so you were looking at an older copy. Nothing was sent. The latest version is loaded now: look it over and confirm again. If it keeps happening, press Sync with GitHub to fetch the latest data first.'
      : 'The saved proposal changed after an earlier attempt. Check Contribute before trying again.',
    // Without the certificate the request may already have been attempted:
    // its outcome is unknown (owned by automatic reconciliation), never an
    // ordinary refusal that releases the action.
    failure: detail.not_attempted === true
      ? { owner: 'agent', code: 'approval_changed' }
      : { owner: 'automatic', code: 'approval_changed', maybeAttempted: true },
  }
}

// Owner-approved fast-forward of an already-open pull request. A prepared
// `pr_update` record carries the exact new head and complete reviewed diff; the
// platform verifies the live PR identity before it pushes anything.
export async function updateContribution({ appId, token, rec, expectedRecord = null, shellConfirm = null, onAsking = null }) {
  const request = expectedRecord ? { expected_record: expectedRecord } : {}
  const stopped = await confirmPublication(shellConfirm, rec.id, { operation: 'update_existing', ...request }, onAsking)
  if (stopped) return stopped
  try {
    const r = await fetch(
      '/api/github/contributions/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(rec.id) +
        '/update-existing',
      {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      },
    )
    const body = await r.json().catch(() => null)
    if (r.ok && body?.record) {
      return { ok: body.record, url: body?.url || '' }
    }
    // Accepted, but the record did not come back: as for submit, check it.
    if (r.ok) return unconfirmed(r.status, 'response_missing', 'We could not confirm the result. Checking the saved contribution now…')
    const detail = body?.detail
    if (
      r.status === 409 &&
      detail === 'This contribution is no longer waiting for approval.'
    ) {
      return { alreadyHandled: true }
    }
    if (r.status === 404) {
      return {
        unsupported: true,
        error: 'Restart Möbius to load the reviewed PR update action.',
        failure: { owner: 'owner', status: r.status },
      }
    }
    if (approvalRefusal(detail)) return approvalRefusal(detail)
    const unsure = unconfirmedCode(r.status, detail)
    if (unsure) return { ...unconfirmed(r.status, unsure, typeof detail === 'string' ? detail : detail?.message), record: detail?.record || null }
    if (detail && typeof detail === 'object') {
      return {
        error: detail.message || 'Could not update this PR.',
        record: detail.record || null,
        failure: { status: r.status, code: detail.code || '' },
      }
    }
    return {
      error: typeof detail === 'string' ? detail : 'Could not update this PR.',
      failure: { status: r.status, code: '' },
    }
  } catch {
    return {
      uncertain: true,
      error: 'The response was lost. Checking the saved contribution before offering a retry…',
      failure: { owner: 'automatic' },
    }
  }
}

// Launcher path: the scoped app token reaches only the platform BFF. The BFF
// rechecks the reviewed record, asks the root-owned identity broker for one
// body-bound contribution capability, and sends an always-draft request to the
// configured GitHub App target. No personal GitHub token enters this frame.
// `expectedRecord` is the exact record the owner confirmed: a platform that
// binds relay sends refuses a missing or changed one before anything is sent,
// and an older one ignores the field.
export async function submitContributionViaMobius({ appId, token, rec, expectedRecord }) {
  try {
    const r = await fetch(
      '/api/contribution-relay/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(rec.id) +
        '/submit',
      {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirm_publication: true,
          public_identity: 'anonymous',
          submitter: 'contribute-button',
          expected_record: expectedRecord,
        }),
      },
    )
    const body = await r.json().catch(() => null)
    if (r.ok && body?.record) {
      if (body.record.url) {
        return { ok: body.record, url: body.record.url, viaMobius: true }
      }
      return { pending: body.record, viaMobius: true }
    }
    const detail = body?.detail
    if (
      r.status === 409 &&
      detail === 'This contribution is no longer waiting for approval.'
    ) {
      return { alreadyHandled: true, viaMobius: true }
    }
    if (detail && typeof detail === 'object') {
      return {
        error: detail.message || 'Could not submit this draft through Möbius.',
        record: detail.record || null,
        viaMobius: true,
        // Möbius starts no new send from its own account without the owner's confirmation; nothing was attempted.
        ...(detail.code === 'owner_grant_required' ? { notAttempted: true } : {}),
        failure: { status: r.status, code: detail.code || '' },
      }
    }
    return {
      error: typeof detail === 'string'
        ? detail
        : 'Could not submit this draft through Möbius.',
      viaMobius: true,
      failure: { status: r.status, code: '' },
    }
  } catch {
    return {
      uncertain: true,
      error: 'The response was lost. Checking the saved contribution before offering a retry…',
      viaMobius: true,
      failure: { owner: 'automatic' },
    }
  }
}

export async function fetchMobiusContributionStatus({ appId, token, rec }) {
  try {
    const r = await fetch(
      '/api/contribution-relay/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(rec.id) +
        '/status',
      { headers: authHeaders(token) },
    )
    const body = await r.json().catch(() => null)
    if (r.ok && body?.record) return { ok: body.record }
    const detail = body?.detail
    return {
      error: detail && typeof detail === 'object'
        ? detail.message
        : (typeof detail === 'string' ? detail : 'Could not check the Möbius draft.'),
    }
  } catch {
    return { error: 'Could not reach the Möbius contribution service.' }
  }
}

export async function withdrawMobiusContribution({ appId, token, rec }) {
  try {
    const r = await fetch(
      '/api/contribution-relay/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(rec.id) +
        '/withdraw',
      {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_withdrawal: true }),
      },
    )
    const body = await r.json().catch(() => null)
    if (r.ok && body?.record) return { ok: body.record }
    const detail = body?.detail
    return {
      error: detail && typeof detail === 'object'
        ? detail.message
        : (typeof detail === 'string'
            ? detail
            : 'Could not withdraw this contribution.'),
    }
  } catch {
    return {
      uncertain: true,
      error: 'The response was lost. Sync before trying again.',
    }
  }
}

// Move one exact personal-GitHub draft into review. The platform journals the
// approved repo/PR/head before the mutation and turns a repeated call after a
// lost response into read-only reconciliation, so the client may safely call
// this once more only when the first response is explicitly uncertain. That
// second call only reads GitHub, so it asks the owner nothing (no `shellConfirm`).
export async function markContributionReady({ appId, token, rec, shellConfirm = null, onAsking = null }) {
  const request = { expected_head_sha: rec.last_submit_push_sha || '' }
  const stopped = await confirmPublication(shellConfirm, rec.id, { operation: 'ready', ...request }, onAsking)
  if (stopped) return stopped
  try {
    const response = await fetch(
      '/api/github/contributions/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(rec.id) + '/ready',
      {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      },
    )
    const body = await response.json().catch(() => null)
    if (response.ok) {
      if (body?.record) {
        return { ok: body.record, url: body.url || body.record.url || '' }
      }
      return {
        uncertain: true,
        error: 'GitHub may have accepted the review request. Checking the saved action before offering another try…',
        failure: { owner: 'automatic', status: response.status, code: 'ready_response_missing' },
      }
    }
    const detail = body?.detail
    if (approvalRefusal(detail)) return approvalRefusal(detail)
    if (detail && typeof detail === 'object') {
      return {
        uncertain: response.status === 503 && detail.code === 'ready_unconfirmed',
        error: detail.message || 'Could not open for review.',
        record: detail.record || null,
        failure: { status: response.status, code: detail.code || '' },
      }
    }
    return {
      error: typeof detail === 'string'
        ? detail
        : 'Could not open for review.',
      failure: { status: response.status, code: '' },
    }
  } catch {
    return {
      uncertain: true,
      error: 'The response was lost. Checking the saved public action before offering another try…',
      failure: { owner: 'automatic' },
    }
  }
}

// The body of the following toggle. Pause and Resume name only `enabled`. Starting to follow, or another push mode
// (`pushMode`), is new authority: it also names the PR and its version (`head`) the
// owner is looking at, which the platform holds the record to.
// `picks` are the owner's answers to the questions the agent handed the PR back with (respond-choices.js); the next round gets them.
export function autopilotRequestBody({ enabled, pushMode = null, repo = null, number = null, head = null, picks = null }) {
  const body = pushMode ? { enabled: true, push_mode: pushMode, repo, number, head_sha: head } : { enabled: !!enabled }
  return picks ? { ...body, picks } : body
}

// Pause / resume following for one shipped PR, start it, or change how it pushes. This is a platform endpoint, NOT
// a ledger write — the grant lives in a platform DB row the app can't edit, so
// flipping the (display-only) ledger `autopilot` block could never actually stop
// the loop. Resume also clears any human_required flag and resets the round and
// failure counters. With `pushMode` the owner confirms first on Möbius's own sheet (`shellConfirm`: owner-grant.js
// askOwner), for exactly the body then sent; `onConfirmed` runs once nothing is left to confirm.
// Returns { ok, enabled, pushMode } (what the platform now holds), { error } (its own sentence when it refused) or
// { cancelled } (the owner closed Möbius's sheet: nothing was sent).
export async function setAutopilot({ appId, token, recordId, enabled, pushMode = null, repo = null, number = null, head = null, picks = null, shellConfirm = null, onConfirmed = null }) {
  const body = autopilotRequestBody({ enabled, pushMode, repo, number, head, picks })
  const stopped = pushMode && shellConfirm ? await shellConfirm('follow', { record_id: recordId }, body) : null
  if (stopped) return stopped
  onConfirmed?.()
  try {
    const r = await fetch(
      '/api/github/contributions/' +
        encodeURIComponent(appId) + '/' +
        encodeURIComponent(recordId) + '/autopilot',
      {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    )
    let answer = null
    try { answer = await r.json() } catch { answer = null }
    if (r.ok) return { ok: true, enabled: answer?.enabled ?? body.enabled, pushMode: answer?.push_mode || pushMode || '' }
    // A refusal is the platform's own sentence, as it is (a few name a code beside it).
    const detail = answer?.detail
    return { error: (typeof detail === 'string' ? detail : detail?.message) || 'Could not update following.' }
  } catch {
    return { error: 'The response was lost. Try again in a moment.' }
  }
}
