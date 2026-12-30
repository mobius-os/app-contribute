// Approved continuous project workspace. Theme remains owned by the shell.
export const WORKSPACE_CSS = `
.co-header-shell { width:100%; max-width:none; }
/* The header and the repository view start at the same left edge on every screen, so nothing slides sideways when a PR page opens. */
.co-header { position:relative; width:100%; max-width:none; margin-inline:0; min-height:56px; padding:6px 36px; border-bottom:0; }
.co-header::after { content:''; position:absolute; left:44px; right:44px; bottom:0; height:1px; background:var(--border); }
.co-title { font-size:var(--co-text-body); font-weight:600; letter-spacing:-.015em; }
.co-brand-icon { width:34px; height:34px; }
.co-header-back { display:inline-flex; align-items:center; gap:8px; min-height:44px; padding:6px 4px; border:0; background:none; color:var(--text); font:600 var(--co-text-body) var(--font); cursor:pointer; }
@media (hover:hover) { .co-header-back:hover span { text-decoration:underline; text-underline-offset:3px; } }
.co-page.is-sources { width:100%; max-width:none; padding:0; overflow:auto; }
.co-projects-view { width:100%; max-width:1400px; margin:0; padding:20px 36px 64px; }
.co-projects-view.is-focus { height:auto; }
.co-project-layout { display:block; }
.co-workspace { min-width:0; background:var(--bg); }
.co-workspace-head { display:flex; flex-wrap:wrap; align-items:center; gap:12px; padding:2px 0 12px; }
.co-workspace-title { display:flex; align-items:center; gap:14px; flex:1; min-width:0; }
.co-workspace-title > div { flex:1; min-width:0; }
.co-workspace-name-row { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; }
.co-workspace-name-row h2 { min-width:0; }
.co-pin { display:flex; flex:none; flex-wrap:wrap; align-items:center; gap:4px 10px; margin-left:auto; }
.co-pin-failed { font-size:var(--co-text-meta); color:var(--danger-text, var(--danger)); }
.co-workspace-title .co-source-glyph { display:none; }
.co-workspace-title h2 { font-size:var(--co-text-section); font-weight:600; line-height:1.25; letter-spacing:-.025em; margin:0; overflow-wrap:anywhere; }
.co-workspace-title > div > p { display:flex; flex-wrap:wrap; align-items:center; gap:0 12px; font-size:var(--co-text-meta); color:var(--muted); margin:4px 0 0; overflow-wrap:anywhere; }
.co-workspace-body,.co-workspace-inventory { display:block; padding:0; overflow:visible; }
.co-task-content { position:relative; margin:18px 0 24px; padding:24px; background:var(--surface); border:1px solid var(--border); border-radius:var(--co-radius-panel); overflow-wrap:anywhere; outline-offset:4px; }
.co-inline-close { position:absolute; right:12px; top:10px; width:44px; justify-content:center; }
/* The close X shares its row with a pane's heading. A focused contribution
   opens with a notice box instead, so it starts below the X. */
.co-task-content > .co-run-focus-layout { margin-top:36px; }
.co-task-content > h3,.co-task-content > section > h3 { padding-right:32px; }
.co-task-content h3 { font-size:var(--co-text-section); font-weight:600; line-height:1.4; letter-spacing:-.015em; margin:0 0 14px; }
.co-task-content p { font-size:var(--co-text-body); color:var(--muted); line-height:1.6; margin:10px 0 18px; max-width:72ch; }
.co-task-scope { display:flex; flex-wrap:wrap; align-items:center; gap:16px; padding:8px 0; }
.co-task-scope > span { font-size:var(--co-text-meta); color:var(--muted); }
.co-task-primary { margin-top:16px; white-space:normal; width:auto; }
.co-task-content .co-workflow-option { align-items:flex-start; gap:12px; padding:0; border:0; background:none; font-size:var(--co-text-body); margin:16px 0; }
.co-workflow-option small { display:block; margin-top:4px; font-size:var(--co-text-meta); color:var(--muted); line-height:1.55; }
.co-task-content .co-task-footnote { font-size:var(--co-text-meta); margin:10px 0 20px; }
.co-task-details { margin-top:20px; border-top:1px solid var(--border); padding-top:10px; }
.co-task-details summary { min-height:44px; cursor:pointer; color:var(--muted); font-size:var(--co-text-meta); align-content:center; }
.co-task-steps { padding-left:20px; color:var(--muted); font-size:var(--co-text-body); }
.co-task-steps li { padding:5px 0; }
.co-local-work > header { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px; }
.co-local-work > header h3 { font-size:var(--co-text-body); font-weight:600; margin:0; letter-spacing:-.01em; }
.co-prepare-scope { display:grid; grid-template-columns:minmax(0,1fr) 18px; align-items:center; gap:12px; width:100%; min-height:64px; padding:10px 0; border:0; border-block:1px solid var(--border); background:none; color:var(--text); text-align:left; cursor:pointer; }
.co-prepare-scope span { min-width:0; }
.co-prepare-scope small,.co-prepare-scope strong { display:block; }
.co-prepare-scope small { color:var(--muted); font-size:var(--co-text-meta); margin-bottom:2px; }
.co-prepare-scope strong { font-size:var(--co-text-body); font-weight:600; }
.co-task-content .co-task-primary { margin-top:18px; }
.co-work-progress-row { display:flex; width:100%; align-items:center; gap:10px; padding:14px 0; background:none; color:var(--text); border:0; font-size:var(--co-text-body); cursor:pointer; }
.co-work-progress-row > span:not(.co-working-icon) { min-width:0; text-align:left; }
.co-work-progress-row strong,.co-work-progress-row small { display:block; overflow-wrap:anywhere; }
.co-work-progress-row strong { font-size:var(--co-text-body); font-weight:600; color:var(--text); }
.co-work-progress-row small { margin-top:4px; font-size:var(--co-text-meta); line-height:1.5; color:var(--muted); }
.co-work-progress-row > .co-icon:last-child { margin-left:auto; flex-shrink:0; }
.co-working-icon { display:inline-flex; align-items:center; flex:0 0 auto; color:var(--accent-text, var(--accent)); animation:co-work-breathe 1.6s ease-in-out infinite; }
@keyframes co-work-breathe { 0%,100% { opacity:1; } 50% { opacity:.55; } }
@media(prefers-reduced-motion:reduce) { .co-working-icon { animation:none; } }

.co-workspace .co-run { margin-top:32px; padding-top:0; }
.co-workspace .co-run > * { margin-top:16px; }
.co-workspace .co-run > :first-child { margin-top:0; }
.co-workspace .co-run-primary { border:0; border-radius:0; border-bottom:1px solid var(--border); background:none; padding:6px 0; min-height:52px; }
.co-workspace .co-local-summary { display:grid; grid-template-columns:24px minmax(0,1fr) 16px; align-items:center; gap:10px; width:100%; min-height:62px; padding:10px 0; border:0; border-bottom:1px solid var(--border); background:none; color:var(--text); text-align:left; cursor:pointer; }
.co-workspace .co-local-summary > span { min-width:0; }
.co-workspace .co-local-summary strong,.co-workspace .co-local-summary small { display:block; min-width:0; }
.co-workspace .co-local-summary strong { font-size:var(--co-text-body); line-height:1.35; font-weight:650; }
.co-workspace .co-local-summary small { margin-top:2px; overflow:hidden; color:var(--muted); font-size:var(--co-text-meta); line-height:1.35; text-overflow:ellipsis; white-space:nowrap; }
.co-workspace .co-local-summary:hover { color:var(--text); background:color-mix(in srgb,var(--surface) 65%,transparent); }
.co-workspace .co-run-focus-layout { display:block; }
.co-workspace .co-run-focus-summary { padding:0; background:none; border:0; }
.co-workspace .co-run-focus-summary > small { display:none; }
.co-workspace .co-run-focus-detail { min-width:0; }
.co-workspace .co-run-focus-detail .co-card { border:0; background:none; }
.co-workspace .co-run-fold { border-radius:0; border:0; border-bottom:1px solid var(--border); }
.co-public-work { margin-top:22px; }
/* Non-modal selection shelf; fixed only within this mini-app iframe. */
.co-page.is-sources { padding-bottom:var(--co-selection-height,0px); scroll-padding-bottom:var(--co-selection-height,0px); }



/* Picking people: the list that drops from Assign (on a phone the Actions sheet) and the one in Request review. One line each, its picture first;
   the search and the group names stay while the people scroll. */
.co-agent-menu .co-pr-assignment { width:min(320px,calc(100vw - 32px)); padding:8px; }
.co-pr-assignment:focus { outline:none; }
.co-person-search { margin:0 0 6px; }
.co-person-list { max-height:min(336px,48dvh); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
.co-person-list::-webkit-scrollbar { display:none; }
.co-person-option { display:flex; align-items:center; gap:10px; width:100%; min-width:0; min-height:44px; padding:6px 10px; background:none; border:0; border-radius:var(--co-radius-field); color:var(--text); text-align:left; cursor:pointer; font:inherit; font-size:var(--co-text-body); }
.co-person-option:hover:not(:disabled) { background:var(--co-hover-wash); }
.co-person-option:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-person-option:disabled { cursor:default; }
.co-person-option > .co-icon { flex:none; margin-left:auto; color:var(--co-ready-text); }
.co-person-text { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 8px; min-width:0; }
.co-person-text > strong { font-weight:600; overflow-wrap:anywhere; }
.co-person-text > small { color:var(--muted); font-size:var(--co-text-meta); }
.co-person-none { margin:0; padding:10px; color:var(--muted); font-size:var(--co-text-meta); }
.co-pr-detail { width:100%; padding:0; min-width:0; }
/* The one text tab style (News's tabs, owner's choice 2026-12-24), for every row that switches views: plain words on a hairline, the chosen
   one in the text colour with a 2px underline inset to its label, weight never changing. A row too narrow for its tabs slides sideways.
   A row's own class adds only its place and spacing. */
.co-tabs { display:flex; gap:6px; max-width:100%; border-bottom:1px solid var(--border); overflow-x:auto; overscroll-behavior-x:contain; scrollbar-width:none; }
.co-tabs::-webkit-scrollbar { display:none; }
.co-tabs > button { position:relative; flex:none; display:inline-flex; align-items:center; gap:6px; min-height:44px; padding:0 8px; border:0; background:none; color:var(--muted); font:600 var(--co-text-meta) var(--font); white-space:nowrap; cursor:pointer; transition:color .15s; }
.co-tabs > button::after { content:''; position:absolute; left:8px; right:8px; bottom:0; height:2px; border-radius:var(--co-radius-pill) var(--co-radius-pill) 0 0; }
.co-tabs > button:first-child { padding-left:0; }
.co-tabs > button:first-child::after { left:0; }
.co-tabs > button:last-child { padding-right:0; }
.co-tabs > button:last-child::after { right:0; }
.co-tabs > button:is([aria-pressed=true],[aria-selected=true]) { color:var(--text); }
.co-tabs > button:is([aria-pressed=true],[aria-selected=true])::after { background:var(--text); }
.co-tabs > button:focus-visible { outline:2px solid var(--accent); outline-offset:-4px; border-radius:var(--co-radius-field); }
@media (hover:hover) { .co-tabs > button:hover { color:var(--text); } }
.co-detail-tabs { margin-bottom:20px; }
.co-pr-detail .co-markdown { font-size:var(--co-text-body); line-height:1.65; }
.co-pr-detail .co-markdown > :not(:has(.co-md-photo,.co-md-image), table) { max-width:72ch; }
.co-pr-detail .co-board-actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:20px; }
.co-detail-stats { display:flex; gap:8px 16px; flex-wrap:wrap; color:var(--muted); font-size:var(--co-text-meta); margin:12px 0; font-variant-numeric:tabular-nums; }
.co-activity-item { padding:14px 0; border-bottom:1px solid var(--border); }
.co-activity-item > header { font-size:var(--co-text-meta); color:var(--muted); }
.co-check-why { margin:6px 0; padding:8px 12px; background:var(--bg); border-radius:var(--co-radius-field); font-size:var(--co-text-meta); overflow-wrap:anywhere; }
.co-check-why p { margin:0; }
.co-check-why ul { margin:4px 0 0; padding-left:18px; }
.co-check-why code { margin-right:6px; font:var(--co-text-meta) var(--mono,monospace); }
/* The Checks tab (DESIGN.md, The Checks Rule): a summary, the chips of the PR list, then the checks by what needs the owner. */
.co-checks-summary { display:flex; align-items:center; gap:14px; margin:4px 0 6px; }
.co-checks-summary-text { flex:1 1 auto; min-width:0; display:grid; gap:2px; }
.co-checks-summary-text strong { font-size:var(--co-text-body); font-weight:600; overflow-wrap:anywhere; }
.co-checks-summary-text span { color:var(--muted); font-size:var(--co-text-meta); }
.co-checks-summary-text code { font:var(--co-text-meta) var(--mono,monospace); }
.co-checks-summary .co-btn { flex:none; }
.co-check-ring { flex:none; }
.co-check-ring circle { fill:none; stroke-width:4; stroke:var(--border); }
.co-check-ring circle.is-failing { stroke:var(--danger); }
.co-check-ring circle.is-running { stroke:var(--co-warn); }
.co-check-ring circle.is-passed { stroke:var(--green); }
.co-check-ring circle.is-skipped { stroke:color-mix(in srgb,var(--green) 38%,var(--border)); }
.co-check-group h4 { display:flex; align-items:baseline; gap:8px; margin:18px 0 8px; color:var(--muted); font-size:var(--co-text-meta); font-weight:600; }
.co-check-count { font-weight:500; font-variant-numeric:tabular-nums; }
.co-check-group > ul { margin:0; padding:0; list-style:none; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-check { display:grid; grid-template-columns:auto minmax(0,1fr) auto auto; grid-template-areas:'icon name meta link' '. why why why'; align-items:center; column-gap:12px; padding:0 6px 0 14px; min-height:var(--co-tap-height); }
.co-check + .co-check, .co-check + .co-check-fold { border-top:1px solid var(--border); }
.co-check-icon { grid-area:icon; display:inline-flex; }
.co-check-icon .co-icon { vertical-align:middle; }
.co-check.is-failing .co-check-icon { color:var(--danger-text, var(--danger)); }
.co-check.is-running .co-check-icon { color:var(--co-warn); }
.co-check.is-passed .co-check-icon { color:var(--green-text, var(--green)); }
.co-check.is-skipped .co-check-icon { color:var(--muted); }
.co-check-name { grid-area:name; min-width:0; padding:8px 0; font-weight:600; overflow-wrap:anywhere; }
.co-check-meta { grid-area:meta; display:inline-flex; flex-wrap:wrap; justify-content:flex-end; align-items:baseline; gap:0 10px; color:var(--muted); font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; }
.co-check-meta b { font-weight:600; }
.co-check.is-failing .co-check-meta b { color:var(--danger-text,var(--danger)); }
.co-check.is-passed .co-check-meta b { color:var(--green-text,var(--green)); }
.co-check > .co-btn { grid-area:link; }
.co-check > .co-check-why { grid-area:why; margin:0 12px 10px 0; }
.co-check-fold button { display:flex; align-items:center; justify-content:space-between; width:100%; min-height:var(--co-tap-height); padding:0 14px; border:0; background:none; color:var(--muted); font:600 var(--co-text-meta) var(--font); cursor:pointer; }
.co-check-fold button:hover { color:var(--text); }
.co-check-fold button:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; border-radius:var(--co-radius-panel); }
.co-check-fold button[aria-expanded=true] .co-icon { transform:rotate(180deg); }
/* The five chips never scroll sideways: on a phone they wrap, their tap boxes kept apart (The Compact Phone Rule). */
.co-checks .co-pr-filters { flex-wrap:wrap; overflow:visible; row-gap:var(--co-btn-gap); mask-image:none; -webkit-mask-image:none; animation:none; }
@media (max-width:680px) {
  .co-check { grid-template-columns:auto minmax(0,1fr) auto; grid-template-areas:'icon name link' '. meta meta' '. why why'; }
  .co-check-meta { justify-content:flex-start; padding-bottom:8px; }
  .co-checks-summary { display:grid; grid-template-columns:auto minmax(0,1fr) auto; grid-template-areas:'ring head head' 'ring meta again'; align-items:center; column-gap:12px; }
  .co-checks-summary-text { display:contents; }
  .co-checks-summary-text strong { grid-area:head; }
  .co-checks-summary-text span { grid-area:meta; }
  .co-checks-summary .co-check-ring { grid-area:ring; }
  .co-checks-summary .co-btn { grid-area:again; }
}
.co-check-fold .co-icon { transition:transform .15s; }
@media (prefers-reduced-motion:reduce) { .co-check-fold .co-icon { transition:none; } }
/* The one search field draws its own box (.co-search); the typing area inside it must not get a second one from this general rule. */
.co-workspace input:not([type=checkbox], .co-search input) { font-size:var(--co-text-body); min-height:44px; color:var(--text); background:var(--surface); padding:8px 12px; border:1px solid var(--border); border-radius:var(--co-radius-field); }
.co-workspace input[type=checkbox] { width:18px; height:18px; accent-color:var(--accent); flex-shrink:0; }
.co-workspace summary { min-height:44px; }
.co-workspace :is(button,a,summary) { text-underline-offset:3px; }
.co-workspace ::selection { color:var(--text); background:var(--accent-dim); }
.co-workspace :is(input,textarea) { caret-color:var(--accent); }
.co-page { scrollbar-width:none; }
.co-page::-webkit-scrollbar { display:none; }
.co-review-history > p { padding:0 12px; }
.co-review-history-entry { display:block; box-sizing:border-box; width:100%; min-height:44px; padding:12px; border:0; border-bottom:1px solid var(--border); background:none; color:inherit; font:inherit; text-align:left; overflow-wrap:anywhere; cursor:pointer; }
.co-review-history-entry > span,.co-review-history-entry small { display:block; margin-top:4px; }
.co-review-history-entry small { color:var(--muted); }
.co-task-pulls > div { padding:14px 0; border-bottom:1px solid var(--border); }
.co-task-pulls strong { font-size:var(--co-text-body); display:block; }
.co-task-pulls .co-markdown { margin-top:8px; font-size:var(--co-text-body); }
.co-task-pulls a { display:inline-flex; align-items:center; font-size:var(--co-text-meta); color:inherit; text-decoration:underline; text-underline-offset:2px; min-height:44px; }
.co-task-secondary { margin:12px 10px 0 0; }
.co-verdict { margin-top:12px; padding:12px 14px; border-radius:var(--co-radius-panel); border:1px solid color-mix(in srgb,var(--co-warn) 42%,transparent); background:color-mix(in srgb,var(--co-warn) 8%,transparent); }
.co-verdict.is-approve { border-color:color-mix(in srgb,var(--green) 40%,transparent); background:color-mix(in srgb,var(--green) 8%,transparent); }
.co-verdict-status { margin:0; font-size:var(--co-text-body); font-weight:600; }
.co-verdict .co-task-details { margin-top:8px; }
.co-verdict-actions { display:flex; flex-wrap:wrap; gap:10px; }
.co-scope-row { display:grid; grid-template-columns:1fr auto; gap:6px 12px; width:100%; padding:16px 0; border:0; border-bottom:1px solid var(--border); background:none; color:var(--text); text-align:left; cursor:pointer; min-height:64px; }
.co-scope-row strong { font-size:var(--co-text-body); }
.co-scope-row span { font-size:var(--co-text-meta); color:var(--muted); grid-column:1; }
.co-scope-row .co-icon { grid-column:2; grid-row:1 / 3; align-self:center; }
.co-workspace .co-run-list { border:0; border-radius:0; background:none; }
.co-workspace .co-run-row { background:none; border-bottom:1px solid var(--border); padding:12px 0; }
.co-workspace .co-run-row-main { grid-template-columns:minmax(0,1fr); }
.co-workspace .co-run-row-icon { display:none; }
.co-workspace .co-run-row-main strong { font-size:var(--co-text-body); font-weight:500; white-space:normal; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.co-workspace .co-run-row-main small { white-space:normal; }

.co-workspace .co-run-fold { background:none; }
/* Inline panes take focus only so keyboard users land in them; their border
   already marks them, so the browser ring would trace a second, tight frame. */
.co-task-content:not(.co-task-dock):focus,.co-task-content:not(.co-task-dock) [tabindex="-1"]:focus { outline:none; }
.co-connect-banner { display:flex; align-items:center; justify-content:space-between; gap:20px; margin:0 0 20px; padding:16px 18px; border:1px solid color-mix(in srgb,var(--accent) 30%,var(--border)); border-radius:var(--co-radius-panel); background:color-mix(in srgb,var(--accent-dim) 42%,var(--surface)); }
.co-connect-banner strong { display:block; font-size:var(--co-text-body); font-weight:650; }
@media(max-width:680px) { .co-connect-banner { align-items:stretch; flex-direction:column; gap:12px; margin-bottom:16px; } .co-connect-banner .co-btn { align-self:flex-start; } }
@media(max-width:680px) {
 .co-header { padding:6px 18px; }
 .co-header::after { left:18px; right:18px; }
 .co-projects-view { padding:20px 18px 60px; }
 .co-workspace-head { gap:14px; }
 .co-workspace-title h2 { font-size:var(--co-text-section); }
 .co-task-content { padding:20px; }
 .co-pr-detail { padding:12px 0; }
}
.co-other-repositories { margin-top:28px; border-top:1px solid var(--border); }
.co-other-repositories > summary { display:flex; align-items:center; gap:12px; min-height:56px; font-size:var(--co-text-body); cursor:pointer; }
.co-other-repositories > summary span { color:var(--muted); font-size:var(--co-text-meta); }
.co-other-repositories > p { max-width:72ch; margin:0 0 12px; color:var(--muted); font-size:var(--co-text-meta); line-height:1.55; text-wrap:pretty; }
/* Agent picker: the chat composer's model rows and effort track (sizes kept in
   step with the shell's ChatSettingsPanel/EffortStepper), behind a compact trigger. */
.co-agent-picker { max-width:440px; margin:4px 0 18px; }
/* The scroll margin keeps an opened list clear of the window's 28px bottom fade (co-fade-end). */
.co-review-window .co-agent-picker { max-width:none; margin:0; scroll-margin-block:28px; }
.co-agent-trigger { display:flex; align-items:center; gap:10px; width:100%; min-height:48px; padding:6px 10px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--surface); color:var(--text); font:inherit; text-align:left; cursor:pointer; }
.co-agent-trigger:hover { background:var(--surface-2,var(--surface)); }
.co-agent-trigger:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.co-agent-kept, .co-agent-kept:hover { cursor:default; background:var(--surface); }
.co-agent-trigger-label { color:var(--muted); font-size:var(--co-text-meta); min-width:44px; }
.co-agent-trigger-value { flex:1; min-width:0; display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }
.co-agent-trigger-value strong { font-size:var(--co-text-meta); font-weight:500; }
.co-agent-trigger-value small { color:var(--muted); font-size:var(--co-text-meta); }
.co-agent-trigger-chevron { color:var(--muted); transition:transform .15s; }
.co-agent-trigger[aria-expanded="true"] .co-agent-trigger-chevron { transform:rotate(180deg); }
.co-model-list { margin-top:6px; padding:6px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); max-height:min(50vh,440px); overflow:auto; overscroll-behavior:contain; scrollbar-width:none; }
.co-model-list::-webkit-scrollbar { display:none; }
.co-model-row { display:flex; align-items:center; gap:12px; width:100%; padding:8px 10px; border:0; border-radius:var(--co-radius-field); background:none; color:var(--text); font:inherit; text-align:left; cursor:pointer; }
@media (hover:hover) and (pointer:fine) { .co-model-row:hover { background:var(--surface); } }
.co-model-row.is-selected { background:var(--co-sel-fill); }
.co-model-row:disabled { opacity:.4; cursor:not-allowed; }
.co-model-row:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.co-model-mark { width:30px; height:30px; flex-shrink:0; display:grid; place-items:center; border-radius:var(--co-radius-field); background:var(--surface); border:1px solid color-mix(in srgb,var(--text) 8%,transparent); color:var(--text); font-size:var(--co-text-meta); font-weight:600; }
.co-model-mark-mobius { display:block; width:23px; height:23px; }
[data-theme="light"] .co-model-mark-mobius { filter:invert(1); }
.co-model-main { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; }
.co-model-title { font-size:var(--co-text-meta); font-weight:500; line-height:1.4; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.co-model-sub { font-size:var(--co-text-meta); color:var(--muted); line-height:1.4; }
.co-model-dot { position:relative; width:16px; height:16px; flex-shrink:0; border:1.5px solid var(--border); border-radius:50%; transition:border-color .12s; }
.co-model-row.is-selected .co-model-dot { border-color:var(--accent); background:var(--accent); }
.co-model-row.is-selected .co-model-dot::after { content:''; position:absolute; left:4px; top:2px; width:5px; height:8px; border:1.5px solid var(--accent-fg); border-top:0; border-left:0; transform:rotate(45deg); }
.co-effort-indent { margin:4px 12px 8px 52px; }
.co-effort { display:flex; flex-wrap:wrap; align-items:center; gap:0 12px; min-width:0; }
.co-effort.is-disabled { opacity:.55; }
/* The track never squeezes its 44px stops: when the row is too narrow the
   label moves to its own line instead (phones, six effort levels). */
.co-effort-track { position:relative; flex:1 1 auto; min-width:min-content; height:44px; display:flex; align-items:center; justify-content:space-between; }
.co-effort-track::before { content:''; position:absolute; left:22px; right:22px; top:50%; height:2px; background:var(--border); border-radius:var(--co-radius-pill); transform:translateY(-50%); }
/* Each stop is a 44px target; the 13px dot is only its visible mark. */
.co-effort-stop { position:relative; width:44px; height:44px; flex-shrink:0; padding:0; border:0; border-radius:50%; background:none; cursor:pointer; }
.co-effort-stop::before { content:''; position:absolute; left:50%; top:50%; box-sizing:border-box; width:13px; height:13px; border:1.5px solid var(--border); border-radius:50%; background:var(--surface); transform:translate(-50%,-50%); transition:background .15s,border-color .15s,transform .15s; }
@media (hover:hover) and (pointer:fine) { .co-effort-stop:hover:not(:disabled)::before { border-color:var(--accent); } }
.co-effort-stop.is-filled::before,.co-effort-stop.is-on::before { background:var(--accent); border-color:var(--accent); }
.co-effort-stop.is-on::before { transform:translate(-50%,-50%) scale(1.3); box-shadow:0 0 0 3px var(--accent-dim); }
.co-effort-stop:disabled { cursor:not-allowed; }
.co-effort-stop:focus-visible { outline:2px solid var(--accent); outline-offset:-8px; }
.co-effort-label { min-width:70px; font-size:var(--co-text-meta); font-weight:500; color:var(--text); white-space:nowrap; text-align:right; }
.co-model-note { margin:8px 10px; color:var(--muted); font-size:var(--co-text-meta); }
.co-model-note button { margin-left:6px; border:0; background:none; color:var(--text); font:inherit; cursor:pointer; text-decoration:underline; }
@media (max-width:520px) { .co-model-row { min-height:44px; gap:10px; padding:7px 8px; } .co-effort-indent { margin-left:8px; margin-right:8px; } .co-effort-label { order:-1; flex-basis:100%; min-width:0; text-align:left; } }
@media (prefers-reduced-motion:reduce) { .co-effort-stop::before,.co-agent-trigger-chevron,.co-rw-fold-chevron { transition:none; } }
.co-change-total { display:inline-flex; align-items:baseline; gap:7px; font-variant-numeric:tabular-nums; }
.co-change-total b { color:var(--green-text, var(--green)); font-weight:650; }
.co-change-total em { color:var(--danger-text, var(--danger)); font-style:normal; font-weight:650; }
.co-root { user-select:text; -webkit-user-select:text; }
.co-source-row,.co-card-title,.co-run-row-main,.co-run-quiet-row { user-select:text; -webkit-user-select:text; }
/* Disclosure content can inherit content-box through the browser’s details pseudo-element. */
.co-source-row { box-sizing:border-box; min-height:68px; padding:13px 12px; border-radius:var(--co-radius-panel); }
.co-source-row .co-source-glyph { grid-row:1; align-self:center; }
.co-source-row-cue > .co-icon { flex:0 0 auto; align-self:center; margin:0; }
.co-repository-trigger { white-space:nowrap; }
@media(max-width:520px) {
 .co-view-heading { display:flex; align-items:center; gap:8px; }
 .co-view-heading h2 { white-space:nowrap; }
 .co-project-view-actions { flex-direction:row; align-items:center; gap:8px; }
 .co-project-view-actions { margin-left:auto; }
}
.co-selection-page { width:100%; max-width:760px; margin:0 auto; padding:28px; }
.co-selection-page > .co-btn-quiet { margin-bottom:20px; }
.co-selection-page h2,.co-selection-page h3 { font-size:var(--co-text-title); line-height:1.25; letter-spacing:-.02em; }
.co-selection-page p { font-size:var(--co-text-body); line-height:1.6; color:var(--muted); }
.co-selection-page .co-board-actions { margin-top:24px; }
@media(max-width:680px) { .co-selection-page { padding:20px; } }

.co-prepared-tab .co-run-list { border:1px solid var(--border); border-radius:var(--co-radius-panel); overflow:hidden; }
.co-prepared-tab .co-run-quiet-row + .co-run-quiet-row { border-top:1px solid var(--border); }
.co-workspace .co-run { margin-top:0; }
.co-workspace .co-public-work { margin-top:0; }
.co-workspace .co-run-primary { display:flex; align-items:center; gap:16px; padding:12px 0; margin:0; border:0; border-bottom:1px solid var(--border); border-radius:0; background:none; }
.co-workspace .co-run-primary-mark { display:none; }
.co-workspace .co-run-primary-text { flex:1; min-width:0; }
.co-workspace .co-run-primary strong { font-size:var(--co-text-body); font-weight:600; }
.co-workspace .co-run-primary p { font-size:var(--co-text-meta); margin:4px 0 0; }
.co-workspace .co-run-primary .co-btn { padding:8px 12px; }
.co-workspace .co-run-fold { margin:0; padding:0; border:0; border-bottom:1px solid var(--border); }
.co-workspace .co-run-fold > summary { min-height:52px; font-size:var(--co-text-meta); font-weight:500; }
.co-workspace .co-run-fold > summary b { font-weight:500; color:var(--muted); }
.co-work-progress-row { border:0; border-bottom:1px solid var(--border); border-radius:0; padding:10px 0; margin:0 0 14px; }
.co-work-progress-row > span > strong { font-size:var(--co-text-meta); }
.co-work-progress-row small { font-size:var(--co-text-meta); }
@media(max-width:680px) {
 .co-projects-view { padding:14px 16px 40px; }
 .co-workspace .co-run-primary { align-items:flex-start; gap:12px; }
 .co-workspace .co-run-primary .co-btn { max-width:42%; white-space:normal; }
}

.co-pr-detail-actions .co-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; }
.co-public-work > .co-task-content { width:100%; min-width:0; margin:12px 0 18px; padding:20px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--surface); }
.co-pr-detail-actions { display:flex; align-items:center; flex-wrap:wrap; gap:var(--co-btn-gap) 8px; margin:12px 0 14px; }
.co-pr-detail-body { min-height:280px; height:clamp(280px,45dvh,520px); overflow:auto; overscroll-behavior:contain; padding:12px 3px 16px; scrollbar-width:none; }
.co-pr-detail-body .co-markdown { overflow-wrap:anywhere; }
@media(max-width:680px) {
 .co-header { min-height:52px; padding:4px 16px; }
 .co-projects-view { padding-top:8px; }
 .co-workspace-head { padding:0 0 6px; }
 .co-workspace-title > div > p { margin-top:0; line-height:20px; }
 /* The tabs start right under the repository's name. The actions section before them is empty until one of its panes is open, and its margin would still hold the tabs away. */
 .co-workspace .co-run > .co-local-work:not(:has(.co-task-content)), .co-workspace .co-run > .co-project-tabs { margin-top:0; }
 .co-public-work > .co-task-content { padding:16px; }
 .co-pr-detail-body { height:clamp(280px,42dvh,440px); }
}

.co-prepared-work > h3 { font-size:var(--co-text-body); margin:0 0 12px; }
.co-workspace-title > div > p a { color:var(--muted); text-decoration:none; }
.co-workspace-title > div > p a:hover { color:var(--text); text-decoration:underline; }

/* Pull requests, GitHub-style: one bordered list box of two-line rows (the title, then one facts line) and quiet right-hand actions.
   Detail follows GitHub's PR page. */
.co-workspace .co-public-work { margin-top:20px; }
.co-pr-list-controls { display:flex; align-items:center; gap:8px; margin-bottom:12px; }
/* The search field is always on screen, so its icon toggle stays out of sight (it must outrank .co-btn's own display). */
.co-pr-list-controls .co-pr-search-toggle { display:none; }
/* The box does not clip, so an Agent menu can open past its bottom edge even
   with one PR; the header and the last row round their own corners instead. */
.co-pr-box { border:1px solid var(--border); border-radius:var(--co-radius-field); }
.co-pr-box-head { display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-height:52px; padding:4px 12px 4px 4px; background:var(--surface); border-radius:var(--co-radius-field) var(--co-radius-field) 0 0; }
.co-pr-list > .co-frame:last-child > .co-pr-row { border-radius:0 0 var(--co-radius-field) var(--co-radius-field); }
.co-pr-box-count { display:inline-flex; align-items:center; gap:6px; margin-right:auto; font-size:var(--co-text-meta); font-weight:600; }
.co-pr-box-actions { display:flex; align-items:center; flex-wrap:wrap; gap:var(--co-btn-gap) 8px; }
/* The buttons' 44px taps end inside the header, never on the first row under it. */
@media (any-pointer:coarse) { .co-pr-box-head:has(> .co-pr-box-actions) { padding-block:6px; } }
.co-pr-box-actions .co-btn { padding:6px 12px; display:inline-flex; align-items:center; gap:6px; }
.co-pr-box-head > p { flex-basis:100%; margin:0 0 6px 40px; color:var(--muted); font-size:var(--co-text-meta); }
.co-pr-box > .co-task-content { margin:0; border:0; border-top:1px solid var(--border); border-radius:0; }
.co-pr-empty { padding:28px 16px; border-top:1px solid var(--border); text-align:center; color:var(--muted); font-size:var(--co-text-meta); }
.co-pr-empty strong { display:block; color:var(--text); font-size:var(--co-text-body); margin-bottom:4px; }
.co-pr-empty p { margin:0; }
.co-pr-row { position:relative; box-sizing:border-box; min-height:var(--co-row-height); display:grid; grid-template-columns:40px 20px minmax(0,1fr) auto; column-gap:6px; align-items:start; padding:8px 12px 8px 4px; border-top:1px solid var(--border); transition:background .12s; }
/* The whole row opens the PR: the title's button reaches over all of it, and the row's own controls and an opened pane stand above it. */
.co-pr-open::after { content:''; position:absolute; inset:0; }
.co-pr-row > .co-pr-select, .co-pr-aside button, .co-pr-row > .co-task-content { position:relative; z-index:1; }
.co-pr-row:hover { background:color-mix(in srgb,var(--surface) 60%,transparent); }
.co-pr-row.is-selected { background:var(--co-sel-fill); }
.co-pr-row.is-highlighted { background:color-mix(in srgb,var(--accent) 12%,transparent); }
.co-pr-select { display:grid; place-items:center; width:40px; min-height:40px; cursor:pointer; }
.co-pr-select input,.co-pr-box-head input[type=checkbox] { width:16px; height:16px; accent-color:var(--accent); cursor:pointer; }
.co-pr-row > .co-gh-state { padding-top:11px; }
.co-pr-content { min-width:0; padding:7px 0 2px; }
.co-pr-open { display:block; width:100%; padding:0; border:0; background:none; color:var(--text); text-align:left; font:inherit; line-height:1.5; cursor:pointer; user-select:text; -webkit-user-select:text; }
.co-pr-title { font-size:var(--co-text-body); font-weight:600; }
/* One line for a title too, so every row of a list is the same height; the PR page shows it whole. */
.co-desk-row-title, .co-pr-title { display:block; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
@media(max-width:680px) { .co-pr-row .co-pr-title { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; white-space:normal; } }
@media (hover:hover) { .co-pr-open:hover .co-pr-title { text-decoration:underline; text-underline-offset:3px; } }
.co-pr-open:focus-visible { outline:none; }
.co-pr-row:has(.co-pr-open:focus-visible) { outline:2px solid var(--accent); outline-offset:-2px; }
/* A row's one facts line: it never wraps (but for a problem beside a button on a phone, which is read whole), so every row of a list is the same height; the labels, last, give way first. */
/* The line cuts off 6px past its own edges, so the fill of a status that stands first or last keeps its corners. */
.co-row-facts { display:flex; align-items:center; gap:0 12px; min-width:0; margin-inline:-6px; padding-inline:6px; overflow:hidden; color:var(--muted); font-size:var(--co-text-meta); line-height:1.5; white-space:nowrap; }
.co-row-facts > * { flex:none; }
/* Where a line runs out of room the labels give way first, then who and when; the status is the last to be cut. The steps between them are this
   far apart because losing 1/64 of a pixel already puts an ellipsis on words that should have stayed whole. */
/* Private work has no number or author to name: its facts line keeps its height, and no gap stands where they would be. */
.co-row-facts { min-height:1lh; }
.co-row-facts > span:empty { display:none; }
.co-row-facts > .co-row-labels, .co-row-facts > span:not([class]), .co-row-facts > .co-row-status { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; }
.co-row-facts > .co-pr-comments { flex:0 1 auto; }
.co-row-facts > .co-row-labels { flex-shrink:99999999; }
.co-row-facts > span:not([class]) { flex-shrink:9999; min-width:5ch; }
/* A status has a soft fill (the owner's choice, 2026-12-25). The accent's and the green's words are nearer the text colour than --co-you-text and
   --co-ready-text, which read under 4.5:1 on these fills in light. */
.co-row-status { padding-inline:7px; border-radius:var(--co-radius-pill); background:color-mix(in srgb,var(--text) 10%,transparent); color:color-mix(in srgb,var(--text) 82%,var(--muted)); }
.co-row-status.is-you { background:color-mix(in srgb,var(--accent) 22%,transparent); color:color-mix(in srgb,var(--accent) 55%,var(--text)); }
.co-row-status.is-good { background:color-mix(in srgb,var(--green) 18%,transparent); color:color-mix(in srgb,var(--green) 55%,var(--text)); }
/* Only the Review tab's list says a problem this way: a list row says it with its red badge. */
.co-row-status.is-problem { background:color-mix(in srgb,var(--danger) 14%,transparent); color:var(--co-blocker-text); }
/* A tick or a cross before a verdict: approved and changes asked for are told apart without reading. */
.co-row-status > .co-icon { display:inline-block; margin-right:3px; vertical-align:-1px; }
.co-row-status.is-changes { background:color-mix(in srgb,var(--co-warn) 18%,transparent); color:var(--co-warn-text); }
/* GitHub labels: the label's own colour is a dot, its words keep the text colour, so any colour stays readable in light and dark. */
.co-row-labels { display:inline-flex; align-items:center; gap:4px; }
/* A list shows the labels that fit whole: the rest wrap onto a line that is not shown. */
.co-row-facts > .co-row-labels { flex-wrap:wrap; height:20px; overflow:hidden; }
.co-label { display:inline-flex; align-items:center; gap:5px; flex:none; max-width:100%; box-sizing:border-box; padding:0 7px; border:1px solid var(--border); border-radius:var(--co-radius-round); color:color-mix(in srgb,var(--text) 82%,var(--muted)); font-size:var(--co-text-chip); line-height:18px; white-space:nowrap; }
.co-label > i { flex:none; width:7px; height:7px; border-radius:50%; background:var(--muted); }
.co-label > span { overflow:hidden; text-overflow:ellipsis; }
.co-gh-pr-sub .co-row-labels { flex-wrap:wrap; }
/* A person in a line of facts, and who reviewed: pictures with a mark for what each said. */
.co-who { display:inline-flex; align-items:center; gap:5px; vertical-align:bottom; }
.co-faces { display:inline-flex; align-items:center; gap:4px; }
.co-face { position:relative; display:inline-flex; margin-right:4px; }
.co-face > .co-icon { position:absolute; right:-5px; bottom:-3px; padding:1px; box-sizing:content-box; border-radius:50%; background:var(--muted); color:var(--bg); box-shadow:0 0 0 2px var(--bg); }
.co-face.is-approved > .co-icon { background:var(--green-text, var(--green)); }
.co-face.is-changes > .co-icon { background:var(--co-warn); }
.co-face.is-waiting > .co-icon { background:var(--bg); color:var(--co-warn); }
/* The verdict that stands on a PR, beside its state and on the comment that gave it. */
.co-pr-verdict { display:inline-flex; align-items:center; gap:4px; padding:2px 9px 2px 7px; border-radius:var(--co-radius-round); font-weight:600; white-space:nowrap; }
.co-pr-verdict.is-approved { background:color-mix(in srgb,var(--green) 18%,transparent); color:color-mix(in srgb,var(--green) 55%,var(--text)); }
.co-pr-verdict.is-changes { background:color-mix(in srgb,var(--co-warn) 18%,transparent); color:var(--co-warn-text); }
/* The row's badge: something is broken or stuck. Nothing else in a list is one. */
.co-row-problem { flex:none; align-self:center; padding:1px 9px; border-radius:var(--co-radius-pill); background:color-mix(in srgb,var(--danger) 14%,transparent); color:var(--co-blocker-text); font-size:var(--co-text-chip); font-weight:600; line-height:20px; white-space:nowrap; }
.co-pr-aside { display:flex; align-items:center; align-self:center; gap:2px; }
.co-pr-comments { display:inline-flex; align-items:center; gap:4px; padding:0 8px; color:var(--muted); font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; }
.co-pr-row > .co-task-content { grid-column:1/-1; margin:8px 0 6px 40px; padding:18px 20px 20px; border:1px solid var(--border); border-radius:var(--co-radius-field); background:var(--bg); }
.co-gh-avatars { display:inline-flex; align-items:center; }
.co-gh-avatars > .co-gh-avatar + .co-gh-avatar { margin-left:-6px; }
.co-gh-avatar { display:inline-grid; place-items:center; flex:none; overflow:hidden; border-radius:50%; background:color-mix(in srgb,var(--text) 14%,var(--bg)); color:var(--text); font-size:var(--co-text-chip); font-weight:600; line-height:1; vertical-align:-4px; }
.co-gh-avatar > img { display:block; width:100%; height:100%; object-fit:cover; }
.co-gh-avatars > .co-gh-avatar { box-shadow:0 0 0 2px var(--bg); }
/* The PR page's state, a filled pill as on GitHub: the colour that reads as text on the page is the fill, the page's own colour the words. */
.co-pr-state { --co-pill:var(--green-text, var(--green)); display:inline-flex; align-items:center; gap:5px; flex:none; min-height:28px; padding:0 12px 0 10px; border-radius:var(--co-radius-round); background:var(--co-pill); color:var(--bg); font-weight:650; }
.co-pr-state.is-draft { --co-pill:color-mix(in srgb,var(--muted) 50%,var(--bg)); color:var(--text); }
.co-pr-state.is-merged { --co-pill:var(--accent-text, var(--accent)); }
.co-pr-state.is-closed { --co-pill:var(--danger-text, var(--danger)); }
.co-pr-stands { color:var(--text); font-weight:600; }
.co-pr-merge { min-width:0; line-height:1.7; overflow-wrap:anywhere; }
.co-gh-state { display:inline-flex; color:var(--green-text, var(--green)); }
.co-gh-state.is-draft { color:var(--muted); }
.co-gh-state.is-merged { color:var(--accent-text, var(--accent)); }
.co-gh-state.is-closed { color:var(--danger-text, var(--danger)); }
.co-gh-checks { display:inline-flex; align-items:center; gap:3px; font-variant-numeric:tabular-nums; }
.co-gh-checks.is-success .co-icon { color:var(--green-text, var(--green)); }
.co-gh-checks.is-failure .co-icon { color:var(--danger-text, var(--danger)); }
.co-gh-checks.is-pending .co-icon { color:var(--co-warn); }
.co-gh-pr-head { padding-right:36px; }
.co-gh-pr-title { overflow-wrap:anywhere; }
.co-pr-title-num { color:var(--muted); font-weight:400; }
.co-gh-pr-sub { display:flex; align-items:center; flex-wrap:wrap; gap:6px 10px; margin-top:10px; color:var(--muted); font-size:var(--co-text-meta); }
.co-gh-pr-sub b:not(.co-change-total b) { color:var(--text); font-weight:600; }
/* The Following line: one quiet line under the facts, with Pause or Resume at its end. */
.co-follow-line { display:flex; align-items:center; flex-wrap:wrap; gap:4px 10px; margin-top:8px; color:var(--muted); font-size:var(--co-text-meta); }
.co-follow-line p { display:flex; align-items:center; gap:6px; min-width:0; margin:0; }
.co-follow-line b { color:var(--text); font-weight:600; }
.co-follow-line svg { flex:none; }
.co-follow-error { flex-basis:100%; color:var(--danger-text,var(--danger)); }
.co-gh-pr-sub code { display:inline-block; max-width:100%; box-sizing:border-box; line-height:1.45; padding:1px 6px; border-radius:var(--co-radius-pill); background:color-mix(in srgb,var(--accent) 12%,var(--surface)); color:var(--text); font:var(--co-text-meta) var(--mono,monospace); }
.co-branch-flow { display:inline-flex; align-items:center; gap:7px; min-width:0; }
/* The branches and labels are drawn twice: on the facts line (a wide screen) and in the Description row's head (a phone); one of the two shows. */
.co-size-link { position:relative; display:inline-flex; align-items:baseline; gap:8px; padding:0; border:0; background:none; color:var(--muted); font:inherit; }
button.co-size-link { cursor:pointer; }
button.co-size-link:hover { color:var(--text); }
button.co-size-link::after { content:''; position:absolute; inset:-12px -8px; }
.co-branch-flow code { overflow-wrap:anywhere; }
.co-branch-flow .co-icon { flex:0 0 auto; color:var(--muted); }
.co-tab-dot { width:9px; height:9px; border-radius:50%; flex:0 0 auto; }
.co-tab-dot.is-success { background:var(--green); }
.co-tab-dot.is-failure { background:var(--danger); }
.co-tab-dot.is-pending { background:var(--co-warn); }
.co-pr-detail-actions { display:flex; align-items:center; flex-wrap:wrap; gap:var(--co-btn-gap) 8px; margin:16px 0 4px; }
.co-pr-detail-actions .co-btn { gap:6px; }
/* Request review is a plain button: the filled colour is the next step's alone. Its plus carries the colour. */
.co-request-review .co-icon { color:var(--green-text,var(--green)); }
.co-pr-detail-actions .co-tip { min-width:var(--co-btn-height); padding:0; justify-content:center; }
/* Where these buttons show only an icon they are tapped 44 wide, on a touch laptop too; one that also shows its word keeps its own width. */
@media (any-pointer:coarse) { .co-pr-detail-actions .co-tip::before { inset-inline:min(0px, calc(50% - 22px)); } }
/* An icon-only button names itself in a tooltip: after the pointer rests on it for 2 s, at once on keyboard focus, and while a finger holds it. */
.co-tip { position:relative; }
.co-tip::after { content:attr(data-tip); position:absolute; top:calc(100% + 6px); left:50%; z-index:40; transform:translateX(-50%); padding:5px 9px; border-radius:var(--co-radius-pill); background:var(--text); color:var(--bg); font:600 var(--co-text-meta)/1.2 var(--font); white-space:nowrap; max-width:min(360px,70vw); overflow:hidden; text-overflow:ellipsis; opacity:0; pointer-events:none; transition:opacity .12s 0s; }
/* In the PR page's action row the facts line sits right below the buttons, so their tooltip opens above. */
.co-pr-detail-actions .co-tip::after { top:auto; bottom:calc(100% + 6px); }
.co-tip:hover::after { opacity:1; transition-delay:2s; }
.co-tip[aria-expanded="true"]::after { display:none; }
.co-tip:focus-visible::after { opacity:1; transition-delay:0s; }
.co-pr-detail-actions.is-tips-off .co-tip::after { opacity:0; transition-delay:0s; }
@media (hover:none) { .co-tip:hover::after { opacity:0; transition-delay:0s; } .co-tip:active::after { opacity:1; transition-delay:0s; } }
@media (prefers-reduced-motion:reduce) { .co-tip::after { transition-duration:0s; } }
/* On a phone a tooltip hangs from its button's right edge. Centred, the last button's long label ran past the screen's edge, and although nothing showed, the page scrolled sideways to reach it. */
@media (max-width:680px) { .co-tip::after { left:auto; right:0; transform:none; } }
/* On a touch screen there is no hover to show a tooltip, so the PR page's icon buttons say their word beside the icon (a mouse keeps the icon and its tooltip). */
.co-btn-word { display:none; }
@media (hover:none) {
 .co-pr-detail-actions .co-tip { min-width:0; padding-inline:10px; }
 .co-pr-detail-actions .co-btn-word { display:inline; }
}
.co-gh-provenance { display:contents; }
/* The Chats list is the Actions menu's popup; the arc marks the chat an agent is working in. */
.co-chat-row-text { flex:1 1 auto; min-width:0; }
.co-agent-menu-list .co-arc { align-self:center; }
/* A hairline parts what you do with the PR from where it can be opened. It goes on a phone, where the row wraps, and on a PR with nothing to do before it. */
.co-detail-actions-rule { align-self:stretch; width:1px; margin:6px 2px; background:var(--border); }
.co-detail-actions-rule:first-child { display:none; }
@media (max-width:680px) { .co-detail-actions-rule { display:none; } }
.co-gh-chat-link { gap:6px; }
.co-gh-chat-link .co-icon { color:var(--muted); }
.co-pr-detail .co-detail-tabs { margin:14px 0 0; }
.co-pr-detail-body { max-height:min(60dvh,560px); overflow:auto; overscroll-behavior:contain; padding:14px 2px 6px; }
.co-gh-comment { margin:0 0 14px; border:1px solid var(--border); border-radius:var(--co-radius-field); overflow:hidden; }
.co-gh-comment > header { display:flex; align-items:center; flex-wrap:wrap; gap:6px; min-height:44px; box-sizing:border-box; padding:8px 14px; background:var(--surface); border-bottom:1px solid var(--border); color:var(--muted); font-size:var(--co-text-meta); }
.co-gh-comment > header b { color:var(--text); }
.co-gh-comment > header a { margin-left:auto; }
.co-gh-comment > .co-markdown,.co-gh-comment > div { padding:12px 14px; font-size:var(--co-text-body); }
.co-gh-comment.is-changes { border-color:color-mix(in srgb,var(--danger) 55%,var(--border)); }
.co-gh-comment.is-changes > header { border-bottom-color:color-mix(in srgb,var(--danger) 35%,var(--border)); }
.co-gh-comment.is-approved { border-color:color-mix(in srgb,var(--green) 55%,var(--border)); }
.co-gh-comment.is-approved > header { border-bottom-color:color-mix(in srgb,var(--green) 35%,var(--border)); }
.co-gh-comment.is-reviewed { border-color:color-mix(in srgb,var(--accent) 45%,var(--border)); }
.co-gh-comment.is-dismissed { opacity:.75; }
.co-comment-body, .co-gh-description { --co-clamp-fade:var(--bg); }
.co-comment-body .co-desc-body { max-height:13em; }
.co-comment-body .co-btn-quiet { display:block; width:fit-content; margin:4px 0 0 auto; }
@media (max-width:680px) {
 .co-pr-list-controls { flex-wrap:wrap; }
 .co-pr-search { flex-basis:100%; }
 .co-pr-row { grid-template-columns:36px 18px minmax(0,1fr); column-gap:4px; padding-right:4px; }
 /* Labelled row actions wrap under the title instead of squeezing it. */
 .co-pr-aside { grid-column:3; justify-content:flex-start; margin-left:-10px; padding-top:0; }
 .co-pr-select { width:36px; }
 .co-pr-comments { display:none; }
 .co-pr-row > .co-task-content { margin-left:0; padding:16px; }
 .co-gh-pr-title { font-size:var(--co-text-body); }
}
@media (prefers-reduced-motion:reduce) { .co-pr-row { transition:none; } }

/* Owner decisions above the PR list: one bordered box, one row per kind. */
/* The box does not clip, so a menu can open past its bottom edge even when it holds one row; its first and last rows round their own corners instead. */
.co-decisions { --co-inner-radius:calc(var(--co-radius-field) - 1px); border:1px solid var(--border); border-radius:var(--co-radius-field); }
.co-decisions > :first-child { border-top-left-radius:var(--co-inner-radius); border-top-right-radius:var(--co-inner-radius); }
.co-decisions > :last-child { border-bottom-left-radius:var(--co-inner-radius); border-bottom-right-radius:var(--co-inner-radius); }
.co-decisions:empty { display:none; }
.co-workspace .co-decisions > .co-run-primary,.co-workspace .co-decisions > .co-run-fold > summary,.co-workspace .co-decisions > .co-local-summary { padding-inline:14px; }
.co-workspace .co-decisions > .co-run-primary { min-height:56px; padding-block:8px; }
.co-workspace .co-decisions > :last-child,.co-workspace .co-decisions > .co-run-fold:last-child { border-bottom:0; }
.co-workspace .co-decisions > .co-run-fold > .co-run-list,.co-workspace .co-decisions > .co-run-fold > p { padding:0 14px 8px; }
.co-workspace .co-decisions .co-run-primary strong { font-size:var(--co-text-body); font-weight:600; }
.co-workspace .co-decisions .co-run-fold > summary { font-size:var(--co-text-body); font-weight:600; }
/* The attention bar: what needs you, counted by reason, folding open to rows that share its left edge. */
.is-changes, .is-conflict { --tone:var(--danger); }
.is-checks { --tone:var(--co-warn); }
.is-ready, .is-route { --tone:var(--co-warn); }
.is-feedback, .is-decision { --tone:var(--accent); --tone-text:var(--text); }
.co-attn { margin:0 0 10px; border:1px solid color-mix(in srgb,var(--accent) 42%,var(--border)); border-radius:var(--co-radius-panel); background:color-mix(in srgb,var(--accent) 8%,transparent); overflow:hidden; }
.co-attn > summary { display:flex; align-items:center; gap:12px; min-height:60px; padding:10px 12px; list-style:none; cursor:pointer; }
.co-attn > summary::-webkit-details-marker { display:none; }
.co-attn > summary:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-attn-count { flex:0 0 auto; display:grid; place-items:center; width:36px; height:36px; border-radius:50%; background:var(--accent-fill, var(--accent)); color:var(--accent-fg); font-size:var(--co-text-body); font-weight:700; }
.co-attn-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; }
.co-attn-text strong { font-size:var(--co-text-body); font-weight:650; }
.co-attn-sum { display:flex; flex-wrap:wrap; gap:2px 14px; color:var(--muted); font-size:var(--co-text-meta); }
.co-attn-rs { display:inline-flex; align-items:center; gap:6px; }
.co-attn-rs i { width:8px; height:8px; border-radius:50%; background:var(--tone,var(--accent)); }
.co-attn-rs b { color:color-mix(in srgb,var(--tone-text,var(--tone,var(--text))) 60%,var(--text)); font-weight:650; }
.co-attn-toggle { flex:0 0 auto; display:inline-flex; align-items:center; gap:6px; color:var(--muted); font-size:var(--co-text-meta); font-weight:600; }
.co-attn > summary:hover .co-attn-toggle { color:var(--text); }
.co-attn-hide, .co-attn[open] .co-attn-show { display:none; }
.co-attn[open] .co-attn-hide { display:inline; }
.co-attn-toggle .co-icon { transition:transform .15s; }
.co-attn[open] .co-attn-toggle .co-icon { transform:rotate(180deg); }
.co-attn > .co-run-list { border-top:1px solid color-mix(in srgb,var(--accent) 22%,transparent); }
.co-attention-row { box-sizing:border-box; display:grid; grid-template-columns:36px minmax(0,1fr) 20px; align-items:center; gap:12px; width:100%; padding:10px 12px; border:0; border-top:1px solid color-mix(in srgb,var(--accent) 16%,transparent); background:none; color:var(--text); font:inherit; text-align:left; cursor:pointer; }
.co-attention-row:first-child { border-top:0; }
.co-attention-row:hover { background:color-mix(in srgb,var(--accent) 7%,transparent); }
.co-attention-row:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-attention-row > .co-icon:first-child { justify-self:center; color:var(--tone,var(--muted)); }
.co-attention-go { color:var(--muted); }
.co-attention-main { display:flex; flex-direction:column; gap:2px; min-width:0; }
.co-attention-main strong { font-size:var(--co-text-body); font-weight:600; line-height:1.35; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.co-attention-main small { color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.co-attention-reason, .co-attn-tag { display:inline-block; margin-right:8px; padding:1px 8px; border-radius:var(--co-radius-round); background:color-mix(in srgb,var(--tone,var(--accent)) 14%,transparent); color:color-mix(in srgb,var(--tone-text,var(--tone,var(--text))) 60%,var(--text)); font-size:var(--co-text-chip); font-weight:600; line-height:22px; }
.co-attn-more { box-sizing:border-box; display:flex; align-items:center; gap:12px; padding:0 12px; border-top:1px solid color-mix(in srgb,var(--accent) 16%,transparent); }
.co-attn-more .co-icon { margin-inline:11px; }
.co-decisions:has(> .co-attn:only-child) { border:0; }
.co-decisions > .co-attn:not(:only-child) { margin:0; border:0; border-bottom:1px solid var(--border); border-radius:0; }
.co-decisions > .co-attn:first-child:not(:only-child) { border-top-left-radius:var(--co-inner-radius); border-top-right-radius:var(--co-inner-radius); }
@media (prefers-reduced-motion:reduce) { .co-attn-toggle .co-icon { transition:none; } }
@media (max-width:680px) {
 .co-attention-main strong, .co-attention-main small { white-space:normal; }
}
/* Plain status lines: one fact about the project and its next step. */

.co-icon.is-spinning { animation:co-spin 1s linear infinite; }
@keyframes co-spin { to { transform:rotate(360deg); } }
.co-workspace-head { align-items:flex-start; }
.co-project-view-actions { align-items:flex-start; }
.co-repository-trigger { gap:8px; }

/* Row actions are words: "Assign" and "Agent ▾", quiet until the row is in use. */
.co-pr-assign,.co-agent-menu-button { display:inline-flex; align-items:center; gap:6px; padding:6px 10px; white-space:nowrap; }
.co-pr-row:hover .co-pr-assign,.co-pr-row:hover .co-agent-menu-button,.co-pr-row:focus-within .co-agent-menu-button { color:var(--text); }
.co-agent-menu-button.is-button { padding:6px 12px; }
.co-agent-menu-button > .co-icon:last-child,.co-chats-button > .co-icon:last-child { transition:transform .15s; }
.co-agent-menu-button[aria-expanded=true] > .co-icon:last-child,.co-chats-button[aria-expanded=true] > .co-icon:last-child { transform:rotate(180deg); }
.co-agent-menu { position:relative; display:inline-flex; }
.co-agent-menu-list { position:absolute; z-index:30; top:calc(100% + 6px); right:0; width:min(300px,calc(100vw - 32px)); padding:6px; border:1.5px solid var(--co-edge); border-radius:var(--co-radius-panel); background:var(--surface); box-shadow:0 12px 32px rgba(0,0,0,.28); }
.co-agent-menu.is-align-start .co-agent-menu-list { right:auto; left:0; }
.co-agent-menu-list button:where(:not(.co-agent-menu-cancel)) { display:flex; align-items:center; gap:10px; width:100%; overflow-wrap:anywhere; padding:8px 10px; border:0; border-radius:var(--co-radius-field); background:none; color:var(--text); text-align:left; font:inherit; cursor:pointer; }
.co-agent-menu-list button:where(:not(.co-agent-menu-cancel)):hover,.co-agent-menu-list button:where(:not(.co-agent-menu-cancel)):focus-visible { background:var(--co-hover-wash); }
.co-agent-menu-list button:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-agent-menu-list .co-icon { flex:none; margin-top:2px; color:var(--muted); }
.co-agent-menu-head { margin:0 0 4px; padding:8px 10px; border-bottom:1px solid var(--border); color:var(--muted); font-size:var(--co-text-meta); }
.co-agent-menu-head p { margin:0; }
.co-agent-menu-head b { color:var(--text); font-weight:650; }
.co-agent-menu-head .co-agent-menu-standing { margin-top:4px; color:var(--text); line-height:1.4; }
.co-agent-menu-held { margin:0; padding:6px 10px 10px; color:var(--muted); font-size:var(--co-text-meta); }
/* About six rows show; the rest scroll with no scrollbar, and the foot fades while more rows are below (the scroll fade at the end of this sheet). */
.co-agent-menu-rows { max-height:min(344px,52dvh); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
.co-agent-menu-rows::-webkit-scrollbar { display:none; }
.co-agent-menu-pair { display:flex; align-items:stretch; gap:2px; }
.co-agent-menu-pair > button:first-child { flex:1 1 auto; min-width:0; }
.co-agent-menu-list .co-agent-menu-pair > .co-agent-menu-side { flex:none; width:44px; align-items:center; justify-content:center; padding:0; border-left:1px solid var(--border); border-radius:0 var(--co-radius-field) var(--co-radius-field) 0; }
.co-agent-menu-list .co-agent-menu-side .co-icon { margin:0; transform:rotate(-90deg); }
/* Merge's second choice names itself on a phone only: the word beside its chevron. A screen reader hears the button's label, Merge options…. */
.co-agent-menu-side-word { display:none; }
.co-rw-reason { display:grid; gap:6px; margin:0 0 14px; }
.co-rw-reason textarea { font:inherit; color:var(--text); background:var(--bg); border:1px solid var(--border); border-radius:var(--co-radius-control); padding:10px 12px; resize:vertical; min-height:72px; }
.co-rw-reason small { color:var(--muted); font-size:var(--co-text-meta); }
.co-agent-menu-apart { margin-top:6px; padding-top:6px; border-top:1px solid var(--border); }
/* The Commits tab: GitHub's list, plus where the last review stopped. */
@media(max-width:680px) { .co-commits-again.is-pinned { display:none; } }
.co-commits-banner { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px 12px; margin:0 0 14px; padding:10px 14px; border:1px solid color-mix(in srgb,var(--co-warn) 45%,var(--border)); border-radius:var(--co-radius-panel); background:color-mix(in srgb,var(--co-warn) 10%,var(--surface)); font-size:var(--co-text-meta); }
.co-commit-day h4 { margin:18px 0 8px; color:var(--muted); font-size:var(--co-text-meta); font-weight:600; }
/* The first and last rows take the card's corners themselves: the card cuts nothing off, or the last row's tooltips would be lost. */
.co-commit-day ul { margin:0; padding:0; list-style:none; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-commit-day li:first-child { border-start-start-radius:inherit; border-start-end-radius:inherit; }
.co-commit-day li:last-child { border-end-start-radius:inherit; border-end-end-radius:inherit; }
/* The row is one press that opens the commit (its title's button covers it); its controls and its opened message stand above that. */
.co-commit { position:relative; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:start; column-gap:16px; padding:10px 8px 10px 14px; }
.co-commit:hover { background:var(--co-hover-wash); }
.co-commit + .co-commit, .co-commit-seen + .co-commit { border-top:1px solid var(--border); }
.co-commit-main { min-width:0; }
.co-commit-title { display:block; padding:0; border:0; background:none; color:var(--text); font:600 var(--co-text-body)/1.4 var(--font); text-align:left; overflow-wrap:anywhere; cursor:pointer; }
.co-commit-title::after { content:''; position:absolute; inset:0; }
.co-commit-title:focus-visible { outline:0; }
.co-commit-title:focus-visible::after { outline:2px solid var(--accent); outline-offset:-2px; border-radius:var(--co-radius-control); }
.co-commit-toggle > .co-icon { transition:transform .15s; }
.co-commit-toggle[aria-expanded=true] > .co-icon { transform:rotate(180deg); }
.co-commit-body { position:relative; grid-column:1 / -1; max-width:72ch; margin-top:8px; color:var(--muted); font-size:var(--co-text-meta); line-height:1.55; white-space:pre-wrap; overflow-wrap:anywhere; }
.co-commit-meta { display:flex; flex-wrap:wrap; align-items:center; gap:2px 12px; margin:2px 0 0; color:var(--muted); font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; }
.co-commit-agent { display:inline-flex; align-items:center; gap:4px; padding:0 8px; border-radius:var(--co-radius-pill); background:var(--accent-dim,var(--surface-2)); color:var(--co-you-text); font-weight:600; }
.co-commit-stats { white-space:nowrap; }
.co-commit-stats b { font-weight:600; }
.co-commit-open { margin:0 0 12px; }
.co-commit-back { margin:0 0 6px -8px; }
.co-commit-open-line { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.co-commit-open h4 { flex:1; min-width:0; margin:0; padding-top:6px; font-size:var(--co-text-section); font-weight:600; line-height:1.3; letter-spacing:-.015em; overflow-wrap:anywhere; }
.co-commit-checks.is-ok { color:var(--green-text, var(--green)); }
.co-commit-checks.is-bad { color:var(--danger-text, var(--danger)); }
.co-commit-checks.is-warn { color:var(--co-warn); }
.co-commit-side { --gap:max(2px,calc(2 * var(--co-tap-reach))); position:relative; display:flex; align-items:center; gap:var(--gap); }
/* A commit with no message has no chevron: its place stays empty, so the icons line up down the list. It is a margin, so a press there is the row's. */
.co-commits:has(.co-commit-toggle) .co-commit-side:not(:has(.co-commit-toggle)) { margin-right:calc(var(--co-btn-height) + var(--gap)); }
/* Icon buttons are tapped 44 wide on a coarse pointer (button-theme.js): the gap keeps their taps apart. */
@media (any-pointer:coarse) { .co-commit-side { --gap:var(--co-btn-gap); } }
.co-commit-side code { font:var(--co-text-meta) var(--mono,monospace); }
.co-commit-seen { display:flex; align-items:center; gap:10px; padding:6px 14px; border-top:1px dashed var(--accent); color:var(--co-you-text); font-size:var(--co-text-meta); font-weight:600; background:var(--accent-dim,var(--surface-2)); }
@media(max-width:680px) {
 .co-commit { column-gap:8px; padding:10px 6px 10px 12px; }
 .co-commit .co-commit-hash { display:none; }
 .co-commit-open h4 { font-size:var(--co-text-body); line-height:1.4; padding-top:8px; }
}
/* The next step: a badge when something is wrong, the machine's sentence, then the one filled button. */
.co-next-step { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; margin:12px 0 4px; padding:12px 14px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-next-hint { flex:1 1 160px; margin:0; overflow-wrap:anywhere; color:var(--text); font-size:var(--co-text-meta); font-weight:600; line-height:1.45; }
.co-review-stack { display:grid; gap:12px; }
.co-next-pointer { display:block; min-height:44px; padding:0; border:0; background:none; color:inherit; font:inherit; text-align:left; text-decoration:underline; cursor:pointer; }
.co-next-step .co-btn { flex:0 0 auto; }
/* While an agent works, its conversation is a link at the end of the line: plain, so the one filled button stays the next step's. */
/* The link keeps its full tap height without making a one-line box taller. */
.co-next-chat { flex:0 0 auto; min-height:44px; margin:-10px 0; padding:0 2px; border:0; background:none; color:var(--text); font:600 var(--co-text-meta) var(--font); text-decoration:underline; text-underline-offset:3px; cursor:pointer; }
.co-next-chat:focus-visible { outline:2px solid var(--accent); outline-offset:2px; border-radius:var(--co-radius-field); }
/* Phone: the button leaves the panel and pins to the foot of the page, above the safe area. */
.co-decision-bar { display:none; }
@media(max-width:680px) {
 .co-next-step .co-btn { display:none; }
 .co-decision-bar { display:flex; position:sticky; bottom:0; z-index:5; order:99; margin-top:12px; padding:12px 0 calc(12px + env(safe-area-inset-bottom)); justify-content:flex-end; background:var(--bg); border-top:1px solid var(--border); }
}
/* A choice is one line: its icon, then its words. No box around the icon: a boxed icon beside a short word stood out more than the word. */
.co-agent-menu-tile { flex:none; display:grid; place-items:center; width:20px; height:20px; }
.co-agent-menu-list .co-agent-menu-tile .co-icon { margin:0; }
.co-agent-menu-list button.is-rec { background:var(--co-sel-fill); }
.co-agent-menu-list button.is-rec .co-agent-menu-tile .co-icon { color:var(--co-you-text); }
/* A row that cannot run dims its title and tile only: the reason below it keeps the muted text colour (4.5:1 and up). */
.co-agent-menu-list button.is-off { cursor:default; }
.co-agent-menu-list button.is-off strong,.co-agent-menu-list button.is-off .co-agent-menu-tile { opacity:.6; }
.co-agent-menu-list button.is-danger strong,.co-agent-menu-list button.is-danger .co-icon { color:var(--danger-text, var(--danger)); }
.co-agent-menu-list button.is-danger:hover,.co-agent-menu-list button.is-danger:focus-visible { background:color-mix(in srgb,var(--danger) 10%,transparent); }
.co-agent-menu-list:focus { outline:none; }
.co-agent-menu-list button.is-off:hover { background:none; }
.co-agent-menu-list strong { display:block; font-size:var(--co-text-body); font-weight:600; }
.co-agent-menu-list small { display:block; margin-top:2px; color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; }
/* On a phone Actions and Chats share the bottom sheet layout. Actions uses a native modal for protected
   focus, with positioning and the backdrop on the dialog; the nonmodal Chats sheet still has its own scrim. */
.co-agent-menu-scrim,.co-agent-menu-list .co-agent-menu-cancel { display:none; }
@media(max-width:680px) {
  .co-agent-menu-scrim { display:block; position:fixed; inset:0; z-index:29; background:rgba(0,0,0,.7); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); }
  .co-agent-menu .co-agent-menu-list,.co-agent-menu.is-align-start .co-agent-menu-list { position:fixed; top:auto; left:0; right:0; bottom:0; width:auto; max-height:min(90dvh,720px); display:flex; flex-direction:column; overflow:hidden; overscroll-behavior:contain; padding:10px 12px max(14px,env(safe-area-inset-bottom)); border:0; border-top:1px solid color-mix(in srgb,var(--accent) 28%,var(--border)); border-radius:var(--co-radius-window) var(--co-radius-window) 0 0; box-shadow:0 -18px 44px rgba(0,0,0,.55); }
  .co-agent-menu > .co-dialog { position:fixed; inset:auto 0 0; width:auto; max-height:none; margin:0; overflow:hidden; border:0; border-radius:var(--co-radius-window) var(--co-radius-window) 0 0; box-shadow:0 -18px 44px rgba(0,0,0,.55); animation:none; }
  .co-agent-menu > .co-dialog > .co-agent-menu-list { position:static; box-shadow:none; }
  .co-agent-menu-list { scrollbar-width:none; }
  .co-agent-menu-list::-webkit-scrollbar { display:none; }
  /* The handle and the head stay on top and Cancel stays at the foot, above the safe area; only the rows between them scroll (the fade at their foot says there are more). */
  .co-agent-menu-rows { flex:1 1 auto; min-height:0; max-height:none; }
  .co-agent-menu-list::before { content:''; display:block; flex:none; width:44px; height:5px; margin:0 auto 10px; border-radius:var(--co-radius-round); background:var(--co-edge); }
  .co-agent-menu-head { flex:none; }
  /* Plain lines, as on a computer: a box around every choice made one short list look like several cards (owner's note, 2026-12-30). */
  .co-agent-menu-rows button { min-height:48px; }
  .co-agent-menu-list .co-agent-menu-cancel { display:flex; flex:none; align-self:flex-end; margin-top:8px; }
  .co-agent-menu-list .co-agent-menu-pair > .co-agent-menu-side { width:auto; padding:0 12px; gap:6px; }
  .co-agent-menu-side-word { display:inline; font-size:var(--co-text-meta); font-weight:600; }
}

/* The agent review window: protected focus for a consent with public effects. */
/* The Window Rule (DESIGN.md): every pop-up over the page is one blurred, darkened backdrop and one round card with a faint accent edge. */
/* A window is the browser's modal <dialog> (ui/ReviewDialog.jsx): the card is the dialog and the backdrop is its ::backdrop. The user-agent's own padding, colour and size caps are set back, and scrolling over the backdrop or inside the card never reaches the page. */
/* Held while Möbius asks on its own sheet: the backdrop and one line on it, no card. */
.co-dialog.is-bare { outline:none; margin:auto; text-align:center; border:0; background:none; box-shadow:none; color:#fff; font-size:var(--co-text-body); }
.co-dialog::backdrop { background:rgba(0,0,0,.7); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); overflow:hidden; overscroll-behavior:contain; }
.co-dialog { width:min(520px,calc(100% - 40px)); max-width:none; max-height:calc(100% - 80px); margin:auto; padding:0; overflow:auto; overscroll-behavior:contain; scrollbar-width:none; border:1px solid color-mix(in srgb,var(--accent) 28%,var(--border)); border-radius:var(--co-radius-window); background:var(--surface); color:var(--text); box-shadow:0 28px 90px rgba(0,0,0,.42); animation:co-dialog-in .16s ease-out; }
.co-dialog::-webkit-scrollbar { display:none; }
/* A project action (Send to GitHub, Open for review) is a window like the rest: it sits in a .co-dialog and its own card chrome is gone. */
.co-dialog > .co-task-dock { position:relative; margin:0; padding:32px 28px 28px; border:0; background:none; }
.co-task-dock:focus-visible,.co-task-dock [tabindex="-1"]:focus-visible { outline:2px solid var(--accent); outline-offset:-4px; }
.co-task-dock > .co-run-approval { margin:0; overflow:visible; border:0; border-radius:0; background:transparent; text-align:center; }
.co-task-dock > .co-run-approval > header { display:grid; gap:8px; padding:0 0 16px; }
.co-task-dock > .co-run-approval > header small { color:var(--co-you-text); font-size:var(--co-text-meta); font-weight:800; letter-spacing:.08em; }
.co-task-dock > .co-run-approval h3 { margin:0; font-size:var(--co-text-section); font-weight:650; line-height:1.2; letter-spacing:-.03em; }
.co-task-dock > .co-run-approval header p { margin:0; font-size:var(--co-text-body); line-height:1.5; }
.co-task-dock > .co-run-approval .co-run-approval-list { max-height:min(35dvh,320px); border:1px solid var(--border); border-radius:var(--co-radius-panel); text-align:left; }
.co-task-dock > .co-run-approval .co-run-approval-list li { background:var(--bg); }
.co-task-dock > .co-run-approval .co-run-approval-list strong { white-space:normal; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.co-task-dock > .co-run-approval .co-run-approval-actions { justify-content:flex-end; gap:10px; padding:20px 0 0; }
@keyframes co-dialog-in { from { opacity:0; transform:translateY(8px) scale(.985); } to { opacity:1; transform:none; } }
.co-review-window { outline:none; }
.co-rw-head { --rw-edge:28px; position:relative; display:flex; flex-direction:column; align-items:center; gap:6px; padding:calc(var(--rw-edge) + 4px) var(--rw-edge) 4px; text-align:center; }
.co-rw-lines { display:flex; flex-direction:column; align-items:center; gap:6px; min-width:0; max-width:100%; }
.co-rw-head:has(.co-rw-close) .co-rw-lines { padding:0 var(--co-control-height); }
.co-rw-icon { display:grid; place-items:center; width:44px; height:44px; margin-bottom:4px; border-radius:var(--co-radius-round); background:var(--surface-2, var(--surface)); color:var(--text); }
.co-rw-eyebrow { margin:0; color:var(--co-you-text); font-size:var(--co-text-meta); font-weight:800; letter-spacing:.08em; text-transform:uppercase; overflow-wrap:anywhere; }
.co-rw-head h3 { margin:0; font-size:var(--co-text-section); font-weight:650; letter-spacing:-.03em; line-height:1.2; overflow-wrap:anywhere; }
/* The branch line (BranchFlow) under the job: the same markup as the PR page, as two small chips that always share one line.
   A long name gives way in its middle: its start shrinks behind an ellipsis, its end and the target stay whole. */
.co-rw-lines .co-branch-flow { display:flex; flex-direction:row; flex-wrap:nowrap; justify-content:center; align-items:center; gap:6px; max-width:100%; margin:2px 0 0; color:var(--muted); }
.co-rw-lines .co-branch-flow code { display:flex; min-width:0; padding:2px 8px; border:1px solid var(--border); border-radius:var(--co-radius-pill); background:var(--bg); color:var(--text); font-size:var(--co-text-meta); white-space:nowrap; overflow-wrap:normal; }
.co-rw-lines .co-branch-start { min-width:2ch; overflow:hidden; text-overflow:ellipsis; }
.co-rw-lines .co-branch-to { flex:none; }
/* A code chip in running text (a branch in a result line): the same small pill the branch line uses. */
.co-chip-code { padding:2px 8px; border:1px solid var(--border); border-radius:var(--co-radius-pill); background:var(--bg); color:var(--text); font-size:var(--co-text-meta); }
.co-rw-list { width:100%; margin:6px 0 0; padding-left:18px; color:var(--muted); font-size:var(--co-text-meta); text-align:left; }
.co-rw-list li span { display:block; font-size:var(--co-text-meta); }
.co-rw-close { position:absolute; top:10px; right:10px; display:grid; place-items:center; width:var(--co-btn-height); height:var(--co-btn-height); }
.co-rw-body { display:flex; flex-direction:column; gap:18px; padding:20px var(--rw-edge, 28px) 4px; }
.co-rw-choice { display:flex; flex-direction:column; align-items:center; gap:12px; }
.co-rw-choice .co-rw-label { margin:0; }
.co-rw-label.is-centred, .co-rw-note.is-centred { text-align:center; }
.co-rw-checks { list-style:none; margin:0; padding:0; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
.co-rw-checks li + li { border-top:1px solid var(--border); }
.co-rw-check { display:flex; align-items:flex-start; gap:12px; padding:10px 14px; cursor:pointer; }
.co-rw-check input { flex:none; width:18px; height:18px; margin-top:2px; accent-color:var(--accent); cursor:pointer; }
.co-rw-check strong { display:block; font-size:var(--co-text-body); font-weight:600; }
.co-rw-check small { display:block; color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; }
.co-rw-rungs { display:grid; gap:8px; }
.co-rw-rung { display:flex; align-items:flex-start; gap:12px; width:100%; padding:10px 14px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); color:var(--text); text-align:left; font:inherit; cursor:pointer; }
.co-rw-rung i { flex:none; width:16px; height:16px; margin-top:3px; border:2px solid var(--muted); border-radius:50%; }
.co-rw-rung.is-on { border-color:var(--co-focus-edge); background:var(--co-sel-fill); }
.co-rw-rung.is-on i { border-color:var(--accent); background:radial-gradient(circle,var(--accent) 45%,transparent 50%); }
.co-rw-rung strong { display:block; font-size:var(--co-text-body); font-weight:600; }
.co-rw-rung small { display:block; color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; }
.co-rw-rung:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.co-seg { display:flex; width:max-content; max-width:100%; padding:3px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--bg); }
.co-seg button { min-height:var(--co-control-height); padding:0 14px; border:0; border-radius:var(--co-radius-field); background:none; color:var(--muted); font:500 var(--co-text-meta) var(--font); cursor:pointer; }
.co-seg button.is-on { background:var(--surface-2,var(--surface)); color:var(--text); font-weight:600; }
.co-seg button:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }
.co-switch-line { display:flex; align-items:center; justify-content:space-between; gap:12px; min-width:0; cursor:pointer; }
.co-switch-line > strong { min-width:0; font-size:var(--co-text-body); font-weight:600; }
.co-switch-line.is-off { cursor:default; color:var(--muted); }
/* A switch that belongs to the choice above it: a box of its own, narrower than the window's full-width controls. */
.co-switch-line.is-boxed { align-self:center; width:min(100%,340px); padding:14px 16px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
input[type=checkbox].co-switch { appearance:none; -webkit-appearance:none; position:relative; flex:none; width:44px; height:26px; margin:0; border:1px solid var(--border); border-radius:var(--co-radius-round); background:var(--surface-2,var(--surface)); cursor:pointer; transition:background .15s,border-color .15s; }
input[type=checkbox].co-switch::after { content:''; position:absolute; top:3px; left:3px; width:18px; height:18px; border-radius:50%; background:var(--muted); transition:transform .15s,background .15s; }
input[type=checkbox].co-switch:checked { border-color:var(--accent); background:var(--accent); }
input[type=checkbox].co-switch:checked::after { transform:translateX(18px); background:var(--accent-fg,#fff); }
input[type=checkbox].co-switch:disabled { opacity:.45; cursor:default; }
input[type=checkbox].co-switch:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
/* "What happens" is folded: one row that opens the numbered steps. */
.co-rw-fold { border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
.co-rw-fold > summary { display:flex; align-items:center; gap:8px; min-height:44px; padding:0 14px; list-style:none; cursor:pointer; font-size:var(--co-text-body); font-weight:600; }
.co-rw-fold > summary::-webkit-details-marker { display:none; }
.co-rw-fold-chevron { margin-left:auto; color:var(--muted); transition:transform .15s; }
.co-rw-fold[open] .co-rw-fold-chevron { transform:rotate(180deg); }
.co-rw-fold > summary small { color:var(--muted); font-size:var(--co-text-meta); font-weight:400; }
.co-rw-fold > summary:focus-visible { outline:2px solid var(--accent); outline-offset:2px; border-radius:var(--co-radius-panel); }
.co-rw-fold > .co-rw-steps { border:0; background:none; padding-top:4px; }
.co-rw-note,.co-rw-blocker { margin:0; padding:12px 14px; border-radius:var(--co-radius-panel); font-size:var(--co-text-body); }
.co-rw-note { border:1px dashed var(--border); color:var(--muted); }
.co-rw-blocker { background:color-mix(in srgb,var(--co-warn) 12%,transparent); color:var(--text); }
.co-rw-label { margin:0 0 -8px; color:var(--muted); font-size:var(--co-text-meta); font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.co-rw-steps { margin:0; padding:14px; list-style:none; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
.co-rw-steps li { position:relative; display:grid; grid-template-columns:26px minmax(0,1fr); gap:12px; align-items:start; padding:0 0 18px; font-size:var(--co-text-body); line-height:1.45; }
.co-rw-steps li:last-child { padding-bottom:0; }
.co-rw-steps li:not(:last-child)::before { content:''; position:absolute; left:12px; top:28px; bottom:2px; width:2px; border-radius:var(--co-radius-pill); background:var(--border); }
.co-rw-steps b { display:grid; place-items:center; width:26px; height:26px; border:1px solid var(--border); border-radius:50%; background:var(--surface); font-size:var(--co-text-meta); font-weight:700; }
.co-rw-steps li.is-added b { border-color:var(--accent); color:var(--text); }
.co-rw-steps span { padding-top:2px; }
/* The tools are not boxes of their own, so the lock's hover card is placed against the head. */
.co-rw-tools { display:contents; }
.co-rw-seen { position:relative; display:grid; justify-items:center; }
.co-rw-seen.is-public { --seen:var(--co-warn); }
.co-rw-seen.is-private { --seen:var(--green); }
/* The lock (green: nothing reaches GitHub) and the globe (amber: something does) keep their own colour over the quiet button's. */
.co-rw-seen { --co-btn-tone:var(--seen); --co-btn-tone-fill:color-mix(in srgb,var(--seen) 14%,transparent); }
/* "What GitHub sees" is the first line of the foot, centred. Its slow pulse says it can be opened; nothing is under way. */
.co-btn.co-rw-seen-btn { display:flex; gap:8px; padding:0 12px; cursor:help; animation:co-seen-pulse 2.8s ease-in-out infinite; }
@keyframes co-seen-pulse { 0%,100% { box-shadow:0 0 0 0 color-mix(in srgb,var(--seen) 0%,transparent); } 50% { box-shadow:0 0 0 6px color-mix(in srgb,var(--seen) 16%,transparent); } }
/* The card opens above the label, centred on it, with its arrow pointing down at the label. */
.co-rw-seen-card { position:absolute; z-index:3; bottom:calc(100% + 10px); left:50%; width:min(320px,100%); text-align:left; padding:12px 14px; border:1px solid color-mix(in srgb,var(--seen) 40%,var(--border)); border-radius:var(--co-radius-panel); background:var(--surface-2,var(--surface)); box-shadow:0 14px 36px rgba(0,0,0,.4); color:var(--text); font-size:var(--co-text-meta); line-height:1.5; opacity:0; visibility:hidden; transform:translate(-50%,4px); pointer-events:none; transition:opacity .14s ease,transform .14s ease,visibility 0s .14s; }
.co-rw-seen-card::before { content:''; position:absolute; bottom:-6px; left:50%; margin-left:-5px; width:10px; height:10px; border-bottom:1px solid color-mix(in srgb,var(--seen) 40%,var(--border)); border-right:1px solid color-mix(in srgb,var(--seen) 40%,var(--border)); background:var(--surface-2,var(--surface)); transform:rotate(45deg); }
.co-rw-seen-btn:focus-visible + .co-rw-seen-card,.co-rw-seen.is-pinned .co-rw-seen-card { opacity:1; visibility:visible; transform:translate(-50%,0); transition-delay:0s; }
@media (hover:hover) and (pointer:fine) { .co-rw-seen-btn:hover + .co-rw-seen-card { opacity:1; visibility:visible; transform:translate(-50%,0); transition-delay:0s; } }
.co-rw-facts { margin:0; padding:2px 14px; list-style:none; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
.co-rw-facts li { display:grid; grid-template-columns:20px minmax(0,1fr); gap:10px; align-items:start; padding:10px 0; font-size:var(--co-text-body); line-height:1.45; }
.co-rw-facts li + li { border-top:1px solid var(--border); }
.co-rw-facts .co-icon { margin-top:2px; }
.co-rw-facts .is-ok .co-icon { color:var(--green-text, var(--green)); }
.co-rw-facts .is-warn .co-icon { color:var(--co-warn); }
.co-rw-facts .is-bad .co-icon { color:var(--danger-text, var(--danger)); }
.co-rw-head.is-done .co-rw-icon { background:color-mix(in srgb,var(--green) 16%,transparent); color:var(--green-text, var(--green)); }
.co-rw-lede { margin:0; color:var(--muted); font-size:var(--co-text-body); line-height:1.5; text-align:center; }
/* The two lines a window speaks in once you have pressed the action. Both sit in the middle, under the centred head:
   working is quieter than the words around it (the light in ui/Shine.jsx passes over it), the result is plain text
   with the PR number bold and the branch as a chip. */
.co-rw-status { margin:0; padding:4px 0 24px; color:var(--muted); font-size:var(--co-text-body); font-weight:550; letter-spacing:.005em; line-height:1.5; text-align:center; }
.co-rw-result { margin:0 0 4px; font-size:var(--co-text-body); line-height:1.5; text-align:center; }
.co-rw-result b { font-weight:700; font-variant-numeric:tabular-nums; }
/* The result arrives once: the check pops in and draws itself, the title and the line rise after it. */
@media (prefers-reduced-motion:no-preference) {
 .co-rw-head.is-done .co-rw-icon { animation:co-pop .42s cubic-bezier(.2,1.4,.4,1) both; }
 .co-rw-head.is-done .co-rw-icon path { stroke-dasharray:24; stroke-dashoffset:24; animation:co-draw .32s .22s ease-out forwards; }
 .co-rw-head.is-done h3 { animation:co-rise .3s .12s ease-out both; }
 .co-rw-result { animation:co-rise .34s .3s ease-out both; }
 .co-sync-result { animation:co-rise .3s ease-out both, co-fade-out .5s 5.5s ease-in forwards; }
 .co-sync-result-check path { stroke-dasharray:24; stroke-dashoffset:24; animation:co-draw .32s .12s ease-out forwards; }
}
@keyframes co-pop { from { transform:scale(.5); opacity:0; } to { transform:none; opacity:1; } }
@keyframes co-draw { to { stroke-dashoffset:0; } }
/* What a Sync changed: one quiet line under the header that rises in with its check and fades out before it is removed. */
.co-sync-result-slot { width:100%; padding-inline:36px; }
.co-sync-result { display:flex; align-items:center; gap:8px; max-height:48px; margin:0; padding:8px 0 10px; overflow:hidden; color:var(--muted); font-size:var(--co-text-meta); line-height:1.4; }
.co-sync-result b { color:var(--text); font-weight:700; font-variant-numeric:tabular-nums; }
.co-sync-result-check { flex:none; color:var(--green-text, var(--green)); }
@media(max-width:680px) { .co-sync-result-slot { padding-inline:18px; } }
/* It fades and folds away, so what is under it moves up smoothly instead of jumping. */
@keyframes co-fade-out { to { opacity:0; max-height:0; padding-block:0; } }
@keyframes co-rise { from { opacity:0; transform:translateY(5px); } to { opacity:1; transform:none; } }
.co-split { position:relative; display:inline-flex; }
.co-split .co-split-main { border-top-right-radius:0; border-bottom-right-radius:0; }
.co-split .co-split-more { min-width:40px; padding:0 10px; border-top-left-radius:0; border-bottom-left-radius:0; border-left:1px solid var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent)); }
.co-split .co-split-more > .co-icon { transition:transform .15s; }
.co-split .co-split-more[aria-expanded=true] > .co-icon { transform:rotate(180deg); }
.co-split-list { right:0; left:auto; }
.co-record-send .co-split-list { right:auto; left:0; }
.co-split .co-split-main { white-space:nowrap; }
.co-run-primary > .co-split { min-width:112px; }
@media(max-width:680px) { .co-workspace .co-run-primary { flex-wrap:wrap; } .co-run-primary > .co-split { grid-column:1 / -1; justify-self:start; margin-top:2px; } .co-workspace .co-run-primary > .co-split .co-btn { max-width:none; } .co-split-list { width:max-content; max-width:calc(100vw - 60px); } }
.co-agent-menu-group { margin:8px 0 2px; padding:4px 10px 0; color:var(--muted); font-size:var(--co-text-meta); font-weight:650; }
.co-agent-menu-group:first-child { margin-top:2px; }
.co-rw-reasons { display:grid; gap:8px; }
.co-rw-reason { display:block; width:100%; min-height:48px; padding:0 16px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); color:var(--text); font:600 var(--co-text-body) var(--font); text-align:left; cursor:pointer; }
@media (hover:hover) { .co-rw-reason:hover { border-color:var(--co-hover-edge); background:var(--co-hover-wash); } }
.co-rw-reason:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
.co-rw-foot { position:sticky; bottom:0; z-index:1; display:flex; flex-direction:column; gap:14px; margin-top:6px; padding:16px var(--rw-edge,28px) var(--rw-edge,28px); background:var(--surface); }
.co-rw-foot > p { margin:0; color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; text-align:center; }
.co-rw-actions { display:flex; justify-content:flex-end; gap:10px; }
.co-rw-versions { margin:0; font-size:var(--co-text-meta); color:var(--muted); }
.co-rw-versions p { margin:6px 0 0; }
/* An agent window is as tall as what is in it, up to the screen (owner's choice, 8 Dec 2026: no empty space when everything is folded,
   and room for five or six models when the Agent list opens). Past that the head and the foot stay put and the middle scrolls
   without a scrollbar (its foot fades while more is below: the scroll fade at the end of this sheet). */
.co-dialog[open]:has(> .co-review-window.is-sized) { display:flex; height:fit-content; max-height:min(1100px,calc(100% - 80px)); overflow:hidden; }
.co-dialog > .co-review-window.is-sized { flex:1 1 auto; display:flex; flex-direction:column; min-width:0; min-height:0; }
.co-dialog > .co-review-window.is-sized > .co-rw-body { flex:1 1 auto; min-height:0; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; padding-bottom:20px; }
.co-dialog > .co-review-window.is-sized > .co-rw-body::-webkit-scrollbar { display:none; }
.co-dialog > .co-review-window.is-sized > .co-rw-body > * { flex-shrink:0; }
.co-dialog > .co-review-window.is-sized > .co-rw-foot { position:static; margin-top:0; }
/* A bulk selection lists every PR in the head, which sits outside the scrolling middle: the list scrolls in its own box, so the head stays compact and the foot stays on screen. */
.co-dialog > .co-review-window.is-sized > .co-rw-head .co-rw-list { max-height:min(168px,24vh); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
.co-selection-page .co-review-window { border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
@media(max-width:680px) {
 .co-dialog { width:calc(100% - 24px); max-height:calc(100% - 12px - max(22px,env(safe-area-inset-bottom))); margin:auto auto max(22px,env(safe-area-inset-bottom)); }
 .co-dialog[open]:has(> .co-review-window.is-sized) { max-height:calc(100% - 12px - max(22px,env(safe-area-inset-bottom))); }
 .co-rw-head { --rw-edge:20px; }
  .co-rw-icon { width:40px; height:40px; }
 .co-rw-foot { margin-top:0; padding-top:14px; }
 /* Cancel left of the main button, both at their own width at the trailing edge. Labels too long to share the line wrap, the main button on top. */
 .co-rw-actions { flex-wrap:wrap-reverse; }
 .co-dialog > .co-task-dock { padding:24px 20px 20px; }
 .co-task-dock > .co-run-approval .co-run-approval-actions { display:flex; flex-direction:column-reverse; align-items:flex-end; }
}
/* Too narrow for the label beside the choices: the choices take their own full line. */
@media(max-width:450px) {
 .co-rw-choice .co-seg { width:100%; }
 .co-rw-choice .co-seg button { flex:1; padding:0 8px; }
}
@media(prefers-reduced-motion:reduce) {
 .co-dialog,.co-icon.is-spinning { animation:none; }
 .co-rw-seen-card { transition:none; }
 input[type=checkbox].co-switch,input[type=checkbox].co-switch::after,.co-agent-menu-button > .co-icon:last-child,.co-chats-button > .co-icon:last-child { transition:none; }
 .co-btn.co-rw-seen-btn { animation:none; }
}
/* The merge queue: each repository's own, in merge order, the place standing where a list has the PR's state. */
.co-queue + .co-queue, .co-queue + .co-pr-box { margin-top:16px; }
.co-queue > h3 { display:flex; align-items:center; gap:7px; margin:0 0 8px; color:var(--muted); font:650 var(--co-text-meta) var(--font); }
.co-queue > h3 code { font:var(--co-text-meta) var(--mono,monospace); }
.co-queue-place { flex:none; display:inline-grid; place-items:center; min-width:18px; height:18px; box-sizing:border-box; padding:0 4px; border-radius:var(--co-radius-round); background:color-mix(in srgb,var(--text) 14%,transparent); color:var(--text); font-size:var(--co-text-chip); font-weight:650; line-height:1; font-variant-numeric:tabular-nums; }
/* Stats: four figures, then the charts two to a row. Colours follow GitHub's: merged, opened, closed, starred. */
.co-stat-tiles { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin:16px 0 12px; }
.co-stat { padding:12px 14px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-stat dt { color:var(--muted); font-size:var(--co-text-meta); }
.co-stat dd { margin:4px 0 0; font-size:var(--co-text-section); font-weight:650; line-height:1.25; font-variant-numeric:tabular-nums; }
.co-stat dd small { display:block; margin-top:2px; color:var(--muted); font-size:var(--co-text-chip); font-weight:400; }
.co-charts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.co-chart { --co-tone:var(--accent-text, var(--accent)); margin:0; padding:12px 14px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-chart figcaption { display:flex; align-items:baseline; justify-content:space-between; gap:12px; min-height:1.5em; }
.co-chart h4 { flex:none; margin:0; font-size:var(--co-text-body); font-weight:600; }
.co-chart figcaption p { margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--muted); font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; }
.co-chart figcaption b { color:var(--text); font-weight:600; }
.co-chart .is-merged { --co-tone:var(--accent-text, var(--accent)); }
.co-chart .is-opened { --co-tone:var(--co-warn); }
.co-chart .is-closed { --co-tone:var(--green-text, var(--green)); }
.co-chart .is-star { --co-tone:var(--co-warn); }
.co-chart-plot { position:relative; height:132px; margin:12px 0 6px; border-bottom:1px solid var(--border); background:linear-gradient(var(--border),var(--border)) 0 0 / 100% 1px no-repeat,linear-gradient(var(--border),var(--border)) 0 50% / 100% 1px no-repeat; }
.co-chart-scale { position:absolute; inset:0; z-index:1; color:var(--muted); font-size:var(--co-text-chip); line-height:1; pointer-events:none; }
.co-chart-scale > span { position:absolute; left:0; top:4px; padding-right:4px; background:var(--surface); }
.co-chart-scale > span + span { top:calc(50% + 4px); }
.co-chart-scale > span.is-low { top:auto; bottom:4px; background:none; }
.co-chart-bars { position:absolute; inset:0; display:flex; }
.co-chart-bars > span { flex:1; display:flex; align-items:flex-end; justify-content:center; gap:2px; transition:opacity .15s; }
.co-chart-bars > span.is-dim { opacity:.45; }
.co-chart-bars i { flex:0 1 18px; border-radius:var(--co-radius-chip) var(--co-radius-chip) 0 0; background:var(--co-tone); }
.co-chart-line { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
.co-chart-line polyline { fill:none; stroke:var(--co-tone); stroke-width:2px; stroke-linejoin:round; }
.co-chart-line polygon { fill:color-mix(in srgb,var(--co-tone) 14%,transparent); }
.co-chart-point { position:absolute; width:9px; height:9px; margin:-4.5px; border-radius:50%; background:var(--co-tone); box-shadow:0 0 0 2px var(--surface); }
.co-chart-stretches { position:absolute; inset:0; z-index:2; display:flex; margin:0; padding:0; list-style:none; }
.co-chart-stretches > li { flex:1; }
.co-chart-foot { display:flex; justify-content:space-between; gap:12px; color:var(--muted); font-size:var(--co-text-chip); }
.co-chart-legend { display:inline-flex; gap:12px; }
.co-chart-legend > span { display:inline-flex; align-items:center; gap:5px; }
.co-chart-legend i { width:8px; height:8px; border-radius:50%; background:var(--co-tone); }
.co-mergers { margin-top:12px; }
.co-mergers ol { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px 28px; margin:10px 0 2px; padding:0; list-style:none; }
.co-mergers li { display:grid; grid-template-columns:auto minmax(0,1fr) auto; align-items:center; gap:2px 10px; font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; }
.co-mergers li > .co-gh-avatar { grid-row:span 2; }
.co-merger-name { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.co-mergers li > i { grid-column:2 / -1; height:4px; border-radius:var(--co-radius-round); background:color-mix(in srgb,var(--text) 8%,transparent); }
.co-mergers li > i > i { display:block; height:100%; border-radius:inherit; background:var(--co-tone); }
@media(max-width:900px) { .co-stat-tiles { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:680px) { .co-charts, .co-mergers ol { grid-template-columns:minmax(0,1fr); } .co-stat-tiles, .co-charts { gap:8px; } }
@media(prefers-reduced-motion:reduce) { .co-chart-bars > span { transition:none; } }
/* Project tabs: one tab per job under the project controls. */
.co-project-tabs { margin:20px 0 0; }
.co-tab-count { color:var(--muted); font-size:var(--co-text-chip); font-weight:500; font-variant-numeric:tabular-nums; }
/* A PR's tabs as on GitHub: an icon before the word and its count in a soft pill. On a phone the icon and count stand over the word, so all
   five fit side by side with their whole names (owner's request, 2026-12-30). */
.co-detail-tabs .co-tab-count { padding:1px 7px; border-radius:var(--co-radius-round); background:color-mix(in srgb,var(--text) 10%,transparent); }
.co-tab-icon { flex:none; }
@media(max-width:680px) {
 .co-detail-tabs { justify-content:space-between; }
 .co-detail-tabs > button { display:grid; grid-template-columns:repeat(3,auto); grid-template-rows:20px auto; align-content:center; justify-content:center; gap:1px 4px; min-height:52px; padding:0 2px; font-size:var(--co-text-chip); }
 .co-detail-tabs > button > * { grid-row:1; }
 .co-detail-tabs > button > .co-tab-word { grid-row:2; grid-column:1 / -1; justify-self:center; }
 .co-detail-tabs > button::after { left:2px; right:2px; }
 .co-detail-tabs .co-tab-count { padding:0; background:none; }
 /* The checks say how they stand with their dot, which takes the icon's place. */
 .co-detail-tabs > button:has(> .co-tab-dot) > .co-tab-icon { display:none; }
}
.co-project-tabpanel { padding-top:16px; }
.co-workspace .co-project-tabpanel > .co-public-work { margin-top:0; }
.co-project-tabpanel > .co-cycle-outlet { margin-top:0; }
.co-project-tabpanel > .co-work-progress-row { margin-bottom:8px; }
.co-mywork-empty { margin:0 0 14px; color:var(--muted); font-size:var(--co-text-body); }
/* The one row of filters (ui/FilterLine.jsx), drawn as bubbles wherever a list has them (owner's choice, 2026-12-24): the chosen one is
   filled with the text colour, its count with it. Where they do not all fit, the row slides sideways under its edge fade. */
.co-pr-filters { display:flex; gap:8px; overflow-x:auto; scrollbar-width:none; margin:0 0 10px; padding:2px; }
.co-pr-filters::-webkit-scrollbar { display:none; }
/* A filter is drawn as tall as a button and tapped 44 tall by a finger; the row clips what reaches past it, so it holds that much inside its edge. */
@media (any-pointer:coarse) { .co-pr-filters { margin-block:-4px 6px; padding-block:6px; } .co-pr-filters button { position:relative; } .co-pr-filters button::before { content:''; position:absolute; inset:calc(50% - 22px) 0; } }
.co-pr-filters button { flex:0 0 auto; display:inline-flex; align-items:center; gap:6px; min-height:var(--co-btn-height); padding:0 12px; border:1px solid var(--border); border-radius:var(--co-radius-round); background:none; color:var(--muted); font:600 var(--co-text-meta) var(--font); cursor:pointer; transition:color .15s,background .15s,border-color .15s; }
@media (hover:hover) { .co-pr-filters button:hover { color:var(--text); } }
.co-pr-filters button[aria-pressed=true] { border-color:var(--text); background:var(--text); color:var(--bg); }
.co-pr-filters button:focus-visible { outline:2px solid var(--accent); outline-offset:0; } /* the row clips past its 2px padding */
.co-pr-filter-count { font-variant-numeric:tabular-nums; }
.co-pr-filters button.is-empty:not([aria-pressed=true]) { opacity:.55; }

/* Projects list: what kind each project is, and quiet apps folded away. */
.co-source-row-id { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.co-quiet-projects { border-top:1px solid var(--border); }
.co-quiet-projects > summary { display:flex; align-items:center; gap:10px; min-height:52px; padding:0 12px; color:var(--muted); font-size:var(--co-text-body); font-weight:500; list-style:none; cursor:pointer; }
.co-quiet-projects > summary::-webkit-details-marker { display:none; }
.co-quiet-projects > summary b, .co-source-group-label.is-counted b { font-weight:500; font-variant-numeric:tabular-nums; }
.co-quiet-projects > summary .co-icon { margin-left:auto; transition:transform .15s; }
.co-quiet-projects[open] > summary .co-icon { transform:rotate(180deg); }
.co-quiet-projects > summary:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; border-radius:var(--co-radius-field); }
@media(prefers-reduced-motion:reduce) { .co-quiet-projects > summary .co-icon { transition:none; } }

/* ---- The Desk home: side rail, views, one card per app ---- */
.co-desk { display:grid; grid-template-columns:248px minmax(0,1fr); gap:28px; align-items:start; }
.co-desk-pane { min-width:0; }
/* The rail is exactly as tall as the room under the header (106px is the header, the page's own padding and a margin), so the foot row (Settings)
   always sits at the bottom of the side list, however many repositories are shown above it. Only the repositories scroll, without a scrollbar
   (owner's choice, 8 Dec 2026: Settings does not float, and does not leave the screen when the list is unfolded). The negative margin is the
   64px the page keeps under its content: the rail fills the screen without making a page that fits scroll. */
.co-rail { position:sticky; top:8px; display:flex; flex-direction:column; gap:2px; height:calc(100dvh - 106px); margin-bottom:-64px; overflow:hidden; padding:2px; }
.co-rail-item { display:flex; align-items:center; gap:10px; width:100%; min-height:var(--co-control-height); padding:6px 10px; border:0; border-radius:var(--co-radius-control); background:none; color:var(--text); font:500 var(--co-text-body) var(--font); text-align:left; cursor:pointer; }
@media (hover:hover) { .co-rail-item:hover { background:var(--co-hover-wash); } }
.co-rail-item[aria-current] { background:var(--co-sel-fill); color:var(--text); font-weight:600; }
.co-rail-item .co-icon { color:var(--muted); flex:0 0 auto; }
.co-rail-item[aria-current] .co-icon { color:var(--text); }
.co-rail-label { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.co-rail-count { flex:0 0 auto; min-width:22px; padding:0 7px; border-radius:var(--co-radius-round); background:var(--surface-2); color:var(--text); font:600 var(--co-text-chip)/22px var(--font); text-align:center; }
.co-rail-count.is-you { background:var(--accent-dim, var(--surface-2)); color:var(--co-you-text); }
.co-rail-glyph { width:20px; height:20px; border-radius:var(--co-radius-pill); flex:0 0 auto; }
.co-rail-views,.co-rail-projects { display:flex; flex-direction:column; gap:2px; }
/* The projects are a block of their own under the four views (finding 2). */
.co-rail-projects { flex:1 1 auto; min-height:0; margin-top:22px; padding-top:6px; border-top:1px solid var(--border); overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; }
.co-rail-projects::-webkit-scrollbar { display:none; }
.co-rail-views { flex:none; }
/* As tall as its Add button, which the opening frame does not have yet. */
.co-rail-headrow { box-sizing:border-box; min-height:calc(var(--co-control-height) + 8px); display:flex; align-items:center; justify-content:space-between; gap:8px; padding-top:8px; margin-bottom:6px; } /* 6px and the search's own room under it, so Add's 44px tap never reaches it */
.co-rail-head { margin:0; padding:0 10px; color:var(--muted); font:700 var(--co-text-meta) var(--font); letter-spacing:.05em; text-transform:uppercase; }
.co-rail-headrow .co-repository-trigger { flex:none; }
.co-rail-search { margin:0 0 6px; }
.co-rail-status { margin:0; padding:2px 10px 6px; color:var(--muted); font-size:var(--co-text-meta); }
/* The fold and the way to the full page: quiet rows in the list's own rhythm, the chevron turning as the rest opens or closes. */
.co-rail-more { display:flex; align-items:center; gap:8px; width:100%; min-height:var(--co-control-height); padding:6px 10px; border:0; border-radius:var(--co-radius-control); background:none; color:var(--muted); font:500 var(--co-text-meta) var(--font); text-align:left; cursor:pointer; }
@media (hover:hover) { .co-rail-more:hover { background:var(--co-hover-wash); color:var(--text); } }
.co-rail-more[aria-current] { background:var(--co-sel-fill); color:var(--text); font-weight:600; }
.co-rail-more:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-rail-more .co-icon { transition:transform .16s; }
.co-rail-more[aria-expanded=true] .co-icon { transform:rotate(180deg); }
.co-rail-rule { height:1px; margin:6px 10px; border:0; background:var(--border); }
.co-rail-projects .co-repository-trigger.is-lookup { margin-top:4px; }
/* The Add repository window: its words sit in the shared window body; the field and the answer under it read left to right. */
.co-add-body { gap:12px; }
.co-add-label { font-size:var(--co-text-meta); font-weight:600; }
.co-add-body input { min-width:0; width:100%; min-height:var(--co-tap-height); padding:10px 12px; font:400 var(--co-text-entry) var(--font); color:var(--text); background:var(--bg); border:1px solid var(--border); border-radius:var(--co-radius-field); transition:border-color .12s, box-shadow .12s; }
.co-add-body input::placeholder { color:var(--muted); }
.co-add-body input:focus-visible { outline:none; border-color:var(--co-focus-edge); box-shadow: 0 0 0 1px var(--co-focus-edge); }
.co-add-answer { display:flex; flex-direction:column; gap:10px; min-height:44px; }
.co-add-line { margin:0; color:var(--muted); font-size:var(--co-text-meta); line-height:1.5; }
.co-add-line.is-found > .co-icon { flex:none; color:var(--green-text, var(--green)); }
.co-add-line.is-found { display:flex; align-items:center; gap:8px; padding:12px; border:1px solid var(--border); border-radius:var(--co-radius-field); background:var(--bg); color:var(--text); }
.co-add-choices { margin:0; padding:0; list-style:none; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); overflow:hidden; }
.co-add-choices li + li { border-top:1px solid var(--border); }
.co-add-choices button { display:flex; flex-direction:column; align-items:flex-start; gap:2px; width:100%; min-height:var(--co-tap-height); padding:8px 12px; border:0; background:none; color:var(--text); font:500 var(--co-text-body) var(--font); text-align:left; cursor:pointer; overflow-wrap:anywhere; }
@media (hover:hover) { .co-add-choices button:hover { background:var(--co-hover-wash); } }
.co-add-choices button[aria-pressed=true] { background:var(--co-sel-fill); font-weight:600; }
.co-add-choices button:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-add-choices span { color:var(--muted); font-size:var(--co-text-meta); font-weight:400; }

.co-rail-foot { flex:none; padding-top:8px; border-top:1px solid var(--border); } /* the Settings row: the .co-rail-item.is-settings class is only a marker, it carries no style of its own */

/* Phone only: the four views as text tabs (.co-tabs) in their own row under the header, the word first and its count after it; the chosen
   one is kept in view (Desk.jsx).
   Scrolling down slides the row away and scrolling up brings it back (content-first-noise-reduction); a browser without
   scroll-state queries keeps it where it is. */
.co-desk-chips { display:none; position:sticky; top:0; z-index:5; margin:0 0 10px; background:var(--bg); }
.co-desk-seg > button { gap:5px; }
.co-desk-seg button b { color:inherit; font-variant-numeric:tabular-nums; }
/* The tabs' hairline is the only one: while they show (on the opening frame too), the header draws none above them. */
@media(max-width:980px) { .co-root:has(.co-desk-under:not([data-covered]) > .co-desk-chips, .co-desk-pane > [inert] > .co-desk-chips) .co-header::after { display:none; } }
@media(max-width:980px) {
 .co-page { container:co-page / scroll-state; }
 @container co-page scroll-state((scrolled: bottom) and (scrollable: top)) { .co-desk-chips { transform:translateY(-100%); } }
 /* Keyboard focus keeps the bar in view; a tapped view button keeps no focus ring, so it does not pin the bar. */
 .co-desk-chips:has(:focus-visible) { transform:none; }
}
@media(max-width:980px) and (prefers-reduced-motion:no-preference) { .co-desk-chips { transition:transform .2s ease-out; } }
/* The search, with the repository choice beside it on a list that spans several (ui/RepositorySelect.jsx). */
.co-desk-find { display:flex; align-items:center; gap:8px; margin:0 0 16px; }
.co-desk-find .co-search { flex:1; margin:0; }
.co-desk-find .co-search input { text-overflow:ellipsis; }
.co-repo-select { position:relative; flex:0 1 auto; min-width:0; display:flex; align-items:center; }
.co-repo-select select { appearance:none; box-sizing:border-box; max-width:260px; width:100%; min-height:var(--co-control-height); padding:0 32px 0 12px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--surface); color:var(--text); font:500 var(--co-text-body) var(--font); text-overflow:ellipsis; cursor:pointer; }
.co-repo-select select:focus-visible { outline:none; border-color:var(--co-focus-edge); box-shadow:0 0 0 1px var(--co-focus-edge); }
.co-repo-select .co-icon { position:absolute; right:11px; color:var(--muted); pointer-events:none; }
@media(max-width:680px) { .co-repo-select { flex:0 0 40%; } }
@media(max-width:980px) { .co-view-heading.is-bare { min-height:0; margin:0; } }
.co-newdot { display:inline-block; flex:0 0 auto; width:7px; height:7px; border-radius:50%; background:var(--accent); }
/* The one search field (ui/SearchField.jsx): a filled surface, a thin edge, the magnifier, Clear while there is text;
   a stronger neutral edge on focus. Classes beside .co-search only place it. */
.co-search { display:flex; align-items:center; gap:8px; min-width:0; min-height:var(--co-control-height); margin:0 0 16px; padding:0 4px 0 12px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--surface); color:var(--muted); transition:border-color .12s, box-shadow .12s; }
.co-search:focus-within { border-color:var(--co-focus-edge); color:var(--text); box-shadow: 0 0 0 1px var(--co-focus-edge); }
.co-search input { flex:1; min-width:0; height:calc(var(--co-control-height) - 2px); padding:0; border:0; background:none; color:var(--text); font:400 var(--co-text-body) var(--font); outline:none; appearance:none; }
.co-search input::placeholder { color:var(--muted); }
.co-search input::-webkit-search-cancel-button { display:none; }
.co-search:has(input:disabled) { opacity:.5; }
/* The button is a full tap tall and wide (44px); the field's 1px edge and the tap's reach are taken back with a negative margin so the field stays one control tall.
   Only the 36px circle behind the 16px icon is drawn, so it looks as small as before and a thumb still hits it. */
.co-search-clear { position:relative; isolation:isolate; flex:none; display:grid; place-items:center; width:var(--co-tap-height); height:var(--co-tap-height); margin:calc(-1px - var(--co-tap-reach)) 0; padding:0; border:0; background:none; color:var(--muted); cursor:pointer; }
.co-search-clear::before { content:''; position:absolute; z-index:-1; inset:4px; border-radius:var(--co-radius-round); }
.co-search-go { position:relative; isolation:isolate; flex:none; display:grid; place-items:center; width:var(--co-tap-height); height:var(--co-tap-height); margin:calc(-1px - var(--co-tap-reach)) 0; padding:0; border:0; background:none; color:var(--text); cursor:pointer; }
.co-search-go::before { content:''; position:absolute; z-index:-1; inset:4px; border-radius:var(--co-radius-round); }
.co-search-go:disabled { color:var(--muted); cursor:default; }
.co-search-clear:hover,.co-search-clear:focus-visible,.co-search-go:hover,.co-search-go:focus-visible { color:var(--text); outline:none; }
.co-search-clear:hover::before,.co-search-clear:focus-visible::before,.co-search-go:hover::before,.co-search-go:focus-visible::before { background:var(--surface-2,var(--bg)); }
.co-pr-list-controls .co-search { margin:0; flex:1; }
@media(prefers-reduced-motion:reduce) { .co-search { transition:none; } .co-rail-more .co-icon { transition:none; } }
.co-desk-envelopes { display:flex; flex-direction:column; gap:16px; }
.co-envelope { border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); overflow:hidden; }
.co-source-tag { color:var(--muted); font-size:var(--co-text-meta); font-weight:500; }
.co-envelope-body { border-top:1px solid var(--border); }
.co-envelope-body > * + * { border-top:1px solid var(--border); }
/* A desk row: the quiet line that names it and the title are its one button, stretched over the whole row; the facts are under it and the row's own
   button at the end, lifted above that. On a phone the button stands beside the facts, so the title has the full width. */
.co-desk-item { position:relative; box-sizing:border-box; min-height:var(--co-desk-row-height); display:grid; grid-template-columns:minmax(0,1fr) auto; grid-template-areas:"row act" "foot act" "note note"; align-content:center; align-items:center; column-gap:14px; padding:11px 14px; }
.co-desk-item:not(:has(> .co-desk-row-foot)) { min-height:60px; }
.co-desk-item:hover { background:var(--co-hover-wash); }
.co-desk-row { grid-area:row; display:flex; align-items:flex-start; gap:10px; min-width:0; padding:0; border:0; background:none; color:var(--text); font:inherit; text-align:left; cursor:pointer; }
.co-desk-row::after { content:''; position:absolute; inset:0; }
.co-desk-row:focus-visible { outline:none; }
.co-desk-item:has(> .co-desk-row:focus-visible) { outline:2px solid var(--accent); outline-offset:-2px; }
.co-desk-row.is-static { cursor:default; }
.co-desk-row.is-static::after { content:none; }
.co-desk-row-over { color:var(--muted); font-size:var(--co-text-meta); line-height:1.4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
/* The app's own icon leads the row (owner's request, 2026-12-29), so apps are told apart at a glance in a list that mixes them; the PR's state stands in the line that names it. */
.co-desk-glyph { flex:none; width:28px; height:28px; margin-top:3px; border-radius:var(--co-radius-field); }
.co-desk-row-line { display:flex; align-items:center; gap:6px; min-width:0; }
.co-desk-row-line > .co-icon, .co-desk-row-line > .co-gh-state { flex:none; }
.co-desk-row-foot { grid-area:foot; min-width:0; padding:4px 0 0 38px; }
.co-desk-row-act { grid-area:act; position:relative; z-index:1; }
.co-desk-row-foot .co-row-problem { flex:0 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; }
.co-desk-item .co-desk-row-title { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; white-space:normal; overflow-wrap:anywhere; }
/* On a phone the button already says what a status beside it would, and the two do not fit; what is wrong stays. */
@media(max-width:680px) { .co-desk-item:has(.co-desk-row-act) .co-row-status:not(.is-good, .is-changes) { display:none; } }
@media(max-width:680px) { .co-desk-item { grid-template-areas:"row row" "foot act" "note note"; column-gap:10px; padding:10px 12px; } .co-desk-row-foot { padding-top:6px; } }
.co-desk-row-main { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.co-desk-row-title { font-size:var(--co-text-body); font-weight:600; line-height:1.4; }
.co-desk-row-title .co-newdot { margin-right:7px; vertical-align:2px; }
/* A phone reads a moment short (4m), both forms are in the page (TimeAgo short). */
.co-time-short { display:none; }
.co-desk-order { font-variant-numeric:tabular-nums; }
/* How a point, a reviewer or an answer stands: coloured words. Only what blocks is a badge (DESIGN.md, The Badge Rule). */
.co-desk-chip { font-size:var(--co-text-chip); font-weight:600; color:var(--muted); }
.co-desk-chip.is-you { color:var(--co-you-text); }
.co-desk-chip.is-blocker { padding:1px 8px; border-radius:var(--co-radius-pill); background:color-mix(in srgb, var(--danger) 14%, transparent); color:var(--co-blocker-text); }
.co-desk-chip.is-waiting { color:var(--co-warn-text); }
.co-desk-chip.is-ready { color:var(--co-ready-text); }
.co-desk-merged-icon { color:var(--muted); margin-top:3px; }
.co-row-facts .co-pr-comments { display:inline-flex; min-width:0; padding:0; }
.co-last-word { display:inline-flex; align-items:center; gap:4px; margin-left:2px; }
.co-day + .co-day { margin-top:18px; }
.co-day h3 { margin:0 0 8px; color:var(--muted); font:650 var(--co-text-meta) var(--font); }
.co-desk-row-over b { color:var(--text); font-weight:650; }
.co-directory-add { margin:18px 0 0; }
.co-desk-back { display:inline-flex; align-items:center; gap:7px; min-height:40px; padding:6px 10px 6px 4px; margin:0 0 6px -4px; border:0; border-radius:var(--co-radius-field); background:none; color:var(--muted); font:600 var(--co-text-body) var(--font); cursor:pointer; }
.co-desk-back:hover { color:var(--text); background:var(--co-hover-wash); }
.co-pull-page .co-public-work.is-page { margin-top:0; }
.co-public-work.is-page .co-pr-detail { border:0; padding:0; }
/* The page scrolls as one: the PR page's comments never get their own inner
   scrollbar, and long comment lists fold behind Show all instead. */
.co-public-work.is-page .co-pr-detail-body { height:auto; min-height:0; max-height:none; overflow:visible; }
/* Over the top of the open tab while what it shows is out of date. The line has no height, so nothing moves, and it stays in sight while
   the tab scrolls. Only another version of the code says so at once: most other reads are in before this line would show. */
.co-part-updating { position:sticky; top:30px; z-index:4; display:flex; justify-content:center; align-items:flex-end; height:0; margin:0; pointer-events:none; animation:co-part-updating .15s 1s both; }
.co-part-updating.is-now { animation-delay:0s; }
.co-part-updating > span { flex:none; margin-bottom:-6px; padding:0 10px; border:1px solid var(--border); border-radius:var(--co-radius-pill); background:var(--surface); color:var(--text); font-size:var(--co-text-meta); line-height:20px; }
@keyframes co-part-updating { from { opacity:0; } }
.co-comments-toggle { display:block; width:fit-content; margin:2px auto 10px; padding:8px 16px; }
/* Read review brings a comment to the top: below the phone's sticky title. */
.co-gh-comment { scroll-margin-top:64px; }
.co-pr-feedback-flag { display:flex; align-items:center; gap:8px; margin:8px 0 2px; padding:9px 13px; border-radius:var(--co-radius-control); font:500 var(--co-text-meta) var(--font); border:1px solid var(--border); }
.co-pr-feedback-flag b { font-weight:650; }
.co-pr-feedback-flag span { color:var(--muted); }
.co-pr-feedback-flag.is-blocker { border-color:color-mix(in srgb,var(--danger) 35%,var(--border)); background:color-mix(in srgb,var(--danger) 7%,var(--surface)); }
.co-pr-feedback-flag.is-blocker b, .co-pr-feedback-flag.is-blocker .co-icon { color:var(--danger-text, var(--danger)); }
.co-pr-feedback-flag.is-news { border-color:color-mix(in srgb,var(--accent) 30%,var(--border)); background:color-mix(in srgb,var(--accent) 6%,var(--surface)); }
.co-pr-feedback-flag.is-news b { color:var(--text); }
.co-pr-feedback-flag.is-news .co-icon { color:var(--accent); }
.co-escalation { flex-wrap:wrap; }
.co-escalation .co-flag-text { flex:1 1 220px; }
.co-escalation-reason { flex:1 1 100%; margin:0; color:var(--text); font-weight:400; line-height:1.5; overflow-wrap:anywhere; white-space:pre-wrap; }
/* Plain text cut to four lines until Show full message; the text stays in the page. */
.co-clamped-text { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:4; line-clamp:4; overflow:hidden; }
.co-clamped-text.is-open { display:block; }
.co-btn.co-clamped-toggle { flex:none; margin:-6px 0 0; padding-inline:0; }
.co-escalation-actions { flex:1 1 100%; display:grid; gap:14px; }
.co-escalation-act { display:flex; flex-direction:column; align-items:flex-start; gap:4px; }
.co-escalation-help { flex:1 1 100%; margin:0; color:var(--muted); font-weight:400; line-height:1.45; }
.co-escalation-error { flex:1 1 100%; margin:0; color:var(--danger-text, var(--danger)); }
.co-copy-id { white-space:nowrap; flex:0 0 auto; border:1px solid var(--border); border-radius:var(--co-radius-pill); padding:1px 7px; background:var(--surface-2,var(--surface)); color:var(--muted); font:500 var(--co-text-meta) var(--mono,monospace); cursor:pointer; }
@media (hover:hover) { .co-copy-id:hover { color:var(--text); border-color:var(--co-hover-edge); } }
/* List rows at rest: the checkbox and Assign only when wanted. */
.co-pr-row .co-pr-select { opacity:0; transition:opacity .12s; }
.co-pr-row:hover .co-pr-select, html[data-input="keyboard"] .co-pr-row:has(:focus-visible) .co-pr-select, .co-pr-row.is-selected .co-pr-select, .co-pr-box.has-selection .co-pr-row .co-pr-select { opacity:1; }
.co-pr-assign.is-quiet { opacity:0; transition:opacity .12s; }
.co-pr-row:hover .co-pr-assign.is-quiet, html[data-input="keyboard"] .co-pr-row:has(:focus-visible) .co-pr-assign.is-quiet { opacity:1; }
.co-pr-aside { gap:2px; }
.co-pr-headline { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
.co-pr-headline .co-pr-open { flex:1; min-width:0; }
.co-pr-assign.is-quiet span { display:none; }
.co-pr-assign.co-pr-request.is-quiet span { display:inline; }
@media (hover:none) { .co-pr-row .co-pr-select, .co-pr-assign.is-quiet { opacity:1; } .co-pr-assign.is-quiet span { display:inline; } }
@media (prefers-reduced-motion:reduce) { .co-pr-row .co-pr-select, .co-pr-assign.is-quiet { transition:none; } }
.co-edits-head { display:flex; align-items:center; justify-content:space-between; gap:10px 16px; flex-wrap:wrap; margin:0 0 12px; }
.co-edits-head p { margin:0; font-size:var(--co-text-body); }
.co-edits-head small { display:block; color:var(--muted); font-size:var(--co-text-meta); }
.co-edits-head .co-btn { gap:8px; }
.co-project-edits .co-project-files { border-top:0; }
.co-rail-total { flex:0 0 auto; padding-right:7px; color:var(--muted); font:500 var(--co-text-meta)/22px var(--font); font-variant-numeric:tabular-nums; }
.co-desk-row-line > .co-desk-attention-icon { color:var(--muted); }
/* The changed files stand on the page itself: no box and no fill, only a hairline under the head and between the files (the owner's choice,
   2026-12-25). An open file's diff is part of its row, so it draws no box either. */
.co-pull-files-head { display:flex; align-items:center; gap:8px 14px; min-height:52px; border-bottom:1px solid var(--border); }
.co-files-total { display:flex; gap:0 10px; flex:none; margin:0 auto 0 0; color:var(--muted); font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; white-space:nowrap; }
.co-files-total strong { color:var(--text); font-weight:600; }
.co-pull-files-head .co-file-search { flex:0 1 320px; margin:0; }
.co-file-disclosure { border-bottom:1px solid var(--border); }
.co-file-disclosure > summary { display:flex; align-items:center; gap:10px; box-sizing:border-box; min-height:var(--co-control-height); padding:0 4px; list-style:none; font-size:var(--co-text-meta); cursor:pointer; }
.co-file-disclosure > summary::-webkit-details-marker { display:none; }
.co-file-disclosure > summary:hover { background:var(--co-hover-wash); }
.co-file-disclosure > summary:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-file-disclosure > summary > .co-icon { flex:none; color:var(--muted); transform:rotate(-90deg); }
.co-file-disclosure[open] > summary > .co-icon { transform:none; }
.co-file-disclosure > p { margin:0; padding:8px 4px 12px; color:var(--muted); font-size:var(--co-text-meta); }
.co-file-disclosure > .diff-view { border-width:1px 0 0; border-radius:0; }
.co-file-name { flex:1; min-width:0; color:var(--muted); overflow-wrap:anywhere; }
.co-file-name > strong { color:var(--text); font-weight:600; }
.co-file-status { flex:0 0 auto; color:var(--muted); font-size:var(--co-text-meta); font-style:normal; }
.co-file-stat { display:inline-flex; gap:8px; flex:0 0 auto; font:600 var(--co-text-meta) var(--mono,monospace); font-variant-numeric:tabular-nums; }
.co-file-disclosure .co-file-stat { display:grid; grid-template-columns:repeat(2,minmax(5ch,max-content)); gap:4px; font-family:var(--font); line-height:inherit; text-align:right; }
.co-file-stat > .is-none { color:var(--muted); font-weight:500; }
.co-file-add { color:var(--green-text, var(--green)); }
.co-file-del { color:var(--danger-text, var(--danger)); }
@media(max-width:680px) {
 .co-pr-detail-actions { flex-wrap:nowrap; }
 .co-pr-detail .co-tab-more { display:none; }
 .co-pr-detail .co-detail-tabs { gap:2px; }
 .co-pull-files-head { flex-wrap:wrap; }
 .co-pull-files-head .co-file-search { order:1; flex-basis:100%; margin-bottom:6px; }
 .co-file-disclosure > summary { min-height:48px; }
 /* A narrow row has the name first and its folder under it. */
 .co-file-name { display:flex; flex-direction:column-reverse; }
 .co-file-name > span { font-size:var(--co-text-chip); }
}
.co-markdown .co-md-image { display:flex; align-items:center; gap:10px; width:max-content; max-width:100%; min-height:var(--co-control-height); margin:6px 0; padding:10px 14px; border:1px dashed var(--co-edge); border-radius:var(--co-radius-control); background:var(--surface); color:var(--text); font-size:var(--co-text-meta); text-decoration:none; overflow-wrap:anywhere; }
.co-markdown .co-md-image::before { content:'🖼'; flex:none; font-size:var(--co-text-section); }
.co-markdown .co-md-image::after { content:'Opens on GitHub ↗'; flex:none; margin-left:auto; padding-left:8px; color:var(--muted); }
@media (hover:hover) { .co-markdown .co-md-image:hover { border-color:var(--co-hover-edge); } }
.co-markdown .co-md-image.is-loading { box-sizing:border-box; width:min(100%,520px); min-height:200px; justify-content:center; border-style:solid; border-color:var(--border); color:var(--muted); text-align:center; }
.co-markdown .co-md-image.is-loading::before,.co-markdown .co-md-image.is-loading::after { content:none; }
/* A picture is the point of a description: as wide as the text allows, and tall enough to read a phone's screen (owner's request, 2026-12-30). */
.co-markdown .co-md-photo { display:block; width:fit-content; max-width:100%; margin:8px 0; padding:0; border:1px solid var(--border); border-radius:var(--co-radius-field); background:var(--surface); overflow:hidden; cursor:zoom-in; line-height:0; }
.co-markdown .co-md-photo img { display:block; width:auto; height:auto; max-width:100%; max-height:min(560px,70dvh); }
.co-markdown :is(p,li):has(.co-md-photo,.co-md-image) { max-width:none; }
.co-markdown td:has(.co-md-photo,.co-md-image) { vertical-align:top; padding:8px; }
.co-markdown td > .co-md-photo { margin:0 auto; }
/* Side by side pictures (a table) keep a size worth looking at on a phone: the table slides sideways, and the next picture shows at its edge. */
@media(max-width:680px) { .co-markdown table:has(.co-md-photo,.co-md-image) td { min-width:62vw; } }
@media (hover:hover) { .co-markdown .co-md-photo:hover { border-color:var(--co-hover-edge); } }
.co-markdown .co-md-photo:focus-visible { border-color:var(--accent); }
.co-picture-viewer { box-sizing:border-box; width:100vw; max-width:none; height:100dvh; max-height:none; margin:0; padding:0; border:0; background:transparent; color:var(--text); }
.co-picture-viewer[open] { display:grid; grid-template:auto minmax(0,1fr) / minmax(0,1fr); }
.co-picture-viewer::backdrop { background:color-mix(in srgb,var(--bg) 92%,transparent); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); }
.co-picture-tools { display:flex; align-items:center; gap:var(--co-btn-gap); padding:max(10px,env(safe-area-inset-top)) 14px 10px; }
.co-picture-tools > p { flex:1; min-width:0; margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--muted); font-size:var(--co-text-meta); }
.co-picture-tools > p b { color:var(--text); font-weight:600; font-variant-numeric:tabular-nums; }
.co-picture-back > .co-icon { transform:scaleX(-1); }
.co-picture-stage { display:grid; grid-template-columns:minmax(0,1fr); min-height:0; overflow:auto; padding:0 14px max(14px,env(safe-area-inset-bottom)); }
.co-picture-stage > button { display:block; max-width:100%; min-height:0; margin:auto; padding:0; border:0; background:none; cursor:zoom-in; line-height:0; }
.co-picture-stage img { display:block; max-width:100%; max-height:calc(100dvh - 96px); border-radius:var(--co-radius-field); object-fit:contain; }
/* Its own size: a wide screenshot is read by sliding over it. */
.co-picture-stage.is-full { grid-template-columns:auto; }
.co-picture-stage.is-full > button { max-width:none; cursor:zoom-out; }
.co-picture-stage.is-full img { max-width:none; max-height:none; }
/* Inline discussions and Related issues & PRs are not comments: a rule and a
   quiet heading separate each from the conversation above it. */
.co-related-section { margin-top:18px; padding-top:16px; border-top:1px solid var(--border); }
.co-related-section > h4 { margin:0 0 10px; color:var(--muted); font:650 var(--co-text-meta) var(--font); text-transform:uppercase; letter-spacing:.04em; }
.co-related-list { display:flex; flex-direction:column; gap:8px; margin:8px 0 4px; }
.co-related-row { display:flex; align-items:flex-start; gap:10px; padding:10px 13px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--surface); color:var(--text); text-decoration:none; overflow-wrap:anywhere; }
@media (hover:hover) { a.co-related-row:hover { border-color:var(--co-hover-edge); background:color-mix(in srgb,var(--surface-2,var(--surface)) 55%,var(--surface)); } }
.co-related-row .co-related-icon { flex:0 0 auto; margin-top:2px; }
.co-related-icon.is-pull { color:var(--green-text, var(--green)); }
.co-related-icon.is-issue { color:var(--co-warn); }
.co-related-main { display:flex; flex-direction:column; gap:2px; min-width:0; }
.co-related-main strong { font-size:var(--co-text-body); font-weight:620; }
.co-related-main small { color:var(--muted); font-size:var(--co-text-meta); }
.co-gh-description .co-skel { border:0; }
.co-desc-body { position:relative; overflow:hidden; max-height:32em; }
.co-desc-body.is-open { max-height:none; }
/* The fade says there is more, so text that fits has none. */
.co-desc-body.is-cut::after { content:''; position:absolute; left:0; right:0; bottom:0; height:30px; background:linear-gradient(transparent,var(--co-clamp-fade,var(--surface))); pointer-events:none; }
.co-skel { border:1px solid var(--border); border-radius:var(--co-radius-panel); overflow:hidden; }
.co-pr-box .co-skel, .co-review-box .co-skel { border:0; border-radius:0; }
.co-skel-row { display:flex; align-items:flex-start; gap:12px; box-sizing:border-box; min-height:var(--co-row-height); padding:12px 14px; }
.co-skel.is-desk .co-skel-row { min-height:var(--co-desk-row-height); gap:10px; }
.co-skel.is-desk .co-skel-row i { width:28px; height:28px; margin-top:3px; border-radius:var(--co-radius-field); }
.co-skel-row + .co-skel-row { border-top:1px solid var(--border); }
.co-skel-row i, .co-skel-row b { display:block; border-radius:var(--co-radius-pill); background:color-mix(in srgb,var(--text) 13%,transparent); animation:co-skel-pulse 1.4s ease-in-out infinite; }
.co-skel-row i { flex:none; width:16px; height:16px; border-radius:50%; margin-top:2px; }
.co-skel-row span { flex:1; display:grid; gap:9px; }
.co-skel-row b { width:62%; height:12px; }
.co-skel-row b + b { width:38%; height:9px; }
.co-skel-row:nth-child(2n) b { width:48%; }
.co-skel-row:nth-child(2n) b + b { width:44%; }
@keyframes co-skel-pulse { 0%,100% { opacity:.55; } 50% { opacity:1; } }
/* A page opens in place: it fades in and never slides, so nothing seems to jump (first-use feedback, 8 Dec 2026). */
@keyframes co-pane-in { from { opacity:0; } to { opacity:1; } }
.co-workspace,.co-pull-page,.co-desk-envelopes,.co-directory,.co-stage-empty { animation:co-pane-in .16s ease-out; }
@media(prefers-reduced-motion:reduce) { .co-skel-row i, .co-skel-row b { animation:none; } .co-workspace,.co-pull-page,.co-desk-envelopes,.co-directory,.co-stage-empty { animation:none; } }
@media(prefers-reduced-motion:reduce) { .co-commit-toggle > .co-icon { transition:none; } }
.co-pr-detail .co-gh-pr-title { margin:0; padding:0; font-size:var(--co-text-section); font-weight:600; line-height:1.3; letter-spacing:-.015em; }
/* A PR page grows with the pane (the header never moves); the lists keep one reading column (about 960px) and so do the
   PR page's reading tabs. Only Files changed uses the whole width, so a comment is never a 2000px line. */
.co-projects-view:has(.co-pull-page) { max-width:none; }
.co-pr-detail { --co-read-width:960px; }
.co-pr-detail .co-next-step, .co-pr-page .co-gh-description, .co-pr-page-next, .co-pr-detail .co-pr-feedback-flag, .co-pr-detail-body:not([data-tab="files"]) > * { max-width:var(--co-read-width); }
/* The comet frame: a faint base frame, with one comet travelling along it while an agent works. */
.co-frame { position:relative; border-radius:var(--frame-radius,12px); }
.co-frame[data-frame="reviewing"] { background:color-mix(in srgb,var(--accent) 5%,transparent); }
.co-frame-svg { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; overflow:visible; z-index:2; }
.co-frame-track { fill:none; stroke:var(--accent); stroke-opacity:.26; }
.co-frame[data-frame="reviewing"] .co-frame-svg { filter:drop-shadow(0 0 3px color-mix(in srgb,var(--accent) 80%,transparent)); }
.co-frame-comet { fill:none; stroke:var(--accent); stroke-linecap:butt; animation:co-comet 15s linear infinite; }
@keyframes co-comet { from { stroke-dashoffset:var(--L); } to { stroke-dashoffset:calc(var(--L) - var(--lap)); } }
@media(prefers-reduced-motion:reduce) { .co-frame-comet { animation:none; } .co-arc { animation:none; } }
/* A list row under review (ReviewFrame with look="wave"): no ring inside the flat row. A soft wave of light spreads from the status icon over the
   whole row, then rests, and the row keeps a faint wash (the owner's choice, 2026-11-24). The layer clips the wave so the row itself
   never clips its Actions menu. Under reduced motion the wave never runs and the wash is stronger, so the row still reads as at work.
   A run of rows starts a beat apart, so the light travels down the list. Only opacity and transform move. */
.co-frame.co-frame-row { border-radius:0; background:color-mix(in srgb,var(--accent) 3%,transparent); }
.co-pr-list > .co-frame-row:last-child { border-radius:0 0 var(--co-radius-field) var(--co-radius-field); }
.co-ripple { position:absolute; inset:0; z-index:2; overflow:hidden; border-radius:inherit; pointer-events:none;
  --ripple-core:color-mix(in srgb,color-mix(in srgb,var(--accent) 55%,var(--text)) 30%,transparent); --ripple-edge:color-mix(in srgb,var(--accent) 16%,transparent); }
.co-ripple::before { content:""; position:absolute; left:calc(var(--ripple-x) - var(--ripple-d) / 2); top:calc(var(--ripple-y) - var(--ripple-d) / 2); width:var(--ripple-d); height:var(--ripple-d); border-radius:50%;
  background:radial-gradient(circle closest-side,transparent 52%,var(--ripple-edge) 70%,var(--ripple-core) 84%,transparent 100%); opacity:0; transform:scale(.01); }
/* A pane opened inside a working row (the Assign panel, a run, the detail pane) grows the frame, and the wave sized to the far corner would wash across what you read and type. Stop the wave while the row holds a pane; the pane carries its own at-work cue. */
.co-frame-row:has(.co-task-content) > .co-ripple { display:none; }
.co-frame-row:nth-child(3n+2) { --ripple-delay:.45s; }
.co-frame-row:nth-child(3n) { --ripple-delay:.9s; }
@media(prefers-reduced-motion:no-preference) { .co-ripple::before { animation:co-ripple 3.8s cubic-bezier(.3,.1,.3,1) var(--ripple-delay,0s) infinite; } }
@media(prefers-reduced-motion:reduce) { .co-frame.co-frame-row { background:color-mix(in srgb,var(--accent) 8%,transparent); } }
/* Forced colours flatten the wash and the wave to nothing, and a working list row has no chip, so it would lose every at-work cue the ring used to give.
   Mark the row with a system-colour outline instead. */
@media(forced-colors:active) { .co-ripple { display:none; } .co-frame-row { outline:2px solid Highlight; outline-offset:-2px; } }
@keyframes co-ripple { 0% { transform:scale(.01); opacity:0; } 10% { opacity:1; } 72% { transform:scale(1); opacity:0; } 100% { transform:scale(1); opacity:0; } }
/* A smooth gradient ring that fades out behind its head, like the comet. */
.co-arc { display:inline-block; width:14px; height:14px; flex:none; border-radius:50%; background:conic-gradient(from 0deg,transparent 0%,color-mix(in srgb,var(--accent) 35%,transparent) 40%,var(--accent) 100%); -webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 2.6px),#000 calc(100% - 2.2px)); mask:radial-gradient(farthest-side,transparent calc(100% - 2.6px),#000 calc(100% - 2.2px)); animation:co-arc-spin 1.05s linear infinite; will-change:transform; }
/* Both ends are the same kind of transform, so the browser turns it by rotating. */
@keyframes co-arc-spin { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
/* The Review tab. */
.co-review-box { display:grid; gap:12px; padding:16px 18px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-reviewers { display:grid; gap:6px; margin:0 0 12px; padding:14px 0 0; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); overflow:hidden; }
.co-reviewers > header { padding:0 18px; }
.co-reviewers > header h4 { display:flex; align-items:center; gap:8px; margin:0; font-size:var(--co-text-body); letter-spacing:-.01em; }
.co-reviewers ul { display:grid; margin:0; padding:0; list-style:none; }
.co-reviewers li + li { border-top:1px solid var(--border); }
/* A row whose person wrote a review is a button that opens it; the last column is its arrow, kept free on a row without one so the words line up. */
.co-reviewer { display:grid; grid-template-columns:auto minmax(0,1fr) auto 14px; align-items:center; gap:4px 12px; box-sizing:border-box; width:100%; min-height:var(--co-tap-height); padding:10px 18px; border:0; background:none; color:var(--text); font:inherit; text-align:left; }
button.co-reviewer { cursor:pointer; }
@media (hover:hover) { button.co-reviewer:hover { background:var(--co-hover-wash); } }
button.co-reviewer:active { background:color-mix(in srgb,var(--text) 10%,transparent); }
button.co-reviewer:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-reviewer > .co-icon { color:var(--muted); }
.co-reviewer-who { display:grid; min-width:0; }
.co-reviewer-who strong { font-size:var(--co-text-body); overflow-wrap:anywhere; }
.co-reviewer-who small { color:var(--muted); font-size:var(--co-text-meta); font-variant-numeric:tabular-nums; }
.co-reviewer .co-row-status { font-size:var(--co-text-meta); line-height:1.5; }
.co-reviewers-error { margin:0 0 12px; color:var(--muted); }
@media(max-width:680px) {
 .co-reviewer { grid-template-columns:auto minmax(0,1fr) 14px; padding-inline:14px; }
 .co-reviewers > header { padding-inline:14px; }
 .co-reviewer .co-row-status { grid-area:2 / 2; justify-self:start; }
 .co-reviewer > .co-icon { grid-area:1 / 3; }
}
.co-review-box > h4, .co-review-head h4 { margin:0; font-size:var(--co-text-body); letter-spacing:-.01em; }
.co-review-head { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; }
.co-review-head .co-review-version { margin-left:auto; color:var(--muted); font:var(--co-text-meta) var(--mono,monospace); }
.co-review-elapsed { color:var(--muted); font-variant-numeric:tabular-nums; font-size:var(--co-text-meta); }
.co-review-note { margin:0; color:var(--muted); font-size:var(--co-text-meta); }
.co-run-tag { margin:0 0 2px; color:var(--muted); font-size:var(--co-text-meta); font-weight:600; letter-spacing:.01em; }
.co-review-actions { display:flex; flex-wrap:wrap; justify-content:flex-start; gap:var(--co-btn-gap) 8px; }
.co-review-box > .co-btn, .co-review-box .co-review-actions .co-btn { margin-left:0; }
.co-review-box.is-clear { border-color:color-mix(in srgb,var(--green) 40%,var(--border)); }
.co-review-box.is-changes { border-color:color-mix(in srgb,var(--danger) 40%,var(--border)); }
.co-review-box.is-verdict { border-color:color-mix(in srgb,var(--co-warn) 45%,var(--border)); }
.co-tab-dot.is-waiting { background:var(--co-warn); }
/* A saved Respond-to-feedback answer (ResponseCard): each point and how it ended, the replies word for word, the steps Post takes. */
.co-response-points .co-desk-chip { justify-self:start; white-space:nowrap; }
.co-response-points { display:grid; gap:10px; margin:0; padding:0; list-style:none; }
.co-response-points li { display:grid; grid-template-columns:6.5rem minmax(0,1fr); gap:4px 10px; align-items:start; }
.co-response-point { display:grid; gap:2px; min-width:0; padding-top:1px; font-size:var(--co-text-body); line-height:1.45; overflow-wrap:anywhere; }
.co-response-point small { color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; }
.co-response-point code, .co-response-commits code { font:var(--co-text-meta) var(--mono,monospace); }
.co-response-reply { margin-top:10px; padding:10px 12px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--bg); }
.co-response-reply > small { display:block; margin-bottom:6px; color:var(--muted); font-size:var(--co-text-meta); }
.co-response-commits { display:grid; gap:4px; margin:10px 0; padding:0; list-style:none; font-size:var(--co-text-meta); }
.co-response-plan h5 { margin:0 0 6px; color:var(--muted); font-size:var(--co-text-meta); font-weight:650; }
.co-response-steps { display:grid; gap:4px; margin:0; padding-left:22px; font-size:var(--co-text-body); line-height:1.45; }
.co-response-steps.is-going { padding-left:0; list-style:none; }
.co-response-steps.is-going li { display:flex; align-items:flex-start; gap:8px; }
.co-step-mark { display:grid; place-items:center; flex:none; width:18px; height:18px; margin-top:2px; border:1.5px solid var(--border); border-radius:50%; }
.co-response-steps li.is-done .co-step-mark { border-color:var(--green); color:var(--green-text, var(--green)); }
.co-response-steps li.is-todo { color:var(--muted); }
.co-response-links { display:flex; flex-wrap:wrap; gap:6px 14px; margin:8px 0 0; padding:0; list-style:none; font-size:var(--co-text-meta); }
.co-response-links a { color:var(--text); }
.co-response-fresh { margin:0; font-size:var(--co-text-meta); }
.co-response .co-task-details { margin-top:6px; }
.co-response-shots { display:grid; gap:12px; margin:10px 0; padding:0; list-style:none; }
.co-response-shots li { display:grid; gap:4px; min-width:0; }
.co-response-shots img { box-sizing:border-box; max-width:100%; height:auto; }
.co-response-shots small { color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; overflow-wrap:anywhere; }
.co-response-shots code { font:var(--co-text-meta) var(--mono,monospace); }
@media(max-width:680px) { .co-response-points li { grid-template-columns:1fr; } }
.co-response.is-posted, .co-response.is-stale { background:var(--bg); }
/* "Your choice": the questions of an answer that waits on the owner (ChoicePicker). The same picker sits on the Review tab's card and in
   a follow-up agent's hand-back, so every colour comes from the theme and the hand-back's muted text rule is answered below. */
.co-choice-list { display:grid; gap:10px; margin:10px 0 0; }
.co-choice-q { display:grid; gap:6px; padding:12px 14px; border:1px solid var(--border); border-radius:var(--co-radius-control); background:var(--surface); }
.co-choice-head { display:flex; flex-wrap:wrap; align-items:center; gap:4px 8px; color:var(--muted); font-size:var(--co-text-meta); }
.co-choice-head code { font:var(--co-text-meta) var(--mono,monospace); overflow-wrap:anywhere; }
.co-choice-title { margin:2px 0 0; font-size:var(--co-text-body); font-weight:650; line-height:1.4; overflow-wrap:anywhere; }
.co-choice-ask { margin:0 0 4px; color:var(--muted); font-size:var(--co-text-meta); line-height:1.5; overflow-wrap:anywhere; }
.co-choice-opt { display:flex; align-items:flex-start; gap:10px; min-height:44px; box-sizing:border-box; padding:10px 12px; border:1px solid var(--border); border-radius:var(--co-radius-field); background:var(--surface); cursor:pointer; }
.co-choice-opt:hover { border-color:color-mix(in srgb,var(--muted) 55%,var(--border)); }
.co-choice-opt.is-picked { border-color:var(--co-focus-edge); background:var(--co-sel-fill); }
/* The selected fill is also a count's own fill, so in the current rail row a plain count or letter tile takes the page surface. */
.co-rail-item[aria-current] .co-rail-count:not(.is-you),.co-rail-item[aria-current] .co-project-icon:not(.has-image) { background:var(--surface); }
.co-choice-opt:has(input:focus-visible) { outline:2px solid var(--accent); outline-offset:2px; }
.co-choice-opt input[type=radio] { flex:none; width:18px; height:18px; margin:2px 0 0; accent-color:var(--accent); cursor:pointer; }
.co-choice-body { display:grid; gap:4px; flex:1; min-width:0; }
.co-choice-label { font-size:var(--co-text-body); font-weight:600; line-height:1.4; overflow-wrap:anywhere; }
.co-choice-detail { color:var(--muted); font-size:var(--co-text-meta); line-height:1.45; overflow-wrap:anywhere; }
.co-choice-label .co-desk-chip { margin-left:4px; }
.co-choice-facts { font-size:var(--co-text-chip); font-weight:600; }
.co-choice-text { box-sizing:border-box; width:100%; min-height:64px; padding:8px 10px; border:1px solid var(--border); border-radius:var(--co-radius-field); background:var(--bg); color:var(--text); font:inherit; font-size:var(--co-text-entry); line-height:1.45; resize:vertical; }
.co-choice-rest { margin:0; color:var(--muted); font-size:var(--co-text-meta); }
.co-choice-foot { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px 16px; margin-top:12px; }
.co-choice-foot > small { color:var(--muted); font-size:var(--co-text-meta); }
.co-escalation .co-choice-list, .co-escalation .co-choice-foot { flex:1 1 100%; }
.co-escalation .co-choice-q span.co-choice-label, .co-escalation .co-choice-q span.co-choice-body { color:var(--text); }
.co-escalation .co-choice-q span.co-choice-detail, .co-escalation .co-choice-q .co-choice-head > span:not(.co-desk-chip) { color:var(--muted); }
.co-response-point small[data-choice] { display:flex; flex-wrap:wrap; align-items:center; gap:4px 6px; }

@media(max-width:980px) {
  .co-desk { display:block; }
  .co-rail { display:none; }
  .co-btn.co-toolbar-settings { display:inline-flex; }
  /* The tabs are the header's second line, at every width that has them: no tall desktop header and no page margin stands between the two. */
  .co-header { min-height:52px; padding-block:4px; }
  .co-projects-view { padding-top:8px; }
  .co-desk-chips { display:block; margin-top:-6px; }
  /* The lit segment already names the view, so the title only stays for screen readers; its line holds the filter. */
  .co-view-heading h2 { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0, 0, 0, 0); white-space:nowrap; border:0; } /* the .co-visually-hidden recipe, on a phone only */
}

/* Phone layout: full titles at a calmer size, details on one line, and edges
   that look scrollable on purpose. Rules above 680px are untouched. */
.co-branch-to { display:inline-flex; align-items:center; flex:0 1 auto; min-width:0; max-width:100%; gap:7px; }
.co-flag-text { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 8px; min-width:0; }
.co-pr-feedback-flag { align-items:flex-start; }
.co-pr-feedback-flag > .co-icon { margin-top:3px; flex:0 0 auto; }
.co-copy-id { display:inline-grid; place-items:center; width:32px; height:32px; margin-left:auto; padding:0; border:0; border-radius:var(--co-radius-field); background:none; }
.co-copy-id:hover { background:var(--co-hover-wash); }
.co-pr-sticky { display:none; }
@property --co-fade-end { syntax:'<length>'; inherits:false; initial-value:0px; }
@keyframes co-fade-end { 0%,96% { --co-fade-end:28px; } 100% { --co-fade-end:0px; } }
@media(max-width:680px) {
 .co-pr-detail { display:flex; flex-direction:column; }
 /* The title leads on a phone, then the state and its sentence, and the Following line right under them. */
 .co-pr-detail .co-gh-pr-head { order:-2; padding-right:0; }
 .co-pr-detail .co-gh-pr-sub { order:-2; margin:6px 0 0; }
 .co-pr-detail .co-follow-line { order:-2; margin:6px 0 0; }
 .co-pull-page > .co-desk-back { margin-bottom:0; }
 .co-pr-detail .co-gh-pr-title { font-size:var(--co-text-section); line-height:1.28; }
 .co-pr-detail-actions { flex-wrap:wrap; gap:var(--co-btn-gap) 8px; margin:12px 0 10px; }
 /* Tighter sides so Actions, Request review, Assign and the GitHub link share one row on a phone rather than leaving the link alone on a second. */
 .co-pr-detail-actions .co-btn:not(.co-tip) { padding-inline:10px; }
 .co-pr-detail .co-markdown { font-size:var(--co-text-body); line-height:1.5; }
 /* The PR description reads smaller on a phone than the rest of the page: 13px text, 12px code. Nothing else may use these two tokens. */
 .co-desc-content .co-markdown { font-size:var(--co-text-reading); line-height:1.5; }
 .co-gh-description .co-desc-body:not(.is-open) { max-height:24em; }
 .co-desc-content .co-markdown h1,.co-desc-content .co-markdown h2,.co-desc-content .co-markdown h3 { font-size:var(--co-text-meta); }
 .co-desc-content .co-markdown code { font-size:var(--co-text-code); }
 .co-gh-comment > .co-markdown, .co-gh-comment > div { padding:10px 12px; }
 .co-gh-comment > header { padding:6px 8px 6px 12px; }
 .co-pr-title { font-size:var(--co-text-body); line-height:1.38; }
 .co-desk-row-title { font-size:var(--co-text-body); line-height:1.38; }
 .co-branch-flow { display:flex; flex-direction:column; align-items:flex-start; gap:3px; }
 .co-attn-show, .co-attn-hide, .co-attn[open] .co-attn-hide { display:none; }
 .co-pr-sticky { display:block; position:sticky; top:0; z-index:6; order:-3; height:0; margin-inline:-16px; }
 .co-part-updating { top:74px; }
 .co-pr-sticky > button { position:absolute; inset:0 0 auto 0; display:flex; align-items:center; gap:8px; width:100%; min-height:44px; padding:0 16px; border:0; border-bottom:1px solid var(--border); background:var(--surface); color:var(--text); font:600 var(--co-text-body) var(--font); text-align:left; cursor:pointer; opacity:0; visibility:hidden; transform:translateY(-6px); transition:opacity .14s ease-out,transform .14s ease-out,visibility 0s .14s; }
 .co-pr-sticky[data-shown=true] > button { opacity:1; visibility:visible; transform:none; transition-delay:0s; }
 .co-sticky-text { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
 .co-sticky-text i { margin-right:6px; color:var(--muted); font-style:normal; font-weight:500; }
 .co-sticky-mark { flex:0 0 auto; color:var(--muted); }
 .co-sticky-mark.is-blocker { color:var(--danger-text, var(--danger)); }
 .co-sticky-mark.is-news { color:var(--accent-text, var(--accent)); }
 .co-sticky-mark.is-clear { color:var(--green-text, var(--green)); }
}
@supports (animation-timeline: scroll()) {
 .co-agent-menu-rows, .co-dialog > .co-review-window.is-sized > .co-rw-body { -webkit-mask-image:linear-gradient(180deg,#000 calc(100% - var(--co-fade-end)),transparent); mask-image:linear-gradient(180deg,#000 calc(100% - var(--co-fade-end)),transparent); animation:co-fade-end linear both; animation-timeline:scroll(self block); }
 @media(max-width:680px) {
  .co-tabs, .co-pr-filters { -webkit-mask-image:linear-gradient(90deg,#000 calc(100% - var(--co-fade-end)),transparent); mask-image:linear-gradient(90deg,#000 calc(100% - var(--co-fade-end)),transparent); animation:co-fade-end linear both; animation-timeline:scroll(self inline); }
 }
}
@media(prefers-reduced-motion:reduce) { .co-pr-sticky > button { transition:none; } }
/* The quiet update: a row that arrives fades in once; a status that changed is replaced in its place with one soft
   highlight. Opacity and colour only, so reduced motion changes nothing about them. */
@keyframes co-row-arrive { from { opacity:0; } to { opacity:1; } }
@keyframes co-chip-changed { from { box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 38%,transparent); } to { box-shadow:0 0 0 3px transparent; } }
.co-desk-item.is-arriving { animation:co-row-arrive .32s ease-out; }
.co-row-status.is-changed, .co-row-problem.is-changed { border-radius:var(--co-radius-pill); animation:co-chip-changed 2.2s ease-out; }
.co-desk-note { grid-area:note; margin:6px 0 0; padding:0 0 0 38px; color:var(--danger-text, var(--danger)); font-size:var(--co-text-meta); }
/* The Inbox's sections (ui/Envelope.jsx StepSection): the heading is the fold. A quiet one is what no badge counts. */
.co-envelope-body .co-frame { border-radius:0; }
.co-step h3 { margin:0; }
.co-step-head { display:flex; align-items:center; gap:8px; width:100%; min-height:44px; padding:0 14px; border:0; background:none; color:var(--text); font:650 var(--co-text-body) var(--font); text-align:left; cursor:pointer; }
.co-step-head b { color:var(--muted); font-weight:500; font-variant-numeric:tabular-nums; }
.co-step-head .co-icon { margin-left:auto; color:var(--muted); transition:transform .15s; }
.co-step-head[aria-expanded="true"] .co-icon { transform:rotate(180deg); }
.co-step-head:focus-visible { outline:2px solid var(--accent); outline-offset:-2px; }
.co-step.is-quiet .co-step-head { color:var(--muted); font-weight:600; }
.co-step-more { margin:6px 10px; }
.co-row-list > .co-envelope-body { border-top:0; }
@media(prefers-reduced-motion:reduce) { .co-step-head .co-icon { transition:none; } }
/* ---- Compact on a phone (DESIGN.md, The Compact Phone Rule) ----
   The sizes are the phone set of the token sheet in theme.js. This block takes the air out of the lists
   and holds on to the two things that must not shrink with them: the tap area and the text you type. */
@media(max-width:680px) {
 .co-root { line-height:1.4; }
 .co-root input:not([type=checkbox]),.co-root textarea,.co-root select { font-size:var(--co-text-entry); }
 /* Drawn one control tall, tapped 44 tall: a box --co-tap-height tall, centred on the control, so it is 44 whatever the control's own
    border is (an inset from the padding edge would fall short by it). Every inset is given, so the control's own alignment (a grid that
    centres its children) cannot move the box. :where() keeps the position at no weight, so a control that already places itself keeps
    its own position. Buttons (.co-btn) take their tap box from the one rule in button-theme.js, on any coarse pointer, and the filters from their own beside them. */
 :where(.co-seg button) { position:relative; }
 :where(.co-seg button)::before { content:''; position:absolute; inset:calc(50% - var(--co-tap-height) / 2) 0; }
 /* A tap box reaches --co-tap-reach past what is drawn, so what holds controls keeps twice that between them (the boxes meet and never cross, so
    no control's drawn face is another's tap) and a scrolling box keeps that much inside its edge (it clips what reaches past). */
 .co-rw-tools { gap:calc(2 * var(--co-tap-reach)); }
 .co-rail-count { line-height:20px; }
 .co-desk-chips { margin-bottom:6px; }
 .co-search, .co-desk-find { margin-bottom:10px; }
 .co-desk-envelopes { gap:10px; }
 /* The size of the change shows on a phone too (owner's request, 2026-12-29), and the labels have a line of their own under it (2026-12-30). */
 .co-row-facts { flex-wrap:wrap; gap:4px 10px; }
 .co-row-facts > .co-row-labels { flex:1 0 100%; order:9; }
 /* What is wrong is read whole beside a button. */
 .co-desk-item:has(> .co-desk-row-act) .co-row-facts:has(> .co-row-problem) .co-pr-comments { display:none; }
 .co-desk-item:has(> .co-desk-row-act) .co-row-facts:has(> .co-row-problem) { flex-wrap:wrap; row-gap:4px; }
 .co-desk-row-foot .co-row-problem { padding-inline:7px; }
 /* A row that says how it stands, or has a button, has no room for who wrote last too. */
 .co-row-facts:has(> .co-row-status, > .co-row-problem) .co-last-word, .co-desk-item:has(> .co-desk-row-act) .co-last-word { display:none; }
 .co-time-short { display:inline; }
 .co-time-long { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0, 0, 0, 0); white-space:nowrap; } /* the .co-visually-hidden recipe: the long form stays the reader's */
 .co-pr-row { padding-top:6px; padding-bottom:6px; }
 .co-source-row { min-height:0; padding:12px 4px; }
 /* A repository's sentences are detail under its name, not a second headline. */
 .co-source-row-facts { gap:2px; color:var(--muted); font-size:var(--co-text-meta); line-height:1.4; }
 .co-quiet-projects > summary, .co-source-group-label.is-counted { min-height:44px; }
}
/* ---- Compact for a mouse (DESIGN.md, The Compact Desktop Rule) ----
   The sizes are the mouse set of the token sheet in theme.js. This block takes about a tenth out of the air in the lists, as
   Möbius's own desktop does: a PR row is about a tenth shorter. Its values are 90% of the desktop layout's, so it applies
   only where that layout does (681px and wider): below that the phone block above is already tighter and a narrow pane keeps
   it, with a mouse or without. row-gap leaves the phone's side-by-side gaps alone. */
@media (hover: hover) and (pointer: fine) and (min-width: 681px) {
 .co-desk-envelopes { gap:14px; }
 .co-desk-item { padding:9px 12px; }
 .co-pr-row { padding-top:7px; padding-bottom:7px; }
 .co-source-row { min-height:64px; padding:12px 10px; }
 .co-quiet-projects > summary, .co-source-group-label.is-counted { min-height:46px; }
}
/* The page of a prepared contribution inside its tab (owner's choice, 2026-11-23; DESIGN.md "The Prepared PR page").
   It is the tab's content, not a panel over it: no box of its own, and a Back link where a panel has its X. */
.co-task-content.co-task-page { margin:0; padding:0; background:none; border:0; border-radius:0; }
.co-task-page > .co-run-focus-layout { margin-top:0; }
.co-task-back { gap:8px; margin:-6px 0 6px -4px; padding-inline:4px; color:var(--text); font-weight:600; }
.co-chip.is-all_clear { background:color-mix(in srgb,var(--green) 16%,transparent); color:var(--co-ready-text); }
.co-chip.is-changes_needed { background:color-mix(in srgb,var(--co-warn) 16%,transparent); color:var(--co-warn-text); }
/* Send and the chats are one row of buttons, as on a sent PR; what Send says of itself stands under them. */
.co-pr-page .co-record-send, .co-pr-page .co-run-source-choices { display:contents; }
.co-pr-page .co-record-send p { order:1; flex-basis:100%; margin:0; color:var(--muted); font-size:var(--co-text-meta); }
.co-pr-page .co-record-send .co-run-error { color:var(--co-blocker-text); }
.co-pr-page > .co-detail-tabs { margin-bottom:16px; }
.co-pr-page-next { display:flex; align-items:flex-start; gap:14px; margin:12px 0 4px; padding:14px 16px; border:1px solid var(--border); border-radius:var(--co-radius-panel); background:var(--surface); }
.co-pr-page-state { flex:none; padding:4px 10px; border-radius:var(--co-radius-round); background:color-mix(in srgb,var(--accent) 16%,transparent); color:var(--co-you-text); font-size:var(--co-text-chip); font-weight:650; line-height:1.2; white-space:nowrap; }
.co-pr-page .co-pr-page-next p { margin:0; max-width:62ch; color:var(--text); font-size:var(--co-text-body); line-height:1.55; }
@media(max-width:680px) { .co-pr-page-next { flex-direction:column; gap:8px; } }

/* A description's own type. A task pane styles every paragraph and h3 inside it (16px grey, 22px); the text is not the
   pane's, so its rules are named here with the text's own scope, and one style and one line length cover all of it. */
.co-root .co-markdown { color:var(--text); font-size:var(--co-text-meta); line-height:1.6; }
.co-root .co-markdown p, .co-root .co-markdown li, .co-root .co-markdown dd { color:inherit; font-size:inherit; line-height:inherit; }
.co-root .co-markdown > *, .co-root .co-markdown li > p { margin:0; }
.co-root .co-markdown > * + * { margin-top:10px; }
.co-root .co-markdown :is(p, ul, ol, blockquote) { max-width:72ch; }
.co-root .co-markdown :is(h1, h2) { margin-block:24px 10px; padding:0 0 6px; border-bottom:1px solid var(--border); font-size:var(--co-text-body); font-weight:650; line-height:1.35; letter-spacing:0; color:var(--text); }
.co-root .co-markdown :is(h3, h4) { margin-block:16px 4px; padding:0; font-size:var(--co-text-meta); font-weight:650; line-height:1.4; letter-spacing:0; color:var(--muted); }
.co-root .co-markdown > :is(h1, h2, h3, h4):first-child { margin-top:0; }
`
