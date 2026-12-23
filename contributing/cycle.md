# Contributing: the project cycle (owner intents)

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.
The intents below are complete requests: do the routine discovery and
sequencing without asking the owner to restate them, and keep every hard stop.
Each stage is the same for every project; read the project's adapter (end of
this file) before touching source.

## Start queue work from one snapshot

When a task covers more than one contribution, start from Contribute's
read-only queue snapshot instead of rebuilding state with `gh`, Git and ledger
calls:

```bash
python3 /data/apps/contribute/agent_snapshot.py   # --json when machine-readable output helps
```

It lists active items in dependency order with each reviewed and local
revision, working-tree state, GitHub head, review state, mergeability and CI;
an inaccessible PR is a warning, not a failure. Make a focused per-item read
only for a gap the snapshot does not cover.

## Prepare my changes

**Prepare my changes**, **prepare to submit** and a project-level Contribute
handoff approve private preparation only. Unless the owner narrows the scope,
inventory every current Contribute project source position and prepare every
coherent, reusable change that is safe to share. Do not assume that every
customized, personal or local-only project belongs upstream.

1. Refresh the queue snapshot and the read-only Projects/source status rather
   than trusting counts copied into a handoff.
2. Classify each difference: working draft, reusable local change, landed
   contribution already recognized, incoming shared work, compatible change,
   true conflict, private/personal project, or unavailable source. Never turn
   incoming-only work into a contribution and never publish runtime data.
3. Group reusable work by owning repository, deduplicate it against existing
   PRs and issues, and prepare each as in [prepare.md](prepare.md):
   independent PRs against the default branch, never a stack. When a later
   chat refines an existing record, keep its `chat_id` and CAS-add both chats
   to `chat_ids` ([ledger.md](ledger.md)). The source chat is the parent and
   final integrator for chat-scoped work. If genuinely independent project
   work can proceed in parallel, delegate bounded tasks with the durable
   background Delegation path from the source run, wait for every result, and
   let the source parent reconcile the source, stage the PR records and write
   the issue and comment records. Never replace that relation with an
   app-owned chat that merely mentions the source chat.
4. Hand off as in [prepare.md](prepare.md), with the regular question block
   for ready PRs. Report what was prepared and what was left local, private,
   incomplete, duplicated or blocked. Nothing public happens in this intent.

Make it a durable Goal (inventory, preparation, verification, handoff) when it
spans several projects or review units; a single small project can stay an
ordinary turn.

## Finish the contribution cycle

**Finish the contribution cycle**, **handle the existing changes and submit
them**, **submit and sync** and **align my projects with upstream** are one
durable outcome, almost always a Goal. The default scope is every active
Contribute PR plus every current reusable local change, unless the owner names
a narrower repository or project.

1. Refresh the queue and Projects status, fetch canonical upstream read-only
   for every in-scope repository, and re-read live record states (prepared
   records may have become public or merged). Never pull, rebase, reset or
   switch the shared live checkout; alignment for review happens in isolated
   checkouts.
2. Privately repair stale reviews, failed checks ([publish.md](publish.md)
   "Watch checks"), merge conflicts and sound review feedback, and prepare
   newly found reusable changes. Leave genuine owner choices, unsafe work and
   unrelated refactors explicitly blocked.
3. Apply Hard stop #1 to the reviewed set. Carry out explicitly requested
   publication or updates for objectively identified work without asking
   again. The broad cycle request alone still does not authorize an unenumerated push,
   comment, PR, issue or merge: present genuinely undecided public scope as
   one batch. Restage and re-review changed branches before publishing.
4. After submission, Autopilot owns ordinary PR feedback. If this chat promises
   to continue after CI, review, queue or merge, declare the durable Wait in
   [publish.md](publish.md) "Watch checks".
5. Once every in-scope public item is merged, closed, superseded or honestly
   blocked, reconcile each local project through its adapter's reviewed update
   path. Preserve private and local-only work and genuine local overlays, send
   overlaps to the owning resolver instead of resetting them, and keep any
   separately confirmed activation or restart gate.
6. Refresh Projects once more. Completion means the accepted upstream work is
   present locally and every remaining difference is classified as intentional
   local work, private data, an active draft, unavailable source or a named
   blocker. Release the staging checkout of every terminal record
   ([publish.md](publish.md) "Clean up"); the cycle is not complete while a
   terminal record still owns a checkout. Report prepared, sent,
   merged/superseded, blocked, aligned, cleaned and deliberately local
   outcomes in one concise handoff.

Never replace these stages with a blind reset or a one-click destructive
shortcut: the owner names the outcome once, and publication, update review,
conflicts and restart keep their own gates.

## Project adapters

An adapter supplies five facts: the **working source** (where local changes
live), the **shared source** (the accepted upstream a review is based on),
**publication** (how an approved review becomes public), the **local update
path** (how accepted work returns), and **private material** beyond the core
allowlist. If a project has no truthful adapter, keep it visible and name the
missing capability instead of improvising with raw Git.

| Target | Adapter |
|---|---|
| The Möbius platform, shell, or an installed app shown in Contribute Projects | [adapter-mobius.md](adapter-mobius.md) |
| Any other GitHub repository — the owner's own project or third-party open source | [adapter-github.md](adapter-github.md) |
