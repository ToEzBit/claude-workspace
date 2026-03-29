import type Database from 'better-sqlite3'

const CHUNK_CAP = 10_000

export interface SessionUpsertData {
  id: string
  name: string
  cwd: string
  flags: string           // JSON.stringify(string[])
  status: string
  conversationId: string | null
  createdAt: string
  lastActiveAt: string
}

export interface SessionRow {
  id: string
  name: string
  cwd: string
  flags: string           // JSON string — caller must JSON.parse
  status: string
  conversation_id: string | null
  created_at: string
  last_active_at: string
}

export class SessionStore {
  private upsertStmt: Database.Statement
  private deleteChunksStmt: Database.Statement
  private deleteSessionStmt: Database.Statement
  private insertChunkStmt: Database.Statement
  private pruneStmt: Database.Statement
  private loadAllStmt: Database.Statement
  private loadChunksStmt: Database.Statement
  private flushTransaction: Database.Transaction<(sessionId: string, chunks: string[]) => void>

  constructor(private db: Database.Database) {
    this.upsertStmt = db.prepare(`
      INSERT INTO sessions (id, name, cwd, flags, status, conversation_id, created_at, last_active_at)
      VALUES (@id, @name, @cwd, @flags, @status, @conversationId, @createdAt, @lastActiveAt)
      ON CONFLICT(id) DO UPDATE SET
        name           = excluded.name,
        status         = excluded.status,
        conversation_id = excluded.conversation_id,
        last_active_at = excluded.last_active_at
    `)
    this.deleteChunksStmt = db.prepare('DELETE FROM output_chunks WHERE session_id = ?')
    this.deleteSessionStmt = db.prepare('DELETE FROM sessions WHERE id = ?')
    this.insertChunkStmt  = db.prepare(
      'INSERT INTO output_chunks (session_id, seq, data) VALUES (?, ?, ?)'
    )
    this.pruneStmt = db.prepare(`
      DELETE FROM sessions
      WHERE id NOT IN (SELECT id FROM sessions ORDER BY created_at DESC LIMIT 100)
    `)
    this.loadAllStmt    = db.prepare('SELECT * FROM sessions ORDER BY created_at DESC')
    this.loadChunksStmt = db.prepare(
      'SELECT data FROM output_chunks WHERE session_id = ? ORDER BY seq ASC'
    )

    const deleteChunks = this.deleteChunksStmt
    const insertChunk  = this.insertChunkStmt
    this.flushTransaction = db.transaction((sessionId: string, chunks: string[]) => {
      deleteChunks.run(sessionId)
      const toFlush = chunks.length > CHUNK_CAP
        ? chunks.slice(chunks.length - CHUNK_CAP)
        : chunks
      toFlush.forEach((data, i) => insertChunk.run(sessionId, i, data))
    })
  }

  upsert(data: SessionUpsertData): void {
    this.upsertStmt.run(data)
  }

  delete(id: string): void {
    this.deleteChunksStmt.run(id)
    this.deleteSessionStmt.run(id)
  }

  flushChunks(sessionId: string, chunks: string[]): void {
    this.flushTransaction(sessionId, chunks)
  }

  loadAll(): SessionRow[] {
    return this.loadAllStmt.all() as SessionRow[]
  }

  loadChunks(sessionId: string): string[] {
    return (this.loadChunksStmt.all(sessionId) as { data: string }[]).map(r => r.data)
  }

  prune(): void {
    this.pruneStmt.run()
  }
}
