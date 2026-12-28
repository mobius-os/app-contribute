# Contributing: publish, watch, merge, clean up

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies:
every public action here needs the partner's scoped approval (Hard stop #1).
Recording an approval request is only a handoff, never permission to send.

## The green light

Publish an `all_clear` record when the owner's instruction covers it under
Hard stop #1. Whichever surface carries the yes, re-read the record immediately
before sending and use the guarded route. A stale record goes back to review:
restage and re-review it, then Hard stop #1 decides whether the existing
instruction still covers it. Do not stretch a version-pinned approval, and do
not ask again merely because review produced a new commit. A regular in-chat
approval resumes the agent; the button inside Contribute sends directly.

A record flipped to `abandoned` means the partner dropped it: never argue with
it or resurrect it unasked. Dropping only the update on a public PR leaves the
PR open or draft with no update waiting; do not restage that update unasked.

## Asking to publish in chat

Use the regular question block in the source chat for records no live
Contribute card in this chat names. Do not generate a Contribute Send block
for new handoffs. The newest card already in a chat stays live: when a turn
settles it re-reads its records, follows `superseded_by` to their current
version, and offers **Send** for each one that is ready again. So when this
chat's newest card names a record, directly or through `superseded_by` (the
card that sent a **Fix in chat** request names its record), record no approval
for it: tell the owner the card will offer **Send** once this turn settles. A
fresh handoff from [prepare.md](prepare.md) is on no card and always uses the
question block. Never duplicate an in-flight send or an existing approval
request. Check `GET /api/github/status` for
`frozen_publication_binding.record_fields` before offering approval and again
before each write; if the check fails or the field is not an array, or this
Möbius cannot record a saved owner-only approval, do not send from chat: use
the control inside Contribute. A record set to go through the Möbius relay
(`submission_mode: "mobius-bot"`) is sent only from Contribute; do not offer it in chat.

For independent, `all_clear` records in the authorized preparation scope
that belong to this chat and can be sent now, and that no live card in this
chat names, summarize the proposed sends. Do not offer held, failed, or
still-unconfirmed work. Include the reviewed titles, repositories, change
sizes, any screenshots that will be published, and links to the private
reviews. Then record one `owner_input` request of `kind: approval` per exact
PR action; the owner can approve some and leave others private. Use a short
stable request key; the canonical `work_key` is
`github:contribution:<record-id>:<action>:<reviewed-head>` (lowercase). Use
the exact claim already held for that action if one exists. Don't also show
an actionable Send card or request a second approval in Contribute.

- State the target repository and, for an update, the existing PR number.
  Label the affirmative option **Open draft PR**, **Open PR for review**, or
  **Update PR**, matching the action. Use draft unless the owner asked for
  review-ready. Include **Not now**. Autopilot stays off unless separately
  and explicitly authorized.
- Before asking, save the frozen reviewed record and chosen action privately
  under this chat's working files (not the scratch folder, not a deliverable or
  media file), and keep the request key, record id and that path in the
  handoff. The frozen record pins text, target, head, review, diff and
  screenshots; never replace it with a later read after the owner answers.
- On the owner's yes, re-read each approved record and the full
  privacy-checked diff, verify the live target and freshness, then use the
  guarded route below. Pass the original frozen record as `expected_record`
  so the server refuses drift before writing. If the frozen proposal is
  unavailable or changed, do not send on that approval; re-review before
  offering a materially changed proposal. An unanswered or deferred item stays
  private; release a declined claim.
- Report each outcome separately. If a response was lost or may have followed
  a push, inspect the saved attempt and the live GitHub result; never send
  again to find out what happened. Do not ask the owner to confirm whether a
  send happened; read back the publication outcome.
- Existing stacks keep their phase-specific approvals in Contribute
  ([maintainer.md](maintainer.md)). Updates in ask-before-push Autopilot mode
  still require the owner's own **Update PR** press; a chat approval is not
  a substitute for that guard.

For a new PR, send the reviewed record to
`POST /api/github/contributions/<id>/<record-id>/submit` with
`expected_record`, `publication_stage` (`draft` or `ready`) and
`autopilot: false` unless authorized otherwise. Read back the result. For a
PR update use the route below. If the owner already explicitly gave exact
approval in chat, do not record a redundant request: use the same guarded
publication path.

A delegated helper cannot Send or Update PR, and cannot read
`GET /api/github/status`: those routes answer 403 by design, because they act
for, or disclose, the owner's GitHub connection. A helper may prepare, stage
and review up to `all_clear`. The top-level chat calls the guarded route, and
puts the connected `login` and the `screenshot_upload` result in the helper's
brief.

## Updating an existing PR after approval

A prepared, `all_clear` `pr_update` record ([prepare.md](prepare.md)
"Updating an existing open PR") is published with the call the **Update PR**
button uses. When the owner's chat instruction or saved approval covers the
update and it does not require the owner's own press, send the original
frozen record:

```bash
mapi -X POST /api/github/contributions/<id>/<record-id>/update-existing \
  -H "Content-Type: application/json" -d @"$UPDATE_REQUEST"
```

`$UPDATE_REQUEST` names a private JSON file containing `expected_record` with
the reviewed snapshot. The route rechecks the reviewed head, diff, live PR
identity and old text, fast-forwards the branch, and returns the record at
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
