/// <reference lib="webworker" />
// SDSB service worker. It keeps a copy of the app so it opens with no signal, shows
// the reminders the server sends, and opens the right screen when one is tapped.
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope

const files = self.__WB_MANIFEST

/* ------------------------------- opening the app ------------------------------- */

// With a connection the newest version always opens, exactly as without this file.
// The stored copy is only for when the network fails or takes over three seconds.
registerRoute(new NavigationRoute(async ({ request }) => {
  try {
    const fresh = await fetch(request, { signal: AbortSignal.timeout(3000) })
    if (fresh.ok) return fresh
  } catch {
    /* no connection: fall through to the stored copy */
  }
  return (await matchPrecache('/index.html')) ?? Response.error()
}))

precacheAndRoute(files)
cleanupOutdatedCaches()
clientsClaim()

// A new version replaces the stored one as soon as a page of that same version is open.
// An older page still on screen keeps its own files until then, so nothing breaks mid-use.
const version = new Set(files.map((file) => new URL(typeof file === 'string' ? file : file.url, self.location.origin).href))
self.addEventListener('message', (event) => {
  if (event.data?.type === 'PAGE_VERSION' && version.has(event.data.entry)) void self.skipWaiting()
})

/* ---------------------------------- reminders ---------------------------------- */

self.addEventListener('push', (event) => {
  let data: { title?: string; body?: string; tag?: string; url?: string } = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'SDSB', body: event.data ? event.data.text() : '' }
  }
  // A gym reminder carries the gym app's logo.
  const icon = data.url?.includes('#/body') ? '/brand/sdbt-light-192.png' : '/brand/icon-192.png'
  event.waitUntil(
    self.registration.showNotification(data.title || 'SDSB', {
      body: data.body || '',
      tag: data.tag,
      icon,
      badge: icon,
      data: { url: data.url || '/#/today' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/#/today', self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin) {
          await w.focus()
          return w.navigate(url)
        }
      }
      return self.clients.openWindow(url)
    })(),
  )
})
