import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import NotificationBell from '../components/NotificationBell'
import { useNotificationLog } from '../hooks/useNotificationLog'

beforeEach(() => {
  localStorage.clear()
  useNotificationLog.setState({ entries: [], unreadCount: 0 })
})

describe('NotificationBell', () => {
  it('renders bell button with aria-label', () => {
    render(<NotificationBell />)
    expect(screen.getByRole('button', { name: /notifications/i })).toBeInTheDocument()
  })

  it('shows unread count badge after addEntry (NOTIF-01)', () => {
    useNotificationLog.getState().addEntry({
      sessionId: 's1', sessionName: 'my-project', event: 'waiting', eventLabel: 'Waiting for input'
    })
    render(<NotificationBell />)
    expect(screen.getByText('1')).toBeInTheDocument()
  })

  it('clicking bell opens dropdown with entries showing session name, event, timestamp (NOTIF-02)', () => {
    useNotificationLog.getState().addEntry({
      sessionId: 's1', sessionName: 'my-project', event: 'waiting', eventLabel: 'Waiting for input'
    })
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }))
    expect(screen.getByRole('dialog', { name: /notifications/i })).toBeInTheDocument()
    expect(screen.getByText('Waiting for input')).toBeInTheDocument()
    expect(screen.getByText('my-project')).toBeInTheDocument()
  })

  it('opening dropdown marks all as read -- badge disappears (NOTIF-01)', () => {
    useNotificationLog.getState().addEntry({
      sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting'
    })
    const { rerender } = render(<NotificationBell />)
    expect(screen.getByText('1')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }))
    rerender(<NotificationBell />)
    expect(useNotificationLog.getState().unreadCount).toBe(0)
  })

  it('Clear all button clears all entries (NOTIF-03)', () => {
    useNotificationLog.getState().addEntry({
      sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting'
    })
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }))
    fireEvent.click(screen.getByRole('button', { name: /clear all/i }))
    expect(useNotificationLog.getState().entries).toHaveLength(0)
  })

  it('shows empty state when no entries', () => {
    render(<NotificationBell />)
    fireEvent.click(screen.getByRole('button', { name: /notifications/i }))
    expect(screen.getByText('No notifications yet')).toBeInTheDocument()
  })
})
