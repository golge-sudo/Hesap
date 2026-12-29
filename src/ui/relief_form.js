/* Boşaltma kanalı: CAM ve Hızlı Araçlar için TEK form tanımı. Alan: [anahtar, etiket, seçenekler|adım] */
(function () {
  'use strict';
  const PC = window.PocketCAM;
  const fields = (p) => {
    const id = p.side === 'id', d509 = p.rstd === 'din509';
    return [
      ['rstd', 'Standart', [['din76', 'DIN 76 (diş sonu)'], ['din509', 'DIN 509 (omuz)']]],
      ['side', 'Konum', [['od', 'Dış'], ['id', 'İç']]],
      d509 ? ['rform', 'Form', [['E', 'E (yalnız silindir)'], ['F', 'F (silindir + alın)']]]
        : ['rform', id ? 'Form (C uzun / D kısa)' : 'Form (A uzun / B kısa)', [['long', 'Normal (uzun)'], ['short', 'Kısa']]],
      ...(d509 ? [['rload', 'Zorlanma', [['normal', 'Normal'], ['fatigue', 'Yüksek (yorulma)']]], ['dia', 'Silindir Çapı Ø', '0.5']]
        : [['dia', 'Diş Anma Çapı Ø', '0.5'], ['pitch', 'Hatve', '0.25']]),
      ['zShoulder', 'Omuz Alnı Z', '0.5'], ['ap', 'Paso Derinliği (yarıçap)', '0.1'], ['f', 'İlerleme F', '0.01'], ['vc', 'Vc (m/dk)', '10'],
      ['useTNRC', 'Takım Burnu Telafisi', [['yes', 'G41/G42 kullan'], ['no', 'Kullanma']]],
      id ? ['idRetD', 'Geri Çekilme (delikten, çapta)', '0.1'] : ['clear', 'Güvenli Mesafe', '0.5']
    ];
  };
  PC.ReliefForm = { fields };

  const at = document.getElementById('pbk');
  if (!at) return;
  const v = { rstd: 'din76', side: 'od', rform: 'long', rload: 'normal', dia: 20, pitch: 2.5, zShoulder: -20, ap: 0.5, f: 0.08, vc: 150, useTNRC: 'yes', clear: 2, idRetD: 1, noseR: 0.4 };
  const box = document.createElement('section');
  box.id = 'rlq';
  at.appendChild(box);
  const th = [...PC.Threads.THR.M, ...PC.Threads.THR.MF];
  const lab = (t, h) => '<label><span class="lt">' + t + '</span>' + h + '</label>';
  function draw() {
    if (v.rstd === 'din509') { if (v.rform !== 'F') v.rform = 'E'; } else if (v.rform !== 'short') v.rform = 'long';
    const html = [...fields(v), ['noseR', 'Uç radyüsü', '0.1']].map(([k, t, o]) => lab(t, Array.isArray(o)
      ? '<select data-r="' + k + '">' + o.map(([a, b]) => '<option value="' + a + '"' + (v[k] === a ? ' selected' : '') + '>' + b + '</option>').join('') + '</select>'
      : '<input data-r="' + k + '" inputmode="decimal" value="' + String(v[k]).replace(/[<>"&]/g, '') + '">')).join('');
    const pick = v.rstd === 'din76' ? lab('Diş ölçüsünden doldur', '<select data-r="thr"><option value="">Seçin…</option>' + th.map((r) => '<option>' + r[0] + '</option>').join('') + '</select>') : '';
    box.innerHTML = '<h2>Boşaltma Kanalı</h2><div class="g">' + pick + html + '</div><pre></pre><button type="button" data-copy>G-kodu kopyala</button>';
    calc();
  }
  function calc() {
    const r = PC.Relief.generate({ params: v }, {}, { noseR: v.noseR });
    if (!(PC.Math.parseNum(v.vc, 0) >= 1)) { box.querySelector('pre').textContent = '✗ Vc en az 1 olmalı.'; return; }
    if (!(PC.Math.parseNum(v.vc, 0) >= 1)) { box.querySelector('pre').textContent = '✗ Vc en az 1 olmalı.'; return; }
    if (PC.Math.badFeed(v)) { box.querySelector('pre').textContent = '✗ İlerleme F sıfırdan büyük olmalı.'; return; }
    const head = r.moves.length ? ['G50 S2000', 'G96 S' + Math.round(PC.Math.parseNum(v.vc, 150)) + ' M03'] : [];
    box.querySelector('pre').textContent = [...head, ...r.lines, '', ...r.checks.map((c) => (c[0] ? '✓ ' : '✗ ') + c[1])].join('\n');
  }
  box.addEventListener('change', (e) => {
    const k = e.target.dataset.r;
    const row = k === 'thr' && th.find((q) => q[0] === e.target.value);
    if (row) { v.dia = row[1]; v.pitch = row[2]; } else if (k !== 'thr') v[k] = e.target.value;
    draw();
  });
  draw();
})();
