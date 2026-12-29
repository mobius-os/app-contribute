---
name: contributing
description: "Contribute app's project-collaboration skill. Read before ANY public GitHub action, and for prepare my changes / prepare all, address existing contributions (settling a stranded update or a merge that never landed included), finish the contribution cycle / submit and sync / align with upstream, and review or merge selected PRs."
---
# Contributing upstream

This skill moves local project changes into private review, then public
collaboration, then back into the local projects. Read it when the partner asks
to prepare, publish or work on a contribution, not merely because a local change
could be shared. A project adapter supplies the facts that differ between
targets; everything else applies to every target. After context compaction,
re-read this file and the one mode file you were working in.

## Hard stops

1. **No public action without explicit scoped approval.** An explicit,
   unambiguous instruction in chat is a valid yes for the named work. For
   example, "create a PR for this fix" authorizes its private preparation,
   necessary fork and push, and PR creation with a truthful source-only title
   and description. "Update this PR" authorizes the reviewed in-scope update.
   The partner does not need to repeat that same approval in Contribute or
   approve each mechanical step; the one tick Möbius itself requires for each
   send, update or Ready ([publish.md](publish.md) "The publish card") is not a
   repeat, and no message replaces it. Neither instruction authorizes merging;
   merging needs its own explicit instruction or approval. A changed commit
   requires fresh review, not automatically a new owner decision. Ask again
   for a different target, materially changed scope, risk, or public message,
   or when the owner limited approval to a pinned version. Never infer
   approval from silence, standing preferences, or another agent's request. A
   message the owner typed in this chat approving the exact action counts where
   a guarded action accepts it (`github-workflows` "Chat-approved actions").
2. **Only source code and screenshots of the change leave the instance, and
   only after you re-read the FULL diff and look at every image.** The
   allowlist below is exhaustive — never memory, storage, db, logs, creds,
   chat, or personal data. The `body_draft`, the `.diff` and the attached
   screenshots are exactly what goes public.
3. **Never submit stale work.** If the staged `base_sha`, `head_sha` or
   canonical diff has drifted, re-stage and re-review the current version.
   Review and freshness checks apply whichever surface carried the approval.

## The ordinary path

Most requests are one independent PR on the default branch, new or an update to an open one; never a stack.
Changes that depend on each other are one PR with clear commits, or the next PR opens from the updated default branch after the previous one merged.

1. Read the target's adapter: [adapter-mobius.md](adapter-mobius.md) for the
   Möbius platform, shell or an installed app, otherwise
   [adapter-github.md](adapter-github.md).
2. [prepare.md](prepare.md): check prior work, build the locked review
   checkout, review the code, stage it, record the verdict, hand off.
3. [publish.md](publish.md): ask or send, watch checks, merge when approved,
   clean up.

## Other tasks

| When you are about to… | Read |
|---|---|
| Run an owner intent across the queue (**prepare my changes / prepare all**, **finish the contribution cycle / submit and sync / align with upstream**), take a queue snapshot, or reconcile local projects after merges | [cycle.md](cycle.md) |
| Write a record by hand (issue, comment, another author's PR), CAS-update a record or `chat_ids`, read `status`/`lifecycle` words or job fields, attach screenshots (hosting and refusals), or replace a PR description | [ledger.md](ledger.md) |
| Settle a stranded update or a merge that never landed | [settle-exits.md](settle-exits.md) |
| Work that needs upstream push or merge rights: **Review**, **Review & merge** or **Review, fix & merge** of selected PRs, the message **Review, fix and merge** opens a chat with, **Prepare & merge**, publishing an app into its own `mobius-os/app-<id>` repository (`connect_app`) | [maintainer.md](maintainer.md) |
| Diagnose failed CI: `/data/platform/scripts/ci-failures.sh <owner/repo> <pr-number\|run-id>`, never a full `gh run view --log` dump | [publish.md](publish.md) “Watch checks” |
| Any record with `submission_mode: "mobius-bot"` | [legacy-bot.md](legacy-bot.md) |
| Answer review activity in an "Autopilot: …" chat | the `review-followup` skill, not this one |

## Tools and GitHub status

Use `mapi` for every API call in these files; it adds `$API_BASE_URL` and
`$AGENT_TOKEN`, so never hardcode localhost. Use each path exactly, trailing
slash included (`/api/apps/`): a slash-less variant is a plain 404. Many writes
answer 204 with no body; that silence is success. Verify with a GET, or print
the status with `mapi -o /dev/null -w '%{http_code}' …`.

`mapi /api/github/status` says what is possible:

- `connected: true` with a `login`: `gh` and every `git push` to github.com
  authenticate as the owner, and nothing at the Git layer gates that; Hard stop
  #1 is the whole safety net. Never run a bare `git push` to a GitHub remote
  outside the guarded Send path, nor `gh pr merge` or another raw GitHub
  mutation where these files name a guarded route. Never look for or print the
  token.
- `connected: false`: prepare and review privately; sending needs a connected
  account.
- `gh_version: null`: `gh` is unavailable; tell the partner a platform update
  is needed instead of improvising.

New contributions use the connected owner's account. Never add the legacy
`submission_mode: "mobius-bot"` marker to a record.

GitHub is connected in **Möbius Settings → Accounts → GitHub**, independently of
this app. Review, pinned merge and scoped repair of named PRs also work without
Contribute, through the core `github-workflows` skill
(`python3 "$SCRIPTS_DIR/github_review.py"`). All hard stops still apply.

## What may leave — the privacy allowlist

Hard stop #2 in full.

**Contributable — these two, and that is the whole list:**

1. **Source code** — source files of the target repository,
   under a project root its adapter registers. A generic GitHub target's root
   is its own checkout.
2. **UI screenshots of the change** — images you captured of the changed
   interface from neutral or synthetic state, checked for everything listed
   below, attached to the prepared record, and published only with the
   owner's approval of that exact record. A screenshot that shows any of it
   must not be attached; recapture with neutral data or leave it out.

**Never, no exceptions:** anything under `/data/shared/memory/`, app storage
(`/data/apps/<int-id>/` — numeric-id dirs are runtime data, not source), the
database, logs, `/data/cli-auth/`, chat content, and anything personal — names,
schedules, health data, locations, habits, the partner's writing. Commit
messages, branch names, and PR bodies leak too: keep them generic ("fix
empty-state crash", not "fix crash when <name>'s workout log is empty").

**Re-read the FULL diff — every changed line, not the file list** — the
canonical `base_sha..head_sha` diff against the accepted base the adapter
names. Local commits routinely carry partner data into source (a seeded
example, a hardcoded name, a test fixture with real entries): strip anything
personal or don't propose.

## The approval gate

Private preparation begins only from an explicit partner request, including a
project-level or **Prepare to submit** handoff from Contribute. A chat's
**Changes** view only lists its edits; it is never a request or approval.

**One decision, no duplicate approval.** When the owner's instruction already
covers the action, go straight to its publish card ([publish.md](publish.md)):
do not ask first whether to ask, nor for a matching Contribute press. Run
the same exact-head, full-diff, identity and freshness checks: chat approval
changes the approval surface, not the safety preflight. An open Goal does not
create a new permission requirement. If permission is genuinely missing, use
one decision surface: a platform chat
approval card (`github-workflows` "Chat-approved actions"; for a send, update or
Ready, the publish card), the regular question block's owner-only approval for
an action without one, or an
in-app Contribute control when the owner's own press is required and no chat
card covers the action yet. Never paste a Contribute card in chat. Do not ask for the same decision on both surfaces. An
approval request claims its work key itself; do not claim it separately first.
If an existing card already started a send, let it settle; never resend it.

A chat-scoped review, repair or failed-publication recovery continues as a
hidden turn in its source chat. Contribute starts an app-owned conversation
only for global work that has no source chat. Background helpers return
evidence or edits to their parent; they never become owner-facing
contribution homes.

Read the request in context, using Hard stop #1:

- **Prepare privately** means prepare and review. Preparing is still private:
  no fork, push, PR, issue or comment.
- **Create/send a PR for this work** means prepare, review, publish, and verify
  that PR, not just prepare it for another approval. Ordinary read-only checks
  and bounded CI monitoring are verification, not another permission request;
  use a durable Wait if this chat owes a result after the turn. Do not invent
  indefinite monitoring after the requested outcome is complete.
- **Should this be contributed?** is a question, not publication authority. If
  the target or public scope is genuinely ambiguous, finish safe private
  preparation and ask only for that decision.
- **Refine first** authorizes the private refinement, not publication. Ask for
  missing feedback through a saved question only if it is needed.
- **Not now** declines the proposed action; do not re-offer the same version.
  An unanswered, preselected, or empty card is not approval.
