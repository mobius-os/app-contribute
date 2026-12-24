// Exact reads of PRs whose answers go into the app's one copy of each PR (pull-store.js) as they land, and the rule that one move is read
// once: whoever finds a PR behind GitHub first lets the reads already out for it land, and reads only what is behind after them.
import { readExactPulls } from './api.js'

// Exact PRs are read in groups of this many, all at once (measured: three groups of ten answer in 2.6 s, a whole page as one read in 3.3 to
// 5.3 s). Others wait for a read of one group; a longer one (a review history) is not waited for: a row must not wait for all of it.
export const GROUP_SIZE = 10

export const refKey = ({ repo, number }) => `${String(repo).toLowerCase()}#${number}`

// Each ref ({ repo, number }) answers its PR as the app holds it once this read is in, or null when GitHub returned none.
export function readInto(store, token, refs, name) {
  const issued = store.issue()
  const read = readExactPulls(token, refs, name).then(pulls => {
    const taken = store.take(pulls.filter(Boolean), issued)
    return pulls.map(pr => pr && taken.shift())
  })
  if (refs.length <= GROUP_SIZE) store.reading(refs.map(refKey), issued, read)
  return read
}

// `act(found)` for what `find()` still names once no read of those PRs is out (`keysOf(found)`: their keys). It is called in the same turn
// as the last look, so two readers can never both conclude that nobody is reading a PR. `after`: what the owner asks for themselves (Sync, an
// action) never waits for a read that began before it, which can be slow and may not hold what they did: only for the ones asked after that number.
export async function onceLanded(store, find, keysOf, act, after) {
  for (;;) {
    const found = find(), out = store.landing(keysOf(found), after)
    if (!out) return act(found)
    await out
  }
}
