# Phase 10: Global Theme Foundation - Context

**Gathered:** 2026-03-29
**Status:** Ready for planning

<domain>
## Phase Boundary

Install the cyberpunk aesthetic foundation app-wide: pixel fonts, scanline overlay, neon glow CSS tokens, and ASCII decorations. All subsequent phases (11–12) build on top of this. No component-level restyling in this phase — that is Phase 11 and 12.

</domain>

<decisions>
## Implementation Decisions

### Font choice and loading
- **D-01:** Use **Press Start 2P** for all headings (h1/h2/h3), labels, badges, card names, buttons, filter chips — the primary display font
- **D-02:** Use **VT323** only for ASCII decorations, dividers, and topbar ASCII accents — not for UI chrome
- **D-03:** Use **Share Tech Mono** (or system monospace) for body/prose content: cwd paths, timestamps, terminal output
- **D-04:** Load all three fonts from **Google Fonts** (`preconnect` + stylesheet link in layout)
- **D-05:** Font sizes for P2P: h1=10px, h2=8px, h3/labels=7px — P2P is very small at these sizes by design

### Scanline overlay
- **D-06:** Implement as `body::before` pseudo-element — `position: fixed; inset: 0; pointer-events: none; z-index: 9999`
- **D-07:** Pattern: `repeating-linear-gradient(0deg, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)` — 4px stripe, 15% opacity on dark bands
- **D-08:** Add vignette via `body::after` — `radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.6) 100%)` at z-index 9998
- **D-09:** Both overlays are **static** (no animation, no scrolling scanbar) — keeps it subtle and performant

### ASCII decoration placement
- **D-10:** One ASCII divider appears on the main dashboard between the header and session list — format: `══╡ SESSIONS ╞══`
- **D-11:** ASCII decorations use **VT323** at 14px, color: `--teal-dim` (`#00a88a`), centered, non-selectable
- **D-12:** Implemented as **static JSX strings** — no generator component, no randomization

### Neon glow token design
- **D-13:** Two glow intensity levels as CSS custom properties:
  - `--teal-glow: 0 0 6px #00e5c0, 0 0 18px #00e5c0aa, 0 0 40px #00e5c044` (full — hover states, active panels)
  - `--teal-glow-sm: 0 0 4px #00e5c0, 0 0 10px #00e5c066` (subtle — default border glow)
- **D-14:** State-specific glow tokens for Phase 11 use:
  - `--amber-glow: 0 0 6px #ffb700, 0 0 18px #ffb700aa` (waiting)
  - `--green-glow: 0 0 6px #39ff7a, 0 0 18px #39ff7a88` (working)
  - `--red-glow: 0 0 6px #ff2255, 0 0 18px #ff225588` (destructive/error)
- **D-15:** Color palette tokens:
  - `--teal: #00e5c0` / `--teal-dim: #00a88a` / `--teal-dark: #003d32`
  - `--bg: #07080f` / `--bg-panel: #0c0e18` / `--bg-card: #0f1120`
  - `--text: #c0ffe8` / `--text-dim: #6699aa`
- **D-16:** Panel corner bracket decoration via CSS pseudo-elements (`.panel::before` top-left, `.panel::after` bottom-right) — 8px L-shaped brackets in `--teal`
- **D-17:** `--radius` CSS variable set to `0` globally — all elements become sharp-cornered by default

### Scope of Phase 10 changes
- **D-18:** Phase 10 applies tokens + overlay + font imports to `globals.css` and `layout.tsx` only
- **D-19:** Individual component restyling (session cards, badges, modals) is **out of scope** — belongs in Phase 11 and 12
- **D-20:** The `.panel` base class is defined here as a reusable utility class for Phase 11–12 to apply

### Claude's Discretion
- Exact `@font-face` fallback stack
- Whether to use `next/font/google` vs raw `<link>` tag (either is fine — `next/font` preferred for perf)
- Tab title / `<title>` update to match cyberpunk aesthetic

</decisions>

<specifics>
## Specific Ideas

- Mock reference: `.planning/mock-ui-v1.2.html` — user approved this mock as-is. All visual decisions (colors, glow values, scanline pattern, ASCII format) should match the mock exactly.
- "ทุกอย่างโอเคหมด" — user confirmed the mock looks correct, no changes requested

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Visual specification
- `.planning/mock-ui-v1.2.html` — Full working HTML/CSS mock of the cyberpunk UI. Contains exact CSS values for all tokens, animations, and typography. This is the canonical visual reference for all v1.2 phases.

### Requirements
- `.planning/REQUIREMENTS.md` §v1.2 Requirements → Global Theme — UI-01 through UI-04 define the four success criteria for this phase

### Existing codebase
- `apps/web/src/app/globals.css` — Current CSS file to be extended with cyberpunk tokens (Tailwind v4 import style)
- `apps/web/src/app/layout.tsx` — Root layout where font imports and `<body>` base classes live

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `globals.css` already has dark mode CSS custom properties — new cyberpunk tokens extend the `.dark` block
- `layout.tsx` already has `className="dark"` on `<html>` — dark mode is always on, no toggle needed
- `theme-color` meta is already `#5ecfcf` (teal) — consistent with cyberpunk palette

### Established Patterns
- Tailwind v4 `@import "tailwindcss"` style — no `tailwind.config.js`. Custom tokens go in `@layer base` as CSS vars
- All components use `className="dark"` context — no light mode to worry about

### Integration Points
- `globals.css` receives all new CSS custom properties and the scanline overlay rules
- `layout.tsx` receives Google Fonts `<link>` tags (or `next/font` import) and updates `<body>` className
- `SessionDashboard.tsx` receives the ASCII divider between header and session list

</code_context>

<deferred>
## Deferred Ideas

- Session card sharp corners and neon border — Phase 11
- Status badge pixel style — Phase 11
- Glitch animation on session names — Phase 11
- Terminal header cyberpunk style — Phase 12
- xterm.js theme update — Phase 12
- Modal/input/button restyling — Phase 12

</deferred>

---

*Phase: 10-global-theme-foundation*
*Context gathered: 2026-03-29*
