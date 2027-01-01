(function () {
  'use strict';
  const PC = window.PocketCAM, at = document.getElementById('pkr');
  if (!at) return;
  const v = { type: 'half', D: 30, bar: 32, neck: 12, T: 10, z0: 0, pre: 14, ap: 1, fin: 0.3, f: 0.15, vc: 180, smax: 2500, noseR: 0.4, comp: 'yes' };
  const fields = () => [['type', 'Küre tipi', [['half', 'Dış yarım küre'], ['full', 'Dış tam küre (boyunlu)'], ['id', 'İç küresel yuva']]], ['D', 'Küre Ø'],
    ...(v.type === 'id' ? [['T', 'Yuva derinliği'], ['z0', 'Ağız Z (delik dibiyse eksi)'], ['pre', 'Ön delik Ø'], ['bar', 'Bara Ø']]
      : [['bar', 'Hammadde Ø'], ...(v.type === 'full' ? [['neck', 'Boyun Ø']] : [])]),
    ['ap', 'Paso (yarıçap)'], ['fin', 'Finiş payı (çap)'], ['f', 'İlerleme F'], ['vc', 'Vc (m/dk)'], ['smax', 'Maks. devir'], ['noseR', 'Uç radyüsü'],
    ['comp', 'Takım Burnu Telafisi', [['yes', 'G41/G42 kullan'], ['no', 'Kullanma']]]];
  const box = document.createElement('section');
  at.appendChild(box);
  box.innerHTML = '<h2>Küre</h2><div class="g"></div><svg viewBox="0 0 300 170" style="width:100%;max-width:420px"></svg><div class="krw"></div><pre></pre><button type="button">G-kodu kopyala</button>';
  const q = (s) => box.querySelector(s);
  function form() {
    q('.g').innerHTML = fields().map(([k, t, o]) => '<label><span class="lt">' + t + '</span>' + (o
      ? '<select data-k="' + k + '">' + o.map(([a, b]) => '<option value="' + a + '"' + (v[k] === a ? ' selected' : '') + '>' + b + '</option>').join('') + '</select>'
      : '<input data-k="' + k + '" inputmode="decimal" value="' + String(v[k]).replace(/[<>"&]/g, '') + '">') + '</label>').join('');
  }
  // Kesit önizleme: Z yatay, X dikey (çap simetrik)
  function draw(r) {
    const s = q('svg');
    if (r.errors.length) { s.innerHTML = ''; return; }
    const R = +v.D / 2, id = v.type === 'id', H = id ? R * 1.2 : +v.bar / 2;
    const zr = id ? r.pts.z0 : 0, zl = id ? r.pts.z1 - R * 0.3 : r.pts.zn - R * 0.5;
    const k = Math.min(280 / (zr - zl), 75 / H), X = (z) => 290 - (zr - z) * k, Y = (x) => 85 - x * k;
    const arc = [];
    for (let i = 0; i <= 40; i++) {
      if (id) { const x = r.pts.a0 * (1 - i / 40); arc.push([r.pts.c - Math.sqrt(R * R - x * x), x]); }
      else { const a = Math.acos((r.pts.zn + R) / R) * i / 40; arc.push([-R + R * Math.cos(a), R * Math.sin(a)]); }
    }
    const line = (sg) => arc.map(([z, x]) => X(z) + ',' + Y(sg * x)).join(' ');
    s.innerHTML = [1, -1].map((sg) => (id ? '<polyline points="' + X(zr) + ',' + Y(sg * H) + ' ' + line(sg) + '"' : '<polyline points="' + line(sg) + '"')
      + ' fill="none" stroke="#2f8cff" stroke-width="2"/>').join('') + '<line x1="0" x2="300" y1="85" y2="85" stroke="#888" stroke-dasharray="6 4"/>';
  }
  function calc() {
    const p = {};
    Object.keys(v).forEach((k) => { p[k] = (k === 'type' || k === 'comp') ? v[k] : Number(String(v[k]).replace(',', '.').trim() || NaN); });
    const r = PC.Sphere.build(p), bad = r.errors.length > 0;
    q('.krw').innerHTML = r.warns.map((t) => '<p>⚠ ' + t + '</p>').join('') + (!bad && v.type === 'id' ? '<p>Ağız Ø ' + Math.round(r.mouth * 1000) / 1000 + '</p>' : '');
    q('pre').textContent = bad ? ['NC üretilmedi. Önce hataları düzeltin:', ...r.errors.map((t) => '✗ ' + t)].join('\n') : r.code;
    q('button').disabled = bad;
    draw(r);
  }
  box.addEventListener('input', (ev) => { const k = ev.target.dataset.k; if (k) { v[k] = ev.target.value; calc(); } });
  box.addEventListener('change', (ev) => { if (ev.target.dataset.k === 'type') { v.type = ev.target.value; v.bar = v.type === 'id' ? 10 : 32; form(); calc(); } });
  q('button').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(q('pre').textContent); };
  form(); calc();
})();
