// Jogo sem internet: com rede, tudo vem do site; sem ela, da cópia que o botão
// Baixar guardou (src/game/offline.js). Só usa cópia completa, que tem a lista.
const PREFIX = 'pokearena-offline-', LIST = 'arquivos.json';
const NAV_WAIT = 5000; // rede travada não pode prender a abertura

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function saved(url) {
  const at = new URL(url);
  at.search = at.hash = '';
  if (at.pathname.endsWith('/')) at.pathname += 'index.html';
  for (const name of (await caches.keys()).filter((k) => k.startsWith(PREFIX)).reverse()) {
    const cache = await caches.open(name);
    if (await cache.match(new URL(LIST, self.registration.scope))) { const hit = await cache.match(at.href); if (hit) return hit; }
  }
  return null;
}

// a música é pedida em pedaços
async function slice(res, range) {
  const m = /bytes=(\d+)-(\d*)/.exec(range || '');
  if (!m) return res;
  const blob = await res.blob(), from = Number(m[1]), to = Math.min(m[2] ? Number(m[2]) : blob.size - 1, blob.size - 1);
  if (from >= blob.size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  return new Response(blob.slice(from, to + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type') || '', 'Content-Range': `bytes ${from}-${to}/${blob.size}`, 'Content-Length': `${to - from + 1}`, 'Accept-Ranges': 'bytes' } });
}

async function answer(req) {
  const range = req.headers.get('range'), local = async () => { const hit = await saved(req.url); return hit && slice(hit, range); };
  if (!self.navigator.onLine) { const hit = await local(); if (hit) return hit; }
  try {
    const net = fetch(req), res = await (req.mode === 'navigate' ? Promise.race([net, new Promise((_, no) => setTimeout(no, NAV_WAIT))]) : net);
    return res.ok ? res : (await local()) || res;
  } catch {
    // sem cópia, espera a rede até o fim
    return (await local()) || (req.mode === 'navigate' ? fetch(req) : Response.error());
  }
}

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope) || req.url.endsWith(LIST)) return;
  e.respondWith(answer(req));
});
