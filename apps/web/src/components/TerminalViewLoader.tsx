'use client'

import dynamic from 'next/dynamic'

const TerminalView = dynamic(
  () => import('@/components/TerminalView'),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen bg-[#1a1a1a] flex items-center justify-center text-[#737373] text-sm">
        Loading terminal...
      </div>
    ),
  }
)

export default function TerminalViewLoader({ sessionId }: { sessionId: string }) {
  return <TerminalView sessionId={sessionId} />
}
