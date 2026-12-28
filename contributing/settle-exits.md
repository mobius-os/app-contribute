# Contributing: settle exits

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.

## A stranded update

An update to a public PR was prepared, but the PR merged or closed before it
was sent (`update.state` `STRANDED_UPDATE`, [ledger.md](ledger.md)). A PR that
is not open takes no update, so the record waits in Needs you as **Update not
sent**. That is never approval to send, push, reopen or retarget the PR.
When the owner asks you to settle it, do exactly the exit they choose, and ask
which when they have not. Then record the exit: **only the checked writer
records an exit**, so never hand-edit `status` or `lifecycle`, and never write
the record by `mapi`.

```bash
python3 /data/apps/contribute/settle_exit.py <record-id> <EXIT> [--successor <new record id>]
```

It writes `update_outcome`, the `lifecycle` and the derived status in one
compare-and-swap write. Exit 0 saved; 2 refused, nothing written; 3 the record
changed under it or Möbius was unreachable: run it again. The record's own
buttons (**Already in the merge**, **Discard**) are the same writer: if the
owner settled it first, the script says the record no longer accepts the exit,
and you are done.

| Exit | When | What to do |
|---|---|---|
| `COVERED_BY_MERGE` | The PR merged and already contains these changes | Compare the record's staged head with the merged PR on the default branch. If something of the update is missing, it is not this exit. If nothing is, tell the owner so, stage nothing and push nothing, and run `settle_exit.py <record-id> COVERED_BY_MERGE`: the record keeps the note that the merge already contained the changes. |
| `PRESERVE_AS_NEW` | Part of the update is still wanted | Rebuild only that change on the repository's fresh default branch in its own review checkout ([prepare.md](prepare.md)), stage it as a new record with a new `<record-id>` (never the stranded one), review it, and offer the regular approval in [publish.md](publish.md). Then run `settle_exit.py <stranded-record-id> PRESERVE_AS_NEW --successor <the new record id>`, which stores the successor on the stranded record, and tell the owner which record replaces it. |
| `DISCARD_UPDATE` | The update is no longer wanted | Change nothing else. Run `settle_exit.py <record-id> DISCARD_UPDATE`: dropping the update leaves the merged or closed PR exactly as it is, never abandoned and never reopened. |

If the PR is reopened, recheck whether the update is sendable, then ask with
the regular question block in [publish.md](publish.md). Do not restage unless
the head moved.

## A merge that never landed

Contribute lists a record as **Merged elsewhere** in Needs you when the PR
merged into a branch that never reached the default branch (`publication.state` `ORPHANED`,
[ledger.md](ledger.md)). If that branch reaches the default branch later, the
job records the merge itself. When the owner wants the change in the default
branch, re-land it as new work and record the exit:

| Exit | When | What to do |
|---|---|---|
| `OWNER_RELANDS` | The owner wants the change landed again | Rebuild it on the repository's fresh default branch in its own review checkout ([prepare.md](prepare.md)), stage it as a new record with a new `<record-id>` and review it. Then run `settle_exit.py <orphaned-record-id> OWNER_RELANDS --successor <the new record id>`: the record becomes `superseded` by the new one (`superseded_by`). Only then hand it off with the regular approval ([publish.md](publish.md)). |

The same rules apply: `settle_exit.py` is the only way to record the exit, and
it is never approval to send, push, reopen or retarget anything.
