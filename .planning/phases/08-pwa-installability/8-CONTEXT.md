# Phase 8: PWA Installability - Context

**Gathered:** 2026-03-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Make the app installable to the device home screen with an active service worker that is push-ready for Phase 9. No offline caching — that is explicitly out of scope (Serwist conflicts with Turbopack, deferred to v1.2). The service worker's sole responsibilities in this phase are: satisfy installability checks and provide a push event handler stub for Phase 9.

</domain>

<decisions>
## Implementation Decisions

### App name & branding
- **D-01:** `name` = "CC Workspace"
- **D-02:** `short_name` = "CC Workspace"
- **D-03:** `theme_color` = `#5ecfcf` (teal — matches existing primary `oklch(88.58% 0.147 187.3)`)
- **D-04:** `background_color` = `#09090b` (zinc-950 — matches dark background)
- **D-05:** `display` = `standalone`
- **D-06:** `start_url` = `/`

### Service worker approach
- **D-07:** Manual `public/sw.js` — no library (next-pwa/Serwist both conflict with Turbopack; offline caching is out of scope anyway)
- **D-08:** SW registration in `layout.tsx` inside a `useEffect` in a `'use client'` wrapper component
- **D-09:** SW scope = `/` (covers entire app)
- **D-10:** `skipWaiting()` on `activate` event — auto-update on deploy, no manual reload required (personal tool)
- **D-11:** SW content in this phase: install/activate lifecycle + push event handler stub (empty handler body, ready for Phase 9 to fill in)

### Icon assets
- **D-12:** Claude generates terminal-themed icons (`>_` symbol) on dark background with teal accent
- **D-13:** Required sizes: 192×192 PNG and 512×512 PNG for manifest
- **D-14:** Maskable variant for both sizes (safe zone 80% — Android adaptive icons); `purpose: "maskable"` in manifest
- **D-15:** `apple-touch-icon` 180×180 PNG in `<head>` for iOS Safari (separate from manifest icons)
- **D-16:** Icons generated as inline SVG → rasterized to PNG via Canvas API in a Node script, or delivered as SVG with correct MIME type if browser support is sufficient; final format must be PNG to satisfy Lighthouse

### Install UX
- **D-17:** In-app Install button placed in the top-right header area of the dashboard
- **D-18:** Button shown only when `beforeinstallprompt` event fires; hidden after `appinstalled` event fires
- **D-19:** iOS Safari does not fire `beforeinstallprompt` — show a subtle banner/tooltip instead: "Tap Share → Add to Home Screen" detectable via `navigator.standalone === false && /iphone|ipad/i.test(navigator.userAgent)`
- **D-20:** iOS banner is dismissible and not shown again once app is in standalone mode

### Claude's Discretion
- Exact icon visual design (terminal `>_` theme confirmed; specific proportions, padding, colors within that theme)
- Node script vs alternative approach for PNG generation from SVG
- Exact placement and styling of Install button within the header
- iOS banner component design (toast vs inline banner)

</decisions>

<specifics>
## Specific Ideas

- Icon theme: terminal prompt `>_` symbol — fits the tool's purpose perfectly
- No offline caching — the SW is intentionally minimal; don't add caching strategies even if the pattern is tempting
- Phase 9 will add VAPID push logic inside the SW's `push` event handler stub left by this phase

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §PWA — PWA-01, PWA-02, PWA-03 definitions and acceptance criteria
- `.planning/ROADMAP.md` §Phase 8 — Success criteria (Chrome install prompt, Safari standalone, Lighthouse pass, SW in DevTools)

### Out of scope (read to avoid scope creep)
- `.planning/REQUIREMENTS.md` §Out of Scope — "Offline support (PWA caching): Requires Serwist + webpack, conflicts with Turbopack — defer to v1.2"

### Existing frontend code
- `apps/web/src/app/layout.tsx` — Where SW registration client component gets added
- `apps/web/src/components/SessionHeader.tsx` — Where Install button gets added (top-right header)
- `apps/web/next.config.ts` — May need `headers()` config for SW `Service-Worker-Allowed` header if scope requires it

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `apps/web/src/app/layout.tsx`: metadata export already sets title "Claude Code Web Manager" — update to "CC Workspace" here too for consistency
- `apps/web/src/components/SessionHeader.tsx`: top-right area — natural location for Install button
- Dark theme established via `className="dark"` on `<html>` — background_color `#09090b` matches `bg-background` in dark mode

### Established Patterns
- `'use client'` + `useEffect` pattern: already used in `TerminalViewLoader.tsx` for browser-only code — same pattern for SW registration
- shadcn/ui Button component available in `apps/web/src/components/ui/button.tsx` — use for Install button
- Lucide React icons available (`lucide-react ^1.6.0`) — use `Download` or `MonitorDown` icon for Install button

### Integration Points
- `public/` directory: does not exist yet — must be created; `manifest.webmanifest` and `sw.js` live here
- `apps/web/src/app/layout.tsx`: add `<link rel="manifest">` and `<meta name="theme-color">` and `<link rel="apple-touch-icon">` to `<head>` via Next.js metadata API or direct `<head>` tags
- `apps/web/src/app/layout.tsx`: add SW registration client wrapper component

</code_context>

<deferred>
## Deferred Ideas

- Offline caching / background sync — explicitly out of scope for v1.1, deferred to v1.2 (Serwist + Turbopack compatibility needed first)
- Per-notification-type push toggles — Phase 9 scope
- Push subscription management UI — Phase 9 scope
- Notification click → navigate to session — v1.2 backlog (PUSH-07)

</deferred>

---

*Phase: 08-pwa-installability*
*Context gathered: 2026-03-27*
