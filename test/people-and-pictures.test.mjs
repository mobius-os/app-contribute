// Picking people (people.js, ui/PeopleList.jsx) and their pictures (avatars.js).
import assert from 'node:assert/strict'
import test from 'node:test'
import { avatarAddress, createAvatars, fetchAvatar } from '../avatars.js'
import { peopleGroups, recentPeople, withRecentPeople } from '../people.js'
import { reviewFaces } from '../reviewers.js'
import { frontendModules, renderModule } from './render-harness.mjs'

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const people = ['ada', 'Bo', 'cy', 'dee', 'me', 'zoe'].map(login => ({ login }))
const names = groups => groups.map(group => [group.label, group.people.map(person => person.login)])
const settle = () => new Promise(resolve => setTimeout(resolve, 0))

test('the list opens on the recent picks, then you, then everyone; a search is one plain list', () => {
  assert.deepEqual(names(peopleGroups(people, { own: 'me' })), [['', ['me', 'ada', 'Bo', 'cy', 'dee', 'zoe']]], 'nobody picked yet: no headings')
  assert.deepEqual(names(peopleGroups(people, { recent: ['ZOE', 'gone', 'bo'], own: 'me' })), [['Recent', ['zoe', 'Bo']], ['Everyone', ['me', 'ada', 'cy', 'dee']]], 'someone who left the repository is not offered')
  assert.deepEqual(names(peopleGroups([...people, { login: 'x1', name: 'Adam Bo' }], { query: ' BO ', recent: ['zoe'] })), [['', ['Bo', 'x1']]], 'by login or name')
  assert.deepEqual(peopleGroups(people, { query: 'nobody' }), [])
})

test('the newest picks come first, each person once, eight are kept and the other settings stay', () => {
  const settings = withRecentPeople({ theme: 'x', recent_people: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }, ['C', 'new'])
  assert.deepEqual(settings, { theme: 'x', recent_people: ['C', 'new', 'a', 'b', 'd', 'e', 'f', 'g'] })
  assert.deepEqual(recentPeople({ recent_people: ['a', 3, null] }), ['a'])
  assert.deepEqual(recentPeople(null), [])
})

test('a picture is asked for once per person, shown only when its bytes are a picture, and a failed one keeps the letter', async () => {
  const asked = []
  const answers = { ada: PNG, svg: new TextEncoder().encode('<svg onload="x"/>') }
  const avatars = createAvatars({ makeUrl: blob => `blob:${blob.type}`, fetchPicture: async address => { asked.push(address); const login = address.match(/com\/([^?]+)/)[1]; if (login === 'down') throw new Error('offline'); return answers[login] || null } })
  let told = 0
  const stop = avatars.subscribe(() => { told += 1 })
  for (const login of ['Ada', 'ada', 'svg', 'down', 'none', 'dependabot[bot]', 'not a login', '../x', '', null]) avatars.want(login)
  await settle()
  assert.deepEqual(asked, ['ada', 'svg', 'down', 'none', 'dependabot'].map(login => `https://avatars.githubusercontent.com/${login}?s=64`))
  assert.deepEqual(['ADA', 'svg', 'down', 'none'].map(avatars.get), ['blob:image/png', '', '', ''])
  assert.equal(told, 1)
  stop()
  avatars.want('down'); await settle()
  assert.equal(asked.length, 5, 'one that failed is not asked again and again')
})

test('no more than six pictures are read at a time', async () => {
  let open = 0, most = 0
  const avatars = createAvatars({ makeUrl: () => 'blob:x', fetchPicture: async () => { open += 1; most = Math.max(most, open); await settle(); open -= 1; return PNG } })
  for (let n = 0; n < 20; n += 1) avatars.want(`user${n}`)
  for (let n = 0; n < 12; n += 1) await settle()
  assert.equal(most, 6)
  assert.equal(avatars.get('user19'), 'blob:x')
})

test('a picture is read through Möbius\'s own proxy from GitHub\'s avatar host only', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push([url, options.headers.Authorization]); return new Response(PNG, { status: 200 }) })
  assert.deepEqual(await fetchAvatar('tok', avatarAddress('Ada')), PNG)
  assert.deepEqual(calls, [[`/api/proxy?url=${encodeURIComponent('https://avatars.githubusercontent.com/Ada?s=64')}`, 'Bearer tok']])
  t.mock.method(globalThis, 'fetch', async () => new Response('no', { status: 404 }))
  assert.equal(await fetchAvatar('tok', avatarAddress('Ada')), null)
})

test('the faces beside a PR: who approved, who asked for changes, who is still asked; an approval that does not count is no approval', () => {
  const by = (login, state) => ({ author: { login }, state })
  const pr = { author: { login: 'me' }, latestReviews: { nodes: [by('cy', 'COMMENTED'), by('me', 'COMMENTED')] },
    latestOpinionatedReviews: { nodes: [by('ada', 'APPROVED'), by('bot', 'APPROVED'), by('bo', 'CHANGES_REQUESTED')] }, reviewRequests: { nodes: [{ requestedReviewer: { login: 'dee' } }, { requestedReviewer: null }] } }
  const said = standing => reviewFaces(pr, standing).map(face => [face.login, face.said])
  assert.deepEqual(said({ approvedBy: ['Ada'] }), [['ada', 'approved'], ['bo', 'changes'], ['dee', 'waiting'], ['cy', 'commented'], ['bot', 'commented']])
  assert.deepEqual(said(null).filter(([, word]) => word === 'approved'), [['ada', 'approved'], ['bot', 'approved']], 'a list that knows only GitHub\'s word')
  assert.deepEqual(reviewFaces({}), [])
})

test('the people list searches from six people on, ticks those already chosen, and says each press', async t => {
  if (!frontendModules) return t.skip('MOBIUS_FRONTEND_NODE_MODULES is required')
  const { list } = await renderModule(`
    import React from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { PeopleList } from './ui/PeopleList.jsx'
    export const list = props => renderToStaticMarkup(React.createElement(PeopleList, props))
  `)
  const html = list({ people, own: 'me', recent: ['zoe'], picked: ['ada'], labelOf: login => `Assign to ${login}`, onPick() {} })
  assert.match(html, /aria-label="Find a person"/)
  assert.match(html, /role="group" aria-label="Recent"[\s\S]*aria-label="Assign to zoe"[\s\S]*role="group" aria-label="Everyone"/)
  assert.match(html, /<button type="button" class="co-person-option" disabled="" aria-label="Assign to ada">/, 'already assigned: ticked, nothing to press')
  const few = list({ people: people.slice(0, 3), picked: ['ada'], many: true, onPick() {} })
  assert.doesNotMatch(few, /Find a person/)
  assert.match(few, /class="co-person-option" role="checkbox" aria-checked="true">/, 'where several can be asked a tick can be taken back')
})
