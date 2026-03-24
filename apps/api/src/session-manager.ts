import * as pty from 'node-pty'
import type { IPty } from 'node-pty'
import { randomUUID } from 'crypto'
import type { SessionInfo } from '@workspace/types'

const OUTPUT_BUFFER_MAX = 500

export interface SessionRecord {
  id: string
  pty: IPty
  cwd: string
  status: 'running' | 'closed'
  createdAt: string
  outputBuffer: string[]
}

export class SessionManager {
  private sessions = new Map<string, SessionRecord>()

  create(cwd: string): SessionRecord {
    const id = randomUUID()
    const ptyProcess = pty.spawn('claude', [], {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd,
      env: process.env as Record<string, string>,
    })

    const record: SessionRecord = {
      id,
      pty: ptyProcess,
      cwd,
      status: 'running',
      createdAt: new Date().toISOString(),
      outputBuffer: [],
    }

    // Ring buffer: accumulate PTY output for late-connecting WebSocket clients
    ptyProcess.onData((data) => {
      record.outputBuffer.push(data)
      if (record.outputBuffer.length > OUTPUT_BUFFER_MAX) {
        record.outputBuffer.shift()
      }
    })

    ptyProcess.onExit(() => {
      record.status = 'closed'
    })

    this.sessions.set(id, record)
    return record
  }

  get(id: string): SessionRecord | undefined {
    return this.sessions.get(id)
  }

  list(): SessionRecord[] {
    return Array.from(this.sessions.values())
  }

  kill(id: string): boolean {
    const record = this.sessions.get(id)
    if (!record) return false
    try {
      record.pty.kill('SIGTERM')
    } catch {
      try { record.pty.kill('SIGKILL') } catch { /* already dead */ }
    }
    record.status = 'closed'
    // Hard delete: remove from Map so GET /sessions returns [] after delete
    this.sessions.delete(id)
    return true
  }

  killAll(): void {
    // Snapshot keys before iterating — avoid mutating Map during for..of
    const ids = Array.from(this.sessions.keys())
    for (const id of ids) {
      this.kill(id)
    }
  }

  toInfo(record: SessionRecord): SessionInfo {
    return {
      id: record.id,
      cwd: record.cwd,
      status: record.status,
      createdAt: record.createdAt,
    }
  }
}
