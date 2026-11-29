// After "Take back Post" the next Post is a new handoff of its own. Post no longer names a message: the platform wakes the PR's chat once per owner
// grant, and every Post asks for a new grant, so the app hands over the same identifiers each time and stores nothing to tell its Posts apart.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { approveResponse, withdrawResponse } from '../respond-flow.js'

const example = () => JSON.parse(readFileSync(new URL('./fixtures/respond-result.example.json', import.meta.url), 'utf8'))
const HEAD = 'b'.repeat(40)
const SLUG = 'owner__repo__7'
const RESULT = `respond-results/${SLUG}.json`
const DECISION = `respond-decisions/${SLUG}.json`
const SENT = '2026-11-06T09:30:00Z'
const SENT_MS = Date.parse(SENT)
const pull = (extra = {}) => ({ number: 7, headRefOid: HEAD, repository: { nameWithOwner: 'owner/repo' }, ...extra })

function fakeStorage(files = {}) {
  return {
    files,
    async listWithStatus(prefix) {
      return { complete: true, entries: Object.entries(files).filter(([path]) => path.startsWith(prefix)).map(([path, content]) => ({ type: 'file', name: path.slice(prefix.length), path, content: structuredClone(content) })) }
    },
    async getWithVersion(path) { return { value: files[path] === undefined ? null : structuredClone(files[path]), version: 'v1', offline: false } },
    async durableWrite(path, value) { files[path] = structuredClone(value); return { durability: 'synced' } },
    async remove(path) { delete files[path] },
  }
}

const WITH_GRANT = { owner_confirm: true }
const grants = []
globalThis.window = { mobius: { ownerGrant: { request: async (...args) => { grants.push(args); return true } } } }
const handoffs = []
const deliver = async (token, request) => { handoffs.push(request); return { ok: true } }
const post = (storage, digest = example().digest) => approveResponse({ slug: SLUG, digest, pr: pull(), chat: null, token: 't', capabilities: WITH_GRANT, storage, deliver, now: () => SENT })
const identifiers = () => ({ respond: { repo: 'owner/repo', number: 7, result_id: example().id, digest: example().digest, chat_id: example().chat_id } })

test('after Take back Post a Post asks for a new grant and hands over the same identifiers, every time', async () => {
  handoffs.length = 0
  grants.length = 0
  const storage = fakeStorage({ [RESULT]: { ...example() } })
  assert.deepEqual(await post(storage), { ok: true })
  assert.deepEqual(await withdrawResponse({ slug: SLUG, digest: example().digest, storage, clock: () => SENT_MS + 31000 }), { ok: true })
  assert.equal(storage.files[DECISION], undefined)
  assert.deepEqual(await post(storage), { ok: true })
  assert.equal(grants.length, 2, 'each Post is the owner’s own press on the shell’s sheet')
  assert.deepEqual(handoffs, [identifiers(), identifiers()])
})

test('an approval stores no Post name, and one an older Contribute wrote with a name is replaced by a plain one', async () => {
  handoffs.length = 0
  const older = { version: 1, result_id: example().id, digest: example().digest, decision: 'approved', at: SENT, attempt: 'a'.repeat(12) }
  const storage = fakeStorage({ [RESULT]: { ...example() }, [DECISION]: older })
  assert.deepEqual(await post(storage), { ok: true })
  assert.deepEqual(storage.files[DECISION], { version: 1, result_id: example().id, digest: example().digest, decision: 'approved', at: SENT })
  assert.deepEqual(handoffs, [identifiers()])
})
