'use client'

import { useRouter } from 'next/navigation'
import { ExternalLink, Trash2 } from 'lucide-react'
import StatusBadge from '@/components/StatusBadge'
import InlineNameEditor from '@/components/InlineNameEditor'
import useSessionStore from '@/lib/store'
import { reopenSession, deleteSession } from '@/lib/api'
import type { SessionInfo } from '@workspace/types'

interface SessionCardProps {
  session: SessionInfo
  onViewHistory?: () => void
}

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days > 1 ? 's' : ''} ago`
}

export default function SessionCard({ session, onViewHistory }: SessionCardProps) {
  const router = useRouter()
  const updateSessionStatus = useSessionStore((s) => s.updateSessionStatus)
  const removeSession = useSessionStore((s) => s.removeSession)

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await deleteSession(session.id)
      removeSession(session.id)
    } catch (err) {
      console.error('Failed to delete session', err)
    }
  }

  const handleReopen = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await reopenSession(session.id)
      updateSessionStatus(session.id, 'idle')
      router.push(`/session/${session.id}`)
    } catch (err) {
      console.error('Failed to reopen session', err)
    }
  }

  const handleClick = (e: React.MouseEvent) => {
    // Don't navigate if clicking inline editor or external link
    if ((e.target as HTMLElement).closest('[data-no-navigate]')) return
    router.push(`/session/${session.id}`)
  }

  const handleOpenNewTab = (e: React.MouseEvent) => {
    e.stopPropagation()
    window.open(`/session/${session.id}`, '_blank')
  }

  return (
    <div
      onClick={handleClick}
      className="relative p-4 rounded-lg bg-[oklch(0.205_0_0)] hover:bg-[oklch(0.269_0_0)] border border-[oklch(0.3_0_0)] cursor-pointer transition-colors min-h-[96px]"
    >
      {/* Top row: name + external link */}
      <div className="flex items-start justify-between gap-2">
        <div data-no-navigate className="min-w-0 flex-1">
          <InlineNameEditor sessionId={session.id} name={session.name} />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleOpenNewTab}
            className="p-1 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4] transition-colors"
            aria-label="Open in new tab"
            title="Open in new tab"
            data-no-navigate
          >
            <ExternalLink size={16} />
          </button>
          <button
            onClick={handleDelete}
            className="p-1 text-[oklch(0.708_0_0)] hover:text-[#ef4444] transition-colors"
            aria-label="Delete session"
            title="Delete session"
            data-no-navigate
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* CWD path */}
      <p className="text-xs text-[oklch(0.708_0_0)] truncate mt-1">
        {session.cwd}
      </p>

      {/* Bottom row: status badge + actions + last active */}
      <div className="flex items-center justify-between mt-3">
        <div className="flex items-center gap-2">
          <StatusBadge status={session.status} />
          {session.status === 'closed' ? (
            <button
              onClick={handleReopen}
              className="text-xs text-[oklch(0.708_0_0)] hover:text-[#d4d4d4] transition-colors"
              data-no-navigate
            >
              Reopen
            </button>
          ) : null}
          {onViewHistory && (
            <button
              onClick={(e) => { e.stopPropagation(); onViewHistory() }}
              className="text-xs text-[oklch(0.708_0_0)] hover:text-[#d4d4d4] transition-colors"
              data-no-navigate
            >
              History
            </button>
          )}
        </div>
        <span className="text-xs text-[oklch(0.708_0_0)]">
          {formatRelativeTime(session.lastActiveAt)}
        </span>
      </div>
    </div>
  )
}
