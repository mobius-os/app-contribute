// The page of a PR is kept in parts: its description, its comments, a page of its files, one of its commits. There is one page for
// each PR, and each part remembers the version of the PR it was read for, so a PR that moves puts out of date only the parts that
// depend on what moved: a comment leaves the files as they are, and a check that finishes leaves the comments. What is out of date
// stays on the screen until its new answer is in (ui/PullRequestDetail.jsx), and `age` says so until then: an older answer is never
// passed off as the current one.
import { failedSuites, openThreads, rollupSignature } from './api.js'
import { conversationReads, readLatest } from './pull-details.js'

// What a part can depend on, as the PR in hand has it.
//   code    the head and base the PR is between
//   checks  how its checks stand, and when the failed ones ran
//   talk    when GitHub last updated it (a comment, a review, a label) and how many discussions are open: resolving one moves nothing else
const versionOf = pr => ({
  code: `${pr.headRefOid}:${pr.baseRefOid}:${pr.baseRefName}`,
  checks: `${rollupSignature(pr)}|${failedSuites(pr)}`,
  talk: `${pr.updatedAt || ''}:${openThreads(pr)}`,
  at: pr.updatedAt || '',
})
const CONVERSATION = ['code', 'talk']
const DEPENDS_ON = { files: ['code'], commit: [], commits: ['code', 'checks'], checks: ['code', 'checks'] }
// A failure is no answer: it is tried again as soon as the PR moves at all.
const dependsOn = (key, failed) => [...(DEPENDS_ON[key.split(':')[0]] || CONVERSATION), ...(failed ? CONVERSATION : [])]

export const versionKey = (pr, facts = ['code', 'checks', 'talk']) => { const version = versionOf(pr); return facts.map(fact => version[fact]).join('|') }

let moments = 0
// A place in the order of reads: a read that begins after it has seen what the owner did before it.
export const moment = () => ++moments

// Just after a push GitHub can still answer for the version before it: an answer of another version is asked for again this often, this far
// apart, before it is believed. The same goes for an answer that says it is older (`asOf`, when GitHub had last updated the PR it read) than
// the PR in hand: a review in between is missing from it, so it ends as a failure and is never shown as the current one.
const LAG_TRIES = 2
const LAG_MS = 1500
const pause = (ms, signal) => new Promise(resolve => {
  const timer = setTimeout(resolve, ms)
  signal.addEventListener('abort', () => { clearTimeout(timer); resolve() }, { once: true })
})
async function notBefore(at, load, signal) {
  const data = await load(signal)
  if (Date.parse(data?.asOf || '') < Date.parse(at)) throw Object.assign(new Error('GitHub answered with an older copy of this PR.'), { code: 'behind' })
  return data
}
async function pastTheLag(load, signal, doubt) {
  for (let tries = LAG_TRIES; ; tries -= 1) {
    try { return await load(signal) } catch (error) {
      if (!['stale', 'behind'].includes(error.code) || !tries || signal.aborted) throw error
      if (error.code === 'stale') doubt()
      await pause(LAG_MS, signal)
      if (signal.aborted) throw error
    }
  }
}

export function createPullPage() {
  const listeners = new Set()
  const reads = new Map()
  let entries = {}
  let confirmFrom = 0
  const show = next => { entries = next; for (const listener of listeners) listener() }

  const differs = (key, { of, error }, now) => dependsOn(key, error).filter(fact => of[fact] !== now[fact])
  // A part read for a newer PR than the one in hand is not out of date: the list the PR came from is, and it is being read.
  const outdated = (key, entry, now) => entry.of.at <= now.at && differs(key, entry, now).length > 0

  return {
    // The version the first tab was last read ahead for, whatever came of it (readPageAhead).
    aheadOf: '',
    entries: () => entries,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener) },
    // Whether the page is on the screen: it reads what it needs itself.
    shown: () => listeners.size > 0,

    // Whether a part must be read: it never was, the PR has moved on from it, the owner asked for it again, or (`confirm`) for everything.
    needs(key, pr, { confirm = true } = {}) {
      const entry = entries[key]
      if (!entry || entry.moved || entry.asked || outdated(key, entry, versionOf(pr))) return true
      return confirm && entry.begun < confirmFrom && dependsOn(key, entry.error).length > 0
    },
    // What the screen says of a part: '' it is this version's; 'other' it is of another head or base, or GitHub just answered for another;
    // 'asked' the owner asked to read it again; 'moved' something else about the PR moved since. A part that only waits to be confirmed is
    // this version's.
    age(key, pr) {
      const entry = entries[key]
      if (reads.get(key)?.entry.doubted) return 'other'
      if (!entry) return ''
      const now = versionOf(pr)
      if (differs(key, entry, now).includes('code')) return 'other'
      return entry.asked ? 'asked' : entry.moved || outdated(key, entry, now) ? 'moved' : ''
    },

    // Reads a part and shows its answer in place. A read still out for the same version is joined, and one for an older version gives way.
    // A read made `ahead` keeps only a whole answer; for what it could not get, a page opened meanwhile hears of it and reads itself.
    read(key, pr, load, { ahead = false } = {}) {
      const of = versionOf(pr), out = reads.get(key)?.entry
      if (out && !out.moved && out.begun >= confirmFrom && !outdated(key, out, of)) return out.done
      const read = { of, begun: moment(), moved: false, doubted: false }
      const same = () => show({ ...entries })
      // An answer that is still this version's stays when the read got nothing, or less than it holds: nothing says that it is old. It counts
      // as read, so a failure is not tried for ever, and the failure is told only to an owner who asked for just this part (`failed`).
      const land = answer => {
        const kept = entries[key], errors = answer.error ? [answer.error] : answer.data.errors || []
        const less = answer.error || errors.length > (kept?.data?.errors?.length || 0)
        const stays = kept?.data && less && !answer.stale && !kept.moved && !outdated(key, kept, of)
        const next = stays ? { ...kept, failed: kept.asked ? errors : kept.failed } : { ...answer, loading: false, of }
        show({ ...entries, [key]: { ...next, begun: read.begun, moved: read.moved, asked: false } })
      }
      const current = signal => notBefore(of.at, load, signal)
      const asking = ahead ? current : signal => pastTheLag(current, signal, () => { read.doubted = true; same() })
      read.done = readLatest(reads, key, read, asking, {
        data: data => (ahead && data.errors?.length ? same() : land({ data })),
        error: error => (ahead ? same() : land({ error: error.message, stale: error.code === 'stale' })),
      })
      return read.done
    },

    // GitHub can come back to what a part was read for (one discussion resolved, another opened; a check run again): once the PR was seen
    // to have moved on from a part, it is out of date until it is read again.
    moved(pr) {
      const now = versionOf(pr)
      for (const [key, entry] of [...Object.entries(entries), ...[...reads].map(([name, { entry: read }]) => [name, read])]) {
        if (outdated(key, entry, now)) entry.moved = true
      }
    },
    // The owner asked GitHub again at `from` (Sync, an action of theirs): a part read before that is read once more when it is next shown.
    confirm(from) { confirmFrom = from; show({ ...entries }) },
    // The owner asked for these parts again: what they show stays until the new answer is in. A read that is out began before they asked, so
    // it is not the answer.
    again(keys) {
      for (const key of keys) {
        if (entries[key]) entries[key].asked = true
        if (reads.has(key)) reads.get(key).entry.moved = true
      }
      show({ ...entries })
    },
  }
}

const readsAhead = (token, pr, page) => (page.shown() || page.aheadOf === versionKey(pr, CONVERSATION) ? []
  : Object.entries(conversationReads(token, pr)).filter(([key]) => page.needs(key, pr, { confirm: false })))
export const canReadAhead = (pr, page) => readsAhead(null, pr, page).length > 0

// Reads the first tab of a PR's page before it is opened, once for each version of the PR, and only the parts the page lacks or holds out
// of date. A Sync asks for none of it again: that is read when the page is opened. What fails is left for the page to read, and to report.
export function readPageAhead(token, pr, page) {
  const wanted = readsAhead(token, pr, page)
  if (wanted.length) page.aheadOf = versionKey(pr, CONVERSATION)
  return Promise.all(wanted.map(([key, load]) => page.read(key, pr, load, { ahead: true })))
}
