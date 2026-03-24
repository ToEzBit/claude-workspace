'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface SessionHeaderProps {
  sessionId: string
  cwd: string
  status: 'running' | 'closed'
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
      {status === 'running' ? (
        <Badge
          variant="outline"
          className="text-[#4ade80] border-[#4ade80] bg-[#4ade8014] shrink-0"
        >
          running
        </Badge>
      ) : (
        <Badge
          variant="outline"
          className="text-[#737373] border-[#3f3f3f] bg-transparent shrink-0"
        >
          closed
        </Badge>
      )}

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
