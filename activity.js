// What happened across the repositories, as one feed: who did what to which PR, the newest first. Pure: it reads only what the app already
// holds of the open PRs, and the PRs that merged this week (api.js fetchRecentMerges).
import { prKey } from './collaboration.js'
import { DESK_HISTORY_DAYS } from './storage.js'

const DAY = 24 * 60 * 60 * 1000
const REVIEW_VERBS = { APPROVED: 'approved', CHANGES_REQUESTED: 'asked for changes', COMMENTED: 'reviewed' }

// Everything GitHub says happened to one PR that the app holds: it was opened, each person's newest review, its latest comments, its merge.
function eventsOf({ project, pr }) {
  const at = value => Date.parse(value || '') || 0
  const event = (kind, verb, who, time) => ({ kind, verb, who: who || 'Someone', at: at(time), project, pr })
  return [
    event('open', pr.isDraft ? 'opened a draft' : 'opened', pr.author?.login, pr.createdAt),
    ...(pr.latestReviews?.nodes || []).filter(node => REVIEW_VERBS[node?.state])
      .map(node => ({ ...event('review', REVIEW_VERBS[node.state], node.author?.login, node.submittedAt), state: node.state })),
    ...(pr.comments?.nodes || []).filter(Boolean).map(node => event('comment', 'commented', node.author?.login, node.createdAt)),
    ...(pr.mergedAt ? [event('merge', 'merged', pr.mergedBy?.login || pr.author?.login, pr.mergedAt)] : []),
  ]
}

const dayOf = time => new Date(time).toDateString()

// The feed's rows. What one person did to one PR in the same way on the same day is one row, with how many times. A PR that merged a moment
// ago can still be among the open ones: the same thing at the same time, said by both copies, happened once.
export function activityEvents(rows, now = Date.now()) {
  const events = rows.flatMap(eventsOf).filter(event => event.at && event.at > now - DESK_HISTORY_DAYS * DAY).sort((a, b) => b.at - a.at)
  const said = new Map(), told = new Set()
  for (const event of events) {
    const what = [event.kind, event.verb, event.who, prKey(event.pr)].join('|')
    if (told.has(`${what}|${event.at}`)) continue
    told.add(`${what}|${event.at}`)
    const key = `${what}|${dayOf(event.at)}`
    const first = said.get(key)
    if (first) first.times += 1
    else said.set(key, { ...event, key, times: 1 })
  }
  return [...said.values()]
}

// The rows under the day they happened on, in their order.
export function byDay(events, now = Date.now()) {
  const names = new Map([[dayOf(now), 'Today'], [dayOf(now - DAY), 'Yesterday']])
  const days = new Map()
  for (const event of events) {
    const day = dayOf(event.at)
    if (!days.has(day)) days.set(day, { key: day, label: names.get(day) || new Date(event.at).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }), events: [] })
    days.get(day).events.push(event)
  }
  return [...days.values()]
}
