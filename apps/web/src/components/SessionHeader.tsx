'use client'

import { Button } from '@/components/ui/button'
import StatusBadge from '@/components/StatusBadge'
import type { SessionStatus } from '@workspace/types'

interface SessionHeaderProps {
  sessionId: string
  cwd: string
  status: SessionStatus
  onKill: () => void
  isKilling: boolean
}

export default function SessionHeader({
  sessionId,
  cwd,
  status,
  onKill,
  isKilling,
}: SessionHeaderProps) {
  return (
    <div className="flex items-center h-12 px-4 gap-4 bg-[#262626] border-b border-[#3f3f3f]">
      {/* Working directory — truncates on overflow */}
      <span className="text-sm text-[#d4d4d4] truncate flex-1 min-w-0">
        {cwd}
      </span>

      {/* Status badge */}
      <StatusBadge status={status} className="shrink-0" />

      {/* Session ID — hidden on mobile */}
      <span className="text-sm font-mono text-[#737373] hidden md:block shrink-0">
        ID: {sessionId}
      </span>

      {/* Kill Session button — destructive teal-red accent */}
      <Button
        variant="outline"
        size="sm"
        onClick={onKill}
        disabled={isKilling || status === 'closed'}
        className="text-[#ef4444] border-[#ef4444] hover:bg-[#ef44441a] hover:text-[#ef4444] shrink-0"
      >
        {isKilling ? 'Killing...' : 'Kill Session'}
      </Button>
    </div>
  )
}
