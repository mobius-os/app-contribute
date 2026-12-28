# app-contribute — Contribute

See your project changes, prepare them privately, and follow shared reviews
through acceptance and local updates.

A [Möbius](https://github.com/mobius-os) catalog mini-app. Install it from
the in-app App Store.

## What it does

Möbius apps and the platform itself are open source. When your agent fixes
a bug or adds a feature, it can offer to share that change upstream so it
ships to every Möbius user — but only with your explicit go-ahead on each
contribution. This app is the dashboard for that loop:

- **One project workspace** — local changes, prepared work, incoming review
  requests, public progress, questions and history belong to their project.
  There is no separate Reviews destination. All, **With local changes** and
  **Behind GitHub** filter the same searchable overview, where each project
  carries a Platform or App tag. **Worked with** leads: what has something going on, then the repositories you contributed to before, the latest first, each saying when. The installed repositories you have not worked with fold into **Other repositories**.
- **Needs you holds the blockers** — the Needs you destination lists what needs
  you on tracked contributions, blockers before news; a project page no longer
  repeats them in a banner. Each row names the reason (Merge
  blocked, Checks failing, Changes requested, New feedback, or, with
  `lifecycle_writer` on `"engine"`, Needs your decision when a send could not
  be confirmed, a merge went into a branch that never reached the default
  branch, or an update can no longer go out), the
  affected PR and its related group, and when it was detected; its button says
  what it opens. A blocker leaves the list once GitHub shows it resolved, and a PR leaves
  it while an agent works on it, while the merge queue holds it and once your fixes are
  pushed; a new comment, or an agent that hands the PR back, keeps it there. A
  blocker pushed aside by a newer reason comes back, without a second push
  notification, while GitHub still shows it.
- **One tab per job** — under the project's controls, **All PRs**
  (the default), **Prepared PRs** (private PRs waiting for you, one row each,
  shown only while there are some), **Review requests** (the ones that are your
  move) and **Agent runs** (the project's agent
  runs, the reviews you started and finished work) split the project by what the
  owner came to do. Saved public work the live list cannot show stays on All
  PRs, so an unreachable GitHub never hides it behind another tab. It appears
  once the list has been read, so a PR the list is about to show never flashes
  in there first.
- **Task-first controls** — open a project to see its work list beside one
  contextual task, with a compact project switcher rather than another sidebar.
  What is local ("2 files changed on this Möbius") and **Make PRs from local
  changes** are in the **Local changes**
  tab, which appears only while files really differ. The project screen has no
  status row above its tabs; the project's row on the Repositories list flags
  an update or conflict from GitHub.
  A permitted maintainer can choose **Follow through to merge** without granting
  unknown future public actions. Contribute does not update projects itself:
  Settings → Updates applies them for Möbius and the App Store for apps, and a
  merged run links to the right one. On phones, a task takes the
  screen and **Back to project** restores the same inventory.
- **Sync** (in the header, named Sync with GitHub for screen readers; the time of the last sync is under it as "Last synced 3m ago", in s, m, h, d and w) — reloads this Möbius and asks GitHub, read-only, whether
  each project's repository has commits newer than the one this Möbius last
  compared with (`upstream-check.js`, one GraphQL query through the platform
  proxy). It reports commits, never files: what an update changes is still the
  reconciliation answer, and a quiet project reads "Up to date at the last
  check" until a fresh check says more.
- **Choose scope** — prepare all local work in a project, or find a source
  conversation, open it and ask it to prepare its changes. This metadata
  picker requires the companion platform source-chats route; older runtimes
  show an actionable error and leave project preparation available.
- **Exact batches** — ready work can be inspected and approved together within
  one project. Sending is not merging; stale heads and incomplete stacks
  keep the existing guarded boundaries. Questions appear before optional work
  inventories, with source and review conversation links available in detail.
- **Deliberate project membership** — GitHub access alone does not add a project.
  Local projects form the main list. Use **Add repository** to follow another
  GitHub project; existing external contributions and incoming requests remain
  discoverable under **Other repositories**, including when offline.
- **One approval, either surface** — agents normally give an exact approval link
  into Contribute. Explicit approval in the owning chat uses the same guarded
  review-run path without a duplicate click. Opening a link is never consent;
  stale versions, lost merge receipts, permissions and repository protections
  still gate public actions. Chat consent requires the companion backend update.
- **Honest shared status** — local work and shared-version status are visible,
  not hidden inside file details. Ordinary refresh reads recorded source facts;
  it does not fetch online or certify linear history. Missing source does not
  hide saved contributions. Community review requests and historical replies
  remain discoverable even for repositories not installed here.
- **Connected GitHub identity** — anyone can prepare and review changes
  privately without connecting GitHub. Sending new contributions requires a
  connected GitHub account and publishes as that account. Existing records
  marked `submission_mode: "mobius-bot"` retain their legacy Möbius service
  identity and recovery path. Account setup lives in one compact settings
  panel; settings never prepare or publish changes.
- **PR workflows** — each project shows all open PRs, with All, Unassigned,
  Assigned to me and My PRs filters. Select individual PRs or a batch for
  private **Review**, pinned **Review & merge**, or explicitly scoped
  **Review, fix & merge**. Takeover repairs only the named PR file scope via
  guarded fast-forward publication and freshly independent full-diff review
  of each successor. Public comments/reviews are not part of this grant.
  Independent reviewers use durable programmatic children with frozen prompts
  and model settings; questions stay in their review
  conversation. Assignment uses GitHub's shared, additive assignee list: an
  assignee is the person responsible for a PR, and assigning never asks anyone
  to review it (a review request is its own GitHub action).
  Repo permissions control assignment/merge; admins manage access on GitHub.
  The companion platform review-runs backend must be activated before actions
  can start. No browser or agent-writable ledger can grant itself merge access.
  Changed versions stop, normal repository protections still apply, and queued
  work remains queued until GitHub confirms a merge.
- **GitHub account menu** — shows which GitHub account Contribute uses.
  The account itself is connected, upgraded (for example, adding private
  repositories), and disconnected in **Möbius Settings → Accounts → GitHub**;
  Contribute's buttons open that row, and Contribute re-reads the account
  whenever you come back to it. Full PR access is the default so reviewed
  workflow changes and stale forks cannot interrupt sends; older
  reduced-access connections can be reconnected in Settings. This version
  requires a Möbius shell with the GitHub Settings row.
  The account and Contribute's own settings live in the top toolbar, while the
  Projects row reserves its space and reports its own refresh instead of
  making counts pop into the layout.
- **Work list**, grouped:
  - **Needs you** (its own destination) — actual blockers and feedback, linked to their owning work.
  - **Prepared proposals · not shared** — private drafts waiting on your go-ahead. Each card
    shows high-level review context first: repo, branch, diff stat, and
    summary. Open the card to review exactly what would go public: the action
    ("New PR to…", "Comment on…"), the full markdown-rendered body draft, a
    note when the commit omits the Möbius Agent co-author trailer, and a
    structured diff only when you ask for the excerpt or full patch.
    **Send PR** (**Send update** for a PR that is already open) calls the platform submit
    endpoint directly; the server recomputes the reviewed branch diff and, when
    a reusable fork is stale, adapts the reviewed topic branch to its existing
    base without changing the fork's default branch. It then pushes the branch,
    opens the PR on GitHub, and records the URL. A diverged fork is left
    untouched and the send stops with an actionable error. Non-PR records are
    review-only for now; **Chat** returns to the chat that prepared
    the record. **Discard** marks work that was never sent
    abandoned. With `lifecycle_writer` set to `"engine"` (see
    [The lifecycle state machine](#the-lifecycle-state-machine)), discarding an
    update on a public PR drops only the update: the PR stays public and
    tracked, keeps its link and number, leaves Ready and does not go to
    Dismissed. In the default shadow mode the record is marked abandoned, as
    before. Either way it is a compare-and-swap write when the
    runtime returns a version (older runtimes fall back to a best-effort
    re-read), so it avoids racing a concurrent submit, and it needs a
    live connection (offline, the app is read-only: the feed still renders from
    its cache, but discarding waits until you're back online). Records
    staged by an older agent without a review plan still show the plain
    card with both buttons.
    New work is prepared as independent PRs against the default branch, and
    agents are told never to build a stack: changes that depend on each other
    are one PR with clear commits, or the next PR opens after the previous one
    has merged. A stack that was already published still shows and sends:
    Contribute renders its `base → branch` topology as one linked review, keeps
    every incremental body and diff independently inspectable, and uses a second
    explicit confirmation to publish the enumerated chain parent-first. A stack
    uses dedicated upstream `stack/**` branches and therefore requires upstream
    push permission. Incomplete or mismatched chains stay reviewable but
    cannot be sent. A retry can keep an already-open or draft parent in view;
    if that parent has merged, Contribute asks the agent to refresh the
    remaining layers on the default branch instead of silently changing the reviewed diff.
    Sending never grants merge. Any later acceptance uses a separate exact
    confirmation and GitHub's normal merge or merge-queue rules. Parent-first
    acceptance rechecks the remaining stack before progressing; it never
    blindly advances a repository ref because checks are green.
    A durable upstream conflict remains **Needs update** until the agent
    refreshes the reviewed contribution; retryable service errors do not mask
    a later fresh local check. If the browser loses a submit response,
    Contribute re-reads the durable ledger before reporting failure or offering
    another send, so a PR that GitHub already accepted is recovered instead of
    shown as a raw network error.
  - **Contributions** — live PRs with shared responsibility and review status.
    Saved public records remain visible if GitHub is unavailable; a row is
    consolidated only when the live inventory represents every PR in its unit.
    The scheduled job also checks for activity that needs follow-up.
  - **History** — merged, closed, commented, and abandoned, collapsed by
    default so active work remains the focus.

When a tracked PR becomes merged or closed, Contribute removes only its
disposable local staging checkout. The ledger record, reviewed diff, reusable
GitHub fork, and GitHub topic branch remain available.

The GitHub token stays server-side and never reaches this app. The app can read
GitHub state and can call the single prepared-contribution submit endpoint after
you approve a specific PR; it is not a general GitHub write proxy.

The repo also ships the `contributing/` folder skill, the agent-side guide for
the whole loop — studying existing upstream work, staging a reviewable plan
here, the approval gate, and the exact command sequences. The manifest
declares it under `skills`, and the platform installs the folder into the
shared skills directory on install and update, so the skill always matches
the app version. `contributing/SKILL.md` is deliberately a short core (hard
stops, privacy allowlist, approval gate, the ordinary path and a routing
table). An ordinary PR needs only two mode files beside it: `prepare.md`
(prior work, review checkout, review, stage, verdict) and `publish.md`
(publish, checks, merge, cleanup). The rest are read when their case arises
(`cycle.md`, `ledger.md`, `card-asks.md`, `maintainer.md`, `legacy-bot.md`), with
the facts that differ between targets in project adapters
(`adapter-mobius.md` for Möbius platform and app projects,
`adapter-github.md` for any other GitHub repository). They are linked
relatively, so an agent re-reading the skill after context compaction pays
only for the core and the one mode it is working in.

## The redesigned desk

- **Four views, one count.** The side menu is Needs you, Review requests, My PRs
  and Agent runs, then a **Repositories** block of its own (**Add** on its title row, a search
  that filters as you type, the repositories you worked in latest first, and one
  fold for the rest). The Needs you filters (All, To check,
  To review, To merge, To fix, Review again) narrow the list under them, and the badge is
  their sum; the list, the Review requests view and a project's tab and badge
  count the same rows. A review request is a row only where it is your turn (or
  your agent's review of it is at work): a draft, a PR you reviewed and kept
  private, a PR in the merge queue and an approved PR of someone else's that you
  reviewed (landing it is up to them) are not. A project's agent run that
  stopped, failed, asked you a question or did not start is a To check row;
  a stopped, failed or unsent one has a quiet **Dismiss**, which closes the row
  for that run (the next run of the project is a new row), and a run the
  platform's status says you stopped yourself needs nothing more and is no row.
  Drafts ready to open are a quiet line; local changes live in the
  project's Local changes tab. On a phone the four views are one segmented bar
  (one row where all four fit), the repository list is a button beside the
  search, a row is two lines like everywhere else, and a row whose PR has a next step swipes left
  to reach it on a touch screen. Under Needs you, a quiet **Waiting on others**
  block lists your own PRs that have waited on reviewers for two days or more,
  with **Ask again**; it counts in no badge.
- **A next step on every PR.** The state beside GitHub's icon says where an open PR stands
  (Open, with what it waits for), and one panel under the actions
  holds the PR machine's own sentence and one filled button, with a red badge only when
  something is wrong; a PR with
  nothing to do draws no panel. On a phone the button pins to the foot of the page.
- **Commits tab** after Comments, from one GraphQL read (`commits(first:50)`,
  cursor paging): grouped by day, each commit with title, authors (agent commits
  marked), time, size, the checks' result in words, a short hash that copies itself
  and a GitHub link. The whole row opens the commit's own diff (read through the
  read-only GitHub route and shown in the Files changed viewer), and a chevron opens
  its message under the row. A line shows where your
  last review stopped, and **Review again** is offered for newer commits.
- **Pictures on the PR page.** The app frame never asks another host for an image
  (an outside image is also a tracking beacon). A picture that is a PNG, JPEG,
  GIF or WebP file in a GitHub repository (`raw.githubusercontent.com` or
  `github.com/.../raw|blob/REF/...`, which includes Contribute's own screenshots)
  is read through the read-only route (the contents API), checked by its first
  bytes, capped in size and in number per page, loaded only when it scrolls into
  view, and shown small from a `data:` address; a tap opens it larger. Every other
  picture (attachments, badges, SVG) stays a labelled tile that opens on GitHub
  (`image-source.js`).
- **A failed check says why.** The Checks tab lists a failed Actions job's failed
  step names and the check's first annotations; **View on GitHub** is the way to
  the log, which sits behind a redirect the read-only route does not follow.
- **An escalation on the PR page.** When the follow-up agent stops and hands a PR
  back (`human_required`), the PR page shows **Autopilot stopped on this PR** under the
  description: when it stopped (`attention.detected_at`), and the agent's note as plain
  text, four lines with **Show full message** when more is hidden. Two ways on, each with
  one sentence saying what it does: **Continue following** (the existing autopilot
  route; autopilot watches the PR as it is now, nothing old is replayed) and **Stop
  following** (`enabled: false`; autopilot leaves the PR alone). Continue following clears
  the `human_required` flag on every platform, so the card goes; Stop following clears it
  only where Möbius advertises `autopilot_pause_clears_handback` in the review-presets
  capabilities (mobius-os/mobius#2371). On an older Möbius, Stop still pauses autopilot but
  the flag stays, so instead of looking inert the card shows a **Stopped following** line
  that says it keeps the card until the platform is updated or the owner continues. When the page cannot read the record again after a press, the card says "Saved. The page catches up at the next sync." When the hand-back carries questions (`attention.choices`, the same shape as a
  Respond answer's, see respond-result.md "Your choice") and Möbius advertises
  `autopilot_choices` in the review-presets capabilities, the same picker asks them and
  **Continue with my choices** continues with `picks` in the body; **Continue without
  choosing** is the plain call, and **Stop following** a quiet third. Without the
  capability or the questions the card is the plain one. When the platform lets a
  hand-back go by itself (a failed check passes again) the Following line reads
  "carried on by itself" and the rounds list **Carried on by itself**.
- **A wide page.** An open PR page grows with the pane and Files changed uses the
  whole width; its description and conversation keep a reading width, and the
  lists keep theirs.
- **One name per meaning** (`names.js`), **three button types** (`button-theme.js`)
  and **one token sheet** (five radii, four type sizes). Guard tests keep retired
  names, raw sizes and the old per-screen button classes out. See DESIGN.md.

## Requirements

- A Möbius platform version that provides the `/api/github/*` surface
  (`/api/github/status`, fetch-free `/api/github/source-status`, and the
  read-only `/api/github/graphql`). On an older
  platform the connection card says so and points you to update. If the status
  request 404s, ask your agent to update the platform.
- This app declares `permissions.github_access: true` in its manifest. That
  permission is what lets its app-scoped token reach the read-only GitHub
  status + GraphQL endpoints; the platform enforces it server-side.
- Its agents declare `agent.scope: "admin"` (full access, as every app agent
  had before Möbius let apps confine them). Every agent Contribute starts, and
  every review run started from it (the platform opens those review chats in
  Contribute's name, with their reviewer helpers), edits the platform and app
  sources, works in git checkouts outside the app's folder, uses `gh` and calls
  the `/api/github/*` contribution and review-run routes. A confined room
  (Tools, Read or Edit) can reach none of these, so a narrower scope would
  break every agent feature. Older Möbius releases ignore the `agent` key.

## How it stores data

The ledger is one JSON file per contribution under the app's own storage
(`contributions/<id>.json`), written by your agent from chat and by the
scheduled job (`job.sh`, every 15 minutes). This app reads it via
`window.mobius.storage`; the job reads and updates it via the storage API with
the service token. Record shape:

```jsonc
{
  "id": "…",
  "type": "pr | issue | issue_comment | discussion_comment",
  "repo": "mobius-os/app-notes",
  "number": 42,
  "url": "https://github.com/mobius-os/app-notes/pull/42",
  "title": "Fix note reordering",
  "status": "prepared | submitting | draft | open | landing | merged | superseded | closed | commented | abandoned",
  "branch": "fix/notes-reorder",
  "chat_id": "…",
  "created_at": "2026-07-06T09:00:00Z",
  "updated_at": "2026-07-06T09:00:00Z",
  "summary": "One-line, partner-facing description.",
  "last_submit_error": "optional partner-actionable submit failure",
  "last_pushed_branch_url": "optional branch URL if push succeeded before PR creation failed",
  "needs_attention": true,
  "attention": {
    "type": "checks_failed | changes_requested | github_activity | merge_conflict | human_required | owner_request",
    "title": "Checks failed",
    "message": "The latest GitHub checks are failing.",
    "url": "https://github.com/…"
  },
  // Blockers displaced from the one attention slot while GitHub still shows
  // them; the job puts the first one back when the slot frees.
  "waiting_attention": [{ "type": "merge_conflict", "key": "…" }],
  // Optional: where this contribution stands, as the lifecycle state machine
  // keeps it (below). Three regions: publication, update, followup. Times are
  // whole seconds since the epoch; `deadline` is null for a state that has
  // none. `history` keeps at most the last 30 moves. A record without it
  // is read from `status` and its other fields, so never require it.
  "lifecycle": {
    "v": 1,
    "regions": {
      "publication": { "state": "OPEN", "since": 1783328400, "deadline": null },
      "update": { "state": "NONE", "since": 1783328400, "deadline": null },
      "followup": { "state": "IDLE", "since": 1783328400, "deadline": null }
    },
    "attention": { "flags": ["checks_failed"] },
    "history": [{ "at": 1783328400, "type": "MARKED_READY", "source": "github", "region": "publication", "from": "DRAFT", "to": "OPEN", "inferred": true }]
  },
  // What the job last read from GitHub about the PR. These never replace the
  // version you reviewed and approved (`plan.head_sha`), which stays as sent.
  "github_head_sha": "…",
  "github_base_ref": "main",
  // `false` = you merged this PR in the app (or closed it: `closed_announced`)
  // and the job has not yet told you once; the job sets `true` after it has.
  // Absent on every other record.
  "merged_announced": false,
  // `false` = the update that was waiting when you merged or closed the PR in
  // the app is stranded now, and the job has not yet asked you about it.
  "stranded_announced": false,
  // When the one reminder about an update that can no longer go out was sent.
  "stranded_reminded_at": "2026-07-20T09:00:00Z",
  // How you settled that update (written by the record's buttons or settle_exit.py,
  // never by hand): the exit, when, and the record that took the change over.
  "update_outcome": { "exit": "PRESERVE_AS_NEW", "at": "2026-07-21T09:00:00Z", "successor": "<record id>" },
  // Display-only MIRROR of the autopilot state (see below). The real grant +
  // claim live in a platform DB row; this block is written by the platform for
  // the app/cron to render and must never be treated as authorization.
  "autopilot": {
    "enabled": true,
    "granted_at": "2026-07-06T09:05:00Z",
    "state": "idle | responding",
    "rounds_used": 1,
    "last_round": { "outcome": "pushed | replied | stale | failed | escalated", "summary": "…" },
    "rounds": [ /* recent entries, capped */ ],
    "ignored_event_urls": [ /* exact recent replies posted by the platform */ ]
  },
  // On records staged for review (status=prepared), what the agent proposes
  // to publish; the full diff lives beside the record as
  // contributions/<id>.diff (raw text).
  "plan": {
    "action": "pr | issue | issue_comment | discussion_comment",
    "repo": "mobius-os/app-notes",
    "target_url": "…",          // for comments: the issue/discussion
    "title": "…",
    "body_draft": "…",          // the exact text that would go public
    "branch": "…", "repo_path": "…",
    "base_sha": "…", "head_sha": "…", "diff_sha256": "…",
    "diff_stat": "…",             // diff_excerpt is legacy — omit it
    "prior_work": {                   // private evidence shown in Details
      "searched_at": "2026-07-22T16:00:00Z",
      "query": "notes reorder stale save",
      "decision": "distinct_pr",    // none | comment | collaborate | distinct_pr
      "summary": "An older PR covers ordering but not stale-save recovery.",
      "matches": [{
        "url": "https://github.com/mobius-os/app-notes/pull/12",
        "title": "Keep note order stable",
        "relation": "partial"
      }]
    },
    "labels": ["bug", "area: ui"], // one type plus at most one area
    "stack": {                     // only on a stack that already exists; new PRs are independent
      "id": "notes-flow",
      "name": "Notes flow",
      "position": 2,
      "total": 3,
      "parent_record_id": "notes-flow-01",
      "base_branch": "stack/notes-flow/01-model"
    }
  }
}
```

PR labels stay deliberately small: one change type and, when useful, one area.
They are visible in the expanded review before Send. Contribute applies only
labels that already exist in the target repository; it never creates taxonomy
as a side effect of publishing a PR.

`submitting` means the platform submit endpoint has claimed the record and the
action is in flight; `commented` is the terminal status for comment actions;
`superseded` means other work replaced the record (`superseded_by` names the
record that did). `landing` is the platform's own word while it lands a stack
that already exists: the PR is open, and the lifecycle engine never writes or
replaces that word. A public PR with an update waiting reads `prepared`,
because Send claims a record by that word, and `merged` also covers a merge
into a branch other than the default one: the `lifecycle` says whether that
branch has reached the default branch. The `status` word is derived from the
`lifecycle`, and with `lifecycle_writer` set to `"engine"` it is written only
through the engine path (the job, this app's own buttons and the platform's
routes); in the default shadow mode it is written as before. See
[The lifecycle state machine](#the-lifecycle-state-machine).

The scheduled job (every 15 minutes) also reconciles prepared PR records whose
reviewed work reached the target repository's main through another path. Exact
reviewed commits or diffs become `merged`; an exact merged branch or a strong
match of distinctive added identifiers becomes `superseded`. Both keep the
landing PR or commit reference. Weaker identifier evidence leaves the record
prepared and adds a **Looks already landed** dismissal hint instead; **Dismiss
hint** clears that hint alone, and the job can raise it again on a later check
while it still finds the same evidence on the default branch. Every reconciliation write
uses the record version originally read, so a concurrent Send, Discard, or
agent refresh wins.

With `lifecycle_writer` set to `"engine"` the job also follows what the status
word alone cannot say. A PR closed less than 30 days ago is read in case it is
reopened (one notice, and the record is open or draft again). A merge into a
branch other than the default one is not announced as shipped: the job waits
for that branch to reach the default branch, asks you once if it never does
(`owner_request`, "Merged into a branch that never landed"), and looks at such
a record at most once a day after that. An update that was prepared for a PR
that merged or closed first is a stranded update: you hear once, get one
reminder, and choose what to do with it. It waits in Needs you (**Update not sent**,
and **Merged elsewhere** for a merge that never landed) until you settle it from its
card: **Already in the merge** and **Discard** are one checked write there, **Keep as
new work** and **Land it again** open the source chat, where the agent stages the new
record and records the exit with `settle_exit.py` (`contributing/card-asks.md`). In both modes, a merge into the default
branch or a close that you made in this app is told once by the job
(`merged_announced` and `closed_announced`), which also closes out a follow-up
grant that was left on. If an update was waiting when you did that, the job
also asks you about the stranded update and tells you once
(`stranded_announced`).

The scheduled job also tells you when someone else's PR that you asked changes
on gets new commits (`review_again_alerts.py`): one notification per new head,
opening that PR. It reads GitHub, not the ledger, and keeps only the last head
it announced per PR in the job's state folder. A pass with no saved state
records what it sees without notifying, so a backlog is never announced at
once.

The scheduled job also adds `needs_attention` + `attention`
when a maintainer's GitHub activity, changes requested, failing checks, or a
merge conflict need follow-up. A check that also fails on the default branch
asks for nobody; the comments and reviews you wrote yourself are not new
activity; a change request clears when none stands any more; and an escalation
(`human_required`) or an
`owner_request` holds the one attention slot until it is dealt with, while
later blockers wait behind it. Each reason is raised once per key and
acknowledged by its own cursor (`last_checks_attention_key`,
`last_changes_attention_key`, `last_conflict_attention_key`,
`last_github_activity_at` for maintainers' events): the one slot raises one
reason per pass, a cursor moves only to the event that was raised, and a reason
that lost the slot is raised by a later pass. A change request is picked by
each reviewer's standing (newest) review, so one its own reviewer has since
approved, re-requested or seen dismissed never starts a round, and every
request raised while one stands is remembered by its exact review
(`changes_attention_keys`), so an older request already raised stays quiet when
a newer one is dismissed. It waits behind the newer one meanwhile, and returns to
the slot already announced. On a followed PR each reason is claimed at the time it
entered the slot (`offered_at`; its GitHub time stays in `event_at`), so a round
claimed for another reason in between never makes it look already handled.
A finished round clears only the reason it claimed (Möbius since
mobius-os/mobius#2825), so a reason that took the slot meanwhile keeps it for
its own round; a reason waiting behind another is dropped once a round names
it, it is answered on GitHub, or GitHub shows it deleted or its author without
standing. When a round for a maintainer's feedback settles, every note and change
request written before it started counts as read and gets no round of its own,
even when the job first sees it after the round finished. A claim the platform refuses as already handled,
with no round naming it and none running, is told to the owner once; it stays
on the record and is offered again on later passes. A comment or review from someone
without standing in the repository is told to the owner once and kept in
`outside_activity` beside the record: it is information, never sets
`needs_attention`, and never displaces a blocker. It has its own cursor
(`last_outside_activity_at`), which moves only when the note is filed; a note
still waiting to be announced is never replaced, so the next one waits a pass.
When a PR merges or closes, both attention slots are emptied (an
`owner_request` for a region that still waits on you stays), and
a one-time sweep does the same for finished PRs that still carried an
attention, without a notification (in engine mode it also stores their
lifecycle, and once the setting changes from shadow to engine it visits the
records it swept in shadow mode once more for that). The job also saves
GitHub's own head and base of the PR as `github_head_sha` and `github_base_ref`,
but never rewrites the version you reviewed and approved. It and the Discard
flow both write with `If-Match` (compare-and-swap) when the runtime returns a
version, so concurrent writers — the agent, the cron refresh, the Discard
button — avoid silently overwriting each other. On older runtimes that don't
return a version, Discard re-reads and re-checks the record before writing,
while the cron refresh falls back to a plain best-effort write.

## The lifecycle state machine

One state machine says where a contribution stands and who it waits on. It is
written as tables of data, not as code. A contribution record has three
regions (publication, update and follow-up); a saved Respond answer, an agent
review, a proposed verdict and a project's agent run have one each. Every
state names who must act next (you, GitHub, the platform or an agent, or
nobody), and an event moves a region to its next state. A state
that waits on a machine has a deadline and a named exit, so nothing waits for
ever. One small interpreter applies the events and the deadlines the same way
in JavaScript and in Python, and the platform carries a byte-identical copy of
the tables and the interpreter. Nothing runs a timer: a deadline takes effect
the next time a record is loaded.

- `lifecycle_tables.py` is the one source of the tables; `lifecycle-tables.js`
  is generated from it and is never edited by hand.
- `lifecycle_engine.py` and `lifecycle-engine.js` are the same pure
  interpreter: apply an event, tick the deadlines, observe what a GitHub read
  shows, and adopt a record whose `status` word another writer changed.
- `lifecycle_record.py` and `lifecycle-record.js` read a stored record (and a
  GitHub read) into the facts the interpreter works on.
- `lifecycle_job.py`, `lifecycle_backfill.py` and `lifecycle_shadow.py` bind the
  scheduled job to it; `lifecycle-write.js` and `pull-receipt.js` do the same
  for this app's own Discard and for your own Merge or Close.
- `test/lifecycle.cases.json` is the shared set of answers every copy must give,
  and `test/lifecycle.lock.json` pins the tables, the interpreter and the case
  file by hash. The platform pins the same lock, so a change to one copy fails
  tests until the other copy and both locks follow.

**To change a table**, edit `lifecycle_tables.py` and nothing else by hand, then
run `python3 test/make_lifecycle_cases.py --write`, which regenerates
`lifecycle-tables.js`, `test/lifecycle.cases.json` and `test/lifecycle.lock.json`.
Copy `lifecycle_tables.py`, `lifecycle_engine.py`, `test/lifecycle.cases.json`
and `test/lifecycle.lock.json` to the platform (which keeps them as
`contribution_lifecycle_tables.py`, `contribution_lifecycle_engine.py`,
`contribution_lifecycle_cases.json` and `contribution_lifecycle_lock.json`).
Both locks must match: setting `LIFECYCLE_PLATFORM_LOCK` to the platform's lock
file makes this repository's tests compare them.

**`lifecycle_writer`** in the app's `settings.json` says who writes the `status`
word.

- Absent or `"shadow"` (anything but `"engine"` reads as shadow, and so does a
  settings file that cannot be read): today's code writes the status words as it
  always did and no `lifecycle` field is stored. The engine only takes notes in
  the job-state file `lifecycle-shadow.json`, where it would have stored
  another word or done something the job did not.
- `"engine"`: the engine computes the `status` word and the `lifecycle` field
  and they are stored in the same write. The job and the app's own buttons
  perform what the engine asks for (a notice, a close-out, a reminder), and the
  new moves exist: a reopened PR, a merge into another branch, the merge queue,
  a stranded update, and discarding an update without abandoning its PR. The
  platform reads the same setting for its own routes.

What a screen shows is read from the record in both modes, and the fixes that
do not concern the status word (a post that went quiet, the one Needs you
count, the attention rules above) are on in both modes.

What the machine keeps true:

- Every state names who it waits on, or that it waits on nobody.
- A state that waits on a machine (GitHub, the platform or an agent) has a
  deadline and a named exit, and a state that is not final has a way out; the
  tables are checked for both.
- An event no table accepts is refused: nothing changes, and the refusal is
  logged once in the record's history.
- A stored `lifecycle` is always brought in line with the stored `status` word
  first, because the platform's routes, an older app or a hand edit still write
  that word. A stored `lifecycle` that cannot be read whole (another version, a
  missing region, an unknown state, a time that is not whole seconds, a
  deadline on a state that has none) is ignored and seeded again from the
  record.

## Actions, answers and PR reviews

**Actions ▾** (on a PR row and its page) has a **You** group and an **Agent**
group. **Open for review** (a draft this app sent) and **Merge** (where the
platform advertises `merge_now`) each end in a confirm sheet naming what happens
and what cannot be undone. Where Möbius advertises `owner_confirm`, its own sheet
(outside the app's frame, `window.mobius.ownerGrant`, see `owner-grant.js`) replaces that
one for Merge and the five status changes: one tap on the action, one tap to confirm, and
**Merge options…** (on the Merge row, only where the repository allows more than one way and its branch has no
merge queue) to choose how it lands first. A PR GitHub's merge queue already holds reads In merge queue, and its
Merge is off. Submitting or discarding a verdict, pushing or discarding a fix, and Post ask
the same sheet first, so the owner's tap is proven by Möbius and not by the app's own frame;
until the owner has confirmed, the app's own sheet only says it is waiting. A Möbius without
it keeps the app's own sheets, and that second path exists only until platform enforcement
has shipped and been adopted: then it is removed and the app requires `owner_confirm`.
Until then the top-level `"owner_confirm": true` in `mobius.json` is the opt-in switch: the platform
enforces owner confirmation only for apps that declare it, and this app asks Möbius's sheet before each
guarded tap and then repeats the same request unchanged.
New PRs open from one split button, **Open as draft**
or **Open for review**; Settings → *New pull requests start as* sets the default
(the shipped default is Ready, as the product states). A finished review that
found problems offers **Fix these findings**, **Set aside…** (one reason, for that
review only, stored in the app settings as `ignored_reviews`, nothing posted: a
later review of the same version is judged afresh),
**Review again** and **Ask the reviewer something**. **Agent runs** in the side
menu lists the reviews you started and the work an agent prepared, by project, in
tabs: Prepared work (while there is any), Running and Finished; what waits on you is
in Needs you and is not listed twice; it opens on the
first tab that has rows, and a review row opens its PR on its Review tab. When
the platform's list of review runs is cut, the page says so, and **Show older
reviews** reads more.
It reads the live state of every PR (in batches of 25), again on each Sync with
GitHub; a PR GitHub does not return reads Couldn’t read, with Try again. The
rail shows how many agents are running; a review that waits on you, and a
project's agent run that stopped, failed, asked you a question or did not start,
count in Needs you. A write whose answer is lost or unreadable,
whatever its status, is unconfirmed: it is read back and never repeated from the sheet.

## Continuous Project Desk: private PR review runs

The existing project workspace keeps the local and GitHub position and **Make
PRs from local changes**. PR state, private proposal, exact-head review,
agent execution and settled history remain separate. Named paused work stays
visible as unfinished; this iteration does not resume old cycles automatically.

Review/Fix/Merge guidance shares one flat Settings editor. At launch choose
**Actions ▾ → Review** (who sees the result: **Only me**, **Draft for me** or,
where this Möbius supports it, **Agent posts**; with a draft, optionally **Merge
after I approve**, drawn only where it can be turned on), **Review** on your own
PR (a private check), or **Finish it for me** /
**Take over**, plus model and effort, in the review window. Settings →
*Default agent* saves one agent and effort (`review_agent` in the app settings)
that Review, Review again, Finish it for me, Take over and Respond to feedback start
from; each window still lets you pick another agent for that one run, and with
none saved the windows follow the Möbius background agent setting. There is
no automatic-continuation option: the platform does not support it. Each launch
sends only the options its mode accepts: review and merge prompts always, the
fix prompt only for Review, fix & merge (new takeovers have no repair-round
limit), and the post-review grant (with its verdict form) only for Review only,
with or without merge. The mode-aware
`review-preview` freezes the exact instructions and agent choice for that mode;
start passes its `preview_sha256` and rejects drift. Mandatory safety
instructions are platform-owned. With the post-review grant, the agent may post
one comment review per PR, and only for a verdict it explicitly marks public;
questions to the owner stay private. With merge as well, the review is posted
first and the PR merges only after GitHub confirms that review and the
required checks pass. **Allow approve or request changes** turns that public
verdict into a proposal: the run shows the exact approve or request-changes
text with **Approve on GitHub** / **Request changes on GitHub** and **Discard**,
and nothing is posted until you choose. Only your own tap can submit it; the
review agent cannot. A pending, discarded or changes-requested verdict never
merges; a submitted approval resumes the review conversation to run the usual
merge checks. GitHub does not allow verdicts on your own PRs, so those get a
comment instead. Re-reviewing after the author responds is a new review you
start yourself. These options need a Möbius that advertises
`post_review_merge` and `propose_verdict`; an older one keeps posting and
merging apart and hides the verdict switch.

A run publishes necessary takeover repairs only through a dedicated
server-owned checkout and guarded receipts, then requires new independent
full-diff review and passing evidence before merging a successor. It does not
post comments or GitHub reviews itself. Unclear public outcomes reconcile read-only;
queued is not merged. Stop prevents new execution and does not prevent observing
an existing receipt, but observation never restarts the cycle.

GitHub is a core Settings capability even without Contribute. The platform
`github-workflows` skill and `python3 "$SCRIPTS_DIR/github_review.py"` provide
app-independent private previews and scoped chat runs through the same owner
and receipt mechanisms. Contribute adds the project desk and app-backed detail;
installing it is not a prerequisite for GitHub work. Both require the companion
backend activation; local source edits alone do not activate routes or skills.

## Publication follow-up autopilot

This existing outgoing-contribution follow-up is distinct from the private
selected-PR review/takeover run above; its separate publication grant governs
any reviewer replies. When you send a PR with **autopilot** on (the default; toggle it per app and
pause/resume per PR), you're the last click. The platform then handles the whole
review loop in the background: the scheduled job detects each new review, failing
check or comment and asks the platform to respond; merge conflicts stay a
human-visible handoff because resolving one rewrites published history. The platform
runs a background agent (in a dedicated "Autopilot: …" chat) that reads the
feedback, makes the fix, runs the project's tests, pushes to the PR branch, and
replies to the threads — repeating until the PR merges or closes. You're
Normally you're contacted only three times: **merged 🎉**, **closed without
merging**, or
**needs your input** (when the agent hits a decision it shouldn't make alone).

If the platform cannot honor the Autopilot grant, Contribute falls back to the
ordinary review notification rather than hiding the review.

The consent and claim live in a platform database row (follow-up has no round
budget; two consecutive failed rounds still hand back to the owner) — never
in the agent-writable ledger — so a tampered ledger can't authorize or forge an
action. The background agent follows the `review-followup.md` skill, which keeps
every public action server-mediated and source-only, treats reviewer text as
untrusted, and escalates rather than guessing.

## License

MIT — see [LICENSE](LICENSE).


### Project-first controls

The overview is now navigation only. Open one project for Prepare changes,
reviewing PRs, Get up to date and its exact publication approvals. Select one or
more PRs to Review or Assign; merge is an explicit option in review, conditional
on repository permissions and the unchanged exact-version server grant.
Preparation offers continuation toward merge without granting future unknown
public actions. GitHub owns shared assignees/access; project admins have a
People & access link. Partial batch assignments report each failed PR.

Contract review: this simplifies presentation at the app-owned boundary, reuses
existing action owners, and adds no alternate public authority or merge path.

### Approvals from chat

New in-chat publication handoffs use the regular Möbius question block
with an owner-only approval for each exact PR action that no live Send card in
the chat already names. An approval resumes
the source chat, which submits the frozen reviewed record through the
same guarded publication call. Declining leaves the work private. Controls
inside Contribute are unchanged.

### Legacy Send cards

Already posted Send cards and their results remain in chat, and the newest
card of a chat stays live: when a turn settles it re-reads the records it
names, follows `superseded_by`, and offers **Send** for any that are ready
again. The agent records no separate approval for a record that card names
(`contributing/publish.md`). The
older card format, produced by `prepared_block.py`, uses block
intent `chat:contributions` (the same for every card, so the chat host can tell
the newest one), one action in the earlier card's shape (`chat-send:<id>` for
one record, `chat-send-batch:<16-hex handle>` over all of them), `"expand":
false` (no inline app view), optional `"status_placement": "footer"` (a compact
host draws status beneath the card rather than above its rows), and one item per record (`review:<id>`, with
**Project** and **Change** facts). It adds every other
contribution of its chat that can be sent now with its whole stack (all clear
for its current head, with no attention flag, refusal or send error and no send
waiting to be confirmed; `--chat-id`, default `$CHAT_ID`, required) and every
prepared layer of any stack it names,
then refuses the card if any record in that final set is not all clear for its
current head or comes from another chat, or if there are more than 12. A record
that later loses its all clear shows a held pill on the live card.

The chat runs Contribute headless behind the card (`chat.blocks.passive`). On a
Möbius that advertises `rows-v2`, the session carries a **host-attested chat**
id, the block intent, and whether this is the chat's newest block of that
intent (`context: {chatId, latest, intent}`). The card is live only when that
intent is `chat:contributions`:

- **Rows from the ledger.** The fallback items only say where to look. Each
  named record is read exactly, followed through `superseded_by` to its current
  version, and kept only if its `chat_id` or `chat_ids` include the attested
  chat, so a card printed in one chat never shows or sends another chat's
  records, whatever its items name. The card reports these as the host's
  `rows`: title over `owner/repo · 2 screenshots · Layer 1 of 2 · +a −d`
  (on a host with `lines-v1` the change size is the row's `lines`, drawn with
  additions green and deletions red; otherwise it is text in the line), with
  its state in words (Sending, Checking GitHub, Draft, Merged, Closed, Not
  sent, Not confirmed, Dismissed, Replaced, and, for a record that stores its
  `lifecycle`, Merged to a branch, Not shipped, PR merged first, PR closed
  first) and the PR link once published.
  An open PR needs no word beside its link, and a state every row shares and
  the header already says is not repeated on each row. The header says the
  state ("2 contributions", "Checking contributions", "2 ready to send",
  "Sending 2…", "Checking GitHub…", "2 pull requests opened", "Sending 1 ·
  checking 1…", "1 of 2 sent · 1 needs a fix", "2 of 3 sent · 1 not confirmed",
  "1 of 2 sent · couldn’t load 1", "2 need a fix", "1 update not sent"), with a
  check, spinner or exclamation mark. It is a neutral count until a tap's
  check finds the set ready, and loading is never shown as empty. The session
  reports optional `statusPlacement: 'footer'` on every update, including its
  first read; hosts that do not support this hint retain their prior layout.
  Every held
  record shows its own reason and is counted; an unreadable record or a
  blocked GitHub account is named as such, never as a fix. While a
  check, a send or GitHub's answer is underway the header says so and no
  button is shown.
- **Newest card wins.** Only the newest card can start or confirm a send. A
  card that is not the newest drops an open confirmation; while it owns an
  unresolved send it keeps showing it, and otherwise folds to one line,
  "Continued below", and reads nothing.
- **Unresolved records hold.** A named record (or successor) that is gone
  shows **Not in Contribute**, and one whose fresh read failed shows
  **Couldn’t check** with **Try again**, even if an earlier copy is cached;
  either holds the card. A failed
  successor read is retried on the next trigger.
- **Cheap freshness.** It reads its records (exact storage reads; no GitHub or
  source check) when it mounts, on the host's `app-block-refresh` after a turn
  in its chat settles,
  and when the tab is shown again (if the last read is older than 30 s); a
  trigger during a read runs one more read after it. The source and review are
  checked only when the owner taps the action, for the records that tap's own
  read found, and a check younger than two minutes is reused only for the exact
  record versions (head, base, diff) it was asked for; a record that changes
  while it is checked ends the tap with **Try again**.
- **One tap.** On a chat host with `tap-confirm-v1`, the card's own rows are
  already the list **Send** confirms: the action is reported as a one-tap
  confirmation of the records waiting to be sent, with Confirm's row values,
  and the host arms it like Confirm (both ends of the list seen). The card
  reads the app's draft setting with its records, so its rows say when a new
  pull request opens as a draft. The press runs the check below; the card then
  sends only if the snapshot it freezes is exactly the list and record versions
  that were on screen. A different frozen list (a record restaged before the
  press, a draft setting changed meanwhile, a stack layer not due) sends
  nothing: the card shows the current list as its one **Send** again, with a
  note saying the list changed. A record that changes during the check ends the
  press with **Try again**, which only checks and then offers the same one
  **Send**. A one-tap card never shows **Not now** / **Confirm**. An older host
  keeps the two steps below.
- **Confirm.** Tapping **Send** (or **Send N**) starts a
  send-only runtime that renders nothing and reads the complete ledger, the
  GitHub connection and the review status of exactly the records waiting to
  be sent plus every prepared layer of their stacks. It then turns the same
  button into **Not now** / **Confirm** and reports its own row for every
  change it will send, with the card row's values (project, screenshots,
  stack layer, change size; the block's `confirm_facts: "values"` keeps the
  labels for assistive technology only). The
  action covers every record waiting to be sent or none: if one is not in
  the exact phase Confirm would send (a stack layer due later included) or
  cannot be sent, its row gets a short pill (Needs review, Not sent, Needs a
  fresh check, Source changed, Conflicts, Upstream moved, Wrong author, Stack
  incomplete, Parent merged, Parent changed, Stack not valid, Sent after its stack, Send in
  Contribute) and the action becomes
  **Fix in chat** (below), or **Open Contribute** where it cannot be. Confirm calls the
  same guarded Send handlers as the workspace and passes the confirmed snapshot
  as `expected_record(s)`; without that platform binding the card never sends,
  including when the binding disappears between Confirm and the write: each
  write reads the platform's status again first, and a read that fails counts
  as no binding. A set that changes after the tap does not change what that
  Confirm sends.
  Independent units are sent in parallel; a stack's layers in order. Only
  attempts whose outcome is unknown survive a reload, as a bounded checkpoint
  of ids, and lock their unit until a read shows the result. An unknown outcome
  (a lost response, or a 503 `publication_unconfirmed`) is observed on a
  backoff for ten minutes after the send: the platform's read-only
  `/observe` route reads GitHub against the attempt's signed receipt, and the
  card re-reads its records. A settled answer shows the PR; a branch whose PR
  is not confirmed stays **Checking GitHub**; a changed target holds the row
  as **Changed on GitHub** and asks the agent with `publication_changed`; a
  record with Autopilot on that the platform leaves to Autopilot shows **With
  Autopilot**. Neither of the last two is ever proof that nothing was sent;
  both stay locked. Each answer belongs to one record version: a late answer
  for an older one is dropped, and a new version is observed afresh. After
  the window the row shows **Not confirmed** and asks the agent to check it;
  it is never resent. The workspace's refresh and the scheduled job observe
  uncertain records too (a bounded few per pass; the job only past the card's
  window, as a load heuristic, so an occasional duplicate read is possible);
  a Möbius without the route keeps the ledger-only recheck, and the earlier
  card keeps the attempt unknown and locked. A row whose send failed shows
  **Not sent**, with the reason as one line beside the action; the action is
  **Retry** when the guarded send path accepts those records again (sent rows
  are never resent), otherwise **Fix in chat**.
- **Fix in chat.** On a host that draws asks (`ask-v1`, which needs the
  owner's `chat.blocks.ask` grant), a held or failed row the agent can repair
  turns the action into **Fix in chat** (`card-asks.js`). The card reports
  only the record id, a code and `rev`, a digest of the code and exactly the
  fields that define that cause (the reviewed source for source causes, plus
  the title and body for text and review causes, the review verdict, the
  attention type and key, or the failed attempt's own stamp), never a
  record-wide timestamp; one tap
  sends the host's own visible owner message into this chat, a fixed sentence
  and a `contribute · <record id> · <code>` line. The host posts one ask per
  state once, so a repeated tap says "Requested in chat" until the agent
  restages. Its codes are `commit_identity_mismatch`, `invalid_pr_text`,
  `publication_destination_unavailable`, `needs_review`, `changes_needed`,
  `upstream_conflict`, `upstream_base_moved`, `source_changed`, `send_failed`,
  `needs_attention`, `not_in_contribute`, `couldnt_check`, `restage`,
  `stack_incomplete`, `stack_parent_merged`, `stack_parent_changed`, `result_unknown` and `publication_changed`; the contributing skill's "Card
  asks" says what the agent does for each, ending with a fresh card. No
  title, template or GitHub error text is in the message. The app gets no event from the tap and nothing is
  sent to GitHub; only Confirm sends. A GitHub connection problem is the
  owner's, so the action names the account (**Connect GitHub** or
  **Reconnect GitHub**) and opens it in Contribute instead. A relay record, a
  stack layer waiting for its turn, a retryable check (**Try again**) and an
  unrestorable result keep their earlier action. Without `ask-v1` the action
  opens Contribute, exactly as before.

On a host that attests its chat, a card printed before this design (a block
intent other than `chat:contributions`) never sends: it shows its records as
rows, filtered to the attested chat exactly like the live card, and no action
(**Try again** when a record could not be read, which only reads).

**Older hosts.** On a Möbius without `rows-v2`, or outside a chat, there is no
attested chat, so every card, this one included, runs exactly as the earlier
card did (`inline-session-v1.js`, unchanged): its record set is the host's
`items` and nothing else, its action must match them exactly (the one record,
or the handle over all of them), and Confirm sends exactly those, all of them
or none, with the same frozen, server-bound snapshot. Nothing an older host
can send is widened. Opening `chat:contributions` in the app shows the
contributions waiting for review.

### PR links from chat

`pr_block.py owner/repo#123` prints a static chat block for one PR. Opening it
sends the intent `pull-request:owner/repo#123`: Contribute opens that PR's
project, reads the exact PR (closed or beyond the first page included), opens
its detail and highlights its row. The PR stays pinned only while that detail
is open; leaving it or the project releases it. Closed PRs are read-only. The
detail's **From** line links the local preparation and the source, review and
fix conversations for that exact repository and number. The block declares no
executable capability and grants nothing.

### Respond to feedback: the saved answer

GitHub keeps a change request and a failing check standing after you answered them. A posted answer therefore
covers what was ticked for it (`asked`, `answered.js`): the change requests, comment reviews and comments that came
before the answer read the PR (`asked_at`), and the failing checks, if none ran again since. A later answer keeps what the ones
before it covered. The PR then reads **Answered** and waits on the reviewer, answered checks offer **Re-run on
GitHub**, and the Respond window lists all of it unticked. A later review, a check that failed again, a point left
unticked, a new version of the PR, or an answer that does not say what it was given and when asks for an answer as before.

**Respond again** starts on the agent the PR's conversation already has ("Same agent as the first
answer, so it builds on that work"). Its Agent row is the same picker as everywhere else: a model of
the same provider can be chosen, and it is applied to that conversation before the new message goes in.
Models of the other provider are listed but dimmed ("Codex can't continue this Claude conversation"),
because a conversation cannot change provider once it has run; the platform refuses it too.

A point that can be fixed more than one way is the owner's to choose: the Respond window's
setting **If there are several fixes** is **Ask me** (the default) or **Agent decides**.
With the first, the agent fixes what is clear and saves the rest as questions (`state: "choosing"`); the Review tab
shows **Waiting for your choices** with each question's options, **Something else…** and **Don't change it**, and
**Continue with my choices** saves the picks in `respond-choices/<slug>.json` and tells the same chat once to
finish. The answer it saves then is an ordinary one, whose decided points wear a small **Your choice** note.
Nothing goes to GitHub before Post (respond-result.md, "Your choice").

A Respond-to-feedback chat never reviews the PR again and never publishes. When it
finishes it runs `respond_result.py save`, which records what Git and GitHub say (the
commits as a bundle, the changed files, the PR head) beside the agent's own part (each
point and how it ended, the exact replies, the description, who to ask again, the tests)
in `respond-results/<owner>__<repo>__<number>.json`. The PR's Review tab shows it with
**Post**, **Reply in chat** and **Discard**. Post writes the owner's approval
(`respond-decisions/<slug>.json`) for that exact result and its digest, then tells the
same chat to run `respond_result.py post`, the only command that publishes. **Post is off
until Möbius confirms the owner's press**: an approval file is not proof, because the
agent can write it, so Post works only on a Möbius that advertises `owner_confirm`: the app
asks Möbius's own sheet first, and `post` spends the one-time grant that records the owner's
tap before it reads or writes anything. Without it the button is disabled with its reason, the
card offers **Copy replies** (every reply with the thread it answers) and the Respond window says
so before it starts; `post` refuses. Past that gate, `post` refuses unless the approval names this result, its content
is unchanged and the PR is still where the work was built; then it uploads any screenshots
the answer attaches (to the repository's `mobius-screenshots` branch; the card lists each one
on its own and Post stays off until it is on screen, so the owner has read every byte; an
earlier upload is reused only once its public addresses serve those bytes), pushes the
commits (a fast-forward, never forced, so they keep their ids), posts the replies, updates the
description and asks for the re-review, recording each step so a second run repeats
nothing. Two deadlines keep an answer from waiting for ever. `post` stamps each step in
the result's optional `lifecycle` key, and a post with no step for 3 minutes reads as
stopped (**Posting stopped**, its receipts kept): **Try again** asks again and skips every
step that already went out, and **Discard** drops the stopped answer. Discard asks first
when something went out, may have gone out or may still be going out, naming it (it stays
on GitHub), and acts at once on a stop the chat reported with no step recorded as sent.
`post` reads the decision again before each step and each reply, so a discarded answer
stops there; a step or reply already being sent may still arrive, the next is not started.
An approved answer whose chat has not started after 30 seconds
reads as a draft to send again, and **Take back Post** then removes the approval so the
answer is ready again; nothing is posted. The files, rules, exit codes and the app side are
in `respond-result.md`.

## How the screens stay in sync

The app gets no push from Möbius or GitHub, so one sync hub (`refresh.js`, `createSyncHub`) decides when anything is read again; no screen keeps a timer or a focus handler of its own. The one exception is the legacy relay-submission check in `index.jsx`, which polls every 30 s only while a relay-submitted PR is still being confirmed. A pane tiled beside a chat is shown without ever being focused, so the hub follows the shell's visibility signal (`window.mobius.onVisibilityChange`, with the page's visibility on an older Möbius), not window focus.

- **One copy of each PR** (`pull-store.js`). The Desk, the repositories' lists, Agent runs and an open PR page keep which PRs they show and read the PRs themselves from that copy, so what any read learns shows on all of them in the same moment, in place. A read is numbered when it is asked: an older answer that lands late never replaces a newer one, and neither does a later answer that GitHub gives from an older copy of the PR (its update time tells). A PR known to be merged or closed is no row of the Desk or of its repository's list, and in none of their counts, whichever screen learned it; a page that has it open keeps it, read-only.
- **What you do shows at once** (`receipt-change.js`). When Möbius confirms your merge, close, draft change, review request, assignment or posted review, the one copy of the PR changes in that moment, and with it every screen. The reads that follow confirm it behind what is shown. GitHub can answer them for some seconds as if nothing had happened: the change then stays, for up to a minute, until an answer updated since the action says more. In that time a search that still names a PR you merged does not bring its row back, and a review request you answered stays answered. When it was the only PR a repository is listed for, the repository stays for this visit, so you stay where you are. A PR you just sent is read once, by its address, and is listed under My PRs before GitHub's search names it. An action GitHub did not confirm changes nothing until a read says so.
- **The same answer draws nothing.** A PR, a list of runs or a saved answer that says what is already shown keeps what is held, so nothing is drawn or worked out again while nothing happens. The one exception is the clock: every 30 s the app is drawn once more, so the times it shows go on.
- **Hidden: no reads.** Shown again: the platform lists are read at once.
- **Review runs and Respond conversations** (a platform read, shared by the Desk, the PR page and the Agent runs view): every 10 s while a review or conversation is at work, every 30 s otherwise.
- **Project runs** (a platform read of each project's agent conversation, for the Needs you rows): every 10 s while a run is being sent or at work, every 30 s otherwise.
- **Records written while the app is open** (`ledger-changes.js`, `ui/useLedgerChanges.js`; one fact, `ledgerChanges`; the app's own storage, not GitHub): a PR an agent prepares, and what the scheduled job or the platform writes to a record, appears by itself. A light look lists the names and stamps of `contributions/` and reads only the files that are new or were written since the app last read them: every 10 s while an agent run, a review or a send is under way, every 30 s otherwise, and at once when one of them starts or ends. When nothing moved it is one listing and nothing is drawn. The record changes where it stands: its row keeps its place in the list (`run.js` `keepPlaces`) until the app is opened again, although it is now the newest. A prepared one arrives together with its source check. A listing that is incomplete, comes from the runtime's own copy or has no stamps (an older Möbius) says nothing, so it removes nothing. A file is taken whatever its `updated_at` says, because Autopilot's state is written without moving it; only a status GitHub moved ahead of the file stays. A look that began before an action of yours was answered never lands over it, and no look runs during a full pass.
- **Saved Respond answers** (the app's own storage, not GitHub): every 2.5 s while an answer is being posted and for five minutes after Post, every 30 s otherwise, so the card follows the posting script step by step.
- **GitHub** is asked every 10 seconds while the app is shown whether anything moved, with a question that costs nothing when the answer is unchanged (`github-pulse.js`: each watched repository's last updated PR, and the checks still running). A probe (one point per 100 watched PRs) follows only when something did, for thirty seconds after it (fifteen for a check), every 10 seconds while a PR page is open, while an approved PR on the Desk or in the list on screen can join a merge queue or is in one (up to 74 watched PRs, which is one point), or for up to a minute while GitHub works out whether a watched PR still merges, and at least once a minute for what that question cannot see: a review request in a repository not watched, a resolved discussion, a base's new tip, checks started again. On a Möbius that does not pass GitHub's ETag on, every probe is made. The probe asks which PRs ask for your review, the PRs you reviewed that have not merged (a closed one can be reopened) and the Desk's own open PRs, with how many of their checks are in each state (and, for a PR whose checks failed, when they last ran: the same number can fail again); also the PR of an open PR page. Each is compared with what the app holds of it, so a PR some screen has just read is not read again, and one that moved (a push, a review, a comment, a check that finished) is read at once, that PR alone and once for every screen (the fact `pulls`). Whoever finds a PR behind while a read of it is out waits for that read and compares again (`pull-reads.js`); only what you ask for yourself never waits for a read that began before it. GitHub's servers do not all learn of a change at once, so a PR that is still behind after its read is read again at the next probe, ten seconds later, three times at most for one state. A review request that came or went, or a Desk PR that merged or closed, asks the Desk's list again: one light question, then a full read of only the PRs that moved since what the app holds, the saved copy included, and of a PR of yours the answer no longer lists, to say what became of it. Its checks and discussions are compared too, because neither moves the PR's update time. It reads nothing while hidden, and automatic reads stop below 1,000 points left. A review that changed state (not each turn of its conversation) reads its PR and the requests at once; a posted verdict answers its request locally, because GitHub's search lags. The owner's **Sync** reads every open reviewed PR again but keeps the merged and closed ones as last read: finished history is not re-read; the app's own full read confirms them with the probe at most once a day. A batch GitHub does not answer is asked once more; one that fails twice keeps its PRs' last read and is read again after the cooldown, while every answered batch still counts.
- **Repositories' lists of open PRs** (`repository-lists.js`, `background-lists.js`; one fact, `repositoryLists`): a repository opens from its last-known list (`repository-lists.json`, per account, up to 30 repositories) and updates in place. Once the Desk's own list has answered, one pass goes through the **pinned** repositories (the platform's, and any with **Auto-sync** on), then the **active** ones (a PR or review request of yours, agent work, or opened in the last 7 days), then the **quiet** rest that have open PRs (one question counts them, so an empty one shows its empty list at once). One probe says what moved in all the lists of a step, five repositories to a question, and only those PRs are read again (none that another screen has read since), three lists at a time; a repository GitHub does not answer for in full keeps the list it has. The pinned lists and the one on screen are watched the same way (`hub.watch(…, 'lists')`), and probed every 10 seconds while one of them is behind, or for up to a minute while GitHub works out whether one of their PRs still merges. A list with rows to show is read again a second after you open it, so flicking through repositories reads none of them. A repository with no saved list shows its titles first (about a second) and the details in parallel groups of ten behind them. Hidden, low on points and the cooldown stop the pass like every other automatic read; Sync reads on.
- **PR pages** (`pull-parts.js`; the fact `pagesAhead`): one page is kept for each PR while the app is open, in parts, and each part is read again only when what it depends on moved: files when the head or base did, checks and commits when the checks did too, the description, comments, discussions and reviewers when GitHub updated the PR or a discussion was resolved, one commit's diff never. The title, the state and the next step are always the newest the app knows. A part that is out of date stays where it is until its new answer takes its place; a placeholder is only for what was never read, and a failed read of the new version says so with **Try again**, never the old answer. A failed read of the version that is shown takes nothing away: it is tried once for each Sync, and is only spoken of when the owner asked for that part. A read whose answer never arrives ends after a minute as a failed one. An answer of another version than the list's is asked for up to twice more, 1.5 s apart, before the page says that the PR changed: just after a push GitHub can still answer for the version before it. Files of an older head or base say “New version. Updating…” at once and hold the page's actions until the new ones are in; anything else says “Updating…” only when it takes more than a second. After **Sync** or an action the open page is read again behind what it shows, and another PR's page the first time it is opened. Once the opening's own reads have answered, the pages of the Desk's PRs are read ahead one by one, the first six in a row and then one every eight seconds, and a pointer that rests on a list row reads that PR's page: only the parts it lacks or that moved, never again because of a Sync.
- **Budget:** below 1,000 points left, automatic GitHub reads stop until you press **Sync with GitHub**; the platform reads go on. Sync and your own actions always read, including the PRs you reviewed.
- **Adding something to read again?** Register it as a fact (`hub.fact(name, { read, apply, every })`), mark it `github: true` if it costs points, and let `hub.refresh(name)` serve the actions that change it. The heavy contribution-history pass (every current record's body, the source checks, the account and GitHub) stays behind Sync, with no timer; the light look above is what follows the ledger in between.

The `runSyncChecks` scenario of the browser fixture runs the whole app on a fake clock with a frame nobody focuses, and holds each outside change to its bound. `runSharedStateChecks` holds the screens to one state of a PR and one read per move, and to what you did to it while GitHub catches up.

## Workspace checks

Run the local unit, rendering and Python contracts:

```bash
MOBIUS_FRONTEND_NODE_MODULES=/data/platform/frontend/node_modules npm test
```

Run the real Chromium interaction fixture:

```bash
MOBIUS_FRONTEND_NODE_MODULES=/data/platform/frontend/node_modules npm run test:browser
```

The browser fixture uses the real workspace components with disposable local
data and mocked requests, chat actions and publication. It checks desktop and
phone journeys without GitHub writes or agent starts. It requires an installed
Chromium (`CHROMIUM_PATH` can name it), blocks external network traffic, and
cleans up its temporary profile. Live permission, activation and source-chat
navigation checks are separate; passing this fixture is not a public merge.

The full browser run uses one Chromium for every scenario, and each browser call is cut off after 120 s. On a busy host it can fail with
`CDP timed out` although every scenario passes alone, so run one at a time:
`WORKSPACE_BROWSER_ONLY=<scenario> [WORKSPACE_BROWSER_VIEWPORT=desktop] npm run test:browser`. The scenario names are listed at the top of
`test/workspace-browser.mjs`.

**Sync with GitHub** renews source, contribution, PR and run status without pulling code, asks GitHub whether anything is new, and says under the button when it last fully succeeded (a failed read, even of the review requests, the PRs you reviewed or the agent runs, says "Couldn’t sync" and keeps the last good time). **Make PRs from local changes** opens its launch panel independently of old dormant work; older Pull cycles stay visible as agent runs, but Contribute no longer starts them. Prepare's **Follow through to merge** (offered with merge rights) starts a full merge cycle. Once a project has work, its **Agent runs** row shows the current conversation, cancellation and retained history, also without merge rights; a fresh cycle start needs them. All of a project's agent work (Prepare, Pull and full merge cycles) runs in **one** app-owned conversation, scoped `contribute-cycle:<project digest>`; the platform keeps at most one active conversation per scope, so a project cannot have two owners. Cycle k is one message in it with the deterministic id `<scope>:k`: the first cycle uses the platform's scoped start, later ones send to that conversation. The platform de-duplicates that id per conversation, so every delivery (Start, **Send again**, after a reload) first re-reads the project record (online CAS) and acts only while k is its current, unconfirmed cycle; a stale or delivered cycle sends and changes nothing. The first attempt is recorded before it is made and is the only one that may create the conversation. A retry is bound to the conversation that cycle went to; if none holds it any more (deleted, or never created), it is not sent again and the owner starts new work instead. Model and effort are applied until one attempt has applied them. New starts wait while the platform reports work in progress: a running turn, an owner question, or an outstanding Wait, queued message, continuation, non-terminal run or background helper. If the owner deletes the conversation, a delivered cycle counts as finished and the next start creates a new conversation. The conversation's provider is fixed after its first turn, so later cycles may change the model only within that provider. Every launch (project work, review workflows and other agent handoffs) carries its own model choice; leaving it unset uses the chat default. The older single app-wide agent model setting is retired: Contribute removes its saved keys (`agent_provider`, `agent_model`, `agent_effort`) the next time it loads its settings.
