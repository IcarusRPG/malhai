// Service worker do Malhaí (gerado no build a partir deste modelo).
// Guarda todos os arquivos do app na primeira visita; depois abre sem internet.
const VERSAO = 'malhai-__VERSAO__'
const ARQUIVOS = __ARQUIVOS__

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSAO).then((cache) => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c.startsWith('malhai-') && c !== VERSAO).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return
  // Páginas: sempre a página do app guardada (as rotas ficam no #).
  if (pedido.mode === 'navigate') {
    evento.respondWith(caches.match('./', { ignoreSearch: true }).then((r) => r ?? fetch(pedido)))
    return
  }
  evento.respondWith(caches.match(pedido, { ignoreSearch: true }).then((r) => r ?? fetch(pedido)))
})
