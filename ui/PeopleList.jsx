import { useEffect, useState } from 'react'
import { peopleGroups, recentPeople, withRecentPeople } from '../people.js'
import { sameLogin } from '../domain.js'
import { loadAppSettings, updateAppSettings } from '../storage.js'
import { Avatar } from './GithubParts.jsx'
import { Icon } from './Icons.jsx'
import { SearchField } from './SearchField.jsx'

const SEARCH_FROM = 6

// The logins picked last, and the way to add to them once a pick went through.
export function useRecentPeople() {
  const [recent, setRecent] = useState([])
  useEffect(() => {
    let live = true
    loadAppSettings().then(settings => { if (live) setRecent(recentPeople(settings)) }, () => {})
    return () => { live = false }
  }, [])
  return [recent, logins => { void updateAppSettings(settings => withRecentPeople(settings, logins)) }]
}

// People to pick from (owner's request, 2026-12-30): a search over their names, the recent picks first, each with their picture. `people` are
// { login, name, detail }; `picked` those already chosen, which carry a tick. With `many` a press ticks and unticks, otherwise it is the
// choice itself and a ticked one is done. `labelOf` says the press to a screen reader. The search stays away from a list read at a glance.
export function PeopleList({ people, recent = [], own = '', picked = [], many = false, disabled = false, labelOf = login => login, onPick }) {
  const [query, setQuery] = useState('')
  const groups = peopleGroups(people, { query, recent, own })
  const isPicked = login => picked.some(name => sameLogin(name, login))
  return <>
    {people.length >= SEARCH_FROM || query ? <SearchField className="co-person-search" label="Find a person" value={query} onChange={setQuery} disabled={disabled && !people.length} /> : null}
    <div className="co-person-list">
      {groups.map(group => <div key={group.label} role="group" aria-label={group.label || 'People'}>
        {group.label ? <p className="co-agent-menu-group">{group.label}</p> : null}
        {group.people.map(person => {
          const on = isPicked(person.login)
          return <button key={person.login} type="button" className="co-person-option" disabled={disabled || (on && !many)} {...(many ? { role: 'checkbox', 'aria-checked': on } : {})}
            aria-label={many ? undefined : labelOf(person.login)} onClick={() => onPick(person.login, !on)}>
            <Avatar login={person.login} size={24} />
            <span className="co-person-text"><strong>{person.name || person.login}</strong>{sameLogin(person.login, own) ? <small>you</small> : person.name ? <small>{person.login}</small> : null}{person.detail ? <small>{person.detail}</small> : null}</span>
            {on ? <Icon name="check" size={16} /> : null}
          </button>
        })}
      </div>)}
      {!groups.length ? <p className="co-person-none">{query ? 'Nobody by that name here.' : 'Nobody to pick here.'}</p> : null}
    </div>
  </>
}
