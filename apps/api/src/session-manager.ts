import * as pty from 'node-pty'
import type { IPty } from 'node-pty'
import { randomUUID } from 'crypto'
import type { SessionInfo, SessionStatus } from '@workspace/types'
import { SessionStore } from './session-store.js'
import type { SessionUpsertData } from './session-store.js'
import type { PushService } from './push-service.js'

const OUTPUT_BUFFER_MAX = 2000
const IDLE_DEBOUNCE_MS = 1500

export interface SessionRecord {
  id: string
  pty: IPty
  cwd: string
  name: string                                          // per D-15/D-16
  flags: string[]                                       // CLI flags used at creation time; preserved for reopen()
  conversationId?: string                               // Phase 7: Claude CLI session ID
  status: SessionStatus                                 // per D-07
  createdAt: string
  lastActiveAt: string                                  // per D-17
  outputBuffer: string[]
  statusListeners: Set<(status: SessionStatus) => void> // per D-09
}

export class SessionManager {
  private sessions = new Map<string, SessionRecord>()

  constructor(private store?: SessionStore, private pushService?: PushService) {}

  private upsertRecord(record: SessionRecord): void {
    if (!this.store) return
    const data: SessionUpsertData = {
      id: record.id,
      name: record.name,
      cwd: record.cwd,
      flags: JSON.stringify(record.flags),
      status: record.status,
      conversationId: record.conversationId ?? null,
      createdAt: record.createdAt,
      lastActiveAt: record.lastActiveAt,
    }
    this.store.upsert(data)
  }

  create(cwd: string, name?: string, flags?: string[]): SessionRecord {
    const id = randomUUID()
    const conversationId = randomUUID()
    const defaultName = cwd.split('/').filter(Boolean).pop() ?? cwd
    const spawnArgs = ['--session-id', conversationId, ...(flags ?? [])]
    const ptyProcess = pty.spawn('claude', spawnArgs, {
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
      name: name ?? defaultName,
      flags: flags ?? [],
      conversationId,
      status: 'idle',
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      outputBuffer: [],
      statusListeners: new Set(),
    }

    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let recentChunks = ''

    // Ring buffer + status state machine
    ptyProcess.onData((data) => {
      record.lastActiveAt = new Date().toISOString()
      record.outputBuffer.push(data)
      if (record.outputBuffer.length > OUTPUT_BUFFER_MAX) {
        record.outputBuffer.shift()
      }

      if (record.status === 'closed') return

      // Accumulate recent chunks for multi-chunk pattern matching (last 500 chars)
      recentChunks = (recentChunks + data).slice(-500)

      // Detect tool call approval prompt: ╭ + ❯ Yes in recent output
      if (recentChunks.includes('╭') && recentChunks.includes('❯ Yes')) {
        this.setStatus(record, 'waiting for input')
        if (idleTimer) clearTimeout(idleTimer)
        recentChunks = '' // Clear to avoid re-triggering on the same prompt
        return
      }

      // Transition to working on any data
      this.setStatus(record, 'working')
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        if (record.status === 'working') this.setStatus(record, 'idle')
      }, IDLE_DEBOUNCE_MS)
    })

    ptyProcess.onExit(() => {
      if (idleTimer) clearTimeout(idleTimer)
      this.setStatus(record, 'closed')
      this.upsertRecord(record)
      this.store?.flushChunks(record.id, [...record.outputBuffer])
    })

    this.sessions.set(id, record)
    this.upsertRecord(record)
    this.store?.prune()
    return record
  }

  get(id: string): SessionRecord | undefined {
    return this.sessions.get(id)
  }

  list(): SessionRecord[] {
    return Array.from(this.sessions.values())
  }

  setStatus(idOrRecord: SessionRecord | string, status: SessionStatus): void {
    const record = typeof idOrRecord === 'string' ? this.sessions.get(idOrRecord) : idOrRecord
    if (!record || record.status === status) return
    const previousStatus = record.status   // capture before overwrite
    record.status = status
    record.lastActiveAt = new Date().toISOString()
    record.statusListeners.forEach((fn) => fn(status))
    this.upsertRecord(record)
    // Fire push notification (Phase 9)
    this.pushService?.onStatusChange(
      { id: record.id, name: record.name, status: record.status },
      previousStatus,
      status,
    )
  }

  reopen(id: string): SessionRecord | null {
    const record = this.sessions.get(id)
    if (!record || record.status !== 'closed') return null

    const previousConversationId = record.conversationId
    const newConversationId = randomUUID()
    const spawnArgs = ['--resume', record.conversationId ?? '', '--fork-session', '--session-id', newConversationId, ...record.flags]
    const ptyProcess = pty.spawn('claude', spawnArgs, {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: record.cwd,
      env: process.env as Record<string, string>,
    })

    record.pty = ptyProcess
    record.conversationId = newConversationId
    record.status = 'idle'
    record.outputBuffer = []
    record.lastActiveAt = new Date().toISOString()
    record.statusListeners = new Set()

    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let recentChunks = ''
    // Track whether Claude successfully started (received non-error output).
    // If the process exits without establishing the conversation, we revert
    // conversationId so that the next reopen() can still resume the original session.
    let conversationEstablished = false

    ptyProcess.onData((data) => {
      record.lastActiveAt = new Date().toISOString()
      record.outputBuffer.push(data)
      if (record.outputBuffer.length > OUTPUT_BUFFER_MAX) {
        record.outputBuffer.shift()
      }

      if (record.status === 'closed') return

      // Accumulate recent chunks for multi-chunk pattern matching (last 500 chars)
      recentChunks = (recentChunks + data).slice(-500)

      // Detect Claude CLI fatal error: "No conversation found with session ID" means
      // the resume target doesn't exist — revert to the previous conversationId so
      // the next reopen attempt can retry with the same (or a valid) target.
      if (recentChunks.includes('No conversation found with session ID')) {
        record.conversationId = previousConversationId
        return
      }

      // Detect tool call approval prompt: ╭ + ❯ Yes in recent output
      if (recentChunks.includes('╭') && recentChunks.includes('❯ Yes')) {
        conversationEstablished = true
        this.setStatus(record, 'waiting for input')
        if (idleTimer) clearTimeout(idleTimer)
        recentChunks = '' // Clear to avoid re-triggering on the same prompt
        return
      }

      // Transition to working on any data
      conversationEstablished = true
      this.setStatus(record, 'working')
      if (idleTimer) clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        if (record.status === 'working') this.setStatus(record, 'idle')
      }, IDLE_DEBOUNCE_MS)
    })

    ptyProcess.onExit(() => {
      if (idleTimer) clearTimeout(idleTimer)
      // If Claude exited without ever establishing the conversation (e.g. the
      // --resume target did not exist), revert conversationId so that the next
      // reopen() attempt still targets the original valid conversation.
      if (!conversationEstablished) {
        record.conversationId = previousConversationId
      }
      this.setStatus(record, 'closed')
      this.upsertRecord(record)
      this.store?.flushChunks(record.id, [...record.outputBuffer])
    })

    this.upsertRecord(record)
    return record
  }

  remove(id: string): boolean {
    const record = this.sessions.get(id)
    if (!record) return false
    try { record.pty.kill('SIGTERM') } catch { /* already dead */ }
    this.sessions.delete(id)
    this.store?.delete(id)
    return true
  }

  kill(id: string): boolean {
    const record = this.sessions.get(id)
    if (!record) return false
    try {
      record.pty.kill('SIGTERM')
    } catch {
      try { record.pty.kill('SIGKILL') } catch { /* already dead */ }
    }
    this.setStatus(record, 'closed')
    this.store?.flushChunks(record.id, [...record.outputBuffer])
    this.store?.delete(record.id)
    this.sessions.delete(id)
    return true
  }

  flushAll(): void {
    for (const record of this.sessions.values()) {
      if (record.status !== 'closed') {
        this.store?.flushChunks(record.id, [...record.outputBuffer])
      }
    }
  }

  killAll(): void {
    this.flushAll() // Flush before hard-delete so history is not lost (Pitfall 5)
    // Snapshot keys before iterating — avoid mutating Map during for..of
    const ids = Array.from(this.sessions.keys())
    for (const id of ids) {
      const record = this.sessions.get(id)
      if (!record) continue
      try {
        record.pty.kill('SIGTERM')
      } catch {
        try { record.pty.kill('SIGKILL') } catch { /* already dead */ }
      }
      // Hard delete on shutdown
      this.sessions.delete(id)
    }
  }

  loadRecord(record: SessionRecord): void {
    this.sessions.set(record.id, record)
  }

  ensureOutputBuffer(id: string): void {
    const record = this.sessions.get(id)
    if (!record) return
    if (record.status === 'closed' && record.outputBuffer.length === 0 && this.store) {
      record.outputBuffer = this.store.loadChunks(id)
    }
  }

  updateName(id: string, name: string): boolean {
    const record = this.sessions.get(id)
    if (!record) return false
    record.name = name
    this.upsertRecord(record)
    return true
  }

  toInfo(record: SessionRecord): SessionInfo {
    return {
      id: record.id,
      name: record.name,
      cwd: record.cwd,
      status: record.status,
      createdAt: record.createdAt,
      lastActiveAt: record.lastActiveAt,
      conversationId: record.conversationId,
    }
  }
}
