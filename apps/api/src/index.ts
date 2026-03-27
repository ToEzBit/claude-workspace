import closeWithGrace from 'close-with-grace'
import { buildApp } from './app.js'

const app = await buildApp()

const closeListeners = closeWithGrace({ delay: 3000 }, async ({ err }) => {
  if (err) app.log.error(err)
  /**
   * Phase 7 persistence shutdown sequence (D-02):
   * flushAll() writes active session outputBuffers to SQLite before PTYs are killed.
   *
   * NOTE (D-03): SIGKILL / hard crash bypasses this handler. Any session output
   * accumulated since the last flush (status → closed event) will be lost on SIGKILL.
   * This is an accepted limitation for a personal local tool.
   *
   * NOTE (D-13): SQLite storage is bounded — 100 sessions × 10,000 chunks × ~300 bytes ≈ 300MB max.
   * Prune runs on startup and after each new session to enforce this cap.
   */
  app.sessions.flushAll()
  app.sessions.killAll()
  await app.close()
})

app.addHook('onClose', async () => {
  closeListeners.uninstall()
})

await app.listen({ port: 3001, host: '127.0.0.1' })
app.log.info('Server listening on http://127.0.0.1:3001')
