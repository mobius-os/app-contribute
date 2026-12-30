// How a repository is growing, from GitHub's own counts: PRs merged and issues opened and closed in each week or month, its stars as they came,
// how long a PR takes to merge and who merges most. Pure but for `loadRepoStats`; one cheap read answers a whole period.
import { runGraphql } from './api.js'

export const PERIODS = { quarter: { label: '3 months', buckets: 13, unit: 'week' }, year: { label: '1 year', buckets: 12, unit: 'month' } }
const DAY = 24 * 60 * 60 * 1000
const RECENT = 100
const STAR_PAGES = 5
const NAME = /^[\w.-]+\/[\w.-]+$/

const isoDay = time => new Date(time).toISOString().slice(0, 10)
const at = (year, month, day = 1) => Date.UTC(year, month, day)

// The weeks (seven days each, the last ending today) or calendar months of a period, oldest first, as { start, end } days in UTC, both
// included. What ended before the repository was made is left out: a flat run of zeros would say something that is not so.
export function statBuckets(period, now, created = '') {
  const { buckets, unit } = PERIODS[period]
  const today = Date.parse(isoDay(now))
  const month = new Date(today)
  const all = Array.from({ length: buckets }, (_, index) => {
    const back = buckets - 1 - index
    if (unit === 'week') return { start: today - (back * 7 + 6) * DAY, end: today - back * 7 * DAY }
    return { start: at(month.getUTCFullYear(), month.getUTCMonth() - back), end: Math.min(today, at(month.getUTCFullYear(), month.getUTCMonth() - back + 1) - DAY) }
  })
  const made = Date.parse(created)
  const lived = Number.isFinite(made) ? all.filter(({ end }) => end + DAY > made) : all
  return lived.map(({ start, end }) => ({ start: isoDay(start), end: isoDay(end), unit }))
}

const dayWords = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
const monthWords = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' })
export const bucketWords = ({ start, end, unit }) => (unit === 'month' ? monthWords.format(new Date(start)) : dayWords.formatRange(new Date(start), new Date(end)))

const COUNTS = { merged: 'is:pr merged', opened: 'is:issue created', closed: 'is:issue closed' }
export function countsQuery(repo, buckets) {
  const searches = buckets.flatMap(({ start, end }, index) => Object.entries(COUNTS).map(([key, words]) => `${key}${index}: search(type: ISSUE, query: "repo:${repo} ${words}:${start}..${end}") { issueCount }`))
  return `query { ${searches.join('\n')} }`
}

const STARS = before => `stargazers(last: 100${before ? `, before: "${before}"` : ''}) { pageInfo { hasPreviousPage startCursor } edges { starredAt } }`
const inRepository = (repo, body) => {
  const [owner, name] = repo.split('/')
  return `query { rateLimit { remaining } repository(owner: "${owner}", name: "${name}") { ${body} } }`
}
const nowQuery = repo => inRepository(repo, `createdAt stargazerCount forkCount issues(states: OPEN) { totalCount } pullRequests(states: OPEN) { totalCount }
  merged: pullRequests(states: MERGED) { totalCount } ${STARS()}
  recent: pullRequests(states: MERGED, first: ${RECENT}, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { createdAt mergedAt author { login } } }`)

// How many there were at the end of each bucket, from how many there are now and what came (and went) after it.
export function standingAt(now, buckets, change) {
  const totals = []
  let count = now
  for (let index = buckets.length - 1; index >= 0; index -= 1) {
    totals[index] = count
    count -= change[index]
  }
  return totals
}

const inBucket = ({ start, end }, moment) => moment.slice(0, 10) >= start && moment.slice(0, 10) <= end

export const median = values => {
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1
  return !sorted.length ? null : sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

// "40 min", "3 h", "2.5 days": a duration as one short figure.
export function durationWords(ms) {
  if (ms == null) return ''
  const minutes = ms / 60000
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`
  return `${Number((minutes / 1440).toFixed(1))} days`
}

export function mergers(nodes, shown = 6) {
  const counts = new Map()
  for (const { author } of nodes) if (author?.login) counts.set(author.login, (counts.get(author.login) || 0) + 1)
  return [...counts].map(([login, count]) => ({ login, count })).sort((a, b) => b.count - a.count || a.login.localeCompare(b.login)).slice(0, shown)
}

// The three answers as what the tab draws.
export function readStats({ now, counts, stars, buckets }) {
  const row = key => buckets.map((_, index) => counts[`${key}${index}`].issueCount)
  const merged = row('merged'), opened = row('opened'), closed = row('closed')
  const starred = stars && buckets.map(bucket => stars.filter(moment => inBucket(bucket, moment)).length)
  const recent = (now.recent?.nodes || []).filter(pr => pr?.mergedAt && pr.createdAt)
  return {
    buckets, merged, opened, closed,
    openIssues: standingAt(now.issues.totalCount, buckets, opened.map((count, index) => count - closed[index])),
    stars: starred && standingAt(now.stargazerCount, buckets, starred), newStars: starred && starred.reduce((sum, count) => sum + count, 0),
    totals: { stars: now.stargazerCount, forks: now.forkCount, openPulls: now.pullRequests.totalCount, openIssues: now.issues.totalCount, merged: now.merged.totalCount },
    timeToMerge: median(recent.map(pr => Date.parse(pr.mergedAt) - Date.parse(pr.createdAt))), recentCount: recent.length, mergers: mergers(recent),
  }
}

// Every star since the first day drawn, read back from the newest a page at a time; null when there are more than the pages reach or a page
// did not come, since a line drawn from half of them would be wrong.
async function starsSince(ask, repo, first, since) {
  const moments = []
  let page = first
  for (let pages = 1; ; pages += 1) {
    if (!page) return null
    const found = (page.edges || []).map(edge => edge?.starredAt).filter(Boolean)
    moments.push(...found)
    if (!page.pageInfo?.hasPreviousPage || !found.length || found[0].slice(0, 10) < since) break
    if (pages >= STAR_PAGES) return null
    page = (await ask(inRepository(repo, STARS(page.pageInfo.startCursor))))?.repository?.stargazers
  }
  return moments
}

// GitHub can answer some of the searches and leave the others out without an error. A count that is missing is not nought.
const isWhole = (counts, buckets) => !!counts && buckets.every((_, index) => Object.keys(COUNTS).every(key => Number.isFinite(counts[`${key}${index}`]?.issueCount)))

// Null when what the tab draws could not all be read.
export async function loadRepoStats(token, repo, period, { now = Date.now(), ask = query => runGraphql(token, query) } = {}) {
  if (!NAME.test(repo)) return null
  const facts = (await ask(nowQuery(repo)))?.repository
  if (!facts) return null
  const buckets = statBuckets(period, now, facts.createdAt)
  const [counts, stars] = await Promise.all([ask(countsQuery(repo, buckets)), starsSince(ask, repo, facts.stargazers, buckets[0].start)])
  return isWhole(counts, buckets) ? readStats({ now: facts, counts, stars, buckets }) : null
}
