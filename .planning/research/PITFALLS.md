# Pitfalls Research

**Domain:** v1.1 additions — Session Persistence, PWA service workers, Web Push notifications (added to Fastify 5 + Next.js 16 + node-pty 1.1.0)
**Researched:** 2026-03-26
**Confidence:** HIGH for PWA/Serwist/Web Push error handling (official docs + verified sources); MEDIUM for ring buffer serialization specifics (derived from node-pty behavior + ANSI escape sequence handling research)

---

## Critical Pitfalls

### Pitfall 1: ANSI Escape Sequences Break JSON Serialization of the Ring Buffer

**What goes wrong:**
The existing in-memory ring buffer stores raw PTY output as strings. When persisting it to disk as JSON, raw ANSI escape sequences — particularly `\x1b` (ESC, decimal 27) — are either silently dropped, double-escaped, or corrupt the surrounding JSON structure. The buffer is written, the server restarts, the file loads without error, but the replayed output shows garbled text, missing colors, or partial escape sequences rendered as literal characters.

**Why it happens:**
`JSON.stringify()` serializes `\x1b` as the two-character sequence `\u001b`, which is correct — but developers who write the buffer as a plain string `JSON.stringify(buffer.toString())` may encounter split multi-byte sequences if a PTY `onData` event was cut mid-escape. The real failure mode is storing each chunk as a raw `Buffer` or `Uint8Array` and then calling `.toString()` without specifying `'utf8'` explicitly — this can silently mangle multi-byte characters at chunk boundaries, and the corruption is invisible until replay.

Additionally, attempting `JSON.stringify` on the session's `IPty` object (by accidentally including the whole session object) will throw `TypeError: Converting circular structure to JSON` because node-pty's internal stream objects contain circular references.

**How to avoid:**
- Store the ring buffer as an array of base64-encoded strings per chunk: `chunk.toString('base64')`. On disk, this is clean JSON. On replay, decode each chunk with `Buffer.from(chunk, 'base64')` and pass as binary to xterm.js via `terminal.write(new Uint8Array(decoded))`.
- Alternatively, store each chunk as a plain UTF-8 string but decode with `TextDecoder` using `{ stream: true }` to handle split multi-byte sequences across chunks.
- When serializing session metadata to disk, explicitly list the fields to persist (id, name, cwd, flags, status, createdAt) — never spread or stringify the full session object from the session Map.
- Test persistence by triggering a server restart mid-session with active ANSI color output and verifying the replayed terminal matches the original.

**Warning signs:**
- `JSON.stringify()` throws `TypeError: Converting circular structure to JSON` during session save.
- Replayed terminal shows `[32m` as literal text instead of green color.
- Some lines appear but colors/formatting are missing after server restart.
- `JSON.parse()` throws `SyntaxError: Unexpected token` when loading persisted data.

**Phase to address:** Session Persistence phase (first phase of v1.1). Validate with a stress test before wiring up the UI for history replay.

---

### Pitfall 2: Non-Atomic Disk Writes Corrupt Persisted Session Data on Server Crash

**What goes wrong:**
Calling `fs.writeFile(path, data)` on the session store JSON file is not atomic. If the server crashes, is `SIGKILL`-ed, or the system loses power mid-write, the file is left in a partially written state. On the next server start, `JSON.parse()` throws on the truncated file and all persisted sessions are lost — with no recovery path.

**Why it happens:**
`fs.writeFile` opens the file, truncates it, then writes. The truncation and write are two separate OS operations. A crash between them leaves a zero-byte or partial file. This is a well-known Node.js pitfall documented in nodejs/help#2346 — high-frequency writes to the same file without waiting for promise settlement can corrupt data even without a crash.

**How to avoid:**
- Use the write-to-temp-then-rename pattern: `writeFile(path + '.tmp', data)` then `fs.rename(path + '.tmp', path)`. `rename()` is atomic on POSIX filesystems — the file either exists completely or not at all.
- The `write-file-atomic` npm package (maintained by npm team) implements this pattern with queued serialization for concurrent writes: it writes to a temp file, optionally chowns, then renames.
- On startup, if the primary sessions file is missing or throws `SyntaxError`, check for a `.tmp` leftover and attempt to parse it as a fallback before giving up.
- Do not write on every PTY data event. Persist on meaningful state transitions only: session created, session closed, session renamed. For the ring buffer, flush on a debounced interval (e.g., every 10 seconds) or on clean shutdown.

**Warning signs:**
- Sessions file is 0 bytes after server restart.
- `JSON.parse` throws `SyntaxError` at startup with no other error context.
- Sessions file size oscillates between full and zero during normal operation (indicates unbuffered write-on-every-data-event).

**Phase to address:** Session Persistence phase. Implement atomic writes from day one — retrofitting is low-effort but data loss in the interim is permanent.

---

### Pitfall 3: Ring Buffer Grows Unboundedly When Flushed to Disk

**What goes wrong:**
The in-memory ring buffer is correctly bounded (e.g., 256KB). But when persisting it to disk, the accumulated disk file grows without bound because each flush appends new chunks to the JSON array rather than rotating the on-disk buffer. After 24 hours of active use, a single session's history file can grow to hundreds of MB, causing slow startup (reading and parsing large files) and eventually exhausting disk space.

**Why it happens:**
Developers implement the in-memory ring buffer correctly (circular/fixed-size) but then serialize the *entire* current ring buffer state to disk each time. If the flush logic appends to the file (using `appendFile` or similar) rather than overwriting with the current ring state, the disk file becomes an ever-growing log.

**How to avoid:**
- On each flush, write the *current state* of the ring buffer (bounded snapshot), not a delta. The disk file should always reflect exactly what is in memory — not a history of all flushes.
- Enforce the same size limit on the persisted buffer as on the in-memory buffer. When loading from disk on startup, trim to the same max size before loading into memory.
- Store ring buffer chunks as a fixed-length JSON array (e.g., max 500 chunks). When the array exceeds the limit, shift from the front.
- Add startup logging that reports sessions file size to catch growth early.

**Warning signs:**
- Sessions JSON file grows continuously over time even for idle sessions.
- Server startup time increases with uptime.
- `JSON.parse` on the sessions file starts taking measurable time (>50ms) after days of use.

**Phase to address:** Session Persistence phase. Verify disk size is bounded with a long-running test (simulate 10K PTY data events, flush, check file size).

---

### Pitfall 4: Serwist (PWA) Requires Webpack — Conflicts with Next.js 16 Turbopack Default

**What goes wrong:**
Next.js 16 uses Turbopack as the default bundler. Serwist (the current recommended PWA library for Next.js, successor to next-pwa) hooks into the webpack build pipeline via `withSerwistInit` in `next.config.ts`. Running `next build` without explicitly specifying `--webpack` causes Serwist to fail silently or error out during the webpack plugin injection step. The service worker is never generated, PWA is never installed, and there is no clear error message pointing to the bundler conflict.

The original `next-pwa` package is worse — it requires `--webpack` for both dev and production builds, making Turbopack completely unavailable for the project.

**Why it happens:**
Serwist and next-pwa both use webpack's `InjectManifest` plugin from `workbox-webpack-plugin` to inject the precache manifest into the service worker. Turbopack does not support webpack plugins. As of Serwist 9 (March 2026), Turbopack support exists for dev mode via a separate config path, but production builds still require webpack.

**How to avoid:**
- Use Serwist (not the deprecated `next-pwa` or `@ducanh2912/next-pwa`) for Next.js 16. Serwist 9 has the best compatibility.
- Explicitly set build scripts: `"build": "next build --webpack"` in `apps/web/package.json`. Keep `"dev": "next dev --turbopack"` for fast iteration in development (service worker is disabled in dev mode anyway).
- Do NOT use Turbopack for production builds until Serwist explicitly documents Turbopack production support.
- In `next.config.ts`, disable Serwist in development: `disable: process.env.NODE_ENV === 'development'`. Service workers in development cause hard-to-debug caching problems.
- Check the Serwist docs for the Turbopack-specific quick-start path if Turbopack production support lands before implementation.

**Warning signs:**
- `next build` fails with webpack plugin registration errors.
- `public/sw.js` is not generated after build.
- The manifest does not appear in the browser's Application tab after deployment.
- Install prompt never appears even on HTTPS.

**Phase to address:** PWA phase. Validate the build pipeline produces `public/sw.js` and `public/manifest.json` as the very first check.

---

### Pitfall 5: Service Worker Caches API Responses and Serves Stale Session Data

**What goes wrong:**
Serwist/Workbox precaches Next.js static assets by default. If the caching strategy is not configured carefully, it can cache API responses from the Fastify backend (e.g., `GET /api/sessions`). After install, the browser serves the cached stale session list offline instead of fetching fresh data — or worse, serves a response from a previous server restart that shows sessions that no longer exist.

In a more subtle variant: `skipWaiting: true` combined with an overly broad cache strategy means that when a new service worker activates mid-session, it switches the active worker while the page is loaded — potentially causing inconsistent asset versions between what is cached and what is currently executing.

**Why it happens:**
Default Workbox caching strategies are broad. The `NetworkFirst` strategy — best for dynamic data — must be explicitly configured for API routes. Developers copy a getting-started config that uses `CacheFirst` for everything or that matches all routes with `/.*/`.

**How to avoid:**
- In the service worker (`app/sw.ts`), only precache Next.js static assets (JS, CSS, images). Explicitly exclude the Fastify API (`/api/*` or `http://localhost:PORT/*`) from all caching strategies.
- Use `NetworkFirst` with a short timeout for any routes that serve session metadata.
- For this project specifically: the Fastify API runs on a different port — do not register any runtime caching strategy for cross-origin API requests unless you explicitly need offline support for that data.
- Never set `skipWaiting: true` without understanding its consequences: the old service worker can be replaced mid-page-load, potentially serving mixed asset versions. For a personal tool, `skipWaiting: true` + `clientsClaim: true` is acceptable but test deployment behavior explicitly.
- Do NOT cache notification subscription endpoints.

**Warning signs:**
- Session list shows sessions that no longer exist after server restart.
- API calls return old data in the Network tab but requests show `(ServiceWorker)` as the initiator.
- After deploying a fix, users still see the old behavior (stale service worker serving old assets).

**Phase to address:** PWA phase, during caching strategy configuration. Test with DevTools → Application → Cache Storage to verify no API responses are cached.

---

### Pitfall 6: PWA Manifest scope/start_url Mismatch Silently Blocks Install Prompt

**What goes wrong:**
The browser's PWA install prompt never appears, and no error is shown. The install criterion fails silently when the web app manifest's `scope` and `start_url` are misconfigured. In a Next.js monorepo deployed to a subpath or with a `basePath` configured, the default `/` scope and start_url do not match the actual served URL, so the browser considers the manifest invalid.

A related failure: the manifest file is served with `Content-Type: text/plain` instead of `application/manifest+json`. Chrome's Lighthouse audit will catch this, but the app will appear to work correctly while never actually being installable.

**Why it happens:**
- Default Serwist/Workbox manifest templates assume the app is served at `/`. If `next.config.ts` has `basePath: '/app'`, the manifest must set `"scope": "/app/"` and `"start_url": "/app/"`.
- The `scope` property must end with a trailing slash; without it, Chrome silently expands scope to the domain root, causing mismatch.
- Some static file servers or CDNs default MIME types for `.json` to `text/plain`.

**How to avoid:**
- Set `scope` and `start_url` explicitly in `manifest.json` matching the actual served URL. For root deployment: `"scope": "/"` and `"start_url": "/"`.
- Serve `manifest.json` from `app/manifest.ts` (Next.js dynamic manifest route) which automatically sets the correct `Content-Type`. Alternatively, confirm the static file MIME type in the Fastify static file server if serving the Next.js export through Fastify.
- Run Lighthouse's PWA audit (`--preset=pwa`) in CI on every build to catch installability regressions.
- Test install prompt on both Chrome desktop and Safari iOS (Safari requires the user to explicitly "Add to Home Screen" — it never shows a banner prompt).

**Warning signs:**
- Chrome DevTools → Application → Manifest shows "No matching service worker detected" or "start_url does not match."
- Lighthouse PWA score < 100 despite service worker and manifest being present.
- No install prompt on HTTPS even after multiple visits.
- `Content-Type` in Network tab for manifest request shows `text/plain`.

**Phase to address:** PWA phase. Validate installability with Chrome Lighthouse PWA audit before marking the phase complete.

---

### Pitfall 7: VAPID Keys Regenerated After Users Subscribe — All Subscriptions Silently Broken

**What goes wrong:**
VAPID private/public keys are regenerated (e.g., the server is redeployed to a new environment, `.env` is recreated, or keys are incorrectly treated as ephemeral). All existing push subscriptions stored in the database are now useless — attempting to send a push notification with the new VAPID keys to subscriptions created with the old keys returns HTTP 403 from the push service. The failure is silent from the client's perspective: the user receives no notification and sees no error.

**Why it happens:**
Developers treat VAPID keys as environment config to be regenerated on fresh deploys, the same way they would rotate a JWT secret. Unlike JWT secrets, VAPID keys are embedded into the push subscription endpoint URL negotiated with the browser. The browser validates the subscription against the `applicationServerKey` it was subscribed with. Changing keys means all old subscriptions are permanently invalid.

**How to avoid:**
- Generate VAPID keys exactly once: `npx web-push generate-vapid-keys`. Commit the **public key** to the repo's environment config. Store the **private key** in a secret manager or the server's persistent `.env` file — never regenerate without a migration plan.
- Store the VAPID public key in a well-known location accessible to the frontend (e.g., `/api/push/vapid-public-key`). The frontend must use this to subscribe — never hardcode the key in the frontend build.
- If key rotation is ever required: implement a migration that re-subscribes all existing clients with the new key before decommissioning the old key. This requires a coordinated client-server deployment.
- For this personal tool: store the VAPID key pair in the server's `.env` and document that it must be preserved across deploys.

**Warning signs:**
- Push notifications stop working after a server redeploy.
- `sendNotification()` returns HTTP 403 (Forbidden) for all subscriptions.
- Browser DevTools → Application → Push Messaging shows old subscription endpoint but notifications never arrive.

**Phase to address:** Push Notifications phase. Generate VAPID keys before writing any push code and document their persistence requirement immediately.

---

### Pitfall 8: Stale Push Subscriptions Accumulate — 410 Errors Not Handled

**What goes wrong:**
Stored push subscriptions become invalid when: the user revokes notification permission in browser settings, the browser clears site data, or the push service endpoint expires. Attempting to send to invalid subscriptions returns HTTP 410 (Gone) from the push service. Without handling this error, the invalid subscription stays in storage forever and every future push attempt for that user throws — eventually causing unhandled promise rejections that crash the notification send loop for all other valid subscriptions.

**Why it happens:**
Developers send notifications with `webpush.sendNotification()` and either do not handle the returned promise's rejection or only check for success, ignoring error status codes. The `web-push` package throws an error object with a `.statusCode` property for non-2xx responses — this must be explicitly checked.

**How to avoid:**
- Wrap every `webpush.sendNotification()` call in try/catch. On catch, check `error.statusCode`:
  - **410 (Gone)** or **404 (Not Found)**: subscription is permanently invalid — delete it from storage immediately.
  - **429 (Too Many Requests)**: back off and retry with exponential delay.
  - **400 (Bad Request)**: log the full error — likely a VAPID misconfiguration or malformed subscription.
  - **5xx**: transient — retry up to 3 times.
- Send notifications sequentially (or in small batches), not with `Promise.all()` — one failed subscription throwing should not abort delivery to all others.
- Periodically (e.g., on server start) validate stored subscriptions by checking that the endpoint URL is still reachable with a zero-payload test push.

**Warning signs:**
- Unhandled promise rejections in server logs mentioning push endpoints.
- Notification delivery rate drops to 0% after the user re-installs the PWA or clears browser data.
- Server logs accumulate `410 Gone` errors for the same subscription endpoint.

**Phase to address:** Push Notifications phase, specifically the notification send function. Write the error-handling wrapper before wiring any status-change triggers to it.

---

### Pitfall 9: Requesting Push Notification Permission Immediately on Page Load

**What goes wrong:**
The browser's native push permission dialog appears the moment the user opens the app. The user, lacking context, clicks "Block." Once blocked, the permission is permanently denied — `Notification.permission === 'denied'` — and the browser will not show the prompt again. The only recovery is the user manually navigating to browser settings to re-allow the permission. For a personal tool, this is a one-way door to a broken feature.

**Why it happens:**
Developers call `Notification.requestPermission()` or `registration.pushManager.subscribe()` directly in a `useEffect` on the main page load. This feels natural ("just ask once") but violates the UX principle that permission requests must be contextual.

**How to avoid:**
- Never call `Notification.requestPermission()` on page load.
- Use the double-permission pattern: show an in-app toggle (e.g., in a settings panel) that explains what notifications will be sent ("Claude waiting for input", "Session complete"). Only after the user clicks this toggle, trigger the browser permission prompt.
- Before triggering the prompt, check `Notification.permission`:
  - `'default'`: safe to prompt.
  - `'granted'`: subscribe silently — no prompt needed.
  - `'denied'`: show a help message explaining how to re-enable in browser settings — do not attempt to prompt again.
- Persist the user's in-app preference (enabled/disabled) separately from the browser permission — the user should be able to disable notifications without revoking browser permission.

**Warning signs:**
- The browser permission dialog appears on first page load before any interaction.
- `Notification.permission` is `'denied'` immediately after deployment.
- Users report never seeing notifications despite having the app open.

**Phase to address:** Push Notifications phase, before any notification delivery code. The permission UX must be designed first because a denied permission cannot be recovered from programmatically.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Store ring buffer as raw UTF-8 string (not base64 chunks) | Simpler read/write | ANSI sequences may be mangled at chunk boundaries on disk read | Only if you flush the entire buffer as a single atomic string (no chunking) |
| Use `fs.writeFile` without temp-file-rename pattern | 3 fewer lines of code | 0-byte sessions file on crash; data loss with no recovery | Never — use `write-file-atomic` or the rename pattern |
| Flush ring buffer to disk on every PTY data event | Session data always up-to-date | Disk I/O on every keystroke and every output byte; kills performance with multiple sessions | Never — debounce to at most once per 10 seconds |
| Hardcode VAPID public key in frontend bundle | Simpler frontend config | Key change requires frontend redeploy and all subscriptions break | Never — serve from `/api/push/vapid-public-key` |
| Use `Promise.all()` for batch push sends | Simpler code | One expired subscription throws, aborting all in-flight sends | Never — send sequentially or use `Promise.allSettled()` |
| Enable Serwist in development mode | Can test PWA in dev | Service worker caches responses during dev, making API changes invisible | Never — always `disable: process.env.NODE_ENV === 'development'` |
| `next-pwa` instead of Serwist | More Stack Overflow answers | Requires `--webpack` for all builds including dev; blocks Turbopack entirely | Never for Next.js 16 — use Serwist |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| node-pty ring buffer + JSON | `JSON.stringify(ptyBuffer)` where buffer contains circular IPty object references | Only stringify plain data: `{ id, name, cwd, flags, status, chunks: [...base64strings] }` |
| node-pty output + JSON | Storing raw ANSI bytes as JSON string | Encode each chunk as base64: `chunk.toString('base64')`; decode on replay with `Buffer.from(s, 'base64')` |
| fs + session persistence | `fs.writeFile()` directly to sessions file | Write to `.tmp` first, then `fs.rename()` — or use `write-file-atomic` |
| Serwist + Next.js 16 | `next build` uses Turbopack by default | Force webpack for builds: `next build --webpack` in build script |
| Serwist + development | Service worker active in dev mode | Always `disable: process.env.NODE_ENV === 'development'` in Serwist config |
| web-push + VAPID | `webpush.setVapidDetails()` called with generated-then-discarded keys | Generate once, persist in `.env`, never regenerate unless all clients are re-subscribed |
| web-push + error handling | `await webpush.sendNotification()` without try/catch | Always catch; check `error.statusCode`; delete subscription on 410/404; retry on 429/5xx |
| Push permission + UX | Calling `Notification.requestPermission()` in useEffect on mount | Show in-app toggle first; only request permission after explicit user action in settings UI |
| PWA manifest + Next.js | Static `public/manifest.json` with wrong Content-Type | Use `app/manifest.ts` dynamic route for automatic correct Content-Type headers |
| Push subscription storage | Storing subscription objects in memory only | Persist to disk (JSON file) on every new subscription — subscriptions are lost on server restart otherwise |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Write ring buffer to disk on every PTY `onData` event | Disk I/O spikes; server CPU/IO bound; noticeable latency on terminal output | Debounce flush: write at most once every 10s, always flush on `ptyProcess.onExit` | Immediately visible with >2 active sessions |
| Parse entire sessions JSON file on every read | Slow API response for session list as file grows | Load once at startup into memory; keep in-memory as source of truth; write-through to disk | At ~100 sessions with large ring buffers |
| Unbounded ring buffer persisted to disk | Disk usage grows continuously; slow startup parse | Cap the chunk array length in both memory and persisted form (e.g., 500 chunks max) | Noticeable after ~8h of continuous use per session |
| `Promise.all()` for push to many subscriptions | One slow push endpoint blocks all others; one failure aborts batch | Use `Promise.allSettled()` or sequential send with per-subscription error handling | At >1 stored subscription (even for a personal tool, this is a correctness issue) |

---

## Security Mistakes

This is a personal, single-user, local tool — standard multi-user concerns are out of scope. Domain-specific concerns for the new features:

| Mistake | Risk | Prevention |
|---------|------|------------|
| Storing VAPID private key in `public/` directory or committing to git | Key compromise allows impersonating the server to all push services | Store only in `.env`; add `.env` to `.gitignore`; keep VAPID public key in source, private key in secrets |
| Accepting arbitrary push subscription objects from client without validation | Malformed subscription could trigger errors in `web-push` library | Validate that `endpoint`, `keys.auth`, and `keys.p256dh` are present and non-empty strings before storing |
| Writing session data (including conversation history) to a world-readable path | Local privilege escalation on a shared machine | Write sessions to `~/.local/share/claude-manager/` or a path with 600 permissions; not inside the project `public/` directory |
| Serving the sessions data file via Fastify's static file serving | Session history (potentially sensitive) accessible to anyone who knows the URL | Ensure the sessions persistence path is outside any statically served directory |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Requesting notification permission on page load | Permission permanently blocked; user never receives notifications | Double-permission pattern: in-app toggle → explain value → then browser prompt |
| No way to disable notifications without revoking browser permission | User who wants fewer notifications is forced to block all | In-app toggle in settings that suppresses sends from the server side; persisted as user preference |
| Notification fires for every status transition including rapid ones | Notification spam — Claude cycles idle/working/waiting multiple times per request | Debounce notification triggers: only send if status holds for >3 seconds; suppress if browser tab is currently focused |
| Notification click does not navigate to the relevant session | User taps notification, app opens to wrong session | Include `sessionId` in notification data payload; handle `notificationclick` in service worker to navigate to `/?session=<id>` |
| PWA installed but push notifications not set up | User installs app expecting full functionality; notifications silently never work | After PWA install, surface a one-time prompt in the app to enable notifications (not the browser dialog — an in-app CTA) |
| Session history shows "history unavailable" after restart because file was corrupted | Trust loss — user thinks persistence failed | On parse error at startup, log the corruption with timestamp and fall back gracefully; show "History may be incomplete" badge rather than silent omission |

---

## "Looks Done But Isn't" Checklist

- [ ] **Session persistence:** Server restart shows sessions in dashboard — verify ring buffer content replays correctly with ANSI colors intact (not just that sessions appear in the list)
- [ ] **Persistence atomicity:** Kill the server process with `kill -9` mid-write — verify the sessions file is not corrupted on next start
- [ ] **Ring buffer size on disk:** Run 10,000 PTY data events through one session — verify the sessions file does not grow beyond the expected bounded size
- [ ] **PWA installable:** Run Lighthouse PWA audit (`--preset=pwa`) and verify score is 100 — all criteria met, not just "service worker present"
- [ ] **Service worker scope:** Navigate to `/` — verify the service worker in DevTools → Application → Service Workers shows correct scope and status "Activated and is running"
- [ ] **No API caching:** Open DevTools → Network tab, filter by "Fetch/XHR", make a session list request — verify the initiator is NOT "(ServiceWorker)"
- [ ] **VAPID key persistence:** Delete and recreate the server's `.env` — verify push subscriptions still work (they should not; document that VAPID keys must be preserved)
- [ ] **Push 410 handling:** Manually invalidate a stored subscription (clear site data in browser) — verify the server removes the subscription from storage after the next send attempt
- [ ] **Permission denied recovery:** Click "Block" on the browser permission prompt — verify the app shows a help message explaining how to re-enable, not a blank toggle
- [ ] **Notification click navigation:** Receive a notification while the app is in the background — click it — verify the correct session is focused in the dashboard
- [ ] **Notification not spam:** Trigger rapid status transitions (idle → working → idle) — verify only one notification fires, not one per transition

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Ring buffer JSON corruption (circular ref) | LOW | Replace `JSON.stringify(session)` with an explicit serializer that only picks safe fields; fix is isolated |
| Sessions file corrupted by non-atomic write | LOW | Implement temp-file-rename pattern; add startup fallback that tries `.tmp` if primary file is corrupt |
| Ring buffer growing unboundedly on disk | LOW | Add max chunk count enforcement to both the write path and the startup read; prune existing file on next start |
| Serwist/Turbopack conflict blocking builds | LOW | Add `--webpack` flag to build script; 5-minute fix once diagnosed |
| VAPID keys regenerated — all subscriptions broken | HIGH | No programmatic recovery; all clients must re-subscribe; add UI prompt explaining that push setup is required again |
| Push permission permanently blocked by user | MEDIUM | Provide clear instructions for re-enabling in browser settings; add detection of `'denied'` state to show help UI |
| Stale subscriptions accumulate (no 410 handling) | LOW | Add try/catch with status code check to send function; delete on 410/404 |
| Service worker caching API responses | MEDIUM | Update Serwist runtime caching config to exclude API routes; test with Cache Storage DevTools; force SW update |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| ANSI escape sequences break JSON serialization | Session Persistence (Phase 1 of v1.1) | Replay persisted buffer; verify ANSI colors match original terminal output |
| Non-atomic disk writes corrupt sessions file | Session Persistence (Phase 1 of v1.1) | `kill -9` server mid-write; verify file parseable on next start |
| Ring buffer grows unboundedly on disk | Session Persistence (Phase 1 of v1.1) | Measure sessions file size after 10K PTY events; must stay ≤ configured max |
| Serwist requires webpack, conflicts with Turbopack | PWA Phase (Phase 2 of v1.1) | `next build --webpack` generates `public/sw.js` without errors |
| Service worker caches API responses | PWA Phase (Phase 2 of v1.1) | Network tab shows API requests initiated from network, not ServiceWorker |
| PWA manifest scope/start_url mismatch | PWA Phase (Phase 2 of v1.1) | Lighthouse PWA audit score 100; install prompt appears on HTTPS |
| VAPID key regeneration breaks subscriptions | Push Notifications Phase (Phase 3 of v1.1) | Document key persistence; verify sends succeed after server restart without key change |
| Stale subscriptions accumulate (410 not handled) | Push Notifications Phase (Phase 3 of v1.1) | Invalidate a subscription manually; verify it is removed from storage on next send |
| Push permission requested on page load | Push Notifications Phase (Phase 3 of v1.1) | Verify no browser prompt appears on fresh page load; prompt only appears after user opens settings |
| Notification click does not navigate to session | Push Notifications Phase (Phase 3 of v1.1) | Click notification while app is backgrounded; verify correct session is focused |

---

## Sources

- [LogRocket: Build a Next.js 16 PWA with true offline support](https://blog.logrocket.com/nextjs-16-pwa-offline-support/) — Serwist + Turbopack/webpack bundler split, `disable` in dev — MEDIUM confidence
- [Serwist Getting Started — @serwist/next](https://serwist.pages.dev/docs/next/getting-started) — official setup steps, webpack requirement, tsconfig changes — HIGH confidence
- [Serwist GitHub Issue #54: next dev --turbo support](https://github.com/serwist/serwist/issues/54) — Turbopack dev support status, Serwist 9 backport — HIGH confidence
- [web-push npm package](https://www.npmjs.com/package/web-push) — VAPID setup, `setVapidDetails`, `sendNotification` API — HIGH confidence
- [Pushpad: Web Push errors explained (HTTP status codes)](https://pushpad.xyz/blog/web-push-errors-explained-with-http-status-codes) — 410/404/429/400/5xx handling — HIGH confidence
- [Pushpad: Web Push error 410 subscription expired](https://pushpad.xyz/blog/web-push-error-410-the-push-subscription-has-expired-or-the-user-has-unsubscribed) — delete-on-410 pattern — HIGH confidence
- [PQVST: Demystifying Web Push Notifications](https://pqvst.com/2023/11/21/web-push-notifications/) — subscription persistence, VAPID mandatory for Chrome/Safari, expirationTime field, error handling — MEDIUM confidence
- [web.dev: Push Notifications Permissions UX](https://web.dev/articles/push-notifications-permissions-ux) — immediate permission anti-pattern, double-permission pattern, settings panel approach — HIGH confidence (official Google guidance)
- [web.dev: Sending messages with web push libraries](https://web.dev/articles/sending-messages-with-web-push-libraries) — error handling, subscription management — HIGH confidence
- [MDN: start_url web app manifest](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/start_url) — scope/start_url matching rules — HIGH confidence
- [Chrome DevTools: Installable manifest requirements](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest) — Content-Type, scope rules, service worker scope — HIGH confidence
- [npm/write-file-atomic GitHub](https://github.com/npm/write-file-atomic) — atomic write-then-rename pattern, concurrent write serialization — HIGH confidence
- [nodejs/help#2346: writeFile corrupts data with high-frequency requests](https://github.com/nodejs/help/issues/2346) — race condition with fs.writeFile on same file — HIGH confidence
- [rewindtty GitHub Issue #1: ANSI escape sequence recording](https://github.com/debba/rewindtty/issues/1) — ANSI byte serialization consideration when recording PTY streams — MEDIUM confidence
- [Pushpad: Best UI/UX for web push subscriptions](https://pushpad.xyz/blog/best-ui-ux-for-subscribing-users-to-web-push-notifications) — timing, in-app toggle, double-permission pattern — MEDIUM confidence

---
*Pitfalls research for: Session Persistence + PWA + Push Notifications added to Fastify 5 + Next.js 16 + node-pty 1.1.0*
*Researched: 2026-03-26*
