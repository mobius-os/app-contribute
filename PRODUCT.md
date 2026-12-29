# Contribute product context

<!-- impeccable:product-schema 1 -->

## Platform

Web app inside the Möbius workspace, responsive from phone to wide desktop.

## Users

The owner of a local Möbius instance today, and people collaborating on their own projects through the same workflow in future.

## Product Purpose

Move changes from local work into private review, public collaboration, and safe local reconciliation without making people restate the process every time.

## Positioning

A Continuous Project Desk, not a Git client. See what remains local, what is
shared for review, and whether shared updates have been checked. Choose one project, then prepare or review its work; approve exact public actions when ready.

## Operating Context

Changes still begin in their source chats, and a chat's Changes view only lists
its edits. To prepare them, ask the conversation that owns them, or prepare the
whole project in Contribute, the cross-chat project overview. Current code
establishes what needs preparation; chat diffs are provenance, not a second
source tree.

The landing view is a searchable project index, without global mutation controls. Each project shows
local/private/public work and its last-known shared-version relationship.
Selecting a project keeps those facts and scoped controls visible, with its
questions, ready batch, incoming requests, progress and history underneath.
A contribution opens within that project; Back and Forward preserve the same
project and contribution. No separate Reviews room or second ledger exists.

Main controls must not disappear into catch-all overflow menus. Simplicity
means fewer steps and clearer information, not smaller type or hidden project
position. Agent work progresses in place; only actual questions need the owner.

## Capabilities and Constraints

- Public GitHub actions always retain an exact owner approval checkpoint.
- One approval may cover several pull requests, but it must enumerate every
  exact public action. New work is prepared as independent pull requests against
  the default branch, never as a stack. Contribute no longer sends a stack
  (retired on 2026-12-29): one sent before then is ordinary history, and one
  prepared but never sent says it has to be prepared again as its own pull
  request and can be discarded.
- An all-clear review belongs to the exact reviewed version and becomes stale when that version changes.
- Existing local and private work must be preserved during reconciliation.
- Project status can establish source relationships, but it cannot always infer whether local differences are reusable, personal, or already covered. The UI must distinguish clear preparation candidates from work that needs sorting.
- The same workflow should extend beyond Möbius-owned projects as project adapters grow.
- Chat keeps only decisions and attention above the composer; healthy public and settled work belongs in Contribute.
- Deterministic status refresh, accepted-work recognition, duplicate detection, and lost-response reconciliation run automatically; they never summon an agent merely to repeat the ledger.
- One changed-work conversation owns the remaining private judgment. Repeated actions reuse it until the represented source or contribution head changes.
- The normal personal-GitHub publication opens reviewed pull requests ready for
  review. Draft is an intentional exception, not a mandatory extra stage: the
  owner who works draft-first sets it once in Settings (New pull requests start
  as) or picks it for a single send from the arrow on the button.
- Publication never implies merge. Queueing or merging is a later, separate,
  exact approval against the current public head.
- Source chats remain the durable home of their work. Background workers may
  contribute evidence or independent edits, but they never become the owner-facing source.

### Selected-PR run contract

Keep the local and GitHub overview and the prepare loop; extend that project
workspace rather than introducing a replacement Reviews room. Updates belong
to Möbius Settings (platform) and the App Store (apps); Contribute reports
them and links there instead of running a second updater. PR body, checks,
labels, reviewers/comments and source conversation are deliberate detail.

Review-only, legacy pinned conditional merge and explicit named-PR
review/fix/merge are distinct scopes. Takeover is bounded to server-frozen PR
files and independently reviewed successor heads, never arbitrary changed
versions, comments or force-push. Editable prompts, private
autopilot and model/effort resolve into a frozen pre-consent snapshot; execution
rejects drift and cannot rewrite mandatory safety instructions. Old grants do
not inherit autopilot or broader scope.

New review/fix/merge runs have no repair-round budget. Previously frozen finite
selections retain their limit rather than silently expanding an accepted run.
Stop, clarification, exact scope, independent review and required checks still
control continuation.

One owning chat, durable programmatic independent reviewers, dedicated repair
checkout and public receipts carry the actual review—not a preview proposal or
an all-clear inferred from green checks. Paused work has a name and remaining
steps; queued is not merged. Read-only receipt observation never revives Stop.
Core Settings GitHub workflows work without this optional app, through the same
platform owner and grant mechanisms, not a second queue.

## Brand Commitments

Quiet, inviting, high-level, concise, and icon-led. Show the next meaningful action before technical detail.

## Evidence on Hand

Live local project status, private contribution records and stored diffs, and connected GitHub review state.

## Product Principles

1. Lead with the next action.
2. Never overstate certainty.
3. Lead with project position; group the same review run by decision within the selected scope.
4. Make detail and diffs immediate once an item is selected.
5. Keep one deliberate owner checkpoint for public actions.
6. Let the source chat start and complete its work, and Contribute project the
   project-scoped run without inventing a second workflow.
7. Automate facts; reserve agent work for intent, grouping, review, and repair.
8. Completed intent disappears; failures continue automatically unless a real
   owner or account decision is required.

## Accessibility & Inclusion

Keyboard-accessible controls, state labels that do not depend on color, readable contrast, practical touch targets, and an adaptive list-to-detail flow on small screens.

## Minimal daily workflow (owner direction, 2026-10-02)

Use a linked project repository, real status refresh, a prepare launch panel, prepared work in its own Prepared PRs tab, its Send bar above the tabs, compact PR authors/labels/check counts and person assignment. Agent launch offers private review with optional review-only autopilot, or scoped review/fix/merge with automatic continuation; model and effort belong to that launch. Settings contains one grouped prompt editor, not a second automation or model console. Project work and History retain meaningful current/past work (a new full merge cycle is a Prepare option offered with merge rights); hiding archived proposals never deletes their records. Version/scope/prompt freezing stays mandatory underneath but does not require routine disclosures or duplicate decisions. Read-only guards remain intentional. New explicitly approved draft takeover reviews and fixes while draft, then marks ready only after fresh independent review and checks. Old grants retain their draft boundary.

## Repository lists load in the background (2026-11-13)

A repository's PRs no longer wait for a click. Each repository's first page of open PRs is saved (per GitHub account, without the text of reviews, at most thirty repositories) and opens at once next time; the app brings them up to date once the desk's own list has answered, by tier, reading only the PRs that moved. **Always:** the platform's repository (pinned by default) and any repository the owner turns **Auto-sync** on: asked at every open and then every ten seconds whether anything moved (free while nothing did), re-reading only the PRs that changed, taking in the ones that came and dropping the ones that closed. **Active:** repositories where the owner has an open or saved PR, a review request, an agent review or Respond conversation at work, or that they opened in the last seven days: read after the pinned ones. **Quiet:** everything else: read last, after one combined count tells which have no open PRs so they show their empty list at once. Every rule of the sync budget holds: nothing while the frame is hidden, nothing automatic once the account has fewer than 1,000 points, the cooldown between automatic passes; the owner's Sync still reads. A repository with no saved list shows titles first and the details behind them, read in parallel groups of ten.

## A prepared PR opens in its own tab (2026-11-23)

Opening a row in Prepared PRs shows that PR as the tab's own page, under the send bar and the tab strip, instead of a panel above them that stayed on top whichever tab was shown. The page has clear sections (title, facts, the source chats, what waits on the owner, then the description in sections), a Back link as its one way out, and the same send bar above it, so the decision is never below the text. The text renderer behind it is shared, so PR descriptions, comments and review findings elsewhere get the same readable headings and line length.

## GitHub alignment and live versions (2026-10-03)

The PR list and detail follow GitHub's own presentation
(state icons, colored labels, "#123 · author opened …", ✓ n/m checks). A run is
bound to each PR's exact head and to the target branch's live tip at the moment
of consent; GitHub's PR comparison base is not used for that binding. At Start
the selected PRs are re-read: unchanged code follows a moved target branch,
while changed code or draft state requires the owner to look again. The
upstream position states incoming files (or commits behind), the same units as
local work. Default review, fix and merge prompts are short, readable guidance
that widens review scope and fixes causes; mechanics and authority stay in the
fixed run brief and mandatory instructions.

## Plain words (owner direction, 2026-10-26)

Every control says what it does for someone who has never used Contribute:
"Make PRs from local changes" rather than "Prepare changes", **Sync with GitHub** with
its last time written beside it rather than a silent refresh icon, "Mark ready for review" for
an own draft, and labelled **Request review** (on your own PRs; **Assign** on the others) and **Actions ▾** buttons on PR rows. An
action shows feedback when used. Sync with GitHub asks GitHub read-only whether a
repository moved past the compared commit; a quiet project reads "Up to date at
the last check" until a fresh check says more. The agent review window states
its steps, what GitHub will see and which model runs it before anything starts.
A project opens straight on its tabs, with no status row above them: All PRs, Prepared PRs (while there are some), Review requests (only the requests that are your move), Agent runs and Local changes (while files differ); blockers and feedback across projects live in the Needs you destination; the projects list tags Platform and App projects, says what waits on
the owner, leads with the repositories the owner works with (what is going on, then those contributed to before, latest first) and folds the other installed ones into Other repositories.

## Act where you are looking (owner direction, 2026-11-04)

- **Actions ▾** (it was Agent ▾) holds what the owner can do and what an agent
  can do for a PR. A **You** group comes first: **Open for review** on a draft
  this app sent, and **Merge** where the platform can merge for the owner (the
  menu offers it only when the platform advertises it). The **Agent** group keeps
  the four agent jobs. The best next step is first and highlighted; a choice that
  cannot run stays in place, dimmed, with its reason. A batch selection offers
  only agent jobs.
- Each of the owner's own actions ends in a **confirm sheet**: it states what
  happens, what GitHub shows right now (approval, checks, conflicts, what the
  owner's own agent review said about this exact version) and what Contribute
  cannot undo. Cancel is its one way out, beside the action's own button (the
  Review and Respond to feedback windows work the same way); a finished action
  swaps both for Done. Merge asks how it lands only when the repository
  allows more than one way, merges exactly the version shown, and is never
  repeated after an unconfirmed answer. **Only a decoded receipt for the action
  is a success and only a decoded refusal (a 4xx whose body can be read) is a plain
  failure.** A lost connection, a server error, an answer that cannot be read
  (whatever its status) or the wrong receipt may have reached GitHub, so the sheet reads that as unconfirmed: it has the view read
  GitHub again first, and its button stays off, so another attempt can only
  start from that fresh read. This holds for Merge, Open for review and Post to
  GitHub alike.
- **Where Möbius confirms the owner's taps on its own sheet** (it advertises
  `owner_confirm`), that sheet is the one confirm: Merge and the five status changes
  are one tap on the action and one tap on Möbius's sheet, which names what happens
  in Möbius's own words and cannot be pressed by the app or an agent. Merge lands the
  way the repository prefers, and **Merge options…** (a second, smaller choice on the
  Merge row, only where it allows more than one way) chooses first. Request review also chooses first, on the app's own sheet (whom to ask),
  and Möbius's sheet then confirms exactly that. Submitting or discarding a verdict, pushing or discarding a
  fix, and Post get that sheet as a new confirm. Until the owner has confirmed on it, the
  app's own sheet only says it is waiting for that. A cancel sends nothing. A Möbius
  without it keeps the sheets above.
- **Two paths, until platform enforcement ships.** The path without Möbius's sheet (the
  app's own confirm sheets, and Post off) exists only until the platform enforces owner
  confirmation and that has been adopted; then it is removed and the app requires
  `owner_confirm`. Until then the manifest declaration `"owner_confirm": true` is the
  opt-in switch: the platform enforces owner confirmation only for apps that declare it,
  and this app does.
- **Open as draft / Open for review** is one split button on the prepared-PR
  card; the arrow offers the other stage for that send. The stage is part of the
  exact approval: the in-app confirmation or the regular owner-only question
  block in chat names the stage before anything is sent.
- **Whose turn it is** is the PR machine's decision (see below), never the
  review's saved word alone (needs_you says what the review *found*). After
  Request changes the PR waits on its author and the row reads **Waiting on
  <author>**; when they push new commits after any review of yours it reads
  **New commits · review again**. A finding on the owner's own PR stays theirs
  until they fix it or set it aside.
- **The Review tab answers instead of asking for a conversation.** A finished
  review that found problems offers **Fix these findings** (Respond to feedback with
  the saved findings ticked), **Set aside…** (one reason, for this review only: a later
  review of the same version is judged afresh; kept in Contribute, nothing posted, with Undo), **Review again** and **Ask the
  reviewer something** as a plain button. "Answer in review conversation" is
  only for a conversation that really asked something, and "Stop review" only
  while work is in progress.
- **A point that can be fixed more than one way is yours to choose.** The Respond window's
  **If there are several fixes** is **Ask me** (default) or **Agent decides**. With the first the agent fixes what is clear, then the Review tab shows **Waiting
  for your choices**: each question with its options (its own pick first, marked Recommended, with
  what changes for people, its size and its risk), **Something else…** and **Don't change it**.
  **Continue with my choices** is on once every question has an answer, **Let the agent choose
  the rest** leaves the others to it, and the same conversation then finishes and saves a normal
  answer whose decided points wear a small **Your choice** note. Needs you reads **Your choice ·
  N points**. A followed PR that the agent hands back with questions asks them the same way.
- **A saved Respond to feedback answer comes first on the Review tab**: each point and
  how it ended, the replies word for word, the new description, the commits and changed
  files, the tests, and what Post will do in order, with **Post**, **Reply in chat** and
  **Discard**. Post has Möbius's own sheet confirm the press, saves the owner's approval for
  exactly that answer and tells the chat to run one checked command; nothing is pushed or posted before it. **Post is off until
  Möbius can confirm it was the owner who pressed it** (an approval the agent could have
  written itself proves nothing): the Respond window says so before it starts, the button is
  disabled with that reason on the card, and the answer, **Copy replies** (every reply with the
  thread it answers), Reply in chat and Discard keep working. The PR reads **Draft
  to send** while the answer waits, **Sending** while it posts and **Not confirmed** if it
  stops part-way, or if no step went out for 3 minutes (the card then says **Posting stopped**;
  a retry skips what already went out, and a reply that may have gone out
  is only looked for, never sent again). **Discard** is there beside **Try again**. It asks
  first when a step already went out (that stays on GitHub), when a reply was being sent and
  may be on GitHub already, or when the app itself took the post as stopped after 3 minutes
  (the chat may still be sending one step); it says that Discard drops only what was not sent
  yet and takes the answer off the pull request in Contribute, which then reads as it would
  with no answer. A stop the chat reported with no step recorded as sent is discarded at
  once. A discarded answer is not posted again by Try again, and a chat that is still posting
  reads the decision before each step and before each reply and stops there: a step or reply
  it is already sending may still arrive, and the next one is not started. Right after Post
  the card says
  **Sent to the chat** with a spinner, and **Send again** appears only if the chat has not
  started after 30 seconds (at once if the message to the chat failed). After those 30 seconds
  **Take back Post** also works: it removes the approval so the answer is ready again, and
  nothing is posted. When the PR moves after the
  answer, the card says it is out of date and offers **Respond again** or **Discard**, and
  while the chat waits on a card of its own, Post says why it is off.
  **Respond again** names the agent the PR's conversation keeps (model and effort; a second
  pass builds on the first, so there is no picker), and once it starts the page says
  that an agent is answering at once, with the old answer's Post held back, instead of after
  the next read.
- **Agent runs** (side menu) lists the reviews the owner started and the work an agent
  prepared, by project, in tabs: **Prepared work** (only while there is any), **Running** and
  **Finished**. What waits on the owner is in Needs you and is not repeated here; every other
  run that ended is in Finished, and a PR GitHub did not answer for stands above the list. It opens on the first tab with rows, and a review
  row opens its PR on its Review tab. Every PR is read live, in batches of
  25, when the list changes and again on every Sync with GitHub, so a closed PR is
  history, a pushed PR comes back as new commits (after a clear or approved review
  too, though on the owner's own PR it is only an older version), a stale finding
  is never counted as waiting on the owner, and a PR GitHub did not return reads
  **Couldn’t read** with Try again instead of being classified from older saved
  data. When the platform's list of review runs is cut, the page says so and offers the older
  reviews. The rail shows how many agents are running; a review that waits on the owner counts
  in Needs you, and so does a project's agent run that stopped, failed, asked a question or
  never started (a stopped, failed or unsent one can be dismissed when nothing more is wanted of it).

## Nothing waits for ever (owner direction, 2026-11-18)

Where a contribution stands is one state machine with written tables, not a status word that
several writers each set in their own way. It enforces these rules in plain words:

- **No state without an exit.** Every state that is not an end has a way out and says whose move
  it is: yours, GitHub's, the platform's or an agent's. A state nobody can leave is a defect: a run
  that stopped or failed, for example, ends when the owner dismisses it or starts the work again.
- **Nothing waits on a machine without a deadline.** A send nobody confirmed, a post that stopped,
  an approved answer whose chat never started and a project run whose start was never confirmed each
  have a time after which they move on and say so: they ask the owner or read as stopped, and never
  read as "working" for ever. The platform keeps the same rule for a review that stalls.
- **"Merged" means on the default branch.** A merge into another branch is not announced as shipped.
  It waits to see whether that branch lands, and if it never does the owner is asked what to do.
  A PR closed without merging is watched for 30 days in case it is reopened.
- **An update never hides a public PR.** Dropping an update drops only the update: the PR stays
  listed and followed. An update whose PR merged or closed first is never sent; it says so, stays in
  Needs you, and asks what to do with the changes (the merge already covers them, keep them as new work,
  or drop them). A merge that never reached the default branch stays there too, until it is landed again.
- **One notice per event.** A merge, a close, a reopen and an update that could not go out are each
  told once, and a stranded update gets one reminder after a week, not one every week. A merge into
  the default branch or a close that the owner made in the app is told once by the background job,
  never twice.

The machine writes the status itself only once the owner switches that on; until then it runs beside
the older logic and only takes notes. The rules that need no status word (deadlines on a post and a
run, one Needs you count, the attention rules) hold either way.

## The PR machine: one decision for every screen and the server (owner direction, 2026-11-04)

`pr-machine.js` decides, for one PR, where it stands for you and what may happen
next: `decide(facts)` returns the state, whose turn it is, the row label, the
headline under the title, the one highlighted action, and every action with
`enabled` and its plain reason. `pr-facts.js` builds the facts from GitHub's PR
read (including each person's review *with the version it was of*, and your own
latest review, so reviews made on GitHub itself count) plus Contribute's own runs.
`pr-standing.js` turns a decision into a row's frame, its words and, when something is wrong, its badge. Every screen (PR
rows, desk rows, the PR page, its Actions menu, the Review tab's buttons, PR
reviews) renders that decision; none works it out again. The platform runs the
same table (`contribution_pr_machine.py`) before every effect it performs, and both
are held to the same cases: `test/pr-machine.cases.json` is kept byte-identical in
both repositories.

**Two roles.** *Author*: you wrote the PR (or an agent of yours opened it). *Reviewer*:
someone else wrote it.

**Rules the machine enforces** (each is an invariant in `test/pr-machine.test.mjs`,
checked over every case and every combination of the facts that matter):

1. An author never gets a public review action. An agent's check of your PR is private.
2. A PR is *ready to merge* with an approval of this exact version by someone other than the author (a bot
   never counts), no change request still standing (even on an older version), checks
   that pass or do not exist, no conflicts, nothing unconfirmed on its way to GitHub
   (a new commit does not settle it: it holds until reconciled, while a draft goes
   stale with its version), no agent job running, and no review GitHub itself still
   requires (a branch rule: "GitHub still needs a review"). GitHub asking for no review
   is not an approval. Ready to merge
   words the PR's standing and, on your own PR, its highlighted next step. Someone else's PR that you
   reviewed and that is approved at this version has no next step: its headline ends "Landing it is up
   to them", nothing waits on you, it is not a Needs you row, and Merge stays in the Actions menu
   (new commits still bring it back for Review again). Ready to merge does not switch your own Merge off
   (owner direction, 2026-11-09: skip the formalities), and GitHub's merge rules still refuse what cannot
   land. The agent's own unattended merge has no tap behind it, so the platform still asks the full
   rule before it merges. The Merge sheet names who approved and who still holds a change request. An approval
   of an older commit still counts when the PR's own added and removed lines are the same:
   the fact readers compare each version with the base's current tip (`same-work.js` and
   `carried-approvals.js` in the app, `contribution_same_work.py` in the platform, held to
   `test/same-work.cases.json`) and mark the approval `sameWork`. A comparison that cannot say
   (cut off at 300 files, unreadable, a changed file with no lines) leaves it old; a file
   with no lines is compared by its content id. Known limit: hunk positions and context are
   ignored (they move whenever the base does), so a line moved elsewhere in its file still
   compares as the same, and so does a change only to a file's final newline. Only open PRs in repositories the
   viewer can write to are compared.
3. Only new commits bring their PR back for re-review; a reply or a thank-you never does.
   That includes a clean private review of their PR: at its own version it reads as done
   (nothing to send, nothing to set aside); once they push, the PR is back to re-review.
   Your own PR is never nagged about an older clean check.
   GitHub drops a review request once its reviewer reviews, so a request listed again beside your
   review of this version means the author asked you again: it is your turn, whatever your review
   said, and the PR reads *Asked to review again* (a draft stays its author's).
   A reviewer who only commented has not approved. With a change request still standing, GitHub lifts it
   only on their approval or a dismissal, so the PR reads *Looked again · not approved*; with none, it
   reads *Commented · not approved*. Either way the next step is Ask for approval, one note on the PR
   naming only them, and it can be sent while their comment still waits for your answer.
   Both Ask actions open a checklist of everyone who reviewed or commented, except those who already
   approved this version, with the people each ask is meant for ticked (owner direction, 2026-11-09).
   The note says what is true of each person it names: commented on this version, a change request of
   an earlier version, an approval of an earlier version. It must fit the platform's 1,000 characters,
   and typed-in names are not offered. A review that
   only comments, with words in it, is feedback to answer like a comment in the PR's conversation: it
   reads *Feedback to answer* until you reply (a reply, or the Ask for approval note, answers it).
4. One agent job per PR at a time. A job that stalled holds nothing. A Respond to
   feedback conversation counts as the PR's job for as long as it can still move.
5. Take over is for maintainers only, and needs a reason.
6. Unknown stays unknown: missing checks are never green, and a PR that could not be
   read enables nothing that depends on it. That includes a list of reviews GitHub
   says goes on past the first page (30 writers): an opinion on the next page could
   be a change request, so the PR reads as not read.
7. Four things stop an action of yours, and each action is stopped by the ones that apply to
   it: the PR cannot be read, it is closed or merged, an agent is already working on it, or
   something sent to GitHub is not confirmed (and a draft that deals with the findings owns
   them until you send it or throw it away). The Ask actions stop only for the first two, and
   for a list of people that was not read whole; Open for review, Back to draft and Close are
   not stopped by an unconfirmed send; only the agent's jobs wait for a draft that owns the findings.
   Merge alone is also stopped while GitHub's merge queue already holds the PR: it reads *In merge
   queue*, waits on GitHub, and a repository whose branch has a queue offers no choice of how to land.
   Nothing else dims one: Respond to feedback, Review, Finish it, Merge, Close, Open for review and Back
   to draft stay on whatever the reviews say (Open for review on an open PR, or Back to draft on
   a draft, is a confirmed no-op). The Actions menu leaves out a row that would change nothing: it
   lists Open for review only on a draft, Back to draft only on an open PR, and an Ask only once
   there is someone to ask. An action that needs a thing waits for it: Send, Check
   GitHub and Discard for a draft, Ask for re-review and Ask for approval for someone to ask,
   Set aside for a result, Answer the agent for a question. Request review waits for nothing: it asks
   anyone, whether or not they reviewed before.

**Asking someone is not assigning them.** *Request review* is GitHub's review request: the PR page has a
labelled button of its own beside Actions (a plain button; it steps aside once GitHub holds a review request, and
Actions then offers *Request another review*), and a sheet offers the repository's people (not you, a bot, someone
who already approved this version, or someone already asked). *Assign* makes a person responsible for the PR and
asks nobody for a review, so its person icon stays Assign's alone. Ask for re-review is the same GitHub request
for people who reviewed before, and stays in the Actions menu. The Review tab lists *Reviews*, one
row each: who reviewed or was asked, when ("Requested again" after an earlier review of theirs), and where it stands now in words
(Waiting, Waiting for another review, Approved, Changes requested, Commented, Dismissed). An approval that does not count towards the
merge never reads Approved: it says *Approved an older version*, or *Approved, does not count* for a bot or someone without write access.
A team that was asked is listed as *A team*, because GitHub does not tell this app its name. Pressing a row opens what that person wrote.
When GitHub answers from an older copy of the PR than the one on screen, the tab asks twice more and then says that it could not read who reviewed.
An assignee is never listed there. On the PR list the Request review button sits where Assign was on your own PRs (an assignee stays visible beside it), and ticking several PRs adds Request review to the tray: one sheet, one list of people, and each PR gets its own request that leaves out its author and whoever approved that version. A PR that fails says why; the others are still asked, and a retry asks only the PR that is left.

**Who acts.** Pushing code, merging and changing a PR's status (ready, draft, closed)
always wait for your own tap. A review verdict waits for your tap ("Draft for me"),
unless you chose "Agent posts" for that review.

**Several PRs, one chat.** Ticking two or more PRs offers **Review, fix and merge**: a small window asks how far the
agent may go alone (Ask each time, Ask to merge, Merge alone), then opens a new chat with a message for you to send.
Your Send is the permission, for the PRs and actions the message names, through Möbius's existing chat approvals;
Contribute starts, pushes and merges nothing itself. A PR somebody else wrote always asks before its merge, and one
you may not take over is only reviewed.

**Agent jobs.** Your PR: Check my PR (private) · Respond to feedback (every point ends
fixed with its commit, not valid with the reason and an @mention, or out of scope; it
never reviews again, and its result waits in the PR's Review tab until you press Post,
which pushes the fixes, posts every reply, updates the description and asks for the
re-review) · Finish it for me (stops before each push for your approval; only on a Möbius that
cannot follow a PR after it was sent, see Following below). Their PR:
Review, which reads Re-review once you reviewed it and opens on "Draft for me" where this
Möbius can post a review and propose its verdict (otherwise the private check), with an
optional "Merge after I approve" switch that stays drawn, off and dimmed, with its reason
where it cannot be turned on · Take over, set apart, maintainers only, with a reason. Your own
actions: Open for review, Back to draft, Request review, Ask for re-review, Ask for approval, Merge and Close, each
behind a confirm sheet (Möbius's own, where it offers one) and each shown only where this Möbius can do it.

**Following (owner direction, 2026-11-12).** A PR that Contribute sent can be *followed*: an agent answers
requested changes, failing checks and comments from project members until the owner pauses it or the PR is merged
or closed. It never merges and never opens a draft for review. The Settings switch **Agent answers reviews and checks on my PRs** is still the
default for newly sent PRs; where Möbius advertises `follow_after_send`, the Agent group of Actions also has
**Follow this PR** for an open PR of the owner's that has a Contribute record (not a stack member), and that row
replaces **Finish it for me** in the menu. A stopped Finish it for me job still starts again from the next-step
button, and a Möbius without the capability keeps the menu as it was. The row opens one window: two ways to publish
a fix, **Ask me before each push** (the default, where Möbius advertises `follow_ask_mode`: the agent prepares the
fix and it reaches GitHub only on the owner's existing **Update PR** press) and **Push on its own**, the facts of
what the agent may do, and one button. Starting to follow and changing the way it pushes are confirmed on Möbius's
own sheet; Pause and Resume are not, because they only use a permission the owner already gave. A followed PR's
row reads **Following** with how it pushes (or Paused), the same window then offers the other way, Pause or Resume,
and the PR page shows one quiet **Following** line under its facts with what the agent last did and Pause or Resume.

**States.** Shared: Merged · Closed · Couldn’t read · In merge queue · Not confirmed · Sending · Draft to
send · Agent working · Agent asks you · Agent did not finish. Your PR: Draft · Ready to open ·
Findings · Checks or conflicts · Feedback to answer · Fixes pushed · Looked again,
not approved · Commented, not approved · Approval is old · Waiting on reviewers (reads *No reviewer* while GitHub holds no review request: an assignee is not one) · Approved (checks pending or unknown) · Ready to merge. Their
PR: Draft · To review · Review ready · Waiting on the author · New commits · review
again · Asked to review again · Reviewed · Kept private · Ready to merge. Rows and the PR page word two of them as what is asked of the
owner: To review reads *Waiting for your review*, and a review that did not end reads *Review not finished*. Work an agent prepared that
is not on GitHub yet has its own words: *Ready to send* · *Needs a private review* · *Needs fixes* · *Not sent* (owner's choice, 2026-12-25).
