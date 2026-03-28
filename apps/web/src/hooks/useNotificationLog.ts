import { create } from 'zustand'

export interface NotificationEntry {
  id: string           // Date.now() string + random suffix
  sessionId: string
  sessionName: string
  event: 'waiting' | 'idle' | 'closed'
  eventLabel: string   // "Waiting for input" | "Task complete" | "Session closed"
  timestamp: string    // ISO8601
}

interface NotificationLogState {
  entries: NotificationEntry[]
  unreadCount: number
  addEntry: (entry: Omit<NotificationEntry, 'id' | 'timestamp'>) => void
  markAllRead: () => void
  clearAll: () => void
}

const STORAGE_KEY = 'notification-log'
const MAX_ENTRIES = 50

function loadFromStorage(): NotificationEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as NotificationEntry[]) : []
  } catch {
    return []
  }
}

function saveToStorage(entries: NotificationEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch { /* quota exceeded -- silent fail */ }
}

export const useNotificationLog = create<NotificationLogState>((set) => ({
  entries: typeof window !== 'undefined' ? loadFromStorage() : [],
  unreadCount: 0,  // unread count resets on page load (acceptable for personal tool)

  addEntry: (partial) => {
    const entry: NotificationEntry = {
      ...partial,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toISOString(),
    }
    set((state) => {
      const updated = [entry, ...state.entries].slice(0, MAX_ENTRIES)
      saveToStorage(updated)
      return { entries: updated, unreadCount: state.unreadCount + 1 }
    })
  },

  markAllRead: () => set({ unreadCount: 0 }),

  clearAll: () => {
    saveToStorage([])
    set({ entries: [], unreadCount: 0 })
  },
}))
