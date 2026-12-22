import { useEffect, useState } from 'react'
import { checkRows } from '../pull-checks.js'

// GitHub hands out checks a page at a time, in no order of result, so "See failing checks" cannot count on page 1: once
// started, this walks on while the page read has no failing check and more remain. Leaving Checks or a failed read ends it.
export function useFailingCheckSearch({ onChecks, view, onPage }) {
  const [searching, setSearching] = useState(false)
  useEffect(() => {
    if (!searching || (onChecks && view.loading)) return
    const data = onChecks ? view.data : null
    if (data?.hasMore && !checkRows(data).some(row => row.state === 'failing')) onPage(data.page + 1)
    else setSearching(false)
  }, [searching, onChecks, view])
  return () => setSearching(true)
}
