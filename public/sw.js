// Intentional cleanup service worker (V27 migration policy):
// Clears stale pre-V27 7Salah app-shell caches and unregisters itself so updates
// load fresh and authenticated Firebase/Supabase/API responses are never cached by a legacy SW.
// Do not re-enable offline caching without a versioned SW/Workbox policy that strictly excludes /api/ and auth routes.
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
