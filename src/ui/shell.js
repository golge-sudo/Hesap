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
    function home(on) {
      sheet.classList.remove('on');
      document.body.classList.toggle('pc-home', on);
      if (on) { summary(); $('view-3d-btn').click(); }
      mark(on ? 0 : -1);
      if (on) nav.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', i === 0));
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
        sheet.innerHTML = ''; sheet.classList.add('on'); mark(i);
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
