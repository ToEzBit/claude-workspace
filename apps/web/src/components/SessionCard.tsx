'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Trash2 } from 'lucide-react'
import StatusBadge from '@/components/StatusBadge'
import InlineNameEditor from '@/components/InlineNameEditor'
import ConfirmDeleteDialog from '@/components/ConfirmDeleteDialog'
import useSessionStore from '@/lib/store'
import { reopenSession, deleteSession } from '@/lib/api'
import { cn } from '@/lib/utils'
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
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation()
    setDeleteOpen(true)
  }

  const handleConfirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteSession(session.id)
      removeSession(session.id)
      setDeleteOpen(false)
      setDeleting(false)
    } catch (err) {
      console.error('Failed to delete session', err)
      setDeleting(false)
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
      className={cn('session-card', session.status === 'working' && 'active')}
    >
      {/* Top row: name + external link */}
      <div className="flex items-start justify-between gap-2">
        <div data-no-navigate className={cn('card-name min-w-0 flex-1', session.status === 'working' && 'glitch')}>
          <InlineNameEditor sessionId={session.id} name={session.name} />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleOpenNewTab}
            className="p-1 transition-colors"
            style={{ color: 'var(--teal-dim)' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--teal)'; e.currentTarget.style.textShadow = '0 0 6px var(--teal)' }}
            onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--teal-dim)'; e.currentTarget.style.textShadow = 'none' }}
            aria-label="Open session"
            title="Open session"
            data-no-navigate
          >
            <ExternalLink size={16} />
          </button>
          <button
            onClick={handleDelete}
            className="p-1 transition-colors"
            style={{ color: 'var(--teal-dim)' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--red)'; e.currentTarget.style.textShadow = '0 0 6px var(--red)' }}
            onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--teal-dim)'; e.currentTarget.style.textShadow = 'none' }}
            aria-label="Delete session"
            title="Delete session"
            data-no-navigate
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* CWD path */}
      <p className="truncate mt-1" style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-dim)' }}>
        {session.cwd}
      </p>

      {/* Bottom row: status badge + actions + last active */}
      <div className="flex items-center justify-between mt-3">
        <div className="flex items-center gap-2">
          <StatusBadge status={session.status} />
          {session.status === 'closed' ? (
            <button
              onClick={handleReopen}
              className="transition-colors"
              style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-dim)' }}
              data-no-navigate
            >
              Reopen
            </button>
          ) : null}
          {onViewHistory && (
            <button
              onClick={(e) => { e.stopPropagation(); onViewHistory() }}
              className="transition-colors"
              style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-dim)' }}
              data-no-navigate
            >
              History
            </button>
          )}
        </div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', color: 'var(--text-dim)' }}>
          {formatRelativeTime(session.lastActiveAt)}
        </span>
      </div>
      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        sessionName={session.name}
        onConfirm={handleConfirmDelete}
        loading={deleting}
      />
    </div>
  )
}
