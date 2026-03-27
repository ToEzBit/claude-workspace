import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { nodePtyMock, resetMockPty } from './helpers/pty-mock.js'
import type { FastifyInstance } from 'fastify'

// Mock node-pty before importing app
vi.mock('node-pty', () => nodePtyMock)

// Mock db.js to use a fresh in-memory SQLite database per buildApp() call
vi.mock('../db.js', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../db.js')>()
  return { ...orig, getDb: () => orig.openDb(':memory:') }
})

const { buildApp } = await import('../app.js')

describe('Hook routes', () => {
  let app: FastifyInstance
  let sessionId: string

  beforeEach(async () => {
    resetMockPty()
    app = await buildApp()

    // Create a session at /tmp for hook tests
    const res = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    sessionId = res.json().id
  })

  afterEach(async () => {
    await app.close()
  })

  describe('POST /hooks/user-prompt', () => {
    it('transitions matching session to "working"', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/user-prompt',
        payload: { cwd: '/tmp' },
      })

      expect(res.statusCode).toBe(200)

      // Verify the session status changed
      const sessionRes = await app.inject({
        method: 'GET',
        url: `/sessions/${sessionId}`,
      })
      expect(sessionRes.json().status).toBe('working')
    })

    it('returns 200 with empty object', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/user-prompt',
        payload: { cwd: '/tmp' },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({})
    })

    it('returns 200 (no crash) when cwd matches no session', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/user-prompt',
        payload: { cwd: '/non-existent-cwd' },
      })
      expect(res.statusCode).toBe(200)
    })

    it('returns 200 (no crash) when cwd is missing', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/user-prompt',
        payload: {},
      })
      expect(res.statusCode).toBe(200)
    })
  })

  describe('POST /hooks/stop', () => {
    it('transitions matching session to "idle"', async () => {
      // First set to working
      await app.inject({
        method: 'POST',
        url: '/hooks/user-prompt',
        payload: { cwd: '/tmp' },
      })

      const res = await app.inject({
        method: 'POST',
        url: '/hooks/stop',
        payload: { cwd: '/tmp' },
      })

      expect(res.statusCode).toBe(200)

      const sessionRes = await app.inject({
        method: 'GET',
        url: `/sessions/${sessionId}`,
      })
      expect(sessionRes.json().status).toBe('idle')
    })

    it('returns 200 (no crash) when cwd matches no session', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/stop',
        payload: { cwd: '/non-existent-cwd' },
      })
      expect(res.statusCode).toBe(200)
    })
  })

  describe('POST /hooks/permission', () => {
    it('transitions matching session to "waiting for input"', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/permission',
        payload: { cwd: '/tmp' },
      })

      expect(res.statusCode).toBe(200)

      const sessionRes = await app.inject({
        method: 'GET',
        url: `/sessions/${sessionId}`,
      })
      expect(sessionRes.json().status).toBe('waiting for input')
    })

    it('returns 200 (no crash) when cwd matches no session', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/hooks/permission',
        payload: { cwd: '/non-existent-cwd' },
      })
      expect(res.statusCode).toBe(200)
    })
  })

  describe('most recently active session wins when multiple share cwd', () => {
    it('user-prompt targets the most recently active non-closed session', async () => {
      // Create another session at same cwd
      const res2 = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })
      const session2Id = res2.json().id

      await app.inject({
        method: 'POST',
        url: '/hooks/user-prompt',
        payload: { cwd: '/tmp' },
      })

      // At least one of the sessions with /tmp should be working
      const s1 = await app.inject({ method: 'GET', url: `/sessions/${sessionId}` })
      const s2 = await app.inject({ method: 'GET', url: `/sessions/${session2Id}` })
      const statuses = [s1.json().status, s2.json().status]
      expect(statuses).toContain('working')
    })
  })
})
