// Service worker do Malhaí (gerado no build a partir deste modelo).
// Guarda todos os arquivos do app na primeira visita; depois abre sem internet.
const VERSAO = 'malhai-__VERSAO__'
const ARQUIVOS = __ARQUIVOS__
// Vídeos dos exercícios: cache à parte, que não some quando o app atualiza.
const VIDEOS = 'malhai-videos'

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSAO).then((cache) => cache.addAll(ARQUIVOS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c.startsWith('malhai-') && c !== VERSAO && c !== VIDEOS).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  )
})

// O app avisa quais vídeos guardar: os do treino e os dos exercícios abertos. Os outros saem.
self.addEventListener('message', (evento) => {
  const dados = evento.data
  if (!dados || dados.tipo !== 'videos' || !Array.isArray(dados.urls)) return
  const querer = new Set(dados.urls.map((u) => new URL(u, self.registration.scope).href))
  evento.waitUntil(caches.open(VIDEOS).then(async (cache) => {
    for (const pedido of await cache.keys()) if (!querer.has(pedido.url)) await cache.delete(pedido)
    for (const url of querer) {
      if (await cache.match(url)) continue
      try {
        const r = await fetch(url)
        if (r.ok) await cache.put(url, r)
      } catch { /* sem internet agora: tenta de novo na próxima vez */ }
    }
  }))
})

/** Responde um pedido de vídeo pelo cache, inclusive pedidos de um trecho (Range), que o Safari faz. */
async function video(pedido) {
  const cache = await caches.open(VIDEOS)
  const guardado = await cache.match(pedido.url)
  if (!guardado) return fetch(pedido)
  const faixa = pedido.headers.get('range')
  if (!faixa) return guardado
  const corpo = await guardado.blob()
  const [, ini, fim] = /bytes=(\d*)-(\d*)/.exec(faixa) ?? []
  const a = ini ? Number(ini) : 0
  const b = fim ? Math.min(Number(fim), corpo.size - 1) : corpo.size - 1
  return new Response(corpo.slice(a, b + 1), {
    status: 206,
    headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${a}-${b}/${corpo.size}`, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' },
  })
}

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request
  if (pedido.method !== 'GET' || new URL(pedido.url).origin !== self.location.origin) return
  if (new URL(pedido.url).pathname.endsWith('.mp4')) {
    evento.respondWith(video(pedido))
    return
  }
  // Páginas: sempre a página do app guardada (as rotas ficam no #).
  if (pedido.mode === 'navigate') {
    evento.respondWith(caches.match('./', { ignoreSearch: true }).then((r) => r ?? fetch(pedido)))
    return
  }
  evento.respondWith(caches.match(pedido, { ignoreSearch: true }).then((r) => r ?? fetch(pedido)))
})
