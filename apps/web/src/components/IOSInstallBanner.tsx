'use client'

import { useEffect, useState } from 'react'
import { X, Share } from 'lucide-react'

export default function IOSInstallBanner() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true

    if (isIOS && !isStandalone) {
      // Check if user previously dismissed the banner
      const dismissed = localStorage.getItem('ios-install-banner-dismissed')
      if (!dismissed) {
        setShow(true)
      }
    }
  }, [])

  if (!show) return null

  const handleDismiss = () => {
    setShow(false)
    localStorage.setItem('ios-install-banner-dismissed', '1')
  }

  return (
    <div className="mx-4 sm:mx-6 lg:mx-8 mb-4 rounded-lg border border-[oklch(0.3_0_0)] bg-[#262626] px-4 py-3 flex items-center gap-3">
      <Share size={16} className="text-[#5ecfcf] shrink-0" />
      <p className="text-sm text-[oklch(0.708_0_0)] flex-1">
        Install this app: tap{' '}
        <span className="font-semibold text-[#d4d4d4]">Share</span> then{' '}
        <span className="font-semibold text-[#d4d4d4]">Add to Home Screen</span>
      </p>
      <button
        onClick={handleDismiss}
        className="shrink-0 p-1 text-[oklch(0.708_0_0)] hover:text-[#d4d4d4] transition-colors"
        aria-label="Dismiss install banner"
      >
        <X size={14} />
      </button>
    </div>
  )
}
