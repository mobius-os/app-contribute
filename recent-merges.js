import { prKey } from './collaboration.js'

const FRESH_MS = 3 * 60 * 1000
const BLANK = { asked: '', login: '', at: 0, reading: false, failed: false, cut: false, pulls: [] }
const newest = pulls => [...new Map([...pulls].reverse().map(pr => [prKey(pr), pr])).values()].reverse()

// The last answer about recent merges, kept for as long as the page lives and shared by every view that shows them: a view opened again
// shows it at once, joins a read that is still under way, and asks GitHub again only when an answer is old or a part of the last read failed.
// It belongs to one GitHub account; another account starts empty. `fetchMerges(token, repos, since, onPulls)` is api.js fetchRecentMerges.
export function createRecentMerges(fetchMerges, now = Date.now) {
  let last = BLANK
  const watchers = new Set()
  const keep = next => { last = next; for (const show of watchers) show(next) }
  return {
    of: login => (last.login === login ? last : BLANK),
    watch(show) { watchers.add(show); return () => watchers.delete(show) },
    read({ login = '', repos, since, token, refreshKey = 0 }) {
      const asked = `${login}@${refreshKey}@${repos.join('|')}`
      if (last.asked === asked && (last.reading || now() - last.at < FRESH_MS)) return
      const before = last.login === login ? last.pulls : []
      keep({ asked, login, at: 0, reading: true, failed: false, cut: false, pulls: before })
      // A repeated read only replaces what is shown when it knows as much, so the list never shrinks and grows again.
      const show = pulls => { if (last.asked === asked) keep({ ...last, pulls: before.length > pulls.length ? newest([...pulls, ...before]) : pulls }) }
      const end = ({ failed, cut }) => { if (last.asked === asked) keep({ ...last, at: failed ? 0 : now(), reading: false, failed, cut }) }
      void fetchMerges(token, repos, since, show).then(end, () => end({ failed: true, cut: false }))
    },
  }
}
