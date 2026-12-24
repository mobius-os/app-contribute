import { DESK_VIEWS, deskCounts } from '../desk.js'
import { DeskChips, DeskFind, DeskRail } from './Desk.jsx'
import { SearchField } from './SearchField.jsx'
import { Skeleton } from './Skeleton.jsx'

const NOTHING_YET = deskCounts()
const wait = () => {}

// The desk before its first read: the same page, drawn at once with the parts that never change, and rows still to come. What was read
// replaces them where they stand. Nothing in it can be pressed yet.
export function OpeningDesk({ view }) {
  const heading = DESK_VIEWS.find(item => item.key === view) || DESK_VIEWS[0]
  return (
    <section className="co-projects-view" aria-label="Opening Contribute" aria-busy="true">
      <div className="co-desk">
        <div className="co-opening" inert><DeskRail view={heading.key} counts={NOTHING_YET} projects={[]} attention={{}} selectedKey="" onView={wait} onOpenProject={wait} /></div>
        <div className="co-desk-pane">
          <div inert>
            <DeskChips view={heading.key} counts={NOTHING_YET} onView={wait} />
            <header className="co-view-heading"><h2>{heading.heading || heading.label}</h2></header>
            <DeskFind view={heading.key} onView={wait}><SearchField label="Find a PR, person or repository" value="" onChange={wait} /></DeskFind>
          </div>
          <Skeleton rows={6} label="Opening Contribute" />
        </div>
      </div>
    </section>
  )
}
