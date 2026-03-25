'use client'

import dynamic from 'next/dynamic'

const HistoryTerminal = dynamic(() => import('./HistoryTerminal'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-50 bg-[oklch(0.145_0_0)] flex items-center justify-center">
      <p className="text-sm text-[oklch(0.708_0_0)]">Loading history...</p>
    </div>
  ),
})

interface HistoryTerminalLoaderProps {
  sessionId: string
  sessionName: string
  onClose: () => void
}

export default function HistoryTerminalLoader(props: HistoryTerminalLoaderProps) {
  return <HistoryTerminal {...props} />
}
