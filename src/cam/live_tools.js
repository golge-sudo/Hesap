(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  const POLAR_PROFILES = {
    mori: ['G112', '', 'G113', 'M329'],
    fanuc: ['G12.1', 'G18', 'G13.1', 'M29'],
    tak: ['G12.1', 'G18', 'G13.1', 'M29'],
    doo: ['G12.1', 'G18', 'G13.1', 'M29'],
    doosan: ['G12.1', 'G18', 'G13.1', 'M29'],
    mitsubishi: ['G12.1', 'G18', 'G13.1', 'M29'],
    siemens: ['TRANSMIT', 'G17', 'TRAFOOF', 'M29'],
    cmz: ['', '', '', '']
  };

  // G112 bloğunda modal tekrarlar yazılmaz (G01 ve değişmeyen X/C). Telafi ve yay satırlarına dokunulmaz.
  function shortPolar(lines) {
    let on = false, g = '', X = null, C = null;
    return lines.map((line) => {
      if (/^G112\b/.test(line)) { on = true; g = ''; X = C = null; return line; }
      if (/^G113\b/.test(line)) on = false;
      if (!on) return line;
      let out = line;
      const code = (line.match(/\bG0?([0-3])\b/) || [])[1];
      const x = (line.match(/\bX(-?[\d.]+)/) || [])[1], c = (line.match(/\bC(-?[\d.]+)/) || [])[1];
      if (/^G0?1 /.test(line)) {
        if (g === '1') out = out.replace(/^G0?1 /, '');
        if (x !== undefined && X !== null && Number(x) === X) out = out.replace(/\bX-?[\d.]+ ?/, '');
        if (c !== undefined && C !== null && Number(c) === C) out = out.replace(/\bC-?[\d.]+ ?/, '');
      }
      if (code !== undefined) g = code;
      if (x !== undefined) X = Number(x);
      if (c !== undefined) C = Number(c);
      return out.trim();
    }).filter((l, n) => l !== '' || lines[n] === '');
  }

  function calcPolygon(p) {
    const M = PC.Math;
    const PI = M.PI;
    const fmt = M.fmtCNC;

    const N = M.parseNum(p.n, NaN);
    const S = M.parseNum(p.s, NaN);
    const D = M.parseNum(p.d, NaN);
    const pay = M.parseNum(p.pay, 0.5);
    const ap = M.parseNum(p.ap, 3);
    const zs = M.parseNum(p.zs, 2);
    const z0 = M.parseNum(p.z0, 0);
    const z1 = M.parseNum(p.z1, -5);
    const F = M.parseNum(p.f, 150);
    if (!(F > 0)) return { error: 'İlerleme F sıfırdan büyük olmalı.', lines: [], checks: [], summary: '', moves: [] };
    const fp = M.parseNum(p.fp, 0.2); // finiş payı, ilerleme değil
    const pt = p.pt || 'm';
    const pd = pt === 's' ? Math.abs(z1 - z0) : M.parseNum(p.pd, 2.5);
    const c0 = M.parseNum(p.c0, 0) || 0;
    const t = +(p.st || 1);
    const v = +(p.lead || 1);
    const inner = p.io === 'i';
    const cd = p.cd || 'p';

    const prof = POLAR_PROFILES[p.mach || 'mori'] || POLAR_PROFILES.mori;
    const onCode = p.on !== undefined ? p.on : prof[0];
    const plCode = p.pl !== undefined ? p.pl : prof[1];
    const offCode = p.off !== undefined ? p.off : prof[2];
    const prep = (p.pprep || '').trim();

    if (!t || !v) {
      return { error: 'Ölçü türü ve giriş türü seçilmeli.', lines: [], checks: [], summary: '', moves: [] };
    }

    const bad =
      [N, S, D, pay, ap, zs, z0, z1, pd, F].some((x) => !Number.isFinite(x)) ||
      !Number.isInteger(N) || N < 3 || N > 12 ||
      S <= 0 || D <= 0 || pd <= 0 || z0 === z1 || (pt === 'r' && !(fp > 0));

    if (bad) {
      return {
        error: 'Eksik veya hatalı değer: kenar sayısı 3-12 tam sayı, ölçüler > 0, Z son ≠ Z yüzey olmalı.',
        lines: [], checks: [], summary: '', moves: []
      };
    }

    const a = t === 1 ? S / 2 : (S / 2) * Math.cos(PI / N);
    const Rc = a / Math.cos(PI / N);
    const h = a * Math.tan(PI / N);
    const R = D / 2;
    const arcR = Math.max(R + pay, 2 * R);
    const q = R + pay;

    const auto = inner ? Math.floor((2 * a - 1) * 10 + 1e-9) / 10 : Math.ceil((2 * Rc + 0.05) * 10 - 1e-9) / 10;
    let raw = M.parseNum(p.raw, null);
    if (!(raw > 0)) raw = auto;

    const V = [];
    for (let k = 1; k <= N; k++) {
      const th = ((2 * k - 1) * PI) / N;
      V.push([Rc * Math.cos(th), Rc * Math.sin(th)]);
    }

    const nP = Math.ceil(Math.abs(z1 - z0) / pd - 1e-9);
    const stp = (z1 - z0) / nP;
    const Z = (i) => z0 + stp * i;
    const P = (pt2) => 'X' + fmt(2 * pt2[0]) + ' C' + fmt(pt2[1]);
    const rf = pt === 'r';
    const aS = rf ? (inner ? a - fp : a + fp) : a;
    const sg = inner ? -1 : 1;
    const eF = Math.min(q, 0.9 * h);

    const VS = [];
    for (let k = 1; k <= N; k++) {
      const th = ((2 * k - 1) * PI) / N;
      const r = aS / Math.cos(PI / N);
      VS.push([r * Math.cos(th), r * Math.sin(th)]);
    }

    const geo = (aa, ax) =>
      inner
        ? v === 1
          ? { pp: [aa - arcR - ax, arcR], xp: [aa - arcR - ax, -arcR] }
          : { pp: [aa - q - ax, 0], xp: [aa - q - ax, -Math.min(q, 0.9 * aa * Math.tan(PI / N))] }
        : v === 1
          ? { pp: [aa + arcR + ax, -arcR], xp: [aa + arcR + ax, arcR] }
          : { pp: [aa + q + ax, -q], xp: [aa + q + ax, q] };

    const apE = inner
      ? Math.max(0, Math.min(ap, (v === 1 ? aS - arcR : aS - q) - 1))
      : Math.max(ap, raw / 2 + R + 1 - (v === 1 ? aS + arcR : aS + q));

    const pp = geo(aS, apE).pp;
    const xp = geo(rf ? a : aS, rf ? apE + fp : apE).xp;

    const L = prep ? [prep] : [];
    L.push('G98', 'G00 X' + fmt(2 * pp[0]) + ' Z' + fmt(zs) + ' C' + fmt(c0), 'G00 Z' + fmt(Z(1)));
    if ((plCode || '').trim()) L.push(plCode.trim());
    L.push((onCode || '').trim() || '(POLAR ACMA KODU GIRILMEDI)');
    const iOn = L.length;
    L.push('G01 ' + P(pp) + ' F' + fmt(F));

    const lapV = (W) => W.forEach((pt2) => L.push('G01 ' + P([pt2[0], sg * pt2[1]])));
    const emit = (aa, Vv, zl, first, ax) => {
      const gg = geo(aa, ax);
      const m = zl.length;
      const ee = Math.min(q, 0.9 * aa * Math.tan(PI / N));
      if (!first) L.push('G01 ' + P(gg.pp));
      if (!inner && v === 1) {
        L.push('G42 G01 ' + P([aa + arcR, -arcR]));
        L.push('G02 ' + P([aa, 0]) + ' R' + fmt(arcR));
      } else if (!inner) {
        L.push('G42 G01 ' + P([aa, -q]));
      } else if (v === 1) {
        L.push('G42 G01 ' + P([aa - arcR, arcR]));
        L.push('G02 ' + P([aa, 0]) + ' R' + fmt(arcR));
      } else {
        L.push('G42 G01 ' + P([aa, 0]));
      }
      const xd = aa + q + ax + R;
      for (let i = 0; i < m; i++) {
        lapV(Vv);
        const more = i < m - 1;
        const zn = more ? 'G01 Z' + fmt(zl[i + 1]) : '';
        if (!inner && v === 1) {
          L.push('G01 ' + P([aa, 0]));
          if (more) L.push(zn);
        } else if (!inner) {
          L.push('G01 ' + P([aa, q]));
          if (more) {
            L.push('G01 ' + P([xd, q]));
            L.push(zn);
            L.push('G01 ' + P([xd, -q]));
            L.push('G01 ' + P([aa, -q]));
          }
        } else if (v === 1) {
          L.push('G01 ' + P([aa, 0]));
          if (more) L.push(zn);
        } else {
          L.push('G01 ' + P([aa, -ee]));
          if (more) L.push(zn);
        }
      }
      if (!inner && v === 1) L.push('G02 ' + P([aa + arcR, arcR]) + ' R' + fmt(arcR));
      if (inner && v === 1) L.push('G02 ' + P([aa - arcR, -arcR]) + ' R' + fmt(arcR));
      L.push('G40 G01 ' + P(gg.xp));
    };

    const zlev = [];
    for (let i = 1; i <= nP; i++) zlev.push(Z(i));
    emit(aS, VS, zlev, true, apE);
    if (rf) emit(a, V, [z1], false, apE + fp);
    const iOff = L.length;
    L.push((offCode || '').trim() || '(POLAR KAPAMA KODU GIRILMEDI)');
    L.push('G00 Z' + fmt(zs));

    const mir = (inner && cd === 'p') || (!inner && cd === 'm');
    if (mir) {
      for (let i = iOn; i < iOff; i++) {
        L[i] = L[i]
          .replace(/C(-?\d*\.?\d*)/, (m, c) => 'C' + fmt(-parseFloat(c)))
          .replace('G02', 'G03')
          .replace('G42', 'G41');
      }
    }

    const dpp = Math.hypot(pp[0], pp[1]);
    const ch = inner
      ? [
          [a > R, 'Çokgen takıma sığıyor (a > takım yarıçapı)'],
          [raw <= 2 * a, 'Ön delik ≤ anahtar ölçüsü (' + fmt(raw) + ' / ' + fmt(2 * a) + ')'],
          [D + 1 <= raw, 'Takım ön deliğe sığıyor (Ø' + fmt(D) + ' + 1 ≤ ' + fmt(raw) + ')'],
          [dpp + R <= raw / 2, 'Yaklaşma noktası ön delik içinde'],
          [v !== 1 || arcR <= aS, 'Giriş yayı çokgenin içinde (yay R ≤ a)'],
          [pp[0] >= 1 - 1e-9, 'Yaklaşma noktası merkezden uzak (X ≥ 1)'],
          [nP <= 6, 'Paso sayısı ≤ 6 (' + nP + ')'],
          [apE >= R, 'Yaklaşma mesafesi ≥ takım yarıçapı (öneri)'],
          [(zs - z0) * (z0 - z1) > 0, 'Güvenli Z, kesim yönünün karşı tarafında']
        ]
      : [
          [raw >= 2 * Rc, 'Ham çap ≥ köşe çapı (' + fmt(raw) + ' / ' + fmt(2 * Rc) + ')'],
          [pp[0] - R > raw / 2, 'Yaklaşma noktasında takım hammaddeye değmiyor (değerse yaklaşma mesafesini artır)'],
          [nP <= 6, 'Paso sayısı ≤ 6 (' + nP + ')'],
          [apE >= R, 'Yaklaşma mesafesi ≥ takım yarıçapı (öneri)'],
          [(zs - z0) * (z0 - z1) > 0, 'Güvenli Z, kesim yönünün karşı tarafında']
        ];

    const summary =
      (inner ? 'İç kontur. ' : '') +
      (mir ? 'Ayna M3 yönü, G41. ' : '') +
      'Anahtar ölçüsü ' + fmt(2 * a) + ', köşe çapı ' + fmt(2 * Rc) + ', ' + nP + ' paso (adım ' + fmt(Math.abs(stp)) + ')' +
      (rf ? ', kaba + finiş (pay ' + fmt(fp) + ')' : pt === 's' ? ', tek paso' : '') +
      (!inner && apE > ap + 1e-9 ? ', yaklaşma mesafesi hammaddeye değmemesi için ' + fmt(apE) + ' yapıldı' : '') +
      (inner && apE < ap - 1e-9 ? ', yaklaşma mesafesi merkeze çok yakın olmaması için ' + fmt(apE) + ' yapıldı' : '');

    // Build 2D lathe cross-section simulation moves for the main turning simulator
    const moves = [
      { type: 'rapid', z: zs, r: pp[0] },
      { type: 'rapid', z: Z(1), r: pp[0] },
      { type: 'feed', z: z1, r: a, f: F, cut: true },
      { type: 'rapid', z: zs, r: pp[0] }
    ];

    return {
      lines: shortPolar(L),
      checks: ch,
      summary,
      autoRaw: auto,
      moves,
      preview: { inner, raw, V, a, aS, arcR, q, v, rf, mir, pp, xp, dpp, Rc, eF }
    };
  }

  function calcDrillTap(p, isTap) {
    const M = PC.Math;
    const PI = M.PI;
    const fmt = M.fmtCNC;
    const fd = M.fmtHuman;
    const A = PC.Threads.INCH_MM;

    const dir = p.dir || 'face';
    if (!dir) return { error: 'Delik yönü seçilmeli.', lines: [], checks: [], summary: '', info: '', moves: [] };

    const rad = dir === 'rad';
    const th = PC.Threads.getThreadSpec(p.std || 'M', p.name || 'M8');

    const n = M.parseNum(p.n, NaN);
    const a0 = M.parseNum(p.a0, 0) || 0;
    const dep = M.parseNum(p.dep, NaN);
    const bt = isTap ? 0 : (M.parseNum(p.bt, 0) || 0);
    const cs = M.parseNum(p.cs, NaN);
    const rc = M.parseNum(p.rc, NaN);
    const vc = M.parseNum(p.vc, NaN);
    const nx = M.parseNum(p.nx, NaN);
    const qq = isTap ? 0 : (M.parseNum(p.qq, 0) || 0);
    const Dn = isTap ? th.D : M.parseNum(p.D, NaN);

    let pit = M.parseNum(p.pitch, null);
    if (!(pit > 0)) pit = th.P;
    let drl = M.parseNum(p.drillOverride, null);
    if (!(drl > 0)) drl = th.drill;

    const fz = M.parseNum(p.fz, NaN);
    const ta = M.parseNum(p.ta, 118);
    const pc = M.parseNum(p.pcd, NaN);
    const z0 = M.parseNum(p.z0, NaN);
    const Dp = M.parseNum(p.partD, NaN);
    const zp = M.parseNum(p.zPos, NaN);

    const need = [n, dep, cs, rc, vc, nx, Dn].concat(isTap ? [] : [fz, ta]).concat(rad ? [Dp, zp] : [pc, z0]);
    if (
      need.some((x) => !Number.isFinite(x)) ||
      !Number.isInteger(n) || n < 1 || dep <= 0 || vc <= 0 || nx <= 0 || Dn <= 0 ||
      (rad && Dp <= 0) || (!isTap && (fz <= 0 || ta <= 0 || ta >= 180))
    ) {
      return {
        error: 'Eksik veya hatalı değer (delik sayısı tam sayı ≥ 1, ölçüler > 0).',
        lines: [], checks: [], summary: '', info: '', moves: []
      };
    }

    const rawN = (1000 * vc) / (PI * Dn);
    if (Math.min(rawN, nx) < 1) return { error: 'Hesaplanan devir 1 altında: Vc, max devir ve çapı kontrol edin.', lines: [], moves: [], checks: [] };
    const rpm = Math.floor(Math.min(rawN, nx));
    const tip = isTap ? 0 : (Dn / 2) / Math.tan((ta * PI) / 360);
    const prog = dep + tip + bt;
    const f = isTap ? rpm * pit : rpm * fz;
    const Rv = rc - cs;
    const ang = (i) => {
      let x = (a0 + (360 * i) / n) % 360;
      if (x < 0) x += 360;
      return x;
    };

    const zs = z0 + cs;
    const zb = z0 - prog;
    const Xs = Dp + 2 * cs;
    const xb = Dp - 2 * prog;
    const ff = isTap ? f.toFixed(3) : fmt(f);
    // Alın merkezinde (X0) sabit takım, iş mili döner: C yazılmaz, tek delik
    const center = !rad && pc === 0;
    const cw = (a) => (center ? '' : ' C' + fmt(a));
    const L = [];
    const prep = (p.prep || '').trim();
    const ms = String(p.rigidM || '').trim();
    if (prep) L.push(prep);
    L.push('G98');

    const left = isTap && p.hand === 'L';
    const code = rad ? (isTap ? 'G88' : 'G87') : (isTap ? 'G84' : 'G83');
    const Rout = rad && p.radRUnit === 'D' ? 2 * Rv : Rv;
    const tail = ' R' + fmt(Rout) + (qq > 0 ? ' Q' + Math.round(qq * 1000) : '') + ' F' + ff;

    L.push(rad ? 'G00 X' + fmt(Xs) + ' Z' + fmt(zp) + ' C' + fmt(ang(0)) : 'G00 X' + fmt(pc) + ' Z' + fmt(zs) + cw(ang(0)));
    if (left) L.push((p.lon || '').trim() || '(SOL DIS ACMA KODU GIRILMEDI)');
    // delmede rijit kod yazılmaz, takım devri yönüyle birlikte başlatılır
    L.push(isTap ? 'S' + rpm + (ms ? ' ' + ms : '') : 'G97 S' + rpm + (!rad && !pc ? ' M03' : ' M13'));
    L.push(rad ? code + ' Z' + fmt(zp) + ' C' + fmt(ang(0)) + ' X' + fmt(xb) + tail : code + ' X' + fmt(pc) + cw(ang(0)) + ' Z' + fmt(zb) + tail);
    for (let i = 1; i < n && !center; i++) L.push('C' + fmt(ang(i)));
    L.push('G80');
    if (left) L.push((p.loff || '').trim() || '(SOL DIS KAPAMA KODU GIRILMEDI)');
    L.push(rad ? 'G00 X' + fmt(Xs) : 'G00 Z' + fmt(zs));
    L.push('G99'); // G98 modal kalmasın

    const ch = [
      [rawN <= nx, 'Devir sınıra takılmadı (' + Math.round(rawN) + ' hesaplanan / ' + nx + ' max)'],
      [cs > rc && rc >= 0, 'Başlangıç mesafesi > R mesafesi ≥ 0'],
      [isTap || qq <= 0 || qq <= prog, 'Gagalama Q ≤ program derinliği'],
      [!rad || prog <= Dp / 2, 'Delik dibi merkezi geçmiyor']
    ];

    let info = '';
    if (isTap) {
      const sd = th.std;
      const w55 = sd === 'G' || sd === 'BSW' || sd === 'BSF';
      const minor = w55 ? th.D - 1.280654 * th.P : (sd === 'NPT' ? null : th.D - 1.0825 * th.P);
      let pct = null;
      if (sd === 'UNC' || sd === 'UNF') pct = ((th.Din - drl / A) * th.tpi) / 0.01299;
      else if (sd === 'M' || sd === 'MF') pct = ((th.D - drl) * 76.98) / th.P;
      else if (w55) pct = ((th.D - drl) / (1.280654 * th.P)) * 100;
      info =
        th.name + ': büyük Ø ' + fd(th.D) + ', hatve ' + fd(th.P) +
        (th.tpi ? ' (' + fd(th.tpi) + ' TPI)' : '') +
        (minor ? ', iç diş küçük Ø ' + fd(minor) : '') +
        '. Ön delik ' + (th.dn && drl === th.drill ? th.dn + ' = ' : '') + 'Ø' + fd(drl) +
        (pct !== null ? ', yaklaşık %' + Math.round(pct) + ' diş' : '') + '.' +
        (sd === 'NPT' ? ' Konik diş (1/16): konik kılavuz kullan, derinlik kılavuz boyuna göre.' : '') +
        (sd === 'G' ? ' Silindirik boru dişi (G, 55°).' : '') +
        ((sd === 'BSW' || sd === 'BSF') && drl === th.drill
          ? (th.src === 'h'
            ? ' Ön delik %75 formülüyle hesaplandı (D − 0.96·P), kaynak tablolarında bu ölçü yok veya ±0.1 mm farklı.'
            : ' Ön delik kaynak tablolarına göre, tablolar arasında ±0.1 mm fark olabilir.')
          : '') +
        (w55 ? ' 55° Whitworth.' : '');
    }

    const summary =
      (isTap ? 'Ön delik Ø' + fmt(drl) + ', hatve ' + fmt(pit) + ', ' : 'Uç boyu ' + fmt(tip) + ', program derinliği ' + fmt(prog) + ', ') +
      'devir ' + rpm + ', F ' + ff;

    const moves = rad
      ? [
          { type: 'rapid', z: zp, r: Xs / 2 },
          { type: 'feed', z: zp, r: xb / 2, f, cut: true },
          { type: 'rapid', z: zp, r: Xs / 2 }
        ]
      : [
          { type: 'rapid', z: zs, r: pc / 2 },
          { type: 'feed', z: zb, r: pc / 2, f, cut: true },
          { type: 'rapid', z: zs, r: pc / 2 }
        ];

    return {
      lines: L,
      checks: ch,
      summary,
      info,
      autoPitch: th.P,
      rpm,
      moves
    };
  }

  function calcFlats(p) {
    const M = PC.Math;
    const fmt = M.fmtCNC;
    const fd = p.fd || '';
    if (!fd) return { error: 'Takım yönü seçilmeli.', lines: [], checks: [], summary: '', moves: [] };

    const rad = fd === 'rad' || fd === 'rady';
    const uy = fd === 'rady' || fd === 'axy';
    const pso = M.parseNum(p.fso, 70);
    const yl = M.parseNum(p.fyl, 0) || 0;
    const Dh = M.parseNum(p.fh, NaN);
    const S = M.parseNum(p.fs, NaN);
    const n = M.parseNum(p.fn, NaN);
    const D = M.parseNum(p.fD, NaN);
    const z0 = M.parseNum(p.fz0, NaN);
    const z1 = M.parseNum(p.fz1, NaN);
    const pd = M.parseNum(p.fpd, 3);
    const F = M.parseNum(p.ff, NaN);
    const cs = M.parseNum(p.fcs, NaN);
    const a0 = M.parseNum(p.fa, 0) || 0;
    const clr = M.parseNum(p.fcl, 1) || 0;
    const fpt = p.fpt || 'm';
    const rf = fpt === 'r';
    const fp = M.parseNum(p.ffp, 0.2);

    const prof = POLAR_PROFILES[p.fm || 'mori'] || POLAR_PROFILES.mori;
    const onCode = p.on !== undefined ? p.on : prof[0];
    const plCode = p.pl !== undefined ? p.pl : prof[1];
    const offCode = p.off !== undefined ? p.off : prof[2];

    if (
      [Dh, S, n, D, z0, z1, pd, F, cs].some((x) => !Number.isFinite(x)) ||
      !Number.isInteger(n) || n < 1 || n > 12 ||
      Dh <= 0 || S <= 0 || S >= Dh || D <= 0 || (fpt !== 's' && pd <= 0) || F <= 0 || cs <= 0 || z0 === z1 ||
      (rf && !(fp > 0)) || (fd === 'rady' && !(pso > 0 && pso <= 100))
    ) {
      return {
        error: 'Eksik veya hatalı değer: yüz sayısı 1-12, anahtar ölçüsü < parça Ø, Z yüzey ≠ Z duvar, ölçüler > 0.',
        lines: [], checks: [], summary: '', moves: []
      };
    }

    const R = D / 2;
    const h = (Dh - S) / 2;
    const W = 2 * Math.sqrt((Dh / 2) * (Dh / 2) - (S / 2) * (S / 2));
    const dir = Math.sign(z1 - z0);
    const ang = (i) => (((a0 + (360 * i) / n) % 360) + 360) % 360;
    const L = [];
    const prep = (p.fprep || '').trim();
    if (prep) L.push(prep);
    L.push('G98');

    let nP;
    let nY = 1;
    let ys = [0];

    if (rad) {
      const hr = rf ? Math.max(h - fp, 0) : h;
      nP = fpt === 's' ? 1 : Math.max(1, Math.ceil(hr / pd - 1e-9));
      const Xo = Dh + 2 * cs;
      const zA = z0 - dir * (R + cs);
      const zE = z1 - dir * R;
      const lv = [];
      for (let k = 1; k <= nP; k++) lv.push(Dh - (2 * hr * k) / nP);
      if (rf) lv.push(S);
      if (fd === 'rady' && D < W) {
        const span = W - D;
        const m = Math.max(2, Math.ceil(span / ((D * pso) / 100) - 1e-9) + 1);
        ys = [];
        for (let j = 0; j < m; j++) ys.push(-span / 2 + (span * j) / (m - 1));
      }
      for (let i = 0; i < n; i++) {
        L.push('G00 X' + fmt(Xo) + ' Z' + fmt(zA) + ' C' + fmt(ang(i)));
        if (uy) L.push('G00 Y' + fmt(ys[0]));
        let zt = 0;
        lv.forEach((xk, k) => {
          L.push('G01 X' + fmt(xk) + (i === 0 && k === 0 ? ' F' + fmt(F) : ''));
          const arr = k % 2 === 0 ? ys : ys.slice().reverse();
          arr.forEach((yj, j) => {
            if (uy && j > 0) L.push('G01 Y' + fmt(yj));
            L.push('G01 Z' + fmt(zt++ % 2 === 0 ? zE : zA));
          });
        });
        L.push('G00 X' + fmt(Xo));
        if (uy) L.push('G00 Y0.');
      }
      nY = ys.length;
    } else {
      nP = fpt === 's' ? 1 : Math.ceil(Math.abs(z1 - z0) / pd - 1e-9);
      const xt = S / 2 + R;
      const cr = Math.sqrt((Dh / 2 + R) * (Dh / 2 + R) - xt * xt) + clr;
      const zs = z0 - dir * cs;
      const st = (z1 - z0) / nP;
      const stages = rf ? [xt + fp, xt] : [xt];
      for (let i = 0; i < n && uy; i++) {
        L.push('G00 X' + fmt(2 * stages[0]) + ' Z' + fmt(zs) + ' C' + fmt(ang(i)));
        L.push('G00 Y' + fmt(-cr));
        let cc = -cr;
        let first = true;
        stages.forEach((sx, si) => {
          for (let k = 1; k <= nP; k++) {
            if (si > 0 && k === 1) L.push('G01 X' + fmt(2 * sx));
            L.push('G01 Z' + fmt(z0 + st * k) + (first ? ' F' + fmt(F) : ''));
            first = false;
            cc = cc < 0 ? cr : -cr;
            L.push('G01 Y' + fmt(cc));
          }
        });
        L.push('G00 Z' + fmt(zs), 'G00 Y0.');
      }
      for (let i = 0; i < n && !uy; i++) {
        L.push('G00 X' + fmt(2 * xt) + ' Z' + fmt(zs) + ' C' + fmt(ang(i)));
        if ((plCode || '').trim()) L.push(plCode.trim());
        L.push((onCode || '').trim() || '(POLAR ACMA KODU GIRILMEDI)');
        L.push('G01 X' + fmt(2 * stages[0]) + ' C' + fmt(-cr) + ' F' + fmt(F));
        let cc = -cr;
        stages.forEach((sx, si) => {
          for (let k = 1; k <= nP; k++) {
            if (si > 0 && k === 1) L.push('G01 X' + fmt(2 * sx) + ' C' + fmt(cc));
            L.push('G01 Z' + fmt(z0 + st * k));
            cc = cc < 0 ? cr : -cr;
            L.push('G01 X' + fmt(2 * sx) + ' C' + fmt(cc));
          }
        });
        L.push((offCode || '').trim() || '(POLAR KAPAMA KODU GIRILMEDI)');
        L.push('G00 Z' + fmt(zs));
      }
    }

    const ch = [
      [true, S < Dh * Math.cos(Math.PI / n) ? 'Komşu yüzler kesişiyor (çokgen köşesi oluşur)' : 'Yüzler birbirini kesmiyor'],
      [nP <= 5, 'Paso sayısı ≤ 5 (' + nP + ')']
    ];
    if (uy && yl > 0) {
      const ym = fd === 'rady'
        ? Math.max(...ys.map(Math.abs))
        : Math.sqrt((Dh / 2 + R) * (Dh / 2 + R) - (S / 2 + R) * (S / 2 + R)) + clr;
      ch.push([ym <= yl + 1e-9, 'Y hareketi strok sınırı içinde (±' + fmt(ym) + ' / ' + fmt(yl) + ')']);
    }
    if (rad && !uy) ch.push([D >= W, 'Takım Ø ≥ yüz genişliği (' + fmt(D) + ' / ' + fmt(W) + ')']);

    const summary =
      'Yüz derinliği ' + fmt(h) + ', yüz genişliği ' + fmt(W) + ', ' + nP +
      (rf ? ' kaba paso + finiş (pay ' + fmt(fp) + ')' : fpt === 's' ? ' paso (tek paso)' : ' paso') +
      (rad ? (fd === 'rady' ? ', Y konumu ' + nY : '') : (uy ? ', Y aralığı ±' : ', C aralığı ±') + fmt(Math.sqrt((Dh / 2 + R) * (Dh / 2 + R) - (S / 2 + R) * (S / 2 + R)) + clr));

    const moves = [
      { type: 'rapid', z: z0 + cs, r: Dh / 2 + cs },
      { type: 'feed', z: z1, r: S / 2, f: F, cut: true },
      { type: 'rapid', z: z0 + cs, r: Dh / 2 + cs }
    ];

    return { lines: L, checks: ch, summary, moves };
  }

  PC.LiveTools = {
    POLAR_PROFILES,
    calcPolygon,
    calcDrillTap,
    calcFlats
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.LiveTools;
  }
})(typeof window !== 'undefined' ? window : globalThis);
