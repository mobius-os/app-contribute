// Picking people (Assign, Request review): who was picked last comes first, then you, then everyone else as GitHub lists them. The recent
// picks are the app's own note in its settings file, newest first; they are never sent anywhere.
import { sameLogin } from './domain.js'

const KEPT = 8
const SHOWN = 4
export const RECENT_PEOPLE_KEY = 'recent_people'

export const recentPeople = settings => (Array.isArray(settings?.[RECENT_PEOPLE_KEY]) ? settings[RECENT_PEOPLE_KEY].filter(login => typeof login === 'string') : [])

// The settings with `logins` as the newest picks, each named once.
export function withRecentPeople(settings, logins) {
  const older = recentPeople(settings).filter(login => !logins.some(picked => sameLogin(picked, login)))
  return { ...settings, [RECENT_PEOPLE_KEY]: [...logins, ...older].slice(0, KEPT) }
}

const says = (person, words) => [person.login, person.name].some(value => value?.toLowerCase().includes(words))

// `people` ({ login, name }) in the groups a list shows: a search is one plain list, otherwise Recent (those of them the repository
// still has) and everyone else, you first.
export function peopleGroups(people, { query = '', recent = [], own = '' } = {}) {
  const words = query.trim().toLowerCase()
  if (words) return [{ label: '', people: people.filter(person => says(person, words)) }].filter(group => group.people.length)
  const last = recent.map(login => people.find(person => sameLogin(person.login, login))).filter(Boolean).slice(0, SHOWN)
  const rest = people.filter(person => !last.includes(person)).sort((a, b) => Number(sameLogin(b.login, own)) - Number(sameLogin(a.login, own)))
  return [{ label: last.length ? 'Recent' : '', people: last }, { label: last.length ? 'Everyone' : '', people: rest }].filter(group => group.people.length)
}
