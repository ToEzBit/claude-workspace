import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { nodePtyMock, mockPtyInstance, resetMockPty, simulateOutput } from './helpers/pty-mock.js'
import type { FastifyInstance } from 'fastify'
// Use the ws module available as transitive dep via @fastify/websocket
import WebSocket from 'ws'

// Mock node-pty before importing app
vi.mock('node-pty', () => nodePtyMock)

// Mock db.js to use a fresh in-memory SQLite database per buildApp() call
vi.mock('../db.js', async (importOriginal) => {
  const orig = await importOriginal<typeof import('../db.js')>()
  return { ...orig, getDb: () => orig.openDb(':memory:') }
})

const { buildApp } = await import('../app.js')

// Helper: open a WebSocket and wait for it to connect
function connectWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    ws.on('open', () => resolve(ws))
    ws.on('error', reject)
  })
}

// Helper: wait for a single message from a WebSocket
function waitForMessage(ws: WebSocket): Promise<unknown> {
  return new Promise((resolve) => {
    ws.once('message', (raw) => resolve(JSON.parse(raw.toString())))
  })
}

// Helper: wait for first message of a specific type from a WebSocket
function waitForMessageOfType(ws: WebSocket, type: string): Promise<unknown> {
  return new Promise((resolve) => {
    const handler = (raw: Buffer | ArrayBuffer | Buffer[]) => {
      const msg = JSON.parse(raw.toString()) as Record<string, unknown>
      if (msg.type === type) {
        ws.off('message', handler)
        resolve(msg)
      }
    }
    ws.on('message', handler)
  })
}

// Helper: wait for WebSocket to close
function waitForClose(ws: WebSocket): Promise<{ code: number; reason: string }> {
  return new Promise((resolve) => {
    ws.once('close', (code, reason) => resolve({ code, reason: reason.toString() }))
  })
}

describe('WebSocket route — /sessions/:id/ws', () => {
  let app: FastifyInstance
  let baseUrl: string

  beforeEach(async () => {
    resetMockPty()
    app = await buildApp()
    // Start the server on a random port
    await app.listen({ port: 0, host: '127.0.0.1' })
    const address = app.server.address()
    const port = typeof address === 'object' && address ? address.port : 0
    baseUrl = `ws://127.0.0.1:${port}`
  })

  afterEach(async () => {
    await app.close()
  })

  it('receives output messages when PTY emits data', async () => {
    // Create a session via REST
    const httpRes = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    const { id } = httpRes.json()

    // Connect via WebSocket
    const ws = await connectWs(`${baseUrl}/sessions/${id}/ws`)
    // Wait for the specific output message type (status messages may arrive first)
    const messagePromise = waitForMessageOfType(ws, 'output')

    // Simulate PTY producing output
    simulateOutput('Hello from PTY\r\n')

    const msg = await messagePromise
    expect(msg).toEqual({ type: 'output', data: 'Hello from PTY\r\n' })

    ws.close()
  })

  it('closes socket with code 1008 for unknown session ID', async () => {
    const ws = new WebSocket(`${baseUrl}/sessions/unknown-id/ws`)
    const closeInfo = await waitForClose(ws)
    expect(closeInfo.code).toBe(1008)
  })

  it('calls pty.write() when receiving input message', async () => {
    const httpRes = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    const { id } = httpRes.json()

    const ws = await connectWs(`${baseUrl}/sessions/${id}/ws`)

    ws.send(JSON.stringify({ type: 'input', data: 'hello\r' }))

    // Allow async message processing
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(mockPtyInstance.write).toHaveBeenCalledWith('hello\r')

    ws.close()
  })

  it('calls pty.resize() when receiving resize message', async () => {
    const httpRes = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    const { id } = httpRes.json()

    const ws = await connectWs(`${baseUrl}/sessions/${id}/ws`)

    ws.send(JSON.stringify({ type: 'resize', cols: 120, rows: 40 }))

    // Allow async message processing
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(mockPtyInstance.resize).toHaveBeenCalledWith(120, 40)

    ws.close()
  })

  it('does NOT kill PTY when WebSocket closes', async () => {
    const httpRes = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    const { id } = httpRes.json()

    const ws = await connectWs(`${baseUrl}/sessions/${id}/ws`)
    const closePromise = waitForClose(ws)

    ws.close()
    await closePromise

    // Wait a bit to ensure any close handlers have run
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(mockPtyInstance.kill).not.toHaveBeenCalled()
  })

  it('receives buffered output produced before WebSocket connected', async () => {
    // Create a session via REST
    const httpRes = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    const { id } = httpRes.json()

    // Simulate PTY producing output BEFORE WebSocket connects
    simulateOutput('Buffered output\r\n')

    // Register message listener BEFORE the socket opens to avoid missing the
    // synchronous buffer flush that fires during the WS upgrade handler
    const ws = new WebSocket(`${baseUrl}/sessions/${id}/ws`)
    // Wait for the specific output message (status messages may arrive too)
    const msgPromise = waitForMessageOfType(ws, 'output')

    // Wait for connection to establish
    await new Promise<void>((resolve, reject) => {
      ws.on('open', resolve)
      ws.on('error', reject)
    })

    const msg = await msgPromise
    expect(msg).toEqual({ type: 'output', data: 'Buffered output\r\n' })

    ws.close()
  })

  it('does not throw and keeps connection open on malformed JSON', async () => {
    const httpRes = await app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { cwd: '/tmp' },
    })
    const { id } = httpRes.json()

    const ws = await connectWs(`${baseUrl}/sessions/${id}/ws`)

    // Send malformed JSON
    ws.send('this is not valid JSON {{{')

    // Wait a bit — connection should remain open (no close event)
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(ws.readyState).toBe(WebSocket.OPEN)

    ws.close()
  })
})
