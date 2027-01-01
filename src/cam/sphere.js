/* Küre tornalama: dış yarım küre, boyunlu tam küre, iç küresel yuva */
(function () {
  'use strict';
  const PC = (typeof window !== 'undefined' ? window : global).PocketCAM;
  const f = (n) => { const s = String(Math.round(n * 1000) / 1000); return s.includes('.') ? s : s + '.'; };
  function build(p) {
    const e = [], w = [], R = p.D / 2, r = p.noseR, comp = p.comp === 'yes';
    const id = p.type === 'id', full = p.type === 'full';
    const need = (ok, m) => { if (!ok) e.push(m); };
    need([p.D, p.ap, p.f, p.vc, p.smax].every((n) => n > 0) && r >= 0 && p.fin >= 0, 'Sayısal alanları doldurun (sıfırdan büyük).');
    let M = p.D, pts = [];
    if (id) {
      need(p.T > 0 && p.T <= R, 'Yuva derinliği 0 ile küre yarıçapı arasında olmalı (ağzı dar iç küre bu döngüyle yapılamaz).');
      need(p.z0 <= 0, 'Ağız Z değeri 0 veya negatif olmalı.');
      M = 2 * Math.sqrt(Math.max(0, R * R - (R - p.T) ** 2));
      need(p.pre > 0 && p.pre < M, 'Ön delik Ø, ağız çapından (' + f(M) + ') küçük olmalı.');
      need(p.bar > 0 && p.bar < R, 'Bara Ø küre yarıçapından küçük olmalı, yoksa dipte merkeze inemez.');
      need(p.pre >= p.bar + 1, 'Ön delik Ø, bara Ø + 1 mm değerinden küçük: bara giremez.');
      const tip = p.T - R + Math.sqrt(Math.max(0, R * R - (p.pre / 2) ** 2));
      w.push('Ön delik silindirik derinliği (ağızdan) en çok ' + f(Math.min(tip, p.T - p.pre * 0.3)) + ' mm (118° uç dahil kontrol edin).');
      w.push('Dipte bara gövdesi boşluğunu tezgahta boşta doğrulayın.');
    } else {
      need(p.bar >= p.D, 'Hammadde Ø, küre Ø değerinden küçük olamaz.');
      if (full) {
        need(p.neck > 0 && p.neck < p.D, 'Boyun Ø, 0 ile küre Ø arasında olmalı.');
        need(p.neck / p.D >= 0.35, 'Boyun çok ince: V35° nötr takımın boşluk açısı yetmez (en az Ø' + f(0.35 * p.D) + ').');
      }
    }
    if (e.length) return { errors: e, warns: w, code: '', pts };
    if (!comp) w.push('Telafi kapalı: uç radyüsü kadar form hatası oluşur (yaklaşık ' + f(0.41 * r) + ' mm).');
    const g = comp ? (id ? ' G41' : ' G42') : '', cancel = comp ? ' G40' : '';
    const L = ['(KURE ' + (id ? 'IC' : full ? 'TAM' : 'YARIM') + ' D' + f(p.D) + ' - UC R' + f(r) + ' - TAKIM YONU T' + (id ? 2 : full ? 8 : 3) + ')',
      'G99', 'G50 S' + Math.round(p.smax), 'G96 S' + Math.round(p.vc) + ' M03'];
    let prof, start;
    if (id) {
      const zb = p.z0 - p.T;
      start = [p.pre - 1, p.z0 + 2];
      prof = ['G00' + g + ' X' + f(M), 'G01 Z' + f(p.z0) + ' F' + f(p.f), 'G03 X0. Z' + f(zb) + ' R' + f(R)];
      pts = { c: p.z0 - p.T + R, a0: M / 2, z0: p.z0, z1: zb };
    } else {
      const zn = -R - Math.sqrt(R * R - (full ? p.neck / 2 : 0) ** 2);
      start = [p.bar + 2, 2];
      prof = ['G00' + g + ' X' + f(-2 * r), 'G01 Z0. F' + f(p.f), 'X0.'];
      if (full) {
        const out = (p.bar - p.neck) / 2 / Math.tan(Math.PI / 3);
        prof.push('G03 X' + f(p.neck) + ' Z' + f(zn) + ' R' + f(R), 'G01 X' + f(p.bar) + ' Z' + f(zn - out), 'X' + f(p.bar + 1));
        w.push('Kesme: küre bitince Z' + f(zn) + ' boynundan ayrıca kesin; boyun izi elde alınır.');
        w.push('V35° nötr takım gerekir. G73 ilk pasolarda havada keser, bu normaldir.');
        pts = { zn: zn };
      } else {
        prof.push('G03 X' + f(p.D) + ' Z' + f(-R) + ' R' + f(R));
        if (p.bar > p.D) prof.push('G01 X' + f(p.bar));
        prof.push('G01 X' + f(p.bar + 1));
        pts = { zn: -R };
      }
    }
    L.push('G00 X' + f(start[0]) + ' Z' + f(start[1]));
    const U = (id ? -1 : 1) * p.fin;
    if (full) {
      const i = p.bar / 2, n = Math.ceil(i / p.ap);
      L.push('G73 U' + f(i - i / n) + ' W0. R' + n, 'G73 P100 Q200 U' + f(U) + ' W0. F' + f(p.f));
    } else L.push('G71 U' + f(p.ap) + ' R0.5', 'G71 P100 Q200 U' + f(U) + ' W' + f(p.fin / 2) + ' F' + f(p.f));
    prof[0] = 'N100 ' + prof[0];
    prof[prof.length - 1] = 'N200 ' + prof[prof.length - 1];
    L.push(...prof, 'G70 P100 Q200', 'G00' + cancel + ' X' + f(start[0]) + ' Z' + f(id ? p.z0 + 5 : 5), 'M05');
    return { errors: e, warns: w, code: L.join('\n'), pts, mouth: M };
  }
  PC.Sphere = { build };
})();
