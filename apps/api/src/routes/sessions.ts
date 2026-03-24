import fs from 'fs'
import type { FastifyPluginAsync } from 'fastify'

interface PostSessionBody {
  cwd: string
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
          },
        },
      },
    },
    async (req, reply) => {
      if (!fs.existsSync(req.body.cwd)) {
        reply.code(400).send({ error: 'Directory not found', code: 'INVALID_CWD' })
        return
      }
      const record = app.sessions.create(req.body.cwd)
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

  // DELETE /sessions/:id — kill session (per D-11 for errors)
  app.delete<{ Params: SessionParams }>(
    '/sessions/:id',
    async (req, reply) => {
      const killed = app.sessions.kill(req.params.id)
      if (!killed) {
        reply.code(404).send({ error: 'Session not found', code: 'SESSION_NOT_FOUND' })
        return
      }
      reply.code(204).send()
    }
  )
}
