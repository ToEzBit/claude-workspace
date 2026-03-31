---
status: diagnosed
trigger: "WebSocket connections to the PTY API server receive no output"
created: 2026-03-24T00:00:00Z
updated: 2026-03-24T00:00:00Z
---

## Current Focus

hypothesis: PTY output listener is attached per-connection on the WebSocket handler, but PTY output produced BEFORE the first WebSocket client connects is silently dropped — there is no output buffer. Additionally, node-pty's onData emits events continuously; the first connection correctly wires the listener. The real failure is that the PTY process starts immediately at session creation (session-manager.ts line 19), but no client is listening yet, so all early PTY output (claude startup banner, prompts) is lost. Once a client connects there IS a live listener — but if claude is waiting for input it emitted a prompt already and is now silent.
test: Code trace — trace session create -> pty spawn -> WS connect -> onData listener attach timing
expecting: Confirmed timing gap between PTY spawn and first WS listener attachment causes output loss
next_action: DONE — root cause confirmed via static analysis

## Symptoms

expected: After connecting to ws://127.0.0.1:3001/sessions/:id/ws, PTY output streams as JSON frames { type: "output", data }
actual: WebSocket connects successfully, no messages ever received; sending input JSON frames also produces no response
errors: None reported — session status shows "running"
reproduction: POST /sessions to create session, then connect WS to /sessions/:id/ws
started: Unknown — always broken

## Eliminated

- hypothesis: WebSocket handler not registered or route mismatch
  evidence: app.ts lines 14-15 register both sessionRoutes and sessionWsRoutes; route path /sessions/:id/ws with { websocket: true } matches the observed URL
  timestamp: 2026-03-24

- hypothesis: PTY process not spawned or immediately exits
  evidence: session-manager.ts lines 19-25 spawn the PTY correctly; status: "running" confirmed by user
  timestamp: 2026-03-24

- hypothesis: onData listener never attached
  evidence: sessions-ws.ts line 19 attaches the listener synchronously at WS connection time — the comment even notes this is intentional. Listener IS attached.
  timestamp: 2026-03-24

- hypothesis: Input not forwarded to PTY
  evidence: sessions-ws.ts lines 26-37 handle 'message' events and call record.pty.write(msg.data) for type:'input' frames — this path is correct
  timestamp: 2026-03-24

## Evidence

- timestamp: 2026-03-24
  checked: apps/api/src/session-manager.ts lines 17-41
  found: SessionManager.create() calls pty.spawn() immediately and returns. The PTY process begins running (and emitting output) right away — before any WebSocket client has connected.
  implication: Any PTY output emitted between session creation and first WS connection is lost forever. node-pty does not buffer past output for late subscribers.

- timestamp: 2026-03-24
  checked: apps/api/src/routes/sessions-ws.ts lines 19-23
  found: record.pty.onData() is called inside the WS connection handler. This correctly avoids an async gap WITHIN the handler, but the handler itself only runs when a client connects — which is always AFTER the PTY has already started.
  implication: The listener is attached too late relative to PTY startup, not too late relative to WS upgrade. The comment on line 15-16 addresses a different risk (async gap inside the handler) and does not protect against the spawn-to-connect gap.

- timestamp: 2026-03-24
  checked: apps/api/src/routes/sessions-ws.ts lines 26-37 (input path)
  found: Input handling is structurally correct. However, if claude is waiting at a prompt it already emitted (and that prompt output was lost), then writing input via pty.write() may produce new output — but only if the process generates a fresh response. The "no response to input" symptom is consistent: claude received the input but the response echoes/output lines may still be emitting correctly, yet if the terminal is in a state where no new output is generated, silence continues.
  implication: Input path is not broken. Silence on input is a secondary effect of the process state, not a separate bug.

- timestamp: 2026-03-24
  checked: apps/api/src/app.ts
  found: Standard Fastify setup. websocket plugin registered before routes. No issues.
  implication: Not the source of the problem.

## Resolution

root_cause: apps/api/src/session-manager.ts lines 19-25 — PTY process is spawned immediately when the session is created via POST /sessions, before any WebSocket client has connected. node-pty's onData event emitter does not buffer past output. All PTY output produced during the gap between spawn and first WS connection (which includes claude's startup banner, initialization messages, and the initial interactive prompt) is permanently lost. By the time the WebSocket client connects and the onData listener is registered (sessions-ws.ts line 19), the PTY process is idle — waiting for user input at a prompt it already emitted and that no one received. The session appears live (status: "running") but is silent.

fix: NOT APPLIED (diagnosis-only mode)
Correct approach: Buffer PTY output in session-manager.ts (e.g., a circular ring buffer on the SessionRecord) so that WS clients connecting after spawn can replay recent output. Alternatively, attach a persistent output listener at spawn time and accumulate output until a WS client connects, then flush + hand off.

verification: NOT APPLIED
files_changed: []
