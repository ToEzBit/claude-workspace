'use client'

import { useState, useEffect } from 'react'
import { usePushSubscription } from '@/hooks/usePushSubscription'

export default function PushToggle() {
  const [mounted, setMounted] = useState(false)
  const { isSubscribed, permissionState, isLoading, subscribe, unsubscribe } = usePushSubscription()

  useEffect(() => {
    setMounted(true)
  }, [])

  // Return null until mounted to avoid SSR/client hydration mismatch.
  // Also hide if browser doesn't support notifications.
  if (!mounted || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return null
  }

  const isBlocked = permissionState === 'denied'
  const isOn = isSubscribed && !isBlocked

  const handleToggle = async () => {
    if (isLoading) return
    if (isOn) {
      await unsubscribe()
    } else {
      // D-03: requestPermission is called inside subscribe(), which is inside onClick
      await subscribe()
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-[oklch(0.708_0_0)]">
        Notifications{isBlocked ? ' (blocked)' : ''}
      </span>
      <button
        role="switch"
        aria-checked={isOn}
        aria-disabled={isBlocked}
        onClick={handleToggle}
        disabled={isBlocked || isLoading}
        className={`
          relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full
          transition-colors duration-200
          ${isBlocked ? 'opacity-50 cursor-not-allowed' : ''}
          ${isOn ? 'bg-[oklch(88.58%_0.147_187.3)]' : 'bg-[oklch(0.269_0_0)]'}
        `}
      >
        <span
          className={`
            pointer-events-none inline-block h-4 w-4 transform rounded-full shadow-sm
            transition-transform duration-200
            ${isOn ? 'translate-x-4 bg-[oklch(0.205_0_0)]' : 'translate-x-0.5 bg-white'}
          `}
        />
      </button>
    </div>
  )
}
