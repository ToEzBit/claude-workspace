import { create } from 'zustand'
import { combine } from 'zustand/middleware'
import type { SessionInfo, SessionStatus } from '@workspace/types'

export type FilterStatus = 'all' | 'running' | 'closed'
export type SortBy = 'lastActive' | 'status'

// Status sort priority: waiting for input > working > idle > closed
const STATUS_SORT_ORDER: Record<SessionStatus, number> = {
  'waiting for input': 0,
  'working': 1,
  'idle': 2,
  'closed': 3,
}

const useSessionStore = create(
  combine(
    {
      sessions: [] as SessionInfo[],
      filterStatus: 'all' as FilterStatus,
      filterName: '',
      sortBy: 'lastActive' as SortBy,  // per DASH-04: sort by status support; default per D-18
    },
    (set, get) => ({
      setSessions: (sessions: SessionInfo[]) => {
        // Merge strategy: preserve 4-state status from store when poll returns
        // a session that is still alive (per RESEARCH.md Pitfall 3)
        const current = get().sessions
        const merged = sessions.map((polled) => {
          const existing = current.find((s) => s.id === polled.id)
          if (existing && polled.status !== 'closed' && existing.status !== 'closed') {
            // Keep the more specific status from store (working/waiting) over generic
            return { ...polled, status: existing.status }
          }
          return polled
        })
        set({ sessions: merged })
      },
      updateSessionStatus: (id: string, status: SessionStatus) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === id ? { ...sess, status } : sess
          ),
        })),
      updateSessionName: (id: string, name: string) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === id ? { ...sess, name } : sess
          ),
        })),
      addSession: (session: SessionInfo) =>
        set((s) => ({ sessions: [...s.sessions, session] })),
      setFilterStatus: (filterStatus: FilterStatus) => set({ filterStatus }),
      setFilterName: (filterName: string) => set({ filterName }),
      setSortBy: (sortBy: SortBy) => set({ sortBy }),  // per DASH-04
      getFilteredSorted: (): SessionInfo[] => {
        const { sessions, filterStatus, filterName, sortBy } = get()
        let result = sessions
        // Filter by status (per D-19)
        if (filterStatus === 'running') {
          result = result.filter((s) => s.status !== 'closed')
        } else if (filterStatus === 'closed') {
          result = result.filter((s) => s.status === 'closed')
        }
        // Filter by name/cwd substring (per D-19)
        if (filterName.trim()) {
          const q = filterName.toLowerCase()
          result = result.filter(
            (s) =>
              s.name?.toLowerCase().includes(q) ||
              s.cwd.toLowerCase().includes(q)
          )
        }
        // Sort (per DASH-04 and D-18)
        if (sortBy === 'status') {
          return [...result].sort((a, b) => {
            const orderDiff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status]
            if (orderDiff !== 0) return orderDiff
            // Within same status, sort by lastActiveAt descending
            return (b.lastActiveAt ?? b.createdAt).localeCompare(
              a.lastActiveAt ?? a.createdAt
            )
          })
        }
        // Default: sort by lastActiveAt descending (per D-18)
        return [...result].sort((a, b) =>
          (b.lastActiveAt ?? b.createdAt).localeCompare(
            a.lastActiveAt ?? a.createdAt
          )
        )
      },
    })
  )
)

export default useSessionStore
