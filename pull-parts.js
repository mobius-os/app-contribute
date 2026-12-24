// The page of a PR is kept in parts: its description, its comments, a page of its files, one of its commits. There is one page for
// each PR, and each part remembers the version of the PR it was read for, so a PR that moves puts out of date only the parts that
// depend on what moved: a comment leaves the files as they are, and a check that finishes leaves the comments. What is out of date
// stays on the screen until its new answer is in (ui/PullRequestDetail.jsx), and `age` says so until then: an older answer is never
// passed off as the current one.
import { openThreads, rollupSignature } from './api.js'
import { conversationReads, readLatest } from './pull-details.js'

// What a part can depend on, as the PR in hand has it.
//   code    the head and base the PR is between
//   checks  how its checks stand
//   talk    when GitHub last updated it (a comment, a review, a label) and how many discussions are open: resolving one moves nothing else
const versionOf = pr => ({
  code: `${pr.headRefOid}:${pr.baseRefOid}:${pr.baseRefName}`,
  checks: rollupSignature(pr),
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

    // Whether a part must be read: it never was, the PR has moved on from it, or the owner asked GitHub again since (`confirm`).
    needs(key, pr, { confirm = true } = {}) {
      const entry = entries[key]
      if (!entry || entry.due || outdated(key, entry, versionOf(pr))) return true
      return confirm && entry.begun < confirmFrom && dependsOn(key, entry.error).length > 0
    },
    // What the screen says of a part it shows: '' it is this version's; 'other' it is of another head or base; 'asked' the owner asked
    // to read it again; 'moved' something else about the PR moved since. A part that only waits to be confirmed is this version's.
    age(key, pr) {
      const entry = entries[key]
      if (!entry) return ''
      const now = versionOf(pr)
      if (differs(key, entry, now).includes('code')) return 'other'
      return entry.due || (outdated(key, entry, now) ? 'moved' : '')
    },

    // Reads a part and shows its answer in place. A read still out for the same version is joined, and one for an older version gives way.
    // A read made `ahead` keeps only a whole answer; for what it could not get, a page opened meanwhile hears of it and reads itself.
    read(key, pr, load, { ahead = false } = {}) {
      const of = versionOf(pr), out = reads.get(key)?.entry
      if (out && !out.due && out.begun >= confirmFrom && !outdated(key, out, of)) return out.done
      const read = { of, begun: moment(), due: '' }
      const land = answer => show({ ...entries, [key]: { ...answer, loading: false, of, begun: read.begun, due: read.due } })
      const nothing = () => show({ ...entries })
      read.done = readLatest(reads, key, read, load, {
        data: data => (ahead && data.errors?.length ? nothing() : land({ data })),
        error: error => (ahead ? nothing() : land({ error: error.message, stale: error.code === 'stale' })),
      })
      return read.done
    },

    // GitHub can come back to what a part was read for (one discussion resolved, another opened; a check run again): once the PR was seen
    // to have moved on from a part, it is out of date until it is read again.
    moved(pr) {
      const now = versionOf(pr)
      for (const [key, entry] of [...Object.entries(entries), ...[...reads].map(([name, { entry: read }]) => [name, read])]) {
        if (!entry.due && outdated(key, entry, now)) entry.due = 'moved'
      }
    },
    // The owner asked GitHub again at `from` (Sync, an action of theirs): a part read before that is read once more when it is next shown.
    confirm(from) { confirmFrom = from; show({ ...entries }) },
    // The owner asked for these parts again: what they show stays until the new answer is in.
    again(keys) {
      for (const key of keys) if (entries[key]) entries[key].due = 'asked'
      show({ ...entries })
    },
    forget(unwanted) { show(Object.fromEntries(Object.entries(entries).filter(([key]) => !unwanted(key)))) },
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
