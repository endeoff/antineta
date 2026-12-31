// Stránka i stažená turistická mapa fungují bez signálu.
const VERZE = 'antineta-2', SOUBORY = ['./', 'styl.css', 'ikony.js', 'vedeni.js', 'mapa.js', 'qr.js', 'app.js', 'ikona.png', 'strom-jaro.svg', 'strom-leto.svg', 'strom-podzim.svg', 'strom-zima.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERZE).then(c => c.addAll(SOUBORY.map(s => new Request(s, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('antineta-') && n !== VERZE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.hostname === 'ags.cuzk.gov.cz') { e.respondWith(caches.open('mapa').then(c => c.match(u.href).then(r => r || fetch(e.request)))); return; }
  // Z internetu čerstvé, bez signálu (nebo když trvá dlouho) uložené.
  if (u.origin === location.origin) e.respondWith((async () => {
    const c = await caches.open(VERZE), doma = await c.match(e.request, { ignoreSearch: true }), sit = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!doma) return sit; sit.catch(() => {}); return Promise.race([sit.catch(() => doma), new Promise(r => setTimeout(() => r(doma), 2500))]);
  })());
});
