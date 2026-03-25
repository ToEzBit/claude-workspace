import type { FastifyPluginAsync } from 'fastify'

interface HookBody {
  cwd?: string
  session_id?: string
  [key: string]: unknown
}

export const hookRoutes: FastifyPluginAsync = async (app) => {
  // UserPromptSubmit => working (STAT-01)
  app.post<{ Body: HookBody }>('/hooks/user-prompt', async (req, reply) => {
    const { cwd } = req.body
    if (cwd) {
      const record = app.sessions
        .list()
        .filter((r) => r.cwd === cwd && r.status !== 'closed')
        .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))[0]
      if (record) app.sessions.setStatus(record, 'working')
    }
    reply.send({})
  })

  // Stop => idle (STAT-01)
  app.post<{ Body: HookBody }>('/hooks/stop', async (req, reply) => {
    const { cwd } = req.body
    if (cwd) {
      const record = app.sessions
        .list()
        .filter((r) => r.cwd === cwd && r.status !== 'closed')
        .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))[0]
      if (record) app.sessions.setStatus(record, 'idle')
    }
    reply.send({})
  })

  // PermissionRequest => waiting for input (STAT-01)
  app.post<{ Body: HookBody }>('/hooks/permission', async (req, reply) => {
    const { cwd } = req.body
    if (cwd) {
      const record = app.sessions
        .list()
        .filter((r) => r.cwd === cwd && r.status !== 'closed')
        .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))[0]
      if (record) app.sessions.setStatus(record, 'waiting for input')
    }
    reply.send({})
  })
}
