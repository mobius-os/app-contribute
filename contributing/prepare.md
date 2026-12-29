# Contributing: prepare one PR

Mode file of the `contributing` skill. [SKILL.md](SKILL.md) (hard stops,
privacy allowlist, approval gate) always applies. Everything here is private:
no fork, push, PR or comment. The target's adapter names the working source,
the accepted base and the local diff used below.

## 1. Check prior work

Search before you build, and ALWAYS again no later than before staging any PR,
issue or comment, even when the code is written or the change looks novel.
Search the target project by problem, subsystem and visible symptom
(`--owner <org>` instead of `--repo` when related work may live in sibling
repositories). Searching is read-only and needs no approval.

```bash
gh search prs --repo <owner>/<repo> "<problem in a few words>" --limit 10
gh search issues --repo <owner>/<repo> "<same words>" --limit 10
gh pr list -R <owner>/<repo> -s all --search "<terms>"   # likewise gh issue list
```

`gh search` covers open and closed already (its `--state` rejects `all`).
Empty results are normal for a small project. Study each promising hit
(`gh pr view <url> --json title,body,state,comments`, `gh pr diff <url>`,
`gh issue view <url> --comments`), then choose exactly ONE:

- **Same sound fix:** do not prepare a duplicate PR. Stage a review or comment
  only when you add evidence, a concrete suggestion, or a useful test result.
- **Promising but incomplete:** prefer a review with specific suggestions. The
  author's branch remains theirs; even when maintainer edits are enabled, do
  not push to it without the partner's explicit approval for that public action.
- **Your ready fix is materially stronger:** prepare a distinct PR that links
  the earlier work, credits anything it uses, and explains the concrete delta.
  Never claim to deprecate or close someone else's PR; maintainers decide.
- **No relevant hit:** prepare normally. If the owner already has an open PR
  for this work, update it (below) rather than open a duplicate.

Record the evidence in `prior_work` (section 4). Every outcome is staged for
review, never posted.

## 2. Build the review checkout

Until one exact review and record id are chosen, keep clones, rebase trials,
builds and candidate fixes under the turn's `$TMPDIR`, as independent clones
whose `.git` lives inside the clone. Never make linked worktrees there: the
scratch sweeper deletes directories and cannot unregister them from their
source repository. `/data/contrib` holds only record-bound review checkouts.

Every staged PR lives at `/data/contrib/<record-id>/worktree`, its `repo_path`;
a `$TMPDIR` clone does not survive a restart and cannot be sent. Make it a
linked worktree of the working source, so its `.git` is a file (an adapter with
no local repository clones with `--separate-git-dir` instead); never create a
nested `.git` directory under `/data/contrib`. Give each contribution its own
folder. Fetch the target's default branch immediately before, and base the
review on that fresh commit:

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

- Lock every linked review immediately after creation, before applying or
  committing its diff. The record-specific lock keeps an unrelated
  `git worktree prune` from stranding reviewed owner work; terminal
  contribution cleanup verifies the reciprocal Git pointer and releases that
  exact lock.
- Replay only the attributable local commits and working diff, three-way where
  upstream moved. Never copy an older tree over newer upstream source, and
  never move the branch or worktree the partner is served from; only the review
  worktree is on the topic branch. If the replay conflicts and the combined
  intent is not unambiguous, stop and name the exact overlap.
- The partner is the commit author, under the connected owner identity set
  repo-locally as above; Möbius is the co-author through the trailer on every
  contributed commit.
- Never use `git stash` in a review checkout or its working source: all linked
  worktrees of a repository share one stash, so a pop can apply another
  review's work. Commit to a temporary branch instead.
- Before staging, inspect untracked and generated-looking paths. A clearly
  repository-wide generated path earns the smallest reusable `.gitignore`
  rule, reviewed as source; ambiguous files stay the owner's decision.
- Every later fix, rebase, split or upstream merge is committed here and
  restaged; never recompute or hand-write those fields.

**Checks.** Run the cheapest focused checks that cover the changed files, and
the same tests again after a replay onto a newer base. Use the environment the
adapter names; a genuinely needed new install is temporary and removed in the
same turn on success, failure, cancellation or interruption. Local checks are
fast feedback; the target repository's required checks are the final gate.

**You own what you create.** A clone, worktree, dependency install, browser
profile, build output or test environment belongs to the agent that made it,
through success, failure, cancellation and interruption. Keep the reviewed
source, record, diff, receipts and provenance; release regenerable artifacts
as soon as their check or handoff is done. An idle prepared record keeps its
checkout but no copied `node_modules`, virtual environments, caches or build
output; record an owner and expiry for any exceptional long-lived artifact.
Releasing the checkout itself is in [publish.md](publish.md) "Clean up".

### Updating an existing open PR

When a new owner-authored change belongs on a PR that is already open, update
that record instead of opening a duplicate or pushing around Contribute. A
clear request to update this PR is the approval, within its scope. `<id>` below
is Contribute's app id ("4. Stage" shows how to find it).

1. Before editing, testing, or restaging a published PR, check that its folder
   at `plan.repo_path` exists. Only if it is missing, restore it:
   `POST /api/github/contributions/<id>/<record-id>/restore-checkout` (open or
   draft records only: a published PR with a staged update reads `prepared`
   and is refused with `not_published`, even with the folder present). Never
   rebuild it by hand.
2. Build on the public pushed head. Never rebase a published branch. To clear a
   conflict with upstream (for example after the PR left the merge queue),
   merge upstream into the branch; the merge commit needs the co-author
   trailer too.
3. Commit, restage and review the new head. Staging turns the open or draft PR
   into a `pr_update`, refuses a branch that dropped the public head, and
   stores the complete base-to-new-head diff. It saves the live title and body
   as `plan.pr_metadata.old_title` and `plan.pr_metadata.old_body`: omitted
   text copies them, while an explicit `title`, `body_draft` or `screenshots`
   proposes a reviewed replacement ([ledger.md](ledger.md) "Description
   edits"). Source-only Autopilot grants do not authorize description
   changes or screenshot uploads.
4. Publish with `update-existing` ([publish.md](publish.md)). Send refuses a
   branch that already has a PR, and a raw `git push` is never a substitute.

## 3. Review the code

Run both passes before you stage, and commit what they change in the review
checkout, so the partner sees the cleaned-up version. Size it to the change: a one-line or docs-only PR
needs a careful reread; a behavioral or structural change earns deeper review.
Two passes over the branch diff, in order:

**Pass 1 — strip the slop.** Read your diff as a hostile reviewer of
machine-written code and delete what a careful human would not have written:
comments restating the line or breaking the file's comment style, defensive
`try`/`except` and existence checks on trusted paths, casts and broad types
that only silence a complaint, nesting an early return would flatten, and
near-duplicates of an existing helper. Behavior stays identical unless you are
fixing a clear bug.

**Pass 2 — audit the structure the change motivates.** Does the new behavior
sit in the layer that owns it, and could a simpler framing remove branches,
flags, helpers or layers? Review signals, not automatic blockers:

- hand-written source crosses roughly 1000 lines because of the diff
  (generated files, fixtures, data and long prose do not count);
- ad-hoc conditionals or special cases bolted onto a flow that did not care
  before, or feature logic leaking into a shared path;
- an abstraction, wrapper or indirection that buys no clarity;
- optionality, `Any` or loose dict payloads papering over an invariant that
  should be explicit at the boundary;
- logic outside the layer that owns the concept, or duplicating a canonical
  helper;
- updates that can leave state half-applied, or independent work serialized
  for no reason;
- a guard, retry, timer, fallback or early return where the symptom appears,
  when you cannot name the cause it answers. Find the cause and fix it in the
  layer that owns it.

Act on findings this change motivates; keep unrelated refactors out. When an
obvious signal is deliberately left alone, say so in one sentence in the
private `prior_work.summary`, never in the public body. A larger finding
becomes a follow-up for the partner, not silent scope growth. Apply the
`writing-code-for-growth` skill, or a richer installed code-quality skill,
proportionally.

**Complete review.** **review all**, **review this PR** and **fix and review
again** are complete private review intents; the owner need not restate this.

1. Refresh each named record and inspect its complete stored diff. Record
   `reviewing` (section 5) only when the review outlasts this turn or runs in a
   helper; a review finished in one pass records only its verdict.
2. Review correctness, maintainability, simplicity, tests, security/privacy and
   avoidable debt, following owning callers and invariants where the change
   warrants it; no unrelated cleanup.
3. For owner-authored work, fix every sound finding privately, commit, restage
   and repeat the complete review on the new head. For someone else's work,
   never change their branch: prepare concrete suggestions, private until
   approved.
4. Confirm the body is exactly what should be published and no private data
   appears in the branch name, commit message, body, diff or screenshots. A
   bug fix that does not name its cause, or a visible change without
   screenshots or a stated reason for their absence, is not ready. Only then
   record `all_clear` for the exact staged head and diff; while a sound
   finding remains, record `changes_needed`. Never tell the partner
   unreviewed or held work is sendable.
5. Review work authorizes no push, PR, comment, review, merge or other GitHub
   mutation.

## 4. Stage

Contribute's app id (`<id>` below) is the `contribute` slug's id:

```bash
mapi /api/apps/ \
  | python3 -c 'import sys,json;[print(a["id"]) for a in json.load(sys.stdin) if a.get("slug")=="contribute"]'
mapi -X POST /api/github/contributions/<id>/<record-id>/stage \
  -H "Content-Type: application/json" -d '{
  "repo_path": "/data/contrib/<record-id>/worktree", "repo": "<owner>/<repo>",
  "title": "<title>", "body_draft": "<full PR body, word for word>",
  "summary": "<one plain-language sentence about what improves for people>",
  "labels": ["<type>", "<area>"], "prior_work": {...},
  "screenshots": [{"name": "before-desktop.png", "path": "/abs/path.png",
                   "alt": "<what it shows>"}]
}'
```

Git, not you, supplies `action`, `base_sha`, `head_sha`, the canonical `.diff`,
`diff_sha256`, `diff_stat`, `files` and the live `source_repo_path`/`source_sha`;
staging never pushes. A new record needs `repo_path`, `repo`, `title`,
`body_draft` and `summary`; a restage needs only `{}`. Optional: `base_sha`
(default: the merge base with the freshly fetched default branch),
`source_repo_path` (only for a checkout that is not a linked worktree of the
live source), `coauthor_trailer: false`, and `chat_id` (the source chat, when a
helper stages for it; never the helper's own). A 404 means this Möbius predates
the route: tell the owner a platform update is needed rather than writing the
record by hand. Never write `plan.stack` or `plan.after_merge` (maintainer-only:
[maintainer.md](maintainer.md)). Contribute no longer sends a chain of pull
requests that build on each other (a stack, retired on 29 December 2026): a
prepared record that still carries `plan.stack` is never sent and the owner's
card says so. If its pull request was never opened (`plan.action` is `pr`),
prepare its change again as its own pull request on the default branch and leave
the old record for the owner to discard. If the record is an update of a pull
request that is already open (`pr_update`), never prepare a second pull request
for it: tell the owner the update can no longer be sent and leave the record for
them to discard. A pull request that was already published as part of a stack is
finished as it is: do not retarget or close it.

- `summary`: one short sentence for a person who does not know Git or the code,
  about what becomes clearer, safer, faster or easier. No file names, branch
  names, implementation terms or test counts: it is the card headline.
- `title`: concise and suitable for GitHub; it may use the technical term
  maintainers need.
- `body_draft`: the FULL text to publish, word for word, reviewed for accuracy,
  privacy and the authorized public scope. Preserve wording the owner approved.
  A bug fix's `body_draft` names the cause in one or two sentences, then says
  how the change removes it. A workaround says so, names the cause it leaves in
  place, and says when it can be removed.
- Screenshots: A change people can see shows it with before/after screenshots
  in `body_draft`: the same state before and after, cropped to the change.
  Capture the before state before you edit; the adapter names the capture tool
  and sizes. Each image must meet the screenshot entry of the privacy allowlist
  in [SKILL.md](SKILL.md). Attach screenshots when you stage, never by pushing
  them yourself: list each in `screenshots` and show it in `body_draft` as
  `![What it shows](screenshot:before-desktop.png)`. Send publishes them and
  replaces each reference with its commit-pinned link. Limits, hosting and
  refusals are in [ledger.md](ledger.md) "Screenshots". When an image cannot be
  attached, or cannot show the change (only on a real device, only as timing),
  say why in the body instead. An image already hosted as a GitHub attachment
  is linked as `[![description](URL)](URL)` with its canonical
  `https://github.com/user-attachments/assets/...` URL. Never put a signed
  `private-user-images.githubusercontent.com` URL or a private Möbius
  chat-media URL in a public body, and never publish a body whose image links
  do not load.
- `prior_work` (private, never published): `searched_at` (UTC scan time),
  `query`, `decision` (exactly one of `none`, `comment`, `collaborate`,
  `distinct_pr`), `summary` (one plain sentence why), and `matches` (normally at
  most five `{url, title?, relation?, note?}` with GitHub URLs). For
  `distinct_pr`, the public body must also link the prior work and explain the
  improvement.
- `labels`: **one type** and optionally **one area**, never more than two. Use
  the repository's existing taxonomy (`gh label list -R <owner>/<repo> --limit
  100`) unless the adapter fixes it. No workflow or status labels (`help
  wanted`, `duplicate`, `wontfix`). Send applies only names that still exist;
  a missing label or permission leaves the PR unlabelled, never unsent.
- `coauthor_trailer: false` is the only way to omit that trailer. Set it only
  when the target's contribution or AI policy forbids the trailer, or the
  owner asks to omit it. Contribute's review shows the omission; give the
  reason in the message that tells the owner the contribution is ready. Any
  other value, or no field, keeps the trailer required.

Restaging drops the verdict unless the canonical diff and public text are
byte-identical (a clean rebase or upstream merge), in which case it follows the
new head as `carried_from_head_sha`. On an open or draft PR, omitted title and
body copy GitHub's current text.

The response's `source_sync.state` relates the live source to the staged
version: `in_source` (contains it), `adopted` (the live source held the previous
staged version, so the review revision was committed onto it), or `diverged`
(`detail` says why). Mention `adopted` backend changes that need a restart, and
tell the owner when a change stays `diverged`. Publication reviews the exact
committed candidate, not its installation. An ordinary PR may remain
uninstalled, and unrelated live edits do not make its review stale. Never
install private work or invent a source witness to make Send available.
Missing proof means no witness, and later local updates take the ordinary
reconciliation path. Exact head, diff, approval, public target and retry checks
remain mandatory regardless of installation, and a reviewed app-connection
promise still requires its installed-source proof.

## 5. Record the verdict

```bash
mapi -X POST /api/github/contributions/<id>/<record-id>/review \
  -H "Content-Type: application/json" -d '{
  "head_sha": "<plan.head_sha you reviewed>",
  "diff_sha256": "<plan.diff_sha256 you reviewed>",
  "state": "reviewing | changes_needed | all_clear",
  "summary": "<what the complete head review found>"
}'
```

A change that moved after you read it is refused, and `all_clear` is refused
while the checkout would not pass Send's local checks. A helper that performs
the review is recorded as `quality_review.chat_id`; the source chat still owns
the record.

## 6. Hand off

Status stays `prepared` until publication. After a prepare-only request, give
one short handoff of the staged work and, for `all_clear` PR records, use the
publish card as **Asking to publish in chat** in
[publish.md](publish.md) describes; recording the request is not approval.
Explain held or unsupported records in prose; never present them as sendable.
If the original Goal depends on publication, finish independent authorized
work and name the blocked tasks on the request. Preparation or publication
alone does not complete a larger unfinished Goal. If publication is already
authorized, continue in [publish.md](publish.md) instead of asking again. Do
not navigate the workspace or announce a prepared review as an app build.
