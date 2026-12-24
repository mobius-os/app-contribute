import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { searchCutOf } from '../api.js'
import { createDeskPulls } from '../desk-pulls.js'
import { sameLogin } from '../domain.js'
import { fetchIncomingReviews } from '../list-reads.js'
import { SAVED } from '../pull-store.js'

// The PRs of the Desk (desk-pulls.js): the ones that ask for the owner's review and the ones that involve them.
// Which PRs those are is a GitHub fact, `incoming`: the hub reads it on open, on Sync, when
// a review changed state and when its probe saw a request come or go or one of these PRs end, and on its own at most
// every five minutes. Each read asks one light question and then reads only the PRs
// that moved since what the app holds, the saved copy included (list-reads.js).
//   incoming   the rows; `more`: which search GitHub says it stopped short of in the last full read (api.js searchCutOf), null when it did not say
//   ready      the first read of this visit ended, with an answer or without
//   readOk     whether the last read came back; the hub settles a failed read without throwing
//   settle     a review the owner submitted answers its request: the row leaves Review requests now
//   add        PRs the owner sent ({ repo, number }) are listed from now on; `unread`: the ones no read has brought yet
//   restore    lays the last visit's rows under anything a read has already answered
// `connection()` is the GitHub account as last read, `state` its state as shown.
export function useDeskPulls({ hub, store, token, sendOnly, connection, state }) {
  const desk = useMemo(() => createDeskPulls(store), [store])
  const incoming = useSyncExternalStore(desk.subscribe, desk.rows)
  const unread = useSyncExternalStore(desk.subscribe, desk.unread)
  const [more, setMore] = useState(null)
  const [ready, setReady] = useState(false)
  const answered = useRef(false)
  const readOk = useRef(true)
  useEffect(() => {
    if (sendOnly) return undefined
    return hub.fact('incoming', {
      github: true,
      read: async ({ owned }) => {
        if (connection().state !== 'connected') return []
        const pulls = await fetchIncomingReviews(token, store, { fresh: owned, own: () => desk.rows().filter(pr => sameLogin(pr.author?.login, connection().login)) })
        // Not an empty list: that would clear every request. A failed read is reported to the hub
        // instead, which keeps it wanted and reads again after the cooldown.
        if (!pulls) throw new Error('The review requests could not be read')
        return pulls
      },
      apply: pulls => {
        answered.current = true
        readOk.current = true
        setMore(searchCutOf(pulls.pageInfo))
        if (connection().state === 'connected') desk.list(pulls)
        else desk.clear()
      },
      failed: () => { readOk.current = false }, // the list stays as it was
    })
  }, [hub, store, desk, token, sendOnly, connection])
  const refresh = useCallback(() => hub.refresh('incoming'), [hub])
  // Review requests count toward the first full sync, so the workspace never
  // opens with an empty inbox that fills in a beat later.
  useEffect(() => {
    if (sendOnly || state === 'checking') return
    Promise.resolve(refresh()).finally(() => setReady(true))
  }, [state, refresh, sendOnly])
  const restore = useCallback(copy => {
    if (answered.current) return
    store.take(copy, SAVED)
    desk.list(copy)
  }, [store, desk])
  return { incoming, unread, more, ready, readOk, refresh, settle: desk.settle, add: desk.add, restore }
}
