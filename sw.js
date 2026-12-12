const scope = new URL(self.registration.scope)
const prefix = 'bim-english-coach:' + scope.pathname + ':'
const cacheName = prefix + '13747f16b9be9576'
const assets = ["icon-192.png","icon-512.png","index.html","lessons.json","manifest.webmanifest","master-prompt.md","src/app/main.mjs","src/components/dom.mjs","src/domain/contracts.mjs","src/domain/learning.mjs","src/domain/state.mjs","src/domain/workplace.mjs","src/features/account.mjs","src/features/library.mjs","src/features/settings.mjs","src/features/study.mjs","src/providers/bridge.mjs","src/storage/cloud.mjs","src/storage/database.mjs","src/storage/signature.mjs","style.css","workplace-guide.html"]
const allow = new Set(assets.map(path => new URL(path, scope).href))
const shell = new URL('index.html', scope).href

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets.map(path => new Request(new URL(path, scope), { cache: 'reload' })))))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== scope.origin) return
  const navigation = request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL(shell).pathname)
  const asset = navigation ? shell : url.href
  if (!allow.has(asset)) return
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(asset)) ?? fetch(request)))
})
