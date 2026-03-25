'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import SessionHeader from '@/components/SessionHeader'
import TerminalPane from '@/components/TerminalPane'
import VirtualKeyboardBar from '@/components/VirtualKeyboardBar'
import HistoryTerminalLoader from '@/components/HistoryTerminalLoader'
import { getSession, killSession } from '@/lib/api'
import type { SessionStatus } from '@workspace/types'

export default function TerminalView({ sessionId }: { sessionId: string }) {
  const router = useRouter()
  const [cwd, setCwd] = useState('')
  const [name, setName] = useState('')
  const [status, setStatus] = useState<SessionStatus>('idle')
  const [isKilling, setIsKilling] = useState(false)
  const [sessionNotFound, setSessionNotFound] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const sendInputRef = useRef<((data: string) => void) | null>(null)
  const sessionKilledRef = useRef(false)

  // Fetch session info on mount to populate header
  useEffect(() => {
    getSession(sessionId)
      .then((info) => {
        if (!info) {
          setSessionNotFound(true)
          return
        }
        setCwd(info.cwd)
        setName(info.name)
        setStatus(info.status)
      })
      .catch(() => {
        setSessionNotFound(true)
      })
  }, [sessionId])

  // Kill handler — sets sessionKilledRef BEFORE the API call so TerminalPane's
  // WS onclose handler knows not to reconnect after an intentional kill
  async function handleKill() {
    setIsKilling(true)
    sessionKilledRef.current = true
    try {
      await killSession(sessionId)
      setStatus('closed')
    } catch {
      setStatus('closed')
    }
    setIsKilling(false)
  }

  // Session not found state (per D-04, UI-SPEC)
  if (sessionNotFound) {
    return (
      <div className="min-h-screen bg-[#1a1a1a] flex items-center justify-center">
        <div className="text-center max-w-[360px]">
          <h1 className="text-xl font-semibold text-[#d4d4d4] mb-2">Session not found</h1>
          <p className="text-sm text-[#737373] mb-4">
            This session no longer exists. It may have been killed or the server was restarted.
          </p>
          <button
            onClick={() => router.push('/')}
            className="px-4 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded"
          >
            Back to Home
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-[#1a1a1a] flex flex-col">
      <SessionHeader
        sessionId={sessionId}
        cwd={cwd}
        name={name}
        status={status}
        onKill={handleKill}
        isKilling={isKilling}
        onViewHistory={() => setShowHistory(true)}
      />
      <TerminalPane
        sessionId={sessionId}
        sessionKilledRef={sessionKilledRef}
        onSessionNotFound={() => setSessionNotFound(true)}
        onStatusChange={setStatus}
        onSendInput={(send) => { sendInputRef.current = send }}
      />
      <VirtualKeyboardBar
        onSendInput={(data) => sendInputRef.current?.(data)}
      />

      {/* History overlay */}
      {showHistory && (
        <HistoryTerminalLoader
          sessionId={sessionId}
          sessionName={name}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  )
}
