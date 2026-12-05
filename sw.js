// NeredeBurada service worker: uygulama kabuğunu önbelleğe alır, veriler her zaman ağdan gelir.
const CACHE = 'nb-shell-v2';
const SHELL = ['/', '/index.html', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return; // Supabase, harita vb. dokunma
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put('/index.html', c)); return res; }).catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r)));
});

// Bildirime tıklanınca: açık uygulamayı öne getirip hedefe yönlendir, yoksa hedefle aç.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = (e.notification && e.notification.data) || {};
  e.waitUntil((async () => {
    const all = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if (c.url.includes(location.origin)) {
        try { await c.focus(); } catch (x) {}
        try { c.postMessage({ nbNotif: data }); } catch (x) {}
        return;
      }
    }
    let url = '/';
    try { url = '/#nbnotif=' + encodeURIComponent(JSON.stringify(data)); } catch (x) {}
    try { await clients.openWindow(url); } catch (x) {}
  })());
});

// Kapalı uygulama için sunucudan gelen Web Push bildirimi (Faz 2 — push sunucusu gönderince çalışır).
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'NeredeBurada', body: (e.data && e.data.text && e.data.text()) || '' }; }
  const title = d.title || 'NeredeBurada';
  const opts = { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || ('nb_' + Date.now()), data: d.data || {} };
  e.waitUntil(self.registration.showNotification(title, opts));
});
