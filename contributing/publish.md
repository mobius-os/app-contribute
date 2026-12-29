# Contributing: publish, watch, merge, clean up

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies:
every public action here needs the partner's scoped approval (Hard stop #1).
Recording an approval request is only a handoff, never permission to send.

## The green light

Publish an `all_clear` record when the owner's instruction covers it under
Hard stop #1. Whichever surface carries the yes, re-read the record immediately
before sending and use the guarded route. A stale record goes back to review:
restage and re-review it, then Hard stop #1 decides whether the existing
instruction still covers it. Do not stretch a version-pinned approval.

## The publish card

Möbius itself requires the owner's tick for every send, update and Ready of a
pull request under their account, one tick per action, whatever they already
said in chat. The tick is on a card Möbius builds from the record and Git: the
exact text, target, version and every changed file. Ask for it with the
`publish` action of the `github-workflows` skill ("Chat-approved actions"),
never with an approval card you write yourself: the routes cannot read that
one, so the owner would have to approve twice.

1. Request the `publish` card with the `record_id`, the `operation` (`submit`,
   `update_existing` or `ready`), the prepared `head_sha` (for `ready`, the
   pull request's pushed head) and, for `submit`, `publication_stage` and
   `autopilot`. Use `draft` unless the owner asked for review-ready or a
   standing approval says otherwise, and `autopilot: false` unless separately
   and explicitly authorized.
2. On the tick, apply the approval. It returns the `route` and the `request`:
   POST that request unchanged to that route, once, from the same chat, within
   15 minutes. Then read back the result.
3. A changed record, choice or GitHub account needs a fresh card. After an
   unclear result, inspect the saved attempt and the live pull request; never
   send again to find out what happened, and ask again only to retry.

The buttons inside Contribute show the same confirmation and send directly.
Closing or refusing the card sends nothing. Where this Möbius does not know the
`publish` action, record a regular owner-only approval naming the exact record,
action and reviewed head instead, then call the record's `/submit`, `/ready` or
`/update-existing` route with the reviewed record as `expected_record`.

A record flipped to `abandoned` means the partner dropped it: never argue with
it or resurrect it unasked. Dropping only the update on a public PR leaves the
PR open or draft with no update waiting; do not restage that update unasked.

## Asking to publish in chat

Ask in the source chat, with one publish card per pull request. Never generate
or paste a Contribute card, and do not count on an older Contribute card in the
chat to offer **Send**: ask here even when an old card names the record. Never
duplicate an in-flight send or an existing approval request. Check
`GET /api/github/status` for `frozen_publication_binding.record_fields` before
offering approval and again before each write; if the check fails or the field
is not an array, do not send from chat: use the control inside Contribute. A
record set to go through the Möbius relay (`submission_mode: "mobius-bot"`) is
sent only from Contribute; do not offer it in chat.

For independent, `all_clear` records in the authorized preparation scope
that belong to this chat and can be sent now, summarize the proposed sends.
Do not offer held, failed, or still-unconfirmed work. Include the reviewed titles, repositories, change
sizes, any screenshots that will be published, and links to the private
reviews. Then request one publish card per pull request; the owner can approve
some and leave others private. Don't also request a second approval in
Contribute.

- On the tick, re-read the record and verify the live target and freshness
  before the POST. The card pins the record's text, target, head, diff and
  screenshots, so the route refuses a changed one; re-review before offering a
  materially changed proposal. An unanswered or declined item stays private;
  release a declined claim.
- Report each outcome separately. Do not ask the owner to confirm whether a
  send happened; read back the publication outcome.
- An update that replaces the branch after its parent merged is sent only by
  the owner's own **Update PR** in Contribute.

A delegated helper cannot Send or Update PR, and cannot read
`GET /api/github/status`: those routes answer 403 by design, because they act
for, or disclose, the owner's GitHub connection. A helper may prepare, stage
and review up to `all_clear`. The top-level chat calls the guarded route, and
puts the connected `login` and the `screenshot_upload` result in the helper's
brief.

## Updating an existing PR after approval

A prepared, `all_clear` `pr_update` record ([prepare.md](prepare.md)
"Updating an existing open PR") is published with a publish card whose
`operation` is `update_existing`, and the call the **Update PR** button uses:

```bash
mapi -X POST /api/github/contributions/<id>/<record-id>/update-existing \
  -H "Content-Type: application/json" -d @"$UPDATE_REQUEST"
```

`$UPDATE_REQUEST` names a private JSON file holding the approval's `request`
unchanged (the reviewed snapshot as `expected_record`). The route rechecks the
reviewed head, diff, live PR identity and old text, fast-forwards the branch, and returns the record at
`open` with `last_updated_pr_at`. Confirm the PR's `headRefOid` equals
`plan.head_sha`. The `/update` route belongs to a live Autopilot run; never use
it for owner-approved updates.

## What Send checks

Send claims the record as `submitting`, re-proves the exact reviewed head and
canonical diff, and requires the Möbius Agent co-author trailer unless the
reviewed plan set `coauthor_trailer: false`. A push to the target itself keeps
the commit identity as committed, so commit as the owner; otherwise Send pushes
to the owner's fork and stops on a diverged one. A failed preflight returns the
record to `prepared` with `last_submit_error`: repair within scope, restage,
re-review, and continue under the existing instruction when Hard stop #1
permits; stop only for a genuinely missing decision.

## After it's sent: autopilot

Sending with autopilot on records a platform grant to answer reviews on that PR
until it merges or closes; the platform runs a fresh "Autopilot: …" chat per PR
with the `review-followup` skill, which governs there. The record's `autopilot`
block is a display-only mirror: never treat it as authorization or edit it.
Pause or Resume needs an explicit partner action, in Contribute or by an
unambiguous chat instruction to use that guarded operation.

## Watch checks

The target's CI starts when the PR is sent. Read check state with
`gh pr checks <pr-number> -R <owner/repo>`; a finished check is not a passing
one, so read each conclusion. When this chat promises a result after CI,
review, queue or merge, declare a durable read-only Wait (the `waiting` skill);
prose is not a watcher. Wait for checks with
`/data/platform/scripts/pr-checks.sh <repo> <pr> <sha>`, which fails at once if
that commit never became the PR head. Wait for a queued merge with
`/data/platform/scripts/pr-merged.sh --queued <repo> <pr> [sha]`: it checks
once and exits 0 merged, 1 not yet, or 2 stopped with its reason on stderr
(closed unmerged, left the queue, head is not that sha, or unreadable).
Refresh the real head and outcome whenever the chat resumes.

Diagnose a failed run with the summarizer, never a full log dump; pass the
PR's own repository:

```bash
/data/platform/scripts/ci-failures.sh <owner/repo> <pr-number|run-id>
```

It saves the full logs to a file and prints only the failing jobs and their
failure lines; open the saved log only where those lines point. Diagnosis and
bounded monitoring are read-only verification. Repair privately and re-review;
whether a new public push is covered is decided by Hard stop #1, not by the
fact that CI failed. Keep a monitor-only request read-only.

## Merge

Merging needs its own approval (Hard stop #1). The owner merges from
Contribute; from chat, use the guarded `merge` action of the
`github-workflows` skill ("Chat-approved actions"), never `gh pr merge` or
another raw merge.

Closing, opening for review, returning to draft and requesting review work the
same way: read "Chat-approved actions" before asking, and let its request make
the card. An approval card you write yourself cannot be applied to any of these
actions, so the owner would have to approve twice.

## Clean up

- After **Send PR**, **Update PR**, or an Autopilot round's `complete`,
  Contribute releases the checkout itself when it holds exactly the pushed head
  with nothing modified or untracked: the files go, the branch stays in the
  source repository. It keeps a copy with unpublished work, one a running
  program is working in, a stack layer, or a folder another unfinished record
  shares. To release one by hand (after fixing CI, for example),
  `POST /api/github/contributions/<id>/<record-id>/release-checkout`; `kept`
  gives the reason when it keeps the folder.
- You own the staging checkout while its record is prepared, open or awaiting
  reconciliation. Once the record is terminal (merged, closed, superseded,
  commented or abandoned), call
  `POST /api/github/contributions/<id>/<record-id>/cleanup-staging` and verify
  the checkout is gone; a pushed or merged change is not handed off while its
  disposable copy remains. `kept_for` means another unfinished contribution
  still uses it: leave it, and Contribute removes it later.
- The scheduled job's cleanup retries and Reflection's housekeeping are
  backstops, never a substitute for the owner of the work and never grounds for
  deleting an unmatched or dirty checkout blindly.

## Commenting on an issue or discussion

For screenshot evidence on a tracked PR, prefer the reviewed Respond workflow:
`respond_result.py save` accepts `replies` and `screenshots` without a description
change. Read the app's `respond-result.md` for its exact input. Save against the
PR's current head with no new commits for a comment-only response. If the commits
go out another way (`update-existing`), save the result after that push: one
saved before it reads "Out of date" once the PR head moves, and offers no Post.
Use its recorded source chat (or the app's Respond chat), never another
conversation's identity. The owner reviews the images and exact reply in Contribute, then
**Post** confirms that result and wakes the same chat. Saving is private;
never call `post` before its exact approval. This does not require a second
contribution record or permission to rewrite the PR description.

Otherwise publish the approved `body_draft` word for word; it posts under the
partner's name. Discussions need GraphQL (`gh` has no discussion-comment
command):

```bash
gh issue comment <issue-url> --body "<the approved text>"
gh api graphql -f query='mutation($id: ID!, $body: String!) {
  addDiscussionComment(input: {discussionId: $id, body: $body}) { comment { url } } }' \
  -F id=<discussion-node-id> -F body="<the approved text>"
```

## Editing a PR's title or description

For a tracked PR, stage the desired `title` and/or `body_draft` (with
`screenshots` if needed), review that exact proposal, and send it with
`update-existing` after approval ([ledger.md](ledger.md) "Description edits").
For an explicitly approved edit outside a tracked contribution, send only the
changed fields with GitHub's direct update (`gh pr edit` needs broader scopes
than Contribute grants). Record the exact text before writing; if the answer is
uncertain, read it back and never replay automatically.

```bash
gh api --method PATCH repos/<owner>/<repo>/pulls/<number> \
  -f title="<the approved title>" -F body=@<file-with-the-approved-body>
```

## When something fails

| Symptom | What to do |
|---|---|
| **403 "OAuth App access restrictions"** | The organization has not approved the Möbius GitHub app. Ask an organization owner to approve it, then reconnect through Contribute. |
| **Send fails right after creating a fork**, and the record is back at `prepared` with `last_submit_error` | Forks appear asynchronously: retry the unchanged Send after a few seconds, up to three times, before treating it as real. |
| **Push says `workflow` scope is required, but the diff changes no workflow** | The reusable fork is stale. Update Contribute and reconnect GitHub so the full scope set is granted, then retry the unchanged review. |
| **Send says the co-author trailer is missing** | Re-commit with the trailer and re-review, or set the reviewed `coauthor_trailer: false` ([prepare.md](prepare.md)) when the policy or owner requires it. |
