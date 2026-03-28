'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNotificationLog } from '@/hooks/useNotificationLog'

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  return `${days}d`
}

export default function NotificationBell() {
  const { entries, unreadCount, markAllRead, clearAll } = useNotificationLog()
  const [isOpen, setIsOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return
    const handler = (e: MouseEvent) => {
      if (
        panelRef.current && !panelRef.current.contains(e.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [isOpen])

  const toggle = useCallback(() => {
    setIsOpen((prev) => {
      if (!prev) markAllRead()  // opening marks all as read
      return !prev
    })
  }, [markAllRead])

  const handleClear = useCallback(() => {
    clearAll()
    setIsOpen(false)
  }, [clearAll])

  const hasUnread = unreadCount > 0

  return (
    <div className="relative">
      <Button
        ref={buttonRef}
        variant="ghost"
        size="icon"
        onClick={toggle}
        aria-label={hasUnread ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        className="relative"
      >
        <Bell
          className={`h-5 w-5 ${hasUnread ? 'text-[oklch(88.58%_0.147_187.3)]' : 'text-[oklch(0.708_0_0)]'}`}
        />
        {hasUnread && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[oklch(88.58%_0.147_187.3)] text-[oklch(0.205_0_0)] text-xs font-semibold px-1"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Notifications"
          className="absolute top-full right-0 mt-2 w-80 bg-[oklch(0.205_0_0)] border border-[oklch(1_0_0_/_10%)] rounded-lg shadow-lg z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[oklch(1_0_0_/_10%)]">
            <h3 className="text-lg font-semibold text-[oklch(0.985_0_0)]">Notifications</h3>
            {entries.length > 0 && (
              <button
                onClick={handleClear}
                aria-label="Clear all notifications"
                className="text-xs text-[oklch(62.8%_0.258_29.23)] hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Log entries */}
          <div className="max-h-80 overflow-y-auto">
            {entries.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <p className="text-sm text-[oklch(0.708_0_0)]">No notifications yet</p>
              </div>
            ) : (
              <ul>
                {entries.map((entry, i) => (
                  <li
                    key={entry.id}
                    className={`py-3 px-4 ${i < entries.length - 1 ? 'border-b border-[oklch(1_0_0_/_10%)]' : ''}`}
                  >
                    <div className="text-sm text-[oklch(0.985_0_0)]">{entry.eventLabel}</div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="text-sm text-[oklch(0.708_0_0)]">{entry.sessionName}</span>
                      <span className="text-xs text-[oklch(0.708_0_0)]">{formatRelativeTime(entry.timestamp)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
