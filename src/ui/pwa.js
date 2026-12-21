/* PWA kabuğu: service worker kaydı, güncelleme bildirimi, kalıcı depolama isteği.
   file:// altında (tek dosya kullanımı) hiçbir şey yapmaz. */
(function () {
  'use strict';
  if (!/^https?:$/.test(location.protocol)) return;

  // Safari/Chrome'a bu sitenin verisini (kayıtlı proje) otomatik silmemesini söyle
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!('serviceWorker' in navigator)) return;

  function toast(text, actionLabel, onAction) {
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
    if (!actionLabel) setTimeout(() => el.remove(), 6000);
  }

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
          if (nw.state !== 'installed') return;
          if (navigator.serviceWorker.controller) promptUpdate(reg);
          else toast('Çevrimdışı kullanıma hazır.');
        });
      });
    }).catch(() => {});
    // Yalnızca kullanıcı "Yenile"ye bastıysa sayfayı yeniden yükle (ilk kurulumda yükleme yapma)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updating) location.reload();
    });
  });
})();
