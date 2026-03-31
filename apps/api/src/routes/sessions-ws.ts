import type { FastifyPluginAsync } from 'fastify'
import type { IDisposable } from 'node-pty'
import type { SessionStatus } from '@workspace/types'
import WebSocket from 'ws'

export const sessionWsRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { id: string } }>(
    '/sessions/:id/ws',
    { websocket: true },
    (socket, req) => {
      const record = app.sessions.get(req.params.id)
      if (!record) {
        socket.close(1008, 'Session not found')
        return
      }

      // CRITICAL: Attach all listeners SYNCHRONOUSLY — no await before this
      // (per Research Pitfall 4: async gap drops early PTY output)

      // Flush buffered output to this client (output produced before WS connected)
      for (const chunk of record.outputBuffer) {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'output', data: chunk }))
        }
      }

      // Send current status so client has correct initial state
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'status', status: record.status }))
      }

      // Phase 7: For post-restart closed sessions, PTY is null — flush buffer and exit.
      // Writing to a null PTY would crash the server (Pitfall 3 from RESEARCH.md).
      if (record.status === 'closed' || !record.pty) {
        return
      }

      // Forward PTY output -> browser as JSON (per D-05: { type: 'output', data })
      const dataListener: IDisposable = record.pty.onData((data) => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'output', data }))
        }
      })

      // Close WebSocket when the PTY process exits so TerminalPane's scheduleReconnect fires.
      // On reconnect the handler re-attaches to record.pty, which may already be a fresh PTY
      // (e.g. after the fresh-spawn fallback in spawnResumeAttempt). Without this, the WS stays
      // bound to a dead pty closure and never receives output from the replacement process.
      const exitListener: IDisposable = record.pty.onExit(() => {
        socket.close(1000, 'PTY exited')
      })

      // Push status changes to client (per D-09)
      const statusListener = (status: SessionStatus) => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'status', status }))
        }
      }
      record.statusListeners.add(statusListener)

      // Forward browser input -> PTY (per D-06)
      socket.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString())
          if (msg.type === 'input' && typeof msg.data === 'string') {
            record.pty.write(msg.data)
          } else if (msg.type === 'resize' && typeof msg.cols === 'number' && typeof msg.rows === 'number') {
            record.pty.resize(msg.cols, msg.rows)
          }
        } catch {
          // Malformed JSON — ignore
        }
      })

      // CRITICAL: Only dispose the data listener on close — do NOT kill PTY
      // (per Research Anti-Pattern: "Killing PTY on WS disconnect")
      socket.on('close', () => {
        dataListener.dispose()
        exitListener.dispose()
        record.statusListeners.delete(statusListener)
      })

      socket.on('error', (err) => {
        app.log.error(err, 'WebSocket error for session %s', req.params.id)
        dataListener.dispose()
        exitListener.dispose()
        record.statusListeners.delete(statusListener)
      })
    }
  )
}
