import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  projectHasSharedUpdates,
  projectNeedsSorting,
  projectReadyToPrepare,
  projectBoardFacts,
} from '../source-map.js'
import { Icon } from './Icons.jsx'
import { ProjectIcon } from './ProjectIcon.jsx'
import { TimeAgo } from './GithubParts.jsx'
import { TaskContext } from './TaskPane.jsx'
import { CoveredContext } from './useReviewList.js'
import { DESK_VIEWS, deskViewKey, splitProjects } from '../desk.js'
import { NAMES } from '../names.js'
import { DeskChips, DeskCounts, DeskFind, DeskRail } from './Desk.jsx'
import { SearchField } from './SearchField.jsx'
import { FilterLine } from './FilterLine.jsx'
import { DeskView } from './DeskViews.jsx'
import { openGithubSettings } from '../github-connection.js'
import { Shine } from './Shine.jsx'
import { projectUpdater } from '../updates.js'

const FILTERS = [
  ['all', 'All'],
  ['local', 'With local changes'],
  ['updates', 'Behind GitHub'],
]

function projectMatchesJourney(project, filter) {
  if (filter === 'local') return !!(
    projectReadyToPrepare(project)
    || projectNeedsSorting(project)
  )
  if (filter === 'updates') return projectHasSharedUpdates(project) || project.conflictFiles > 0
  return true
}

function ProjectGlyph({ project }) {
  return <ProjectIcon project={project} className="co-source-glyph" />
}

function ProjectDetail({
  project,
  renderActivity,
  renderRepositoryControls,
  navigation,
}) {
  // The open PRs the project's PR list shows; null until that list has been read.
  const [publicKeys, setPublicKeys] = useState(null)
  const projectView = useRef(null)
  const pendingScroll = useRef(null)
  const activeId = navigation.selectedId || ''
  function preservingScroll(change) {
    const page = projectView.current?.closest('.co-page')
    if (page) pendingScroll.current = { page, top: page.scrollTop }
    change()
  }
  useLayoutEffect(() => {
    const saved = pendingScroll.current
    if (!saved) return
    saved.page.scrollTop = saved.top
    pendingScroll.current = null
  }, [activeId])
  const task = {
    publicKeys, setPublicKeys, activeId,
    explicit: !!navigation.selectedId,
    open: id => preservingScroll(() => navigation.onSelect(id)),
    close: () => preservingScroll(navigation.onBack),
  }
  return (
    <TaskContext.Provider value={task}>
      <article ref={projectView} className="co-workspace">
        <header className="co-workspace-head">
          <div className="co-workspace-title"><ProjectGlyph project={project} /><div>
            <div className="co-workspace-name-row"><h2>{project.name}</h2>{renderRepositoryControls?.(project)}</div>
            <p>{project.canonical_repo ? <a href={`https://github.com/${project.canonical_repo}`} target="_blank" rel="noopener noreferrer">{project.canonical_repo}</a> : <span>Only on your Möbius</span>}
            </p>
          </div></div>
        </header>
        <div className="co-workspace-body">
          <div className="co-workspace-inventory">
            {renderActivity?.(project, navigation)}
          </div>
        </div>
      </article>
    </TaskContext.Provider>
  )
}

const PROJECT_TAGS = { platform: 'Platform', app: 'App' }

// `asked` is how many of the project's review requests are the owner's move (desk.js requestsWaiting); each is a Needs you row, so `needs` already
// counts them and the line says that one number. Without it (a caller that does not know) the line names the requests besides.
function attentionLine(reviewRequests, needs, asked = null) {
  const parts = []
  if (reviewRequests && asked === null) parts.push(`${reviewRequests} ${reviewRequests === 1 ? 'PR waits' : 'PRs wait'} for your review.`)
  if (needs) parts.push(`${needs} ${needs === 1 ? 'thing needs' : 'things need'} you.`)
  return parts.join(' ')
}

export function ProjectRow({ project, selected, onSelect, check = null, needs = 0, asked = null, quiet = false }) {
  const facts = projectBoardFacts(project)
  const reviewRequests = project.reviewRequests?.length || 0
  const attention = attentionLine(reviewRequests, needs, asked)
  const tag = PROJECT_TAGS[project.kind]
  const newCommits = check?.newCommits || 0
  const shared = newCommits > 0 ? `${newCommits} new ${newCommits === 1 ? 'commit' : 'commits'} on GitHub since the last check.` : facts.shared
  const next = `${facts.work} ${shared}`
  const showShared = !!(
    newCommits > 0
    ||
    project.conflictFiles
    || project.state === 'conflict'
    || projectHasSharedUpdates(project)
    || project.sourceComparisonRequired
    || !project.available
    || (!project.builtHere && project.kind !== 'external' && project.canonical_repo && !project.origin?.sha && !project.base_sha)
  )
  // A line about an update, a conflict or a missing comparison points at the one place that deals with it
  // (Settings for Möbius, the App Store for an app). It sits beside the row's button, never inside it.
  const updater = showShared ? projectUpdater(project) : null
  return (
    <div className={'co-source-row-wrap' + (selected ? ' is-selected' : '') + (quiet ? ' is-quiet' : '')}>
      <button
        type="button"
        className="co-source-row"
        onClick={() => {
          if (window.getSelection?.()?.toString().trim()) return
          onSelect(project.key)
        }}
        aria-expanded={selected}
        aria-label={`Open ${project.name}: ${next}`}
      >
        <ProjectGlyph project={project} />
        <span className="co-source-row-id"><strong>{project.name}</strong>{tag ? <span className="co-source-tag">{tag}</span> : null}</span>
        <span className="co-source-row-facts">
          {quiet ? (showShared ? <span>{shared}</span> : null) : <>
            <span>{project.lastWorkedAt && !facts.hasWork ? <TimeAgo prefix="Last activity " value={new Date(project.lastWorkedAt).toISOString()} /> : facts.work}</span>
            {showShared ? <span className="co-source-shared">{shared}</span> : null}
            {attention ? <span className="co-source-attention">{attention}</span> : null}
          </>}
        </span>
        <span className="co-source-row-cue" aria-hidden="true">

          <Icon name="right" size={15} />
        </span>
      </button>
      {updater ? <div className="co-source-row-link"><button type="button" className="co-btn co-btn-quiet" onClick={updater.open}>{updater.label}<Icon name="right" size={14} /></button></div> : null}
    </div>
  )
}

function ProjectGroup({ label, counted = false, projects, selectedKey, onSelect, checks = {}, attention = {}, asked = null, quiet = false }) {
  if (!projects.length) return null
  return (
    <div className="co-source-group">
      {label ? <h3 className={'co-source-group-label' + (counted ? ' is-counted' : '')}><span>{label}</span>{counted ? <b>{projects.length}</b> : null}</h3> : null}
      {projects.map((project) => <ProjectRow key={project.key} project={project} selected={project.key === selectedKey} onSelect={onSelect} check={checks[project.key]} needs={attention[project.key] || 0} asked={asked ? asked[project.key] ?? 0 : null} quiet={quiet} />)}
    </div>
  )
}

// The installed repositories the owner has not worked with fold away; a search opens them.
function OtherRepositories({ projects, onSelect, checks, searching }) {
  if (!projects.length) return null
  return <details className="co-quiet-projects" open={searching ? true : undefined}>
    <summary><span>{NAMES.otherRepositories}</span><b>{projects.length}</b><Icon name="chevron" size={14} /></summary>
    <ProjectGroup label="" projects={projects} selectedKey="" onSelect={onSelect} checks={checks} quiet />
  </details>
}

// The PR page is its own task surface: the review window, assignment pane and
// agent panes need the same open/close plumbing a project page gives them.
// Without it, every pane renders bare, always, and with no way to close.
function PullPageTask({ children }) {
  const [publicKeys, setPublicKeys] = useState(new Set())
  const [activeId, setActiveId] = useState('')
  const task = {
    publicKeys, setPublicKeys, activeId, explicit: true,
    open: setActiveId, close: () => setActiveId(''),
  }
  return <TaskContext.Provider value={task}>{children}</TaskContext.Provider>
}

function LoadingState() {
  return <div className="co-source-loading" role="status"><span className="ma-spinner" aria-hidden="true" /><div><strong><Shine>Checking repositories…</Shine></strong><span>Comparing local, shared, and prepared work.</span></div></div>
}

export function SourceMap({
  snapshot,
  projects,
  focusKey,
  conn,
  loading,
  error,
  renderActivity,
  renderRepositoryControls = null,
  addProject = null,
  railFoot = null,
  onProjectOpenChange,
  checks = {},
  attention = {},
  desk = { view: 'projects', onView: () => {}, counts: {}, login: '', records: [], lastLooked: '', decisionsFor: () => [], onOpenPull: () => {}, pull: null, onClosePull: () => {}, renderPull: () => null },
}) {
  const [filter, setFilter] = useState('all')
  // A Needs you chip narrows the list to its rows; a second tap shows them all again.
  const [needsFilter, setNeedsFilter] = useState('')
  const [query, setQuery] = useState('')
  const [deskQuery, setDeskQuery] = useState('')
  const filtered = useMemo(
    () => projects.filter((project) => (
      projectMatchesJourney(project, filter)
      && (!query.trim() || [project.name, project.key, project.canonical_repo]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(query.trim().toLowerCase())))
    )),
    [projects, filter, query],
  )
  const filterCounts = useMemo(
    () => Object.fromEntries(FILTERS.map(([key]) => [
      key,
      projects.filter((project) => project.kind !== 'external' && projectMatchesJourney(project, key)).length,
    ])),
    [projects],
  )
  const [selected, setSelected] = useState('')
  const listScrollRef = useRef(0)
  const projectNavRef = useRef(null)
  const handledFocusRef = useRef('')
  const [selectedWorkId, setSelectedWorkId] = useState('')
  const workTriggerRef = useRef(null)
  const pageOpen = !!desk.pull
  const [navigationError, setNavigationError] = useState('')
  const pageScroller = () => document.querySelector('.co-page')

  function closeWork() {
    setSelectedWorkId('')
    requestAnimationFrame(() => workTriggerRef.current?.isConnected && workTriggerRef.current.focus({ preventScroll: true }))
  }

  function openWork(itemId) {
    if (!itemId || itemId === selectedWorkId) return
    if (!document.activeElement?.closest('.co-task-content')) workTriggerRef.current = document.activeElement
    setSelectedWorkId(itemId)
  }
  const activityNavigation = { selectedId: selectedWorkId, onSelect: openWork, onBack: closeWork }
  // What a PR page covers stays mounted, only hidden, but a docked window opened from it lives in a layer outside it and would stay over the page.
  useEffect(() => { if (pageOpen && selectedWorkId) closeWork() }, [pageOpen])

  function showProject(key) {
    listScrollRef.current = pageScroller()?.scrollTop || 0
    setSelected(key)
    requestAnimationFrame(() => pageScroller()?.scrollTo({ top: 0, left: 0 }))
  }

  async function openProject(key) {
    if (!key || selected === key) return
    setNavigationError('')
    closeWork()
    if (projectNavRef.current) closeProject()
    if (!window.mobius?.nav?.open) {
      showProject(key)
      return
    }
    let handle = null
    handle = window.mobius.nav.open('contribute-project', {
      onBack: () => {
        if (projectNavRef.current !== handle) return
        projectNavRef.current = null
        setSelected('')
        requestAnimationFrame(() => pageScroller()?.scrollTo({
          top: listScrollRef.current,
          left: 0,
        }))
      },
      onForward: () => {
        projectNavRef.current = handle
        setSelected(key)
        requestAnimationFrame(() => pageScroller()?.scrollTo({ top: 0, left: 0 }))
      },
    })
    projectNavRef.current = handle
    const outcome = await handle.outcome
    if (projectNavRef.current !== handle) {
      handle.close()
      return
    }
    if (outcome?.status !== 'owned') {
      projectNavRef.current = null
      setNavigationError('Could not open this repository. Try again.')
      return
    }
    showProject(key)
  }

  function closeProject() {
    closeWork()
    const handle = projectNavRef.current
    projectNavRef.current = null
    try { handle?.close?.() } catch {}
    setSelected('')
    requestAnimationFrame(() => pageScroller()?.scrollTo({
      top: listScrollRef.current,
      left: 0,
    }))
  }

  useEffect(() => () => {
    try { projectNavRef.current?.close?.() } catch {}
    projectNavRef.current = null
  }, [])

  useEffect(() => {
    if (!focusKey?.nonce || handledFocusRef.current === focusKey.nonce) return
    // A repository looked up before local discovery finished is deduplicated
    // into its local project, so match it by repository as well as by key.
    const linked = focusKey.repository?.nameWithOwner?.toLowerCase()
    const target = projects.find(project => project.key === focusKey.key)
      || (linked && projects.find(project => project.canonical_repo?.toLowerCase() === linked))
    if (focusKey.key && !target) return
    handledFocusRef.current = focusKey.nonce
    if (!focusKey.key) { closeProject(); return }
    setFilter('all')
    void openProject(target.key)
  }, [focusKey, projects])

  const selectedProject = selected
    ? projects.find((project) => project.key === selected) || null
    : null
  useEffect(() => { onProjectOpenChange?.(!!selectedProject) }, [selectedProject, onProjectOpenChange])
  const { workedWith, other, builtHere, external } = splitProjects(filtered, attention)
  // The rail and the side views keep the directory's own order: the repositories worked with
  // first, then local-only apps, the other installed ones, and repositories on GitHub.
  const deskGroups = splitProjects(projects, attention)
  const orderedProjects = [...deskGroups.workedWith, ...deskGroups.builtHere, ...deskGroups.other, ...deskGroups.external]
  // `tab` names the tab Agent runs opens on (a press on "N running" asks for Running); a new object each press, so a press on the open view still moves it.
  const [runsTab, setRunsTab] = useState(null)
  const openView = (key, tab) => { desk.onClosePull(); if (selected) closeProject(); setNeedsFilter(''); setRunsTab(tab ? { tab } : null); desk.onView(deskViewKey(key)) }
  const openProjectFromRail = key => { desk.onClosePull(); void openProject(key) }
  function openRecordFromDesk(project, item) {
    desk.onClosePull()
    void openProject(project.key)
    if (item?.id) openWork(item.id)
  }
  if (loading && !snapshot && !projects.length) return <LoadingState />
  const currentView = DESK_VIEWS.find(item => item.key === desk.view)
  const viewLabel = currentView?.heading || currentView?.label || NAMES.repositories
  return (
    <section className={'co-projects-view' + (selectedProject ? ' is-focus' : '')} aria-label="Repository details">
      <div className="co-desk">
      <DeskRail view={desk.view} counts={desk.counts} projects={projects} attention={attention} login={desk.login} selectedKey={selected} onView={openView} onOpenProject={openProjectFromRail} addProject={addProject} foot={railFoot} />
      <div className="co-desk-pane">
      {desk.pull ? (
        <div className="co-pull-page">
          <button type="button" className="co-desk-back" onClick={desk.onClosePull}><Icon name="left" size={16} />Back to {selectedProject ? selectedProject.name : viewLabel}</button>
          <PullPageTask>{desk.renderPull()}</PullPageTask>
        </div>
      ) : null}
      {/* What the PR page covers stays mounted, only hidden: Back returns to the tab, the filter, the search and the selection as they were. */}
      <CoveredContext.Provider value={pageOpen}>
      <div className="co-desk-under" style={{ display: pageOpen ? 'none' : 'contents' }}>
      {selectedProject ? <h2 className="co-visually-hidden">Repository detail</h2> : (
        <>
        <DeskChips view={desk.view} counts={desk.counts} onView={openView} />
        <header className="co-view-heading">
          <div>
            <h2>{viewLabel}</h2>
          </div>
        </header>
        {desk.view === 'needs' ? <DeskCounts counts={desk.counts} filter={needsFilter} onFilter={setNeedsFilter} onView={openView} /> : null}
        {desk.view !== 'projects' && desk.lastLooked ? <p className="co-desk-legend"><span className="co-newdot" /><TimeAgo prefix="marks what changed since you last looked, " value={desk.lastLooked} /></p> : null}
        </>
      )}

      {navigationError ? <p className="co-run-error" role="alert">{navigationError}</p> : null}
      {conn?.state === 'disconnected' ? (
        <div className="co-connect-banner" role="status">
          <div>
            <strong>Connect GitHub in Settings to contribute as yourself</strong>
            <p>Your repositories and saved reviews stay here. When you’re ready to send or review work on GitHub, go to Möbius Settings → Accounts → GitHub and connect your account there.</p>
          </div>
          <button type="button" className="co-btn co-btn-primary" onClick={openGithubSettings}>Go to Settings</button>
        </div>
      ) : null}
      {conn?.state === 'unknown' ? (
        <div className="co-view-note">GitHub is unavailable. Local status and saved reviews remain visible.</div>
      ) : null}
      {error ? (
        <div className="co-view-warning" role="status">Repository status could not refresh. Saved contributions remain available.</div>
      ) : null}

      {!selectedProject ? (
        desk.view !== 'projects' ? (
          <>
            <DeskFind view={desk.view} projects={orderedProjects} onView={openView}>
              <SearchField label="Find a PR, person or repository" value={deskQuery} onChange={setDeskQuery} />
            </DeskFind>
            <DeskView view={desk.view} runsTab={runsTab} projects={orderedProjects} records={desk.records} login={desk.login} decisionsFor={desk.decisionsFor} lastLooked={desk.lastLooked} query={deskQuery} runs={desk.runs} chats={desk.respondChats} responses={desk.responses} ignored={desk.ignored} projectRuns={desk.projectRuns} runsCut={desk.runsCut} incomingCut={desk.incomingCut} reviews={desk.reviews} counts={desk.counts} needsFilter={needsFilter} capabilities={desk.capabilities} onOpenProject={openProject} onOpenPull={desk.onOpenPull} onOpenRecord={openRecordFromDesk} onDismissRun={desk.onDismissRun} />
          </>
        ) : (
        <>
          <div className="co-directory">
          <FilterLine label="Filter repositories" items={FILTERS.map(([key, label]) => ({ key, label, count: key === 'all' ? null : filterCounts[key] }))} active={filter} onPick={setFilter} />
          <DeskFind view={desk.view} projects={orderedProjects} onView={openView}>
            <SearchField label="Find a repository" value={query} onChange={setQuery} />
          </DeskFind>

          {filtered.length === 0 ? (
            <div className="co-stage-empty">
              <Icon name={query.trim() ? 'review' : 'check'} size={20} />
              <strong>{query.trim() ? 'No matching repository' : filter === 'updates' ? 'Nothing is behind GitHub' : 'No repositories with edits'}</strong>
              <span>{query.trim() ? 'Try a repository name.' : filter === 'all' ? 'No repositories are available.' : 'Choose All to see every repository.'}</span>
            </div>
          ) : (
            <div className="co-project-index">
              <ProjectGroup
                label={NAMES.workedWith}
                counted
                projects={workedWith}
                selectedKey=""
                onSelect={openProject}
                checks={checks}
                attention={attention}
                asked={desk.asked || null}
              />
              <OtherRepositories projects={other} onSelect={openProject} checks={checks} searching={!!query.trim() || !workedWith.length} />
              <ProjectGroup
                label="Only on your Möbius"
                projects={builtHere}
                selectedKey=""
                onSelect={openProject}
              />
            </div>
          )}
          {external.length ? <details className="co-other-repositories" open={query.trim() ? true : undefined}>
            <summary>On GitHub, not installed here <span>{external.length}</span></summary>
            <p>Shown because Contribute has saved history here, you added the repository, or a pull request currently involves you. Other repositories stay on GitHub until you add or work on them.</p>
            <ProjectGroup label="" projects={external} selectedKey="" onSelect={openProject} />
          </details> : null}
          {addProject ? <div className="co-directory-add">{addProject({})}</div> : null}
          </div>
        </>
        )
      ) : (
        <div className="co-project-layout">
          <ProjectDetail
            key={selectedProject.key}
            project={selectedProject}
            renderActivity={renderActivity}
            renderRepositoryControls={renderRepositoryControls}
            navigation={activityNavigation}
          />
        </div>
      )}
      </div>
      </CoveredContext.Provider>
      </div>
      </div>
    </section>
  )
}
