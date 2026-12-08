// Service worker: salva l'app sul dispositivo per l'uso offline.
// Ad ogni aggiornamento dei file, cambia VERSION per forzare il ricaricamento.
const VERSION = 'rb-v10';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'rb-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // font Google: cache dopo il primo caricamento
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('rb-fonts').then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      try { const r = await fetch(req); c.put(req, r.clone()); return r; } catch { return new Response('', {status: 504}); }
    }));
    return;
  }
  if (url.origin !== location.origin) return; // Supabase e altro: sempre in rete
  // file dell'app: rete se disponibile (così gli aggiornamenti arrivano), altrimenti copia salvata
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const r = await fetch(req, {cache: 'no-cache'});
      if (r.ok) c.put(req, r.clone());
      return r;
    } catch {
      return (await c.match(req, {ignoreSearch: true})) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
    }
  })());
});
