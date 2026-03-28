import { describe, it, expect, beforeEach } from 'vitest'
import { useNotificationLog } from '../hooks/useNotificationLog'

// Reset Zustand store state between tests
beforeEach(() => {
  localStorage.clear()
  useNotificationLog.setState({ entries: [], unreadCount: 0 })
})

describe('useNotificationLog', () => {
  it('addEntry creates entry with id and timestamp', () => {
    const { addEntry } = useNotificationLog.getState()
    addEntry({ sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting for input' })
    const { entries } = useNotificationLog.getState()
    expect(entries).toHaveLength(1)
    expect(entries[0].sessionId).toBe('s1')
    expect(entries[0].id).toBeTruthy()
    expect(entries[0].timestamp).toBeTruthy()
  })

  it('addEntry increments unreadCount', () => {
    const { addEntry } = useNotificationLog.getState()
    addEntry({ sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting' })
    expect(useNotificationLog.getState().unreadCount).toBe(1)
    addEntry({ sessionId: 's2', sessionName: 'test2', event: 'closed', eventLabel: 'Closed' })
    expect(useNotificationLog.getState().unreadCount).toBe(2)
  })

  it('markAllRead resets unreadCount to 0 without removing entries', () => {
    const { addEntry } = useNotificationLog.getState()
    addEntry({ sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting' })
    addEntry({ sessionId: 's2', sessionName: 'test2', event: 'closed', eventLabel: 'Closed' })
    useNotificationLog.getState().markAllRead()
    const state = useNotificationLog.getState()
    expect(state.unreadCount).toBe(0)
    expect(state.entries).toHaveLength(2)
  })

  it('clearAll empties entries and resets unreadCount', () => {
    const { addEntry } = useNotificationLog.getState()
    addEntry({ sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting' })
    useNotificationLog.getState().clearAll()
    const state = useNotificationLog.getState()
    expect(state.entries).toHaveLength(0)
    expect(state.unreadCount).toBe(0)
  })

  it('addEntry persists to localStorage', () => {
    const { addEntry } = useNotificationLog.getState()
    addEntry({ sessionId: 's1', sessionName: 'test', event: 'waiting', eventLabel: 'Waiting' })
    const stored = JSON.parse(localStorage.getItem('notification-log') ?? '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].sessionId).toBe('s1')
  })

  it('caps entries at MAX_ENTRIES (50)', () => {
    const { addEntry } = useNotificationLog.getState()
    for (let i = 0; i < 51; i++) {
      addEntry({ sessionId: `s${i}`, sessionName: `test${i}`, event: 'waiting', eventLabel: 'Waiting' })
    }
    expect(useNotificationLog.getState().entries).toHaveLength(50)
  })
})
