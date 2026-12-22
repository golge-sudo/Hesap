/*
 * Torna diş çekme (G76 / G92 / G32) ve torna merkez kılavuzu hesapları.
 * Saf fonksiyonlar: DOM'a dokunmaz, arayüz değerleri metin olarak gelir (virgül/nokta kabul),
 * sonuç { lines, info, checks, hints } ya da { error, hints } döner.
 */
(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  const fmt = (n) => PC.Math.fmtCNC(n);
  const fd = (n) => PC.Math.fmtHuman(n);
  const num0 = (v) => {
    const x = parseFloat(String(v).replace(',', '.'));
    return Number.isFinite(x) ? x : null;
  };
  const numOr = (v, d) => { const x = num0(v); return x === null ? d : x; };
  const pad2 = (n) => String(Math.max(0, Math.min(99, Math.round(n)))).padStart(2, '0');
  const safeName = (s) => String(s).replace(/[^A-Za-z0-9.\/x-]/g, '').toUpperCase();

  // Kaba paso planı: her pasoda kümülatif derinlik dq*sqrt(n) (sabit kesit alanı), min paso dmin
  function sched(H, fin, dq, dmin) {
    const hr = Math.max(H - fin, 0), out = [];
    let cum = 0, n = 0;
    while (cum < hr - 1e-9 && n < 300) {
      n++;
      const inc = Math.max(dq * Math.sqrt(n) - cum, dmin, 1e-4);
      cum = Math.min(cum + inc, hr);
      out.push(cum);
    }
    return out;
  }

  // Diş bilgisi: tablo satırı + profil biçimi. std 'MAN' ise elle girilecek (D/P null)
  function threadInfo(std, name) {
    if (std === 'MAN') return { std, name: 'Elle', D: null, P: null, form: 'M', drill: null, tpi: 0 };
    const sp = PC.Threads.getThreadSpec(std, name);
    return {
      std, name: sp.name, D: sp.D, P: sp.P, drill: sp.drill, tpi: sp.tpi,
      form: PC.Threads.threadForm(std)
    };
  }

  /*
   * p: { side:'od'|'id', shape:'dd'|'kd'|'ca', cycle:'g76'|'g76a'|'g92'|'g32',
   *      std, name, manForm, D, P, N, L, zA, h, clr, lin, ang, rpm, taperN, taperDir:'b'|'k',
   *      fin, dq, dmin, mfin, hand:'R'|'L', shift:'z'|'q', chamfer, method, zmax }
   */
  function calcThreadTurn(p) {
    const od = p.side === 'od', sh = p.shape, cy = p.cycle;
    const hints = {};
    const fail = (m) => ({ error: m, hints });
    const man = p.std === 'MAN';
    const ti = threadInfo(p.std, p.name);
    let D = num0(p.D), P = num0(p.P);
    if (!man) {
      if (D === null) D = ti.D;
      if (P === null) P = ti.P;
      hints.D = ti.D; hints.P = ti.P;
    }
    if (!(D > 0) || !(P > 0)) return fail('Büyük Ø ve hatve girilmeli.');
    const form = man ? p.manForm : ti.form;
    const N = sh === 'ca' ? Math.max(1, Math.round(numOr(p.N, 2))) : 1;
    const lead = P * N, L = num0(p.L), zA = numOr(p.zA, 0);
    if (!(L > 0)) return fail('Diş boyu L > 0 olmalı.');
    const hStd = PC.Threads.threadDepth(form, od ? 'od' : 'id', P);
    let h = num0(p.h);
    if (!(h > 0)) h = hStd;
    hints.hStd = hStd;
    const clr = Math.max(0, numOr(p.clr, 2)), linAuto = Math.max(3 * lead, 2);
    let lin = num0(p.lin);
    if (lin === null || lin < 0) lin = linAuto;
    hints.linAuto = linAuto;
    let ang = p.ang;
    if (ang === 'auto') ang = String(form === 'W' ? 55 : (form === 'T' ? 30 : (form === 'A' ? 29 : 60)));
    ang = parseInt(ang, 10);
    const rpm = num0(p.rpm);
    if (!(rpm > 0)) return fail('Devir > 0 olmalı.');
    const tp = sh === 'kd', Nt = num0(p.taperN);
    if (tp && !(Nt > 0)) return fail('Konik oranı N > 0 olmalı.');
    const sgn = tp ? (p.taperDir === 'b' ? 1 : -1) : 0, slope = tp ? 1 / Nt : 0;
    const fin = Math.min(Math.max(numOr(p.fin, 0.05), 0), h * 0.9);
    const dqAuto = Math.max(0.05, Math.round(h * 0.25 * 100) / 100);
    let dq = num0(p.dq);
    if (!(dq > 0)) dq = dqAuto;
    hints.dqAuto = dqAuto;
    const dmin = Math.max(0, numOr(p.dmin, 0.1)), mfin = Math.max(1, Math.round(numOr(p.mfin, 1))), left = p.hand === 'L';
    const rough = sched(h, fin, dq, dmin), depths = rough.slice();
    for (let i = 0; i < mfin; i++) depths.push(h);
    const D1 = (form === 'T' || form === 'A') ? D - P : D - 2 * h, Dmax = D1 + 2 * h;
    const xsAt = (c) => (od ? D - 2 * c : D1 + 2 * c), Xs0 = od ? D : D1, xeOff = sgn * slope * L, ze = zA - L;
    const Xa = od ? Xs0 + 2 * clr : Xs0 - 2 * clr;
    const Rcyc = tp ? -sgn * slope * (lin + L) / 2 : 0, Xfin = xsAt(h) + xeOff;
    const shiftQ = sh === 'ca' && p.shift === 'q' && cy !== 'g76';
    const L2 = [
      '(DIS CEKME ' + (od ? 'DIS' : 'IC') + ' ' + safeName(ti.name) + ' P' + fmt(P) + (N > 1 ? ' X' + N + ' AGIZ' : '') + ')',
      'G97 S' + Math.round(rpm) + ' ' + (left ? 'M04' : 'M03')
    ];
    const q = (j) => (shiftQ ? Math.round(360000 * j / N) : 0);
    for (let j = 0; j < N; j++) {
      const zsj = zA + lin + (sh === 'ca' && !shiftQ ? j * P : 0), qj = q(j);
      if (N > 1) L2.push('(' + (j + 1) + '. AGIZ)');
      L2.push('G00 X' + fmt(Xa) + ' Z' + fmt(zsj));
      if (cy === 'g76') {
        L2.push('G76 P' + pad2(mfin) + pad2(numOr(p.chamfer, 0)) + pad2(ang) + ' Q' + Math.round(dmin * 1000) + ' R' + fmt(fin));
        L2.push('G76 X' + fmt(Xfin) + ' Z' + fmt(ze) + (tp ? ' R' + fmt(Rcyc) : '') + ' P' + Math.round(h * 1000) + ' Q' + Math.round(dq * 1000) + ' F' + fmt(lead));
      } else if (cy === 'g76a') {
        L2.push('G76 X' + fmt(Xfin) + ' Z' + fmt(ze) + (tp ? ' I' + fmt(Rcyc) : '') + ' K' + fmt(h) + ' D' + fmt(dq) + ' A' + ang + ' F' + fmt(lead) + ' P' + p.method + (qj ? ' Q' + qj : ''));
      } else if (cy === 'g92') {
        depths.forEach((c, i) => {
          const xe = xsAt(c) + xeOff;
          L2.push((i === 0 ? 'G92 ' : '') + 'X' + fmt(xe) + (i === 0 ? ' Z' + fmt(ze) : '') + (tp ? ' R' + fmt(Rcyc) : '') + (i === 0 ? ' F' + fmt(lead) : '') + (qj ? ' Q' + qj : ''));
        });
      } else {
        depths.forEach((c) => {
          const xs = xsAt(c) - sgn * slope * lin, xe = xsAt(c) + xeOff;
          L2.push('G00 X' + fmt(xs));
          L2.push('G32 ' + (tp ? 'X' + fmt(xe) + ' ' : '') + 'Z' + fmt(ze) + ' F' + fmt(lead) + (qj ? ' Q' + qj : ''));
          L2.push('G00 X' + fmt(Xa));
          L2.push('G00 Z' + fmt(zsj));
        });
      }
      if (cy === 'g76' || cy === 'g76a' || cy === 'g92') L2.push('G00 X' + fmt(Xa));
    }

    const vc = Math.PI * D * rpm / 1000;
    const info = [
      ti.name + ': Ø' + fd(D) + ', hatve ' + fd(P) + (ti.tpi ? ' (' + fd(ti.tpi) + ' TPI)' : '') + (N > 1 ? ', ' + N + ' ağızlı, hatve×ağız = ' + fd(lead) : '') + ', profil açısı ' + ang + '°',
      'Diş derinliği h = ' + fd(h) + ' (standart ' + fd(hStd) + '), ' + (od ? 'diş dibi Ø ' + fd(D - 2 * h) : 'ön delik Ø (küçük çap) ' + fd(D1) + ', büyük çap ' + fd(Dmax)),
      'Son çap (diş sonunda) X' + fd(Xfin) + (tp ? ', konik 1:' + fd(Nt) + ', R' + fd(Rcyc) : ''),
      'Paso: ' + rough.length + ' kaba + ' + mfin + ' finiş = ' + depths.length + ' (ilk paso ' + fd(dq) + ', min ' + fd(dmin) + ', finiş payı ' + fd(fin) + ')',
      'Kesme hızı ' + fd(vc) + ' m/dk (S' + Math.round(rpm) + '), Z hızı ' + fd(lead * rpm) + ' mm/dk'
    ];
    if (cy === 'g92' || cy === 'g32') info.push('Paso derinlikleri: ' + depths.slice(0, 14).map(fd).join(', ') + (depths.length > 14 ? '…' : ''));
    if (sh === 'ca' && cy === 'g76') info.push('G76 iki satırda başlangıç açısı Q yok, ağızlar Z kaydırmayla ayrılır.');
    if (shiftQ) info.push('Ağız kaydırma Q açısıyla: Q' + q(1) + ' = ' + fd(360 / N) + '° (0.001° birim).');

    const checks = [
      [Math.abs((rough.length ? rough[rough.length - 1] : 0) + fin - h) < 1e-6 || h <= fin, 'Paso derinliklerinin toplamı diş derinliğine eşit'],
      [lin >= 3 * lead - 1e-9, 'Giriş mesafesi ≥ 3 × hatve (öneri, ' + fd(lin) + ' / ' + fd(3 * lead) + ')'],
      [dq <= h + 1e-9, 'İlk paso derinliği ≤ diş derinliği'],
      [h > 0 && h < P * 1.5, 'Diş derinliği makul (h < 1.5 × hatve)']
    ];
    const zm = num0(p.zmax);
    if (zm > 0) checks.push([lead * rpm <= zm, 'Z hızı sınırı içinde (' + fd(lead * rpm) + ' / ' + fd(zm) + ')']);
    if (cy === 'g76') checks.push([numOr(p.chamfer, 0) >= 0 && numOr(p.chamfer, 0) <= 99, 'Çıkış pahı r 0-99 arasında']);
    if (od) checks.push([Xfin > 0, 'Diş dibi çapı > 0']); else checks.push([D1 > 0, 'Ön delik çapı > 0']);
    return { lines: L2, info, checks, hints };
  }

  /*
   * Torna ekseninde (merkez) kılavuz. p: { std, name, dep, z0, cs, rc, vc, nx,
   *   cycle:'g84r'|'g84f'|'g32', hand:'R'|'L', fmode:'G99'|'G98', X, m29 }
   */
  function calcTurnTap(p) {
    const fail = (m) => ({ error: m });
    const ti = threadInfo(p.std, p.name), D = ti.D, P = ti.P;
    const dep = num0(p.dep), z0 = numOr(p.z0, 0), cs = num0(p.cs), rc = num0(p.rc), vc = num0(p.vc), nx = num0(p.nx);
    if (!(dep > 0) || cs === null || rc === null || !(vc > 0) || !(nx > 0)) {
      return fail('Derinlik, mesafeler, Vc ve max devir girilmeli (> 0).');
    }
    const rpm = Math.floor(Math.min(1000 * vc / (Math.PI * D), nx)), cy = p.cycle, left = p.hand === 'L', g99 = p.fmode === 'G99';
    const F = g99 ? P : rpm * P, Fs = F.toFixed(3), zs = z0 + cs, zb = z0 - dep, Rv = rc - cs, Xv = num0(p.X), m29 = String(p.m29 || '').trim();
    const L = ['(KILAVUZ ' + safeName(ti.name) + ' P' + fmt(P) + ')'];
    const spin = left ? 'M04' : 'M03';
    if (cy === 'g32') {
      L.push('G97 S' + rpm + ' ' + spin);
      L.push('G00 ' + (Xv !== null ? 'X' + fmt(Xv) + ' ' : 'X0. ') + 'Z' + fmt(zs));
      L.push('G32 Z' + fmt(zb) + ' F' + P.toFixed(3));
      L.push('M05');
      L.push(left ? 'M03' : 'M04');
      L.push('G32 Z' + fmt(zs) + ' F' + P.toFixed(3));
      L.push('M05');
    } else {
      L.push('G97 S' + rpm + ' ' + spin);
      L.push('G00 ' + (Xv !== null ? 'X' + fmt(Xv) + ' ' : '') + 'Z' + fmt(zs));
      if (cy === 'g84r') L.push((m29 || 'M29') + ' S' + rpm);
      L.push(p.fmode + ' G84 ' + (Xv !== null ? 'X' + fmt(Xv) + ' ' : '') + 'Z' + fmt(zb) + ' R' + fmt(Rv) + ' F' + Fs);
      L.push('G80');
    }
    const info = [
      ti.name + ': Ø' + fd(D) + ', hatve ' + fd(P) + (ti.tpi ? ' (' + fd(ti.tpi) + ' TPI)' : ''),
      'Ön delik Ø' + fd(ti.drill) + ', devir ' + rpm + (1000 * vc / (Math.PI * D) > nx ? ' (max devire takıldı)' : '') + ', F ' + Fs + (g99 ? ' mm/dev' : ' mm/dk')
    ];
    if (cy !== 'g32') info.push('R = ' + fd(Rv) + ' (başlangıç seviyesinden R noktasına, artımlı), dip Z ' + fd(zb));
    const checks = [
      [cs > rc && rc >= 0, 'Başlangıç mesafesi > R mesafesi ≥ 0'],
      [dep > 0, 'Derinlik > 0'],
      [1000 * vc / (Math.PI * D) <= nx + 1e-9, 'Devir max devire takılmadı']
    ];
    if (cy === 'g84f') checks.push([true, 'Kayan tutucu gerekir (M29 yok)']);
    return { lines: L, info, checks };
  }

  PC.ThreadCycles = { sched, threadInfo, calcThreadTurn, calcTurnTap };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.ThreadCycles;
  }
})(typeof window !== 'undefined' ? window : globalThis);
