# Contributing: records, screenshots and description edits

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.
Pull-request records are staged and reviewed through Contribute
([prepare.md](prepare.md) sections 4 and 5), never hand-written; this file is
the reference for everything else a record holds. `<id>` is Contribute's app
id (prepare.md section 4).

## Screenshots

`screenshots` carries only images that meet the screenshot entry of the
privacy allowlist in [SKILL.md](SKILL.md). Staging refuses more than 8 PNGs, a
file over 2 MB, a name that is not lowercase with hyphens, a path that is not a
regular file under `/data` or the temp folder, not a link, and any attached
image the body does not show as `(screenshot:NAME)` or any reference to an
image not attached. Staging copies the images, `[]` removes them, and leaving the
field out keeps the current ones for an unpublished PR. On an existing PR,
omitting screenshots drops the private attachments and omitted text copies
the live description, including its already-published image URLs. To restage
a still-unpublished description edit, supply its desired text and attachments
again. GitHub has no API for description images,
so Send hosts them on a `mobius-screenshots` branch of the owner's own
repository (their fork, or the target when they own it), links them, and
refuses an image that changed after approval. Send the field only when
`mapi /api/github/status` reports `"screenshot_upload": true`; an older
Möbius ignores it and would publish the references unresolved. A delegated
helper is refused on that route, so the top-level chat runs the check and
states the result in the helper's brief.

GitHub shows a private repository's images only to people who can read it,
and everyone who can see a PR can read its base repository, so private hosting
is allowed only when the hosting repository is the PR's base repository. A PR
into the owner's own private repository keeps its screenshots: Send links them
for its readers as commit-pinned `blob/<commit>/<path>?raw=true` addresses. A
public repository's images keep their public raw addresses.

Send refuses screenshots, before anything is forked, uploaded or pushed, on a
legacy `mobius-bot` record, when the owner's fork of the target cannot be
created, or when the target is private and the owner does not own it (a private
fork would hide the images from some people who can see the PR). Then omit the
images and explain the evidence limit honestly. Existing-PR updates attach
screenshots only through an explicitly reviewed replacement description;
review replies may attach them without replacing the description.

## Description edits

Prefer a new comment or review reply for review evidence; replace a PR's title
or description only when that is the intended, explicitly reviewed change.
Staging keeps the exact current title and body as the old text, and Send (like
Respond's Post) writes the new text only while GitHub still shows that old
text, so an earlier maintainer edit stops the update for a fresh review.
GitHub has no conditional write, so an edit made in the moment between that
check and the write can still be lost: say so when you propose a description
change. An uncertain write is settled by reading GitHub again: the approved
text settles it, and someone else's text stops it without being overwritten.

## Records you write by hand

Only two kinds of record are created by hand; everything else is staged.

- **Another author's open PR** you review or carry: create it as `type: pr`,
  `status: open`, and seed `plan.repo_path` and `plan.repo` (for a fork also
  `plan.head_repository`, which is not inferred) before staging it with `{}`;
  an empty plan is refused with 409 `checkout_changed`. To review selected PRs
  rather than carry them, start a review run from chat ([maintainer.md](maintainer.md)).
- **Issue and comment records**, created with `If-None-Match: *` so the PUT
  answers 412 if the id exists (then pick another id):

```bash
mapi -X PUT /api/storage/apps/<id>/contributions/<record-id>.json \
  -H "Content-Type: application/json" \
  -H "If-None-Match: *" -d '{
  "id": "<record-id>", "type": "issue", "repo": "<owner>/<repo>",
  "status": "prepared", "title": "<title>",
  "chat_id": "'"$CHAT_ID"'", "chat_ids": ["'"$CHAT_ID"'"],
  "created_at": "<ISO>", "updated_at": "<ISO>",
  "summary": "<one plain-language sentence>",
  "plan": {"action": "issue", "repo": "<owner>/<repo>", "title": "<title>",
           "body_draft": "<full text, word for word>", "diff_stat": ""}
}'
```

**Every other JSON write uses CAS** (field changes, `chat_ids` unions), because
a record has several writers (you, the publication routes, the scheduled job,
the app's buttons) and an unconditional PUT silently erases one. Read with
`x-mobius-version: 1`, note the `ETag`, and PUT the full edited record with
`If-Match`. A 412 means it changed under you: re-read, check the fresh status
still allows your change, reconcile, and retry with the new ETag.

```bash
mapi -si -H "x-mobius-version: 1" \
  /api/storage/apps/<id>/contributions/<record-id>.json
# edit the JSON, then PUT it with -H 'If-Match: <etag>' -d '{ ...full record... }'
```

Refreshing a record keeps its id and public identity (PR URL and number); never
create a second record because upstream moved.

`chat_id` is the immutable creation chat. `chat_ids` is the private, additive
list of source conversations whose edits the record has reconciled. When
reusing a record from another chat, restage it from this chat (staging adds the
chat) or CAS-union the current `$CHAT_ID`; never overwrite `chat_id` or create
a duplicate record. A background helper is execution history, not a source:
never add its chat id to `chat_ids`. Neither field is published.

## Status and lifecycle

`type` ∈ `pr | issue | issue_comment | discussion_comment`; `status` ∈ `prepared
| submitting | draft | open | landing | merged | closed | commented | abandoned |
superseded`; `number`, `url`, `branch` are optional until they exist.
`submitting` means a send claimed the record and is in flight; a record stuck
there is reconciled by the platform's lost-response recovery, never by
searching GitHub and inventing a record. `commented` is terminal for comments.
`superseded` means other work replaced it, and `superseded_by` names the
record that did (cards follow it). `landing` is the platform's own word from
the retired stack landing: the PR is open, nothing starts a landing any more,
and the lifecycle engine never writes or replaces it. Legacy relay fields:
[legacy-bot.md](legacy-bot.md).

**The `lifecycle` field** is optional: `{"v": 1, "regions": {"publication":
{"state", "since", "deadline"}, "update": …, "followup": …}, "attention":
{"flags": […]}, "history": […]}` on a `pr | issue` record. It says what one
status word cannot: an update waiting on a public PR, an update whose PR merged
or closed first (`update.state` `STRANDED_UPDATE`), a merge into a non-default
branch, a send whose answer was lost. A record without it is read from its
`status` and fields, so never require it. The `status` word is derived from the
regions, and only the engine path writes it (staging, review, send, the
scheduled job and the app's buttons). Never change `status` or `lifecycle` of
an existing record by hand; the engine adopts the status a hand-made record
seeds.

| Publication state (and update state) | `status` |
|---|---|
| `PREPARED`, `NOT_CONFIRMED` | `prepared` |
| `SENDING`, `UNCERTAIN` | `submitting` (`UNCERTAIN` also accepts `prepared`) |
| `DRAFT` | `draft` |
| `OPEN`, `QUEUED` | `open` |
| `MERGED`, `MERGED_ELSEWHERE`, `ORPHANED` | `merged` |
| `CLOSED`, `CLOSED_QUIET` | `closed` |
| `ABANDONED` | `abandoned` |
| `SUPERSEDED` | `superseded` |
| a public PR with `PREPARED_UPDATE` or `UPDATE_NOT_CONFIRMED` | `prepared` |
| a public PR with `SENDING_UPDATE` (`UPDATE_UNCERTAIN` also accepts `prepared`) | `submitting` |

An update waiting on a public PR reads `prepared`, so `prepared` does not mean
private: a `pr_update` record with a PR `url` and `number` is public. Read
`lifecycle` (or `plan.action`) to tell them apart.

`quality_review.state` ∈ `reviewing | changes_needed | all_clear` is written
only through the review route, and its `reviewed_head_sha` must equal the
current `plan.head_sha` for any publication.

**Fields the scheduled job writes** (read them, never write them):

| Field | Meaning |
|---|---|
| `github_head_sha`, `github_base_ref` | GitHub's head and base branch as last read; never the reviewed version (`plan.head_sha`, `quality_review.reviewed_head_sha`, `last_submit_push_sha` stay as sent). |
| `merged_announced`, `closed_announced` | `false`: the owner merged the PR into the default branch, or closed it, in the app and the job has not yet told them; `true` once it has. |
| `stranded_announced`, `stranded_reminded_at` | The owner merged or closed the PR while an update waited; whether the job has asked and told them, and when it reminded them. |
| `update_outcome` | How a stranded update was settled: `{exit, at, note?, successor?}`, `exit` one of `COVERED_BY_MERGE`, `PRESERVE_AS_NEW` (with `successor`) or `DISCARD_UPDATE`. Written only by the record's buttons or `settle_exit.py` ([settle-exits.md](settle-exits.md)). |
| `attention` with `type: "owner_request"` | A lifecycle region waits on the owner (an unconfirmed send or update, a merge that never reached the default branch, an update that can no longer go out). Key `owner_request:<region>:<state>:<since>`; it holds the one attention slot and what it displaced waits in `waiting_attention`. |

The job follows `pr | issue` records in `draft | open | landing`. With
`lifecycle_writer: "engine"` in the app's `settings.json` it also follows a PR
closed less than 30 days ago, a merge into another branch until that branch
reaches the default one, and a PR with an update that has not gone out.
