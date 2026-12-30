// Botão Baixar: guarda o jogo inteiro no navegador e o instala como aplicativo.
// A lista dos arquivos sai da montagem (vite.config.js); quem responde sem
// internet é public/sw.js.
const PREFIX = 'pokearena-offline-';
const BASE = new URL(import.meta.env.BASE_URL, location.href);
const LIST = new URL('arquivos.json', BASE).href;
const LANES = 6;

// no aplicativo portátil o jogo já está no PC; no desenvolvimento não há lista
export const canDownload = import.meta.env.PROD && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator && 'caches' in window;

let installer = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });

// cópia completa mais recente: { name, list }
async function copy() {
  for (const name of (await caches.keys()).filter((k) => k.startsWith(PREFIX)).reverse()) {
    const hit = await (await caches.open(name)).match(LIST);
    if (hit) return { name, list: await hit.json() };
  }
  return null;
}

// a janela de instalar só abre logo depois de um clique
export async function install() {
  const ask = installer;
  installer = null;
  if (!ask) return false;
  await ask.prompt();
  return true;
}

export async function download(onProgress = () => {}) {
  const res = await fetch(LIST, { cache: 'no-store' });
  if (!res.ok) throw new Error('sem lista');
  const list = await res.json(), old = await copy(), name = PREFIX + list.v;
  await navigator.serviceWorker.register(new URL('sw.js', BASE), { scope: BASE.pathname });
  if (old?.name !== name) {
    const cache = await caches.open(name), before = old && await caches.open(old.name);
    const same = new Map(old?.list.files.map(([path, , hash]) => [path, hash]));
    const total = list.files.reduce((sum, f) => sum + f[1], 0), queue = [...list.files];
    let done = 0;
    await Promise.all(Array.from({ length: LANES }, async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const [path, size, hash] = f, url = new URL(path, BASE).href;
        // o que não mudou sai da cópia anterior; o que já veio numa tentativa interrompida, fica
        if (!await cache.match(url)) {
          const file = (same.get(path) === hash && await before.match(url)) || await fetch(url, { cache: 'no-cache' });
          if (!file.ok) throw new Error(path);
          await cache.put(url, file);
        }
        onProgress((done += size) / total);
      }
    }));
    await cache.put(LIST, new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } })); // só agora vale
  }
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== name) await caches.delete(k);
  navigator.storage?.persist?.();
}

// quem já baixou recebe a versão nova sozinho, quando há internet
export async function refresh() {
  if (!canDownload) return false;
  try {
    if (!await copy()) return false;
    if (navigator.onLine) download().catch(() => {});
    return true;
  } catch { return false; }
}
