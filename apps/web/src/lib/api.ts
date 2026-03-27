import type { SessionInfo } from '@workspace/types'

function getApiUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:3001'
  return `${window.location.protocol}//${window.location.hostname}:3001`
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || getApiUrl()

export async function listSessions(): Promise<SessionInfo[]> {
  const res = await fetch(`${API_URL}/sessions`)
  if (!res.ok) throw new Error(`Failed to list sessions: ${res.status}`)
  return res.json()
}

export async function createSession(cwd: string, name?: string, flags?: string[]): Promise<SessionInfo> {
  const res = await fetch(`${API_URL}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd, ...(name ? { name } : {}), ...(flags?.length ? { flags } : {}) }),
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

export async function deleteSession(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/sessions/${id}?purge=true`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to delete session: ${res.status}`)
  }
}

export async function updateSessionName(id: string, name: string): Promise<SessionInfo> {
  const res = await fetch(`${API_URL}/sessions/${id}/name`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!res.ok) throw new Error(`Failed to update session name: ${res.status}`)
  return res.json()
}

export async function reopenSession(id: string): Promise<SessionInfo> {
  const res = await fetch(`${API_URL}/sessions/${id}/reopen`, { method: 'POST' })
  if (!res.ok) throw new Error(`Failed to reopen session: ${res.status}`)
  return res.json()
}

export async function getSessionOutput(id: string): Promise<string[]> {
  const res = await fetch(`${API_URL}/sessions/${id}/output`)
  if (!res.ok) throw new Error(`Failed to get session output: ${res.status}`)
  return res.json()
}
