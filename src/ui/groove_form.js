/* Kanal açma: CAM ve Hızlı Araçlar için TEK form tanımı ve aynı çekirdek (PC.Turning.generateGroove). */
(function () {
  'use strict';
  const PC = window.PocketCAM;
  const fields = () => [
    ['side', 'Yön', [['od', 'Dış Çap (OD)'], ['id', 'İç Çap (ID)']]],
    ['zStart', 'Kanal Başlangıç Z (sağ duvar)', '0.5'], ['width', 'Kanal Genişliği', '0.5'], ['bottomD', 'Dip Çap Ø', '0.5'], ['topD', 'Üst Çap Ø', '0.5'],
    ['bladeW', 'Bıçak Genişliği', '0.2'], ['peck', 'Gagalama Q (yarıçap)', '0.2'], ['cTop', 'Üst Pah C (0: yok)', '0.1'], ['dwellMs', 'Dip Bekleme (ms)', '50'],
    ['clear', 'Güvenli Mesafe', '0.5'], ['f', 'İlerleme F', '0.01'], ['vc', 'Vc (m/dk)', '10']
  ];
  PC.GrooveForm = { fields };

  const root = typeof document !== 'undefined' && document.getElementById('pkn');
  if (!root) return;
  const v = { side: 'od', zStart: -20, width: 4, bottomD: 32, topD: 40, bladeW: 3, peck: 1.5, cTop: 0.3, dwellMs: 250, clear: 2, f: 0.07, vc: 110, cyc: 'cycle' };
  const lab = (t, h) => '<label><span class="lt">' + t + '</span>' + h + '</label>';
  const all = [...fields(), ['cyc', 'Kod Türü', [['cycle', 'G75 çevrim'], ['long', 'Açık G01']]]];
  root.innerHTML = '<section><h2>Kanal Açma</h2><div class="g">' + all.map(([k, t, o]) => lab(t, Array.isArray(o)
    ? '<select data-k="' + k + '">' + o.map(([a, b]) => '<option value="' + a + '">' + b + '</option>').join('') + '</select>'
    : '<input data-k="' + k + '" inputmode="decimal" value="' + v[k] + '">')).join('') + '</div><pre></pre><button type="button" data-copy>G-kodu kopyala</button></section>';
  function calc() {
    const n = (k) => PC.Math.parseNum(v[k], 0), id = v.side === 'id', out = root.querySelector('pre');
    const bad = !(n('topD') > 0 && n('bottomD') > 0 && (id ? n('bottomD') > n('topD') : n('bottomD') < n('topD'))) ? (id ? 'İç kanalda dip çap, üst çaptan büyük olmalı.' : 'Dış kanalda dip çap, üst çaptan küçük olmalı.')
      : v.cyc === 'cycle' && !(n('peck') > 0) ? 'G75 için Gagalama Q sıfırdan büyük olmalı.' : '';
    if (!(n('vc') >= 1)) { out.textContent = '✗ Vc en az 1 olmalı.'; return; }
    if (!(n('vc') >= 1)) { out.textContent = '✗ Vc en az 1 olmalı.'; return; }
    if (PC.Math.badFeed(v)) { out.textContent = '✗ İlerleme F sıfırdan büyük olmalı.'; return; }
    if (bad) { out.textContent = '✗ ' + bad; return; }
    const r = PC.Turning.generateGroove({ params: v }, { meta: { controller: 'fanuc', cycleMode: v.cyc } }, { currentODMax: n('topD') }, { width: n('bladeW') });
    const head = r.lines.length ? ['G50 S2000', 'G96 S' + Math.round(n('vc')) + ' M03'] : [];
    out.textContent = [...head, ...r.lines, '', ...r.checks.map((c) => (c[0] ? '✓ ' : '✗ ') + c[1])].join('\n');
  }
  root.addEventListener('input', (e) => { if (e.target.dataset.k) { v[e.target.dataset.k] = e.target.value; calc(); } });
  root.addEventListener('change', (e) => { if (e.target.dataset.k) { v[e.target.dataset.k] = e.target.value; calc(); } });
  calc();
})();
