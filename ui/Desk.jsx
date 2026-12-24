import { useEffect, useRef, useState } from 'react'
import { DESK_VIEWS, NEEDS_CHIPS, authoredPulls, railBadge, railRepositories, repositoryMatches } from '../desk.js'
import { Icon } from './Icons.jsx'
import { FilterLine } from './FilterLine.jsx'
import { ProjectIcon } from './ProjectIcon.jsx'
import { SearchField } from './SearchField.jsx'
import { showOpenTab } from './stripScroll.js'
import { NAMES, showMoreRepositories } from '../names.js'

// The count a project's rail row shows: the owner's own open PRs there, the same
// list My PRs shows under that repository (owner's choice, 2026-11-30). What waits
// on the owner is the Needs you view's number; `attention` only keeps such a
// repository in sight in the list (desk.js railRepositories).
export function projectRailCount(project, login) {
  return authoredPulls(project.incomingReviews, login).length
}

// Only Needs you and Review requests wait on the owner; the others show a quiet
// number, so a purple badge always means "do something".
const WAITING_ON_YOU = ['needs', 'requests']
// Agent runs, pressed while it says "N running", opens on the Running tab: the number and what it counts are one press apart (first-use feedback, 8 Dec 2026).
const RUNNING_TAB = 'running'

function RailViewButton({ view, current, counts, onView }) {
  const badge = railBadge(view.key, counts)
  const running = view.key === 'runs' && badge
  return (
    <button
      type="button" className="co-rail-item" aria-current={current === view.key ? 'page' : undefined}
      onClick={() => onView(view.key, running ? RUNNING_TAB : undefined)}
    >
      <Icon name={view.icon} size={16} />
      <span className="co-rail-label">{view.label}</span>
      {running ? <span className="co-arc" aria-hidden="true" /> : null}
      {badge ? (WAITING_ON_YOU.includes(view.key)
        ? <b className="co-rail-count is-you">{badge}</b>
        : <span className="co-rail-total">{running ? `${badge} running` : badge}</span>) : null}
    </button>
  )
}

function RailProjectButton({ project, login, selectedKey, onOpenProject }) {
  const count = projectRailCount(project, login)
  return (
    <button
      type="button" className="co-rail-item is-project" aria-current={selectedKey === project.key ? 'page' : undefined}
      onClick={() => onOpenProject(project.key)}
    >
      <ProjectIcon project={project} className="co-rail-glyph" />
      <span className="co-rail-label">{project.name}</span>
      {count ? <span className="co-rail-count" title={`${count} open PR${count === 1 ? '' : 's'} of yours in ${project.name}`}>{count}</span> : null}
    </button>
  )
}

// The desktop side list: four views, then the repositories as a block of their own. Its order is DESIGN.md's Four Views Rule: the
// heading with Add, the search, then the repositories worked in (railRepositories) and one fold for the rest, opened in place. Typing
// searches every repository, folded or not, as one flat list. On narrow screens CSS hides it and DeskChips takes over.
// `addProject(options)` draws the Add repository button (and its window): RepositoryPicker.
export function DeskRail({ view, counts, projects, attention, login = '', selectedKey, onView, onOpenProject, addProject = null, foot = null }) {
  const [query, setQuery] = useState('')
  const [unfolded, setUnfolded] = useState(false)
  const { top, rest } = railRepositories(projects, attention)
  const searching = !!query.trim()
  const matches = searching ? [...top, ...rest].filter(project => repositoryMatches(project, query)) : []
  // Opening a repository from behind the fold (a search, a repository just added) unfolds the list once, so the open one is in sight; the owner can fold it again.
  const selectedIsFolded = rest.some(project => project.key === selectedKey)
  useEffect(() => { if (selectedIsFolded) setUnfolded(true) }, [selectedIsFolded, selectedKey])
  const row = project => <RailProjectButton key={project.key} project={project} login={login} selectedKey={selectedKey} onOpenProject={onOpenProject} />
  const openFirstMatch = () => { if (matches[0]) onOpenProject(matches[0].key) }
  return (
    <div className="co-rail">
      <nav className="co-rail-views" aria-label="Contribute views">
        {DESK_VIEWS.map(item => <RailViewButton key={item.key} view={item} current={selectedKey ? '' : view} counts={counts} onView={onView} />)}
      </nav>
      <nav className="co-rail-projects" aria-labelledby="co-rail-projects-head">
        <div className="co-rail-headrow">
          <h2 className="co-rail-head" id="co-rail-projects-head">{NAMES.repositories}</h2>
          {addProject?.({ variant: 'heading' })}
        </div>
        <SearchField label={NAMES.searchRepositories} value={query} onChange={setQuery} onSubmit={openFirstMatch} className="co-rail-search" />
        {searching ? <>
          <p className="co-rail-status" role="status">{matches.length ? `${matches.length} ${matches.length === 1 ? 'repository matches' : 'repositories match'}` : `Nothing called “${query.trim()}” in this list.`}</p>
          {matches.map(row)}
          {matches.length ? null : addProject?.({ variant: 'lookup', initialText: query.trim() })}
        </> : <>
          {top.map(row)}
          {rest.length ? <button type="button" className="co-rail-more" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
            <Icon name="chevron" size={13} /><span>{unfolded ? NAMES.showFewerRepositories : showMoreRepositories(rest.length)}</span>
          </button> : null}
          {unfolded ? <><hr className="co-rail-rule" />{rest.map(row)}</> : null}
          {/* The way to the full page ends the list: behind the fold with the rest, or on its own when there is nothing to fold. */}
          {unfolded || !rest.length ? <button type="button" className="co-rail-more" aria-current={!selectedKey && view === 'projects' ? 'page' : undefined} onClick={() => onView('projects')}>{NAMES.openDirectory}</button> : null}
        </>}
      </nav>
      {foot ? <div className="co-rail-foot">{foot}</div> : null}
    </div>
  )
}

// The same four views as the rail, as one row of text tabs for phones, the word first and its count after it.
// A row too narrow for all four scrolls sideways, and the chosen one is kept in view.
export function DeskChips({ view, counts, onView }) {
  const strip = useRef(null)
  useEffect(() => { showOpenTab(strip.current, strip.current?.querySelector('[aria-pressed="true"]')) }, [view])
  return (
    <div className="co-desk-chips">
      <div ref={strip} className="co-desk-seg" role="group" aria-label="Contribute views">
        {DESK_VIEWS.map(item => {
          const badge = railBadge(item.key, counts)
          return (
            <button key={item.key} type="button" aria-pressed={view === item.key} aria-label={badge ? `${item.label}, ${badge}` : item.label} onClick={() => onView(item.key, item.key === 'runs' && badge ? RUNNING_TAB : undefined)}>
              <span>{item.short}</span>{badge ? <b>{badge}</b> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// The repository list is a button of its own beside the search field (the children), with a few project icons, a count and a chevron,
// so it reads as a place you go to. Below 980px only: the side menu holds it above that.
export function DeskFind({ view, projects = [], onView, children }) {
  return (
    <div className="co-desk-find">
      <button type="button" className="co-desk-chips-projects" aria-pressed={view === 'projects'} onClick={() => onView('projects')}>
        <span className="co-desk-avatars">{projects.slice(0, 3).map(project => <ProjectIcon key={project.key} project={project} className="co-desk-glyph" />)}</span>
        <span className="co-desk-chips-label">{NAMES.allRepositories}</span>
        {projects.length ? <b>{projects.length}</b> : null}
        <Icon name="right" size={16} />
      </button>
      {children}
    </div>
  )
}

// The Needs you chips: one per next step, each filtering the list to its rows.
// Their sum is the rail badge. Drafts ready to open are not urgent, so they are a
// quiet line under the chips, not a number in them (finding 5). The chip that is selected stays
// even at zero: a refresh that empties its step must not take away the control that clears the
// filter, or what still needs you stays hidden behind it.
export function DeskCounts({ counts, filter = '', onFilter, onView }) {
  const chips = NEEDS_CHIPS.map(chip => ({ ...chip, value: chip.count(counts) })).filter(chip => chip.value || chip.key === filter)
  return <>
    {chips.length ? <FilterLine label="What needs you, by next step" items={chips.map(chip => ({ key: chip.key, label: chip.label, count: chip.value }))} active={filter} onPick={key => onFilter(filter === key ? '' : key)} /> : null}
    {counts.drafts ? (
      <p className="co-desk-quiet-line">
        {counts.drafts === 1 ? 'One draft is ready to open for review.' : `${counts.drafts} drafts are ready to open for review.`}
        <button type="button" className="co-btn co-btn-quiet" onClick={() => onView('mine')}>See drafts</button>
      </p>
    ) : null}
  </>
}
