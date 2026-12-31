/* PocketCAM service worker: uygulama kabuğunu önbelleğe alır, çevrimdışı çalıştırır.
   __BUILD_ID__ build.py tarafından her derlemede içerik özetiyle değiştirilir; böylece
   dosya değişince tarayıcı yeni sürümü algılar. Güncelleme kullanıcı onayıyla uygulanır. */
const BUILD = '__BUILD_ID__';
const CACHE = 'pocketcam-' + BUILD;
// Uygulama tek dosya: bunlar olmadan çevrimdışı çalışmaz, kurulum başarısız sayılır
const SHELL = ['./', './index.html'];
// Eksik olsa da uygulama çalışır (ikon, manifest): tek tek denenir, biri yoksa kurulum bozulmaz
const OPTIONAL = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];

// Safari, yönlendirilmiş (redirected) yanıtı service worker'dan sayfa olarak sunmayı reddeder; temiz kopya üret
async function clean(res) {
  if (!res || !res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const u of SHELL) {
      const res = await fetch(new Request(u, { cache: 'reload' }));
      if (!res.ok) throw new Error('Kabuk dosyası alınamadı: ' + u + ' (' + res.status + ')');
      await c.put(u, await clean(res));
    }
    // Sırayla ve zaman aşımıyla: tek bir asılı/eksik dosya tüm kurulumu bloklamasın
    for (const u of OPTIONAL) {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 8000);
      try {
        const res = await fetch(new Request(u, { cache: 'reload', signal: ac.signal }));
        if (res.ok) await c.put(u, res);
      } catch (e) { /* isteğe bağlı dosya, atla */ } finally { clearTimeout(timer); }
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('pocketcam-') && k !== CACHE) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'GET_VERSION' && event.ports && event.ports[0]) event.ports[0].postMessage(BUILD);
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Sayfa gezintisi: her zaman önbellekteki kabuk (uygulama tek sayfa)
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if (shell) return shell;
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      // Çalışma anında yüklenen aynı kaynak dosyaları da sakla (ör. kaynak sürümde src/*)
      if (res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
      return req.mode === 'navigate' ? await clean(res) : res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('./index.html');
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
