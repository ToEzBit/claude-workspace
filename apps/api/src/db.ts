import Database from 'better-sqlite3'
import fs from 'fs'
import path from 'path'

let _db: Database.Database | null = null

export function openDb(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('busy_timeout = 5000')
  db.pragma('foreign_keys = ON')
  initSchema(db)
  return db
}

export function getDb(): Database.Database {
  if (_db) return _db
  const dbPath = path.join(
    process.env.DATA_DIR ?? path.join(process.cwd(), 'apps/api'),
    'sessions.db'
  )
  _db = openDb(dbPath)
  return _db
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id              TEXT PRIMARY KEY,
      name            TEXT NOT NULL,
      cwd             TEXT NOT NULL,
      flags           TEXT NOT NULL DEFAULT '[]',
      status          TEXT NOT NULL DEFAULT 'closed',
      conversation_id TEXT,
      created_at      TEXT NOT NULL,
      last_active_at  TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS output_chunks (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      seq        INTEGER NOT NULL,
      data       TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chunks_session ON output_chunks(session_id, seq);
    CREATE TABLE IF NOT EXISTS config (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint   TEXT PRIMARY KEY,
      p256dh     TEXT NOT NULL,
      auth       TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)
}
