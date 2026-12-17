// Offline support: network first for page navigations, falling back to /offline.html (like the original PWA).
self.addEventListener("install", event => {
  event.waitUntil(caches.open("poultry-offline-v1").then(cache => cache.addAll(["/offline.html"])));
  self.skipWaiting();
});
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match("/offline.html")));
});
