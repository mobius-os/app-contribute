# Contributing: maintainer work

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) always applies.
Everything here needs rights an ordinary contributor lacks: pushing to the
upstream repository, merging, or publishing into an organization's repository.
GitHub repository permissions decide push, assignment and merge eligibility;
organization membership alone is not merge authority.

## Existing PR stacks

Every PR you prepare is independent and targets the repository's default
branch; never a stack. Dependent changes are one PR with clear commits, or the
next PR opens from the updated default branch after the previous one merged.
Never write `plan.stack` and never publish `stack/**` branches. A PR set already published as a stack is finished as it is: do not retarget or close
it. Contribute still shows an existing stack as one review and sends it; this
section covers only that.

### Repair a prepared stack layer

An existing layer is its own reviewed commit, and its `.diff` is incremental
against the previous layer, never cumulative against the default branch. When
a card ask ([card-asks.md](card-asks.md)) sends you to rebuild a prepared
(private) layer:

1. Rebuild it from its parent's exact current `head_sha` (layer 1 from the
   freshly fetched default-branch base) in the record's checkout at
   `/data/contrib/<record-id>/worktree` ([prepare.md](prepare.md)).
2. Set the connected owner's repo-local author and committer identity before
   every commit: stack send cannot rewrite a parent without invalidating every
   child's reviewed ancestry.
3. Restage it ([prepare.md](prepare.md) "4. Stage") with `base_sha` set to the
   parent's `head_sha` (a restage uses the parent layer's head automatically); the record keeps its `plan.stack`.
4. Re-read all records and diffs as one review unit before calling the stack
   ready again.

### Send a stack

A stack publishes its `stack/**` branches directly to upstream, because a PR
cannot be based on a branch that exists only in a fork, so the server refuses
before pushing anything unless the connected owner can push there:

```bash
gh api repos/<owner>/<repo> --jq .permissions.push
```

Without it the stack cannot be sent; never publish a cumulative diff in place
of the reviewed `.diff`. Any record carrying `plan.stack` is stack-only and is
never sent through the standalone PR path.

Contribute groups 2–12 prepared records with one complete `plan.stack` chain
into one review with an **Update stack** or **Send stack** action. Its
confirmation lists every title and `base → branch` pair of the current phase,
and approves exactly those pushes and PRs. An explicit, unambiguous chat
instruction accepting the same current list is equally valid; do not require both approval surfaces.

A chain that starts with existing pull requests whose branches need an update
and ends with prepared, unpublished children is finished in two phases: first confirm and update the consecutive `pr_update` prefix; after a fresh ledger
read proves those updates settled, separately confirm and open the `pr`
suffix. Each confirmation lists only its phase, while the full chain remains visible and is revalidated on both calls. Never place an existing-PR update after a new
private layer, and never let one phase claim, hide, or inherit approval for the
deferred phase. If a later layer fails after a parent PR was created, the sent
records stay open and the rest return to `prepared` with the error. If a parent
has merged, rebuild the remaining private layers on current upstream and
review them again; never silently retarget an old child.

Sending a stack never authorizes merging it. Each queue or merge action is a
separate exact approval against the current public head, through a
repository-owned GitHub operation, parent first, re-reading the remaining
layers after each accepted parent. Never advance a ref directly or bypass the
repository's merge policy. Contribute picks up merged and closed outcomes
itself, so take no second public action.

## Review, pinned merge, or scoped repair of selected PRs

The `github-workflows` skill (`"$SCRIPTS_DIR/github_review.py"`) is the
canonical guide for reviewing public PRs: modes and their authority, preview,
consent, review conversations, independent reviewers, repairs, merge and queue,
Stop and `/observe` recovery. This section adds only Contribute's entry points.

Select named PRs regardless of authorship or assignment; assigning is a
separate public action and never starts a review. A published review is **one
review body with numbered points — no inline file threads unless the owner
asks for them**. Modes are `review` (private), `review_merge` (pinned
conditional merge) and `review_fix_merge` (scoped takeover); Contribute offers
a mode only when this Möbius advertises it (`review-presets` capabilities).
`--allow-mark-ready` needs draft takeover support and is proposal input, never
consent.

```bash
python3 /data/apps/contribute/review_prs.py --mode review_merge \
  --options /tmp/review-options.json \
  'owner/repository#123' 'owner/repository#124'
```

`--options <JSON-file>` and `--agent <JSON-file>` go unchanged to the
platform preview, whose fields and opt-ins (`post_review`, `propose_verdict`,
never `agent_submits_verdict`) are defined in `github-workflows` "Freeze a
private preview" and "Optional public review". The script saves `review-selections/<request_id>.json` and starts nothing; show the
resolved snapshot it returns when asking for a decision. Opening its link is
not consent. An explicit owner instruction in this chat that covers the
selection is consent; never demand a second click:

```bash
python3 /data/apps/contribute/review_prs.py \
  --selection '<saved-request-id>' --approved-in-chat \
  --approval-context '<truthful quote/reference of the owner instruction>'
```

Helpers cannot attest owner consent. A selection from another chat, or one a
review conversation already owns, returns that conversation instead. Paste the
returned link-only `block` so the owner can open the run in Contribute; for an
existing run, `review_prs.py --block '<run-id>'`. Opening a block never starts
or resumes work.

## Review, fix and merge several PRs

Contribute's **Review, fix and merge** opens a chat with a message the owner
sends. It names the PRs and says what you may do without asking: cite that
message (`owner_message`) for exactly those actions, and use the approval card
for everything else (`github-workflows` "Chat-approved actions"). Nothing here
adds authority.

1. Promote one Goal with one task per PR, titled `#<number> <title>`, smallest
   change first. Work on one PR at a time and start its run only when its turn
   comes, so it holds the PR's current version. Leave out a PR that is already
   in the merge queue, because a push would remove it, and say so.
2. Preview and start a `review_fix_merge` run on the PR with
   `python3 "$SCRIPTS_DIR/github_review.py"` (`github-workflows`), without
   `--app-id` and never with `review_prs.py`: chat approvals work only on runs
   that belong to no app. Give the owner's words as `--takeover-reason` when
   somebody else wrote the PR. A PR marked *(review only)*,
   or one whose start is refused for missing rights, gets a private `review`
   run; report its findings here and change nothing. On any other refusal, say
   why and continue with the next PR.
3. Repeat: independent review, repair, push, until a review of the current
   version finds nothing new. Before each round read every review and comment
   on the PR, from people and bots; each point is fixed, or answered with a
   reason. Note the round in the task ("Round 2, fixing 1 point").
4. Then answer the people whose points you handled. On the owner's own PR send
   one `ask-approval` note, or `request-reviewers` where a change request
   stands; both accept only people who reviewed and have not approved this
   version, never a bot. On somebody else's PR those two are refused: prepare an
   `issue_comment` record with the exact words ([ledger.md](ledger.md)), ask the
   owner to approve it, then post it ([publish.md](publish.md) "Commenting on an
   issue or discussion"). Report here what you did about a bot's points. While a
   person's answer is due, set a durable Wait and go on with the next PR. Never
   override somebody else's standing change request.
5. Merge only a clean version with passing checks, no conflicts and no open
   point, reviewed against the target branch as it is now: when another merge
   moved it, get a fresh review first (an approved `merge` card stays usable
   while the PR's own version is unchanged). Record the run's all-clear
   (`/outcomes`) before you ask with or apply any card on that PR: until then
   it is refused, and an approval already given is spent. The owner's own draft
   needs `ready` first; somebody else's waits until its author opens it. Where
   the owner's own change request stands on somebody else's PR, or GitHub still
   requires a review the owner can give, the merge is refused until they approve,
   and no chat action approves for them. Link the PR and record an owner request
   (`owner_input`) to approve that version on GitHub, with **Done**, **Need
   help** and **Not now**, then go on with the next PR. On **Done**, check that
   the approval is on GitHub, then ask with the `merge` card. Cite the message where it allows
   the merge and the server accepts it (the owner's own PRs); otherwise use the
   card. When every merge needs the owner, finish all PRs first and ask for them
   together.
6. Ask one question, and go on with the next PR meanwhile, when a point has
   more than one good fix, the same point returns a third time, or a fix would
   go beyond what the PR is about.
7. End with a table: PR title and number, rounds, result.

## Link a PR in chat

```bash
python3 /data/apps/contribute/pr_block.py 'owner/repository#123'
```

Paste the printed `mobius-app` fence unchanged. It is a static snapshot
(state, author, size, labels) that opens that exact PR in its Contribute
project. Opening it never starts, approves or sends anything. Do not edit its
facts or imply it reviewed code.

## Prepare & merge

**Prepare & merge** of local work is a continuous workflow toward merge, not
approval for unknown future public changes. Prepare cohesive PRs per
repository and review them privately, present the exact publication approval,
then use the exact merge approval for the public versions. Never stretch a
preparation request into an unenumerated public action.

## Publish an app into its own repository

When the contribution publishes a local Möbius app into its own canonical
`mobius-os/app-<id>` repository, add one reviewed `after_merge` handoff to the
plan:
`{"action":"connect_app","app_id":<live numeric app id>,
"manifest_url":"https://raw.githubusercontent.com/mobius-os/app-<id>/main/mobius.json"}`.
Use it only when `source_repo_path` is that exact live app source,
`source_sha` its captured revision, and the reviewed manifest id matches the
target repository (or declares the live id as `previous_id`). Never use it for
platform changes, an unrelated app, a non-`app-*` repository, or as a
workaround for an ordinary App Store update. Approval to send the exact
reviewed app publication also approves this post-merge connection: it is one publication outcome, not a later public or destructive action.

After GitHub confirms the merge, the platform finishes the connection by itself
(the scheduled reconciler retries an interrupted one): never present a second
**Link app** decision or count it among owner actions. It installs the merged
commit under the stable App Store identity only on an exact match with the
reviewed change, keeping the same numeric app row and its data. If the local
source advanced after review, the update may report conflicts, which go back to
the owning chat. Do not call the publication complete until the local connection is recorded. A proof failure stays visible and is never relabelled as
connected. If Contribute reports the connection route is unavailable, a
platform update is needed; never fall back to App Store **Install** of the
public package.
