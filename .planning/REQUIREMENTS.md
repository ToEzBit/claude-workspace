# Requirements: Claude Code Web Manager

**Defined:** 2026-03-29
**Core Value:** Control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.

## v1.2 Requirements

Visual refresh to 8-bit cyberpunk aesthetic. Teal primary color unchanged. Layout/structure preserved.

### Global Theme

- [x] **UI-01**: User sees a scanline overlay (CRT monitor effect) rendered across the entire app
- [x] **UI-02**: User sees pixel/bitmap font (Press Start 2P or VT323) applied to all headings, labels, and buttons
- [x] **UI-03**: User sees neon glow teal/cyan borders and shadows around panels, cards, and interactive elements
- [x] **UI-04**: User sees ASCII art used as decorative dividers and section accents

### Session Dashboard

- [x] **DASH-01**: Session card uses neon border + glow style with no border-radius (sharp corners)
- [x] **DASH-02**: Status badge uses pixel style with glow animation matching each state (idle/working/waiting/closed)
- [x] **DASH-03**: Session name and headings have a subtle glitch animation

### Terminal Pane

- [x] **TERM-01**: Session header bar uses cyberpunk style — neon border, pixel font, no border-radius
- [x] **TERM-02**: xterm.js theme updated — dark background, teal cursor, cyberpunk-aligned color palette

### Modals & Forms

- [x] **MODAL-01**: CreateSessionModal uses cyberpunk panel style — no border-radius, neon border, pixel typography
- [x] **MODAL-02**: Input fields use pixel/monospace font with neon focus glow
- [x] **MODAL-03**: All buttons use pixel font with cyberpunk hover effect (neon glow intensifies on hover)

## Future Requirements (v1.3+)

### Content

- **CONT-01**: User can export session conversation history as Markdown
- **CONT-02**: User can export session conversation history as plain text

### Layout

- **LAYOUT-01**: User can view multiple sessions side-by-side in a multi-pane layout

## Out of Scope

| Feature | Reason |
|---------|--------|
| Color scheme change | Teal primary stays — cyberpunk applied on top of existing palette |
| Layout restructuring | v1.2 is visual-only; layout changes deferred |
| Animation-heavy transitions | Keep performant; subtle glitch/glow only, no page transitions |
| Mobile-specific cyberpunk styling | Desktop-only UI — mobile out of scope per project constraint |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| UI-01 | Phase 10 | Complete |
| UI-02 | Phase 10 | Complete |
| UI-03 | Phase 10 | Complete |
| UI-04 | Phase 10 | Complete |
| DASH-01 | Phase 11 | Complete |
| DASH-02 | Phase 11 | Complete |
| DASH-03 | Phase 11 | Complete |
| TERM-01 | Phase 12 | Complete |
| TERM-02 | Phase 12 | Complete |
| MODAL-01 | Phase 12 | Complete |
| MODAL-02 | Phase 12 | Complete |
| MODAL-03 | Phase 12 | Complete |

**Coverage:**
- v1.2 requirements: 12 total
- Mapped to phases: 12
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-29*
*Last updated: 2026-03-29 after roadmap creation*
