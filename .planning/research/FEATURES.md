# Feature Research

**Domain:** Developer tooling PWA — session persistence + push notifications for AI CLI manager
**Researched:** 2026-03-26
**Confidence:** HIGH — official Next.js docs (verified 2026-03-25), MDN Web Push API, web-push npm library, Claude Code hooks guide, real-world AI coding notification implementations

---

## Context: What Already Exists (v1.0)

The features below are **already shipped** and must not be re-planned:

- Multi-session dashboard with status badges (idle / working / waiting / closed)
- Real-time PTY streaming via WebSocket (xterm.js 6, ANSI fidelity)
- Tool call approval detection (pulsing amber badge, inline approve/deny)
- Session rename, filter by name, sort by status
- History replay via ring buffer (ring buffer lives in-memory, lost on server restart)
- Custom CLI flags on session creation
- Configurable CORS origin

This milestone (v1.1) adds: **session persistence across server restart**, **PWA installability**, and **push notifications**.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features for this milestone that users will consider non-negotiable. Missing any one = the milestone feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Sessions survive server restart | The stated goal of v1.1. Without this, the ring buffer and session metadata are lost every restart — users return to a blank dashboard | HIGH | Requires serializing session metadata + ring buffer to disk on every mutation; load and restore on startup |
| Closed sessions visible in dashboard after restart | Users expect to see what ran before, even if the PTY is gone. "I started that refactor yesterday — what did it do?" | MEDIUM | Sessions stored as closed with cwd, name, flags, and history intact; render like existing closed sessions |
| History replay for persisted sessions | If you can see an old session, you expect to scroll through its output | MEDIUM | Ring buffer content must be persisted alongside metadata; load lazily on session open |
| PWA installable (Add to Home Screen) | Without this, "PWA" is just a manifest file — the install affordance is the entire point of the feature | MEDIUM | Valid `app/manifest.ts` + two icon sizes (192, 512) + served over HTTPS. Next.js App Router has built-in manifest support — no external library needed |
| Push notification when session needs input | The core AFK scenario: Claude is waiting and you are not at the computer | HIGH | Requires VAPID key pair, web-push on backend, service worker in browser, push subscription stored on backend |
| Push notification when session completes (idle) | Users walk away while Claude works — they need to know when it's done | HIGH | Same pipeline as "waiting" notification; different event trigger (stop hook / idle status transition) |
| Enable/disable notifications via in-app toggle | Without a toggle, the only way to stop notifications is to revoke browser permission — which is a destructive, hard-to-undo action | MEDIUM | Toggle stores preference; when off, backend skips sendNotification calls even if push subscription exists |

### Differentiators (Competitive Advantage)

Features that go beyond expectations for this milestone and would make the tool stand out.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Reopen persisted session (new PTY, same name/cwd/flags) | Closes the loop on persistence — not just read-only history, but one-click resume in the same context. Competing tools show history but require manual re-spawn | MEDIUM | "Reopen" button on closed persisted sessions; spawns new PTY with stored cwd + flags; ring buffer cleared for fresh session |
| Per-notification-type toggles | "Notify me for approvals but not idle" — precise control beats a single on/off. Power users who run many parallel sessions will batch-ignore idle notifications but always want approvals | LOW | Three toggles: waiting-for-input, idle, session-error; stored in Zustand + persisted to localStorage |
| Notification click → focus correct session | Click the notification → browser focuses, navigates to that session in the dashboard. Removes the friction of "which of my 8 sessions just finished?" | MEDIUM | Service worker `notificationclick` stores session ID in notification data; client-side handler navigates Zustand to that session |
| Soft permission prompt (explain before asking) | Browser push permission is high-stakes — deny once and you cannot re-ask without OS settings. A custom in-app banner explaining the value before triggering the native prompt maximizes opt-in and avoids accidental deny | LOW | Render a shadcn/ui card with "Why we need notifications" before calling `Notification.requestPermission()`; trigger native prompt only after user clicks "Enable" |
| Push notification for session crash/error | Unexpected exits (Claude API timeout, node-pty crash) are the highest-urgency event — work may be lost | LOW | Already detected by existing `pty.onExit` handler; route unexpected exits to a third notification type |
| Atomic disk writes for persistence | Partial writes on crash corrupt the stored sessions file. Write to `.sessions.json.tmp` then rename — a crash mid-write leaves the old file intact | LOW | Platform-standard pattern; `fs.rename` is atomic on POSIX; prevents data loss on kill -9 |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem useful but would harm this milestone.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Offline support / service worker caching | Comes up with any PWA conversation | This tool requires a live WebSocket connection to a running backend — offline mode is meaningless. Caching the shell adds complexity with zero benefit for a local dev tool | Skip offline support entirely; add `Cache-Control: no-store` to critical routes; service worker only handles push events |
| Persist full unlimited history to disk | "I want to scroll back to the beginning of every session forever" | Ring buffers are bounded for a reason — unbounded disk growth on an always-running server would fill disks; sessions that ran for hours produce MBs of ANSI data | Persist the existing ring buffer limit (configurable, default 5000 lines). Document the limit clearly |
| Database (SQLite/Postgres) for persistence | "More robust than JSON files" | Adds native dependency (better-sqlite3 requires node-gyp), migration tooling, and a new failure mode — all for a personal single-user tool. The sessions file will be <1 MB for years of use | JSON file with atomic rename writes. Upgrade path to SQLite is clear if needed later |
| External push relay (Firebase/OneSignal/Pusher) | Easier setup, works on iOS without PWA install | Requires registering external accounts, sharing notification content with third parties, and ongoing dependency on an external service for a personal local tool | VAPID-based Web Push directly through the Fastify backend. Completely self-hosted. Data never leaves the machine |
| Email / SMS / Telegram notifications | "Notify me on my phone even if I don't have the app installed" | Each channel adds integration complexity (SMTP, Twilio, Telegram Bot API) and external dependencies. The PWA install flow is the right answer for this tool | Push notifications through the installed PWA. iOS 16.4+ supports Web Push for installed PWAs |
| Automatic session restart on crash | "Just restart it if Claude exits unexpectedly" | Claude's context is lost on PTY exit — a restarted session would be a new conversation with no memory of previous turns. Auto-restart without context is confusing | Show clear "session crashed" badge + push notification. Let user decide whether to reopen |
| Background sync for offline input queue | Service worker queues input sent while offline | PTY sessions expire; queued input would arrive at a dead or restarted session. Semantics are undefined | Not applicable — real-time only. Fail fast with a clear "disconnected" state |

---

## Feature Dependencies

```
[Disk persistence layer]
    └──required by──> [Sessions survive server restart]
                          └──required by──> [Closed sessions visible after restart]
                          └──required by──> [History replay for persisted sessions]
                          └──required by──> [Reopen persisted session]

[PWA manifest + icons]
    └──required by──> [PWA installable (home screen)]
                          └──required by──> [Push notifications on iOS]
                              (iOS Web Push only works for installed PWAs)

[VAPID key pair]
    └──required by──> [Push subscription registration]
                          └──required by──> [Notifications: waiting-for-input]
                          └──required by──> [Notifications: idle/complete]
                          └──required by──> [Notifications: session crash]

[Service worker (sw.js)]
    └──required by──> [Push subscription registration]
    └──required by──> [Notification display (push event handler)]
    └──required by──> [Notification click → focus session]

[Push subscription stored on backend]
    └──required by──> [Backend-triggered push (all notification types)]

[In-app notification toggle]
    └──enhances──> [Per-notification-type toggles]
    └──requires──> [Push subscription registration]
        (toggle only makes sense after user has subscribed)

[Soft permission prompt]
    └──precedes──> [Notification.requestPermission() call]
        (show before native browser prompt, not after)
```

### Dependency Notes

- **PWA install is a prerequisite for iOS push notifications.** iOS 16.4+ supports Web Push, but only for PWAs added to the home screen via Safari. If you want notifications to work on iOS, the PWA manifest must be correct before any push work begins.
- **Disk persistence must be atomic from the start.** If a naive JSON write is shipped first and replaced with atomic rename later, there is a window where a crash corrupts stored sessions. Build atomic writes into the first version.
- **Service worker lifecycle is independent of React.** The `sw.js` file is registered by the browser once and persists across page loads. Its push event handler fires even when the tab is closed. This is not a React component — it is a separate JS context that must be tested independently.
- **Push subscription endpoint is single-user.** Because this is a personal tool, one subscription endpoint per backend instance is sufficient. No subscription store (DB) needed — persist to the same sessions JSON or a separate `push-subscription.json` file.
- **Notification toggle does not unsubscribe.** The browser subscription remains active; the backend simply skips `webpush.sendNotification()` when the preference is "off". This avoids requiring the user to re-grant permission when they re-enable.

---

## MVP Definition

### Launch With (v1.1)

Minimum to call the milestone complete.

- [ ] Session metadata (id, name, cwd, flags, status, timestamps) persisted to disk on every mutation — survives `kill && npm start`
- [ ] Ring buffer contents persisted alongside metadata — history replay works after restart
- [ ] Persisted sessions appear in dashboard as "closed" on restart — same visual treatment as currently-closed sessions
- [ ] Reopen button on persisted closed sessions — spawns new PTY with original name, cwd, flags
- [ ] `app/manifest.ts` with name, icons (192x192, 512x512), `display: standalone` — passes installability check
- [ ] PWA installable in Chrome (desktop) and Safari (iOS) — home screen shortcut works
- [ ] Service worker (`public/sw.js`) registered — handles push events and notification clicks
- [ ] VAPID key pair generated, stored in `.env` — never committed to git
- [ ] Push subscription endpoint (`POST /push/subscribe`) on Fastify — stores subscription in-memory (and to disk)
- [ ] Notification sent when session transitions to `waiting` (waiting-for-input)
- [ ] Notification sent when session transitions to `idle` (work complete)
- [ ] Notification sent when session exits unexpectedly (error/crash)
- [ ] In-app enable/disable toggle in settings or header — single on/off for all notification types
- [ ] Soft permission prompt shown before native browser prompt — card with value explanation + "Enable" button

### Add After Validation (v1.1 polish)

Features to add once the core pipeline is confirmed working end-to-end.

- [ ] Per-notification-type toggles (waiting / idle / error independently) — once single toggle is proven out
- [ ] Notification click → navigate to correct session — once basic notifications are reliable
- [ ] Atomic disk writes (write-then-rename) — upgrade from direct write once basic persistence is stable

### Future Consideration (v1.2+)

- [ ] Export session history as Markdown — already planned for v1.2
- [ ] Multi-pane side-by-side view — already planned for v1.2
- [ ] Notification history log in-app — "you missed 3 notifications while the tab was closed"

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Session metadata persisted to disk | HIGH | MEDIUM | P1 |
| Ring buffer persisted to disk | HIGH | MEDIUM | P1 |
| Persisted sessions visible after restart | HIGH | LOW | P1 |
| Reopen persisted session | HIGH | MEDIUM | P1 |
| PWA manifest + installable | MEDIUM | LOW | P1 |
| Service worker registration | HIGH | LOW | P1 — required for push |
| VAPID keys + push subscription endpoint | HIGH | MEDIUM | P1 |
| Notification: waiting-for-input | HIGH | MEDIUM | P1 |
| Notification: idle/complete | HIGH | LOW | P1 — same pipeline |
| Notification: crash/error | MEDIUM | LOW | P1 — same pipeline |
| Soft permission prompt | MEDIUM | LOW | P1 — prevent accidental deny |
| In-app notification toggle | HIGH | LOW | P1 |
| Atomic disk writes | MEDIUM | LOW | P2 |
| Per-notification-type toggles | MEDIUM | LOW | P2 |
| Notification click → focus session | MEDIUM | MEDIUM | P2 |

**Priority key:**
- P1: Must have for milestone launch
- P2: Should have, add when P1 pipeline is working
- P3: Nice to have, future consideration

---

## Notification Payload Design

Based on research into AI coding workflow notifications (clauderc.com, web.dev push patterns):

```json
{
  "title": "Claude Code — Waiting for Input",
  "body": "refactor-auth @ ~/projects/myapp",
  "icon": "/icon-192x192.png",
  "badge": "/badge-72x72.png",
  "tag": "session-{sessionId}-waiting",
  "data": {
    "sessionId": "abc123",
    "eventType": "waiting",
    "timestamp": 1711234567890
  }
}
```

**Event type titles and bodies:**

| Event | Title | Body pattern |
|-------|-------|--------------|
| waiting-for-input | "Claude Code — Waiting for Input" | "{sessionName} @ {cwd}" |
| idle (work done) | "Claude Code — Task Complete" | "{sessionName} finished" |
| session-crash | "Claude Code — Session Ended Unexpectedly" | "{sessionName} exited with error" |

**Design rationale:**
- `tag` with sessionId prevents duplicate stacking for repeated status transitions (e.g., Claude enters/exits working multiple times quickly)
- `data.sessionId` enables the `notificationclick` handler to route the user to the right session
- `badge` (72x72 monochrome) is required for Android notification shade icon — use a simple CLI icon

---

## UX Behavior Specifications

### Session Persistence UX

1. **On server start:** Load `sessions.json` from disk. Sessions that were `idle` or `working` at shutdown appear as `closed` (PTY is gone). Sessions already `closed` at shutdown remain `closed`. Ring buffer content is available for replay.
2. **Dashboard display:** Persisted-closed sessions appear identically to currently-closed sessions. No special "persisted" badge needed — the distinction is internal.
3. **Reopen flow:** User clicks "Reopen" button on a closed session. Backend spawns new PTY with stored `cwd` and `flags`. Session gets new `started_at`, ring buffer reset, status returns to `idle`. Original session name preserved.
4. **History replay:** Clicking into a persisted-closed session replays the ring buffer into xterm.js — identical to the existing in-memory replay. User cannot tell the difference between an in-memory and disk-loaded ring buffer.

### Notification Permission Flow

1. User opens Settings panel (or notification toggle area in header)
2. App renders a shadcn/ui callout card: "Get notified when Claude needs your input or finishes a task — even when this tab is in the background"
3. User clicks "Enable Notifications" button
4. App checks `Notification.permission`:
   - If `granted`: proceed directly to `PushManager.subscribe()`
   - If `default`: call `Notification.requestPermission()` → if granted, proceed to subscribe
   - If `denied`: show message "Notifications blocked in browser settings — enable in browser preferences" with no retry button
5. On successful subscription: POST subscription to `POST /push/subscribe` on Fastify backend
6. Toggle shows "Notifications enabled" state; each notification type can be toggled independently

### Notification Behavior

- Notifications fire even when the tab is closed (service worker handles push events)
- Clicking a notification focuses the browser window and navigates to the relevant session (via `clients.openWindow()` in service worker)
- Tag-based deduplication: repeated transitions (e.g., three rapid "waiting" events for the same session) show one notification, not three
- No notification rate limiting needed for a personal tool — session volume is 1-10 sessions, not 1000

---

## Sources

- [Next.js PWA Official Guide — nextjs.org/docs/app/guides/progressive-web-apps](https://nextjs.org/docs/app/guides/progressive-web-apps) — manifest, service worker, VAPID, web-push library usage — HIGH confidence (official docs, updated 2026-03-25)
- [web-push npm library — github.com/web-push-libs/web-push](https://github.com/web-push-libs/web-push) — Node.js VAPID push implementation — HIGH confidence
- [Web Push API Best Practices — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Push_API/Best_Practices) — permission timing, soft prompt rationale — HIGH confidence
- [Common Notification Patterns — web.dev](https://web.dev/articles/push-notifications-common-notification-patterns) — tag deduplication, notificationclick patterns, payload structure — HIGH confidence
- [Push Notifications for AI Coding Workflows — clauderc.com](https://www.clauderc.com/blog/2026-02-28-push-notifications-for-ai-coding-workflows/) — real-world AI workflow trigger events, approval notification patterns, 62% of approvals via notification actions — MEDIUM confidence (single practitioner source, but directly relevant domain)
- [Automate workflows with hooks — Claude Code Docs](https://code.claude.com/docs/en/hooks-guide) — PostToolUse, Stop, PreToolUse hooks are the authoritative trigger source for notifications — HIGH confidence
- [Persistence Patterns for AI Agents — DEV Community](https://dev.to/aureus_c_b3ba7f87cc34d74d49/persistence-patterns-for-ai-agents-that-survive-restarts-59ck) — handoff protocol, file-based storage patterns, atomic write concerns — MEDIUM confidence
- [Serwist for Next.js offline — github.com/serwist/serwist](https://github.com/serwist/serwist) — alternative to next-pwa; relevant if offline support is ever added — MEDIUM confidence (referenced in official Next.js docs)

---
*Feature research for: Session persistence + PWA + push notifications (v1.1 milestone)*
*Researched: 2026-03-26*
