# Phase 8: PWA Installability - Research

**Researched:** 2026-03-27
**Domain:** Progressive Web App (PWA) — Web App Manifest, Service Worker, Install UX, Icon Generation
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** `name` = "CC Workspace"
- **D-02:** `short_name` = "CC Workspace"
- **D-03:** `theme_color` = `#5ecfcf` (teal — matches existing primary `oklch(88.58% 0.147 187.3)`)
- **D-04:** `background_color` = `#09090b` (zinc-950 — matches dark background)
- **D-05:** `display` = `standalone`
- **D-06:** `start_url` = `/`
- **D-07:** Manual `public/sw.js` — no library (next-pwa/Serwist both conflict with Turbopack; offline caching is out of scope anyway)
- **D-08:** SW registration in `layout.tsx` inside a `useEffect` in a `'use client'` wrapper component
- **D-09:** SW scope = `/` (covers entire app)
- **D-10:** `skipWaiting()` on `activate` event — auto-update on deploy, no manual reload required (personal tool)
- **D-11:** SW content in this phase: install/activate lifecycle + push event handler stub (empty handler body, ready for Phase 9 to fill in)
- **D-12:** Claude generates terminal-themed icons (`>_` symbol) on dark background with teal accent
- **D-13:** Required sizes: 192×192 PNG and 512×512 PNG for manifest
- **D-14:** Maskable variant for both sizes (safe zone 80% — Android adaptive icons); `purpose: "maskable"` in manifest
- **D-15:** `apple-touch-icon` 180×180 PNG in `<head>` for iOS Safari (separate from manifest icons)
- **D-16:** Icons generated as inline SVG → rasterized to PNG via Canvas API in a Node script, or delivered as SVG with correct MIME type if browser support is sufficient; final format must be PNG to satisfy Lighthouse
- **D-17:** In-app Install button placed in the top-right header area of the dashboard
- **D-18:** Button shown only when `beforeinstallprompt` event fires; hidden after `appinstalled` event fires
- **D-19:** iOS Safari does not fire `beforeinstallprompt` — show a subtle banner/tooltip instead: "Tap Share → Add to Home Screen" detectable via `navigator.standalone === false && /iphone|ipad/i.test(navigator.userAgent)`
- **D-20:** iOS banner is dismissible and not shown again once app is in standalone mode

### Claude's Discretion
- Exact icon visual design (terminal `>_` theme confirmed; specific proportions, padding, colors within that theme)
- Node script vs alternative approach for PNG generation from SVG
- Exact placement and styling of Install button within the header
- iOS banner component design (toast vs inline banner)

### Deferred Ideas (OUT OF SCOPE)
- Offline caching / background sync — explicitly out of scope for v1.1, deferred to v1.2 (Serwist + Turbopack compatibility needed first)
- Per-notification-type push toggles — Phase 9 scope
- Push subscription management UI — Phase 9 scope
- Notification click → navigate to session — v1.2 backlog (PUSH-07)
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PWA-01 | App มี PWA manifest (name, icons 192+512, display: standalone) — ผ่าน browser installability check | `app/manifest.ts` using `MetadataRoute.Manifest` + `public/` PNG icons; Chrome requires manifest + icons to show install prompt |
| PWA-02 | Service worker ลงทะเบียนและ active อยู่ — จัดการ push events ได้ | Manual `public/sw.js` with install/activate/push stub; registered via `'use client'` component in `layout.tsx` using `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` |
| PWA-03 | User สามารถติดตั้ง app ไว้ที่ Home Screen ผ่าน Chrome/Safari/iOS ได้ | Chrome: `beforeinstallprompt` deferred prompt + Install button in SessionHeader; iOS: UA-detect banner with share instructions |
</phase_requirements>

---

## Summary

Phase 8 makes the "CC Workspace" app installable to the device home screen. The work has three pillars: (1) a valid Web App Manifest served by Next.js at `/manifest.webmanifest`, (2) a minimal service worker in `public/sw.js` that satisfies Chrome's installability check and provides a `push` event stub for Phase 9, and (3) in-app install UX — a `beforeinstallprompt`-driven button in `SessionHeader.tsx` for Chrome/Edge/Android, plus an iOS-specific banner using UA detection.

No third-party PWA library is needed. Next.js 16 App Router provides native manifest generation via `app/manifest.ts` and `MetadataRoute.Manifest`. The service worker is written by hand (32 lines maximum) because offline caching is explicitly out of scope and Serwist/next-pwa both require webpack, which conflicts with Turbopack. Icon generation uses `sharp` (Node.js image processing) to rasterize an SVG into 192×192, 512×512, and 180×180 PNGs as a one-off script.

**Primary recommendation:** Use `app/manifest.ts` for the manifest (auto-served at `/manifest.webmanifest` by Next.js), `public/sw.js` hand-written with install/activate/push stub, and a `useInstallPrompt` hook that captures `beforeinstallprompt` and exposes it to `SessionHeader.tsx`. For icons, write a `scripts/generate-icons.ts` that uses `sharp` to convert inline SVG to PNG at required sizes.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js (built-in) | 16.2.1 (already installed) | `app/manifest.ts` → `/manifest.webmanifest` | First-class manifest file convention in App Router; no configuration needed; served with correct `Content-Type: application/manifest+json` |
| Web APIs (built-in browser) | N/A | `navigator.serviceWorker.register()`, `beforeinstallprompt`, `appinstalled` | Standard platform APIs; no library adds value here |
| sharp | 0.34.5 (latest) | SVG → PNG rasterization for icon generation | Fast libvips-backed Node.js image processor; handles SVG input natively; resize + toFile in 3 lines; dev-only script dep |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^1.6.0 (already installed) | `Download` or `MonitorDown` icon for Install button | Already a project dependency — no new install needed |
| shadcn/ui Button | already installed | Install button component | Already a project dependency — consistent with existing UI |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `app/manifest.ts` (Next.js native) | `public/manifest.webmanifest` (static file) | Static file works but loses TypeScript type safety and hot-reload; use `app/manifest.ts` |
| `sharp` for icons | `canvas` npm package | `canvas` requires native node-gyp compilation (same complexity as sharp) but is heavier; sharp is already purpose-built for image resize pipelines |
| `sharp` for icons | `pwa-asset-generator` CLI | `pwa-asset-generator` does more automation but less controllable for custom SVG; overkill for 3 output files |
| Manual `public/sw.js` | Serwist / next-pwa | Both require webpack config — incompatible with Turbopack in Next.js 16; locked out per D-07 |

**Installation (new deps only):**
```bash
pnpm add -D sharp --filter @workspace/web
```
sharp is a devDependency — only used during the icon generation script, not at runtime.

---

## Architecture Patterns

### Recommended Project Structure (additions for this phase)
```
apps/web/
├── app/
│   └── manifest.ts          # Web App Manifest (auto-served at /manifest.webmanifest)
├── public/
│   ├── sw.js                # Service worker (manually written, minimal)
│   ├── icon-192x192.png     # Generated by scripts/generate-icons.ts
│   ├── icon-512x512.png     # Generated by scripts/generate-icons.ts
│   └── apple-touch-icon.png # 180×180, generated by scripts/generate-icons.ts
├── src/
│   ├── app/
│   │   └── layout.tsx       # Add <ServiceWorkerRegistrar /> + metadata (manifest link, theme-color, apple-touch-icon)
│   └── components/
│       ├── ServiceWorkerRegistrar.tsx  # 'use client' component — registers SW in useEffect
│       ├── InstallButton.tsx           # Captures beforeinstallprompt, renders button in SessionHeader
│       └── IOSInstallBanner.tsx        # iOS-specific "Add to Home Screen" banner
└── scripts/
    └── generate-icons.ts    # Node script: SVG → PNG at 192, 512, 180
```

### Pattern 1: Next.js App Router Manifest
**What:** `app/manifest.ts` exports a function returning `MetadataRoute.Manifest`. Next.js serves it at `/manifest.webmanifest` with the correct MIME type.
**When to use:** Always — this is the idiomatic Next.js 16 approach. No `<link rel="manifest">` tag needed in layout.tsx; Next.js injects it automatically.
**Example:**
```typescript
// Source: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CC Workspace',
    short_name: 'CC Workspace',
    description: 'Manage Claude Code CLI sessions from the browser',
    start_url: '/',
    display: 'standalone',
    background_color: '#09090b',
    theme_color: '#5ecfcf',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
```

### Pattern 2: Service Worker — Minimal with Push Stub
**What:** A hand-written `public/sw.js` that handles install/activate (with `skipWaiting`) and registers an empty `push` event listener stub.
**When to use:** When offline caching is NOT required but installability and push-readiness are. The `push` handler stub enables Phase 9 to fill in VAPID logic without re-registering the SW.
**Example:**
```javascript
// Source: https://nextjs.org/docs/app/guides/progressive-web-apps (adapted, minimal version)
// public/sw.js

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim())
})

// Push stub — Phase 9 will fill in notification display logic
self.addEventListener('push', (_event) => {
  // Phase 9: parse event.data.json() and call self.registration.showNotification()
})
```

**Key detail:** `self.skipWaiting()` in `install` (not `activate`) causes the SW to take control immediately without waiting for existing pages to close. Combined with `clients.claim()` in `activate`, the SW controls the page on the very first load after registration. This is the correct pattern for a personal tool where you want instant updates.

### Pattern 3: Service Worker Registration — 'use client' Component
**What:** A React component that is `'use client'`, calls `navigator.serviceWorker.register()` inside `useEffect`, and is mounted once in `layout.tsx`.
**When to use:** Always — service worker registration touches `navigator` (browser-only API) and must be guarded behind a client component with `useEffect` to avoid SSR errors.
**Example:**
```typescript
// Source: https://nextjs.org/docs/app/guides/progressive-web-apps
// apps/web/src/components/ServiceWorkerRegistrar.tsx
'use client'

import { useEffect } from 'react'

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch((err) => console.error('SW registration failed:', err))
    }
  }, [])

  return null
}
```

`updateViaCache: 'none'` forces the browser to bypass the HTTP cache when fetching the SW script on every page load — ensures updates are picked up immediately without stale-while-revalidate delays.

### Pattern 4: beforeinstallprompt Hook
**What:** Capture the `beforeinstallprompt` event in a React hook, defer it, and expose a `prompt()` trigger. Listen for `appinstalled` to hide the button post-install.
**When to use:** Whenever you want a custom in-app Install button instead of the browser's default install UI.
**Example:**
```typescript
// Source: https://web.dev/articles/customize-install + https://developer.mozilla.org/en-US/docs/Web/API/BeforeInstallPromptEvent
// apps/web/src/hooks/useInstallPrompt.ts
'use client'

import { useEffect, useState } from 'react'

// BeforeInstallPromptEvent is not in lib.dom.d.ts — must declare locally
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
  prompt(): Promise<void>
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState(false)

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setDeferredPrompt(null)
      setIsInstalled(true)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const triggerInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    setDeferredPrompt(null)
  }

  return { canInstall: !!deferredPrompt, isInstalled, triggerInstall }
}
```

### Pattern 5: iOS Detection for Banner
**What:** Detect iOS Safari in-browser (not installed) mode using `navigator.userAgent` and `window.matchMedia('(display-mode: standalone)')` or `navigator.standalone`.
**When to use:** Per D-19 — show "Tap Share → Add to Home Screen" only when: iOS device + not already in standalone mode.
**Example:**
```typescript
// Source: https://nextjs.org/docs/app/guides/progressive-web-apps
// Inside a useEffect (client-only)
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  || (navigator as { standalone?: boolean }).standalone === true

const showIOSBanner = isIOS && !isStandalone
```

**Note:** `navigator.standalone` is Apple-specific and not in standard TypeScript DOM types — cast as needed. `window.matchMedia('(display-mode: standalone)')` is the standards-based equivalent and works in both iOS Safari 16.4+ and Chrome.

### Pattern 6: Icon Generation Script
**What:** A Node.js script using `sharp` that rasterizes an inline SVG string to PNG at multiple sizes.
**When to use:** One-time run to produce `public/icon-192x192.png`, `public/icon-512x512.png`, and `public/apple-touch-icon.png`.
**Example:**
```typescript
// Source: https://sharp.pixelplumbing.com/ + https://coderrocketfuel.com/article/convert-svg-to-png-using-node-js-and-sharp
// scripts/generate-icons.ts
import sharp from 'sharp'
import path from 'path'

const SVG_CONTENT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#09090b"/>
  <!-- >_ terminal symbol in teal -->
  <text x="256" y="320" font-family="monospace" font-size="220"
        fill="#5ecfcf" text-anchor="middle">&gt;_</text>
</svg>`

const svgBuffer = Buffer.from(SVG_CONTENT)
const publicDir = path.resolve(process.cwd(), 'public')

async function generate() {
  await sharp(svgBuffer).resize(192, 192).png().toFile(`${publicDir}/icon-192x192.png`)
  await sharp(svgBuffer).resize(512, 512).png().toFile(`${publicDir}/icon-512x512.png`)
  await sharp(svgBuffer).resize(180, 180).png().toFile(`${publicDir}/apple-touch-icon.png`)
  console.log('Icons generated successfully')
}

generate().catch(console.error)
```

### Pattern 7: Metadata in layout.tsx
**What:** Add `apple-touch-icon` and `theme-color` to `<head>` via Next.js `metadata` export. The manifest link is injected automatically by Next.js when `app/manifest.ts` exists — do NOT add it manually.
**When to use:** Required for iOS Safari to find the apple-touch-icon.
**Example:**
```typescript
// apps/web/src/app/layout.tsx (additions)
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'CC Workspace',
  description: 'Manage Claude Code CLI sessions from the browser',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CC Workspace',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
}
// Source: https://nextjs.org/docs/app/api-reference/functions/generate-metadata
```

For `<link rel="apple-touch-icon">`, Next.js handles it when you place `apple-touch-icon.png` in `app/` (special file convention). Alternatively, add it manually in the layout's `<head>` section if placing it in `public/`.

### Anti-Patterns to Avoid
- **Adding `<link rel="manifest">` manually:** Next.js injects this automatically when `app/manifest.ts` exists. Adding it manually causes a duplicate link header warning.
- **Registering SW in a Server Component:** `navigator` does not exist in server context. The registration component must be `'use client'` with `useEffect`. The pattern in `TerminalViewLoader.tsx` is the model.
- **Using `self.skipWaiting()` in `activate` instead of `install`:** `skipWaiting` in `activate` is too late — the SW is already waiting. Call it in `install` to take effect immediately.
- **Serving `sw.js` with aggressive caching headers:** Cache-Control on the SW file causes browsers to serve stale worker versions. The `headers()` config in `next.config.ts` must set `Cache-Control: no-cache, no-store, must-revalidate` for `/sw.js`.
- **Adding offline caching to the SW:** Deferred to v1.2. Even an empty `fetch` handler that just calls `event.respondWith(fetch(event.request))` can cause unexpected request interception — do not add it.
- **Assuming `BeforeInstallPromptEvent` is in TypeScript DOM types:** It is not in `lib.dom.d.ts` as of TypeScript 5.x. Declare a local interface extending `Event` in the hook file.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Web App Manifest | Static `public/manifest.json` | `app/manifest.ts` with `MetadataRoute.Manifest` | Next.js serves it at correct URL with correct MIME type; TypeScript types; hot reload |
| Service worker library | Custom caching strategy | `public/sw.js` (manual, minimal) | No caching needed this phase; any library (Serwist/next-pwa) requires webpack config — Turbopack incompatibility |
| Icon rasterization | HTML Canvas in browser | `sharp` Node script | Sharp converts SVG to PNG without a browser; handles libvips-quality output in 3 lines; no headless Chrome needed |
| Install prompt management | Global window variable | `useInstallPrompt` hook | Hook encapsulates event lifecycle with proper cleanup; prevents event listener leaks across React strict mode double-effects |

**Key insight:** This entire phase requires zero new runtime npm dependencies for the web app. `sharp` is a devDependency used only in a one-time script. The SW, manifest, and install UX are all built with Web Platform APIs and existing project dependencies.

---

## Common Pitfalls

### Pitfall 1: SW Not Controlling First Load
**What goes wrong:** After first registration, the SW is `installed` but not yet `active` — existing pages are not claimed. DevTools shows SW as "waiting to activate."
**Why it happens:** Default SW lifecycle waits for all pages using the old SW to close before activating the new one.
**How to avoid:** Call `self.skipWaiting()` in the `install` handler AND `clients.claim()` in the `activate` handler. Both are required.
**Warning signs:** Chrome DevTools > Application > Service Workers shows "waiting" state after first registration.

### Pitfall 2: SW Served with Caching Headers
**What goes wrong:** After deploying a new `sw.js`, users continue running the old version for up to 24 hours.
**Why it happens:** Default HTTP caching applies to static files in `public/`. Browsers cache the SW script and check for updates only once every 24 hours unless `Cache-Control: no-cache` is set.
**How to avoid:** Add a `headers()` entry in `next.config.ts` for `/sw.js` with `Cache-Control: no-cache, no-store, must-revalidate`.
**Warning signs:** Deploying a new SW doesn't take effect for users without hard refresh.

### Pitfall 3: `beforeinstallprompt` Never Fires
**What goes wrong:** The Install button never appears because the event was not captured before the component mounted.
**Why it happens:** `beforeinstallprompt` fires very early in the page lifecycle (often before React hydration completes). If the event listener is attached too late, the event is missed.
**How to avoid:** Attach the listener in `useEffect` with empty deps `[]` — this runs immediately after first render, before any user interaction that could delay hydration. Also ensure the manifest and icons are valid before testing; Chrome will not fire the event if installability conditions are not met.
**Warning signs:** Install button never appears in Chrome even on a fresh incognito window.

### Pitfall 4: `app/manifest.ts` Not Served on First Load (Dev Mode Cache)
**What goes wrong:** During development, `app/manifest.ts` changes are not reflected until a hard reload.
**Why it happens:** Next.js caches route handlers by default. `manifest.ts` is a special route handler — it is cached unless it uses request-time APIs.
**How to avoid:** This is acceptable behavior for a static manifest. For dev iteration, use hard reload (Cmd+Shift+R). No action needed.

### Pitfall 5: iOS Safari Does Not Fire `beforeinstallprompt`
**What goes wrong:** Install button appears on Chrome/Edge but iOS Safari users get nothing.
**Why it happens:** `beforeinstallprompt` is a Chromium-only event. Safari has no equivalent API.
**How to avoid:** Per D-19 — implement separate iOS detection logic using `navigator.userAgent` + standalone mode check, and show a static instructional banner. Do NOT show the Chrome Install button on iOS.
**Warning signs:** Testing on iOS simulator or real device shows no install affordance.

### Pitfall 6: Maskable Icon Safe Zone Violation
**What goes wrong:** The `>_` icon gets clipped on Android adaptive icons (circle/squircle shapes).
**Why it happens:** Android applies a shape mask to maskable icons. Artwork outside the 80% safe zone is cropped.
**How to avoid:** Per D-14 — keep the `>_` symbol within the inner 80% diameter circle of the icon canvas. The background fill must cover 100% of the canvas (no transparency). Verify at https://maskable.app/ before shipping.
**Warning signs:** Icon looks fine on iOS but shows clipped corners on Android.

### Pitfall 7: `next dev` Does Not Support HTTPS by Default
**What goes wrong:** Service worker registration fails silently in local dev on `http://localhost`.
**Why it happens:** Browsers allow SW registration on `localhost` as an exception to the HTTPS requirement — so SW registration itself works. BUT: Chrome's installability prompt requires HTTPS (localhost is exempted). Safari on iOS requires HTTPS even for localhost testing.
**How to avoid:** For Chrome testing, `localhost` works fine. For iOS Safari testing, use `next dev --experimental-https` which uses mkcert to generate self-signed certs. Alternatively, deploy to Vercel/Netlify for real device testing.
**Warning signs:** SW registers on localhost but app is not installable on iOS Safari.

---

## Code Examples

Verified patterns from official sources:

### Service Worker — Complete Minimal Implementation
```javascript
// Source: https://nextjs.org/docs/app/guides/progressive-web-apps + MDN
// public/sw.js

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim())
})

// Push event stub — Phase 9 will implement notification display here
self.addEventListener('push', (_event) => {
  // TODO Phase 9: event.data.json() -> self.registration.showNotification()
})
```

### next.config.ts — SW Cache-Control Headers
```typescript
// Source: https://nextjs.org/docs/app/guides/progressive-web-apps
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
        ],
      },
    ]
  },
}

export default nextConfig
```

### layout.tsx — Adding ServiceWorkerRegistrar
```typescript
// apps/web/src/app/layout.tsx (final shape)
import type { Metadata } from 'next'
import './globals.css'
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar'

export const metadata: Metadata = {
  title: 'CC Workspace',
  description: 'Manage Claude Code CLI sessions from the browser',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CC Workspace',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="theme-color" content="#5ecfcf" />
      </head>
      <body className="bg-background text-foreground antialiased">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  )
}
```

**Note on metadata vs direct tags:** Next.js `metadata.appleWebApp` injects the iOS meta tags automatically. The `<link rel="apple-touch-icon">` still needs to be a direct `<head>` tag because `MetadataRoute` does not have a dedicated apple-touch-icon field — place it manually as shown, or use `app/apple-icon.png` file convention (Next.js auto-generates the link tag from that file).

### Icon Generation Script
```typescript
// Source: https://sharp.pixelplumbing.com/ (verified sharp 0.34.5)
// scripts/generate-icons.ts — run with: pnpm tsx scripts/generate-icons.ts
import sharp from 'sharp'
import { resolve } from 'path'

// Terminal >_ icon: dark background + teal symbol
// Artwork confined to 80% safe zone for maskable compliance
const makeSvg = (size: number) => {
  const fontSize = Math.round(size * 0.45)
  const y = Math.round(size * 0.62)
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <rect width="${size}" height="${size}" fill="#09090b"/>
  <text x="${size / 2}" y="${y}" font-family="monospace,Courier New"
        font-size="${fontSize}" font-weight="bold"
        fill="#5ecfcf" text-anchor="middle">&gt;_</text>
</svg>`)
}

const publicDir = resolve(process.cwd(), 'apps/web/public')

async function main() {
  for (const size of [192, 512]) {
    await sharp(makeSvg(size)).resize(size, size).png().toFile(
      `${publicDir}/icon-${size}x${size}.png`
    )
    console.log(`Generated icon-${size}x${size}.png`)
  }
  await sharp(makeSvg(180)).resize(180, 180).png().toFile(
    `${publicDir}/apple-touch-icon.png`
  )
  console.log('Generated apple-touch-icon.png')
}

main().catch(console.error)
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `next-pwa` / Serwist for all PWA features | Manual `public/sw.js` for installability-only | 2023+ (Turbopack era) | Libraries require webpack config; Turbopack projects must hand-write minimal SWs |
| Lighthouse PWA category score | Chrome installability DevTools panel | 2023 (Chrome 108+) | Lighthouse PWA category deprecated; use Chrome DevTools > Application > Manifest to validate |
| `beforeinstallprompt` required + fetch handler | Manifest alone triggers install prompt | Chrome 108 (mobile), 112 (desktop) | Simpler requirements — a valid manifest is the key requirement; SW still recommended for push |
| `xterm` npm package | `@xterm/xterm` scoped package | 2023 (v5.4.0) | Already accounted for in project; no action needed |
| `app/apple-icon.png` file convention | Works but generates `/apple-icon.png` URL | Current | Alternative to `public/apple-touch-icon.png`; either works — use `public/` for clarity |

**Deprecated/outdated:**
- `next-pwa` (shadowwalker): Abandoned; last commit 2023; uses webpack; not compatible with Turbopack
- Serwist with `@serwist/next`: Active project but requires webpack; deferred to v1.2 per REQUIREMENTS.md
- Lighthouse PWA audit: Deprecated in Chrome's Lighthouse; DevTools > Application tab is the current validation tool

---

## Open Questions

1. **`MetadataRoute.Manifest` `purpose` field TypeScript compatibility**
   - What we know: Community examples show `purpose: 'maskable'` working; the official Next.js docs show it in usage examples
   - What's unclear: Whether `MetadataRoute.Manifest` icons type definition in Next.js 16 accepts `purpose` as a string or as a union type — if the latter, the exact union members matter
   - Recommendation: Use `purpose: 'maskable'` as a string; if TypeScript complains, cast as `any` and leave a comment. The JSON output is what matters for the browser.

2. **`apple-touch-icon` via `app/apple-icon.png` vs `public/apple-touch-icon.png`**
   - What we know: Next.js has a file convention (`app/apple-icon.png`) that auto-generates the `<link>` tag; placing in `public/` requires a manual `<link>` tag in layout
   - What's unclear: Whether using `app/apple-icon.png` produces a URL with a content-hash suffix (e.g. `/apple-icon.png?abc123`) — iOS Safari may not handle query strings on icon URLs
   - Recommendation: Use `public/apple-touch-icon.png` with a manual `<link rel="apple-touch-icon" href="/apple-touch-icon.png">` in layout — predictable URL, no query string risk

3. **`next dev --experimental-https` interaction with Turbopack**
   - What we know: `--experimental-https` is supported in Next.js 13.5+; project currently uses `next dev --turbopack`
   - What's unclear: Whether both flags can be combined (`next dev --turbopack --experimental-https`) in Next.js 16
   - Recommendation: Keep `next dev --turbopack` as the default dev script. Testers who need iOS testing can add `--experimental-https` manually. Document in phase verification steps.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.1 |
| Config file | `apps/web/vitest.config.ts` |
| Quick run command | `pnpm --filter @workspace/web test` |
| Full suite command | `pnpm --filter @workspace/web test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| PWA-01 | `app/manifest.ts` returns correct name, icons, display, colors | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| PWA-02 | `ServiceWorkerRegistrar` calls `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| PWA-02 | SW registration is skipped when `'serviceWorker' not in navigator` | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| PWA-03 | `useInstallPrompt` hook captures `beforeinstallprompt`, exposes `canInstall=true`, calls `prompt()` on `triggerInstall()` | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| PWA-03 | `useInstallPrompt` sets `isInstalled=true` and `canInstall=false` on `appinstalled` event | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| PWA-03 | iOS banner shows when `isIOS && !isStandalone`; hides when `isStandalone` | unit | `pnpm --filter @workspace/web test -- --reporter=verbose` | ❌ Wave 0 |
| PWA-01–03 | Chrome install prompt appears, Safari standalone mode, Lighthouse/DevTools validation | manual smoke | N/A — manual browser testing | N/A |

### Sampling Rate
- **Per task commit:** `pnpm --filter @workspace/web test`
- **Per wave merge:** `pnpm --filter @workspace/web test`
- **Phase gate:** Full suite green + manual browser verification before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `apps/web/src/__tests__/manifest.test.ts` — unit test for `app/manifest.ts` output shape (PWA-01)
- [ ] `apps/web/src/__tests__/ServiceWorkerRegistrar.test.tsx` — mock `navigator.serviceWorker`, assert `register()` called with correct args (PWA-02)
- [ ] `apps/web/src/__tests__/useInstallPrompt.test.ts` — dispatch `beforeinstallprompt` and `appinstalled` events via jsdom, assert hook state transitions (PWA-03)
- [ ] `apps/web/src/__tests__/IOSInstallBanner.test.tsx` — mock `navigator.userAgent` and `window.matchMedia`, assert render conditions (PWA-03)

---

## Sources

### Primary (HIGH confidence)
- [Next.js PWA Guide](https://nextjs.org/docs/app/guides/progressive-web-apps) — official docs, version 16.2.1, updated 2026-03-25; manifest pattern, SW registration pattern, iOS detection pattern
- [Next.js manifest.json API Reference](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/manifest) — official docs, version 16.2.1, updated 2026-03-25; MetadataRoute.Manifest type, manifest file convention
- [MDN: beforeinstallprompt](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event) — Web standard reference; event lifecycle, deferredPrompt pattern
- [web.dev: Customize Install](https://web.dev/articles/customize-install) — Google official; beforeinstallprompt deferral and trigger pattern
- [sharp npm](https://www.npmjs.com/package/sharp) — npm registry; version 0.34.5 (published 2026-01-02); SVG to PNG API
- [Chrome: Updated Install Criteria](https://developer.chrome.com/blog/update-install-criteria) — official Chrome blog; SW fetch handler no longer required (Chrome 108/112); manifest is primary requirement

### Secondary (MEDIUM confidence)
- [Lighthouse PWA: installable-manifest](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest) — Chrome official docs; manifest field requirements; notes Lighthouse PWA category deprecated
- [web.dev: Service Worker Lifecycle](https://web.dev/articles/service-worker-lifecycle) — Google official; skipWaiting + clients.claim() pattern explained
- [TypeScript BeforeInstallPromptEvent](https://www.xjavascript.com/blog/beforeinstallprompt-typescript/) — community; confirmed BeforeInstallPromptEvent not in lib.dom.d.ts; local interface declaration needed

### Tertiary (LOW confidence)
- [PWA Web Almanac 2025](https://almanac.httparchive.org/en/2025/pwa) — HTTP Archive data; skipWaiting usage 68% desktop; real-world adoption patterns

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — verified against Next.js 16.2.1 official docs (updated 2026-03-25) and sharp npm registry
- Architecture: HIGH — Next.js manifest file convention verified; SW patterns verified against MDN and web.dev
- Pitfalls: HIGH — SW caching, skipWaiting mechanics, beforeinstallprompt timing verified against official sources
- iOS behavior: MEDIUM — UA detection pattern verified in Next.js official example; iOS standalone behavior is well-documented but real device testing always recommended

**Research date:** 2026-03-27
**Valid until:** 2026-04-27 (PWA standards stable; Next.js minor updates unlikely to affect manifest API)
