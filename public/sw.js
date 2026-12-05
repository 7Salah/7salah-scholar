// Cleanup service worker: clears legacy 7Salah shell caches and unregisters itself.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch {}
      try {
        await self.registration.unregister();
      } catch {}
      try {
        const clientsList = await self.clients.matchAll({ type: "window" });
        for (const client of clientsList) {
          client.navigate(client.url);
        }
      } catch {}
    })()
  );
});
