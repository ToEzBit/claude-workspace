'use client'

import { useEffect, useRef, useState } from 'react'
import type { ServerMessage, SessionStatus } from '@workspace/types'

interface TerminalPaneProps {
  sessionId: string
  sessionKilledRef: React.RefObject<boolean>
  onSessionNotFound?: () => void
  onStatusChange?: (status: SessionStatus) => void
  onSendInput?: (send: (data: string) => void) => void
}

const RECONNECT_DELAYS = [1000, 2000, 4000]

export default function TerminalPane({
  sessionId,
  sessionKilledRef,
  onSessionNotFound,
  onStatusChange,
  onSendInput,
}: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimerRef = useRef<number | null>(null)

  const [reconnectState, setReconnectState] = useState<'connected' | 'reconnecting' | 'failed'>('connected')
  const [reconnectAttempt, setReconnectAttempt] = useState(0)

  // Expose a stable ref for handleManualReconnect so useEffect can call it
  const manualReconnectRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!containerRef.current) return

    let disposed = false
    let attemptCount = 0

    // Track terminal and addons for cleanup
    let terminalDispose: (() => void) | null = null
    let observerDisconnect: (() => void) | null = null

    async function init() {
      if (disposed) return

      // Dynamic imports inside useEffect to avoid SSR evaluation of xterm.js
      const { Terminal } = await import('@xterm/xterm')
      const { FitAddon } = await import('@xterm/addon-fit')
      const { WebLinksAddon } = await import('@xterm/addon-web-links')
      const { WebglAddon } = await import('@xterm/addon-webgl')
      await import('@xterm/xterm/css/xterm.css')

      if (disposed || !containerRef.current) return

      const terminal = new Terminal({
        theme: {
          background: '#1a1a1a',
          foreground: '#d4d4d4',
          cursor: '#d4d4d4',
          cursorAccent: '#1a1a1a',
        },
        fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace',
        fontSize: 14,
        lineHeight: 1.0,
        cursorBlink: true,
        scrollback: 5000,
      })

      const fitAddon = new FitAddon()
      terminal.loadAddon(fitAddon)
      terminal.loadAddon(new WebLinksAddon())

      // WebGL addon — fall back silently if WebGL2 not supported
      try {
        terminal.loadAddon(new WebglAddon())
      } catch {
        // DOM renderer fallback
      }

      // Open terminal on container, then fit after layout (double RAF for DevTools responsive mode)
      terminal.open(containerRef.current)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        fitAddon.fit()
        terminal.refresh(0, terminal.rows - 1)
      }))

      // ResizeObserver for accurate resize detection (double RAF ensures layout settled)
      const observer = new ResizeObserver(() => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          fitAddon.fit()
          terminal.refresh(0, terminal.rows - 1)
        }))
      })
      if (containerRef.current) {
        observer.observe(containerRef.current)
      }
      observerDisconnect = () => observer.disconnect()

      // terminal.onResize — send resize message to WebSocket
      terminal.onResize(({ cols, rows }) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'resize', cols, rows }))
        }
      })

      // terminal.onData — send keyboard input to WebSocket
      terminal.onData((data: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'input', data }))
        }
      })

      // Expose input sender for VirtualKeyboardBar
      onSendInput?.((data: string) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'input', data }))
        }
      })

      terminalDispose = () => terminal.dispose()

      function connect() {
        if (disposed) return

        const wsBase = process.env.NEXT_PUBLIC_WS_URL ||
          `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.hostname}:3001`
        const wsUrl = `${wsBase}/sessions/${sessionId}/ws`
        const ws = new WebSocket(wsUrl)
        wsRef.current = ws

        ws.onopen = () => {
          attemptCount = 0
          setReconnectState('connected')
          onStatusChange?.('idle')
          // Send initial terminal size after connection via onResize handler
          requestAnimationFrame(() => fitAddon.fit())
        }

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data) as ServerMessage
            if (msg.type === 'output') {
              terminal.write(msg.data)
            } else if (msg.type === 'status') {
              onStatusChange?.(msg.status)
            }
          } catch {
            // Ignore malformed JSON
          }
        }

        ws.onclose = (event) => {
          if (disposed) return

          // Session not found or closed — code 1008
          if (event.code === 1008) {
            onSessionNotFound?.()
            return
          }

          // Intentional kill — bypass reconnect
          if (sessionKilledRef.current) {
            onStatusChange?.('closed')
            return
          }

          // Auto-reconnect with exponential backoff
          scheduleReconnect()
        }
      }

      function scheduleReconnect() {
        if (attemptCount >= RECONNECT_DELAYS.length) {
          setReconnectState('failed')
          return
        }
        const delay = RECONNECT_DELAYS[attemptCount]
        attemptCount++
        setReconnectAttempt(attemptCount)
        setReconnectState('reconnecting')
        reconnectTimerRef.current = window.setTimeout(() => {
          if (!disposed) {
            // CRITICAL: clear before reconnect — backend flushes ring buffer on every new WS connect
            terminal.clear()
            connect()
          }
        }, delay)
      }

      function handleManualReconnect() {
        attemptCount = 0
        setReconnectState('connected')
        // CRITICAL: clear before reconnect — backend flushes ring buffer (D-13)
        terminal.clear()
        connect()
      }

      // Expose manual reconnect via ref
      manualReconnectRef.current = handleManualReconnect

      // Initial connection
      connect()
    }

    init()

    return () => {
      disposed = true
      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current)
        reconnectTimerRef.current = null
      }
      wsRef.current?.close()
      observerDisconnect?.()
      terminalDispose?.()
    }
  }, [sessionId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative w-full">
      {/* Reconnect banner (per D-12, UI-SPEC) */}
      {reconnectState === 'reconnecting' && (
        <div
          className="absolute top-0 left-0 right-0 z-10 h-8 leading-8 text-center text-sm"
          style={{ backgroundColor: '#1c2333', color: '#93c5fd' }}
        >
          Reconnecting... ({reconnectAttempt}/3)
        </div>
      )}

      {/* Manual reconnect overlay (per D-11, UI-SPEC -- after 3 failed attempts) */}
      {reconnectState === 'failed' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center">
          <div className="bg-[#262626] p-6 border border-[#3f3f3f] rounded-lg text-center">
            <h2 className="text-base font-semibold text-[#d4d4d4] mb-2">Connection lost</h2>
            <p className="text-sm text-[#737373] mb-4">Unable to reconnect after 3 attempts.</p>
            <button
              onClick={() => manualReconnectRef.current?.()}
              className="px-4 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded"
            >
              Reconnect Now
            </button>
          </div>
        </div>
      )}

      {/* Terminal container — fills viewport minus header (h-12=3rem) and keyboard bar on mobile (h-11=2.75rem) */}
      <div
        ref={containerRef}
        className="w-full h-[calc(100dvh-3rem)] max-lg:h-[calc(100dvh-3rem-2.75rem)]"
      />
    </div>
  )
}
