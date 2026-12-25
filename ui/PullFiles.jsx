import { useMemo, useRef, useState } from 'react'
import { pullFileDiff } from '../pull-details.js'
import DiffView from './diff/DiffView.jsx'
import { Icon } from './Icons.jsx'
import { SearchField } from './SearchField.jsx'

const FILTER_AFTER = 10

// How the reader left a list of files: the filter's text, and the files they opened or closed themselves by name.
const UNTOUCHED = { filter: '', open: {} }

// How the reader left each list of one page (the PR's own files, each opened commit's), held by the page: a list that leaves the screen, for
// another tab or a filter, comes back as it was. `lookOf(list)` is what PullFiles takes as `look`.
export function useFilesLooks() {
  const [looks, setLooks] = useState({})
  return list => ({
    ...(looks[list] || UNTOUCHED),
    setFilter: filter => setLooks(old => ({ ...old, [list]: { ...(old[list] || UNTOUCHED), filter } })),
    setOpen: (names, open) => setLooks(old => {
      const look = old[list] || UNTOUCHED
      return { ...old, [list]: { ...look, open: { ...look.open, ...Object.fromEntries(names.map(name => [name, open])) } } }
    }),
  })
}

// The changed files of one PR, each opening to its diff. The Files tab reads them from GitHub; a saved Respond answer
// hands over the same shape from its own commits, and has no page to keep its look.
// `startOpen`: a short list (one commit's few files) arrives already open, so its diff is on screen without a second tap.
export function PullFiles({ data, startOpen = false, look: kept = null }) {
  const ownLook = useFilesLooks()
  const look = kept || ownLook('own')
  const files = data?.files || []
  const needle = look.filter.trim().toLowerCase()
  const shownFiles = files.filter(file => !needle || file.filename.toLowerCase().includes(needle))
  const isOpen = file => look.open[file.filename] ?? startOpen
  return <>
    <section className="co-pull-files" aria-label="Changed files">
      <FilesHead data={data} look={look} shownFiles={shownFiles} allOpen={shownFiles.length > 0 && shownFiles.every(isOpen)} />
      {shownFiles.map(file => <FileRow key={file.filename} file={file} open={isOpen(file)} onOpen={open => look.setOpen([file.filename], open)} />)}
    </section>
    {!files.length ? <p>No changed files returned on this page.</p> : null}
    {files.length && !shownFiles.length ? <p>No file on this page matches “{look.filter}”.</p> : null}
    {data?.truncated ? <p className="co-pr-note">GitHub lists at most 300 files for one commit. The rest are on GitHub.</p> : null}
    {data?.capped ? <p>GitHub’s 3,000-file limit has been reached. More files may be omitted; open the review chat for the full source.</p> : null}
  </>
}

// The list's one head line: how much changed, the filter of a long list, and one button for every file that is shown. A filter that is still
// on keeps its field on a short list too (the PR's next page, a push), so what hides files is always in sight, and a field once shown stays:
// clearing it must not take it from under the reader.
function FilesHead({ data, look, shownFiles, allOpen }) {
  const totals = data?.totals
  const count = data?.files?.length || 0
  const filterable = useRef(false)
  if (count > FILTER_AFTER || look.filter) filterable.current = true
  return <header className="co-pull-files-head">
    {Number.isInteger(totals?.files) ? <p className="co-files-total">
      <strong>{`${totals.files}${data?.truncated ? '+' : ''} ${totals.files === 1 ? 'file' : 'files'}`}</strong>
      {Number.isInteger(totals.additions) ? <b className="co-file-add">+{totals.additions}</b> : null}
      {Number.isInteger(totals.deletions) ? <b className="co-file-del">−{totals.deletions}</b> : null}
      {data?.page > 1 ? <span>Page {data.page}</span> : null}
    </p> : null}
    {filterable.current ? <SearchField className="co-file-search" label="Filter files by name" value={look.filter} onChange={look.setFilter} /> : null}
    {count > 1 ? <button type="button" className="co-btn co-btn-quiet" aria-expanded={allOpen} disabled={!shownFiles.length}
      onClick={() => look.setOpen(shownFiles.map(file => file.filename), !allOpen)}>{allOpen ? 'Collapse all' : 'Expand all'}</button> : null}
  </header>
}

// GitHub's word for what happened to a file, as the row says it. An ordinary change says nothing.
const FILE_STATUS = { added: 'new', removed: 'deleted', modified: '' }

// One changed file: its folder steps back, its name stands out, and the counts line up down the list. The browser opens and closes the row
// itself (its own search in the page does too), and the page is told, so the row is still open when it comes back.
function FileRow({ file, open, onOpen }) {
  const nameAt = file.filename.lastIndexOf('/') + 1
  const status = FILE_STATUS[file.status] ?? file.status
  // The page draws the list again whenever one file opens; a file's diff is parsed and drawn only when the file itself is another.
  const diff = useMemo(() => (file.patch ? <DiffView file={pullFileDiff(file)} /> : null), [file])
  return <details className="co-file-disclosure" open={open} onToggle={event => { if (event.currentTarget.open !== open) onOpen(event.currentTarget.open) }}>
    <summary>
      <Icon name="chevron" size={14} />
      <span className="co-file-name">{nameAt ? <span>{file.filename.slice(0, nameAt)}</span> : null}<strong>{file.filename.slice(nameAt)}</strong></span>
      {status ? <em className="co-file-status">{status}</em> : null}
      <span className="co-file-stat"><b className={file.additions ? 'co-file-add' : 'is-none'}>+{file.additions}</b><b className={file.deletions ? 'co-file-del' : 'is-none'}>−{file.deletions}</b></span>
    </summary>
    {file.previous_filename ? <p>Previously {file.previous_filename}</p> : null}
    {diff || <p>No text patch is available for this file; it may be binary or too large.</p>}
  </details>
}
