export type SessionStatus = 'idle' | 'working' | 'waiting for input' | 'closed'

// Session info returned by REST API
export interface SessionInfo {
  id: string
  name: string           // per D-15/D-16; default = last cwd segment
  cwd: string
  status: SessionStatus  // per D-07; replaces 'running' | 'closed'
  createdAt: string      // ISO8601
  lastActiveAt: string   // per D-17; ISO8601
  conversationId?: string // Phase 7: Claude CLI session ID for --resume on reopen
}

// Server -> Client WebSocket messages
export type ServerMessage =
  | { type: 'output'; data: string }
  | { type: 'status'; status: SessionStatus }  // per D-09

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'input'; data: string }
  | { type: 'resize'; cols: number; rows: number }

// Error response shape (per D-11)
export interface ApiError {
  error: string
  code: string
}
