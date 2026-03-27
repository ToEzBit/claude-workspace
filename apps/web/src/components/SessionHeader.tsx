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
    <div className="flex items-center h-12 px-4 gap-4 bg-[#262626] border-b border-[#3f3f3f]">
      {/* Back to dashboard */}
      <button
        onClick={() => router.push('/')}
        className="shrink-0 p-1 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4] transition-colors"
        aria-label="Back to dashboard"
        title="Back to dashboard"
      >
        <ChevronLeft size={18} />
      </button>

      {/* Session name */}
      <span className="text-sm font-semibold text-[#d4d4d4] shrink-0">
        {name}
      </span>

      {/* Working directory — truncates on overflow */}
      <span className="text-sm text-[oklch(0.708_0_0)] truncate flex-1 min-w-0">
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
          className="text-[oklch(0.708_0_0)] border-[oklch(0.3_0_0)] shrink-0"
        >
          History
        </Button>
      )}

      {/* Kill Session button */}
      <Button
        variant="outline"
        size="sm"
        onClick={onKill}
        disabled={isKilling || status === 'closed'}
        className="text-[#ef4444] border-[#ef4444] hover:bg-[#ef44441a] hover:text-[#ef4444] shrink-0"
      >
        {isKilling ? 'Closing...' : 'Close Session'}
      </Button>
    </div>
  )
}
