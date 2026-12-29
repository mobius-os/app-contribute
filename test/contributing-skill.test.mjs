import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

// The skill is the `contributing/` folder: a short SKILL.md core plus mode
// files beside it that agents open, by relative link, only when that mode
// applies. The rules below may live in any of them, so assert the whole set.
const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
const core = read('contributing/SKILL.md')
const modeFiles = readdirSync(new URL('../contributing', import.meta.url))
  .filter((name) => name !== 'SKILL.md' && name.endsWith('.md'))
  .sort()
const mode = (name) => read(`contributing/${name}`)
const skill = [core, ...modeFiles.map(mode)].join('\n')
const prose = skill.replace(/\s+/g, ' ')
const manifest = JSON.parse(read('mobius.json'))

test('folder skill core stays small and links every mode file relatively', () => {
  assert.ok(Buffer.byteLength(core) <= 12 * 1024, `core is ${Buffer.byteLength(core)} bytes`)
  assert.match(core, /^---\nname: contributing\ndescription: /)
  const routed = [...core.matchAll(/\]\(([a-z-]+\.md)\)/g)].map((match) => match[1])
  assert.deepEqual([...new Set(routed)].sort(), modeFiles)
  assert.ok(modeFiles.length >= 6)
  assert.ok(manifest.skills.includes('contributing/'))
  for (const name of ['SKILL.md', ...modeFiles]) {
    assert.ok(manifest.source_files.includes(`contributing/${name}`), `${name} ships with the skill`)
  }
  for (const name of modeFiles) {
    const body = mode(name)
    assert.match(body, /\[SKILL\.md\]\(SKILL\.md\)/, `${name} points back to the core`)
    assert.doesNotMatch(body, /\/data\/apps\/contribute\/contributing/, `${name} has no stale app path`)
    for (const [, ref] of body.matchAll(/\]\(([a-z-]+\.md)\)/g)) {
      assert.ok(existsSync(new URL(`../contributing/${ref}`, import.meta.url)), `${name} links missing ${ref}`)
    }
  }
})

test('hard stops, the privacy allowlist, and the approval gate live only in the core', () => {
  for (const heading of ['## Hard stops', '## What may leave — the privacy allowlist', '## The approval gate']) {
    assert.ok(core.includes(heading), heading)
    for (const name of modeFiles) assert.ok(!mode(name).includes(heading), `${heading} duplicated in ${name}`)
  }
})

test('CI diagnosis prefers the failure summarizer over full log dumps', () => {
  assert.match(core, /scripts\/ci-failures\.sh <owner\/repo> <pr-number\\\|run-id>/)
  assert.match(mode('publish.md'), /scripts\/ci-failures\.sh <owner\/repo> <pr-number\|run-id>/)
  assert.match(mode('publish.md'), /saves the full logs to a file and prints only the failing jobs/)
})

test('explicit exact chat approval does not need a second Contribute approval', () => {
  assert.match(prose, /An explicit, unambiguous instruction in chat is a valid yes/)
  assert.match(prose, /The partner does not need to repeat that same approval in Contribute/)
  assert.match(prose, /go straight to its publish card \(\[publish\.md\]\(publish\.md\)\): do not ask first whether to ask, nor for a matching Contribute press/)
  assert.match(prose, /the one tick Möbius itself requires for each send, update or Ready .*? is not a repeat, and no message replaces it/)
  assert.match(prose, /chat approval changes the approval surface, not the safety preflight/)
})

test('review, fix and merge never sends the agent to a review or comment card', () => {
  assert.doesNotMatch(mode('maintainer.md'), /`(approve|request-changes|comment)` card/)
})

test('review, fix and merge starts runs whose pushes the chat can approve', () => {
  const steps = mode('maintainer.md').split('## Review, fix and merge several PRs')[1].split('\n## ')[0]
  assert.match(steps, /github_review\.py"` \(`github-workflows`\), without\s+`--app-id`/)
})

test('app publication is one reviewed outcome with an automatic local connection', () => {
  assert.match(prose, /one publication outcome, not a later public or destructive action/)
  assert.match(prose, /never present a second \*\*Link app\*\* decision/)
  assert.match(prose, /Do not call the publication complete until the local connection is recorded/)
})

test('scoped instructions authorize dependent publication steps but not merging or new scope', () => {
  assert.match(prose, /"create a PR for this fix" authorizes its private preparation, necessary fork and push, and PR creation/)
  assert.match(prose, /Neither instruction authorizes merging/)
  assert.match(prose, /Ask again for a different target, materially changed scope, risk, or public message/)
  assert.match(prose, /when the owner limited approval to a pinned version/)
  assert.match(prose, /A changed commit requires fresh review, not automatically a new owner decision/)
  assert.match(prose, /Never submit stale work/)
  assert.match(prose, /The broad cycle request alone still does not authorize an unenumerated push/)
  assert.match(prose, /Preparing is still private/)
})

test('ordinary CI verification is not an approval loop and read-only requests stay read-only', () => {
  assert.match(prose, /Ordinary read-only checks and bounded CI monitoring are verification, not another permission request/)
  assert.match(prose, /Do not invent indefinite monitoring/)
  assert.match(prose, /Keep a monitor-only request read-only/)
})

test('existing PR updates replace a description only while GitHub still shows the old text, said once', () => {
  assert.match(prose, /plan\.pr_metadata\.old_body/)
  assert.match(prose, /writes the new text only while GitHub still shows that old text/)
  assert.equal(skill.match(/no conditional (description )?write/g).length, 1, 'the residual risk is stated once, in ledger.md')
  assert.match(prose, /Source-only Autopilot grants do not authorize description changes or screenshot uploads/)
})

test('retired attached-work settlement is gone; Changes is informational only', () => {
  assert.doesNotMatch(prose, /settle_chat_changes|Changes ready to organize|--work-json|attached-work/)
  assert.match(core, /\*\*Changes\*\* view only lists its edits; it is never a request or approval/)
  assert.equal(existsSync(new URL('../settle_chat_changes.py', import.meta.url)), false)
})

// For one release window an older Möbius may still start the retired helper
// from Changes. The stub makes that helper stop and report; remove it after.
test('the attached-work stub tells an older helper the flow is retired and to change nothing', () => {
  const stub = read('attached-work.md').replace(/\s+/g, ' ')
  assert.match(stub, /Attached-work preparation is retired/)
  assert.match(stub, /Make no changes/)
  assert.match(stub, /Report back to the owner/)
  assert.match(stub, /Remove it after that window/)
  assert.doesNotMatch(stub, /agent_snapshot\.py|--work-json|restage|CAS/i, 'the stub gives no work instructions')
})

// The owner-facing docs outside the skill no longer describe Changes as a
// place where preparation or settlement happens.
test('product docs describe Changes as informational, not as a preparation flow', () => {
  const docs = ['README.md', 'PRODUCT.md', 'contributing/ledger.md'].map(name => read(name).replace(/\s+/g, ' ')).join(' ')
  assert.doesNotMatch(docs, /continue in its existing \*\*Changes\*\* view|settled work belongs in the chat's persistent Changes view|Recorded edits may prompt one lightweight preparation card|Changes preserve that lifecycle|Changes view settle/)
  const ui = read('ui/SourceConversations.jsx')
  assert.doesNotMatch(ui, /view: 'changes'|Open Changes|choose Changes/)
  assert.match(ui, /ask it to prepare its changes/, 'the error fallback still explains it')
  // One tap: the request is drafted in the conversation's composer, never sent.
  assert.match(ui, /type: 'moebius:open-chat', chatId: chat\.chat_id, draft: PREPARE_DRAFT \}/)
  assert.match(ui, /PREPARE_DRAFT = 'Prepare this conversation’s changes for review\.'/)
})

test('linked private reviews are locked until verified terminal cleanup', () => {
  assert.match(prose, /worktree lock/)
  assert.match(prose, /Contribute review <record-id>/)
  assert.match(prose, /Lock every linked review immediately after creation/)
  assert.match(prose, /`git worktree prune` from stranding reviewed owner work/)
  assert.match(prose, /cleanup verifies the reciprocal Git pointer and releases that exact lock/)
})

test('verification reuses exact environments and owns exceptional installs', () => {
  assert.match(prose, /scripts\.wt-pytest\.sh|scripts\/wt-pytest\.sh/)
  assert.match(prose, /scripts\.wt-npm\.sh|scripts\/wt-npm\.sh/)
  assert.match(prose, /exact `package-lock\.json` match|`package-lock\.json` matches exactly/)
  assert.match(prose, /Do not run a direct `npm ci`/)
  assert.match(prose, /checkout-local `\.venv`/)
})



test('private publication and local installation have separate ownership', () => {
  assert.match(prose, /An ordinary PR may remain uninstalled/)
  assert.match(prose, /Never install private work or invent a source witness/)
  assert.match(prose, /Missing proof means no witness/)
  assert.match(prose, /Exact head, diff, approval, public target and retry checks remain mandatory/)
  assert.match(prose, /app-connection promise still requires its installed-source proof/)
  assert.doesNotMatch(prose, /The submit path proves `base_sha\.\.head_sha` is present in that source commit/)
})

test('a Goal does not manufacture permission or duplicate the owning decision surface', () => {
  assert.match(prose, /An open Goal does not create a new permission requirement/)
  assert.match(prose, /If permission is genuinely missing, use one decision surface/)
  assert.match(prose, /Do not ask for the same decision on both surfaces/)
  assert.match(prose, /a platform chat approval card \(`github-workflows` "Chat-approved actions"; for a send, update or Ready, the publish card\)/)
  assert.match(prose, /Never paste a Contribute card in chat/)
  assert.doesNotMatch(prose, /newest Contribute card/)
  assert.match(prose, /An approval request claims its work key itself/)
})

test('the general layer is project-shaped and Möbius facts live in its adapter', () => {
  const cycle = mode('cycle.md')
  const mobius = mode('adapter-mobius.md')
  const github = mode('adapter-github.md')
  for (const adapter of ['adapter-mobius.md', 'adapter-github.md']) {
    assert.ok(cycle.includes(`](${adapter})`), `cycle registers ${adapter}`)
  }
  assert.doesNotMatch(cycle, /## Current Möbius adapter/)
  assert.match(core, /under a project root its adapter registers/)
  assert.doesNotMatch(core, /the platform \(`\/data\/platform\/`\), and the shell/)
  assert.match(mobius, /the platform \(`\/data\/platform\/`\), and the shell/)
  for (const [name, body] of [['SKILL.md', core], ...['prepare.md'].map((n) => [n, mode(n)])]) {
    assert.doesNotMatch(body, /mobius-os\/mobius|area: ui|playwright-local|catalog\.json/, `${name} stays general`)
    // Send's screenshot hosting is documented with the stage call; capture tools and sizes belong to an adapter.
    assert.doesNotMatch(body, /mobius-screenshots|screenshot_upload|agent-screenshot|VIEWPORT_WIDTH|390 px/, `${name} leaves screenshot mechanics to ledger.md and the adapter`)
  }
  assert.match(github, /never assume\s+`main`/)
  assert.match(github, /defaultBranchRef/)
  assert.match(github, /\/data\/contrib\/<record-id>\/worktree/)
  assert.match(mode('prepare.md'), /target repository's required checks are the final gate/)
})

test('legacy bot and maintainer-only material each have one owner', () => {
  const legacy = mode('legacy-bot.md')
  const maintainer = mode('maintainer.md')
  for (const name of modeFiles.filter((n) => n !== 'legacy-bot.md')) {
    assert.doesNotMatch(mode(name), /relay_contribution_id|relay_revision/, `${name} leaves relay fields to the legacy file`)
  }
  assert.match(legacy, /relay_contribution_id/)
  assert.match(maintainer.replace(/\s+/g, ' '), /A run started with `--app-id` belongs to Contribute, whose decisions chat cards refuse/)
  assert.match(maintainer, /connect_app/)
  assert.ok(!existsSync(new URL('../contributing/review-merge.md', import.meta.url)))
  assert.doesNotMatch(mode('ledger.md'), /"repo_path": "\/data\/apps\/<slug>"/)
})

test('the co-author trailer is the default and an opt-out is explicit and disclosed', () => {
  assert.match(prose, /`coauthor_trailer: false` is the only way to omit that trailer/)
  assert.match(prose, /Contribute's review shows the omission; give the reason/)
  assert.match(prose, /unless the reviewed plan set `coauthor_trailer: false`/)
})

test('agents prepare independent PRs on the default branch, and a prepared stack record is prepared again on its own', () => {
  assert.match(core, /one independent PR on the default branch[^.]*never a stack/)
  const flat = prose.replace(/\s+/g, ' ')
  assert.match(flat, /Never write `plan\.stack`/)
  assert.match(flat, /a prepared record that still carries `plan\.stack` is never sent/)
  assert.match(flat, /prepare its change again as its own pull request on the default branch and leave the old record for the owner to discard/)
  assert.match(flat, /update of a pull request that is already open \(`pr_update`\), never prepare a second pull request for it/)
  assert.match(flat, /A pull request that was already published as part of a stack is finished as it is: do not retarget or close it/)
  // Stacks were retired on 2026-12-29: no file tells an agent how to start, repair or send one.
  assert.doesNotMatch(flat, /### Prepare a stack|### Send a stack|### Repair a prepared stack layer|submit-stack|update-stack|land-stack|stack\/\*\*/)
  const docs = ['README.md', 'PRODUCT.md'].map(read).join('\n').replace(/\s+/g, ' ')
  assert.match(docs, /agents are told never to build a stack/)
  assert.match(docs, /prepared as independent pull requests against the default branch, never as a stack/)
  assert.match(docs, /Contribute no longer sends a stack/)
  assert.doesNotMatch(docs, /Dependent PRs can be prepared as a \*\*stack\*\*|still shows and sends/)
})

test('skill text states rules rather than incident history', () => {
  assert.doesNotMatch(prose, /second doorway|Older platforms may still require|parallel Möbius-maintainer roster|chat-settlement|older boot cleaners|baked boot cleaner|ecosystem is young/)
})

test('pull-request records are staged and reviewed through Contribute, never hand-written', () => {
  assert.match(prose, /contributions\/<id>\/<record-id>\/stage/)
  assert.match(prose, /contributions\/<id>\/<record-id>\/review/)
  assert.match(prose, /never recompute or hand-write those fields/)
  assert.doesNotMatch(prose, /CAS-(store|mark|update) `?quality_review/)
})

test('the retired-flow stub ships with the app for its one release window', () => {
  const manifest = JSON.parse(read('mobius.json'))
  assert.ok(manifest.source_files.includes('attached-work.md'))
})

test('a PR is linked in chat as plain Markdown, never as a Contribute card', () => {
  // Every script the skill names is one the platform or this app ships: no card printer is left to run.
  for (const name of [...skill.matchAll(/([A-Za-z0-9_$"/]*?)\b([a-z_]+\.py)\b/g)]) {
    if (name[1].includes('SCRIPTS_DIR')) continue
    assert.ok(existsSync(new URL(`../${name[2]}`, import.meta.url)), `${name[2]} ships with Contribute`)
  }
  const link = mode('maintainer.md').split('## Link a PR in chat')[1].split('\n## ')[0].replace(/\s+/g, ' ')
  assert.match(link, /Write an ordinary Markdown link to the PR on GitHub/)
  assert.match(link, /Never paste a Contribute card for it/)
  assert.match(prose, /Never paste a Contribute card \(a `mobius-app` block\) in chat/)
})

test('new chat handoffs use one publish card for each exact reviewed PR', () => {
  const publish = mode('publish.md').replace(/\s+/g, ' ')
  // Every record is asked in chat with the platform's card; an older Contribute card never stands in for the approval.
  assert.match(publish, /Ask in the source chat, with one publish card per pull request\. Never generate or paste a Contribute card, and do not count on an older Contribute card in the chat to offer \*\*Send\*\*: ask here even when an old card names the record/)
  assert.match(publish, /never with an approval card you write yourself: the routes cannot read that one/)
  assert.doesNotMatch(publish, /record no approval|no live card in this chat names/)
  assert.match(publish, /in the authorized preparation scope that belong to this chat and can be sent now/)
  assert.match(publish, /Do not offer held, failed, or still-unconfirmed work/)
  assert.match(mode('prepare.md').replace(/\s+/g, ' '), /name the blocked tasks on the request/)
  assert.match(publish, /one tick per action, whatever they already said in chat/)
  assert.match(publish, /POST that request unchanged to that route, once, from the same chat, within 15 minutes/)
  assert.match(publish, /pins the record's text, target, head, diff and screenshots, so the route refuses a changed one/)
  assert.match(publish, /frozen_publication_binding\.record_fields` before offering approval and again before each write/)
  assert.match(publish, /An unanswered or declined item stays private/)
  assert.match(publish, /never send again to find out what happened/)
  assert.match(publish, /replaces the branch after its parent merged is sent only by the owner's own \*\*Update PR\*\*/)
  for (const name of ['prepare.md', 'cycle.md', 'settle-exits.md']) {
    assert.match(mode(name), /publish card|publish\.md/, name)
    assert.doesNotMatch(mode(name), /regular question block/, name)
  }
  assert.doesNotMatch(skill, /Offering Send in chat/)
  assert.match(publish, /`submission_mode: "mobius-bot"`\) is sent only from Contribute; do not offer it in chat/)
})

test('the README says Contribute draws no chat cards and old card links only navigate', () => {
  const readme = read('README.md').replace(/\s+/g, ' ')
  assert.match(readme, /Contribute draws no cards in chats\. It declares no `chat\.\*` capability, so a Contribute card left in an older transcript is an inert link: it offers no Send and no Fix in chat, and nothing runs behind it/)
  assert.match(readme, /Opening never starts or sends anything/)
  assert.doesNotMatch(readme, /newest card of a chat stays live|host-attested chat|Legacy Send cards/)
})

test('the agent verifies the publication outcome without asking for a second decision', () => {
  const publish = mode('publish.md').replace(/\s+/g, ' ')
  assert.match(publish, /Do not ask the owner to confirm whether a send happened/)
  assert.match(publish, /read back the publication outcome/)
  assert.doesNotMatch(mode('settle-exits.md'), /print (its|a fresh|a new) card/)
})

test('prepared PRs name the bug cause and show visible changes with attached screenshots', () => {
  const prepare = mode('prepare.md').replace(/\s+/g, ' ')
  const ledger = mode('ledger.md').replace(/\s+/g, ' ')
  const mobius = mode('adapter-mobius.md').replace(/\s+/g, ' ')
  assert.match(prepare, /A bug fix's `body_draft` names the cause/)
  assert.match(prepare, /you cannot name the cause it answers/)
  assert.match(prepare, /A change people can see shows it with before\/after screenshots/)
  assert.match(prepare, /Attach screenshots when you stage, never by pushing them yourself/)
  assert.match(prepare, /a visible change without screenshots or a stated reason for their absence, is not ready/)
  // Agents follow the stage call literally, so it carries the availability flag and the hosting rule.
  assert.match(ledger, /only when `mapi \/api\/github\/status` reports `"screenshot_upload": true`/)
  assert.match(ledger, /private hosting is allowed only when the hosting repository is the PR's base repository/)
  assert.match(ledger, /when the target is private and the owner does not own it/)
  assert.match(ledger, /regular file under `\/data` or the temp folder, not a link/)
  // The screenshot tool has no width option; the narrow capture goes through the helper.
  assert.match(mobius, /An `area: ui` PR or an app PR that changes what people see/)
  assert.match(mobius, /VIEWPORT_WIDTH=390 VIEWPORT_HEIGHT=844/)
  assert.match(mobius, /bash "\$SCRIPTS_DIR\/agent-screenshot\.sh" <route>/)
  assert.doesNotMatch(mobius, /Capture them with the Möbius `screenshot` tool/)
})

test('the privacy allowlist has exactly two entries and the mode files link to the screenshot entry', () => {
  const section = core.split('## What may leave — the privacy allowlist')[1].split(/\n## /)[0]
  const [allowlist, rest] = section.split('**Never, no exceptions:**')
  assert.ok(rest, 'the exclusions follow the allowlist')
  const entries = [...allowlist.matchAll(/^\d+\. \*\*([^*]+)\*\*/gm)].map((match) => match[1])
  assert.deepEqual(entries, ['Source code', 'UI screenshots of the change'])
  assert.match(allowlist, /these two, and that is the whole list/)
  const exclusions = rest.replace(/\s+/g, ' ')
  for (const item of ['`/data/shared/memory/`', 'app storage', 'the database', 'logs', '`/data/cli-auth/`', 'chat content', 'anything personal']) {
    assert.ok(exclusions.includes(item), `the allowlist still excludes ${item}`)
  }
  const hardStop = core.match(/^2\. \*\*([^*]+)\*\*/m)[1].replace(/\s+/g, ' ')
  assert.match(hardStop, /Only source code and screenshots of the change leave the instance/)
  assert.match(prose, /The allowlist below is exhaustive — never memory, storage, db, logs, creds, chat, or personal data\./)
  for (const name of ['prepare.md', 'ledger.md']) {
    assert.match(mode(name).replace(/\s+/g, ' '), /screenshot entry of the privacy allowlist in \[SKILL\.md\]\(SKILL\.md\)/, `${name} refers to the core rule`)
  }
  assert.match(mode('adapter-mobius.md').replace(/\s+/g, ' '), /attach that screenshot when you stage/)
})

test('a published PR is restored through Contribute before any work on it', () => {
  const branch = mode('prepare.md').replace(/\s+/g, ' ')
  assert.match(branch, /Before editing, testing, or restaging a published PR, check that its folder at `plan\.repo_path` exists\. Only if it is missing, restore it/)
  assert.match(branch, /refused with `not_published`, even with the folder present/)
  assert.match(branch, /\/restore-checkout`/)
  assert.match(branch, /Never rebuild it by hand/)
  assert.match(mode('publish.md').replace(/\s+/g, ' '), /one a running program is working in/)
})

// Agents read the ordinary path at the start of every contribution and keep it
// in context, so it stays two mode files beside the core and within a budget.
test('the ordinary PR path is the core plus prepare.md and publish.md', () => {
  const path = core.split('## The ordinary path')[1].split(/\n## /)[0]
  assert.match(path, /\]\(prepare\.md\)/)
  assert.match(path, /\]\(publish\.md\)/)
  const prepare = mode('prepare.md')
  const publish = mode('publish.md')
  for (const route of ['/stage', '/review', '/restore-checkout']) assert.ok(prepare.includes(route), `prepare.md has ${route}`)
  for (const route of ['/submit', '/update-existing', '/release-checkout', '/cleanup-staging']) assert.ok(publish.includes(route), `publish.md has ${route}`)
  assert.match(publish, /scripts\/pr-checks\.sh/)
  assert.match(publish, /scripts\/pr-merged\.sh --queued/)
  assert.match(prepare.replace(/\s+/g, ' '), /Never rebase a published branch/)
  assert.match(publish.replace(/\s+/g, ' '), /never `gh pr merge`/)
  const bytes = [core, prepare, publish].reduce((sum, text) => sum + Buffer.byteLength(text), 0)
  assert.ok(bytes <= 44 * 1024, `the ordinary path is ${bytes} bytes`)
})
