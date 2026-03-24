// Session info returned by REST API
export interface SessionInfo {
  id: string
  cwd: string
  status: 'running' | 'closed'
  createdAt: string // ISO8601
}

// Server -> Client WebSocket messages
export type ServerMessage =
  | { type: 'output'; data: string }

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number }

// Error response shape (per D-11)
export interface ApiError {
  error: string
  code: string
}
