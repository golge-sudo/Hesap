/* Alın tornalama ve parça kesme: CAM ve Hızlı Araçlar için TEK form tanımı ve aynı çekirdek (PC.Turning). */
(function () {
  'use strict';
  const PC = window.PocketCAM;
  const F = {
    facing: [['ap', 'Kaba Paso ap', '0.1'], ['finAp', 'Finiş Paso', '0.05'], ['f', 'İlerleme F (mm/dev)', '0.02'], ['vc', 'Vc (m/dk)', '10'], ['zTarget', 'Hedef Z', '0.1'], ['xOver', 'Merkez Geçişi X', '0.2'], ['clear', 'Güvenli Mesafe', '0.5']],
    partoff: [['partZ', 'Kesme Z', '0.5'], ['od', 'Dış Çap Ø', '0.5'], ['chamferLen', 'Arka Pah Boyu (0: yok)', '0.2'], ['chamferAng', 'Arka Pah Açısı', '5'], ['bladeW', 'Bıçak Genişliği', '0.2'],
      ['refCorner', 'Referans Köşe', [['l', 'Sol Köşe'], ['r', 'Sağ Köşe']]], ['endX', 'Kesme Sonu X', '0.5'], ['fChamfer', 'Pah İlerlemesi F', '0.01'], ['fPart', 'Kesme İlerlemesi F', '0.01'], ['vc', 'Vc (m/dk)', '10'], ['clear', 'Güvenli Mesafe', '0.5']]
  };
  PC.TurnForm = { fields: (type) => F[type] };

  const lab = (t, h) => '<label><span class="lt">' + t + '</span>' + h + '</label>';
  function screen(id, title, v, fields, run) {
    const root = typeof document !== 'undefined' && document.getElementById(id);
    if (!root) return;
    root.innerHTML = '<section><h2>' + title + '</h2><div class="g">' + fields.map(([k, t, o]) => lab(t, Array.isArray(o)
      ? '<select data-k="' + k + '">' + o.map(([a, b]) => '<option value="' + a + '">' + b + '</option>').join('') + '</select>'
      : '<input data-k="' + k + '" inputmode="decimal" value="' + v[k] + '">')).join('') + '</div><pre></pre><button type="button" data-copy>G-kodu kopyala</button></section>';
    const calc = () => {
      if (!(PC.Math.parseNum(v.vc, 0) >= 1)) { root.querySelector('pre').textContent = '✗ Vc en az 1 olmalı.'; return; }
      if (!(PC.Math.parseNum(v.vc, 0) >= 1)) { root.querySelector('pre').textContent = '✗ Vc en az 1 olmalı.'; return; }
      if (PC.Math.badFeed(v)) { root.querySelector('pre').textContent = '✗ İlerleme F sıfırdan büyük olmalı.'; return; }
    const r = run(v, (k) => PC.Math.parseNum(v[k], 0));
      const head = r.lines.length ? ['G50 S2000', 'G96 S' + Math.round(PC.Math.parseNum(v.vc, 150)) + ' M03'] : [];
      root.querySelector('pre').textContent = [...head, ...r.lines, '', ...r.checks.map((c) => (c[0] ? '✓ ' : '✗ ') + c[1])].join('\n');
    };
    const on = (e) => { if (e.target.dataset.k) { v[e.target.dataset.k] = e.target.value; calc(); } };
    root.addEventListener('input', on);
    root.addEventListener('change', on);
    calc();
  }
  const meta = { meta: { controller: 'fanuc' } };
  screen('paf', 'Alın Tornalama', { od: 40, faceZ: 1.5, ap: 0.75, finAp: 0.25, f: 0.18, vc: 180, zTarget: 0, xOver: -1, clear: 2 },
    [['od', 'Ham Çap Ø', '0.5'], ['faceZ', 'Mevcut Alın Z', '0.5'], ...F.facing],
    (v, n) => PC.Turning.generateFacing({ params: v }, meta, { effectiveOD: n('od'), faceZ: n('faceZ') }));
  screen('pks', 'Parça Kesme', { partZ: -50, od: 40, chamferLen: 1, chamferAng: 45, bladeW: 3, refCorner: 'l', endX: -1, fChamfer: 0.08, fPart: 0.06, vc: 110, clear: 2, bore: 0, noseR: 0.2 },
    [...F.partoff, ['bore', 'İç Delik Ø (dolu: 0)', '0.5'], ['noseR', 'Uç radyüsü', '0.1']],
    (v, n) => PC.Turning.generatePartOff({ params: v }, { stock: {} }, { currentODMax: n('od'), idBore: n('bore') }, { noseR: n('noseR'), width: n('bladeW') }));
})();
