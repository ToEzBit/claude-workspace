# Roadmap: Claude Code Web Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–6 (shipped 2026-03-26)
- ✅ **v1.1 Persistence & Notifications** — Phases 7–9 (shipped 2026-03-29)
- 🔲 **v1.2 Cyberpunk Visual Refresh** — Phases 10–12 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1–6) — SHIPPED 2026-03-26</summary>

- [x] Phase 1: Foundation (4/4 plans) — completed 2026-03-24
- [x] Phase 2: Terminal Pane (2/2 plans) — completed 2026-03-26
- [x] Phase 3: Dashboard and Status (5/5 plans) — completed 2026-03-26
- [x] Phase 4: UX Polish (3/3 plans) — completed 2026-03-26
- [x] Phase 5: UX Fixes (1/1 plan) — completed 2026-03-26
- [x] Phase 6: Codebase Cleanup (1/1 plan) — completed 2026-03-26

Full details: `.planning/milestones/v1.0-ROADMAP.md`

</details>

<details>
<summary>✅ v1.1 Persistence & Notifications (Phases 7–9) — SHIPPED 2026-03-29</summary>

- [x] Phase 7: Session Persistence (3/3 plans) — completed 2026-03-27
- [x] Phase 8: PWA Installability (2/2 plans) — completed 2026-03-27
- [x] Phase 9: Push and In-App Notifications (3/3 plans) — completed 2026-03-28

Full details: `.planning/milestones/v1.1-ROADMAP.md`

</details>

### v1.2 Cyberpunk Visual Refresh

- [x] **Phase 10: Global Theme Foundation** — pixel fonts, scanline overlay, neon glow tokens, ASCII decorations applied app-wide (completed 2026-03-30)
- [x] **Phase 11: Dashboard Cyberpunk Styling** — session cards, status badges, and glitch animation overhauled with cyberpunk aesthetic (completed 2026-03-30)
- [x] **Phase 12: Terminal and Modals Cyberpunk Styling** — terminal header, xterm.js theme, modals, inputs, and buttons styled to match (completed 2026-03-30)

## Phase Details

### Phase 10: Global Theme Foundation
**Goal**: The entire app renders with a consistent cyberpunk aesthetic foundation — pixel fonts, scanline overlay, neon glow borders, and ASCII decorations — that all subsequent phases build on top of
**Depends on**: Nothing (first phase of v1.2)
**Requirements**: UI-01, UI-02, UI-03, UI-04
**Success Criteria** (what must be TRUE):
  1. A semi-transparent scanline (horizontal stripe) overlay is visible across the full viewport on every page
  2. All headings, labels, and buttons render in a pixel/bitmap font (Press Start 2P or VT323), visually distinct from monospace prose
  3. Panel and card borders emit a teal/cyan neon glow — visible as a soft halo against the dark background
  4. At least one ASCII art divider or section accent appears on the main dashboard page
**Plans:** 2/2 plans complete
Plans:
- [x] 10-01-PLAN.md — CSS tokens, scanline/vignette overlays, typography, .panel class, font loading
- [x] 10-02-PLAN.md — ASCII divider in SessionDashboard + unit test + visual verification

### Phase 11: Dashboard Cyberpunk Styling
**Goal**: The session dashboard looks and behaves as a cyberpunk control panel — sharp-cornered neon cards, glowing pixel status badges per session state, and a subtle glitch animation on active session names
**Depends on**: Phase 10
**Requirements**: DASH-01, DASH-02, DASH-03
**Success Criteria** (what must be TRUE):
  1. Session cards have sharp (no border-radius) corners with a neon teal border and glow — rounded shadcn card style is fully replaced
  2. Each of the four session states (idle, working, waiting for input, closed) renders a visually distinct pixel-style status badge with a matching glow color
  3. Active session names (idle or working sessions) display a subtle periodic glitch animation (text jitter or color flicker)
  4. The dashboard retains full functionality — session selection, rename, kill, history — with no regressions introduced by the visual changes
**Plans:** 1/1 plans complete
Plans:
- [x] 11-01-PLAN.md — Cyberpunk session cards, pixel status badges, glitch animation, neon icon buttons

### Phase 12: Terminal and Modals Cyberpunk Styling
**Goal**: The terminal pane header and all modal/form surfaces adopt the cyberpunk style — no rounded corners, neon borders, pixel typography on inputs and buttons — making the entire UI visually cohesive
**Depends on**: Phase 10
**Requirements**: TERM-01, TERM-02, MODAL-01, MODAL-02, MODAL-03
**Success Criteria** (what must be TRUE):
  1. The terminal session header bar uses the cyberpunk panel style — no border-radius, neon teal border, pixel font for session name and status labels
  2. The xterm.js terminal renders with a dark background, a teal cursor, and a cyberpunk-aligned 16-color palette (no default green-on-black or white theme remnants)
  3. CreateSessionModal renders as a sharp-cornered panel with neon border and pixel typography — no shadcn Dialog rounded corners visible
  4. Text inputs and textareas within modals display pixel/monospace font and emit a neon teal glow on focus
  5. All buttons across the app use pixel font and visually intensify their neon glow on hover
**Plans:** 2/2 plans complete
Plans:
- [x] 12-01-PLAN.md -- Terminal header cyberpunk styling + xterm.js theme + VirtualKeyboardBar
- [x] 12-02-PLAN.md -- Modal, input, button, checkbox cyberpunk styling + CreateSessionModal copywriting

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation | v1.0 | 4/4 | Complete | 2026-03-24 |
| 2. Terminal Pane | v1.0 | 2/2 | Complete | 2026-03-26 |
| 3. Dashboard and Status | v1.0 | 5/5 | Complete | 2026-03-26 |
| 4. UX Polish | v1.0 | 3/3 | Complete | 2026-03-26 |
| 5. UX Fixes | v1.0 | 1/1 | Complete | 2026-03-26 |
| 6. Codebase Cleanup | v1.0 | 1/1 | Complete | 2026-03-26 |
| 7. Session Persistence | v1.1 | 3/3 | Complete | 2026-03-27 |
| 8. PWA Installability | v1.1 | 2/2 | Complete | 2026-03-27 |
| 9. Push and In-App Notifications | v1.1 | 3/3 | Complete | 2026-03-28 |
| 10. Global Theme Foundation | v1.2 | 2/2 | Complete   | 2026-03-30 |
| 11. Dashboard Cyberpunk Styling | v1.2 | 1/1 | Complete   | 2026-03-30 |
| 12. Terminal and Modals Cyberpunk Styling | v1.2 | 2/2 | Complete   | 2026-03-30 |
