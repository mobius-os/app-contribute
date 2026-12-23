// What the sync hub does for the repositories' lists (ui/useBackgroundLists.js): reads them before anyone opens them,
// by tier (list-tiers.js), one at a time, and keeps the pinned ones current from a probe. The lists themselves,
// and how each is read, are repository-lists.js's.
import { runningHead } from './github-pulse.js'
import { readListProbe, readOpenCounts } from './list-reads.js'

const PAUSED = 'Background reading paused'

// What the next pass is asked to do besides its own work: `moved` the pinned repositories the probe found behind GitHub,
// `probed` that the pass was started by the probe (so it only brings those up to date), `syncing` the owner's Sync.
export const newWanted = () => ({ moved: new Set(), probed: false, syncing: false })

// One pass, as far as the hub lets it go (`paused()` is true when the frame is hidden or the account low on points):
//   `wanted.moved`  brought up to date from what moved (a probe's pass does nothing else, so it never skips the hub's cooldown)
//   pinned, then active, each not yet read this visit: from what moved since the last visit's copy (or, with no list yet, by its titles first)
//   quiet      one question for how many open PRs each has, so the empty ones show their empty list without a read; the others are read last
// `wanted.syncing` is the owner's Sync: what was read already is brought up to date from what moved. A repository whose
// read failed does not stop the others; the pass then fails as a whole, so the hub reads it again after its cooldown, and
// what the pass was asked to bring up to date (`wanted`) is asked again with it. `counted` holds the quiet repositories
// GitHub gave a count for this visit. One it left out of its answer is read directly in the same pass. When it gave no
// counts at all, or that read failed, the pass fails too, but only those counts are asked again.
export async function readListPass({ lists, token, tiers, paused, wanted, counted = new Set() }) {
  const asked = { moved: [...wanted.moved], probed: wanted.probed, syncing: wanted.syncing }
  Object.assign(wanted, { moved: new Set(), probed: false, syncing: false })
  const askAgain = () => { asked.moved.forEach(repo => wanted.moved.add(repo)); wanted.syncing ||= asked.syncing }
  let left
  try { left = await pass({ lists, token, tiers, paused, counted, ...asked }) } catch (error) { askAgain(); throw error }
  // What is only owed (`owed`: a count, or a list nothing has read) is found by the next pass itself: the lists that did answer are not read again.
  if (left.lists) askAgain()
  if (left.lists || left.owed) throw new Error('Some lists of pull requests could not be read')
}

// How many lists are read at once: each shows itself as it answers, and the reads stay far below the platform's limit a minute.
const AT_ONCE = 3

async function pass({ lists, token, tiers, paused, counted, moved, probed, syncing }) {
  // `fresh`: the owner's Sync is theirs, so it reads even a list they paged past; an automatic pass leaves such a list alone.
  const attempt = (repo, probe) => lists.read(repo, { token, how: 'reconcile', fresh: syncing, probe }).then(() => true, () => false)
  // The probe tells what moved in every list there is to show; each list then reads only that, or its titles when it has none yet.
  // Tells whether every one of them was read.
  const readAll = async repos => {
    if (!repos.length) return true
    if (paused()) throw new Error(PAUSED)
    const probes = await readListProbe(token, repos.filter(repo => lists.entry(repo).listed), { threads: true }).catch(() => new Map())
    // What GitHub did not answer for is not asked again list by list: the next pass asks it.
    const readable = repos.filter(repo => !lists.entry(repo).listed || probes.has(repo.toLowerCase()))
    let whole = readable.length === repos.length
    for (let at = 0; at < readable.length; at += AT_ONCE) {
      if (paused()) throw new Error(PAUSED)
      const read = await Promise.all(readable.slice(at, at + AT_ONCE).map(repo => attempt(repo, probes.get(repo.toLowerCase()))))
      whole &&= read.every(Boolean)
    }
    return whole
  }
  const due = repos => repos.filter(repo => !lists.entry(repo).sessionRead || (syncing && !moved.includes(repo)))
  const movedRead = await readAll(moved)
  const own = due([...tiers.pinned, ...tiers.active])
  const unknown = tiers.quiet.filter(repo => !lists.entry(repo).sessionRead && (syncing || !counted.has(repo)))
  // A probe's pass reads nothing else, but a list or a count still owed keeps the hub's next pass: this one's success must not cancel it.
  if (probed && !syncing) return { lists: !movedRead, owed: own.length + unknown.length > 0 }
  const ownRead = await readAll(own)
  let leftOut = []
  if (unknown.length) {
    if (paused()) throw new Error(PAUSED)
    unknown.forEach(repo => counted.delete(repo))
    const counts = await readOpenCounts(token, unknown).catch(() => new Map())
    lists.applyCounts(counts)
    unknown.filter(repo => counts.has(repo)).forEach(repo => counted.add(repo))
    // No answer at all is an outage: reading every repository instead would only add to it.
    if (counts.size) leftOut = unknown.filter(repo => !counts.has(repo))
  }
  // Last, the quiet repositories that have open PRs, and for a Sync those read without a count, so in the end every list is as GitHub has it.
  const quietRead = await readAll(due(tiers.quiet.filter(repo => (counted.has(repo) || lists.entry(repo).sessionRead) && !lists.entry(repo).counted)))
  await readAll(leftOut)
  return { lists: !(movedRead && ownRead && quietRead), owed: unknown.some(repo => !counted.has(repo) && !lists.entry(repo).sessionRead) }
}

// Asks GitHub about the pinned repositories, and tells which of their lists are behind it (a PR moved, came or went since
// the list was read); a list that is not is confirmed current as of now. The same is asked at every probe, so a list
// that was not brought up to date (the read failed or was stopped) is found behind again at the next one. A repository
// GitHub did not answer for is neither; null when it answered for none, so a failed probe is never a change.
export async function probePinned(token, repos, lists) {
  if (!repos.length) return null
  const probes = await readListProbe(token, repos).catch(() => null)
  if (!probes?.size) return null
  return [...probes].filter(([repo, probe]) => lists.checkAgainst(repo, probe) === 'behind').map(([repo]) => repo)
}

// What the pulse (github-pulse.js) asks about for these repositories: each of them, and the checks still running on the PRs it lists.
export const pulseRefs = (repos, lists) => repos.flatMap(repo => [{ repo }, ...[...lists.entry(repo).view.rows.values()].map(({ pr }) => ({ repo, head: runningHead(pr) })).filter(ref => ref.head)])
