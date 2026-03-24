---
phase: 3
slug: dashboard-status
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-25
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest ^4.1.1 |
| **Config file (API)** | `apps/api/vitest.config.ts` (exists) |
| **Config file (Web)** | `apps/web/vitest.config.ts` (exists, jsdom env, setupFiles: ./src/__tests__/setup.ts) |
| **Quick run command** | `pnpm --filter @workspace/api test` |
| **Full suite command** | `pnpm turbo test` |
| **Estimated runtime** | ~2 seconds (API quick), ~10 seconds (full) |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter @workspace/api test`
- **After every plan wave:** Run `pnpm turbo test`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** ~2 seconds (API), ~10 seconds (full)

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 3-W0-01 | W0 | 0 | STAT-01, SESS-03, DASH-02, DASH-03 | unit | `pnpm --filter @workspace/api test -- --reporter=verbose session-manager-phase3` | ❌ W0 | ⬜ pending |
| 3-W0-02 | W0 | 0 | STAT-01 | integration | `pnpm --filter @workspace/api test -- hooks` | ❌ W0 | ⬜ pending |
| 3-W0-03 | W0 | 0 | DASH-04 | unit | `pnpm --filter @workspace/web test -- store` | ❌ W0 | ⬜ pending |
| 3-01-01 | 01 | 1 | SESS-03 | unit+integration | `pnpm --filter @workspace/api test -- session-manager-phase3 sessions.test` | ❌ W0 | ⬜ pending |
| 3-01-02 | 01 | 1 | TERM-04 | unit | `pnpm --filter @workspace/api test -- session-manager` | Extend existing | ⬜ pending |
| 3-01-03 | 01 | 1 | STAT-01, DASH-02, DASH-03 | unit | `pnpm --filter @workspace/api test -- session-manager-phase3` | ❌ W0 | ⬜ pending |
| 3-02-01 | 02 | 1 | STAT-01 | integration | `pnpm --filter @workspace/api test -- hooks` | ❌ W0 | ⬜ pending |
| 3-03-01 | 03 | 2 | DASH-01 | integration | `pnpm --filter @workspace/api test -- sessions.test` | Extend existing | ⬜ pending |
| 3-04-01 | 04 | 2 | DASH-04 | unit | `pnpm --filter @workspace/web test -- store` | ❌ W0 | ⬜ pending |
| 3-05-01 | 05 | 3 | DASH-01, DASH-02, DASH-03, DASH-04 | manual | See manual verifications below | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/api/src/__tests__/session-manager-phase3.test.ts` — stubs for STAT-01 (4-state status machine), SESS-03 (name default = last cwd segment), DASH-02 (soft-delete: kill keeps session in Map with status=closed), DASH-03 (outputBuffer retained after kill)
- [ ] `apps/api/src/__tests__/hooks.test.ts` — stubs for STAT-01 hook-driven status updates (UserPromptSubmit, Stop, PermissionRequest)
- [ ] `apps/web/src/__tests__/store.test.ts` — stubs for DASH-04 filter/sort logic (Zustand getFilteredSorted)

*Existing `session-manager.test.ts`, `sessions.test.ts`, `sessions-ws.test.ts` cover TERM-04 ring buffer patterns — extend rather than replace.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dashboard renders all sessions with correct status badges | DASH-01 | Browser UI rendering | Open dashboard, verify session list shows name, cwd, status badge, lastActiveAt |
| Clicking session switches terminal pane | DASH-01, DASH-02 | User interaction flow | Click different sessions, verify terminal switches without losing other sessions |
| Scrollback replay on page reload | TERM-04 | Requires real PTY + page reload | Start session, send messages, reload page, verify output replayed |
| Conversation history for closed session | DASH-03 | Requires real PTY session lifecycle | Create session, close it, view history log, verify messages retained |
| Sort/filter controls work in browser | DASH-04 | Browser UI interaction | Use sort/filter controls, verify list updates correctly |
| HTTP hook status updates from real Claude CLI | STAT-01 | Requires real claude CLI + hook server | Configure hooks, run claude, verify idle/working/waiting status transitions in dashboard |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
