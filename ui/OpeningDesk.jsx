import { DESK_VIEWS, deskCounts } from '../desk.js'
import { DeskChips, DeskRail } from './Desk.jsx'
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
            {/* Only the Inbox has no filter line beside its title, so only its heading is bare, as it is once the desk is read. */}
            <header className={'co-view-heading' + (heading.key === 'needs' ? ' is-bare' : '')}><h2>{heading.heading || heading.label}</h2></header>
            <div className="co-desk-find"><SearchField label="Find a PR, person or repository" value="" onChange={wait} /></div>
          </div>
          <Skeleton desk={heading.key !== 'projects'} rows={6} label="Opening Contribute" />
        </div>
      </div>
    </section>
  )
}
