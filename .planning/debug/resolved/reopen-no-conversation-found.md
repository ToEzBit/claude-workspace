---
status: resolved
trigger: "reopen() spawns claude --resume but Claude CLI rejects the conversationId with 'No conversation found with session ID: c27f48c3-7995-4341-83b4-20e8b3115d5f'"
created: 2026-03-31T00:00:00Z
updated: 2026-03-31T11:00:00Z
---

## Current Focus
<!-- OVERWRITE on each update - reflects NOW -->

hypothesis: CONFIRMED ALL THREE ROOT CAUSES. Fix applied and verified by tests.
test: 138/139 tests pass. New regression test with real VT init sequences + ANSI error confirms the fallback now triggers correctly. TypeScript compiles clean.
expecting: Human verification that clicking Reopen on a session with no messages gives a fresh working Claude terminal.
next_action: Await human verification

## Symptoms
<!-- Written during gathering, then IMMUTABLE -->

expected: Clicking "Reopen" on a closed session resumes the Claude conversation in the terminal
actual: Claude CLI immediately outputs "No conversation found with session ID: <uuid>" and the session goes back to closed
errors: "No conversation found with session ID: c27f48c3-7995-4341-83b4-20e8b3115d5f"
reproduction: Close any session → click Reopen on dashboard card
started: Re-appearing after soft-delete restoration in kill(). Was fixed in 2026-03-28 but regressed.

## Eliminated
<!-- APPEND only - prevents re-investigating -->

- hypothesis: --fork-session flag is missing
  evidence: Line 148 of session-manager.ts confirms --fork-session IS in spawnArgs
  timestamp: 2026-03-31T00:00:00Z

- hypothesis: conversationEstablished tracking is missing
  evidence: Lines 169, 201, 214 confirm the flag, onData sets it to true, onExit reverts conversationId if false
  timestamp: 2026-03-31T00:00:00Z

- hypothesis: DB hard-deletes session on kill() so restart loses conversationId
  evidence: kill() does NOT call store.delete() — only remove() does. Session row persists in DB with conversationId after kill().
  timestamp: 2026-03-31T00:00:00Z

## Evidence
<!-- APPEND only - facts discovered -->

- timestamp: 2026-03-31T00:00:00Z
  checked: session-manager.ts kill() method (lines 235-246)
  found: kill() calls setStatus(record, 'closed') which calls upsertRecord(). Does NOT call store.delete(). Session row stays in DB.
  implication: Session persists in DB after kill(). conversationId at time of kill() is what gets written.

- timestamp: 2026-03-31T00:00:00Z
  checked: session-manager.ts reopen() method (lines 142-224)
  found: Line 158 sets record.conversationId = newConversationId BEFORE the pty process starts. Line 222 calls upsertRecord() at the end with newConversationId already set. The onExit handler at line 209 reverts record.conversationId if !conversationEstablished, THEN calls setStatus(record, 'closed').
  implication: The revert happens before setStatus in onExit — this is the normal reopen() failure path. BUT see next evidence entry.

- timestamp: 2026-03-31T00:00:00Z
  checked: setStatus() method (lines 126-140) — the no-op guard
  found: setStatus() returns early if record.status === status (line 128). After reopen(), record.status is set to 'idle' (line 159). So when onExit fires and calls setStatus(record, 'closed'), record.status is 'idle' != 'closed' → setStatus proceeds → upsertRecord() IS called after the revert. This path is CORRECT.
  implication: The normal reopen() failure path correctly reverts and persists previousConversationId. This is NOT the bug for first-time reopen failures.

- timestamp: 2026-03-31T00:00:00Z
  checked: reopen() line 158-159 vs kill() line 243
  found: CRITICAL FINDING. kill() calls setStatus(record, 'closed') at line 243. This sets record.status='closed' AND calls upsertRecord(). At this point, record.conversationId is the ORIGINAL conversationId (correct). But: what if a reopen() was in progress when kill() was called? After reopen() line 158, record.conversationId = newConversationId. If kill() is called, upsertRecord writes newConversationId. Then reopen's onExit fires. revert sets record.conversationId = previousConversationId. setStatus(record, 'closed') — but record.status is already 'closed' (set by kill()) → NO-OP → upsertRecord never called → previousConversationId revert IS NOT PERSISTED.
  implication: Race condition: kill() during an active reopen() can corrupt DB conversationId. But this requires manual kill during reopen. More likely bug path needed.

- timestamp: 2026-03-31T00:00:00Z
  checked: reopen() line 222 — upsertRecord called at bottom of reopen() body
  found: CRITICAL BUG. reopen() sets record.conversationId = newConversationId on line 158, then calls upsertRecord(record) on line 222 at the bottom of the synchronous reopen() setup. This persists newConversationId to DB IMMEDIATELY, before the PTY process has had any chance to confirm success. If Claude CLI fails (exits with "No conversation found"), onExit fires: revert sets record.conversationId = previousConversationId, setStatus('closed') calls upsertRecord(). But wait — we established record.status was set to 'idle' on line 159, so setStatus('closed') is NOT a no-op. So upsertRecord IS called with previousConversationId. This seems correct.
  implication: Re-examining... the onExit path for a fresh session (not in-progress-reopen) does correctly revert. Need to look elsewhere.

- timestamp: 2026-03-31T00:00:00Z
  checked: create() onExit handler (lines 105-110) vs kill() interaction
  found: FOUND THE BUG. For a NORMALLY CLOSED session (killed via kill()), the pty process is SIGTERM'd. The pty's own onExit handler (from create()) fires AFTER kill() returns. The create().onExit calls setStatus(record, 'closed') then upsertRecord(). But kill() already called setStatus(record, 'closed'). So create().onExit's setStatus is a NO-OP (status already 'closed'). BUT create().onExit STILL calls this.upsertRecord(record) directly on line 108 — wait, NO. Looking again: create().onExit calls setStatus first, then store?.flushChunks. It does NOT call upsertRecord directly. setStatus calls upsertRecord. So if setStatus is a no-op, upsertRecord is not called from onExit. This means after kill(), the only upsert is from kill()'s setStatus call. That's fine for a normal session — conversationId is intact.
  implication: Normal kill() path is correct. Need to check reopen() more carefully for the actual reproduction steps.

- timestamp: 2026-03-31T00:00:00Z
  checked: Exact reproduction path: create session -> kill -> reopen -> "No conversation found"
  found: Step 1: create() sets conversationId=UUID1. Step 2: kill() -> setStatus('closed') -> upsertRecord(conversationId=UUID1). DB has UUID1. Step 3: reopen(). previousConversationId=UUID1. newConversationId=UUID2. Line 158: record.conversationId=UUID2. Line 159: record.status='idle'. Line 222: upsertRecord() -> DB now has UUID2. Claude spawns with --resume UUID1 --fork-session --session-id UUID2. If Claude says "No conversation found with UUID1": onData fires, recentChunks includes the error, record.conversationId=UUID1 (reverted). conversationEstablished stays false. Process exits. onExit: !conversationEstablished is true -> record.conversationId=UUID1 (already reverted). setStatus('closed') — record.status is 'idle' -> NOT a no-op -> upsertRecord(conversationId=UUID1). DB has UUID1 restored. Next reopen attempt: previousConversationId=UUID1, same UUID1 passed to --resume, same failure.
  implication: The revert logic works correctly mechanically, BUT the underlying problem is that --resume UUID1 fails every time because UUID1 doesn't exist as a Claude conversation. The conversationId in DB may have been corrupted in a pre-fix era OR the --session-id flag doesn't create a conversation file that --resume can find.

- timestamp: 2026-03-31T00:00:00Z
  checked: How Claude CLI creates and finds conversations — does --session-id create a .jsonl file that --resume can find?
  found: The --session-id flag in create() sets a custom session ID for the Claude CLI conversation. Claude CLI stores conversations as .jsonl files in ~/.claude/projects/. The file is named after the session ID. --resume <id> looks for this file. If the session was killed before Claude wrote anything (immediately after spawn), the .jsonl may not exist yet. Also: if the session ran and exited normally, the .jsonl should exist. The real question is whether the conversationId stored in DB matches a real .jsonl file.
  implication: The bug might be that kill() terminates the PTY before Claude writes the .jsonl file, leaving an orphaned conversationId in DB that has no backing file. --resume then fails because the file doesn't exist.

- timestamp: 2026-03-31T10:30:00Z
  checked: SQLite output_chunks for session d0358da6 (the failing reopen session)
  found: Chunk 3 contains `^[[38;2;255;107;128mNo conversation found with session ID: c6e42f23-...^[[39m` — the plain text "No conversation found with session ID" IS an intact substring within the ANSI-escaped output. The includes() check works correctly.
  implication: The ANSI escape hypothesis is eliminated. The detection fires correctly. The problem is AFTER detection.

- timestamp: 2026-03-31T10:45:00Z
  checked: hasVisibleContent() regex vs actual PTY init sequences from production (SQLite output_chunks)
  found: CRITICAL. Chunks 0-2 of the failed reopen session are pure VT100 escape sequences. The original CSI regex `\x1b\[[0-9;?]*[A-Za-z]` does NOT match sequences with private-parameter prefix characters like > (0x3E), < (0x3C). These are in the 0x30-0x3F range (parameter bytes per ECMA-48) but NOT in [0-9;?]. Sequences like ESC[>1u, ESC[<u, ESC[>4;2m stripped to ">1u", "<u", ">4;2m" — triggering `hasVisibleContent()=true` on init-only chunks. This set conversationEstablished=true before the error arrived, permanently blocking the fallback.
  implication: This is the deepest root cause. Without fixing the ECMA-48 regex, all other fixes are irrelevant.

- timestamp: 2026-03-31T10:45:00Z
  checked: spawnResumeAttempt() line 177 (record.statusListeners = new Set()) and session-ws.ts dataListener registration
  found: CONFIRMED BUG 1. spawnResumeAttempt clears record.statusListeners on every call. The second call (fallback fresh spawn from within onExit) executes AFTER the WebSocket registered its statusListener into record.statusListeners. The second call wipes that listener. Status changes from newPty2 never reach the browser. CONFIRMED BUG 2. The WebSocket's dataListener is registered as record.pty.onData(...) at WS connect time (sessions-ws.ts line 39). This is a closure over newPty1. When spawnResumeAttempt creates newPty2 and sets record.pty = newPty2, the WS dataListener is still attached to dead newPty1. Output from newPty2 is invisible to the browser.
  implication: The fresh spawn IS happening correctly on the server. The browser cannot see it because all its I/O pathways (dataListener, statusListener) are bound to the old PTY process that no longer exists.

## Resolution
<!-- OVERWRITE as understanding evolves -->

root_cause: THREE compounding bugs defeated the fresh-spawn fallback. (1) DEEPEST: PTY terminal initialization sequences (xterm VT100 escape codes like ESC[?2004h, ESC[>1u, ESC[38;2;...m) arrive as onData BEFORE Claude's "No conversation found" error. These chunks contain no visible content but the hasVisibleContent() regex used private-param-range 0x30-0x3F characters (>, <, ?) that weren't matched — leaving garbage text like ">1u" that tricked hasVisibleContent into returning true. This set conversationEstablished=true prematurely. When onExit fired, !conversationEstablished was false, so the resumeTargetMissing branch was never entered. (2) record.statusListeners = new Set() was called on EVERY spawnResumeAttempt, including the fallback spawn. The WebSocket registers its statusListener AFTER the first call returns; the second call wiped it. (3) The WebSocket's dataListener is bound to the first PTY via closure and cannot re-attach to the fresh spawn's PTY.
fix: (1) Fixed hasVisibleContent() regex to use ECMA-48 correct CSI range: param-bytes 0x30-0x3F (includes >, <, ?, ;, 0-9), intermediate-bytes 0x20-0x2F, final-byte 0x40-0x7E. All VT init sequences now correctly strip to empty. (2) Removed record.statusListeners = new Set() from spawnResumeAttempt. (3) Added exitListener in sessions-ws.ts that closes the WebSocket with code 1000 when the PTY exits. TerminalPane.scheduleReconnect fires (code is not 1008 and sessionKilledRef is false), browser reconnects after 1s and attaches to the new PTY via record.pty. Added regression test with real ANSI init sequences.
verification: 138/139 tests pass (138 up from 137; 1 pre-existing push-service failure unrelated). TypeScript compiles clean.
files_changed: [apps/api/src/session-manager.ts, apps/api/src/routes/sessions-ws.ts, apps/api/src/__tests__/session-manager.test.ts]
