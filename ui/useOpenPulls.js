import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { prKey } from '../collaboration.js'
import { isOpenPull } from '../pull-view.js'
import { useRepositoryLists } from './useRepositoryList.js'

// The lists move many times while they are read; what stands on them is drawn at most this often.
const DRAW_MS = 250

// Every open PR of these repositories, the latest activity first, out of the lists the app keeps of each (repository-lists.js): nothing is read
// for it. `reading` names how many repositories have no answer yet, `cut` the ones whose list goes on past the page the app holds, `failed`
// the ones whose read failed with nothing to show. PRs the desk read besides (`incoming`) are here too, before their repository's list answers.
export function useOpenPulls(projects) {
  const lists = useRepositoryLists()
  const [version, setVersion] = useState(0)
  const timer = useRef(null)
  const draw = useCallback(() => { timer.current ||= setTimeout(() => { timer.current = null; setVersion(count => count + 1) }, DRAW_MS) }, [])
  useEffect(() => { const stop = lists.subscribe(draw); return () => { stop(); clearTimeout(timer.current); timer.current = null } }, [lists, draw])
  return useMemo(() => {
    const seen = new Set(), rows = [], cut = []
    let reading = 0, failed = 0
    for (const project of projects) {
      const repo = project.canonical_repo
      if (!repo) continue
      const list = lists.entry(repo)
      const listed = list.listed ? list.view.inventory.map(key => list.view.rows.get(key)?.pr).filter(Boolean) : []
      // The desk's own read of a PR flags what the list cannot know: that GitHub asks for the owner's review.
      const incoming = new Map((project.incomingReviews || []).map(pr => [prKey(pr), pr]))
      for (const pr of [...listed, ...incoming.values()]) {
        const key = prKey(pr)
        if (seen.has(key) || !isOpenPull(pr)) continue
        seen.add(key)
        rows.push({ project, pr: incoming.get(key) || pr })
      }
      if (!list.settled && !list.listed) reading += 1
      else if (!list.listed) failed += 1
      if (list.listed && list.data.hasNextPage) cut.push({ project, total: list.data.total })
    }
    rows.sort((a, b) => (Date.parse(b.pr.updatedAt || '') || 0) - (Date.parse(a.pr.updatedAt || '') || 0))
    return { rows, reading, cut, failed }
  }, [projects, lists, version])
}
