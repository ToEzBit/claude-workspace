import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { nodePtyMock, resetMockPty } from './helpers/pty-mock.js'
import type { FastifyInstance } from 'fastify'

// Mock node-pty before importing app
vi.mock('node-pty', () => nodePtyMock)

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
        status: 'running',
      })
      expect(body.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      )
      expect(typeof body.createdAt).toBe('string')
      expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt)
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
      expect(body[0]).toMatchObject({ status: 'running' })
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
})
