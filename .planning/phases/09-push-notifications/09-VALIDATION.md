---
phase: 9
slug: push-notifications
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-27
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts |
| **Quick run command** | `pnpm --filter api test --run` |
| **Full suite command** | `pnpm test --run` |
| **Estimated runtime** | ~15 seconds |

---

## Sampling Rate

- **After every task commit:** Run `pnpm --filter api test --run`
- **After every plan wave:** Run `pnpm test --run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 15 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 9-01-01 | 01 | 0 | PUSH-01 | unit | `pnpm --filter api test --run src/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-01-02 | 01 | 1 | PUSH-01 | unit | `pnpm --filter api test --run src/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-01-03 | 01 | 1 | PUSH-02 | unit | `pnpm --filter api test --run src/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-01-04 | 01 | 1 | PUSH-03 | unit | `pnpm --filter api test --run src/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-02-01 | 02 | 1 | PUSH-04 | unit | `pnpm --filter api test --run src/routes/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-02-02 | 02 | 1 | PUSH-05 | unit | `pnpm --filter api test --run src/routes/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-02-03 | 02 | 2 | PUSH-06 | unit | `pnpm --filter api test --run src/routes/push.test.ts` | ❌ W0 | ⬜ pending |
| 9-03-01 | 03 | 2 | NOTIF-01 | unit | `pnpm --filter web test --run src/hooks/useNotifications.test.ts` | ❌ W0 | ⬜ pending |
| 9-03-02 | 03 | 2 | NOTIF-02 | manual | n/a — browser API | n/a | ⬜ pending |
| 9-04-01 | 04 | 2 | NOTIF-03 | unit | `pnpm --filter web test --run src/components/NotificationBell.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `apps/api/src/push.test.ts` — stubs for PUSH-01, PUSH-02, PUSH-03
- [ ] `apps/api/src/routes/push.test.ts` — stubs for PUSH-04, PUSH-05, PUSH-06
- [ ] `apps/web/src/hooks/useNotifications.test.ts` — stubs for NOTIF-01
- [ ] `apps/web/src/components/NotificationBell.test.ts` — stubs for NOTIF-03

*Existing vitest infrastructure covers the framework — only test stub files need to be created.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Browser permission dialog appears after user confirms in-app toggle | PUSH-04 | Requires native browser UI interaction | 1. Open dashboard in browser. 2. Click notification toggle. 3. Confirm in-app prompt appears. 4. Verify browser permission dialog appears after confirmation. |
| Push notification received when browser tab is closed | PUSH-01 | Requires real device/background tab test | 1. Subscribe to push. 2. Close tab. 3. Trigger a session status change via API. 4. Verify OS-level notification appears. |
| iOS push notification received from standalone PWA | PUSH-01 | Requires physical iOS 16.4+ device | 1. Install PWA on iOS. 2. Close app. 3. Trigger status change. 4. Verify notification arrives. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 15s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
