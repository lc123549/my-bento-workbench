// All offline URLs and cache names belong to this installation's scope.
const scope = new URL(self.registration.scope)
const shell = new URL('index.html', scope).href
const assets = new URL('assets/', scope).href
const prefix = `my-bento-workbench:${scope.href}:`
const version = `${prefix}v2`

async function precache() {
  const cache = await caches.open(version)
  const response = await fetch(shell, { cache: 'reload' })
  if (!response.ok) throw new Error('Unable to cache the workbench shell')
  const html = await response.clone().text()
  const builtFiles = [...html.matchAll(/(?:src|href)="([^\"]+)"/g)]
    .map(([, path]) => new URL(path, scope).href)
    .filter((url) => url.startsWith(assets))
  await cache.addAll([...new Set([
    ...builtFiles,
    ...['manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']
      .map((path) => new URL(path, scope).href),
  ])])
  await cache.put(shell, response)
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== version).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return

  if (request.mode === 'navigate') {
    // Prefer fresh HTML; the shell and its compiled assets remain available offline.
    event.respondWith((async () => {
      const cache = await caches.open(version)
      try {
        const response = await fetch(request)
        if (response.ok && (new URL(request.url).pathname === scope.pathname || new URL(request.url).pathname === new URL(shell).pathname)) {
          await cache.put(shell, response.clone()).catch(() => {})
        }
        return response
      } catch (error) {
        const cached = await cache.match(shell)
        if (cached) return cached
        throw error
      }
    })())
    return
  }

  // Only content-addressed Vite assets can use cache-first without serving stale updates.
  if (request.url.startsWith(assets)) {
    event.respondWith((async () => {
      const cache = await caches.open(version)
      const cached = await cache.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) await cache.put(request, response.clone()).catch(() => {})
      return response
    })())
  }
})
