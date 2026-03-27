import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { nodePtyMock, resetMockPty } from './helpers/pty-mock.js'
import type { FastifyInstance } from 'fastify'

// Mock node-pty before importing app
vi.mock('node-pty', () => nodePtyMock)

// Mock db.js to use a fresh in-memory SQLite database per buildApp() call
// This prevents sessions written to DB in one test from appearing in another test's startup load
vi.mock('../db.js', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../db.js')>()
  return { ...orig, getDb: () => orig.openDb(':memory:') }
})

const { buildApp } = await import('../app.js')

describe('REST routes — /sessions', () => {
  let app: FastifyInstance

  beforeEach(async () => {
    resetMockPty()
    app = await buildApp()
  })

  afterEach(async () => {
    await app.close()
  })

  describe('POST /sessions', () => {
    it('returns 201 with correct session shape when cwd is valid', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })

      expect(res.statusCode).toBe(201)
      const body = res.json()
      expect(body).toMatchObject({
        cwd: '/tmp',
        status: 'idle',
      })
      expect(body.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      )
      expect(typeof body.createdAt).toBe('string')
      expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt)
    })

    it('returns 201 with name field defaulting to last cwd segment', async () => {
      // /var/tmp exists on macOS/Linux and has a recognizable path segment
      const res = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/var/tmp' },
      })

      expect(res.statusCode).toBe(201)
      const body = res.json()
      expect(body.name).toBe('tmp')
    })

    it('returns 201 with provided name when name is given', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp', name: 'Test Session' },
      })

      expect(res.statusCode).toBe(201)
      const body = res.json()
      expect(body.name).toBe('Test Session')
    })

    it('returns 400 when cwd is missing', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: {},
      })

      expect(res.statusCode).toBe(400)
    })

    it('returns 400 when cwd is empty string', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '' },
      })

      expect(res.statusCode).toBe(400)
    })
  })

  describe('GET /sessions', () => {
    it('returns 200 with empty array when no sessions exist', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/sessions',
      })

      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual([])
    })

    it('returns 200 with array containing created sessions', async () => {
      await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })
      await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/var/tmp' },
      })

      const res = await app.inject({
        method: 'GET',
        url: '/sessions',
      })

      expect(res.statusCode).toBe(200)
      const body = res.json()
      expect(Array.isArray(body)).toBe(true)
      expect(body).toHaveLength(2)
      expect(body[0]).toMatchObject({ status: 'idle' })
    })

    it('returns sessions with name, status, and lastActiveAt fields', async () => {
      await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })

      const res = await app.inject({ method: 'GET', url: '/sessions' })
      const body = res.json()
      expect(body[0]).toHaveProperty('name')
      expect(body[0]).toHaveProperty('status')
      expect(body[0]).toHaveProperty('lastActiveAt')
    })
  })

  describe('PATCH /sessions/:id/name', () => {
    it('returns updated session with new name', async () => {
      const createRes = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })
      const { id } = createRes.json()

      const patchRes = await app.inject({
        method: 'PATCH',
        url: `/sessions/${id}/name`,
        payload: { name: 'New Name' },
      })

      expect(patchRes.statusCode).toBe(200)
      expect(patchRes.json().name).toBe('New Name')
    })

    it('returns 404 for unknown session ID', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/sessions/nonexistent/name',
        payload: { name: 'New Name' },
      })
      expect(res.statusCode).toBe(404)
      expect(res.json().code).toBe('SESSION_NOT_FOUND')
    })
  })

  describe('DELETE /sessions/:id', () => {
    it('returns 204 for existing session', async () => {
      const createRes = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })
      const { id } = createRes.json()

      const deleteRes = await app.inject({
        method: 'DELETE',
        url: `/sessions/${id}`,
      })

      expect(deleteRes.statusCode).toBe(204)
    })

    it('returns 404 with SESSION_NOT_FOUND code for unknown ID', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/sessions/non-existent-id',
      })

      expect(res.statusCode).toBe(404)
      const body = res.json()
      expect(body).toMatchObject({
        code: 'SESSION_NOT_FOUND',
      })
      expect(typeof body.error).toBe('string')
    })
  })

  describe('GET /sessions/:id/output', () => {
    it('returns the outputBuffer array', async () => {
      const createRes = await app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { cwd: '/tmp' },
      })
      const { id } = createRes.json()

      const res = await app.inject({
        method: 'GET',
        url: `/sessions/${id}/output`,
      })

      expect(res.statusCode).toBe(200)
      expect(Array.isArray(res.json())).toBe(true)
    })

    it('returns 404 for unknown session ID', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/sessions/nonexistent/output',
      })
      expect(res.statusCode).toBe(404)
      expect(res.json().code).toBe('SESSION_NOT_FOUND')
    })
  })

  describe('GET /sessions/:id/output — lazy load for closed sessions', () => {
    it('returns empty array for a newly created session with no output', async () => {
      const postRes = await app.inject({ method: 'POST', url: '/sessions', payload: { cwd: '/tmp' } })
      const { id } = postRes.json()
      const res = await app.inject({ method: 'GET', url: `/sessions/${id}/output` })
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual([])
    })

    it('returns closed session chunks loaded from store mock', async () => {
      // Create and then close a session (soft-delete, stays in Map)
      const postRes = await app.inject({ method: 'POST', url: '/sessions', payload: { cwd: '/tmp' } })
      const { id } = postRes.json()
      await app.inject({ method: 'DELETE', url: `/sessions/${id}` })
      // Force empty outputBuffer to simulate post-restart state
      const record = app.sessions.get(id)!
      record.outputBuffer = []
      // GET /output — ensureOutputBuffer will call store.loadChunks
      // With in-memory DB (no pre-loaded data), result is []
      const res = await app.inject({ method: 'GET', url: `/sessions/${id}/output` })
      expect(res.statusCode).toBe(200)
      expect(Array.isArray(res.json())).toBe(true)
    })
  })

  describe('POST /sessions/:id/reopen', () => {
    it('returns 200 with session info after reopening a closed session', async () => {
      const postRes = await app.inject({ method: 'POST', url: '/sessions', payload: { cwd: '/tmp' } })
      const { id } = postRes.json()
      await app.inject({ method: 'DELETE', url: `/sessions/${id}` })
      const reopenRes = await app.inject({ method: 'POST', url: `/sessions/${id}/reopen` })
      expect(reopenRes.statusCode).toBe(200)
      expect(reopenRes.json()).toMatchObject({ id, status: 'idle' })
    })

    it('returns 404 when trying to reopen an active session', async () => {
      const postRes = await app.inject({ method: 'POST', url: '/sessions', payload: { cwd: '/tmp' } })
      const { id } = postRes.json()
      // Don't close it — try reopen while active
      const reopenRes = await app.inject({ method: 'POST', url: `/sessions/${id}/reopen` })
      expect(reopenRes.statusCode).toBe(404)
    })

    it('returns 404 for unknown session id', async () => {
      const reopenRes = await app.inject({ method: 'POST', url: '/sessions/nonexistent-id/reopen' })
      expect(reopenRes.statusCode).toBe(404)
    })
  })
})
