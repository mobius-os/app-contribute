import { useEffect, useState } from 'react'
import { fetchEndedPulls, validPullRef } from '../api.js'
import { feedbackPull, pullKey } from '../desk.js'

const NONE = new Set()

// The PRs that are over while their record still asks the owner for something: the record hears of a merge only at the platform's next look, so
// GitHub is asked once for the PRs of saved cards that are not among the owner's open ones (`open`), again when those change and on Sync.
export function useEndedPulls({ decisions, open, token, connected, refreshKey }) {
  const [ended, setEnded] = useState(NONE)
  const listed = new Set(open.map(pullKey))
  const asked = [...new Map(decisions.map(feedbackPull).filter(Boolean).map(pr => [pullKey(pr), { repo: pr.repository.nameWithOwner, number: pr.number }]))]
    .filter(([key, ref]) => !listed.has(key) && validPullRef(ref)).map(([, ref]) => ref)
  const key = asked.map(ref => `${ref.repo}#${ref.number}`).sort().join('|')
  useEffect(() => {
    if (!connected || !key) return undefined
    let gone = false
    void fetchEndedPulls(token, asked).then(answer => { if (answer && !gone) setEnded(answer) })
    return () => { gone = true }
  }, [key, token, connected, refreshKey])
  return ended
}
