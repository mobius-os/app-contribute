import { useEffect, useMemo, useState } from 'react'
import { fetchRecentMerges } from '../api.js'
import { createRecentMerges } from '../recent-merges.js'
import { DESK_HISTORY_DAYS } from '../storage.js'

const WINDOW_MS = DESK_HISTORY_DAYS * 24 * 60 * 60 * 1000
const merges = createRecentMerges(fetchRecentMerges)

// The PRs that merged this week across these repositories, read when a view that shows them opens and again on Sync (`refreshKey`).
// `failed`: a part or all of them could not be read. `cut`: more merged than are read here.
export function useRecentMerges({ projects, login, token, connected, refreshKey }) {
  const repos = useMemo(() => [...new Set(projects.map(project => project.canonical_repo).filter(Boolean))].sort(), [projects])
  const asked = repos.join('|')
  const [, redraw] = useState(null)
  useEffect(() => merges.watch(redraw), [])
  useEffect(() => {
    if (connected && asked) merges.read({ login, repos, since: new Date(Date.now() - WINDOW_MS).toISOString().slice(0, 10), token, refreshKey })
  }, [asked, login, token, connected, refreshKey])
  const answer = merges.of(login)
  return useMemo(() => {
    const since = Date.now() - WINDOW_MS
    const byRepo = new Map(projects.filter(project => project.canonical_repo).map(project => [project.canonical_repo.toLowerCase(), project]))
    const rows = answer.pulls.filter(pr => Date.parse(pr.mergedAt) >= since)
      .map(pr => ({ pr, project: byRepo.get(pr.repository.nameWithOwner.toLowerCase()) })).filter(row => row.project)
      .sort((a, b) => Date.parse(b.pr.mergedAt) - Date.parse(a.pr.mergedAt))
    return { rows, reading: answer.reading, failed: answer.failed, cut: answer.cut }
  }, [answer, projects])
}
