# Requirements: Claude Code Web Manager

**Defined:** 2026-03-22
**Updated:** 2026-03-26 (v1.1 Persistence & Notifications)
**Core Value:** You can control any number of live Claude Code sessions from the browser, with full interactive PTY fidelity — no terminal required.

## v1.0 Requirements (Validated)

### Core Sessions

- [x] **SESS-01**: User can create a new Claude Code session bound to a working directory
- [x] **SESS-02**: User can view all sessions in a multi-session dashboard with name, cwd, status badge, last-active time
- [x] **SESS-03**: User can select a session and chat with it in real-time (send input, stream PTY output)
- [x] **SESS-04**: User can close/kill an individual session
- [x] **SESS-05**: User can rename a session inline in the dashboard
- [x] **SESS-06**: User can filter sessions by name and sort by status

### PTY & Streaming

- [x] **PTY-01**: Real-time PTY output streaming via WebSocket with ANSI fidelity (xterm.js)
- [x] **PTY-02**: Interactive PTY mode — user can approve/deny tool calls inline
- [x] **PTY-03**: Scrollback ring buffer replayed on WebSocket reconnect
- [x] **PTY-04**: Session status tracked: idle / working / waiting for input / closed
- [x] **PTY-05**: Tool call approval detection with pulsing amber badge

### UX & Config

- [x] **UX-01**: User can view conversation history for any session including closed ones
- [x] **UX-02**: User can set custom CLI flags (e.g. --dangerously-skip-permissions) on session creation
- [x] **UX-03**: Configurable CORS origin via ALLOWED_ORIGIN env var

## v1.1 Requirements

Requirements for v1.1 release. Each maps to roadmap phases.

### Session Persistence

- [x] **PERSIST-01**: Session metadata (id, name, cwd, flags, status, timestamps) ถูก persist ลง SQLite ทุกครั้งที่ state เปลี่ยน — รอดจาก server restart
- [x] **PERSIST-02**: Sessions ที่ persist ไว้ปรากฏใน dashboard เป็น "closed" หลัง server restart
- [x] **PERSIST-03**: User สามารถ Reopen persisted session ได้ — spawn PTY ใหม่ด้วย cwd และ flags เดิม

### PWA

- [x] **PWA-01**: App มี PWA manifest (name, icons 192+512, display: standalone) — ผ่าน browser installability check
- [x] **PWA-02**: Service worker ลงทะเบียนและ active อยู่ — จัดการ push events ได้
- [x] **PWA-03**: User สามารถติดตั้ง app ไว้ที่ Home Screen ผ่าน Chrome/Safari/iOS ได้

### Push Notifications

- [x] **PUSH-01**: VAPID key pair ถูก generate และ push subscription เก็บใน SQLite — รอดจาก server restart
- [x] **PUSH-02**: User ได้รับ push notification เมื่อ session เปลี่ยนเป็น "waiting for input"
- [x] **PUSH-03**: User ได้รับ push notification เมื่อ session เปลี่ยนเป็น "idle" (งานเสร็จ)
- [x] **PUSH-04**: User ได้รับ push notification เมื่อ session exit โดยไม่คาดหมาย (crash/error)
- [ ] **PUSH-05**: User สามารถ enable/disable push notifications ผ่าน in-app toggle — มี soft permission prompt ก่อน browser dialog
- [x] **PUSH-06**: Stale subscriptions ถูกลบอัตโนมัติเมื่อ browser revoke permission (410/404 handler)

### In-App Notifications

- [x] **NOTIF-01**: Dashboard แสดง notification bell icon พร้อม unread count badge
- [x] **NOTIF-02**: User สามารถเปิด notification log เพื่อดูประวัติ status changes (session name, event, timestamp)
- [x] **NOTIF-03**: User สามารถ clear notification history ได้

## Future Requirements (v1.2+)

### Content

- **CONT-01**: User สามารถ export session conversation history เป็น Markdown หรือ plain text ได้
- **CONT-02**: Multi-pane view — ดู sessions แบบ side-by-side ในแท็บเดียว

### Push (deferred)

- **PUSH-07**: Notification click navigates to the relevant session in the dashboard
- **PUSH-08**: Per-notification-type toggles (waiting / idle / error independently)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Ring buffer history persistence | User selected: survive restart + reopen only — history replay on disk deferred |
| Offline support (PWA caching) | Requires Serwist + webpack, conflicts with Turbopack — defer to v1.2 |
| External push relay (Firebase/OneSignal) | Self-hosted VAPID is correct for a personal tool; no external dependency needed |
| Automatic session restart on crash | Context is lost on PTY exit; manual reopen is the correct UX |
| Authentication / multi-user | Personal tool, single user, no auth needed |
| File browser or editor | Not part of session management scope |
| Mobile-optimized UI | Desktop web only; PTY terminal UX doesn't translate to mobile |
| Cost analytics | Use Anthropic console directly |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| PERSIST-01 | Phase 7 | Complete |
| PERSIST-02 | Phase 7 | Complete |
| PERSIST-03 | Phase 7 | Complete |
| PWA-01 | Phase 8 | Complete |
| PWA-02 | Phase 8 | Complete |
| PWA-03 | Phase 8 | Complete |
| PUSH-01 | Phase 9 | Complete |
| PUSH-02 | Phase 9 | Complete |
| PUSH-03 | Phase 9 | Complete |
| PUSH-04 | Phase 9 | Complete |
| PUSH-05 | Phase 9 | Pending |
| PUSH-06 | Phase 9 | Complete |
| NOTIF-01 | Phase 9 | Complete |
| NOTIF-02 | Phase 9 | Complete |
| NOTIF-03 | Phase 9 | Complete |

**Coverage:**
- v1.1 requirements: 15 total
- Mapped to phases: 15
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-22*
*Last updated: 2026-03-26 after v1.1 roadmap creation*
