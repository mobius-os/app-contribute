// The three button types of DESIGN.md, plus one danger modifier and one icon-only shape.
// Every button takes its look from here: `.co-btn` (secondary, outlined) with at most one of
// `.co-btn-primary` / `.co-btn-quiet`, optionally `.co-btn-danger` and `.co-btn-icon`.
// Any other class on a button sets layout only (spacing, width, a turning chevron), never
// its border, fill, colour, corner, type or height. Loaded last, after the workspace sheet.
export const BUTTON_CSS = `
/* mobius-ui:Button v3 — app-owned copy of Möbius's question-block Submit (owner's choice, 2026-12-24: one button
   style, no large buttons), one step smaller than it and the size of GitHub's own (owner's choice, 2026-12-29). One size for
   every text button: --co-btn-height (theme.js), natural width, the neutral fill with a faint edge; secondary is the same shape
   on no fill. A coarse pointer still gets a 44px tap (below). */
.co-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  width: fit-content; min-height: var(--co-btn-height); padding: 0 12px;
  border-radius: var(--co-radius-field);
  border: 1px solid var(--border); background: transparent; color: var(--text);
  font: 600 var(--co-text-meta)/1.2 var(--font); text-decoration: none; white-space: nowrap; cursor: pointer;
  transition: background .14s ease, border-color .14s ease, color .14s ease;
}
.co-btn:disabled { opacity: .5; cursor: default; }
.co-btn[aria-busy="true"]:disabled { opacity: 1; cursor: progress; }
.co-btn-primary {
  border-color: var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent)); background: var(--btn-fill, var(--surface-2, var(--surface)));
  color: var(--text);
}
.co-btn-quiet { border-color: transparent; background: transparent; color: var(--co-btn-tone, var(--muted)); padding-inline: 8px; }
/* A quiet button can carry a tone (--co-btn-tone and its fill) without any rule of its own overriding the type. */
.co-btn-quiet.is-toned[aria-pressed=true] { background: var(--co-btn-tone-fill, var(--surface-2, var(--surface))); color: var(--co-btn-tone, var(--text)); }
.co-btn-danger { color: var(--danger-text, var(--danger)); }
/* Outlined where it opens a question; only the button that confirms it (with co-btn-primary) is filled. */
.co-btn-danger:not(.co-btn-quiet, .co-btn-primary) { border-color: color-mix(in srgb, var(--danger) 45%, var(--border)); }
.co-btn-danger.co-btn-primary { border-color: transparent; background: var(--danger-fill, var(--danger)); color: var(--accent-fg); }
.co-btn-danger.co-btn-primary .co-shine { --co-shine: var(--accent-fg); } /* the moving light stays the label's colour on the red */
/* Icon-only: a square box, tapped 44 wide and tall on a coarse pointer. */
.co-btn-icon { flex: 0 0 auto; width: var(--co-btn-height); min-width: var(--co-btn-height); padding: 0; }
/* A button that is also a name: the repository's icon and name on a card header (the owner's choice, 2026-11-06).
   A chip, not a text button: it keeps the control height, fully rounded with a faint fill so it reads as pressable. */
.co-btn-chip { width: auto; min-width: 0; max-width: 100%; min-height: var(--co-control-height); padding: 0 14px 0 8px; border-radius: var(--co-radius-round); background: var(--surface-2, var(--bg)); text-align: left; white-space: normal; }
.co-btn-chip:not(:disabled):active { border-color: var(--co-focus-edge); background: var(--co-sel-fill); }
/* The one tap rule for buttons: on any coarse pointer a button is tapped 44 tall, and an icon button 44 wide too, whatever it
   draws. Every inset is given, so the button's own alignment cannot move the box; :where() keeps the position at no weight, so a
   button that places itself (absolute, sticky) stays put. The two ::before rules weigh the same, so the icon one, later, wins. */
@media (any-pointer: coarse) {
  :where(.co-btn) { position: relative; }
  .co-btn::before { content: ''; position: absolute; inset: calc(50% - 22px) 0; }
  .co-btn-icon::before { inset-inline: calc(50% - 22px); }
}
.co-btn > .co-icon { flex: 0 0 auto; align-self: center; margin: 0; }
@media (hover: hover) {
  .co-btn:not(:disabled):hover { border-color: var(--co-hover-edge); background: var(--co-hover-wash); }
  .co-btn-primary:not(:disabled):hover {
    border-color: var(--btn-edge, color-mix(in srgb, var(--text) 12%, transparent));
    background: var(--btn-fill-hover, color-mix(in srgb, var(--surface-2, var(--surface)) 88%, var(--text))); color: var(--text);
  }
  .co-btn-quiet:not(:disabled):hover { border-color: transparent; background: var(--co-btn-tone-fill, var(--surface-2, var(--surface))); color: var(--co-btn-tone, var(--text)); }
  .co-btn-danger:not(.co-btn-primary):not(:disabled):hover { background: color-mix(in srgb, var(--danger) 8%, transparent); color: var(--danger-text, var(--danger)); }
  .co-btn-danger.co-btn-primary:not(:disabled):hover { background: var(--danger-fill, var(--danger)); color: var(--accent-fg); filter: brightness(.94); }
}
/* The Actions button is on every PR, on every screen width. Its edge is the strong one (--co-edge), so a quiet one in a row still
   reads as a button; the Actions menu is drawn in workspace-theme.js with the same edge. */
.co-agent-menu-button { border-color: var(--co-edge); }
/* /mobius-ui:Button */
`
