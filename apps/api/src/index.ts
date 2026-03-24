import closeWithGrace from 'close-with-grace'
import { buildApp } from './app.js'

const app = await buildApp()

const closeListeners = closeWithGrace({ delay: 3000 }, async ({ err }) => {
  if (err) app.log.error(err)
  app.sessions.killAll()
  await app.close()
})

app.addHook('onClose', async () => {
  closeListeners.uninstall()
})

await app.listen({ port: 3001, host: '127.0.0.1' })
app.log.info('Server listening on http://127.0.0.1:3001')
