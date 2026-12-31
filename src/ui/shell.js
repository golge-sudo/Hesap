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
    sel.after(grid); $('legacy-view').prepend(badge);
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

    // Alan çizimleri: yandan görünüş (Z yatay, X çap dikey), sarı = girilen ölçü
    const Y = (d) => `<path d="${d}" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linejoin="round"/>`;
    const T = (x, y, t) => `<text x="${x}" y="${y}" fill="#f59e0b" font-size="11" font-weight="700">${t}</text>`;
    const SIDE = '<rect x="10" y="10" width="42" height="28" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 24H68" stroke="currentColor" stroke-dasharray="6 3 2 3" opacity=".6"/>';
    const FRONT = '<circle cx="36" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="36" cy="24" r="12" fill="none" stroke="currentColor" stroke-dasharray="3 3" opacity=".6"/><g fill="currentColor"><circle cx="36" cy="12" r="2.5"/><circle cx="48" cy="24" r="2.5"/><circle cx="36" cy="36" r="2.5"/><circle cx="24" cy="24" r="2.5"/></g>';
    const GROOVE = '<path d="M6 12H28V30H44V12H66" fill="none" stroke="currentColor" stroke-width="1.5"/>';
    const DIMS = [
      // [etiket kalıbı, çizim(radyal mi)] : ilk eşleşen kullanılır
      [/radyal derinlik|diş derinliği \(boş/i, () => SIDE + Y('M31 2V16m-4-5l4 5 4-5') + T(40, 9, 'X')],
      [/kenar sayısı|yüz sayısı/i, () => Y('M28 8H44L56 24L44 40H28L16 24Z') + T(32, 28, 'N')],
      [/anahtar ölçüsü|^\s*ölçü/i, () => '<path d="M28 8H44L56 24L44 40H28L16 24Z" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M36 8V40m-4-27l4-5 4 5m-8 22l4 5 4-5')],
      [/c konumu/i, () => FRONT + Y('M36 24H62M36 24L52 8M52 24A16 16 0 0 0 47 13') + T(62, 18, 'C')],
      [/takım (çapı|ø)/i, () => '<circle cx="36" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M20 24H52M20 19v10M52 19v10') + T(56, 14, 'Ø')],
      [/küçük ø/i, () => '<path d="M10 8H34L52 18V30L34 40H10Z" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M58 18V30M54 18h8M54 30h8')],
      [/büyük ø|parça ø/i, () => SIDE + Y('M60 10V38m-4-22l4-6 4 6m-8 16l4 6 4-6') + T(62, 48, 'Ø')],
      [/boy/i, () => SIDE + Y('M10 44H52M10 39v9M52 39v9') + T(56, 47, 'L')],
      [/radiusu|burun radyüsü/i, () => '<path d="M20 4V28Q20 42 34 42H60" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M20 28Q20 42 34 42') + T(30, 30, 'R')],
      [/konik|açı(?![a-zçğıöşü])/i, () => '<path d="M8 38H60L40 12" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M46 38A14 14 0 0 1 51 26') + T(30, 34, '°')],
      [/ağız sayısı/i, () => SIDE + Y('M16 10l8 28M28 10l8 28M40 10l8 28')],
      [/bitiş uzatma/i, () => SIDE + Y('M10 8H2m3-3l-3 3 3 3')],
      [/giriş mesafesi|giriş payı|yaklaşma|güvenli z/i, () => SIDE + Y('M52 24H66M52 19v10M66 19v10')],
      [/finiş payı/i, () => SIDE + Y('M10 6H56V42H10')],
      [/finiş tekrarı|kademe/i, () => SIDE + Y('M52 10H22M52 16H22M52 4v12')],
      [/z son|z duvar/i, () => SIDE + Y('M22 6V42') + T(10, 14, 'Z')],
      [/delik sayısı/i, () => FRONT + '<g fill="#f59e0b"><circle cx="36" cy="12" r="4"/><circle cx="48" cy="24" r="4"/><circle cx="36" cy="36" r="4"/><circle cx="24" cy="24" r="4"/></g>'],
      [/başlangıç açısı/i, () => FRONT + Y('M36 24H62M36 24L52 8M52 24A16 16 0 0 0 47 13') + T(62, 18, 'C')],
      [/delik dairesi/i, () => FRONT + Y('M36 12a12 12 0 1 0 .1 0') + T(58, 12, 'Ø')],
      [/z yüzey|yüzey z|alın z|omuz alnı|kesme z|hedef z|başlangıç z/i, () => SIDE + Y('M52 6V42') + T(56, 14, 'Z')],
      [/diş derinliği|derinlik/i, (r) => SIDE + (r ? Y('M31 4V22m-4-5l4 5 4-5') : Y('M62 17H32m6-4l-6 4 6 4'))],
      [/çıkış payı/i, () => SIDE + Y('M10 18H2m3-3l-3 3 3 3') + '<path d="M52 18H10" stroke="currentColor" stroke-dasharray="3 3"/>'],
      [/uç açısı/i, () => '<path d="M6 14H34L50 24L34 34H6" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M34 14L50 24L34 34') + T(54, 28, '°')],
      [/matkap|ön delik/i, (r) => SIDE + (r ? Y('M26 10V24M36 10V24M26 24l5 4 5-4') : Y('M52 18H30l-5 6 5 6h22')) + T(56, 46, 'Ø')],
      [/hatve/i, () => '<path d="M6 30l6-12 6 12 6-12 6 12 6-12 6 12 6-12 6 12" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M18 10H30M18 6v8M30 6v8') + T(34, 14, 'P')],
      [/iç delik/i, () => SIDE + Y('M10 19H52M10 29H52') + T(56, 22, 'Ø')],
      [/dip çap|dip ø/i, () => GROOVE + '<path d="M4 44H68" stroke="currentColor" stroke-dasharray="6 3 2 3"/>' + Y('M36 30V44m-4-5l4 5 4-5') + T(46, 42, 'Ø')],
      [/üst çap|dış çap|ham çap|anma çapı/i, () => SIDE + Y('M60 10V38m-4-22l4-6 4 6m-8 16l4 6 4-6') + T(62, 48, 'Ø')],
      [/kanal genişliği/i, () => GROOVE + Y('M28 40H44M28 35v10M44 35v10')],
      [/bıçak genişliği/i, () => '<path d="M28 4h16v30H28z" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M28 42H44M28 37v10M44 37v10')],
      [/pah açısı/i, () => '<path d="M8 12H44L60 28V42" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M44 12L60 28M50 12a8 8 0 0 1-2 5') + T(56, 14, '°')],
      [/pah/i, () => '<path d="M8 12H44L60 28V42" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M44 12L60 28') + T(56, 16, 'C')],
      [/uç radyüsü|radyüs/i, () => '<path d="M20 4V28Q20 42 34 42H60" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M20 28Q20 42 34 42') + T(30, 30, 'R')],
      [/r noktası/i, () => SIDE + Y('M60 8V40') + T(64, 16, 'R')],
      [/başlangıç mesafesi|güvenli mesafe/i, () => SIDE + Y('M52 24H66M52 19v10M66 19v10')],
      [/paso|gagalama|(^| )ap( |$)/i, () => SIDE + Y('M52 10H22M52 16H22M52 4v12')],
      [/merkez geçişi|kesme sonu|x konumu/i, () => SIDE + Y('M58 6V28m-4-5l4 5 4-5') + T(62, 14, 'X')],
      [/[iİ]lerleme/i, () => SIDE + Y('M66 6H26m7-4l-7 4 7 4') + T(2, 9, 'F')],
      [/vc|devir/i, () => SIDE + Y('M62 14a10 10 0 1 1-8 2M54 10v7h7') + T(20, 28, 'S')],
      [/bekleme/i, () => '<circle cx="36" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="1.5"/>' + Y('M36 12V24L45 30')]
    ];
    const legacy = $('legacy-view');
    const drawDims = () => {
      const radial = $('qd') && $('qd').value === 'rad';
      legacy.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden])').forEach((i) => {
        const label = i.closest('label'); if (!label) return;
        const text = [...label.childNodes].filter((n) => n.nodeType === 3 || n.tagName === 'SPAN').map((n) => n.textContent).join(' ');
        const hit = DIMS.find(([rx]) => rx.test(text)); if (!hit) return;
        let svg = label.querySelector(':scope > .pc-dimsvg');
        if (!svg) {
          if (label.querySelector('svg')) return; // formun kendi çizimi var
          label.classList.add('pc-dim');
          label.insertAdjacentHTML('beforeend', '<svg class="pc-dimsvg" viewBox="0 0 72 48" aria-hidden="true"></svg>');
          svg = label.lastElementChild;
        }
        const html = hit[1](radial);
        if (svg.dataset.k !== html) { svg.dataset.k = html; svg.innerHTML = html; }
      });
    };
    let dimTimer; const dims = () => { clearTimeout(dimTimer); dimTimer = setTimeout(drawDims, 30); };
    new MutationObserver(dims).observe(legacy, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    legacy.addEventListener('change', dims); dims();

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
      3: [['Tanıtımı göster', () => tour()], ['PocketCAM: torna CAM ve G-kod. Programı tezgahta denemeden önce kontrol edin.', () => {}]]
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

    // Tanıtım turu: ilk açılışta bir kez; Hakkında menüsünden yeniden açılır
    const SEEN = 'pocketcam-tour';
    let installEvent = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
    const installed = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const phone = (top, inner) => `<svg viewBox="0 0 90 150" class="pc-phone"><rect x="4" y="2" width="82" height="146" rx="12" fill="none" stroke="currentColor" stroke-width="2"/>${top}${inner}</svg>`;
    const O = 'fill="none" stroke="#f59e0b" stroke-width="2.5"';
    const pic = (n, svg, text) => `<figure>${svg}<figcaption><b>${n}</b> ${text}</figcaption></figure>`;
    const sheetSvg = (label) => phone('', `<rect x="10" y="70" width="70" height="70" rx="8" fill="none" stroke="currentColor"/><path d="M18 84H60M18 124H60" stroke="currentColor" opacity=".4"/><rect x="14" y="94" width="62" height="20" rx="5" ${O}/><text x="45" y="107" font-size="${label.length > 10 ? 6.5 : 9}" text-anchor="middle" fill="currentColor">${label}</text>`);
    const guides = {
      ios: pic(1, phone('', `<path d="M10 128H80" stroke="currentColor" opacity=".4"/><circle cx="68" cy="138" r="8" ${O}/><text x="68" y="141" font-size="11" text-anchor="middle" fill="currentColor">⋯</text>`), 'Safari’de <b>⋯</b>, sonra <b>Paylaş</b> (düğme görünüyorsa doğrudan Paylaş)')
        + pic(2, sheetSvg('Ana Ekrana Ekle'), 'Listeyi kaydırıp <b>Ana Ekrana Ekle</b>')
        + pic(3, phone(`<rect x="52" y="10" width="28" height="14" rx="5" ${O}/><text x="66" y="20" font-size="8" text-anchor="middle" fill="currentColor">Ekle</text>`, '<rect x="30" y="50" width="30" height="30" rx="7" fill="#1877f2"/>'), '<b>Ekle</b>ye dokun'),
      android: pic(1, phone(`<circle cx="72" cy="17" r="8" ${O}/><text x="72" y="21" font-size="13" text-anchor="middle" fill="currentColor">⋮</text>`, '<path d="M10 30H80" stroke="currentColor" opacity=".4"/>'), 'Chrome’da sağ üstteki <b>⋮</b>')
        + pic(2, sheetSvg('Ana ekrana ekle'), '<b>Ana ekrana ekle</b> (yeni sürümde <b>Yükle ve kısayol oluştur</b>)')
        + pic(3, phone('', `<rect x="14" y="62" width="62" height="42" rx="8" fill="none" stroke="currentColor"/><rect x="42" y="84" width="28" height="14" rx="5" ${O}/><text x="56" y="94" font-size="8" text-anchor="middle" fill="currentColor">Yükle</text>`), '<b>Yükle</b>ye dokun')
    };
    const STEPS = [
      { install: true, title: 'Ana ekrana ekle', text: 'Uygulama gibi tam ekran açılır.' },
      { title: 'İki çalışma şekli', text: 'CAM: parçanın tüm programı. Hızlı Araçlar: tek işlem hesabı.', go: () => home(true), at: '.pc-mode' },
      { title: 'Adımlar', text: 'Stok ve takım, kontur, süreç ağacı, G-kod sırasıyla ilerlenir.', go: () => home(true), at: '#step-nav' },
      { title: 'Parça görünümü', text: 'Sürükleyip döndür, iki parmakla yakınlaştır. Sarı uç takımı, mavi çizgi takım yolunu temsil eder.', go: () => home(true), at: '.sim-wrap' },
      { title: 'Mod renkleri', text: 'Mavi: torna (iş mili döner). Turuncu: döner takım (C ekseni). Mor: girişe göre.', go: () => { home(false); $('mode-legacy').click(); }, at: '.pc-group.pc-torna' },
      { title: 'Alan çizimleri', text: 'Her ölçü alanının yanındaki çizimde sarı yer, girdiğin ölçüdür.', art: '<svg viewBox="0 0 72 48" class="pc-demo">' + SIDE + Y('M60 10V38m-4-22l4-6 4 6m-8 16l4 6 4-6') + '</svg>' },
      { title: 'G-kod', text: 'Tezgahta çalıştırmadan önce programı oku, grafikte izle, ilk parçayı tek blok dene.', go: () => { $('mode-cam').click(); go('gcode'); }, at: '.gcode-card' }
    ];
    function tour() {
      if (document.querySelector('.pc-tour')) return;
      const list = STEPS.filter((st) => !(st.install && installed()));
      const veil = el('div', 'pc-tour'), hole = el('div', 'pc-hole'), box = el('div', 'pc-bubble');
      box.setAttribute('role', 'dialog'); veil.append(hole, box); document.body.append(veil);
      let n = 0, os = /android/i.test(navigator.userAgent) ? 'android' : 'ios';
      const end = () => { veil.remove(); try { localStorage.setItem(SEEN, '1'); } catch (e) { /* gizli mod */ } $('mode-cam').click(); home(true); window.scrollTo(0, 0); };
      function show() {
        const st = list[n]; sheet.classList.remove('on');
        if (st.go) st.go();
        const body = st.install
          ? `<div class="pc-os"><button type="button" data-os="ios">iPhone / iPad</button><button type="button" data-os="android">Android</button></div><div class="pc-figs">${guides[os]}</div>${os === 'android' && installEvent ? '<button type="button" data-t="install">Şimdi yükle</button>' : ''}`
          : (st.art || '');
        box.innerHTML = `<small>${n + 1} / ${list.length}</small><h3>${st.title}</h3><p>${st.text}</p>${body}<div class="pc-act"><button type="button" class="btn-sec" data-t="skip">Geç</button><button type="button" data-t="next">${n === list.length - 1 ? 'Bitir' : 'İleri'}</button></div>`;
        box.querySelectorAll('[data-os]').forEach((b) => b.classList.toggle('on', b.dataset.os === os));
        setTimeout(() => {
          const t = st.at && document.querySelector(st.at);
          hole.style.display = t ? 'block' : 'none'; veil.classList.toggle('dim', !t); box.classList.remove('top');
          if (!t) return;
          t.scrollIntoView({ block: 'start' }); window.scrollBy(0, -12);
          const r = t.getBoundingClientRect(), h = Math.min(r.height, window.innerHeight * 0.45);
          hole.style.cssText = `display:block;left:${r.left - 4}px;top:${r.top - 4}px;width:${r.width + 8}px;height:${h + 8}px`;
          box.classList.toggle('top', r.top + h > window.innerHeight - box.offsetHeight - 24);
        }, 250);
      }
      box.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        e.stopPropagation();
        if (b.dataset.os) { os = b.dataset.os; show(); }
        else if (b.dataset.t === 'install') { installEvent.prompt(); installEvent = null; }
        else if (b.dataset.t === 'skip' || n === list.length - 1) end();
        else { n += 1; show(); }
      });
      show();
    }
    let seen; try { seen = localStorage.getItem(SEEN); } catch (e) { seen = '1'; }
    // Otomatik testlerde (webdriver) tur kendiliğinden açılmaz
    if (!seen && (!navigator.webdriver || window.PC_TOUR)) setTimeout(tour, 600);

  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
