import type { SessionInfo } from '@workspace/types'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

export async function createSession(cwd: string): Promise<SessionInfo> {
  const res = await fetch(`${API_URL}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd }),
  })
  if (!res.ok) {
    throw new Error(`Failed to create session: ${res.status}`)
  }
  return res.json()
}

export async function getSession(id: string): Promise<SessionInfo | null> {
  const res = await fetch(`${API_URL}/sessions/${id}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Failed to get session: ${res.status}`)
  return res.json()
}

export async function killSession(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/sessions/${id}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to kill session: ${res.status}`)
  }
}
