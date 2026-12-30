import { Icon } from './Icons.jsx'
import { NAMES } from '../names.js'
import { repositoryLabel } from './DeskPullRow.jsx'

// Which repository a list shows, beside the search on every list that spans several. `options` are { project, count, hasQuiet? }: one with nothing to count but quiet rows is listed by its
// name alone. The chosen one stays in the
// list at zero, so a refresh never takes away the control that shows what is chosen. The system's own menu, so a phone opens its native picker.
export function RepositorySelect({ value, options, onChange }) {
  const shown = options.filter(({ project, count, hasQuiet }) => count || hasQuiet || project.key === value)
  if (shown.length < 2 && !value) return null
  return <label className="co-repo-select">
    <span className="co-visually-hidden">Repository</span>
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">{NAMES.allRepositories}</option>
      {shown.map(({ project, count, hasQuiet }) => <option key={project.key} value={project.key}>{count || !hasQuiet ? `${repositoryLabel(project)} (${count})` : repositoryLabel(project)}</option>)}
    </select>
    <Icon name="chevron" size={14} />
  </label>
}
