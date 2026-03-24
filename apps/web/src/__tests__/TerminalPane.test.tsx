import { describe, test } from 'vitest'

// xterm.js mock strategy (per RESEARCH.md):
// Mock @xterm/xterm Terminal class, @xterm/addon-fit FitAddon,
// and WebSocket. Terminal.write() calls are assertions for TERM-01.
// Terminal.onData callbacks are triggers for TERM-02.
// FitAddon.fit() + onResize are triggers for TERM-03.

describe('TerminalPane', () => {
  describe('TERM-01: PTY output rendering', () => {
    test.todo('calls terminal.write() when WS receives output message')
    test.todo('parses JSON ServerMessage and extracts data field')
    test.todo('ignores malformed JSON messages without crashing')
  })

  describe('TERM-02: Keyboard input forwarding', () => {
    test.todo('sends { type: "input", data } via WS when terminal.onData fires')
    test.todo('does not send input when WS is not open')
  })

  describe('TERM-03: Resize sync', () => {
    test.todo('sends { type: "resize", cols, rows } via WS when terminal.onResize fires')
    test.todo('calls fitAddon.fit() via requestAnimationFrame on ResizeObserver callback')
  })

  describe('D-04: Session not found', () => {
    test.todo('calls onSessionNotFound when WS closes with code 1008')
  })

  describe('D-11: Auto-reconnect', () => {
    test.todo('attempts reconnect up to 3 times with exponential backoff delays')
    test.todo('sets reconnectState to failed after 3 failed attempts')
    test.todo('calls terminal.clear() before each reconnect attempt (D-13 dedup)')
  })
})
