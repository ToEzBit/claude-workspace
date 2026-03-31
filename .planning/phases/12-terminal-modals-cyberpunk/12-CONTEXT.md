# Phase 12: Terminal and Modals Cyberpunk Styling - Context

**Gathered:** 2026-03-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Apply cyberpunk visual styling to the terminal pane (header bar + xterm.js theme) and all modal/form components (dialog, inputs, buttons, checkbox). Dashboard buttons also covered. No structural or functional changes — visual styling only.

</domain>

<decisions>
## Implementation Decisions

### xterm.js Color Palette (TERM-02)
- **D-01:** Background: `--bg-base` (#07080f) — blends with surrounding UI
- **D-02:** Cursor: blinking block, color `#00e5c0` (teal) — hacker vibe
- **D-03:** ANSI palette: cyberpunk-aligned
  - Green: `#39ff7a` (matches working status badge)
  - Yellow/amber: `#ffb700` (matches waiting badge)
  - Red: `#ff2b4e`
  - Bright teal for primary foreground
- **D-04:** HistoryTerminal (read-only): dimmed variant — reduced fg opacity / muted palette to signal "history, not live"

### Terminal Header Bar (TERM-01)
- **D-05:** Session name gets `glitch-subtle` animation when `status === 'working'` (same as dashboard cards)
- **D-06:** Kill button: red hover glow on hover (`--red` + `text-shadow: 0 0 6px red`) — same pattern as card trash icon
- **D-07:** Back-to-dashboard button: present; exact design at Claude's discretion (must fit cyberpunk theme)
- **D-08:** Corner brackets placement: Claude's discretion (header only vs full terminal panel wrap)

### Modal & Dialog (MODAL-01, MODAL-02)
- **D-09:** Modal backdrop: scanline texture overlay (CRT feel, consistent with body scanlines)
- **D-10:** Modal panel: corner brackets and neon border treatment — exact approach at Claude's discretion
- **D-11:** Form labels typography: Claude's discretion (balance pixel font and readability)
- **D-12:** Checkbox "Skip Permissions": custom cyberpunk style — square box + teal checkmark glow (not browser default)

### Buttons — Global Restyling (MODAL-03)
- **D-13:** Modify `buttonVariants` in `ui/button.tsx` directly — applies globally across all app buttons
- **D-14:** `default` variant: pixel font + cyberpunk hover glow (primary CTA style)
- **D-15:** `destructive` variant: cyberpunk treatment — `--red-glow` + pixel font
- **D-16:** VirtualKeyboardBar buttons: cyberpunk styling
- **D-17:** Dashboard "New Session" and other header buttons: covered in this phase

### Claude's Discretion
- Back button exact appearance (icon vs pixel text — must fit theme)
- Corner bracket placement on terminal panel (header only vs full wrap)
- Modal panel corner bracket approach
- Form label typography choice (Press Start 2P vs Share Tech Mono)

</decisions>

<specifics>
## Specific Ideas

- "Hacker vibe" for terminal cursor — blinking block with teal color
- HistoryTerminal should feel visually distinct from live terminal (dimmed/muted)
- Scanline texture on modal backdrop for CRT continuity
- Checkbox custom style: square box + teal glow on check (not browser default)
- Button styling is global — modify CVA variants directly, not per-component overrides

</specifics>

<canonical_refs>
## Canonical References

### Visual Design
- `.planning/mock-ui-v1.2.html` — Canonical cyberpunk mock; terminal header, modal, button, and form designs are all represented here. **Read before planning.**

### Phase 10 foundations (tokens, typography, overlays)
- `.planning/phases/10-global-theme-foundation/10-CONTEXT.md` — Color tokens, glow tokens, font stack, scanline/vignette implementation

### Phase 11 patterns (component styling approach)
- `.planning/phases/11-dashboard-cyberpunk/11-CONTEXT.md` — Corner bracket pattern, session card CSS, badge rewrite, glitch animation, animation keyframes already in globals.css

### Requirements
- `.planning/REQUIREMENTS.md` §TERM-01, TERM-02, MODAL-01, MODAL-02, MODAL-03 — Formal acceptance criteria for each requirement

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `glitch-subtle` keyframes: already in globals.css — use on terminal header session name (status=working)
- `--teal-glow`, `--teal-glow-sm`, `--amber-glow`, `--red-glow`: defined in globals.css — use directly
- `--font-pixel` (Press Start 2P), `--font-mono` (Share Tech Mono): defined — use CSS vars
- `--bg-base`, `--bg-panel`, `--bg-card`: background tokens — terminal bg uses `--bg-base`

### Established Patterns
- Corner bracket pattern: 6px L-shaped `::before`/`::after` pseudo-elements (see `.session-card` in Phase 11)
- Status-dependent glitch: applied at wrapper element level, conditional on `status === 'working'`
- Hover glow: `border-color: var(--teal)` + `box-shadow: var(--teal-glow-sm)` → full `--teal-glow` on active
- Destructive hover: `color: var(--red)` + `text-shadow: 0 0 6px red`

### Integration Points
- `TerminalPane.tsx`: xterm.js `theme` object passed at Terminal init — update color values here
- `HistoryTerminal.tsx`: same xterm.js theme init — use dimmed variant
- `TerminalView.tsx`: renders `SessionHeader` — that component gets TERM-01 styling
- `ui/button.tsx`: CVA `buttonVariants` — modify `default` and `destructive` variants
- `ui/dialog.tsx`: Radix Dialog wrapper — remove `sm:rounded-lg`, add neon border + panel style
- `ui/input.tsx`: standard input — add pixel/mono font + neon focus glow
- `CreateSessionModal.tsx`: checkbox uses shadcn Checkbox — replace or override with custom cyberpunk style

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 12-terminal-modals-cyberpunk*
*Context gathered: 2026-03-30*
