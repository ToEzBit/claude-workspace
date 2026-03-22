# Pitfalls Research

**Domain:** Web-based PTY session manager (node-pty + WebSocket + xterm.js + claude CLI)
**Researched:** 2026-03-22
**Confidence:** HIGH (verified against node-pty GitHub issues, xterm.js issues, Claude Code issues, and Fastify WebSocket issues)

---

## Critical Pitfalls

### Pitfall 1: PTY Zombie Processes on WebSocket Disconnect

**What goes wrong:**
When a browser tab closes or the WebSocket drops, the server-side PTY process (`claude` CLI) continues running indefinitely. Node.js does not automatically kill the child process when the WebSocket connection ends. With multiple sessions and reconnects, orphaned `claude` processes accumulate, consuming memory and API credits.

**Why it happens:**
WebSocket `close` events are unreliable — they fire for clean closes but not for network drops, tab crashes, or killed browser processes. Developers attach cleanup logic only to the `close` event, missing the silent-disconnect case entirely. Additionally, calling `ptyProcess.kill()` on POSIX sends `SIGHUP` to the foreground process, but background subprocesses spawned by `claude` (e.g., its bash tool's child processes) can survive.

**How to avoid:**
- Implement server-side heartbeat: ping every WebSocket client every 25–30 seconds. Terminate any connection (and its PTY) that misses 2–3 consecutive pongs.
- Register `ptyProcess.onExit()` to mark the session closed and remove it from the session registry — regardless of who triggered the exit.
- On WebSocket `close`, `error`, and heartbeat-timeout, call `ptyProcess.kill()` immediately and remove the session. Wrap the call in a try/catch — calling `kill()` on an already-exited process throws.
- In Fastify, register a `preClose` hook that iterates all active PTY sessions and kills them before the server shuts down. Do not rely on Fastify's `onClose` hook alone — it is never called while WebSocket connections remain open.

**Warning signs:**
- `ps aux | grep claude` shows growing number of processes not attached to any active session.
- Memory usage climbs over hours of use with no corresponding user activity.
- Server process count exceeds active session count after several reconnects.

**Phase to address:** PTY session lifecycle phase (core backend). Must be in place before any multi-session feature work.

---

### Pitfall 2: Claude CLI Requires a True PTY — It Hangs Without One

**What goes wrong:**
Spawning `claude` as a plain `child_process.spawn()` (without a PTY) causes it to hang indefinitely. Claude CLI uses Ink for its terminal UI and requires a proper TTY to initialize. Even the `--print` / `-p` flag (which is supposed to be non-interactive) hangs when launched without a TTY context, as documented in anthropics/claude-code#9026. This issue was explicitly marked "not planned" — meaning there is no fix coming from upstream.

**Why it happens:**
Claude CLI detects whether stdout/stdin are connected to a TTY and takes different code paths based on that. Without a PTY, Ink's terminal rendering and stdin line-discipline expectations stall. The process simply blocks waiting for TTY initialization.

**How to avoid:**
- Always spawn `claude` via `node-pty`'s `spawn()` — never via `child_process.spawn()` or `exec()`. The PTY is not optional; it is the transport layer.
- Set `TERM=xterm-256color` and `COLORTERM=truecolor` in the spawned environment. Omitting `TERM` can cause partial initialization failures.
- Do not attempt to use `--print` mode as a "lighter" alternative to interactive mode for this project. It will not work reliably without a PTY and is outside the project's design intent.

**Warning signs:**
- Spawned `claude` process exists (`ps`) but produces no output and never exits.
- `onData` callback on the PTY never fires after spawn.
- CPU usage of the `claude` process stays at 0% after spawn.

**Phase to address:** PTY spawn/initialization phase. Validate this in the very first working prototype before any other work.

---

### Pitfall 3: No Output Scrollback on Reconnect — Session Looks Empty

**What goes wrong:**
When a user reconnects to an existing session (page reload, tab switch, network blip), the xterm.js terminal is blank. The PTY is still running and healthy, but all prior output is lost because it was only streamed live — never stored. Users see an empty terminal mid-conversation with no way to know what Claude said or did.

**Why it happens:**
Developers wire up PTY output directly to `ws.send()` and treat the stream as fire-and-forget. There is no write-through to a ring buffer on the server side. On reconnect, a fresh WebSocket client has no catch-up mechanism.

**How to avoid:**
- Maintain a bounded ring buffer per session (e.g., last 64KB–256KB of raw PTY output bytes) on the server. On reconnect, replay the buffer to the new WebSocket before resuming live streaming.
- Use sequence numbers: tag each chunk sent over the WebSocket. On reconnect, the client sends its last-seen sequence number; the server replays from that offset.
- The buffer does not need persistence across server restarts for a personal tool — in-memory is sufficient.

**Warning signs:**
- After any navigation or reconnect, the terminal is blank even though the session is alive.
- Users complain they cannot see what Claude is doing when they come back to a tab.

**Phase to address:** Session persistence / reconnection phase. Can be deferred from MVP but should be planned from the start to avoid a data-model rewrite later.

---

### Pitfall 4: Terminal Resize Not Forwarded — Claude Renders Garbled Output

**What goes wrong:**
Claude CLI (via Ink and the underlying readline) renders output based on the terminal column width it was told at spawn time. If the browser window is resized and `ptyProcess.resize(cols, rows)` is not called, Claude continues rendering at the original size. Output wraps incorrectly, progress bars overflow, and interactive prompts misalign.

**Why it happens:**
Developers wire up xterm.js and WebSocket data flow but forget the resize path. The browser's `Terminal.onResize` event fires, but nothing forwards it to the backend. The PTY continues operating at its initial dimensions.

**How to avoid:**
- On the frontend, listen to `terminal.onResize` (fired by xterm.js after `fitAddon.fit()`) and send a dedicated `{type: "resize", cols, rows}` message over the WebSocket.
- Also attach a `ResizeObserver` to the terminal container — window resize alone does not fire when the container changes size due to panel layout changes.
- On the backend, receive the resize message and call `ptyProcess.resize(cols, rows)` immediately.
- Never rely on the PTY's initial cols/rows matching the client. Always send an explicit resize message on WebSocket connect (after FitAddon measures the actual container).

**Warning signs:**
- Text wraps at wrong column widths in the terminal.
- Resizing the browser window causes Claude output to misalign.
- Initial connection shows the terminal at 80x24 even though the container is wider.

**Phase to address:** WebSocket bidirectional messaging phase. Must be in the same phase as the core PTY-WebSocket wiring.

---

### Pitfall 5: xterm.js Initialized Against a Hidden or Unmounted DOM Element

**What goes wrong:**
`terminal.open(containerElement)` is called before the container div is visible in the DOM (e.g., during Next.js hydration, before a panel becomes active, or while a tab is hidden). xterm.js silently fails — it does not throw. The terminal renders as blank and FitAddon reports size 0x0. Subsequent writes do nothing visible.

**Why it happens:**
In React, DOM refs become valid before the element is actually painted or visible. Developers call `terminal.open(ref.current)` inside `useEffect` without verifying the element has non-zero dimensions. The element exists in the DOM tree but has `display: none` or `height: 0`.

**How to avoid:**
- In `useEffect`, check `containerRef.current.offsetWidth > 0` before calling `terminal.open()`. If zero, defer with `requestAnimationFrame` until the element is visible.
- Call `fitAddon.fit()` only after `terminal.open()` and only when the container has measured dimensions.
- When switching between sessions (hiding/showing terminal panels), call `fitAddon.fit()` again on the newly visible terminal — it may have desynchronized during the hidden period.
- Always call `terminal.dispose()` in the `useEffect` cleanup function. Without this, switching sessions leaks the previous terminal instance.

**Warning signs:**
- Terminal container shows but is blank even though WebSocket data is arriving.
- `fitAddon.fit()` in the browser console reports cols: 0, rows: 0.
- Memory grows as sessions are opened and closed (missing `dispose()` calls).

**Phase to address:** Frontend terminal rendering phase. Validate with a hidden-then-shown container test before any multi-session switching work.

---

### Pitfall 6: WebSocket Binary/Text Frame Mismatch for PTY Data

**What goes wrong:**
PTY output is raw bytes — it includes binary ANSI escape sequences, cursor controls, and potentially binary data from tools. Sending it as UTF-8 text WebSocket frames causes corruption when multi-byte sequences are split across WebSocket frames (an ANSI sequence straddles a chunk boundary), resulting in the next frame prefixing the first line with the garbled tail of the previous frame.

**Why it happens:**
Node.js streams split output at arbitrary byte boundaries, not character or escape-sequence boundaries. Developers call `ws.send(data.toString())` on raw PTY output, not realizing some `data` events will arrive mid-escape-sequence.

**How to avoid:**
- Send PTY output as binary WebSocket frames (`ws.send(Buffer)`) to avoid any UTF-8 encoding corruption.
- On the xterm.js side, receive as `ArrayBuffer` and pass directly to `terminal.write(new Uint8Array(data))` — xterm.js handles its own ANSI parsing and tolerates split sequences correctly when given binary data.
- Alternatively, if text frames are required, use a stateful UTF-8 stream decoder (`TextDecoder` with `stream: true`) on the server before sending, which buffers incomplete multi-byte sequences.

**Warning signs:**
- Occasional garbled characters appear mid-line in the terminal, especially after output-heavy commands.
- ANSI color codes display as literal `[32m` text rather than applying color.
- Issues are intermittent and correlated with large output volume.

**Phase to address:** Core PTY-WebSocket wiring phase. Get this right from the first implementation — fixing it later requires auditing all data paths.

---

### Pitfall 7: Fastify WebSocket Server Never Shuts Down Cleanly

**What goes wrong:**
Calling `fastify.close()` (e.g., on `SIGTERM`) hangs indefinitely when active WebSocket connections exist. Fastify's graceful shutdown waits for all requests to complete, but WebSocket connections are long-lived and never "complete." The `onClose` hook never fires, the process never exits, and the system supervisor eventually sends `SIGKILL`, which bypasses any cleanup — leaving all PTY processes orphaned.

**Why it happens:**
Documented in fastify/fastify-websocket#45. WebSocket upgrades are not tracked as regular HTTP requests by Fastify's connection draining logic. Developers assume `fastify.close()` handles everything.

**How to avoid:**
- Register a `preClose` hook that explicitly iterates `fastify.websocketServer.clients`, sends a `close` frame to each, and kills the associated PTY.
- Listen for `SIGTERM` and `SIGINT` at the process level, not just within Fastify's lifecycle, to ensure cleanup runs even if Fastify's shutdown sequence stalls.
- Set a hard timeout on shutdown (e.g., 5 seconds): if graceful cleanup has not completed, force-exit with `process.exit(0)`.

**Warning signs:**
- `kill <pid>` causes the process to hang rather than exit.
- Restarting the server leaves orphaned PTY processes from the previous run.
- `onClose` hook callbacks are never executed.

**Phase to address:** Server infrastructure phase (Fastify setup). Wire shutdown handling before building any session management on top.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| No scrollback buffer — stream live only | Simpler initial implementation | Every reconnect shows blank terminal; no session history | MVP only, must fix before first real use |
| Hardcoded initial PTY size (80x24) | Skip resize message complexity | Garbled output on any non-default window size | Never — send explicit resize on connect |
| Cleanup only on WebSocket `close` event | Less code | Orphaned processes on network drops and crashes | Never — heartbeat-based cleanup is mandatory |
| Single shared session map in module scope | Easy access | Not GC-able, session leaks if removal fails | Acceptable if cleanup logic is correct |
| Skip `terminal.dispose()` on unmount | Fewer lifecycle steps to think about | Memory leak per session open/close cycle | Never |
| `child_process.spawn` instead of `node-pty` | Simpler API | Claude CLI hangs without a true PTY | Never |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| node-pty + claude CLI | Spawning without `TERM` env variable set | Always set `TERM=xterm-256color` and `COLORTERM=truecolor` in spawn env |
| node-pty + WebSocket | Piping PTY `onData` directly to `ws.send(data.toString())` | Send as `Buffer` (binary frame); xterm.js handles ANSI parsing |
| xterm.js + React | Calling `terminal.open()` in `useEffect` without checking container visibility | Guard with `offsetWidth > 0` check; defer with `requestAnimationFrame` if needed |
| xterm.js + FitAddon | Calling `fitAddon.fit()` once at mount and never again | Re-call on every panel show/resize via `ResizeObserver` and `onResize` |
| Fastify + WebSocket | Relying on `onClose` for cleanup | Use `preClose` hook + process signal handlers; explicitly close all WS clients |
| xterm.js + React | Not disposing terminal on component unmount | Call `terminal.dispose()` in `useEffect` cleanup return function |
| node-pty + `onExit` | Calling `ptyProcess.kill()` inside `onExit` handler | The process is already dead; `kill()` will throw — guard with a `isAlive` flag |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Unbounded PTY output scrollback buffer | Memory grows with session age; eventually OOM | Cap buffer at 256KB per session; use circular buffer | At ~10 long-running sessions with verbose output |
| Calling `terminal.write()` on every PTY `onData` event | Jank/stutter in terminal rendering at high output volume | Batch writes per animation frame: buffer in a queue, flush in `requestAnimationFrame` | Visible at ~100 PTY data events/second (heavy tool output) |
| No backpressure on WebSocket send | ws internal buffer grows; server memory spikes; data loss on socket drain | Check `ws.bufferedAmount` before sending; pause PTY `onData` listener if buffer is large | Any session generating >1MB/s of output (e.g., Claude running a verbose build) |
| Session map never pruned | Memory grows indefinitely with closed sessions | Remove session from map in `ptyProcess.onExit()` AND WebSocket `close` handler | Noticeable at >50 lifetime sessions created in one server run |

---

## Security Mistakes

This is a personal, single-user, local tool. Standard OWASP concerns are explicitly out of scope per the project definition. Domain-specific concerns that still apply:

| Mistake | Risk | Prevention |
|---------|------|------------|
| Accepting arbitrary working directory paths from the browser without validation | Privilege escalation — user (or a rogue tab) could spawn `claude` in sensitive directories | Validate that the provided path exists and is a directory before spawning; reject paths outside expected project roots |
| No rate limiting on session creation endpoint | Local resource exhaustion — accidental or buggy client could spawn hundreds of PTY processes | Enforce a max concurrent session count (e.g., 20) regardless of single-user assumption |
| Forwarding arbitrary WebSocket messages directly as PTY stdin | Injection — any malformed message type mistakenly routed to stdin | Explicitly parse and validate the message `type` field; only route `{type: "input", data}` messages to the PTY |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Session status shown as "idle" even while Claude is mid-response | User thinks Claude has stopped; sends duplicate messages | Derive status from PTY output patterns (detect Claude's prompt vs. activity markers); treat any PTY data event as "active" |
| No indicator that Claude is waiting for tool approval | User stares at silent terminal, unsure if anything is happening | Parse PTY output for approval prompt patterns; surface a visual badge on the session card |
| Killing a session with no confirmation | Accidentally destroying a long-running Claude session | Require confirmation before kill; show "session running" vs. "session idle" to inform the decision |
| Blank terminal on reconnect (no scrollback) | User cannot see what Claude said or did | Maintain server-side scrollback buffer; replay on reconnect |

---

## "Looks Done But Isn't" Checklist

- [ ] **PTY cleanup:** Session appears closed in UI — verify the OS-level `claude` process is also dead (`ps aux | grep claude`)
- [ ] **Scrollback on reconnect:** Terminal shows output after page reload — not just on the current live connection
- [ ] **Terminal resize:** Output wraps correctly after resizing the browser window — test with a command that renders a wide table
- [ ] **Shutdown cleanup:** Server exits cleanly on `Ctrl+C` — verify no orphaned `claude` processes remain (`ps aux`)
- [ ] **Multi-session isolation:** Input sent to Session A does not appear in Session B — test by typing in both simultaneously
- [ ] **Reconnect while Claude is active:** WebSocket drops mid-response — verify Claude continues running and output resumes on reconnect
- [ ] **xterm.js dispose:** Open and close 10 sessions — verify browser memory does not grow unboundedly (check DevTools heap)
- [ ] **Hidden tab resize:** Switch away from a session, resize the browser, switch back — verify terminal columns are correct

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Zombie PTY accumulation (discovered in production) | MEDIUM | Add heartbeat + `preClose` cleanup; restart server; manually `kill` orphaned processes |
| No scrollback (shipped without buffer) | HIGH | Requires adding buffer field to session data model, wiring write-through, replay on connect — touches backend and frontend |
| Terminal resize not wired | LOW | Add `ResizeObserver` + resize WebSocket message + backend `ptyProcess.resize()` call — isolated change |
| Binary frame corruption (ANSI garbling) | MEDIUM | Switch `ws.send()` to `Buffer` type; update frontend to handle `ArrayBuffer` — two-sided change but isolated to data path |
| Fastify shutdown hang | LOW | Add `preClose` hook and signal handler — additive, no existing code changes |
| xterm.js not disposed | LOW | Add `return () => terminal.dispose()` to `useEffect` — one line per terminal component |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| PTY zombie processes | Core PTY lifecycle (Phase 1) | `ps aux` shows no orphaned `claude` after session close + server restart |
| Claude CLI requires PTY | Core PTY lifecycle (Phase 1) | First integration test: spawn `claude`, receive output, send input |
| Fastify WebSocket shutdown hang | Server infrastructure (Phase 1) | `kill <server-pid>` exits cleanly with no lingering processes |
| Binary/text frame corruption | PTY-WebSocket wiring (Phase 1) | ANSI colors render correctly; no garbled characters under high output load |
| Terminal resize not forwarded | WebSocket messaging (Phase 1–2) | Resize browser window mid-session; output wraps at new width |
| xterm.js on hidden DOM | Frontend terminal rendering (Phase 2) | Open session from dashboard; terminal renders on first view and after tab switch |
| No scrollback on reconnect | Session persistence (Phase 3) | Reload page mid-session; prior output visible |
| Claude approval prompt not surfaced | Session status tracking (Phase 3) | Trigger a tool approval; UI shows waiting-for-input indicator |

---

## Sources

- [node-pty: Proper PTY process kill discussion — microsoft/node-pty#382](https://github.com/microsoft/node-pty/issues/382)
- [node-pty: process.on('exit') disabled after spawn — microsoft/node-pty#190](https://github.com/Microsoft/node-pty/issues/190)
- [node-pty: Node won't exit after connecting PTY — microsoft/node-pty#413](https://github.com/microsoft/node-pty/issues/413)
- [node-pty: Not thread safe — README note](https://github.com/microsoft/node-pty)
- [Claude Code: CLI hangs without TTY despite -p flag — anthropics/claude-code#9026](https://github.com/anthropics/claude-code/issues/9026)
- [Claude Code: Empty output with large stdin in headless mode — anthropics/claude-code#7263](https://github.com/anthropics/claude-code/issues/7263)
- [Claude Code: Exits immediately on HPC — stdin consumed by shell detection subprocesses — anthropics/claude-code#12507](https://github.com/anthropics/claude-code/issues/12507)
- [xterm.js: terminal.open() requires element attached to DOM — xtermjs/xterm.js#1158](https://github.com/xtermjs/xterm.js/issues/1158)
- [xterm.js: FitAddon doesn't fit hidden container — xtermjs/xterm.js#2394](https://github.com/xtermjs/xterm.js/issues/2394)
- [xterm.js: Unfinished ANSI sequences corrupt next write — xtermjs/xterm.js#1204](https://github.com/xtermjs/xterm.js/issues/1204)
- [xterm.js: WebSocket heartbeats for tab-hang prevention — xtermjs/xterm.js#1301](https://github.com/xtermjs/xterm.js/issues/1301)
- [Fastify WebSocket: onClose never called with active connections — fastify/fastify-websocket#45](https://github.com/fastify/fastify-websocket/issues/45)
- [Fastify: Websocket connections prevent server shutdown — fastify/fastify#5180](https://github.com/fastify/fastify/issues/5180)
- [WebSocket backpressure — Skyline Codes](https://skylinecodes.substack.com/p/backpressure-in-websocket-streams)
- [WebSocket reconnection and state sync — WebSocket.org](https://websocket.org/guides/reconnection/)
- [WebSocket heartbeat/ping-pong — WebSocket.org](https://websocket.org/guides/troubleshooting/timeout/)
- [PTY zombie in Auto-Claude — AndyMik90/Auto-Claude#1252](https://github.com/AndyMik90/Auto-Claude/issues/1252)
- [Backpressure in Streams — Node.js official](https://nodejs.org/en/learn/modules/backpressuring-in-streams)

---
*Pitfalls research for: web-based PTY session manager (node-pty + Fastify + xterm.js + claude CLI)*
*Researched: 2026-03-22*
