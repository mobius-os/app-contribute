// What the answers you posted still cover, so the app does not ask you to answer it again. An answer covers what was ticked for it (`asked`)
// as it was on GitHub when its points were read (`asked_at`): a later review, a check that failed again, a point you left unticked, or an
// answer that does not say what or when, is still to answer. Pure, so every case is tested without a browser.
import { FAILING_CHECKS } from './collaboration.js'
import { responseFor } from './respond-result.js'

// How an answer names one thing it took on: 'changes:sam' (the change request), 'reviews:sam' (reviews that only comment), 'comments:sam'
// (comments on the PR itself) and 'checks'. Discussion threads are not named: who spoke last in one already says whether it waits.
export const askedKey = (kind, login = '') => (login ? `${kind}:${login.toLowerCase()}` : kind)

// When each of them was last read by an answer that was posted, by that name. The saved answer also carries what the posted answers before it
// covered (`covered`, respond_result.py): that holds while this one waits, is discarded or fails. Another version of the PR has none.
function answeredAt(responses, pr) {
  const result = responseFor(responses, pr)?.result
  if (!result || ![result.pr.head_sha, result.tip_sha].includes(pr.headRefOid)) return {}
  const own = result.state === 'posted' ? (result.asked || []).map(key => [key, result.asked_at]) : []
  return { ...result.covered, ...Object.fromEntries(own) }
}

// Whether every failing check of the version shown had failed by `at`. A check suite's own time moves when it runs again. A failing commit
// status has no such time here, and a list that is not whole could hide a newer failure: neither is ever taken as answered.
function failedBy(pr, at) {
  const commit = pr?.commits?.nodes?.at(-1)?.commit
  const suites = commit?.checkSuites, statuses = commit?.statusCheckRollup?.contexts?.statusContextCountsByState
  if (!Array.isArray(suites?.nodes) || suites.totalCount > suites.nodes.length || !Array.isArray(statuses)) return false
  if (statuses.some(status => FAILING_CHECKS.has(status.state) && status.count > 0)) return false
  const failing = suites.nodes.filter(suite => FAILING_CHECKS.has(suite?.conclusion))
  return failing.length > 0 && failing.every(suite => Date.parse(suite.updatedAt) <= at)
}

// { covers(kind, login, date), checks }: whether a posted answer covers what this person said that way at that time, and the failing checks.
export function answeredFor(responses, pr) {
  const at = answeredAt(responses, pr)
  return { covers: (kind, login, date) => Date.parse(date) <= Date.parse(at[askedKey(kind, login)]), checks: failedBy(pr, Date.parse(at[askedKey('checks')])) }
}
