'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import StatusBadge from '@/components/StatusBadge'
import InstallButton from '@/components/InstallButton'
import type { SessionStatus } from '@workspace/types'

interface SessionHeaderProps {
  sessionId: string
  cwd: string
  name: string
  status: SessionStatus
  onKill: () => void
  isKilling: boolean
  onViewHistory?: () => void
}

export default function SessionHeader({
  sessionId,
  cwd,
  name,
  status,
  onKill,
  isKilling,
  onViewHistory,
}: SessionHeaderProps) {
  const router = useRouter()

  return (
    <div className="session-header gap-4">
      {/* Back to dashboard */}
      <button
        onClick={() => router.push('/')}
        className="session-back-btn shrink-0"
        aria-label="Back to dashboard"
        title="Back to dashboard"
      >
        <ChevronLeft size={16} />
      </button>

      {/* Session name */}
      <span className={`session-header-title shrink-0${status === 'working' ? ' glitch' : ''}`}>
        {name}
      </span>

      {/* Working directory — truncates on overflow */}
      <span
        className="truncate flex-1 min-w-0"
        style={{ color: 'var(--text-dim)', fontFamily: 'var(--font-mono), monospace', fontSize: '12px' }}
      >
        {cwd}
      </span>

      {/* Install PWA button — renders null when not installable */}
      <InstallButton />

      {/* Status badge — 4-state (per D-10) */}
      <StatusBadge status={status} className="shrink-0" />

      {/* View History button */}
      {onViewHistory && (
        <Button
          variant="outline"
          size="sm"
          onClick={onViewHistory}
          className="shrink-0"
        >
          History
        </Button>
      )}

      {/* Kill Session button */}
      <Button
        variant="destructive"
        size="sm"
        onClick={onKill}
        disabled={isKilling || status === 'closed'}
        className="shrink-0"
      >
        {isKilling ? 'CLOSING...' : 'CLOSE'}
      </Button>
    </div>
  )
}
