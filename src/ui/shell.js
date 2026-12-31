(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement, KEY = 'pocketcam-theme';
  const el = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html || ''; return e; };
  const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const icon = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="${d}"/></svg>`;
  function start() {
    let saved; try { saved = localStorage.getItem(KEY); } catch (e) { /* gizli mod */ }
    root.dataset.theme = saved || 'dark';
    new MutationObserver(() => { try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) { /* */ } })
      .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    const cam = $('cam-view'), nav = $('step-nav'), sim = document.querySelector('.sim-wrap');
    const mode = $('mode-cam').parentElement; mode.classList.add('pc-mode'); $('topbar').after(mode);
    // Onaylanan sıra: Stok ve takım, Kontur, Süreç ağacı, G-kod
    [['stock', 'Stok ve takım'], ['contour', 'Kontur'], ['tree', 'Süreç ağacı'], ['gcode', 'G-kod']].forEach(([v, t], i) => {
      const b = nav.querySelector(`[data-v="${v}"]`); b.innerHTML = `<b>${i + 1}</b>${t}`; nav.append(b);
    });
    cam.prepend(nav);
    const gear = el('span', 'pc-gear', icon('M12 8a4 4 0 100 8 4 4 0 000-8M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3'));
    const moon = el('button', 'pc-moon btn-sec', icon('M20 15A8.5 8.5 0 019 4a8.5 8.5 0 1011 11z')); moon.type = 'button'; moon.setAttribute('aria-label', 'Koyu / açık tema'); moon.onclick = () => $('theme-btn').click();
    $('topbar').prepend(gear); $('top-menu-btn').before(moon);
    const top = el('div', 'pc-home-card'), bot = el('div', 'pc-home-card');
    sim.before(top); sim.after(bot);
    const sheet = el('div', 'pc-sheet'), bar = el('nav', 'pc-nav');
    document.body.append(sheet, bar);
    function summary() {
      const S = window.PocketCAM.State, p = (S.loadFromStorage && S.loadFromStorage()) || S.createDefaultPreset();
      const st = p.stock, op = p.operations.find((o) => o.type === 'od_turn'), tool = op && p.tools.find((t) => t.id === op.toolId);
      const cube = icon('M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'), pen = icon('M4 20l4-1L20 7l-3-3L5 16z');
      const row = (ic, t, lines, to) => `<div class="pc-row"><i>${ic}</i><div><b>${t}</b>${lines.map((l) => `<small>${l}</small>`).join('')}</div><button type="button" class="pc-edit" data-pc="${to}">${pen}Düzenle</button></div>`;
      const n = p.contours.od.segments.length;
      top.innerHTML = `<div class="pc-box">${row(cube, 'Stok ve takım', [`Stok: Ø${esc(st.od)} × ${esc(st.partLen)} mm`, tool ? esc(tool.slot + ' ' + tool.name) : 'Dış tornalama yok'], 'stock')}</div><div class="pc-box pc-kontur">${row(icon('M4 19v-7h6V6h10'), 'Kontur', [`Dış çap, ${n} eleman`], 'contour')}</div>`;
      const q = op && op.params;
      const col = (t, a) => `<div><b>${t}</b>${a.map(([k, v]) => `<p><span>${k}</span>${esc(v)}</p>`).join('')}</div>`;
      bot.innerHTML = (q ? `<div class="pc-box"><h4>Kesme parametreleri</h4><div class="pc-two">${col('Kaba tornalama', [['Vc', q.vcRough + ' m/dak'], ['F', q.fRough + ' mm/dev'], ['Paso', q.ap + ' mm']])}${col('Finiş tornalama', [['Vc', q.vcFinish + ' m/dak'], ['F', q.fFinish + ' mm/dev'], ['Pay', 'X' + q.uFin + ' Z' + q.wFin]])}</div></div>` : '')
        + `<div class="pc-btns"><button type="button" class="btn-sec" data-pc="play">${icon('M7 4l13 8-13 8z')}Simülasyonu başlat</button><button type="button" data-pc="gcode">${icon('M6 3h9l4 4v14H6zM9 12h7M9 16h7')}G-kod oluştur</button></div>`;
    }
    // Geniş ekran (teknik panel): başlıkta proje bilgisi, ana geçiş ve proje düğmeleri
    const info = el('div', 'pc-info'), tools = el('div', 'pc-tools');
    $('top-menu-btn').parentElement.insertBefore(info, moon);
    [['Kaydet', () => $('proj-export').click()], ['Yükle', () => $('proj-import-btn').click()], ['Şablon', () => key('Şablon')], ['Post', () => key('Post')]].forEach(([t, fn]) => {
      const b = el('button', 'btn-sec', t); b.type = 'button'; b.onclick = fn; tools.append(b);
    });
    moon.before(tools);
    const wide = window.matchMedia('(min-width:768px)'), modeHome = document.createComment('mod');
    mode.before(modeHome);
    const place = () => { if (wide.matches) info.after(mode); else modeHome.after(mode); };
    wide.addEventListener('change', place); place();
    function panel() {
      const S = window.PocketCAM.State, p = (S.loadFromStorage && S.loadFromStorage()) || S.createDefaultPreset();
      const sec = (document.querySelector('.gcode-card')?.textContent.match(/~\s*(\d+)\s*sn/) || [])[1];
      const od = Math.max(...p.contours.od.segments.map((g) => Number(g.x) || 0));
      info.innerHTML = [['Proje', p.name || p.programName || 'O0001'], ['Stok', `Ø${p.stock.od} × ${p.stock.partLen}`], ['Dış çap', `Ø${od}`], ['İşlem süresi', sec ? `${Math.floor(sec / 60)} dk ${sec % 60} sn` : '—']]
        .map(([k, v]) => `<div><small>${k}</small>${esc(v)}</div>`).join('');
      const sub = { stock: `Ø${p.stock.od} × ${p.stock.partLen} mm`, contour: `${p.contours.od.segments.length} eleman`, tree: `${p.operations.length} işlem`, gcode: sec ? 'Hazır' : '' };
      nav.querySelectorAll('button').forEach((b) => {
        let m = b.querySelector('small'); if (!m) { m = document.createElement('small'); b.append(m); }
        m.textContent = sub[b.dataset.v] || '';
      });
    }
    let timer; const refresh = () => { clearTimeout(timer); timer = setTimeout(panel, 400); };
    ['input', 'change', 'click'].forEach((t) => document.addEventListener(t, refresh));
    panel();

    // Simülasyon ilerledikçe 3D'deki kesici uç da yol üzerinde yürür
    const status = $('sim-line');
    if (status) new MutationObserver(() => {
      const c = $('sim-canvas-3d'), m = status.textContent.match(/X(-?[\d.]+) Z(-?[\d.]+)\s*$/);
      const t = c && c._ov && c._ov.querySelector('g[transform]');
      if (m && t && c._to) { const [x, y] = c._to([0, m[1] / 2, +m[2]]); t.setAttribute("transform", `translate(${Math.min(Math.max(x, 2), c.clientWidth - 46)},${Math.min(Math.max(y, 54), c.clientHeight - 4)})`); }
    }).observe(status, { childList: true, characterData: true, subtree: true });

    // Hızlı Araçlar: açılır liste yerine ikonlu kartlar (aynı seçim kutusunu sürer)
    const sel = $('op'), grid = el('div', 'pc-tiles');
    const art = { pol: 'M7 4h10l5 8-5 8H7l-5-8z', kn: 'M3 7h6v9h6V7h6', af: 'M17 4v16M3 12h11l-4-4m4 4l-4 4', ks: 'M4 6h16v5H4zM12 11v10m-3-3l3 3 3-3',
      bk: 'M3 16h7l3 3h5V5', dr: 'M3 9h11l6 3-6 3H3z', tp: 'M3 8h18M3 16h18M6 8l3 8 3-8 3 8 3-8', fl: 'M6 5h12q6 7 0 14H6Q0 12 6 5', ch: 'M3 19h8l8-10h2', ds: 'M3 14l3-6 3 8 3-8 3 8 3-8 3 6', tt: 'M4 12h16M8 7v10M12 7v10M16 7v10' };
    // Mod grupları: yazı asıl bilgi, simge ve renk yardımcı
    const MODES = {
      torna: ['TORNA', 'iş mili döner', 'M12 4a8 8 0 108 8M20 5v5h-5', ['af', 'kn', 'ks', 'bk', 'ch', 'ds', 'tt']],
      canli: ['DÖNER TAKIM', 'C ekseni', 'M9 3h6v6l-3 4-3-4zM12 13v8M7 19h10', ['pol', 'fl']],
      ikisi: ['TORNA veya DÖNER TAKIM', 'girişe göre', 'M4 8h14l-3-3M20 16H6l3 3', ['dr', 'tp']],
      hesap: ['HESAP', 'ölçü ve tablo', 'M6 3h12v18H6zM9 7h6M9 12h1M14 12h1M9 16h1M14 16h1', ['tn', 'ht']]
    };
    const modeOf = (v) => Object.keys(MODES).find((k) => MODES[k][3].includes(v)) || 'hesap';
    const tag = (k, extra) => `${icon(MODES[k][2])}<b>${MODES[k][0]}</b><small>${extra || MODES[k][1]}</small>`;
    const tiles = [];
    Object.keys(MODES).forEach((k) => {
      const list = [...sel.options].filter((o) => o.value && modeOf(o.value) === k);
      if (!list.length) return;
      const box = el('div', 'pc-group pc-' + k), g = el('div', 'pc-tiles');
      box.append(el('div', 'pc-mhead', tag(k)), g); grid.append(box);
      list.forEach((o) => {
        const b = el('button', 'btn-sec', icon(art[o.value] || 'M4 4h16v16H4z') + `<span>${esc(o.textContent)}</span>`); b.type = 'button'; b.dataset.op = o.value;
        b.onclick = () => { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); };
        g.append(b); tiles.push(b);
      });
    });
    grid.className = 'pc-groups';
    const badge = el('div', 'pc-badge');
    sel.after(grid); grid.after(badge);
    // Delme ve kılavuzda mod girilen değere bağlıdır: alın + PCD 0 = torna, aksi döner takım
    const current = () => {
      const v = sel.value; if (!v) return null;
      if (v !== 'dr' && v !== 'tp') return [modeOf(v)];
      const dir = $('qd').value, pcd = $('qp').value.trim();
      if (dir === 'rad') return ['canli', 'C ekseni, radyal'];
      if (dir === 'face' && pcd !== '') return Number(pcd.replace(',', '.')) === 0 ? ['torna', 'merkez deliği (PCD 0)'] : ['canli', 'C ekseni, alından'];
      return ['ikisi', 'delik yönünü ve PCD değerini girin'];
    };
    const lit = () => {
      tiles.forEach((b) => b.classList.toggle('on', b.dataset.op === sel.value));
      const c = current();
      badge.className = 'pc-badge' + (c ? ' pc-' + c[0] : '');
      badge.innerHTML = c ? tag(c[0], c[1]) : '';
    };
    ['input', 'change'].forEach((t) => $('legacy-view').addEventListener(t, lit));

    // Kart başlıklarına ikon; G-kod adımında program en üstte
    const heads = { 'step-stock': 'M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'step-contour': 'M4 19v-7h6V6h10', 'step-tree': 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1', 'step-gcode': 'M8 6l-5 6 5 6M16 6l5 6-5 6' };
    const deco = () => {
      Object.entries(heads).forEach(([id, d]) => $(id).querySelectorAll('h2,h3').forEach((h) => { if (!h.querySelector('svg')) h.insertAdjacentHTML('afterbegin', icon(d)); }));
      lit();
    };
    document.addEventListener('click', () => setTimeout(deco, 0)); deco();
    nav.addEventListener('click', () => setTimeout(() => {
      document.body.classList.toggle('pc-code', nav.querySelector('[data-v="gcode"]').getAttribute('aria-selected') === 'true');
      window.dispatchEvent(new Event('resize'));
    }, 0));

    function home(on) {
      sheet.classList.remove('on');
      document.body.classList.toggle('pc-home', on);
      if (on) { summary(); $('view-3d-btn').click(); }
      mark(on ? 0 : -1);
      if (on && window.innerWidth < 768) nav.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', i === 0));
      window.dispatchEvent(new Event('resize'));
    }
    const go = (v) => { home(false); nav.querySelector(`[data-v="${v}"]`).click(); };
    const mark = (n) => [...bar.children].forEach((b, i) => b.classList.toggle('on', i === n));
    const key = (name) => { const b = [...$('softkeys').querySelectorAll('button')].find((x) => x.textContent.includes(name)); if (b) b.click(); };
    const menus = {
      1: [['Projeyi kaydet (indir)', () => $('proj-export').click()], ['Proje yükle', () => $('proj-import-btn').click()]],
      2: [['Koyu / açık tema', () => $('theme-btn').click()], ['Şablon', () => key('Şablon')], ['Tezgah postu', () => key('Post')]],
      3: [['PocketCAM: torna CAM ve G-kod. Programı tezgahta denemeden önce kontrol edin.', () => {}]]
    };
    [['Ana sayfa', 'M4 11l8-7 8 7v9H4z'], ['Projeler', 'M3 6h7l2 2h9v11H3z'], ['Ayarlar', 'M4 7h16M4 17h16M9 4v6M15 14v6'], ['Hakkında', 'M12 3a9 9 0 100 18 9 9 0 000-18M12 11v6M12 7v1']].forEach(([t, d], i) => {
      const b = el('button', '', icon(d) + t); b.type = 'button'; bar.append(b);
      b.onclick = () => {
        if (i === 0) { $('mode-cam').click(); home(true); return; }
        sheet.innerHTML = `<h4>${bar.children[i].textContent}</h4>`; sheet.classList.add('on'); mark(i);
        menus[i].forEach(([label, fn]) => { const m = el('button', 'btn-sec', label); m.type = 'button'; m.onclick = () => { sheet.classList.remove('on'); fn(); }; sheet.append(m); });
      };
    });
    cam.addEventListener('click', (e) => {
      const a = e.target.closest('[data-pc]'); if (!a) return;
      if (a.dataset.pc === 'play') { $('view-2d-btn').click(); $('sim-play').click(); } else go(a.dataset.pc);
    });
    nav.addEventListener('click', (e) => { if (e.isTrusted) home(false); });
    mode.addEventListener('click', (e) => { if (e.isTrusted) home(false); });
    home(true);
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
