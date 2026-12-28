// app/sw.js
// Precachea las librerías del importmap (CDN) y el código propio para que,
// después de la primera visita, el juego cargue sin red (o con red caída
// hacia esm.sh/unpkg/jsdelivr, que es la dependencia externa más frágil de
// una app buildless). Estrategia cache-first: se sirve de caché si existe,
// y se refresca en segundo plano solo cuando cambia CACHE_NAME.
//
// 'komikan-dev' es el valor para desarrollo local (dev.sh). En deploy
// estático (Cloudflare Pages/Netlify), el build command corre
// scripts/stamp-sw-cache.sh, que reemplaza este literal por el commit hash
// del deploy — así cada deploy invalida la caché anterior automáticamente,
// sin tener que acordarse de subir un número a mano.
const CACHE_NAME = 'komikan-dev'

const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/src/main.js',
  '/src/theme.js',
  '/src/engine/ai.js',
  '/src/engine/graph.js',
  '/src/engine/komikan.js',
  '/src/engine/moves.js',
  '/src/renderer/Board.js',
  '/src/sync/config.js',
  '/src/sync/room.js',
  '/src/sync/transports/shared.js',
  '/src/sync/transports/trystero.js',
  '/src/sync/transports/webrtc.js',
  '/src/ui/About.js',
  '/src/ui/App.js',
  '/src/ui/Game.js',
  '/src/ui/Lobby.js',
  '/src/ui/RoomQr.js',
  '/src/ui/RoomShare.js',
  '/src/ui/Timer.js',
]

// Debe coincidir con las URLs del <script type="importmap"> y los <link>/
// <script> de CDN en index.html.
const CDN_URLS = [
  'https://esm.sh/preact@11.3.0',
  'https://esm.sh/preact@11.3.0/hooks',
  'https://esm.sh/preact@11.3.0/jsx-runtime',
  'https://esm.sh/htm@3.1.1/preact?deps=preact@11.3.0',
  'https://esm.sh/yjs@13.6.33',
  'https://esm.sh/y-webrtc@10.3.0?deps=yjs@13.6.33',
  'https://esm.sh/qrcode-generator@2.0.4',
  'https://esm.sh/canvas-confetti@1.9.4',
  'https://esm.sh/@trystero-p2p/torrent@0.27.0',
  'https://esm.sh/@trystero-p2p/nostr@0.27.0',
  'https://esm.sh/@trystero-p2p/mqtt@0.27.0',
  'https://cdn.jsdelivr.net/npm/@unocss/runtime@66.15.0/uno.global.js',
  'https://unpkg.com/@phosphor-icons/web@2.1.2/src/bold/style.css',
  'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap',
]

const CDN_HOSTS = new Set(
  CDN_URLS.map(u => new URL(u).hostname).concat(['fonts.gstatic.com'])
)

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      // Uno por uno (no cache.addAll): un solo recurso caído (ej. una fuente
      // externa bloqueada) no debe abortar el precacheo de todo lo demás.
      await Promise.allSettled(
        [...APP_SHELL, ...CDN_URLS].map(async url => {
          const response = await fetch(url, { mode: 'cors' })
          if (response.ok) await cache.put(url, response)
        })
      )
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter(n => n !== CACHE_NAME).map(n => caches.delete(n))
      )
      await self.clients.claim()
    })()
  )
})

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

// El código propio no es inmutable como las URLs de CDN (pineadas por
// versión): cache-first serviría para siempre el bundle viejo apenas quedó
// una vez en caché, ignorando cualquier cambio nuevo (deploy nuevo con el
// mismo CACHE_NAME sin re-stampear, o directamente durante desarrollo local
// con dev.sh). Network-first prioriza lo último servido por la red y solo
// cae a caché si no hay red.
async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(request, response.clone())
    return response
  } catch (err) {
    const cached = await cache.match(request)
    if (cached) return cached
    throw err
  }
}

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const isSameOrigin = url.origin === self.location.origin
  const isCdn = CDN_HOSTS.has(url.hostname)
  if (!isSameOrigin && !isCdn) return

  event.respondWith(isCdn ? cacheFirst(request) : networkFirst(request))
})
