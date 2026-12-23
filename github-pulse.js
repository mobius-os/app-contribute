// The free question asked before every change probe (refresh.js): has anything here moved? GitHub answers "unchanged"
// (304) to a question asked again with its ETag and does not count it, so while nothing moves only the full probe costs. It covers what moves a
// PR's own update time and the checks still running; what it cannot see (a resolved discussion, a base's new tip, checks started
// again) is found by the full probe, which still runs every SYNC_POLICY.probeFullMs.
import { fetchEtag } from './api.js'
import { checkSummary } from './collaboration.js'

// Two watchers that ask about the same thing this close together share one answer.
const SHARED_MS = 5000
// More questions than this at once would crowd the platform's own limit a minute: the full probe asks for all of them at once.
const MOST_PATHS = 10

// The head whose checks are still running, or undefined: their progress moves nothing else on the PR.
export function runningHead(pr) {
  const checks = checkSummary(pr)
  return checks && checks.passed + checks.failed < checks.total ? pr.headRefOid : undefined
}

// The repository's last updated PR stands for all of them: whichever moves becomes the last updated.
const pullsPath = ({ repo }) => `repos/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=1`
const checksPath = ({ repo, head }) => `repos/${repo}/commits/${head}/check-runs?per_page=100`
const distinct = paths => [...new Set(paths)].sort()

// Answers pulse(token, refs): how the repositories ({ repo }) and the running checks ({ repo, head }) stand, as { pulls, checks }:
// a string each, the same until one moves. Null when GitHub did not say, so the caller probes in full.
export function createGithubPulse({ read = fetchEtag, now = () => Date.now() } = {}) {
  const answers = new Map()
  function etagOf(token, path) {
    const last = answers.get(path)
    if (last && now() - last.at < SHARED_MS) return last.etag
    const etag = Promise.resolve(last?.etag).then(known => read(token, path, known))
    answers.set(path, { at: now(), etag })
    return etag
  }
  return async (token, refs) => {
    const pulls = distinct(refs.map(pullsPath)), checks = distinct(refs.filter(ref => ref.head).map(checksPath))
    if (!pulls.length || pulls.length + checks.length > MOST_PATHS) return null
    const [pullTags, checkTags] = await Promise.all([pulls, checks].map(paths => Promise.all(paths.map(path => etagOf(token, path)))))
    if (![...pullTags, ...checkTags].every(Boolean)) return null
    return { pulls: JSON.stringify([pulls, pullTags]), checks: JSON.stringify([checks, checkTags]) }
  }
}
export const githubPulse = createGithubPulse()
