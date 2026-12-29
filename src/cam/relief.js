/*
 * Boşaltma kanalı: DIN 76-1 (diş sonu, form A–D) ve DIN 509 (omuz, form E/F).
 * Omuz alnı zShoulder'da; diş / silindir yüzeyi +Z tarafındadır. X değerleri çaptır.
 * Tablolar yayımlanmış özetlerden alınmıştır (DIN 76-1:2025-10, ISO 18388 / DIN 509); çizimdeki baskıyı esas alın.
 */
(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  // hatve: [dış dg farkı, g1 A, g1 B, g2 A, g2 B, r, iç dg farkı, g1 C, g1 D, g2 C, g2 D]
  const D76 = {
    0.2: [0.3, .45, .25, .7, .5, .1, .1, .8, .5, 1.2, .9], 0.25: [0.4, .55, .25, .9, .6, .1, .1, 1, .6, 1.4, 1],
    0.3: [0.5, .6, .3, 1.1, .8, .2, .1, 1.2, .8, 1.6, 1.3], 0.35: [0.6, .7, .4, 1.2, .9, .2, .2, 1.4, .9, 1.9, 1.4],
    0.4: [0.7, .8, .5, 1.4, 1, .2, .2, 1.6, 1, 2.2, 1.6], 0.45: [0.7, 1, .5, 1.6, 1.1, .2, .2, 1.8, 1.1, 2.4, 1.7],
    0.5: [0.8, 1.1, .5, 1.8, 1.3, .3, .3, 2, 1.3, 2.7, 2], 0.6: [1, 1.2, .6, 2.1, 1.5, .3, .3, 2.4, 1.5, 3.3, 2.4],
    0.7: [1.1, 1.5, .8, 2.5, 1.8, .4, .3, 2.8, 1.8, 3.8, 2.8], 0.75: [1.2, 1.6, .9, 2.6, 1.9, .4, .3, 3, 1.9, 4, 2.9],
    0.8: [1.3, 1.7, .9, 2.8, 2, .4, .3, 3.2, 2, 4.2, 3], 1: [1.6, 2.1, 1.1, 3.5, 2.5, .5, .5, 4, 2.5, 5.2, 3.7],
    1.25: [2, 2.7, 1.5, 4.4, 3.1, .6, .5, 5, 3.1, 6.7, 4.9], 1.5: [2.3, 3.2, 1.8, 5.3, 3.8, .8, .5, 6, 3.8, 7.8, 5.6],
    1.75: [2.6, 3.9, 2.1, 6.1, 4.4, .9, .5, 7, 4.3, 9.1, 6.4], 2: [3, 4.5, 2.5, 7, 5, 1, .5, 8, 5, 10.3, 7.3],
    2.5: [3.6, 5.6, 3.2, 8.8, 6.3, 1.3, .5, 10, 6.3, 13, 9.3], 3: [4.4, 6.7, 3.7, 10.5, 7.5, 1.5, .5, 12, 7.5, 15.2, 10.7],
    3.5: [5, 7.7, 4.7, 12.3, 9, 1.8, .5, 14, 8.8, 17.7, 12.7], 4: [5.7, 9, 5, 14, 10, 2, .5, 16, 10, 20, 14],
    4.5: [6.4, 10.5, 5.5, 15.8, 11.3, 2.3, .5, 18, 11.3, 23, 16], 5: [7, 11.5, 6.5, 17.5, 12.5, 2.5, .5, 20, 12.5, 26, 18.5],
    5.5: [7.7, 12.5, 7.5, 19.3, 13.8, 2.8, .5, 22, 13.8, 28, 20], 6: [8.3, 14, 8, 21, 15, 3, .5, 24, 15, 30, 21]
  };

  // DIN 509 E/F: [çap üst sınırı, r, t1, f, t2]
  const D509 = {
    normal: [[3, .2, .1, 1, .1], [18, .4, .2, 2, .1], [80, .8, .3, 2.5, .2], [Infinity, 1.2, .4, 4, .3]],
    fatigue: [[50, 1.2, .2, 2.5, .1], [80, 1.6, .3, 4, .2], [125, 2.5, .4, 5, .3], [Infinity, 4, .5, 7, .3]]
  };

  const r3 = (v) => Math.round(v * 1000) / 1000;
  const tanD = (a) => Math.tan(a * Math.PI / 180);

  /*
   * p: { rstd:'din76'|'din509', side:'od'|'id', rform, rload, dia, pitch, zShoulder }
   * Dönüş: { pts:[{z,x,arc}], zB, d, depth, r, width, limit, name } veya { error }
   * pts kesme sırasındadır: silindir üzerinden başlar, omuz alnında biter.
   */
  function profile(p) {
    const inner = p.side === 'id', sgn = inner ? 1 : -1;
    const D = Number(p.dia), zs = Number(p.zShoulder);
    if (!(D > 0) || !Number.isFinite(zs)) return { error: 'Çap ve omuz Z değerini girin.' };
    if (p.rstd === 'din509') {
      const load = p.rload === 'fatigue' ? 'fatigue' : 'normal';
      if (load === 'normal' ? !(D > 1.6) : !(D > 18)) return { error: load === 'normal' ? 'DIN 509: çap 1,6 mm üstünde olmalı.' : 'DIN 509 yorulma serisi 18 mm üstü çap içindir.' };
      const row = D509[load].find((q) => D <= q[0]);
      const [, r, t1, f, t2] = row, F = p.rform === 'F';
      const db = D + sgn * 2 * t1, zB = zs + f, zc = F ? zs - t2 + r : zs + r;
      const pts = [{ z: zB, x: D }, { z: zB - t1 / tanD(15), x: db }, { z: zc, x: db }];
      if (!F) pts.push({ z: zs, x: db - sgn * 2 * r, arc: r });
      else {
        const c8 = Math.cos(8 * Math.PI / 180), s8 = Math.sin(8 * Math.PI / 180);
        const rc = db / 2 - sgn * r, z = zc - r * c8, rad = rc - sgn * r * s8;
        pts.push({ z, x: 2 * rad, arc: r });
        pts.push({ z: zs, x: 2 * (rad - sgn * (zs - z) / tanD(8)) });
      }
      return { pts, zB, zs, d: D, depth: t1, r, width: f, limit: null, name: `DIN 509 ${F ? 'F' : 'E'} ${r}x${t1}` };
    }
    const P = Number(p.pitch), row = D76[P];
    if (!row) return { error: 'DIN 76: hatve tabloda yok (0,2–6 mm standart hatveler).' };
    const short = p.rform === 'short';
    const r = row[5];
    const g1 = inner ? row[short ? 8 : 7] : row[short ? 2 : 1];
    const g2 = inner ? row[short ? 10 : 9] : row[short ? 4 : 3];
    // iç dişte rampa dişin küçük çapına iner
    const dSurf = inner ? r3(D - 1.082532 * P) : D;
    const dg = inner ? D + row[6] : D - row[0];
    if (!(dg > 0 && dSurf > 0)) return { error: 'DIN 76: çap bu hatve için küçük.' };
    // yan açı en az 30°: g2 üst sınırı aşılacaksa rampa dikleşir
    const depth = Math.abs(dg - dSurf) / 2, zB = zs + Math.min(g1 + depth / tanD(30), g2);
    const pts = [{ z: zB, x: dSurf }, { z: zs + g1, x: dg }, { z: zs + r, x: dg }, { z: zs, x: dg - sgn * 2 * r, arc: r }];
    const form = inner ? (short ? 'D' : 'C') : (short ? 'B' : 'A');
    return { pts, zB, zs, d: dSurf, depth, r, width: zB - zs, limit: g2, name: `DIN 76-${form} P${P}`, dg };
  }

  function generate(op, project, tool) {
    const M = PC.Math, p = op.params, f = (v) => M.fmtCNC(r3(v));
    const num = (v, d) => M.parseNum(v, d);
    const pr = profile({
      rstd: p.rstd, side: p.side, rform: p.rform, rload: p.rload,
      dia: num(p.dia, 0), pitch: num(p.pitch, 0), zShoulder: num(p.zShoulder, NaN)
    });
    if (pr.error) return { lines: ['(BOSALTMA KANALI HATA, OZETE BAKIN)'], moves: [], checks: [[false, pr.error]], summary: pr.error };
    const inner = p.side === 'id';
    const clear = Math.max(0.5, num(p.clear, 2)), ret = Math.max(0.1, num(p.idRetD, 1)) / 2; // çapta girilir
    const feed = Math.max(0.01, num(p.f, 0.08)), ap = Math.max(0.1, num(p.ap, 0.8));
    const comp = p.useTNRC !== false && p.useTNRC !== 'no';
    const xOut = inner ? pr.d - 2 * ret : pr.d + 2 * clear;
    if (!(xOut > 0)) return { lines: ['(BOSALTMA KANALI HATA, OZETE BAKIN)'], moves: [], checks: [[false, 'Geri çekilme çapı sıfırdan küçük.']], summary: 'Çap küçük' };
    const zIn = pr.zB + 2, zSafe = Math.max(2, zIn);
    const lines = [`(${pr.name} ${inner ? 'IC' : 'DIS'})`], moves = [];
    let pos = { z: zSafe, x: xOut };
    const rapid = (x, z, pre) => {
      const w = [];
      if (x !== undefined) { w.push('X' + f(x)); pos.x = x; }
      if (z !== undefined) { w.push('Z' + f(z)); pos.z = z; }
      lines.push(`${pre ? pre + ' ' : ''}G00 ${w.join(' ')}`);
      moves.push({ type: 'rapid', z: pos.z, r: pos.x / 2 });
    };
    const line = (x, z, pre) => {
      lines.push(`${pre ? pre + ' ' : ''}G01 X${f(x)} Z${f(z)} F${f(feed)}`);
      pos = { x, z };
      moves.push({ type: 'feed', z, r: x / 2, f: feed, cut: true });
    };
    rapid(xOut, zSafe);
    // kaba pasolar: profilin içinde kalır, omuzda 0,1 mm bırakır
    const n = Math.ceil(pr.depth / ap - 1e-9), flank = (pr.pts[0].z - pr.pts[1].z) / pr.depth;
    for (let k = 1; k < n; k++) {
      const h = (pr.depth * k) / n, x = pr.d + (inner ? 2 : -2) * h;
      rapid(undefined, zIn);
      line(pr.d, pr.zB);
      line(x, pr.zB - h * flank);
      line(x, pr.zs + pr.r + 0.1);
      rapid(xOut);
      pos = { x: xOut, z: pos.z };
    }
    // son paso: tam profil
    rapid(undefined, zIn);
    line(pr.d, pr.zB, comp ? (inner ? 'G41' : 'G42') : '');
    for (let i = 1; i < pr.pts.length; i++) {
      const q = pr.pts[i];
      if (!q.arc) { line(q.x, q.z); continue; }
      const g = inner ? 'G03' : 'G02';
      lines.push(`${g} X${f(q.x)} Z${f(q.z)} R${f(q.arc)} F${f(feed)}`);
      // simülasyon için yay noktaları
      const a = { z: pos.z, rad: pos.x / 2 }, b = { z: q.z, rad: q.x / 2 };
      const cz = a.z, crad = a.rad + (inner ? -q.arc : q.arc);
      const t0 = Math.atan2(a.rad - crad, a.z - cz);
      let t1 = Math.atan2(b.rad - crad, b.z - cz);
      while (t1 - t0 > Math.PI) t1 -= 2 * Math.PI;
      while (t0 - t1 > Math.PI) t1 += 2 * Math.PI;
      for (let j = 1; j <= 8; j++) {
        const t = t0 + ((t1 - t0) * j) / 8;
        moves.push({ type: 'feed', z: cz + q.arc * Math.cos(t), r: crad + q.arc * Math.sin(t), f: feed, cut: true });
      }
      pos = { x: q.x, z: q.z };
    }
    const face = inner ? xOut : Math.max(xOut, pos.x + 1);
    line(face, pr.zs);
    rapid(inner ? Math.max(0, face - 0.5) : face + 2, pr.zs + 1, comp ? 'G40' : '');
    rapid(undefined, zSafe);

    const noseR = num(tool && tool.noseR, 0);
    const checks = [
      [true, `${pr.name}: derinlik ${M.fmtHuman(r3(pr.depth))} mm, genişlik ${M.fmtHuman(r3(pr.width))} mm, R${M.fmtHuman(pr.r)}`]
    ];
    if (pr.limit) checks.push([pr.width <= pr.limit + 0.11, `Toplam genişlik ${M.fmtHuman(r3(pr.width))} ≤ g2 ${M.fmtHuman(pr.limit)} mm`]);
    checks.push([noseR <= pr.r + 1e-6, `Uç radyüsü ${M.fmtHuman(noseR)} ≤ kanal radyüsü ${M.fmtHuman(pr.r)}`]);
    checks.push([true, comp ? 'Takım burnu telafisi açık: ofset sayfasında R ve T girili olmalı' : 'Telafi kapalı: rampa ve yayda uç radyüsü kadar sapma olur']);
    checks.push([true, 'Takım rampaya ve alna girebilmeli (35° uç veya kopyalama kalemi)']);
    if (inner) M.boreSafe(lines, moves, 2);
    return { lines, moves, checks, summary: `${inner ? 'İç' : 'Dış'} boşaltma kanalı ${pr.name}, omuz Z${M.fmtHuman(pr.zs)}.` };
  }

  PC.Relief = { D76, D509, profile, generate };
  if (typeof module !== 'undefined' && module.exports) module.exports = PC.Relief;
})(typeof window !== 'undefined' ? window : globalThis);
