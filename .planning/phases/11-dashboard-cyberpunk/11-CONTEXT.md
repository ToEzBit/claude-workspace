# Phase 11: Dashboard Cyberpunk Styling - Context

**Gathered:** 2026-03-30
**Status:** Ready for planning

<domain>
## Phase Boundary

Overhauled the session dashboard with full cyberpunk aesthetic: sharp-cornered neon session cards, pixel-style status badges with per-state glow animations, and glitch animation on working session names. No changes to terminal pane or modals (Phase 12).

</domain>

<decisions>
## Implementation Decisions

### Session card styling
- **D-01:** Replace current rounded shadcn card style entirely — apply `.session-card` CSS class matching the mock exactly
- **D-02:** Card uses `background: var(--bg-card)`, `border: 1px solid var(--teal-dim)`, no border-radius, corner brackets via `::before`/`::after` pseudo-elements (6px, 1px border, teal color)
- **D-03:** Hover state: `border-color: var(--teal)`, `box-shadow: var(--teal-glow-sm)`, `background: #111528`
- **D-04:** "Active" card = `status === 'working'` — these cards get `box-shadow: var(--teal-glow)` (full, persistent), `background: #0d1625`

### Glitch animation
- **D-05:** `glitch-subtle` animation applies **only** to `status === 'working'` session names — idle/waiting/closed have no glitch
- **D-06:** Glitch targets the card name element (currently rendered by `InlineNameEditor`) — animation runs 5s infinite
- **D-07:** `glitch-subtle` keyframes: `clip-path` jitter at 91–93% of cycle — already defined in mock, add to `globals.css`

### Status badge
- **D-08:** Replace shadcn `Badge` component entirely — rewrite `StatusBadge.tsx` as custom `<span>` implementation
- **D-09:** Badge: pixel font (`--font-pixel`) at 6px, `border: 1px solid currentColor`, dot indicator (`5×5px`, `border-radius: 50%`, `background: currentColor`)
- **D-10:** Per-state colors and animations:
  - `idle`: color `var(--teal)`, border `var(--teal-dim)`, bg `rgba(0,229,192,0.08)`, dot `box-shadow: 0 0 4px var(--teal)`
  - `working`: color `var(--green)`, border `#1d7a3c`, bg `rgba(57,255,122,0.08)`, dot `animation: pulse-glow 1s infinite`
  - `waiting`: color `var(--amber)`, border `#7a5500`, bg `rgba(255,183,0,0.08)`, badge `animation: pulse-amber 1.5s infinite`, dot `box-shadow: var(--amber-glow)`
  - `closed`: color `var(--gray)`, border `#334`, bg `rgba(51,51,68,0.4)`, no animation

### Card action buttons (icon buttons)
- **D-11:** ExternalLink and Trash2 icon buttons adopt cyberpunk colors: default `var(--teal-dim)`, hover `var(--teal)` + `text-shadow: 0 0 6px var(--teal)`
- **D-12:** Trash2 button hover uses `var(--red)` + `text-shadow: 0 0 6px var(--red)` (destructive action)

### Animations to add to globals.css
- **D-13:** Add `glitch-subtle` keyframes (from mock) to `globals.css`
- **D-14:** Add `pulse-glow` and `pulse-amber` keyframes (from mock) to `globals.css`

### Claude's Discretion
- Whether to extract `.session-card` as a CSS class in `globals.css @layer components` or use Tailwind arbitrary values inline
- Exact Tailwind class composition for the card if using utilities
- Whether `InlineNameEditor` gets the glitch class applied via a wrapper or directly on its container

</decisions>

<specifics>
## Specific Ideas

- Mock reference: `.planning/mock-ui-v1.2.html` — all card, badge, and animation CSS values are canonical. Match exactly.
- "active" = working sessions get full glow — not route-based, not click-based

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Visual specification
- `.planning/mock-ui-v1.2.html` — Canonical CSS for `.session-card`, `.badge`, `.card-name.glitch`, `@keyframes glitch-subtle`, `@keyframes pulse-glow`, `@keyframes pulse-amber`. All values match exactly.

### Requirements
- `.planning/REQUIREMENTS.md` §Session Dashboard — DASH-01 (card neon border), DASH-02 (pixel status badges), DASH-03 (glitch animation on active sessions)

### Existing components to modify
- `apps/web/src/components/SessionCard.tsx` — replace Tailwind card classes with cyberpunk session-card style; add working/glitch logic
- `apps/web/src/components/StatusBadge.tsx` — replace shadcn Badge with custom span implementation
- `apps/web/src/app/globals.css` — add `glitch-subtle`, `pulse-glow`, `pulse-amber` keyframes and `.session-card` class

### Phase 10 tokens (already in globals.css)
- `apps/web/src/app/globals.css` — all glow tokens, color palette, `.panel` class already defined; Phase 11 builds on top

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `globals.css` `.panel` class: has corner brackets and teal-glow-sm — session card uses similar pattern but with 6px brackets (vs 8px on panel)
- `StatusBadge.tsx`: STATUS_CONFIG pattern (Record<SessionStatus, config>) — keep the same data structure, replace rendering
- `SessionCard.tsx` `formatRelativeTime()`: utility function — keep as-is, not affected by visual changes

### Established Patterns
- `--radius: 0` already set globally — shadcn components already inherit sharp corners, but shadcn Badge has own radius that needs full replacement
- All CSS tokens in `.dark` block of `globals.css` — Phase 11 adds keyframes and component classes only
- `session.status` is already available in `SessionCard` props — no store changes needed for working/glitch logic

### Integration Points
- `SessionCard.tsx` receives `session: SessionInfo` with `status` field — glitch condition is `session.status === 'working'`
- `InlineNameEditor` renders inside `SessionCard` — glitch animation wraps the name area
- `StatusBadge` is a standalone component used only in `SessionCard` — safe to replace entirely

</code_context>

<deferred>
## Deferred Ideas

- Terminal header cyberpunk style — Phase 12
- xterm.js theme update — Phase 12
- Modal/input/button restyling — Phase 12
- Filter chips cyberpunk style — not discussed; can be included at Claude's discretion if trivial, otherwise Phase 12

</deferred>

---

*Phase: 11-dashboard-cyberpunk*
*Context gathered: 2026-03-30*
