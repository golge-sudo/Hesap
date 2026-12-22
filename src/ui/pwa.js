/* PWA kabuğu: service worker kaydı, güncelleme bildirimi, çevrimdışı hazırlık durumu, kalıcı depolama isteği.
   - file:// altında (tek dosya kullanımı) service worker kullanılmaz.
   - Derleme işareti (meta pocketcam-build) yoksa, yani kaynak sürüm (src/ ile) yanlışlıkla yayınlandıysa,
     çevrimdışı çalışmayacağı için uyarır ve service worker kaydetmez. */
(function () {
  'use strict';
  const statusEl = () => document.getElementById('pwa-status');
  const setStatus = (text, cls) => {
    const el = statusEl();
    if (!el) return;
    el.textContent = text;
    el.className = 'pwa-status' + (cls ? ' ' + cls : '');
  };

  function toast(text, actionLabel, onAction, sticky) {
    const old = document.getElementById('pwa-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'pwa-toast';
    el.className = 'pwa-toast';
    el.setAttribute('role', 'status');
    const span = document.createElement('span');
    span.textContent = text;
    el.appendChild(span);
    if (actionLabel) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = actionLabel;
      b.onclick = onAction;
      el.appendChild(b);
    }
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'pwa-x';
    x.setAttribute('aria-label', 'Kapat');
    x.textContent = '×';
    x.onclick = () => el.remove();
    el.appendChild(x);
    document.body.appendChild(el);
    if (!actionLabel && !sticky) setTimeout(() => el.remove(), 6000);
  }

  const meta = document.querySelector('meta[name="pocketcam-build"]');
  const version = meta ? meta.content : '';

  if (!/^https?:$/.test(location.protocol)) {
    setStatus('Tek dosya modu');
    return;
  }

  // Kaynak sürüm internette yayınlanmış: betikler ayrı dosya olduğu için çevrimdışı beyaz ekran verir
  if (!meta) {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (local) { setStatus('Geliştirme sürümü'); return; }
    setStatus('⚠ Kaynak sürüm: çevrimdışı çalışmaz', 'warn');
    window.addEventListener('load', () => {
      toast('Bu kaynak sürüm (src/ klasörlü). Çevrimdışı çalışması için depoya "python build.py" ile üretilen dist/ klasörünün İÇİNDEKİ dosyaları yükle.', '', null, true);
    });
    return;
  }

  // Safari/Chrome'a bu sitenin verisini (kayıtlı proje) otomatik silmemesini söyle
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!('serviceWorker' in navigator)) {
    setStatus('⚠ Bu tarayıcı çevrimdışı modu desteklemiyor', 'warn');
    return;
  }

  // Çevrimdışı hazır mı: kabuk önbellekte VE sayfa service worker denetiminde
  async function refreshStatus() {
    try {
      const cached = !!(await caches.match('index.html'));
      const controlled = !!navigator.serviceWorker.controller;
      if (cached && controlled) setStatus('Çevrimdışı hazır ✓ · sürüm ' + version, 'ok');
      else if (cached) setStatus('Çevrimdışı: bir kez daha aç · sürüm ' + version);
      else setStatus('Çevrimdışı hazırlanıyor… (internet açıkken bekle)');
    } catch (e) {
      setStatus('Çevrimdışı durumu okunamadı');
    }
  }
  setStatus('Çevrimdışı hazırlanıyor…');

  let updating = false;
  function promptUpdate(reg) {
    toast('Yeni sürüm hazır.', 'Yenile', () => {
      updating = true;
      if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING');
    });
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed') {
            if (navigator.serviceWorker.controller) promptUpdate(reg);
            else toast('Çevrimdışı kullanıma hazır.');
          }
          refreshStatus();
        });
      });
      return navigator.serviceWorker.ready;
    }).then(refreshStatus).catch(() => {
      setStatus('⚠ Çevrimdışı kurulamadı (dosyalar eksik olabilir)', 'warn');
    });
    // Yalnızca kullanıcı "Yenile"ye bastıysa sayfayı yeniden yükle (ilk kurulumda yükleme yapma)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updating) location.reload();
      else refreshStatus();
    });
  });
})();
