// Check GitHub on request: has a project's shared repository moved past the
// commit this Möbius last compared with?
//
// Source status is fetch-free by design (it only reads refs already on disk),
// so it cannot say whether GitHub moved since the last fetch. This module asks
// GitHub directly, read-only, through the existing /api/github/graphql proxy.
// It reports commits, never files: whether those commits change this
// installation is still the reconciliation answer, and Settings or the App
// Store own the actual update.
import { fetchLiveStates } from './api.js'

const COMMIT = /^[0-9a-f]{40}$/

function repoParts(slug) {
  const [owner, name, extra] = String(slug || '').split('/')
  return owner && name && !extra ? { owner, name } : null
}

// Installed, GitHub-backed projects with a known compared commit.
export function upstreamCheckTargets(projects) {
  return (projects || [])
    .filter(project => project?.available && project.kind !== 'external' && !project.builtHere)
    .filter(project => repoParts(project.canonical_repo) && COMMIT.test(project.base_sha || ''))
    .map(project => ({ key: project.key, repo: project.canonical_repo, base: project.base_sha }))
}

// One aliased GraphQL document. JSON.stringify gives exactly the GraphQL
// string escaping each value needs (the same idiom as buildRefreshQuery).
export function upstreamCheckQuery(targets) {
  if (!targets.length) return null
  const parts = targets.map((target, index) => {
    const { owner, name } = repoParts(target.repo)
    return `p${index}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) `
      + `{ defaultBranchRef { compare(headRef: ${JSON.stringify(target.base)}) { behindBy status } } }`
  })
  return 'query { ' + parts.join(' ') + ' }'
}

// key -> { newCommits, checkedAt } for every answered project. A missing or
// private answer is left out: no answer is not "up to date". A diverged
// project still reports how many upstream commits it lacks.
export function readUpstreamCheck(targets, data, checkedAt) {
  const results = {}
  targets.forEach((target, index) => {
    const compare = data?.[`p${index}`]?.defaultBranchRef?.compare
    if (!compare || !Number.isInteger(compare.behindBy)) return
    results[target.key] = { newCommits: compare.behindBy, checkedAt }
  })
  return results
}

// GitHub answers a compare against a commit it does not have (an install
// baseline that was never pushed) by failing the whole document, without
// saying which alias failed. A failed check therefore asks once which compared
// commits GitHub has (a missing one reads as null, not an error) and compares
// only those: at most three queries, whatever the number of projects. A
// project whose commit GitHub lacks is left unanswered, never "up to date".
export function upstreamCommitsQuery(targets) {
  const parts = targets.map((target, index) => {
    const { owner, name } = repoParts(target.repo)
    return `p${index}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { object(oid: ${JSON.stringify(target.base)}) { oid } }`
  })
  return 'query { ' + parts.join(' ') + ' }'
}

// The whole online check. Returns { ok, results }; ok is false only when
// GitHub could not be asked at all (or failed for a reason other than a missing commit).
export async function checkUpstream(token, projects, now = new Date().toISOString(), read = fetchLiveStates) {
  const targets = upstreamCheckTargets(projects)
  const query = upstreamCheckQuery(targets)
  if (!query) return { ok: true, results: {} }
  const data = await read(token, query)
  if (data) return { ok: true, results: readUpstreamCheck(targets, data, now) }
  const present = await read(token, upstreamCommitsQuery(targets))
  if (!present) return { ok: false, results: {} }
  const known = targets.filter((_target, index) => present[`p${index}`]?.object?.oid)
  if (known.length === targets.length) return { ok: false, results: {} }
  if (!known.length) return { ok: true, results: {} }
  const retry = await read(token, upstreamCheckQuery(known))
  return retry ? { ok: true, results: readUpstreamCheck(known, retry, now) } : { ok: false, results: {} }
}
