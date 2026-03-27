'use client'

import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useInstallPrompt } from '@/hooks/useInstallPrompt'

export default function InstallButton() {
  const { canInstall, triggerInstall } = useInstallPrompt()

  if (!canInstall) return null

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={triggerInstall}
      className="text-[oklch(0.708_0_0)] border-[oklch(0.3_0_0)] gap-1.5 shrink-0"
    >
      <Download size={14} />
      Install
    </Button>
  )
}
