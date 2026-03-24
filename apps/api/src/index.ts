import type { SessionInfo } from '@workspace/types'

console.log('API server placeholder — full implementation in Plan 02')

// Type check: ensure @workspace/types is importable
const _typeCheck: SessionInfo = {
  id: 'test',
  cwd: '/tmp',
  status: 'running',
  createdAt: new Date().toISOString(),
}
