// O botão Baixar saiu do jogo: quem chegou a usá-lo tem a cópia guardada apagada.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('pokearena-offline-')) await caches.delete(name);
  await self.registration.unregister();
})()));
