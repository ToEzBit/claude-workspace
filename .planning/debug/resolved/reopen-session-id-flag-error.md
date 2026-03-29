---
status: resolved
trigger: "Reopening a closed session fails with Claude CLI error about --session-id flag incompatibility"
created: 2026-03-28T00:00:00.000Z
updated: 2026-03-28T01:00:00.000Z
---

## Current Focus

hypothesis: reopen() sets record.conversationId = newConversationId eagerly on line 157 before Claude actually runs. Previous reopens all failed with the --fork-session error (now fixed), so the DB has conversationIds for sessions whose Claude process exited immediately — no conversation file was ever written. Now --resume <that-corrupted-id> fails because no .jsonl exists.
test: verified by checking SQLite: all closed sessions have conversationIds that do NOT exist in ~/.claude/projects/. The currently idle session (which actually ran) DOES have its conversationId file. The "9 chunk" session output shows exactly the "No conversation found" error.
expecting: fix = preserve the previous conversationId until the new Claude process produces non-error output, then update it. OR: revert conversationId to previousConvId on exit-without-success.
next_action: implement fix: save previousConversationId before overwriting; in onExit, if outputBuffer only contains an error pattern, restore record.conversationId to previousConversationId

## Symptoms

expected: POST /sessions/:id/reopen spawns a new PTY that resumes the previous conversation
actual: The Claude CLI process exits immediately with an error message
errors: "Error: --session-id can only be used with --continue or --resume if --fork-session is also specified."
reproduction: Create a session, let it run, close it, then click "Reopen" on the closed session card
started: Not known — likely a recent Claude CLI version change

## Eliminated

- hypothesis: bug is in route handler or session-store, not spawn args
  evidence: error message from Claude CLI is explicit about missing --fork-session flag
  timestamp: 2026-03-28T00:00:00.000Z

- hypothesis: --session-id and --resume use different ID namespaces
  evidence: checked ~/.claude/projects/ — the currently active session has a JSONL file named exactly by the UUID passed as --session-id, confirming they share the same namespace. The issue is no file exists, not a namespace mismatch.
  timestamp: 2026-03-28T01:00:00.000Z

- hypothesis: conversation file not written due to timing (session killed before any conversation)
  evidence: partially true, but root cause is that previous failed reopens wrote new conversationIds to DB even when Claude exited with error — corrupting the resume chain
  timestamp: 2026-03-28T01:00:00.000Z

## Evidence

- timestamp: 2026-03-28T00:00:00.000Z
  checked: apps/api/src/session-manager.ts line 147
  found: spawnArgs = ['--resume', record.conversationId ?? '', '--session-id', newConversationId, ...record.flags]
  implication: missing --fork-session between --resume and --session-id

- timestamp: 2026-03-28T00:00:00.000Z
  checked: claude --help output for --fork-session flag
  found: "--fork-session: When resuming, create a new session ID instead of reusing the original (use with --resume or --continue)"
  implication: --fork-session is required when --session-id is specified alongside --resume

- timestamp: 2026-03-28T00:00:00.000Z
  checked: apps/api/src/session-manager.ts line 50 (create() method)
  found: spawnArgs = ['--session-id', conversationId, ...(flags ?? [])]
  implication: create() does NOT use --resume so it is unaffected by this constraint

- timestamp: 2026-03-28T00:00:00.000Z
  checked: session-manager.test.ts lines 144-157 and 251-260
  found: two tests assert reopen() spawn args — both need updating to include --fork-session
  implication: test at line 154 uses arrayContaining (lenient), may still pass; test at line 258-259 only checks args[0] and args[1] so will still pass; but a new assertion for --fork-session should be added

- timestamp: 2026-03-28T01:00:00.000Z
  checked: SQLite sessions DB — all 7 sessions, their conversationIds, and presence in ~/.claude/projects/
  found: only the currently idle session (a81d57d8, conversationId=d8d82046) has its JSONL file. All 6 closed sessions' conversationIds are NOT FOUND. Output chunks for session 85988d3c show exactly "No conversation found with session ID: 991539d5-..."
  implication: every closed session was a failed reopen (all showed --fork-session error in output). reopen() wrote newConversationId to DB unconditionally on line 157 even when Claude exited immediately. The DB now holds IDs with no backing conversation files.

- timestamp: 2026-03-28T01:00:00.000Z
  checked: reopen() lines 156-157 in session-manager.ts
  found: record.conversationId = newConversationId is set before Claude process exits, and before any data arrives. If Claude exits with error, the conversationId is permanently corrupted to a UUID with no .jsonl file.
  implication: fix must either (a) not update conversationId until Claude succeeds, or (b) detect error output and revert to previousConversationId in onExit handler

## Resolution

root_cause: Two bugs in reopen(). (1) Missing --fork-session flag — Claude CLI now requires it when --session-id is combined with --resume. (2) reopen() sets record.conversationId = newConversationId eagerly before Claude starts. If Claude exits with an error (including the --fork-session bug, or a "No conversation found" error), the DB is permanently updated with a new UUID that has no backing conversation file. Subsequent reopen attempts pass that broken UUID to --resume, which fails with "No conversation found". The DB had 6 closed sessions — all failed reopens — all with conversationIds that don't exist in ~/.claude/projects/.
fix: (1) Added --fork-session to spawnArgs (previous fix). (2) Added previousConversationId tracking and conversationEstablished flag in reopen(). If onData receives "No conversation found" error text, revert conversationId immediately. If onExit fires and conversationEstablished is still false, revert conversationId to previousConversationId before persisting to DB. Added simulateExit import and 4 new tests covering the revert behavior.
verification: all 40 session-manager tests pass; pre-existing push-service D-14 failure unrelated
files_changed: [apps/api/src/session-manager.ts, apps/api/src/__tests__/session-manager.test.ts]
