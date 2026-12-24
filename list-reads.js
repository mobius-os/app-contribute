// The GitHub reads that fill a repository's list of open PRs (repository-lists.js), beside the full read of
// collaboration.js discoverPulls: the titles alone, the details of exact PRs in groups, the probe that says which
// PRs moved, and the count of open PRs. Each goes through fetchLiveStates (api.js, via collaboration.js graph), so a
// full read here completes the reviewers and marks carried approvals as every other read of PRs does.
import { PROBE_ROLLUP, PROBE_THREADS, REPOSITORY_FIELDS, fetchLiveStates, openThreads, rollupSignature, validPullRef } from './api.js'
import { PAGE_SIZE, graph, prKey, repositoryName } from './collaboration.js'
import { GROUP_SIZE, onceLanded, readInto } from './pull-reads.js'
import { createPullStore } from './pull-store.js'
import { asRequested, isOpenPull } from './pull-view.js'

// What a row can say from GitHub's quick answer: the title and who, when and in what state. Nothing about checks,
// reviewers, labels or comments, so a row read this way is marked `titlesOnly` and shows only these.
export const TITLE_FIELDS = 'id number title url state isDraft createdAt updatedAt headRefOid author { login } reviewDecision repository { nameWithOwner viewerPermission }'
// A probe asks for the first page, the part of a list it is compared with (repository-lists.js): GitHub charges for the rows
// asked for, so a hundred would cost twice as much.
const PROBE_PAGE = PAGE_SIZE
// A probe's answer grows with every PR it names (about 2 KB for a busy one) and the platform passes on 2 MiB at most,
// so this many repositories to a question stays well inside it.
const PROBE_BATCH = 5
const COUNT_BATCH = 50

function repositoriesOf(repos) {
  return [...new Set(repos.map(repositoryName).filter(Boolean))]
}
const openPulls = name => JSON.stringify(`repo:${name} is:pr is:open`)

// The first page of a repository's open PRs with titles and status only (about a second). Throws when GitHub did not answer.
export async function readTitles(token, repo) {
  const name = repositoryName(repo)
  if (!name) throw new Error('Choose a valid repository.')
  const data = await graph(token, `query ContributeListTitles {
    rateLimit { remaining }
    search(query:${openPulls(name)}, type:ISSUE, first:${PAGE_SIZE}) { nodes { ... on PullRequest { ${TITLE_FIELDS} } } issueCount pageInfo { hasNextPage endCursor } }
  }`)
  if (!data.search) throw new Error('GitHub did not return pull requests. Sync to try again.')
  const { nodes, issueCount, pageInfo } = data.search
  // This page becomes the whole list, so a row GitHub left out must not look like a PR that closed.
  if (!namesEveryPull(data.search) || nodes.some(pr => !pr.repository?.nameWithOwner || !pr.headRefOid)) {
    throw new Error('GitHub returned incomplete pull requests. Sync to try again.')
  }
  return { pulls: nodes.map(pr => ({ ...pr, titlesOnly: true })), total: issueCount, ...pageInfo }
}

// The details of exact PRs (PR_FIELDS), read in groups of ten all at once, each into the app's one copy of the PRs (`store`) as it
// answers: rows fill in while the slower groups are still out (`onGroup(pulls)` hears them). Every group is read and shown before a
// failed one is thrown: the rows that did arrive stay.
export async function readPullGroups(token, refs, { onGroup, store = createPullStore() } = {}) {
  const wanted = refs.filter(validPullRef)
  const groups = Array.from({ length: Math.ceil(wanted.length / GROUP_SIZE) }, (_, index) => wanted.slice(index * GROUP_SIZE, (index + 1) * GROUP_SIZE))
  const outcomes = await Promise.allSettled(groups.map(async group => {
    const pulls = (await readInto(store, token, group, 'ContributeListDetails')).filter(Boolean)
    onGroup?.(pulls)
    return pulls
  }))
  const failed = outcomes.find(outcome => outcome.status === 'rejected')
  if (failed) throw failed.reason
  return outcomes.flatMap(outcome => outcome.value)
}

// What a PR looks like to the probe: the facts of PR_FIELDS that move on GitHub and show on a row, as one string. The
// update time covers comments, reviews, labels and assignees; the head covers pushes; the check counts and whether it
// merges move without the PR being updated. Discussions that were resolved move nothing of it (api.js openThreads). It reads the same from a whole PR and from a probe's answer.
export const moveSignature = pr => [pr.updatedAt, pr.headRefOid, pr.isDraft, pr.mergeable, pr.reviewDecision, pr.mergeQueueEntry?.id, viewerSignature(pr), rollupSignature(pr)].join('|')

// What GitHub answers differently to another account: a row read earlier or saved stands only while this matches, so
// one account's review verdict or rights are never shown as another's.
const viewerSignature = pr => [pr.viewerLatestReview?.state, pr.viewerLatestReview?.commit?.oid, pr.repository?.viewerPermission, pr.headRepository?.viewerPermission].join('|')

const PROBE_FIELDS = `number updatedAt headRefOid baseRefOid baseRef { target { oid } } isDraft mergeable reviewDecision mergeQueueEntry { id } viewerLatestReview { state commit { oid } } repository { viewerPermission } headRepository { viewerPermission } commits(last:1) { nodes { commit { ${PROBE_ROLLUP} } } }`

// What the Desk asks of each PR that concerns the owner: what moves it, and what can change while the PR itself stands still
// (its base's tip, the merge queue, its repository's settings).
const DESK_FIELDS = `id url state isMergeQueueEnabled ${REPOSITORY_FIELDS} ${PROBE_FIELDS} ${PROBE_THREADS}`
const deskSearch = (alias, search) => `${alias}: search(query: "is:pr is:open ${search}", type: ISSUE, first: ${PAGE_SIZE}) { pageInfo { hasNextPage } nodes { ... on PullRequest { ${DESK_FIELDS} } } }`

// A comparison that did not answer (carried-approvals.js) is asked again, so a PR that holds one is read again.
export const unanswered = pr => [...(pr.latestOpinionatedReviews?.nodes || []), pr.viewerLatestReview].some(review => review?.sameWork === null)

const refOf = pr => ({ repo: pr.repository.nameWithOwner, number: pr.number })

// The found PRs in full, as the app holds them once this read is in (`store`), by key: one that did not move keeps its last read, under what
// was just asked (`issued`: the question's number); the others are read. One GitHub found but did not return in full keeps its last read too,
// so half an answer never takes a PR off the Desk; with no read of this account's to keep, the answer is null: a new review request is asked
// for again, never left out as if there were none.
async function wholePulls(token, found, store, issued, after) {
  const held = pr => { const known = store.get(prKey(pr)); return known?.titlesOnly ? undefined : known }
  const same = (a, b) => moveSignature(a) === moveSignature(b) && openThreads(a) === openThreads(b)
  // What was asked after the question is newer than its answer.
  const stands = pr => !!held(pr) && (store.issuedOf(prKey(pr)) > issued || (!unanswered(held(pr)) && same(held(pr), pr)))
  await onceLanded(store, () => found.filter(pr => !stands(pr)), moved => moved.map(prKey), moved => readPullGroups(token, moved.map(refOf), { store }), after)
  // What the probe asks only to compare stays out of the row: the row's own says more (a carried-approval mark, the head's fork).
  store.take(found.filter(stands).map(({ commits, reviewThreads, viewerLatestReview, headRepository, ...now }) => ({ ...held(now), ...now })), issued)
  if (!found.every(pr => stands(pr) || (held(pr) && viewerSignature(held(pr)) === viewerSignature(pr)))) return null
  return new Map(found.map(pr => [prKey(pr), held(pr)]))
}

// The open PRs that concern the viewer: the ones that ask for their review, each flagged (pull-view.js asRequested), then the ones that
// involve them (GitHub's "involves" does not cover review requests, so both are asked at once). A point for the question and a few for the PRs
// that moved since what the app holds of them (`store`). Null when a search, or a PR's read with nothing to stand
// for it, did not answer: callers keep the list they had rather than treat a failed read as "nothing asks for your review". What
// GitHub says about each search stopping at one page rides on the list as `pageInfo` ({ requested, involved }), not enumerable, so
// the list stays a plain list.
// `own()` names the owner's own open PRs the Desk lists. One the answer no longer names was merged or closed, which the search does not say:
// it is read with the others, so the Desk, the lists and Agent runs say so in the same moment. `fresh`: the owner asked for this read, so it
// waits for no read that began before it (pull-reads.js onceLanded).
export async function fetchIncomingReviews(token, store = createPullStore(), { own = () => [], fresh = false } = {}) {
  const issued = store.issue(), after = fresh ? issued : undefined
  const data = await fetchLiveStates(token, `query ContributeIncomingReviews {
    rateLimit { remaining }
    ${deskSearch('involved', 'involves:@me')}
    ${deskSearch('requested', 'review-requested:@me')}
  }`)
  if (!data?.requested || !data?.involved) return null
  const valid = nodes => (Array.isArray(nodes) ? nodes : []).filter(item => item?.repository?.nameWithOwner && item?.number && item?.url)
  const requested = valid(data.requested.nodes)
  const requestedKeys = new Set(requested.map(prKey))
  const found = [...requested, ...valid(data.involved.nodes).filter(item => !requestedKeys.has(prKey(item)))]
  const named = new Set(found.map(prKey))
  const left = () => own().filter(pr => !named.has(prKey(pr)))
  const [whole] = await Promise.all([
    wholePulls(token, found, store, issued, after),
    onceLanded(store, left, pulls => pulls.map(prKey), pulls => readPullGroups(token, pulls.map(refOf), { store }), after).catch(() => {}),
  ])
  if (!whole) return null
  const rows = [...whole].filter(([, pr]) => isOpenPull(pr)).map(([key, pr]) => (requestedKeys.has(key) ? asRequested(pr) : pr))
  return Object.defineProperty(rows, 'pageInfo', { value: { requested: data.requested.pageInfo || null, involved: data.involved.pageInfo || null } })
}

// What GitHub holds of the open PRs of these repositories, in the order a list shows them, as a signature each: half a
// point per repository however many PRs it holds, asked for a few repositories to a question. Answers
// Map(name -> { total, pulls: [{ number, signature, base, waiting }] }), without a repository GitHub did not answer for in
// full; throws when it answered no question. `threads` asks for each PR's open discussions too (`waiting`), which doubles
// the points: for an opening and a Sync, not for every probe.
export async function readListProbe(token, repos, { threads = false } = {}) {
  const names = repositoriesOf(repos)
  const batches = Array.from({ length: Math.ceil(names.length / PROBE_BATCH) }, (_, index) => names.slice(index * PROBE_BATCH, (index + 1) * PROBE_BATCH))
  const answers = await Promise.allSettled(batches.map(batch => probeBatch(token, batch, threads)))
  if (answers.length && answers.every(answer => answer.status === 'rejected')) throw answers[0].reason
  return new Map(answers.flatMap(answer => answer.value || []))
}

// Reconciling a list drops the rows its probe does not name, so only a whole answer counts: each PR GitHub says there
// is, once, up to a page.
const namesEveryPull = search => Array.isArray(search?.nodes) && new Set(search.nodes.map(pr => pr?.number).filter(Boolean)).size === Math.min(search.issueCount, PROBE_PAGE)

async function probeBatch(token, names, threads) {
  const asks = names.map((name, index) => `r${index}: search(query:${openPulls(name)}, type:ISSUE, first:${PROBE_PAGE}) { issueCount nodes { ... on PullRequest { ${PROBE_FIELDS} ${threads ? PROBE_THREADS : ''} } } }`)
  const data = await graph(token, `query ContributeListProbe { rateLimit { remaining } ${asks.join(' ')} }`)
  const probes = names.map((name, index) => [name, data[`r${index}`]]).filter(([, search]) => namesEveryPull(search))
  return probes.map(([name, search]) => [name, { total: search.issueCount, pulls: search.nodes.map(pr => ({ number: pr.number, signature: moveSignature(pr), base: { baseRefOid: pr.baseRefOid, baseRef: pr.baseRef }, waiting: threads ? openThreads(pr) : null })) }])
}

// How many open PRs each repository has, as one question (a point, about a second for seventeen repositories).
// Answers Map(name -> count), without a repository GitHub did not answer for.
export async function readOpenCounts(token, repos) {
  const names = repositoriesOf(repos)
  const counts = new Map()
  for (let from = 0; from < names.length; from += COUNT_BATCH) {
    const batch = names.slice(from, from + COUNT_BATCH)
    const data = await graph(token, `query ContributeOpenCounts { rateLimit { remaining } ${batch.map((name, index) => `r${index}: search(query:${openPulls(name)}, type:ISSUE, first:1) { issueCount }`).join(' ')} }`)
    batch.forEach((name, index) => { if (Number.isInteger(data[`r${index}`]?.issueCount)) counts.set(name, data[`r${index}`].issueCount) })
  }
  return counts
}
