import { cacheNames, setCacheNameDetails } from 'workbox-core'
import { PrecacheController, PrecacheRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { CacheFirst } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { isStartPage, navigationDenylist, updateParam } from '../update-settings.js'

const build = import.meta.env.PWA_BUILD_ID
const shell = new URL(import.meta.env.QUASAR_PWA_FALLBACK_HTML, self.registration.scope)
const startupFile = new URL('pwa-update.json', self.registration.scope)
// Same prefix as the cacheId of the earlier GenerateSW builds, so their precache is found and cleaned up.
const prefix = 'upn-qr'
setCacheNameDetails({ prefix })
const precache = new PrecacheController()
precache.addToCacheList(self.__WB_MANIFEST)

function isCodeResponse (request, response) {
  if (!response?.ok) return false
  const type = response.headers.get('content-type')
  if (new URL(request.url).pathname.endsWith('.js')) return /(?:java|ecma)script/i.test(type)
  if (new URL(request.url).pathname.endsWith('.css')) return /^text\/css\b/i.test(type)
  return true
}

const assets = new CacheFirst({
  cacheName: prefix + '-assets',
  plugins: [
    {
      cacheWillUpdate: ({ request, response }) => isCodeResponse(request, response) ? response : null,
      cachedResponseWillBeUsed: ({ request, cachedResponse }) =>
        isCodeResponse(request, cachedResponse) ? cachedResponse : null
    },
    new ExpirationPlugin({ maxEntries: 300 })
  ]
})

async function prepareStartup (event) {
  const html = await precache.matchPrecache(shell.href)
  if (!(await html?.text())?.includes('pwa-release-' + build)) throw new Error('PWA shell deployment is incomplete')
  const startup = await (await precache.matchPrecache(startupFile.href)).json()
  if (startup.build !== build) throw new Error('PWA startup manifest deployment is incomplete')
  const { files } = startup
  const cache = await self.caches.open(assets.cacheName)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 120000)
  try {
    const results = await Promise.allSettled(files.map(async file => {
      const request = new Request(new URL(file, self.registration.scope), { signal: controller.signal })
      await Promise.all(assets.handleAll({ event, request }))
      if (!isCodeResponse(request, await cache.match(request))) throw new Error('Missing startup file: ' + file)
    }))
    const failure = results.find(result => result.status === 'rejected')
    if (failure) throw failure.reason
  } finally {
    clearTimeout(timeout)
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      await precache.install(event)
      if (import.meta.env.QUASAR_PROD) await prepareStartup(event)
      await self.skipWaiting()
    } catch (error) {
      // A partial upload can populate the revision keys with the wrong bytes. Retry from the network.
      const cache = await self.caches.open(cacheNames.precache)
      await Promise.all([shell, startupFile].map(url => {
        const key = precache.getCacheKeyForURL(url.href)
        if (key) return cache.delete(key)
      }))
      throw error
    }
  })())
})

// Tabs opened by the earlier GenerateSW builds run index.html from the precache and never update by themselves.
async function hasLegacyShell () {
  const currentKey = precache.getCacheKeyForURL(shell.href)
  for (const name of await self.caches.keys()) {
    if (name !== prefix + '-precache-v2-' + self.registration.scope) continue
    const cache = await self.caches.open(name)
    for (const request of await cache.keys()) {
      const url = new URL(request.url)
      if (url.origin !== shell.origin || url.pathname !== shell.pathname || request.url === currentKey) continue
      const html = await (await cache.match(request))?.text()
      if (html && !html.includes('pwa-release-')) return true
    }
  }
  return false
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const recover = import.meta.env.QUASAR_PROD && await hasLegacyShell().catch(() => false)
    await precache.activate(event)
    await self.clients.claim()
    if (!recover) return

    for (const client of await self.clients.matchAll({ type: 'window' })) {
      const url = new URL(client.url)
      if (client.frameType === 'nested' || !isStartPage(url) || url.searchParams.has(updateParam)) continue
      url.searchParams.set(updateParam, build)
      // The navigation may wait for activation to complete.
      void client.navigate(url.href).catch(() => {})
    }
  })())
})

self.addEventListener('message', event => {
  if (import.meta.env.QUASAR_PROD && event.data === 'pwa-build') event.source?.postMessage({ type: 'pwa-build', build })
})

registerRoute(
  ({ request, url, sameOrigin }) => sameOrigin && request.mode === 'navigate' &&
    !navigationDenylist.some(pattern => pattern.test(url.pathname + url.search)),
  async ({ request, url }) => {
    if (url.searchParams.get(updateParam) === build && isStartPage(url)) {
      const preparedShell = await precache.matchPrecache(shell.href)
      if (preparedShell) return preparedShell
    }
    try {
      return await fetch(request, { cache: 'no-store' })
    } catch (error) {
      const offlineShell = await precache.matchPrecache(shell.href)
      if (offlineShell) return offlineShell
      throw error
    }
  }
)
registerRoute(new PrecacheRoute(precache))
registerRoute(({ sameOrigin, url }) => sameOrigin && /\/assets\/.+\.(?:js|css|woff2?)$/.test(url.pathname), assets)
