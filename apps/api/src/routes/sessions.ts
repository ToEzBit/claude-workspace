import fs from 'fs'
import type { FastifyPluginAsync } from 'fastify'

interface PostSessionBody {
  cwd: string
  name?: string
  flags?: string[]
}

interface PatchNameBody {
  name: string
}

interface SessionParams {
  id: string
}

export const sessionRoutes: FastifyPluginAsync = async (app) => {
  // POST /sessions — create a new session (per D-08, D-09)
  app.post<{ Body: PostSessionBody }>(
    '/sessions',
    {
      schema: {
        body: {
          type: 'object',
          required: ['cwd'],
          properties: {
            cwd: { type: 'string', minLength: 1 },
            name: { type: 'string' },
            flags: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
    async (req, reply) => {
      if (!fs.existsSync(req.body.cwd)) {
        reply.code(400).send({ error: 'Directory not found', code: 'INVALID_CWD' })
        return
      }
      const record = app.sessions.create(req.body.cwd, req.body.name, req.body.flags)
      reply.code(201).send(app.sessions.toInfo(record))
    }
  )

  // GET /sessions — list all sessions (per D-10)
  app.get('/sessions', async (req, reply) => {
    const sessions = app.sessions.list().map((r) => app.sessions.toInfo(r))
    reply.send(sessions)
  })

  // GET /sessions/:id — get single session info
  app.get<{ Params: SessionParams }>(
    '/sessions/:id',
    async (req, reply) => {
      const record = app.sessions.get(req.params.id)
      if (!record) {
        reply.code(404).send({ error: 'Session not found', code: 'SESSION_NOT_FOUND' })
        return
      }
      reply.send(app.sessions.toInfo(record))
    }
  )

  // PATCH /sessions/:id/name — inline rename (per D-15)
  app.patch<{ Params: SessionParams; Body: PatchNameBody }>(
    '/sessions/:id/name',
    {
      schema: {
        body: {
          type: 'object',
          required: ['name'],
          properties: { name: { type: 'string', minLength: 1 } },
        },
      },
    },
    async (req, reply) => {
      const updated = app.sessions.updateName(req.params.id, req.body.name)
      if (!updated) {
        reply.code(404).send({ error: 'Session not found', code: 'SESSION_NOT_FOUND' })
        return
      }
      const record = app.sessions.get(req.params.id)!
      reply.send(app.sessions.toInfo(record))
    }
  )

  // DELETE /sessions/:id — soft-kill (default) or hard-remove (?purge=true)
  app.delete<{ Params: SessionParams; Querystring: { purge?: string } }>(
    '/sessions/:id',
    async (req, reply) => {
      const purge = req.query.purge === 'true'
      const ok = purge
        ? app.sessions.remove(req.params.id)
        : app.sessions.kill(req.params.id)
      if (!ok) {
        reply.code(404).send({ error: 'Session not found', code: 'SESSION_NOT_FOUND' })
        return
      }
      reply.code(204).send()
    }
  )

  // POST /sessions/:id/reopen — restart a closed session with a fresh PTY
  app.post<{ Params: SessionParams }>(
    '/sessions/:id/reopen',
    async (req, reply) => {
      const record = app.sessions.reopen(req.params.id)
      if (!record) {
        reply.code(404).send({ error: 'Session not found or not closed', code: 'SESSION_NOT_FOUND' })
        return
      }
      reply.send(app.sessions.toInfo(record))
    }
  )

  // GET /sessions/:id/output — return ring buffer for history replay (DASH-03)
  app.get<{ Params: SessionParams }>(
    '/sessions/:id/output',
    async (req, reply) => {
      const record = app.sessions.get(req.params.id)
      if (!record) {
        reply.code(404).send({ error: 'Session not found', code: 'SESSION_NOT_FOUND' })
        return
      }
      // Phase 7: For post-restart closed sessions, outputBuffer is empty — lazy load from SQLite
      app.sessions.ensureOutputBuffer(req.params.id)
      reply.send(record.outputBuffer)
    }
  )
}
