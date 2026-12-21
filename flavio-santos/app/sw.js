/* Escala 5×2 — service worker simples.
   Rede primeiro para tudo (o HTML sempre atualiza quando há internet);
   o cache só é usado quando o aparelho está offline. */
const CACHE = "escala5x2-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
      return res;
    }).catch(() => caches.match(req)
      .then(r => r || (req.mode === "navigate" ? caches.match("./") : undefined))
      .then(r => r || Response.error()))
  );
});
