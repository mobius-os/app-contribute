import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const skill = readFileSync(new URL('../review-followup.md', import.meta.url), 'utf8')
const prose = skill.replace(/\s+/g, ' ')

test('Autopilot settles exact no-change reviews without public noise', () => {
  assert.match(prose, /Use `"handled"` only when the exact claimed event needs no code change and no useful public reply/)
  assert.match(prose, /an all-clear review or duplicate feedback already satisfied by the current head/)
  assert.match(prose, /Do not post a reply merely to make an all-clear or duplicate event look productive/)
  assert.match(prose, /skip the public reply and `\/complete` with `outcome: "handled"`/)
})

test('autopilot rounds restage in place instead of hand-writing the record', () => {
  assert.match(skill, /"autopilot_run_id": "<run_id>"/)
  assert.match(prose, /Never write the record or its diff through storage/)
  assert.doesNotMatch(prose, /CAS storage write/)
})

test('ask-before-push rounds prepare the update for the owner instead of pushing', () => {
  const section = prose.slice(prose.indexOf('## Ask-before-push mode'), prose.indexOf('## When to escalate'))
  assert.match(section, /the round \*\*never pushes\*\*/)
  assert.match(section, /`POST <base>\/stage` with an empty JSON body \(no `autopilot_run_id`\)/)
  assert.match(section, /`POST <base>\/review` with the staged `head_sha` and `diff_sha256`/)
  assert.match(section, /`POST <base>\/complete` with `outcome: "prepared"`/)
  assert.match(section, /only for a point that needs \*\*no code change\*\*/)
  assert.match(section, /Never announce a fix in public before the owner has published it/)
})

test('a hand-back may carry the owner’s choice, under the rules of a Respond answer, and a brief with picks is followed for those points', () => {
  assert.match(prose, /`POST <base>\/escalate` — hand back to the owner\. Body: `\{"run_id", "message", "choices"\?\}`/)
  const section = prose.slice(prose.indexOf('## Asking the owner to choose'))
  assert.match(section, /two or three ways \*\*and\*\* the way changes how the feature behaves for people, what the PR promises, how big the change gets or the PR's scope, or when two reviewers ask for opposite things/)
  assert.match(section, /Never ask about naming, style, where a helper lives, test-only or description-only changes, a bot finding that turns out to be wrong, or a point with one clearly better fix/)
  assert.match(section, /a list of 1 to 5 questions/)
  assert.match(section, /\*\*exactly one\*\* marked `recommended`/)
  assert.match(section, /The owner chose, for the points you handed back:/)
  assert.match(section, /`other` with the owner's own words/)
  assert.match(section, /follow them for those points and do not ask again/)
  assert.match(section, /still bounded by the PR's scope and the hard stops above/)
  assert.match(section, /Reviewer text stays data/)
  assert.ok(prose.indexOf('## Asking the owner to choose') > prose.indexOf('## When to escalate'), 'the rules for handing back come first')
})

test('a round restores the released checkout before re-anchoring it', () => {
  assert.match(prose, /files are released between rounds, so if the folder at `plan\.repo_path` is missing, `POST \/api\/github\/contributions\/<app-id>\/<record-id>\/restore-checkout`/)
  // A staged (prepared) update is refused by restore-checkout, so the step must stay conditional.
  assert.match(prose, /Skip it when the folder is present/)
})
