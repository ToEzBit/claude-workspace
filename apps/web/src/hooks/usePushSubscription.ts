'use client'

import { useState, useEffect, useCallback } from 'react'
import { fetchVapidPublicKey, subscribePush, unsubscribePush } from '@/lib/api'

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const buffer = new ArrayBuffer(rawData.length)
  const view = new Uint8Array(buffer)
  for (let i = 0; i < rawData.length; i++) {
    view[i] = rawData.charCodeAt(i)
  }
  return view
}

type PermissionState = 'default' | 'granted' | 'denied'

interface PushSubscriptionState {
  isSubscribed: boolean
  permissionState: PermissionState
  isLoading: boolean
  subscribe: () => Promise<void>
  unsubscribe: () => Promise<void>
}

export function usePushSubscription(): PushSubscriptionState {
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [permissionState, setPermissionState] = useState<PermissionState>('default')
  const [isLoading, setIsLoading] = useState(false)

  // Check permission state and existing subscription on mount
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    setPermissionState(Notification.permission as PermissionState)

    // Check if already subscribed
    navigator.serviceWorker?.ready.then((reg) => {
      reg.pushManager.getSubscription().then((sub) => {
        setIsSubscribed(!!sub)
      })
    })
  }, [])

  const subscribe = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    setIsLoading(true)
    try {
      // D-03: requestPermission called directly in user gesture handler
      const permission = await Notification.requestPermission()
      setPermissionState(permission as PermissionState)

      if (permission !== 'granted') {
        setIsSubscribed(false)
        return  // D-04: no nag if denied/dismissed
      }

      const vapidPublicKey = await fetchVapidPublicKey()
      const reg = await navigator.serviceWorker.ready
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,  // Pitfall 3: required by Chrome/Edge
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      })

      await subscribePush(subscription.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } })
      setIsSubscribed(true)
    } catch (err) {
      console.error('Push subscription failed:', err)
      setIsSubscribed(false)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const unsubscribe = useCallback(async () => {
    setIsLoading(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const subscription = await reg.pushManager.getSubscription()
      if (subscription) {
        await unsubscribePush(subscription.endpoint)
        await subscription.unsubscribe()
      }
      setIsSubscribed(false)
    } catch (err) {
      console.error('Push unsubscribe failed:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  return { isSubscribed, permissionState, isLoading, subscribe, unsubscribe }
}
