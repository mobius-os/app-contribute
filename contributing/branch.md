# Contributing: build the review branch

Mode file of the `contributing` skill. The core
([SKILL.md](SKILL.md): Hard stops, privacy allowlist,
approval gate, file table) always applies. The `plan` fields and review
contract live in [prepare.md](prepare.md); ledger writes
in [ledger.md](ledger.md). The target's adapter names
the working source, accepted base, and any target-specific recipe.

Run these during preparation authorized by a prepare, publish, or update request.
Do not fork, push, or create a PR here.

## Cleanup ownership

Resource cleanup is part of the work, not an unrelated maintenance favor.

- The agent that creates a temporary clone, worktree, dependency install,
  browser profile, build output, or test environment owns it through success,
  failure, cancellation, and interruption. Preserve the reviewed source,
  durable record, exact diff, receipts, and provenance; release regenerable
  artifacts as soon as their check or handoff is complete.
- The contributing/integrating agent inherits ownership of the durable staging
  checkout while a contribution is prepared, open, or awaiting reconciliation.
  Once the record is terminal, call its `cleanup-staging` endpoint and verify
  the checkout is gone. A pushed or merged change is not a complete handoff if
  its disposable local copy remains behind. An answer with `kept_for` means
  another unfinished contribution still uses that checkout (a follow-up
  prepared in the same clone, for example): leave it in place. Contribute asks
  again later and removes it once nothing needs it. Give each new contribution
  its own checkout folder so one never depends on another's.
- A published PR does not keep its review files. After **Send PR**, **Update
  PR**, or an Autopilot round's `complete`, Contribute releases the checkout
  when it holds exactly the pushed head with nothing modified or untracked:
  the working files go, the branch stays in the source repository. A copy
  with unpublished work, one a running program is working in, a stack layer,
  or a folder another unfinished record shares is simply kept on disk. To
  release one by hand (after fixing CI, for example), `POST
  /api/github/contributions/<app-id>/<record-id>/release-checkout`; that
  call returns the reason in `kept` when it keeps the folder.
- Before editing, testing, or restaging a published PR, check that its folder
  at `plan.repo_path` exists. Only if it is missing, restore it: `POST
  /api/github/contributions/<app-id>/<record-id>/restore-checkout`. It is for
  open or draft records only (a published PR with a staged update reads
  `prepared` and is refused with `not_published`, even with the folder
  present), and a Möbius without this route answers 404. It rebuilds the locked
  worktree at `plan.repo_path` from the local branch, or fetches the PR head
  from GitHub when that branch is gone, and refuses (`branch_moved`,
  `restore_mismatch`) instead of guessing. Never rebuild it by hand.
- A prepared, not yet published record may need its source checkout for safe
  review or repair, but it does not need copied `node_modules`, virtual
  environments, caches, or build output while idle. Remove those after
  verification when no process is using them; record an owner and expiry for
  any exceptional long-lived artifact.
- Prefer the environment the adapter names for checks (the Möbius adapter has
  checkout-local wrappers). If a check genuinely requires a new install, make
  that install temporary and remove it in the same turn on success, failure,
  cancellation, or interruption.
- The Contribute scheduled job retries missed terminal cleanup. Reflection may
  identify ambiguous residue and produce a bounded housekeeping plan. Both are
  repair backstops, never substitutes for the lifecycle owner and never grounds
  for deleting an unmatched or dirty checkout blindly.

## Refresh upstream before review

Fetch the target's default branch immediately before constructing the review
checkout. Base the isolated review on that freshly fetched commit, then replay
only the attributable local commits and working diff. Use three-way application
where upstream moved; never copy an older complete tree over newer upstream
source, and never move the branch or worktree currently served to the partner.
If the replay conflicts and the combined intent is not unambiguous, stop with
the exact overlap instead of guessing. Run the same tests after replay that the
change would have run on the older base.

Before staging, inspect untracked and generated-looking paths. A clearly
repository-wide generated path earns the smallest reusable `.gitignore` rule;
review that rule as source and settle the generated path locally. Ambiguous
files remain an owner decision—do not grow a hidden ignore mechanism.

## Keep exploration out of durable staging

`/data/contrib` is the final review boundary, not a general Git workspace. Until
preparation is authorized and one exact review + record id
have been chosen, keep review clones, rebase trials, integration carriers,
builds, and candidate fixes under the current turn's `$TMPDIR`. That scratch is
owned by the chat run and swept after it becomes idle.

Use independent clones whose `.git` directory lives inside the scratch clone.
Do not create linked worktrees there: the scratch sweeper removes directories
recursively and cannot unregister a linked worktree from its source repository.
Once the review is exact, create only its record-bound checkout at
`/data/contrib/<record-id>/worktree`; keep alternate candidates ephemeral and
remove them in the turn that created them.

## The durable review checkout

Every staged review lives at `/data/contrib/<record-id>/worktree`, stored as
`plan.repo_path`. Make it a **linked worktree of the working source** so its
`.git` is a file pointing at that repository (when an adapter has no local
repository to link, it clones with `--separate-git-dir` instead); never create
a nested `.git` directory under `/data/contrib`. The working source stays on its own branch —
only the review worktree is on the topic branch, so live edits and updates
cannot land on the review.

```bash
SOURCE=<working source named by the adapter>
WORKTREE=/data/contrib/<record-id>/worktree
git -C "$SOURCE" worktree add -b fix/<topic> "$WORKTREE" "$BASE_SHA"
git -C "$SOURCE" worktree lock \
  --reason "Contribute review <record-id>" "$WORKTREE"
cd "$WORKTREE"
git apply --3way --index --binary "$LOCAL_DIFF"   # the attributable change only
git_email="$(git config --global --get user.email || true)"
if [ -n "$git_email" ] && [ "$git_email" != "agent@mobius" ]; then
  git config user.name "$(git config --global --get user.name)"
  git config user.email "$git_email"
fi
git commit -m "<one line, generic>" \
  -m "Co-authored-by: Möbius Agent <mobius-agent@users.noreply.github.com>"
```

`$BASE_SHA` is the freshly fetched accepted base and `$LOCAL_DIFF` the owner's
attributable change, both as the adapter describes. Then stage the record
with `repo_path: "$WORKTREE"` (the stage call in [ledger.md](ledger.md)); it
derives the base, head, canonical diff and source provenance itself. Every
later fix, rebase, split, or upstream merge in this checkout is committed and
restaged the same way; never recompute or hand-write those fields.

The co-author trailer is the default on every contributed commit: the partner
stays author, Möbius is the visible co-author. Omit it only as the reviewed
`plan.coauthor_trailer: false` choice described in
[prepare.md](prepare.md).

Lock every linked review immediately after creation, before applying or
committing its diff. The record-specific lock keeps an unrelated
`git worktree prune` from stranding reviewed owner work; terminal contribution
cleanup verifies the reciprocal Git pointer and releases that exact lock.

## Updating an existing open PR

When a new owner-authored change belongs on a PR that is already open, update
that contribution's existing record instead of opening a duplicate or pushing
around Contribute. Preparation stays private; publish only when Hard stop #1
covers the update. A clear request to update this PR already supplies that
authority within its scope.

1. If the checkout folder is missing, restore it first (`restore-checkout`,
   above). Build on the
   public pushed head: the review checkout's branch must contain
   the PR's current head. Never rebase a published branch. To clear a merge
   conflict with upstream (for example after the PR left the merge queue),
   merge upstream into the branch; the merge commit needs the co-author
   trailer like any other contributed commit.
2. Commit the change and restage the record. Staging turns an open or draft PR
   into a `pr_update`, refuses a branch that dropped the public head, and
   stores the complete base-to-new-head diff (what maintainers will review, not
   only the new delta). The record keeps its id, PR URL, number, branch,
   `head_repository`, and original `submitted_at`. For every `pr_update`,
   staging stores the exact live values it observed as
   `plan.pr_metadata.old_title` and `plan.pr_metadata.old_body`. Omitted desired
   text copies those exact bytes. Explicit `title`, `body_draft`, and screenshots
   instead propose a reviewed replacement; see **Description edits** in
   [ledger.md](ledger.md).

3. Re-run the full private review on the new head and record its verdict. A
   changed checkout, diff, ancestry, or upstream conflict blocks the public
   action regardless of where the owner approved it. An ordinary PR does not
   require its changes to be installed locally. A reviewed app-connection
   promise still requires its installed-source proof.
4. Apply Hard stop #1 to the freshly reviewed update; proceed if it is already
   authorized, otherwise ask once. **Update PR** is a version-pinned approval
   surface, not an extra step after an explicit in-scope update instruction. The
   guarded update route rechecks the live PR identity, and the public title and
   body against the staged old text, before mutation. Source-only Autopilot
   grants do not authorize description changes or screenshot uploads. Ordinary
   **Send PR** still rejects a branch that already has a PR; raw `git push`
   is never a substitute for the guarded update.

5. After a successful update, the same record returns to `open`, retains its
   original submission time, records `last_updated_pr_at`, and advances an
   existing Autopilot grant to the new public head without creating, enabling,
   or retargeting a grant.

To change a public title or description itself, see *Editing a PR's title or
description* in [publish.md](publish.md).
