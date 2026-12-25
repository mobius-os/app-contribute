---
name: Contribute
description: A continuous project workspace with a PR-first inventory, inline decisions, and exact review actions.
colors:
  accent: "var(--accent)"
  action: "var(--accent-hover, var(--accent))"
  accent-foreground: "var(--accent-fg)"
  accent-muted: "var(--accent-dim)"
  background: "var(--bg)"
  surface: "var(--surface)"
  surface-muted: "var(--surface-2, var(--surface))"
  text: "var(--text)"
  text-muted: "var(--muted)"
  border: "var(--border)"
  success: "var(--green)"
  caution: "#cf9526"
  danger: "var(--danger)"
typography:
  title:
    fontFamily: "var(--font)"
    fontSize: "28px"
    fontWeight: 680
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  section:
    fontFamily: "var(--font)"
    fontSize: "22px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  body:
    fontFamily: "var(--font)"
    fontSize: "16px"
    lineHeight: 1.6
  meta:
    fontFamily: "var(--font)"
    fontSize: "14px"
    fontWeight: 600
  mono:
    fontFamily: "var(--mono, var(--font))"
    fontSize: "14px"
    lineHeight: 1.6
rounded:
  pill: "6px"
  field: "8px"
  control: "10px"
  panel: "12px"
  round: "999px"
spacing:
  micro: "4px"
  compact: "8px"
  control: "10px"
  group: "12px"
  row: "18px"
  phone: "20px"
  panel: "24px"
  section: "32px"
  desktop-gutter: "40px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.accent-foreground}"
    typography: "{typography.meta}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.meta}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
    height: "44px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.text-muted}"
    typography: "{typography.meta}"
    padding: "8px"
    height: "44px"
  directory-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "8px 12px"
    height: "44px"
  compact-position:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    padding: "4px 0"
  work-state:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-muted}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "3px 8px"
  pr-action-toolbar:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    padding: "6px 0"
  pr-row:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    padding: "12px 6px"
  prompt-editor:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "12px"
  inline-confirmation:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "18px"
---

# Design System: Contribute

## Overview

**Creative North Star: "The Continuous Project Desk"**

Contribute is one calm project workspace, not a separate agent dashboard or Reviews room. A project page opens on its tabs; the open pull-request list becomes the principal working surface. What waits on the owner across projects lives in the Needs you destination, not on the project page. Every control names its result in plain words ("Make PRs from local changes", "Sync with GitHub", "Open for review"); none is an unlabeled icon. Titles, authors, labels, check counts and assignment are scannable before detail is opened. The Send and Mark ready bars sit above the tabs, one per job: **All PRs** (the default), **Prepared PRs** (private PRs waiting for you; one row each, counted by rows, shown only while there are some; a row opens that PR's page inside the tab), **Review requests** and **Agent runs** (the project's agent runs, the reviews you started and finished work). Saved public work the live list cannot show stays on All PRs. Old work is never restarted merely by opening it.

Selection belongs to the list: native checkboxes change a stable, in-flow action toolbar. An agent handoff is a choice in the **Actions ▾** menu that opens the review window for exact confirmation; it is not a direct action on selection. Details open inside the row, with a reserved scrolling body below stable actions and tabs. Settings is flat: Review, Fix and Merge guidance share a tabbed editor, with account management first. Model and effort are chosen per launch. Version, consent and safety checks remain implementation contracts, not routine settings content. The Möbius shell owns theme colors, typography, and icons.

**Key Characteristics:**
- One continuous project workspace with three tabs (All PRs, Review requests, Agent runs); no persistent split pane or second review room.
- Immediate PR inventory; what differs from GitHub lives in the Local changes tab, and the project screen carries no status row.
- Separate PR selection, detail, assignment, and agent action, each a labelled control.
- An Actions ▾ choice, then a review window (agent jobs) or a confirm sheet (your own Merge and Open for review) with exact confirmation before anything starts.
- Stable row detail actions and tabs above a bounded, scrolling context region.
- Named paused work and saved history remain reachable below current work.

## Colors

The palette is semantic and theme-responsive. Accent identifies actions, selection, links, and active controls. Neutral borders and surfaces separate rows and temporary in-flow tasks. Success, caution, and danger reinforce written outcomes; checks and agent state are never conveyed by hue alone.

**The Inherited Theme Rule.** Use shell semantic color and font variables in light and dark modes. Do not pin a purple hex, manufacture a tonal ramp, or introduce an app-owned theme.

**The Written State Rule.** Text such as “✓ 18/18”, “2 failing”, “Conflict” and “Prepared · not shared” carries meaning independently of color. Passing checks are not a review verdict.

**The Badge Rule.** Badges are for exceptions (owner's choice, 2026-12-24). One small red badge says what is wrong: a conflict, failing checks (with their number), an agent that stopped, a send GitHub did not confirm, a PR that could not be read. A PR's status is no badge but has a soft fill behind its words (owner's choice, 2026-12-25), so it is found at a glance: neutral while it waits, the accent when the move is the owner's, green when it is good, and never red, which stays for what is wrong. The fill reaches into the gaps beside the words, so they stand where plain words would and the row keeps its height; a middle dot parts the status from the labels. Everything else ordinary is plain words: a PR's GitHub labels (muted words, "area: " dropped) and the PR page's state (Open, Draft, Merged, Closed, as a word beside GitHub's icon). A row carries one badge at most. PR state icons follow GitHub: open green, draft grey, merged purple, closed red.

**The No Side Stripe Rule.** No box, quote or note has a coloured left border (owner's choice, 2026-12-24). A quoted text is set in and muted; a box that needs its edge has the same hairline on all four sides.

## Typography

Use the inherited shell font and monospace stack. There are four sizes: 28px titles, 22px section headings, 16px body and row titles, and 14px for metadata, controls, chips and tags. A phone (680px and below) takes the compact set instead, the owner's choice on 2026-11-11: 22px titles, 20px section headings, 15px body and row titles, 13px metadata and controls, and 12px chips, tags and counts (`--co-text-chip`). A mouse takes the desktop set instead (The Compact Desktop Rule below): 26px titles (22px in a pane under 681px, where the phone's title stays), 20px section headings, 14px body and row titles, 13px metadata and controls, 12px chips, tags and counts. Text you type is 16px on every touch screen (`--co-text-entry`), because an iPhone zooms the page on a smaller field; with a mouse it is 14px. A PR's description on a phone is 13px text and 12px code (`--co-text-reading`, `--co-text-code`, the owner's choice on 2026-11-06), and nothing else may use those two. The header's Sync is the word with the time of the last sync under it, in 12px (`--co-text-fine`, the owner's choice on 2026-11-20), and nothing else may use that size. Long titles, labels, versions, and paths wrap rather than forcing the viewport wider.

**The Compact Desktop Rule.** Möbius's own desktop reads at 90% of its phone size from 1024px wide (whole pixels, built into the shell's stylesheets) and deliberately leaves an app's frame at its own size, so Contribute takes that step down itself (the owner's choice, 2026-12-03, after the shell's density change made the app read about 14% larger than the shell's own text). Under `(hover: hover) and (pointer: fine)` the token sheet takes the mouse set: 14px body, 13px metadata, 12px chips, 20px and 26px headings, 14px typing text, icons at 0.9 and controls drawn 40px tall and tapped 40px tall (a mouse needs no more). The signal is the input and never a width, because a frame knows its pane and not the window. It comes after the phone set, so in a pane under 681px a mouse still takes the mouse set's text, control and tap values, except the title, which stays the phone's 22px (26px is a desktop-layout size). A block after the phone block in `workspace-theme.js`, for a mouse at 681px and wider only, takes about a tenth out of the air in the lists (a PR row is about a tenth shorter; `row-gap`, never `gap`, so the phone's side-by-side gaps stay); its values are 90% of the desktop layout's, so below 681px the phone layout's own tighter air stays and a narrow pane with a mouse is never roomier than the phone set. Never use `zoom` or `transform: scale()` on the app for this: the shell dropped its own root zoom because it painted fractional sizes. A touch screen is unchanged, and so is the phone set. The shell steps down from 1024px wide whatever the input, and the input is only a stand-in for that: a touch screen 1024px or wider (an iPad in landscape) keeps the old, larger sizes, and a mouse window under 1024px reads about a tenth smaller than the shell.

**The Compact Phone Rule.** A phone shows more by being one step smaller everywhere, never by shrinking one crowded line to make it fit: the sizes change only as the phone set of the token sheet, so every screen moves together. The floor is 12px, and only chips, tags, counts and code go that low. Icons are drawn an eighth smaller (`--co-icon-scale`), rows take less air, and controls are drawn 38px tall. Smaller to look at is never harder to use: every control still takes a 44px tap: a box `--co-tap-height` tall, centred on the control (an icon button is 44px wide too), reaches 3px past its drawn edge (`--co-tap-reach`), and whatever holds controls keeps twice that between them, so two tap boxes meet and never cross and no control's drawn face is another's tap. A browser test taps every edge to prove it (`runTapBoxChecks`). Prompt tabs are 48px tall. This replaces the earlier Readable Floor Rule (nothing under 14px on a phone), which matched the platform defaults but showed three PRs on a first screen that now shows five.

## Layout

- **Project directory:** Search and factual All / With local changes / Behind GitHub filters narrow actual local and shared project conditions. Each project carries a Platform or App tag and says what waits on the owner ("8 PRs wait for your review. 2 things need you."). The list leads with **Worked with** (a counted heading): repositories with something going on, then those the owner contributed to before, latest first, each with a quiet "Last activity" line. Finished work never makes a repository "nothing to do". A repository that lives only on GitHub counts as worked with exactly like an installed one when the owner worked in it. The installed repositories the owner has never worked with fold into one collapsed **Other repositories** group that a search opens, and the GitHub-only ones never worked in into **On GitHub, not installed here**. "Worked with" is what the ledger and the agent runs record, however long ago; opening a repository or adding it does not count. A row whose line is about a GitHub update, a conflict or a missing comparison ends in a quiet link to the one place that deals with it (**Open Settings** for Möbius, **Open App Store** for an app), lined up under the row's text and never inside its button. A remembered GitHub repository is not treated as an installed local project.
- **Selected project:** A continuous workspace contains the Send and Mark ready bars, then the tabs. When there are local changes the **Local changes** tab (with its file count) holds the plain-language summary, **Make PRs from local changes** and the edited files. The project screen carries no status row about local changes or GitHub: an update from GitHub that is waiting, or conflicts with local changes, is flagged on the project's row on the Repositories list. Contribute starts no update of its own, because Settings → Updates applies them for Möbius and the App Store for apps.
- **PR inventory:** Laid out like GitHub's PR list: search and a **Show** menu (all, unassigned, assigned, opened by me) above one bordered list box. The Review requests tab shows the same list narrowed to PRs that ask for the owner's review; the list stays one mounted component across tabs, so its pages, runs and selection survive a switch. The box header shows select-all and “N open”; Assign and Actions ▾ appear there only once PRs are selected. Each row has a native checkbox, the GitHub state icon, and two lines (owner's choice, 2026-12-24): the title, then one line of facts “#123 · author · 2 days ago · ✓ 18/18 · +a −d”, the status with its soft fill and the labels (a check mark for passing, a yellow dot while checks run, an × for failing; additions green, deletions red). What is wrong is a badge at the row's end. The whole row opens the PR; the checkbox and the buttons on it stay their own (The Whole Row Rule). A draft is told by its icon alone: no Draft word (owner's choice, 2026-11-12). A filter above the list whose count is zero stays pressable but steps back, so the ones with PRs stand out. Comments, then the quiet text actions **Assign** (or the assignee avatars) and **Actions ▾** sit on the right; they brighten when the row is in use. Check counts treat skipped and neutral runs as passing, as GitHub does.
- **Selection and confirmation:** Selection only changes selection. Choosing a job in Actions ▾ opens the review window, a modal dialog with protected focus. A review asks first who sees the result (**Only me**, **Draft for me**, and **Agent posts** only where the Möbius allows it; on someone else's PR it opens on Draft for me where it can, and Agent posts is never a default) and offers **Merge after I approve**, a switch drawn only where it can be turned on: with Draft for me, on a PR that is not a draft and that you may merge (owner's choice, 2026-11-14; it used to stay drawn, off and dimmed, with its reason). Merging only follows a verdict you sent yourself. An assignment or run opened from one PR appears directly under that PR. The question and its choices stand in the middle of the window, with the switch under them a little narrower than the agent picker (owner's choice, 2026-12-24). The window names the job and each selected PR by number, offers per-run model/effort right under that, and labels its start button with exactly what is allowed. The who-sees answer says in plain words what reaches GitHub; a window without that choice (a takeover, an older saved link) states what GitHub will see instead (green and private, or amber with the exact public effects). Private-review autopilot lives inside its choice; repair-and-merge continues automatically within its approved scope. Exact versions and frozen instructions remain checked underneath, without a second routine preview panel. Assigning a person is separate and does not start review.
- **Detail:** Follows GitHub's PR page: title with #number, one facts line, then actions (**Actions ▾** with its text, then Assign, a hairline, View on GitHub and the PR's chat as 44px icon buttons that name themselves in a tooltip: after the pointer rests 2 seconds, at once on keyboard focus, and while a finger holds it; on a touch screen, which has no hover, each also says its word beside the icon: Assign, GitHub and Chat. A PR with several chats has one **Chats** button with their number instead, however many kinds they are: it opens a list grouped by kind (Where it started, Review, Fix, Feedback), each chat under its own title and an arc on the one an agent is working in, and on a phone that list is the same bottom sheet as Actions. While an agent works, the next-step panel also offers **Open chat** for that agent's conversation), and Conversation / Files changed / Checks tabs. Conversation shows the description and comments as bordered comment boxes. The body below has a bounded scroll region so delayed data, long patches, empty states, and errors do not move those controls. The page draws at once with its title, actions and tabs, and only the open tab's body waits (The One Skeleton Rule). Files, checks, and activity load on request; available patches may be incomplete.
- **Settings:** The rail's last row, named only Settings, fixed at the foot of the side list whatever the list above it holds: the rail is as tall as the screen and only the repositories scroll, without a scrollbar (owner's choice, 2026-12-08) (the app is Contribute already; below 980px, where the rail is hidden, the header keeps a Settings button). It opens one centred window (owner's choice, 2026-11-20), which groups Review / Fix / Merge decision tabs above a single editor. GitHub account comes first; Agent prompts follows with the same section heading. No Model or Automation settings sections. Preset changes affect new runs only; admitted-run instructions remain inspectable in deliberate run details.
- **One left edge:** the header and the repository view start at the same left edge on every screen, and opening a PR page never moves them (owner's choice, 2026-11-12; the old centred rail is gone). The lists and the PR page's reading tabs share one reading column of about 960px (the view is capped at 1400px); only Files changed uses the whole width, growing to the right.
- **Responsive:** Current workspace content on a narrower screen has 24px horizontal padding; at 640px padding becomes 16px. At 680px and below, local position remains compact, PR metadata wraps, side statuses move under the title, search becomes an explicit 44px control, and the action uses its short phone label. The settings workspace stacks at 650px. No horizontal viewport overflow or hidden primary action.

**The Stable Inventory Rule.** Checkbox selection neither navigates nor opens detail, changes a filter, steals focus, or scrolls the page. A row's comment count sits last before Actions, so it holds one place down the list whichever button a row offers before it (Request review, Assign or an assignee).

**The Continuous Context Rule.** Inline decisions and detail may focus attention, but they do not replace the project or revive paused work.

## Elevation & Depth

Persistent project content is mostly flat and line-separated. Muted surfaces and whole borders distinguish selected rows, inline tasks, and the on-demand settings workspace; do not resurrect a bottom selection tray as the primary PR action. Small shadows are reserved for transient popovers or selected detail tabs. Brief state transitions and reduced-motion handling follow the incumbent shell/component rules.

**A row at work.** While an agent works on a PR in a list (the All PRs list and the Needs you rows), the row wears no ring: a ring drawn inside a flat, hairline-separated row read as a box inside the list's box (owner's choice, 2026-11-24, after comparing several looks for it). Instead a soft wave of light spreads from the row's status icon over the whole row, fades at the far edge and starts again a moment later, and the row keeps a barely-there wash between waves. A run of working rows starts a beat apart (about half a second), so the light travels down the list. Only opacity and transform move, in a layer that clips the wave, so the row itself never clips its Actions menu. Under reduced motion the wave never runs and the wash is stronger, so the row still reads as at work; in forced colours it is hidden. A review waiting on the owner draws no frame at all, in a list or on the PR page: its words say what waits, and an amber frame read as if something were wrong (owner's choice, 2026-12-08). Only a review at work has one: the travelling comet frame on boxes that are not list rows (the Review tab's card, the Respond card and job box). One component draws both (`ReviewFrame`, `look="wave"` for rows), so a row never remounts when its review starts or ends.

**The Temporary Lift Rule.** Elevation clarifies transient controls, not every PR row or project section.

## Shapes

Rows remain line-separated rather than floating cards. Controls and selected rows use gentle corners; a badge is a small rounded tag. Inline task/detail surfaces use modest rounding. Native checkboxes remain native, and avatar/identity marks retain the shell’s treatment.

**The Purposeful Radius Rule.** Grouping and interaction earn a radius; repeated project sections do not become decorative cards.

## Components

### Actions and fields

The primary button marks the next step, an agent handoff or a confirmation; secondary and quiet actions carry assignment, cancel, navigation, and sync. Disabled actions stay visible. Focus uses a clear accent outline. Search fields keep 16px entry text and a semantic border. Model and effort are chosen at task launch, not in Settings, with an app-owned copy of the chat composer's picker: a compact Agent trigger that opens monochrome provider rows and the same effort track. The default row names the model the launch will actually use (background-agent setting for PR runs, chat default for prepare/pull/cycle). Contribute never restyles the shell's own picker.

### Compact project position

Two concise lines show local and upstream facts with adjacent prepare/pull paths. Inspection reveals branch, versions, repository, and comparison detail without occupying the PR-first viewport by default.

### PR list and action toolbar

The in-flow toolbar keeps select-all, count, Assign and Actions ▾ beside the rows. Individual checkboxes have a 44px target. A row title opens detail independently; author, labels, change totals, check count, meaningful work state, and assignment remain scannable. Actions ▾ carries its word. GitHub domain states use official Octicons; generic chrome keeps the shell icon vocabulary. A selected state is tonal, not the only indication of selection.

**The Repository List Rule.** A repository's list of open PRs is kept like the desk: it opens from what was last known of it, at once and with no placeholder rows, and updates in place while the header says so (“Updating… · last synced 3 hours ago”, then “Last synced just now”: the header names the open repository's own time, so there is one sync line on screen and not two; owner's choice, 2026-12-24). Rows change where they stand; Sync and a change in the owner's own sent PRs read the list again the same way, and a list known to have no open PRs says so at once. A repository nothing is known of (a first visit) shows its titles and status first, about a second, and the checks, labels, reviewers and comment counts fill into the same rows behind them: until then a row shows only what is known (no badge, no checkbox that can be ticked, no Actions, Assign or Request review) and nothing reads “couldn't read”. Every PR the owner acts on from a list is read again as the action starts, so a copy of a row is never the thing acted on. The platform's repository is always loaded in the background, the owner's other active repositories after it, and one **Auto-sync** switch on the row of a repository's name keeps any repository loaded: a preference of this workspace that grants nothing on GitHub, so it asks nothing first and a second press takes it back (owner's choice, 2026-12-24).

### Agent review window and progress

Every agent and confirm window opens with the same centred lines (one shared head): the repository in purple capitals, then the job with the PR's number (Review #12, Finish it for me #12 or Take over #12; a job that already names the number is not given it twice), then, on one line, the branch it merges from, an arrow and the branch it merges into. The PR's name is not repeated: the window was opened from that PR (owner's choice, 2026-11-14). A long branch name gives way in its middle, so its start and its unique ending both stay readable; the PR page shows it whole. A window says only what the owner has to know before pressing: no line explains a field its title already names (owner's choice, 2026-12-24). A takeover keeps its steps, because each push asks again; a step added by a choice is marked. The start button follows the same choice. Where a window has no who-sees choice, What GitHub sees is a label with one icon, the first line of the foot, right above the buttons (amber when something reaches GitHub, green when nothing does; owner's choice, 2026-11-12, it was the first line of the head). It pulses slowly so it reads as something to open, and its themed card, opened above it by hover, keyboard focus or a tap, says it in words. An agent window in a dialog is as tall as what is in it, up to the screen (owner's choice, 2026-12-08: no empty space when everything is folded), and it grows to show five or six models when the Agent list opens and brings the opened list into view, so nobody scrolls down to find it; past the screen the head and the foot stay put and the middle scrolls, with a fade at its foot while more is below. Who sees the result is asked in the middle, the three choices under the question. The window opens in the middle of the page and keeps its top edge when something in it opens, so it only grows downward (owner's choice, 2026-12-24). The agent picker starts on the agent saved in Settings → Default agent. Scroll areas around the picker (the list, the Settings panel, the dialog) never show a scrollbar. The window explains public effects and Stop when relevant. A live review reads the PR as it is when it starts, so it shows no version line and no commit; a takeover or a pinned saved link keeps its versions in a collapsed detail. On a saved review link the same content renders inline on its page. A takeover never marks a draft ready or merges: every push waits for the owner's Push, and the owner opens and merges it themselves. Take over asks for a reason, posted with the start. Exact head/base binding and prompt/model freeze are checked underneath, not repeated as routine disclosures. A run carries its own owning conversation and named remaining state; queued is not merged, and green checks do not imply independent approval.

### Actions menu, confirm sheets and review answers

**Actions ▾** opens one head box that says where the PR stands (on the PR's own page: its number, the machine's short label and the checks on one line; anywhere else the machine's sentence follows, because the row is covered), then a **You** group (only when there is something of the owner's own to do) above an **Agent** group; with nothing of the owner's own, it is the plain agent list with no group names. The next step is first and tinted; a choice is dimmed in place with its reason only when it is stopped (the PR cannot be read, is closed or merged, an agent is working on it, or a send is unconfirmed; Merge also when GitHub says the account can only read or triage the repository: its row says so, and the confirm sheet never opens) or has nothing to act on (no draft). A row that would change nothing is left out: Open for review shows only on a draft, Back to draft only on an open PR, and the two Asks only once someone can be asked. About six rows show; the rest scroll under the head with no scrollbar and a fade at the foot. The confirm sheet reuses the review window's shell: the head above, a short list of facts in the inset box (a tick, a warning or a cross, each in words, never colour alone), an optional how-it-lands choice or, for the two Ask actions, a checklist of who to ask with a line of what is true of each person, and two equal buttons: Cancel and one primary button that names the result. Cancel is the window's one way out, and so it is for the Review and Respond to feedback windows, whose shell it shares: there is never an X beside it (owner's choice, 2026-11-12; it replaced the X). A window with no main button (Ignore this review) keeps its X. On success both buttons go and a single Done remains. Where Möbius confirms the owner's taps on its own sheet (outside the app, drawn by Möbius), that sheet replaces this one for Merge and the status changes: while Möbius asks, the app only dims and holds the page, with no window of its own, so there is never one on top of another (owner's choice, 2026-12-24); once the owner has confirmed, the app's window shows its working line and then the same outcome. **Merge options…** (a second, smaller choice on the Merge row, only where the repository allows more than one way) opens this sheet's how-it-lands choice before Möbius's sheet.

The Review tab picks its buttons by what happened: **Fix these findings** is the one tinted button on the owner's own PR, then **Set aside…**, **Review again** and **Ask the reviewer something**, all plain buttons. The row beside a PR in the list says whose turn it is by its status, with the accent's soft fill when it is the owner's own move (The Badge Rule).

An answer that asks the owner to choose (**Waiting for your choices**) is plain words, with no frame: the points already done first, then one inset box per question (**Your choice**, who raised it and where, the title, the question, then one bordered option row for each way: a radio, its label, **Recommended** beside the agent's own pick, what changes for people and its facts; then **Something else…** with a words box that opens only once it is picked, and **Don't change it**). The picked row takes the accent border and wash. Under the questions a quiet count ("N of M chosen") sits left and the buttons right: **Let the agent choose the rest**, **Reply in chat**, a plain **Discard** and the one tinted **Continue with my choices**, off until every question has an answer. A follow-up agent's hand-back uses the same picker inside its own card, with **Continue without choosing** beside **Continue with my choices** and a quiet **Stop following**. Everything a question says is plain text. A saved Respond-to-feedback answer sits first on the Review tab in the same amber frame while it waits on the owner: each point wears a Desk chip for how it ended (green Fixed, plain Not valid, amber Out of scope), the replies show word for word, **Post** is the one tinted button with **Reply in chat** and **Discard** plain (without the host's owner grant it is disabled, the card says why in one plain sentence and offers **Copy replies**, and the Respond window says so before it starts), and the steps Post will take are numbered, then ticked (a check in a ring, never colour alone) as the chat does them. Right after Post the card is "Sent to the chat" with a spinner and the travelling frame, and only Open chat; **Send again** is the main button only if the chat has not started after 30 seconds, or at once when the message to it failed. A stopped post offers **Try again** as the main button with **Open chat** and a plain **Discard**; when a step went out, may have gone out or may still be going out, Discard asks first in the Keep-first window and says so (what went out stays on GitHub). Its box goes plain while the conversation's own box above it asks first, and once posted it is a quiet summary with links.

**Agent runs** is a desk view like Needs you: project cards in the desk's order, three tabs named for what they hold (Waiting on you, Running, Finished; it opens on the first with rows, and on Running when it is pressed while the side list says “N running”: owner's choice, 2026-12-08), rows that open the PR on its Review tab. Finished holds only what is over. A run that waits on the owner is listed under Waiting on you and counts in Needs you; in the rail only a small spinner and “N running” show agents at work. Merged PRs are a filter on My PRs, and local changes are a banner on each project page.

### Contribution detail

Actions and Conversation / Files changed / Checks tabs remain in place above a bounded scrolling body. Conversation opens first. Delayed success or failure changes content in that body without shifting the title, actions, or tabs.

**The Kept Page Rule.** What a PR page has shown stays until its replacement is in, then changes where it stands: the reader's tab, place, open files, unfolded comments and chosen chip survive a comment, a check and a push. No placeholder comes over something already shown. A failed read takes away only what is out of date; beside an answer that is still current it is one line with Retry, and only when the owner asked for that part. What is out of date is never dressed as current: a small line floats over the top of the tab, in sight while it scrolls and taking no room (“New version. Updating…” at once when the files or comments are of an older head or base, “Updating…” for anything else that takes more than a second), and the page's actions wait while the tab shows another version.

**The Commits Rule.** (owner's choice, 2026-12-25) A commit is one row and the whole row opens it. Its hash (press to copy), GitHub icon and, only when there is more to read, a chevron stand at the row's end and never move: the message opens under the row at its full width (72 characters a line at most), with no box of its own. On a phone the hash waits on the opened commit. The words are the commit's own, put right (`pull-commits.js`): a title GitHub cut is whole again, hard-wrapped lines flow, and “Co-authored-by” lines are left out. The agent is said once, by its mark. An opened commit reads down: a quiet Back to commits, the title with its hash and GitHub icon, the facts, the message, then its files.

**The Files Rule.** (owner's choice, 2026-12-25) The changed files stand on the page's own background: no box and no fill, only a hairline under the head and between the files. The head is one line: how many files and lines, the filter of a long list, Expand all. A row is a chevron, the folder muted and the name strong (on a phone the name stands above its folder), “new”, “deleted” or “renamed” where it is, and the added and removed lines in two columns that line up, a zero muted. Expand all takes the files that are shown. The filter and the open files are the page's to keep, so they are there after another tab or another filter. An opened commit uses the same list.

**The Checks Rule.** The Checks tab opens with one summary line: a small ring of the four states, the counts in words (“1 running · 13 passed · 6 skipped”), the commit they are for, when they were read, and **Check again** at the top right. Skipped and neutral checks count as passing, as in the tab's badge and the PR list. Under it sit the PR list's filters (All, Failing, Running, Passed, Skipped; a state with no checks steps back, and on a phone the chips wrap instead of scrolling). The checks are grouped by what needs the owner: Failing, Running, Passed, Skipped. A failing check is open with its reason (the failed step and the note the check wrote); passed and skipped checks fold behind **Show N more** once there are more than four. A check is one line: an icon and GitHub's own word for its result (never colour alone), its name, how long it took or when it started, and a GitHub icon that names itself in a tooltip. A commit status is a row like any check run. A check GitHub has not settled, or reports in a way the list does not know, reads Pending and never counts as passed; a read that failed says the checks could not be read, never that there are none. **See failing checks** on the PR page opens the tab on the failure: it reads the checks again from page 1 with All chosen, and walks on past pages that have no failing check. A page read only in part stays, with its error and Retry, until it is read whole.

### Settings and prompt editor

A single flat prompt editor groups Review, Fix and Merge decision. Tabs have generous targets and a genuine textarea; Save and Restore are explicit. A prior run’s saved prompts are inspectable in its own detail, without duplicating a full prompt in Settings or launch. A preset edit does not mutate a previously admitted run.

## Names, tokens and counts

**The One Name Rule.** One name for one meaning, everywhere. Every button, menu row, hint, pill and test reads its words from `names.js`; to rename something, change it there. A status says what is true in a word or two, a hint is one sentence, a button says what you do. Three agent jobs stay separate on purpose (Fix these findings, Finish it for me, Respond to feedback); Finish it for me is in the Actions menu only on a Möbius that cannot follow a PR after it was sent, and **Follow this PR** takes its place elsewhere; a stopped fix job starts again as Run it again, a stopped review as Review again. `test/names.test.mjs` keeps retired names out of screen text.

**Following.** Following is a standing permission, not a job, so it has its own words: **Follow this PR** (the menu row that starts it), **Follow** (the button), **Following** and **Following paused** (what is true), **Pause**, **Resume** and **Change**. The window is the shared confirm sheet: the facts of what the agent may do, a two-way choice drawn like Merge's "How should it land?" (**Ask me before each push** first, **Push on its own** second, one sentence each), and one button. For a PR that is already followed the same choice gains **Pause** as a third way, the way things are now is marked as current and its button stays off, and the button reads Change, Pause or Resume for the way picked. On the PR page following is one quiet line under the facts line (the cycle icon, **Following**, a middle dot and what the agent last did, for example "a fix is ready for you: press Update PR"), with Pause or Resume as a quiet button at its end; it is never a pill or a flag, because it asks nothing of the owner. All of it is drawn only where Möbius advertises `follow_after_send`.

**The Token Sheet Rule.** Six corner radii (6, 8, 10, 12, round and the window's 24, which is 20 on a phone) and four type sizes (14, 16, 22, 28) with a compact phone set (13, 15, 20, 22, chips at 12) and a compact mouse set (13, 14, 20, 26, chips at 12), plus 16 for text you type and 13 and 12 for the phone PR description only, named as custom properties in `theme.js`; no rule carries a raw value (`test/style-tokens.test.mjs`). Buttons come in three types: primary (filled), secondary (bordered) and quiet (text), plus a danger modifier and an icon-only shape, all one control tall: 44px, or 38px drawn with a 44px tap on a phone (`button-theme.js`). A class that only adds layout may sit beside them; none sets its own border, fill, colour, corner or height. Purple text on its tinted fill is mixed toward the text colour so it reads at 4.5:1 and above.

**The Window Rule.** Every pop-up over the page is one window (owner's choice, 2026-11-12, after Möbius's own confirm window): a darkened, blurred backdrop and one round card (the window radius, a faint accent edge, a deep soft shadow), its words centred over a body that reads left to right. The head is the repository in purple capitals, the title with the PR's number (the section size) and the branches it merges from and into on one line; facts, steps and the people to ask sit in inset boxes; the foot is one muted line and two equal buttons, Cancel and the action (a window with no action keeps a small X). On a phone the card floats above the bottom edge with Cancel on the left and the wider main button on the right (labels too long to share the line stack, the main button on top; owner's choice, 2026-11-14), scrolls inside itself, and keeps its foot in view at every width. Every window is the browser's own modal dialog (the shared one is `ui/ReviewDialog.jsx`, opened with `showModal()`; the picture viewer has its own): the page behind is inert and does not scroll, Tab stays inside, Escape closes it, a click outside closes it (`closedby="any"`, with a small fallback for a browser that lacks it), and in Chrome the Android Back gesture closes it too; focus goes in and returns to what opened it. The windows are the agent and confirm windows, Set this review aside, the Send to GitHub and Mark ready panes, and Withdraw and Discard (a question that cannot be taken back: Keep has focus, the action is the danger button), Assign (owner's choice, 2026-12-08: it opened inside the page and moved everything under it; it is the same window, wide enough for three columns of people, and nothing behind it moves), and the picture viewer; the phone Actions menu keeps its bottom-sheet layout, backdrop and round top, and uses the same modal to keep the page behind it out of the focus order. Add repository is a window like the rest (owner's choice, 2026-11-24; it was a panel that opened in the side list): one field for a name or a link, the answer under it before anything is added. A link to the repository or to anything inside it, owner/name, and git@ and .git forms read as that repository; a name alone is searched on GitHub among the repositories the account can see, and the choices are listed to pick from. The primary button names its result (**Add owner/name**) and stays off until one repository is chosen. Settings is a window too (owner's choice, 2026-11-20). Möbius's own confirm window is the same family; it still draws a small purple bar above the capitals, which these windows leave out.

**The One Window Rule.** Never a window over a window (owner's choice, 2026-12-24). What a window needs to ask is asked in it (the reason a review is set aside, the agent, Add repository's search); an action that needs another window closes the first one. While Möbius's own sheet asks, the app dims the page and draws none.

**The Under-Way Rule.** Words for something under way (“Merging…”, “Sending…”, “Loading changes…”) carry one motion everywhere: a light passes over them (`ui/Shine.jsx`, the sweep the Send button always had), on button labels, loading lines and the window's own line alike. It stands still with reduced motion and in forced colours, and error and warning lines never move: they are read, not watched. Once you press an action its window stops asking and says what is happening (“Merging #162 into main”), the line sits in the middle, and the result arrives once: the check draws itself, the line rises in, the PR number is bold and a branch is a chip (`**#9**` and `` `main` `` in the words, `Words` in `ui/Shine.jsx`). Menu rows that end in an ellipsis because they open more (“Set aside…”) are not under way and do not move.

**The Sync Rule.** The header's time says when everything on screen was last read ("Last synced"). The app shown again after five minutes or more catches up with one quiet full sync (no progress, no line, never inside the GitHub cooldown, never when the account runs low; its GitHub reads go through the sync hub's automatic path, so the review-request read is made once, never queued twice, and only the owner's Sync forces it; the sync waits for that read and the header's time follows its outcome), and a failed quiet sync leaves the last good time to age. The owner's own press of Sync ends with one quiet line under the header that says what changed on the desk ("Synced. 1 new review request · 1 more thing needs you", or "Synced. Nothing new for you."): a check that draws itself, the numbers bold, six seconds on screen, then it fades and folds away. It speaks for the desk only (Needs you, Review requests and the repositories' GitHub updates), never for each repository's PR list, so it never says that nothing changed (`sync-summary.js`).

**The Four Views Rule.** The rail has four views: Needs you, Review requests, My PRs and Agent runs, then Repositories as a block of its own, in this order (owner's choice, 2026-11-24): the heading with **Add** on its row, the search, the repositories the owner worked in, and one fold for the rest. The list is `railRepositories` (`desk.js`): the repositories the owner worked in or that wait on them, latest activity first, installed or only on GitHub alike, the first ten and every one that waits on the owner however far down. A repository's row shows one quiet number: the owner's own open PRs there, the same list My PRs shows under it (owner's choice, 2026-11-30; it was the repository's Needs you count, which read like a PR count and was not one). What waits on the owner is counted by Needs you alone. Below ten, the list is as long as the work. Everything else (the rest of the worked-in ones, local-only apps, installed repositories never worked in, repositories only on GitHub) sits behind **Show N more**, which opens in place under a hairline in the same list; it is not a second menu. A repository added or opened from behind the fold unfolds it once. The list ends with **Open full directory** (behind the fold with the rest, or alone when nothing is folded), the way to the All repositories page, which keeps its filters and its update and conflict lines. There is no All repositories row. Typing in the search filters all repositories, folded or not, as one flat list as you type, on a repository's name and never its owner (typing "mobi" does not match every repository of an owner called mobius-os; a slash searches owner/name). The magnifier at the right end does what Enter does: it opens the first match. A search that finds nothing says so and offers **Look it up on GitHub**, which opens Add with the typed words in it. The field is in no form, so the browser has nothing to remember, and autofill, password managers, spellcheck and capitalising are told to leave it alone. Older places live inside the views (`deskViewKey`). “Projects” is the Möbius shell's own word, so the app's list is Repositories and its settings window is plain Settings. Settings is the rail's last row, set apart under a rule at the foot of the side list.

**The One Count Rule.** A badge counts what waits on the owner and is the sum of the chips beside it. Only Needs you wears a badge; every other number is quiet text (owner's choice, 2026-12-24). Its filters (All, To check, To review, To merge, To fix, Review again) stand on the row of the view's title, the word then its number, and narrow the list below; a PR with a feedback card counts once, as that card. Drafts ready to open are a quiet line and local files a project banner; neither enters a number.

**The One Row Rule.** Every desk row, whichever list holds it (Needs you, Review requests, My PRs, Agent runs, merged), is one layout (`ui/DeskRow.jsx`) of one height (owner's choice, 2026-12-24): the title on one line, then one facts line, “#number · who · when · checks · size · status”, each ending in an ellipsis where it cannot fit, and a badge at the end only when something is wrong. The reason behind a status is on the PR page, never in the row. `--co-row-height` is that height (66px, 62px with a mouse, 58px on a phone) and the skeleton's too. The status is the shared decision's word (`pr-standing.js`), the same on the desk, the repository list and the PR page, and a PR counts once. A merged row opens its PR page.

**The Whole Row Rule.** A row that stands for something opens it wherever it is pressed (owner's choice, 2026-12-24), on every list. The title is the one real button or link and its own hit area is stretched over the row; a checkbox or button on the row is lifted above it on its own (never its container, which would swallow presses between the buttons), so nothing is a control inside a control and the keyboard meets each once.

**The One Skeleton Rule.** What is not read yet is drawn by one component, `ui/Skeleton.jsx`: rows as tall as the rows they stand for, with one slow pulse that stops under reduced motion (owner's choice, 2026-12-24). No spinner stands for a list, a page or a tab. What a wait covers keeps its place: the frame of the page (rail, title, filters, header) is drawn first and does not move when the rows arrive, and a line that is only sometimes there keeps its space or is not added above what the owner is reading.

**Waiting on others.** Under the empty message of Needs you, and under its list, a quiet block lists your own open PRs that wait on their reviewers and have not moved for two days (`WAITING_ON_OTHERS_DAYS`): "Waiting 3 days on Sam" ("reviewers" where no one is named), with **Ask again**, which opens the Ask for re-review, Ask for approval or Request review sheet the PR machine offers for that PR (no sheet offered, no button). The block counts in no badge, chip or sentence and is no part of the list or its filters; the search narrows it. "Since" is GitHub's `updatedAt`, which every way a PR goes back to reviewers moves (opened for review, a push, a review request or an ask), so a re-ask clears the PR for another two days. It can run short of the true wait, never over it. A PR nobody was asked to review is not waiting on others.

**The One Icon Rule.** An icon means one thing: the eye is Needs you and Review, the sparkle marks agent work only (not the Actions menu, which also holds the owner's own steps), a draft icon marks a prepared PR, each of the four views has its own mark.

## The PR page's next step

The PR page opens on its number and title, then one facts line: the state in words beside GitHub's icon, the author, the branch it merges from and into, and its labels (owner's choice, 2026-11-12: the branch left the Description fold and the four-step state line went). On a phone the title comes first, then one facts line of the state, the number and the author, and the branches and labels sit in the folded Description row's head, where they stay in sight without opening it (owner's choice, 2026-11-13). An open PR's state adds where it stands: Approved (an approval counts only for this exact version, or for an older commit whose added and removed lines are proved the same), the machine's own label while it rests ("Waiting on reviewers", "No reviewer"). Under the actions sits one panel: the PR machine's own sentence (without whose PR it is, the page says that), a badge before it only when something is wrong, and one filled button for the next step it names. A resting state (nothing for anyone here to do, no agent at work) draws no panel, because the state already says it. The button runs the same handler as the Actions menu (a stopped job starts again through the same window), opens the Review tab, or Syncs; it is absent when the step is not the owner's, is refused, or this Möbius cannot run it. On a phone the button pins to the foot of the page and leaves the panel, so one next step is on screen, never two. The Commits tab follows Comments: grouped by day, each commit one row that opens that commit's changes (The Commits Rule), with its title, authors (the agent's commits marked), time, the checks' result in words, the short hash (pressing it copies the full hash and the icon says when it has) and one GitHub icon that names itself in a tooltip; a line shows where the last review stopped and a Review again banner offers the machine's own review action for newer commits. Close pull request is red, apart and last in Actions, and the menu never starts its focus on it.

## The Prepared PR page

A prepared PR opens as the page of its own tab, not above the tabs (owner's choice, 2026-11-23: it had opened as one panel over the send bar and every tab, and followed the owner to All PRs). A row in Prepared PRs opens the page in place of the list. The send bar and the tab strip stay above it. Its Back link ("← Prepared PRs") is its one way out, with no X beside it (Escape leaves too), and it hands focus back to the row it was opened from. Leaving the tab closes the page, so coming back shows the list. Opening a prepared PR from anywhere else (the send bar's Details, a link) brings the Prepared PRs tab to the front.

The page reads in one order: the title at the section size; one facts line (the review result in words, said once, then the labels; under it the repository, the branch, how long ago, and the size of the change); the source chats (Open chat, Open source chat); one panel holding what waits on the owner ("Waiting for your OK") and the one-sentence summary; Hide details; then the Description / Files (with its count) / Activity tabs. Sections are split by a hairline and room, never by a card of their own (the Purposeful Radius Rule). Only the page of a prepared plan is drawn this way: a record that is not one (a published PR opened from its history) keeps its card.

**The Description Rule.** The text of a description (the shared renderer, `MarkdownView`) owns its type, whatever pane it sits in: one style (the meta size, the text colour), a line of about 72 characters, a heading at the body size and weight 650, a sub-heading at the meta size, muted. A task pane's own paragraph and heading rules never reach into it (they once made paragraphs 16px grey and a `###` heading 22px, bigger than the `##` above it). With `sections` (the prepared page) each `##` heading opens a section, and a bullet list whose every item starts with a bold term of at most 40 characters reads as term | text rows, the file or route in brackets after the term on a quiet line under it; any other list stays a list. The rows stack under their term when the page is narrower than 36rem, a container query, so a narrow pane stacks too and not only a phone.

## On a phone

The four views are one segmented bar with every segment on screen, the word first and its count after it: one row where the bar's room holds all four, two by two on the narrowest phones, never overlapping. The bar slides away while you scroll down and comes back when you scroll up (a browser without scroll-state queries keeps it in place); the header above it is part of the page frame, not of what scrolls, and stays. The repository list is a button of its own beside the search field, with a few project icons, a count and a chevron (its word, All repositories, is for a screen reader), so it reads as a place you go to and never as a search. Every view shares one layout: the title and the filters on one row (on a phone the bar above already names the view, so only the filters show, and slide sideways when they are too many), then the repository button and the same search field on one row, then the list. The filters are one component on every screen (`ui/FilterLine.jsx`): the word, then its number. On a touch screen a desk row whose PR has a next step swipes left to reach one button with that step's name; the swipe only shows it, the same sheet or window confirms, and the row still opens its PR when tapped. The Actions button has the strong edge (`--co-edge`) on every width, with the same icon, and its menu has the same edge; on a phone that menu is a sheet from the bottom edge, with a grab handle and its head fixed on top, a dimmed page behind it, rows of at least 48px (a title, with its reason under it when it is dimmed) that scroll in the middle, Merge's second choice named Options, and a Cancel row pinned at the foot above the safe area, so it can never run off a side and Cancel is never below the fold. Settings keeps its word, and Sync is the GitHub mark alone. The review window's footer stays on screen so Start is never below the fold. A first visit draws the desk's own frame at once with skeleton rows in it, and fills them as soon as what concerns the owner (their review requests and own PRs) has answered; there is no opening screen of its own (owner's choice, 2026-12-24). Every later open shows the desk at once from its last-known copy and updates quietly: the header reads Updating… with how old the copy is, then Last synced just now. A status that changes is replaced where it stands with one soft highlight, and a row that arrives fades in once. No spinner sits in a list and no Retry shows during the normal wait; a failed update says so in plain words, and Sync with GitHub is the way out.

## Do's and Don'ts

### Do:
- **Do** preserve the plain local and GitHub status above PR work, and send updates to Settings or the App Store.
- **Do** lead with visible PR title, author and GitHub-style check counts; omit empty agent state.
- **Do** keep selection independent from row detail and route agent action through the review window.
- **Do** name every control by its result, from `names.js`; an icon-only button always carries an accessible name and the same words in its tooltip.
- **Do** distinguish assignment, private review, legacy merge scope, and scoped takeover.
- **Do** use the one search field (`ui/SearchField.jsx`) for every search: filled surface, thin edge, magnifier (at the right end, pressing like Enter, only where a search has one thing to open: the side list's repository search), Clear while there is text, one purple edge and soft ring on focus, 44px tall, a 16px input so phones do not zoom. Never draw a screen's own search input. Every search field turns autofill, suggestions, spellcheck and capitalising off.
- **Do** open a repository from the rounded button that holds its icon and name on a card header (`co-btn-chip`, button-theme.js): a faint fill so it reads as pressable, the accent while pressed, a long name ending in an ellipsis. There is no separate Open word.
- **Do** keep detail controls stable while context loads and scrolls below them.
- **Do** show paused work by name and preserve its remaining steps without automatic restart.
- **Do** keep editable prompts separate from frozen run snapshots and immutable safety instructions.
- **Do** identify selected PRs and explain actual public effects before approval; retain exact-version binding underneath.

### Don't:
- **Don't** restore a split-pane workspace, parallel Reviews room, or bottom tray as the primary PR action.
- **Don't** put a coloured border on one side of a box, a badge on what is ordinary, a window over a window, or a line that explains a field its title already names (owner's choice, 2026-12-24).
- **Don't** equate passing checks with a review verdict or queued work with merged work.
- **Don't** start agent work merely from selecting a PR or assigning a person.
- **Don't** use assignment to ask someone for a review, or assign the owner to a PR they only review: an assignee is the person responsible for the PR; a review request is a separate GitHub action.
- **Don't** hide changed-version removal, scope drift, or ambiguous outcomes.
- **Don't** shrink one line, row or control to make it fit a phone. A phone's sizes are the compact set of the token sheet and nothing else (The Compact Phone Rule): 12px is the floor, text you type stays 16px, and a control keeps its 44px tap.
- **Don't** invent fixed colors, fonts, icons, approval states, or product permissions outside the shell and implemented contract.
