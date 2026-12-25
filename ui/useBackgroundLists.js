import { useCallback, useEffect, useMemo, useRef } from 'react'
import { newWanted, probePinned, pulseRefs, readListPass } from '../background-lists.js'
import { sameLogin } from '../domain.js'
import { githubPulse } from '../github-pulse.js'
import { listTiers } from '../list-tiers.js'
import { canReadAhead, readPageAhead } from '../pull-parts.js'
import { listCopyOf, listsForAccount, loadListCopy, saveListCopy } from '../repository-list-copy.js'
import { pullPage } from './useRepositoryList.js'

// The copy is written once things have settled, not at every change of lists that move while reads answer.
const SAVE_AFTER_MS = 3000
const FACT = 'repositoryLists'

// The last visit's lists open at once (restored when the app starts, unless they are another account's), and the next
// visit's are saved from what was read (`saving`: once the desk's own reads have answered and the account is known).
function useListCopy({ lists, sendOnly, saving, login }) {
  const copyLogin = useRef('')
  const loginRef = useRef(login)
  loginRef.current = login
  useEffect(() => {
    if (sendOnly) return undefined
    let cancelled = false
    void loadListCopy().then(copy => {
      if (cancelled || !copy) return
      copyLogin.current = copy.login
      lists.restore(listsForAccount(copy, loginRef.current))
    })
    return () => { cancelled = true }
  }, [sendOnly, lists])
  // Another account's lists are not this one's, whichever of the two answers first.
  useEffect(() => {
    if (login && copyLogin.current && !sameLogin(login, copyLogin.current)) lists.forgetRestored()
  }, [login, lists])
  useEffect(() => {
    if (!saving || !login) return undefined
    // What the file holds already (the lists of the last visit, unchanged) is not written again.
    let saved = JSON.stringify(listCopyOf({ login, lists: lists.listsToSave() }))
    let timer = null
    const save = () => {
      const copy = listCopyOf({ login, lists: lists.listsToSave() })
      const text = JSON.stringify(copy)
      if (text !== saved) void saveListCopy(copy).then(done => { if (done) saved = text })
    }
    // A list only confirmed current (the probe found nothing moved) changes nothing to save.
    const stop = lists.subscribe((repo, { confirmed }) => { if (confirmed) return; clearTimeout(timer); timer = setTimeout(save, SAVE_AFTER_MS) })
    return () => { stop(); clearTimeout(timer) }
  }, [saving, login, lists])
}

// The pages of the Desk's PRs are read ahead, so opening one shows it whole at once: one by one, so they never
// hold up what the owner waits for, and after the first few slowly enough to leave GitHub's limit a minute to what the owner does.
// A PR that moved is read ahead again, only the parts that moved with it.
const PAGES_WITHOUT_GAP = 6
const PAGE_GAP_MS = 8000
export function usePagesAhead({ hub, lists, token, enabled, pulls }) {
  const latest = useRef(pulls)
  latest.current = pulls
  useEffect(() => {
    if (!enabled) return undefined
    return hub.fact('pagesAhead', {
      github: true,
      read: async ({ paused }) => {
        const next = () => latest.current.find(pr => canReadAhead(pr, pullPage(lists, pr)))
        for (let pr = next(), read = 1; pr; pr = next(), read += 1) {
          if (paused()) throw new Error('Reading ahead paused')
          await readPageAhead(token, pr, pullPage(lists, pr))
          if (read >= PAGES_WITHOUT_GAP) await new Promise(resolve => setTimeout(resolve, PAGE_GAP_MS))
        }
      },
      apply: () => {},
      failed: () => {}, // a page that was not read ahead is read when it is opened
    })
  }, [hub, lists, token, enabled])
  useEffect(() => { if (enabled) void hub.changed('pagesAhead') }, [hub, enabled, pulls])
}

// The repositories' lists of open PRs (repository-lists.js) as the app keeps them. `lists` is the store the screens read.
//   copy      the last visit's lists open at once and the next visit's are saved (useListCopy)
//   tiers     once the owner's own PRs have answered (`started`) the hub reads the pinned repositories, then the active
//             ones, then the quiet ones that have open PRs (background-lists.js); with every rule of the hub's budget:
//             nothing while the frame is hidden, nothing once the account runs low
//   probe     the pinned repositories and the one on screen are asked every few seconds what moved, and only that is read again
// `syncLists()` is the owner's Sync: it brings every list up to date, in the background, without holding the Sync back.
export function useBackgroundLists({ hub, lists, token, sendOnly, connected, started, login, projects, pinned, runs, respondChats }) {
  const enabled = !sendOnly && connected
  useListCopy({ lists, sendOnly, saving: enabled && started, login })
  const tiers = useMemo(() => listTiers({ projects, pinned, login, runs, respondChats, openedAt: repo => lists.entry(repo).openedAt }), [projects, pinned, login, runs, respondChats, lists])
  const latest = useRef(null)
  latest.current = { tiers, token }
  const wanted = useRef(newWanted())
  const counted = useRef(new Set())

  useEffect(() => {
    if (!enabled) return undefined
    return hub.fact(FACT, {
      github: true,
      read: ({ paused }) => readListPass({ lists, token: latest.current.token, tiers: latest.current.tiers, paused, wanted: wanted.current, counted: counted.current }),
      apply: () => {},
      failed: () => {}, // what was not read is read by the next pass; the lists show what they last knew
    })
  }, [hub, lists, enabled])
  const syncLists = useCallback(() => {
    wanted.current.syncing = true
    return hub.refresh(FACT)
  }, [hub])

  // The first pass starts when the owner's own PRs have answered (`started`), so theirs come first. A repository the owner
  // pins, or one that becomes active, is read at once: a pass reads only what this visit has not read, so it costs one list.
  const tierKey = `${tiers.pinned}|${tiers.active}`
  useEffect(() => {
    if (enabled && started) void hub.changed(FACT)
  }, [hub, enabled, started, tierKey])

  // Each answer of the probe is compared with the lists themselves (probePinned), so what is behind is found again at the
  // next one however an earlier read ended; the hub's own comparison of answers has nothing to add. Its pulse is asked first,
  // except while a list is behind, and the probe is made whatever it says while GitHub works out whether a PR merges.
  const upToDate = useRef(false)
  useEffect(() => {
    if (!enabled || !started) return undefined
    const watched = () => [...new Set([...latest.current.tiers.pinned, ...lists.onScreen()])]
    return hub.watch(async () => {
      const behind = await probePinned(latest.current.token, watched(), lists)
      upToDate.current = behind?.length === 0
      if (behind?.length) {
        behind.forEach(repo => wanted.current.moved.add(repo))
        wanted.current.probed = true
        void hub.changed(FACT)
      }
      return behind && new Map()
    }, () => {}, 'lists', async () => {
      const beat = upToDate.current ? await githubPulse(latest.current.token, pulseRefs(watched(), lists)) : null
      return beat && { ...beat, again: lists.asksAgainSoon(watched()) }
    })
  }, [hub, lists, enabled, started])

  return { syncLists }
}
