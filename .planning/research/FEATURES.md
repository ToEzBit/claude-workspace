# Feature Research

**Domain:** Web-based terminal manager / AI CLI session orchestrator (Claude Code)
**Researched:** 2026-03-22
**Confidence:** HIGH — based on direct analysis of 8+ real-world implementations including claude-code-web, claude-code-webui, octoally, claudeck, claude-code-ui (KyleAMathews), and ksred's dashboard

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Real-time PTY output streaming | Core premise of the product — if output lags or drops, the tool is unusable | HIGH | WebSocket → xterm.js render pipeline; must handle ANSI escape codes, cursor movement, color |
| Send input to active session | Without this you have a read-only log viewer, not a terminal | MEDIUM | Write to PTY stdin over WebSocket; handle multi-byte sequences and special keys |
| Multi-session dashboard / list view | The primary motivation for building this tool is managing many sessions at once | MEDIUM | Grid or list showing all sessions; must exist before sessions can be managed |
| Session status indicators | Users need instant visual feedback on what each session is doing | MEDIUM | Distinct states: idle, working (tool running), waiting for approval, waiting for input, closed/dead |
| Create session bound to working directory | Core workflow: point at a project dir and spin up a Claude Code process | MEDIUM | Spawn claude CLI in a PTY at the specified cwd; validate path exists |
| Kill / close a session | Sessions accumulate; users must be able to tear them down | LOW | Send SIGHUP/SIGTERM to the PTY process; update session state to closed |
| Session output scrollback | Users need to scroll back to see what Claude did earlier in the session | MEDIUM | Ring buffer in backend; xterm.js has built-in scrollback — configure scroll limit |
| Reconnect without losing session | Browser tab reload or navigation must not kill the running Claude process | HIGH | PTY process lifecycle must be decoupled from WebSocket lifetime; ring buffer replay on reconnect |
| Session persistence across server restarts | The claude process must survive if the backend restarts | HIGH | Sessions stored with enough metadata to re-attach; process supervision or tmux-backed PTY |
| Working directory display per session | Users need context on which project each session is in | LOW | Store and display cwd at session creation; relatively static |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Smart status detection from PTY output | Automatic "waiting for input" vs "working" detection without polling — removes cognitive load of watching the terminal | HIGH | Parse PTY output stream for Claude Code's prompt patterns; regex-based heuristic; this is the core UX win over raw terminal |
| Tool call approval from web UI | Approve/deny Claude's bash commands, file writes etc. without touching a terminal — the primary "AFK approval" use case | HIGH | Detect approval prompts in PTY stream; surface as inline UI affordance; send y/n/1/2 keystrokes back to PTY |
| Output ring buffer replay on tab reconnect | When a browser tab reconnects, show the last N lines so user has context immediately | MEDIUM | Maintain per-session ring buffer (e.g. 5000 lines); send buffered lines on WebSocket handshake |
| Session naming / label | Distinguishes "migrate auth" from "refactor API" when all show the same cwd | LOW | Simple text label stored with session metadata; edit-in-place in the dashboard |
| Session creation timestamp / duration | How long has this session been running? Surfaces stale sessions | LOW | Store started_at; derive elapsed time in UI |
| Last activity timestamp | Which sessions have gone quiet? Reveals sessions that need attention | LOW | Update last_output_at on every PTY data event |
| Terminal resize / fit | xterm.js terminal should fill its container; columns/rows must be communicated to PTY | MEDIUM | Use xterm.js FitAddon; send terminal dimensions to backend on resize; backend forwards to pty.resize() |
| Keyboard shortcut to switch sessions | Power user workflow: jump between sessions without mouse | LOW | e.g. Ctrl+1..9 or custom keybinding in xterm.js |
| Session list sorted by status priority | "Waiting for input" sessions bubble to top — surfaces what needs attention first | LOW | Client-side sort; no backend changes needed |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems in context of a personal tool.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Authentication / login | "Security" for remote access | Adds dev complexity, blocks fast iteration, and this is explicitly a personal local tool — no multi-user scenario | Run behind SSH tunnel or Tailscale if remote access is needed; no auth in app |
| File browser / editor | Convenient to browse project files next to the chat | Scope creep — becomes a mini-IDE; distracts from core PTY session management; already have IDE/editor | Link to VS Code or open cwd in Finder/Explorer instead |
| Mobile-optimized UI | Respond to approvals from phone | PTY interaction on mobile is poor UX; approval from phone requires full mobile-responsive layout and touch keyboard handling | Telegram/notification integration (future); desktop-first for now |
| Cost / token analytics dashboard | Monitor API spend | Requires parsing Claude Code's output for token counts or hooking into the API — complex, fragile, and the Claude Max subscription makes cost less relevant | Not needed for personal Max-plan use case |
| Multi-user / team sessions | Share sessions with teammates | Multi-tenancy requires auth, session ownership, RBAC — completely out of scope for personal tool | Use a proper tool like OpenHands or tmux sharing for team scenarios |
| Agent orchestration / multi-agent chains | Coordinate multiple Claude sessions programmatically | Deep complexity, requires understanding agent state machines; far beyond v1 scope | Single-session interactive control first; orchestration is a separate product |
| Notification push (email, Telegram, SMS) | Know when session needs input while away from computer | Requires external service integration; complex; personal tool means you're nearby | Visual status in the dashboard tab is sufficient for local use |
| Automatic session recovery / replay | Restart a session where it left off if Claude crashes | PTY sessions can't meaningfully be resumed — Claude context is lost on exit | Display clear "session ended" state; let user spawn new session manually |
| Full terminal multiplexer (tmux-inside-browser) | Panes, splits, copy-mode within session view | Duplicates tmux/zellij functionality; massive scope increase | Single PTY view per session tab; session switching in the dashboard handles multi-session |

---

## Feature Dependencies

```
[WebSocket server]
    └──required by──> [Real-time PTY streaming]
                          └──required by──> [Send input to session]
                          └──required by──> [Status detection from output]
                          └──required by──> [Tool call approval UI]
                          └──required by──> [Output ring buffer replay]

[Session lifecycle (create/kill)]
    └──required by──> [Multi-session dashboard]
                          └──enhanced by──> [Session status indicators]
                          └──enhanced by──> [Session naming/label]
                          └──enhanced by──> [Last activity timestamp]

[PTY process decoupled from WebSocket]
    └──required by──> [Reconnect without losing session]
    └──required by──> [Session persistence across server restart]

[Output ring buffer]
    └──required by──> [Output ring buffer replay on reconnect]
    └──required by──> [Scrollback in xterm.js]

[xterm.js terminal component]
    └──enhanced by──> [Terminal resize / fit (FitAddon)]
    └──enhanced by──> [Keyboard shortcut navigation]
```

### Dependency Notes

- **WebSocket server is the root dependency**: all real-time features (streaming, input, status, reconnect replay) hang off the WebSocket layer. It must be designed with reconnection in mind from day one — not retrofitted.
- **PTY process lifecycle must be independent of WebSocket connections**: if the WebSocket drops (tab reload, network blip), the PTY should keep running. This is a design-time decision — retrofitting it is a rewrite.
- **Status detection enhances tool approval**: the approval UI can only surface correctly if the status detector has already identified the "waiting for approval" state from the PTY stream. Status detection must come first.
- **Session creation is a prerequisite for everything**: the dashboard is meaningless without a working create-session flow. This must be the first feature that reaches e2e.

---

## MVP Definition

### Launch With (v1)

Minimum viable product — what's needed to validate the concept.

- [ ] Create session with working directory — the entry point to everything
- [ ] Multi-session dashboard listing all sessions with status badges (idle / working / waiting / closed)
- [ ] Select session → open PTY terminal view with real-time xterm.js rendering
- [ ] Send input to active session via PTY stdin over WebSocket
- [ ] Kill / close session — tear down the process cleanly
- [ ] PTY process lifecycle decoupled from WebSocket — session survives tab reload
- [ ] Output ring buffer (5000 lines) with replay on reconnect — no context loss on tab switch
- [ ] Terminal resize sync — xterm.js FitAddon → pty.resize() — readable output at any window size
- [ ] Smart status detection — parse PTY stream to distinguish idle / working / waiting for input / waiting for approval

### Add After Validation (v1.x)

Features to add once core PTY + session management is working.

- [ ] Tool call approval affordance — inline "approve / deny" buttons when approval prompt detected — the biggest UX win after core works
- [ ] Session naming / label — add when managing 5+ sessions becomes confusing
- [ ] Session list sort by status priority — waiting-for-input bubbles to top; add when multiple sessions are running
- [ ] Last activity timestamp — surface stale sessions; low effort, high value at scale
- [ ] Keyboard shortcuts for session switching — add when tab-clicking becomes friction

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] Session persistence across backend restart — complex (requires process supervision or tmux backing); defer until users hit the pain
- [ ] Session creation from a "recent directories" list — convenience, not correctness
- [ ] Per-session scrollback search — useful but xterm.js search addon is opt-in complexity
- [ ] Cost/token display — only relevant if user is not on flat-rate plan

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Real-time PTY streaming | HIGH | HIGH | P1 |
| Send input to session | HIGH | MEDIUM | P1 |
| Multi-session dashboard | HIGH | MEDIUM | P1 |
| Session status indicators | HIGH | MEDIUM | P1 |
| Create session w/ working dir | HIGH | MEDIUM | P1 |
| Kill session | HIGH | LOW | P1 |
| PTY lifecycle decoupled from WS | HIGH | HIGH | P1 |
| Output ring buffer + replay | HIGH | MEDIUM | P1 |
| Terminal resize sync | MEDIUM | LOW | P1 |
| Smart status detection | HIGH | HIGH | P1 |
| Tool call approval UI | HIGH | HIGH | P2 |
| Session naming/label | MEDIUM | LOW | P2 |
| Session list sorted by priority | MEDIUM | LOW | P2 |
| Last activity timestamp | MEDIUM | LOW | P2 |
| Keyboard shortcuts | LOW | LOW | P2 |
| Session persistence (restart) | MEDIUM | HIGH | P3 |
| Per-session scrollback search | LOW | MEDIUM | P3 |
| Cost/token analytics | LOW | HIGH | P3 |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

---

## Competitor Feature Analysis

| Feature | claude-code-web (vultuk) | claude-code-webui (sugyan) | octoally | Our Approach |
|---------|--------------------------|---------------------------|----------|--------------|
| Real-time streaming | WebSocket + xterm.js | WebSocket streaming | WebSocket grid | Same: WebSocket + xterm.js |
| Multi-session | Yes, VS Code-style split tabs | No (single session) | Yes, live grid | Yes, dashboard-first |
| Session persistence | Yes, survives disconnect | Unknown | Yes, tmux-backed | PTY decoupled from WS; ring buffer replay |
| Status detection | Basic connected/disconnected | None evident | "Running/waiting" states | Parse PTY output stream for Claude-specific prompts |
| Tool approval | Passthrough (type in terminal) | Permission mode switching | Passthrough | Inline approval UI (v1.x) |
| Session creation | Working dir input | Project dir picker | Per-project config | Working dir input field |
| Authentication | Yes (token-based) | Unknown | Unknown | No auth — personal tool |
| File browser | No | No | Yes | Explicit anti-feature for v1 |
| Cost analytics | No | No | No | Explicit anti-feature for v1 |
| Mobile support | Yes (responsive) | Yes (responsive) | Desktop app | Explicit anti-feature for v1 |

---

## Sources

- [Best Session Managers for Claude Code and Codex in 2026 — Nimbalyst](https://nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/) — feature categorization, differentiator analysis
- [claude-code-web — vultuk](https://github.com/vultuk/claude-code-web) — multi-session, reconnect, output buffering, split view
- [claude-code-webui — sugyan](https://github.com/sugyan/claude-code-webui) — permission mode switching, project directory selection, conversation history
- [octoally — ai-genius-automations](https://github.com/ai-genius-automations/octoally) — session grid, tmux persistence, real-time streaming
- [I Built a Browser UI for Claude Code — Hamed Farag / DEV Community](https://dev.to/hamed_farag/i-built-a-browser-ui-for-claude-code-heres-why-4959) — MVP evolution, anti-features (no auth, no file editor), Telegram AFK approval
- [claude-code-ui — KyleAMathews](https://github.com/KyleAMathews/claude-code-ui) — kanban board, 4-state status machine, AI summaries, PR/CI tracking
- [Building a Real-Time Dashboard — ksred](https://www.ksred.com/managing-multiple-claude-code-sessions-building-a-real-time-dashboard/) — observation-first MVP, token tracking rationale
- [xterm.js official docs](https://xtermjs.org/) and [GitHub](https://github.com/xtermjs/xterm.js/) — FitAddon, attach addon, WebGL renderer, scrollback
- [Claude Code feature request: hook for waiting for user input — GitHub Issue #13024](https://github.com/anthropics/claude-code/issues/13024) — confirmed "waiting for input" state is detectable/requestable
- [Why We Built Claude Remote on tmux — clauderc.com](https://clauderc.com/blog/2026-02-28-tmux-architecture-and-session-persistence/) — PTY session persistence architecture, ring buffer design

---
*Feature research for: Web-based Claude Code session manager*
*Researched: 2026-03-22*
