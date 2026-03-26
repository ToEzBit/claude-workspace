'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { SessionStatus } from '@workspace/types'

const STATUS_CONFIG: Record<SessionStatus, { label: string; className: string; dotClassName?: string; badgeClassName?: string }> = {
  idle: {
    label: 'Idle',
    className: 'text-[oklch(0.708_0_0)] border-[oklch(0.3_0_0)] bg-transparent',
  },
  working: {
    label: 'Working',
    className: 'text-[oklch(0.696_0.17_162.48)] border-[oklch(0.696_0.17_162.48)] bg-[oklch(0.696_0.17_162.48_/_0.08)]',
    dotClassName: 'animate-pulse',
  },
  'waiting for input': {
    label: 'Waiting',
    className: 'text-[oklch(0.769_0.188_70.08)] border-[oklch(0.769_0.188_70.08)] bg-[oklch(0.769_0.188_70.08_/_0.08)]',
    dotClassName: 'animate-pulse',
    badgeClassName: 'animate-pulse',
  },
  closed: {
    label: 'Closed',
    className: 'text-[oklch(0.556_0_0)] border-[oklch(0.3_0_0)] bg-transparent opacity-60',
  },
}

interface StatusBadgeProps {
  status: SessionStatus
  className?: string
}

export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status]
  return (
    <Badge
      variant="outline"
      className={cn('gap-1.5 text-xs', config.className, config.badgeClassName, className)}
    >
      <span
        className={cn(
          'inline-block h-1.5 w-1.5 rounded-full bg-current',
          config.dotClassName
        )}
        aria-hidden="true"
      />
      {config.label}
    </Badge>
  )
}
