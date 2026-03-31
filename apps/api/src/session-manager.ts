import * as pty from 'node-pty'
import type { IPty } from 'node-pty'
import { randomUUID } from 'crypto'
import type { SessionInfo, SessionStatus } from '@workspace/types'
import { SessionStore } from './session-store.js'
import type { SessionUpsertData } from './session-store.js'
import type { PushService } from './push-service.js'

const OUTPUT_BUFFER_MAX = 2000
const IDLE_DEBOUNCE_MS = 1500

/**
 * Returns true if the PTY data chunk contains at least one visible character.
 * Terminal initialization sequences (VT100/xterm escape codes emitted before any Claude
 * output) must NOT be treated as evidence that a conversation was established — otherwise
 * the "No conversation found" error detection in spawnResumeAttempt is defeated.
 */
function hasVisibleContent(data: string): boolean {
  return data
    // Strip CSI sequences per ECMA-48:
    //   ESC [ <param-bytes 0x30-0x3F>* <intermediate-bytes 0x20-0x2F>* <final-byte 0x40-0x7E>
    // This correctly handles private-extension params like ESC[>1u, ESC[<u, ESC[?25l, ESC[38;2;...m
    .replace(/\x1b\[[0-9:;<=>?]*[ -/]*[@-~]/g, '')
    // Strip OSC sequences: ESC ] ... BEL or ST
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    // Strip all remaining ESC + one char (SS2, SS3, DCS, etc.)
    .replace(/\x1b./g, '')
    // Strip C0/C1 control characters (including \r \n \t)
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim().length > 0
}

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

    // Pass the current conversationId as the resume target. spawnResumeAttempt will
    // attempt --resume and fall back to a fresh spawn if the target has no backing .jsonl.
    this.spawnResumeAttempt(record, record.conversationId ?? null)
    return record
  }

  // resumeConversationId: pass a UUID to attempt --resume, or null for a fresh spawn.
  private spawnResumeAttempt(record: SessionRecord, resumeConversationId: string | null): void {
    const newConversationId = randomUUID()

    let spawnArgs: string[]
    if (resumeConversationId) {
      spawnArgs = ['--resume', resumeConversationId, '--fork-session', '--session-id', newConversationId, ...record.flags]
    } else {
      // Fresh spawn — no --resume (either no prior conversation or prior resume failed)
      spawnArgs = ['--session-id', newConversationId, ...record.flags]
    }

    const ptyProcess = pty.spawn('claude', spawnArgs, {
      name: 'xterm-256color',
      cols: 80,
      rows: 24,
      cwd: record.cwd,
      env: process.env as Record<string, string>,
    })

    record.pty = ptyProcess
    record.conversationId = newConversationId
    record.outputBuffer = []
    record.lastActiveAt = new Date().toISOString()
    // Do NOT reset statusListeners — callers (e.g. sessions-ws.ts) may have registered
    // listeners that need to survive across fallback re-spawns. Each listener cleans itself
    // up via statusListeners.delete() when its WebSocket closes.
    // Transition to 'idle' via setStatus so existing listeners are notified (no-op if already idle).
    this.setStatus(record, 'idle')

    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let recentChunks = ''
    // Track whether Claude successfully established the session (produced valid output).
    let conversationEstablished = false
    // Track whether the --resume target was missing (triggers fresh-spawn fallback).
    let resumeTargetMissing = false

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
      // the --resume target has no backing conversation file (session was killed before
      // any exchange, or the .jsonl was deleted). Flag for fresh-spawn fallback in onExit.
      if (recentChunks.includes('No conversation found with session ID')) {
        resumeTargetMissing = true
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

      // Only mark established and transition to 'working' when actual visible content arrives.
      // Pure terminal init sequences (VT100 escape codes emitted before Claude output) must
      // not set conversationEstablished — otherwise the resumeTargetMissing fallback in
      // onExit is defeated because !conversationEstablished would be false.
      if (hasVisibleContent(data)) {
        conversationEstablished = true
        this.setStatus(record, 'working')
        if (idleTimer) clearTimeout(idleTimer)
        idleTimer = setTimeout(() => {
          if (record.status === 'working') this.setStatus(record, 'idle')
        }, IDLE_DEBOUNCE_MS)
      }
    })

    ptyProcess.onExit(() => {
      if (idleTimer) clearTimeout(idleTimer)

      if (!conversationEstablished) {
        this.store?.flushChunks(record.id, [...record.outputBuffer])

        if (resumeTargetMissing) {
          // The --resume target has no backing .jsonl (session never had an exchange, or file
          // was deleted). Fall back to a fresh spawn with no --resume so the user gets a
          // working session instead of being permanently stuck in the failure loop.
          // Clear the stale buffer before the fresh spawn resets it.
          this.spawnResumeAttempt(record, null)
          return
        }

        // Some other early exit (e.g. process crashed, bad flags). Mark closed and persist.
        this.setStatus(record, 'closed')
        this.upsertRecord(record)
        return
      }

      this.setStatus(record, 'closed')
      this.upsertRecord(record)
      this.store?.flushChunks(record.id, [...record.outputBuffer])
    })

    this.upsertRecord(record)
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
