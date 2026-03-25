'use client'

import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { getSessionOutput } from '@/lib/api'

interface HistoryTerminalProps {
  sessionId: string
  sessionName: string
  onClose: () => void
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
        theme: {
          background: '#1a1a1a',
          foreground: '#d4d4d4',
        },
        fontFamily: '"Cascadia Code", "Fira Code", "Consolas", monospace',
        fontSize: 14,
        lineHeight: 1.0,
        scrollback: 10000,
        disableStdin: true, // Read-only: no keyboard input
        cursorBlink: false,
        cursorStyle: 'underline',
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
    <div className="fixed inset-0 z-50 bg-[oklch(0.145_0_0)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between h-12 px-4 bg-[#262626] border-b border-[#3f3f3f] shrink-0">
        <h2 className="text-sm font-semibold text-[#d4d4d4]">
          Session History — {sessionName}
        </h2>
        <button
          onClick={onClose}
          className="p-1 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4] transition-colors"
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
