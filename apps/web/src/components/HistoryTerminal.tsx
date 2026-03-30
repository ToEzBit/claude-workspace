'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { getSessionOutput } from '@/lib/api'

interface HistoryTerminalProps {
  sessionId: string
  sessionName: string
  onClose: () => void
}

const HISTORY_TERMINAL_THEME = {
  background:          '#07080f',
  foreground:          '#6699aa',
  cursor:              '#00a88a',
  cursorAccent:        '#07080f',
  selectionBackground: 'rgba(0, 229, 192, 0.1)',
  black:    '#07080f',   red:     '#992244',
  green:    '#228855',   yellow:  '#997700',
  blue:     '#004499',   magenta: '#882299',
  cyan:     '#007766',   white:   '#6699aa',
  brightBlack:   '#223344', brightRed:     '#cc3355',
  brightGreen:   '#33aa66', brightYellow:  '#cc9900',
  brightBlue:    '#2255bb', brightMagenta: '#aa44cc',
  brightCyan:    '#00a88a', brightWhite:   '#99bbcc',
}

export default function HistoryTerminal({
  sessionId,
  sessionName,
  onClose,
}: HistoryTerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return

    let disposed = false

    async function init() {
      const { Terminal } = await import('@xterm/xterm')
      const { FitAddon } = await import('@xterm/addon-fit')
      await import('@xterm/xterm/css/xterm.css')

      if (disposed || !containerRef.current) return

      const terminal = new Terminal({
        theme: HISTORY_TERMINAL_THEME,
        fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace',
        fontSize: 14,
        lineHeight: 1.0,
        scrollback: 10000,
        disableStdin: true, // Read-only: no keyboard input
        cursorBlink: false,
        cursorStyle: 'bar',
      })

      const fitAddon = new FitAddon()
      terminal.loadAddon(fitAddon)
      terminal.open(containerRef.current)

      // Double RAF for layout (same pattern as TerminalPane)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          fitAddon.fit()
          terminal.refresh(0, terminal.rows - 1)
        })
      )

      // Fetch and replay ring buffer
      try {
        const output = await getSessionOutput(sessionId)
        for (const chunk of output) {
          terminal.write(chunk)
        }
        // Scroll to bottom after replay
        terminal.scrollToBottom()
      } catch {
        terminal.write('\r\n[Error loading session history]\r\n')
      }

      // Resize observer
      const observer = new ResizeObserver(() => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            fitAddon.fit()
            terminal.refresh(0, terminal.rows - 1)
          })
        )
      })
      if (containerRef.current) observer.observe(containerRef.current)

      return () => {
        observer.disconnect()
        terminal.dispose()
      }
    }

    const cleanup = init()

    return () => {
      disposed = true
      cleanup?.then((fn) => fn?.())
    }
  }, [sessionId])

  // Handle Escape key to close
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg)] flex flex-col">
      {/* Header */}
      <div className="session-header shrink-0">
        <h2 className="session-header-title" style={{ color: 'var(--text-dim)' }}>
          Session History — {sessionName}
        </h2>
        <button
          onClick={onClose}
          className="session-back-btn"
          aria-label="Close history"
        >
          <X size={20} />
        </button>
      </div>

      {/* Terminal container — explicit height for FitAddon (per RESEARCH.md Pitfall 7) */}
      <div ref={containerRef} className="flex-1 min-h-0" />
    </div>
  )
}
