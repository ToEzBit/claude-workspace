'use client'

import { useEffect, useRef, useState } from 'react'
import useSessionStore from '@/lib/store'
import { listSessions } from '@/lib/api'
import SessionCard from '@/components/SessionCard'
import FilterBar from '@/components/FilterBar'
import CreateSessionModal from '@/components/CreateSessionModal'
import HistoryTerminalLoader from '@/components/HistoryTerminalLoader'
import IOSInstallBanner from '@/components/IOSInstallBanner'
import NotificationBell from '@/components/NotificationBell'
import PushToggle from '@/components/PushToggle'
import { useNotificationLog } from '@/hooks/useNotificationLog'
import type { SessionInfo, SessionStatus } from '@workspace/types'

export default function SessionDashboard() {
  const setSessions = useSessionStore((s) => s.setSessions)
  const getFilteredSorted = useSessionStore((s) => s.getFilteredSorted)
  const sessions = useSessionStore((s) => s.sessions)
  const [historySession, setHistorySession] = useState<SessionInfo | null>(null)
  const addNotificationEntry = useNotificationLog((s) => s.addEntry)
  const previousStatusesRef = useRef<Map<string, SessionStatus>>(new Map())

  // Poll for session list every 2 seconds (per RESEARCH.md Pattern 5)
  useEffect(() => {
    listSessions().then(setSessions).catch(console.error)
    const interval = setInterval(() => {
      listSessions().then(setSessions).catch(console.error)
    }, 2000)
    return () => clearInterval(interval)
  }, [setSessions])

  // Detect session status transitions and append notification log entries (D-17)
  useEffect(() => {
    const prevMap = previousStatusesRef.current
    for (const session of sessions) {
      const prev = prevMap.get(session.id)
      if (prev && prev !== session.status) {
        // Log loggable transitions only: waiting for input, idle-after-waiting, closed
        if (session.status === 'waiting for input') {
          addNotificationEntry({
            sessionId: session.id,
            sessionName: session.name,
            event: 'waiting',
            eventLabel: 'Waiting for input',
          })
        } else if (session.status === 'idle' && (prev === 'waiting for input' || prev === 'working')) {
          addNotificationEntry({
            sessionId: session.id,
            sessionName: session.name,
            event: 'idle',
            eventLabel: 'Task complete',
          })
        } else if (session.status === 'closed' && prev !== 'closed') {
          addNotificationEntry({
            sessionId: session.id,
            sessionName: session.name,
            event: 'closed',
            eventLabel: 'Session closed',
          })
        }
      }
      prevMap.set(session.id, session.status)
    }
  }, [sessions, addNotificationEntry])

  const filtered = getFilteredSorted()

  return (
    <div className="min-h-screen bg-[oklch(0.145_0_0)]">
      {/* Header */}
      <div className="px-4 sm:px-6 lg:px-8 pt-16 pb-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-semibold text-[#d4d4d4]">Sessions</h1>
          <div className="flex items-center gap-3">
            <PushToggle />
            <NotificationBell />
            <CreateSessionModal />
          </div>
        </div>

        {/* iOS install banner — shown only on iOS Safari, dismissible */}
        <IOSInstallBanner />

        {/* Filter bar */}
        {sessions.length > 0 && (
          <div className="mb-8">
            <FilterBar />
          </div>
        )}
      </div>

      {/* ASCII divider (per D-10, D-11, D-12) */}
      <div className="ascii-divider" aria-hidden="true">
        <span className="ascii-divider-line" />
        <span className="ascii-divider-text">══╡ SESSIONS ╞══</span>
        <span className="ascii-divider-line" />
      </div>

      {/* Session list */}
      <div className="px-4 sm:px-6 lg:px-8 pb-8">
        {sessions.length === 0 ? (
          /* Empty state — no sessions exist (per copywriting contract) */
          <div className="flex flex-col items-center justify-center py-12">
            <h2 className="text-lg font-semibold text-[#d4d4d4] mb-2">No sessions yet</h2>
            <p className="text-sm text-[oklch(0.708_0_0)] mb-6">
              Create a session to start a Claude Code conversation.
            </p>
            <CreateSessionModal />
          </div>
        ) : filtered.length === 0 ? (
          /* Empty filter result (per copywriting contract) */
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-[oklch(0.708_0_0)]">
              No sessions match your filter.
            </p>
          </div>
        ) : (
          /* Session card grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                onViewHistory={() => setHistorySession(session)}
              />
            ))}
          </div>
        )}
      </div>

      {/* History overlay */}
      {historySession && (
        <HistoryTerminalLoader
          sessionId={historySession.id}
          sessionName={historySession.name}
          onClose={() => setHistorySession(null)}
        />
      )}
    </div>
  )
}
