/* Escala 5×2 — service worker simples.
   Rede primeiro para tudo (o app sempre atualiza quando há internet);
   o cache só é usado quando o aparelho está offline. Os arquivos do app
   já entram no cache na instalação, para funcionar offline desde o início. */
const CACHE = "escala5x2-v10";
const ARQUIVOS = ["./", "index.html", "motor.js", "modelos.js", "relatorio.js", "leitor.js", "guia.js", "mes.js", "app.js", "voz.js", "jspdf.umd.min.js",
  "manifest.webmanifest", "icons/icon-192.png", "../img/apice-marca.png", "../img/apice-logo.png", "../img/flavio.jpg"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).catch(() => {}).then(() => self.skipWaiting()));
});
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
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(r => r || (req.mode === "navigate" ? caches.match("./") : undefined))
      .then(r => r || Response.error()))
  );
});
