// What an answer you already posted still covers, so the app does not ask you to answer it again. It covers only what was on GitHub when the
// answer's points were read (`asked_at`): a later review, a check that failed again, or an answer that does not say when, is still to answer.
// Pure, so every case is tested without a browser.
import { FAILING_CHECKS } from './collaboration.js'
import { CHECKS_REVIEWER, responseView } from './respond-result.js'

const lower = value => String(value || '').toLowerCase()
const NOTHING = { covers: () => false, checks: false }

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

// { covers(login, date), checks }: whether the posted answer covers what this person wrote at that time, and the failing checks.
export function answeredFor(responses, pr) {
  const view = responseView(responses, pr)
  const at = view?.status === 'posted' ? Date.parse(view.result.asked_at) : NaN
  if (Number.isNaN(at)) return NOTHING
  const named = new Set(view.result.points.map(point => lower(point.reviewer)))
  return { covers: (login, date) => named.has(lower(login)) && Date.parse(date) <= at, checks: named.has(lower(CHECKS_REVIEWER)) && failedBy(pr, at) }
}
