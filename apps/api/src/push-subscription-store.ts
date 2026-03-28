import type Database from 'better-sqlite3'

export interface PushSubscriptionRow {
  endpoint: string
  p256dh: string
  auth: string
  created_at: string
}

export class PushSubscriptionStore {
  private upsertStmt: Database.Statement
  private deleteStmt: Database.Statement
  private loadAllStmt: Database.Statement
  private getConfigStmt: Database.Statement
  private setConfigStmt: Database.Statement

  constructor(private db: Database.Database) {
    this.upsertStmt = db.prepare(`
      INSERT INTO push_subscriptions (endpoint, p256dh, auth, created_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth
    `)
    this.deleteStmt = db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?')
    this.loadAllStmt = db.prepare('SELECT * FROM push_subscriptions')
    this.getConfigStmt = db.prepare('SELECT value FROM config WHERE key = ?')
    this.setConfigStmt = db.prepare('INSERT OR IGNORE INTO config (key, value) VALUES (?, ?)')
  }

  upsert(endpoint: string, p256dh: string, auth: string): void {
    this.upsertStmt.run(endpoint, p256dh, auth, new Date().toISOString())
  }

  deleteByEndpoint(endpoint: string): void {
    this.deleteStmt.run(endpoint)
  }

  loadAll(): PushSubscriptionRow[] {
    return this.loadAllStmt.all() as PushSubscriptionRow[]
  }

  getConfig(key: string): string | null {
    const row = this.getConfigStmt.get(key) as { value: string } | undefined
    return row?.value ?? null
  }

  setConfig(key: string, value: string): void {
    this.setConfigStmt.run(key, value)
  }
}
