import { describe, it, expect, beforeEach } from 'vitest'
import useSessionStore from '../lib/store'
import type { SessionInfo } from '@workspace/types'

const mockSession = (overrides: Partial<SessionInfo> = {}): SessionInfo => ({
  id: 'test-1',
  name: 'test',
  cwd: '/tmp/test',
  status: 'idle',
  createdAt: '2026-01-01T00:00:00Z',
  lastActiveAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

describe('Session Store', () => {
  beforeEach(() => {
    // Reset store between tests
    useSessionStore.setState({
      sessions: [],
      filterStatus: 'all',
      filterName: '',
      sortBy: 'lastActive',
    })
  })

  describe('getFilteredSorted', () => {
    it('returns all sessions when filterStatus is all', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', status: 'idle' }),
          mockSession({ id: '2', status: 'closed' }),
        ],
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result).toHaveLength(2)
    })

    it('filters to running sessions (non-closed) when filterStatus is running', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', status: 'idle' }),
          mockSession({ id: '2', status: 'working' }),
          mockSession({ id: '3', status: 'closed' }),
        ],
        filterStatus: 'running',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result).toHaveLength(2)
      expect(result.every((s) => s.status !== 'closed')).toBe(true)
    })

    it('filters to closed sessions when filterStatus is closed', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', status: 'idle' }),
          mockSession({ id: '2', status: 'closed' }),
        ],
        filterStatus: 'closed',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result).toHaveLength(1)
      expect(result[0].status).toBe('closed')
    })

    it('filters by name substring case-insensitive', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', name: 'MyProject' }),
          mockSession({ id: '2', name: 'OtherThing' }),
        ],
        filterName: 'myproj',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result).toHaveLength(1)
      expect(result[0].name).toBe('MyProject')
    })

    it('filters by cwd substring', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', cwd: '/Users/me/project-a' }),
          mockSession({ id: '2', cwd: '/Users/me/project-b' }),
        ],
        filterName: 'project-a',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result).toHaveLength(1)
    })

    it('sorts by lastActiveAt descending when sortBy is lastActive', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', lastActiveAt: '2026-01-01T00:00:00Z' }),
          mockSession({ id: '2', lastActiveAt: '2026-01-02T00:00:00Z' }),
          mockSession({ id: '3', lastActiveAt: '2026-01-01T12:00:00Z' }),
        ],
        sortBy: 'lastActive',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result.map((s) => s.id)).toEqual(['2', '3', '1'])
    })

    it('sorts by status priority when sortBy is status (DASH-04)', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', status: 'idle', lastActiveAt: '2026-01-01T00:00:00Z' }),
          mockSession({ id: '2', status: 'waiting for input', lastActiveAt: '2026-01-01T00:00:00Z' }),
          mockSession({ id: '3', status: 'working', lastActiveAt: '2026-01-01T00:00:00Z' }),
          mockSession({ id: '4', status: 'closed', lastActiveAt: '2026-01-01T00:00:00Z' }),
        ],
        sortBy: 'status',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      // Order: waiting for input > working > idle > closed
      expect(result.map((s) => s.id)).toEqual(['2', '3', '1', '4'])
    })

    it('sorts by lastActiveAt within same status when sortBy is status', () => {
      useSessionStore.setState({
        sessions: [
          mockSession({ id: '1', status: 'idle', lastActiveAt: '2026-01-01T00:00:00Z' }),
          mockSession({ id: '2', status: 'idle', lastActiveAt: '2026-01-02T00:00:00Z' }),
        ],
        sortBy: 'status',
      })
      const result = useSessionStore.getState().getFilteredSorted()
      expect(result.map((s) => s.id)).toEqual(['2', '1'])
    })
  })

  describe('updateSessionStatus', () => {
    it('updates status of specific session', () => {
      useSessionStore.setState({
        sessions: [mockSession({ id: '1', status: 'idle' })],
      })
      useSessionStore.getState().updateSessionStatus('1', 'working')
      expect(useSessionStore.getState().sessions[0].status).toBe('working')
    })
  })

  describe('setSortBy', () => {
    it('updates sortBy state', () => {
      useSessionStore.getState().setSortBy('status')
      expect(useSessionStore.getState().sortBy).toBe('status')
    })
  })

  describe('setSessions merge', () => {
    it('trusts polled status for working/idle (real-time updates)', () => {
      useSessionStore.setState({
        sessions: [mockSession({ id: '1', status: 'working' })],
      })
      useSessionStore.getState().setSessions([
        mockSession({ id: '1', status: 'idle' }),
      ])
      // Poll result is trusted for working/idle — enables real-time status
      expect(useSessionStore.getState().sessions[0].status).toBe('idle')
    })

    it('preserves waiting for input status over polled idle', () => {
      useSessionStore.setState({
        sessions: [mockSession({ id: '1', status: 'waiting for input' })],
      })
      useSessionStore.getState().setSessions([
        mockSession({ id: '1', status: 'idle' }),
      ])
      // 'waiting for input' comes from hook endpoint — preserve it over poll
      expect(useSessionStore.getState().sessions[0].status).toBe('waiting for input')
    })
  })
})
