import { useEffect, useState } from 'react'
import { checkRows } from '../pull-checks.js'

// GitHub hands out checks a page at a time, in no order of result, so "See failing checks" cannot count on page 1: once
// started, this walks on past pages that were read whole and have no failing check. A half-read page (one source failed)
// may be hiding one, so the search waits there, beside its error and Retry. Leaving Checks, paging by hand or a read
// that failed altogether ends it.
export function useFailingCheckSearch({ onChecks, view, onPage }) {
  const [searchPage, setSearchPage] = useState(null)
  useEffect(() => {
    if (searchPage === null || (onChecks && view.loading)) return
    const data = onChecks ? view.data : null
    if (data?.page !== searchPage) { setSearchPage(null); return }
    const found = checkRows(data).some(row => row.state === 'failing')
    if (!found && data.errors.length) return
    const next = !found && data.hasMore ? searchPage + 1 : null
    if (next) onPage(next)
    setSearchPage(next)
  }, [searchPage, onChecks, view])
  return () => setSearchPage(1)
}
