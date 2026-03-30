'use client'

import { cn } from '@/lib/utils'
import type { SessionStatus } from '@workspace/types'

const STATUS_CONFIG: Record<SessionStatus, { label: string; cssClass: string }> = {
  idle: { label: 'Idle', cssClass: 'idle' },
  working: { label: 'Working', cssClass: 'working' },
  'waiting for input': { label: 'Waiting', cssClass: 'waiting' },
  closed: { label: 'Closed', cssClass: 'closed' },
}

interface StatusBadgeProps {
  status: SessionStatus
  className?: string
}

export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status]
  return (
    <span className={cn('badge', config.cssClass, className)}>
      <span className="badge-dot" aria-hidden="true" />
      {config.label}
    </span>
  )
}
