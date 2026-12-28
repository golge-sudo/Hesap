/*
 * G32 Talaş Kırma: X'te salınımlı (üçgen dalga) diş pasoları. Saf hesap, DOM'a dokunmaz.
 * Kural: tek pasolarda yarım dalga = devir × hatve, çift pasolarda yarısı.
 * Tepe noktası = bir önceki pasonun o Z'deki yüzeyi − 0,02 mm (çap); talaş orada incelip kopar.
 */
(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});
  const REVS = { fine: 1, normal: 2, coarse: 3 };
  const GAP = 0.02;
  const r3 = (v) => Math.round(v * 1000 + 1e-7) / 1000;

  // Otomatik toplam derinlik tablosu: paso artışı doğrusal azalır (ilk a, son 0,3a)
  function autoTable(H, passes, firstCut) {
    let n = Math.max(2, Math.round(passes), Math.ceil(H / (0.65 * firstCut) - 1e-9));
    if (n % 2) n++;
    const inc = [];
    for (let i = 0; i < n; i++) inc.push(1 - 0.7 * i / (n - 1));
    const sum = inc.reduce((a, b) => a + b, 0);
    let c = 0;
    const out = inc.map((v) => r3(c += v * H / sum));
    out.push(r3(H)); // son satır: nihai derinlik
    return out;
  }

  // "0,325 0,637; 0.934" biçimindeki metin. Boşsa null, hatalıysa NaN içeren dizi
  function parseTable(text) {
    const s = String(text || '').trim();
    if (!s) return null;
    return s.split(/[;\s]+/).filter(Boolean).map((t) => Number(t.replace(',', '.')));
  }

  // Yol noktaları [z, x]; z azalan sırada
  function xAt(path, z) {
    if (z >= path[0][0]) return path[0][1];
    for (let i = 1; i < path.length; i++) {
      const [z1, x1] = path[i], [z0, x0] = path[i - 1];
      if (z >= z1) return x0 + (x1 - x0) * (z0 - z) / (z0 - z1);
    }
    return path[path.length - 1][1];
  }

  /*
   * o: { od (dış yüzey çapı), table (toplam radyal derinlikler, son satır nihai), pitch,
   *      zTop (dalganın başladığı Z), zEnd, zStart, mode:'fine'|'normal'|'coarse', lastFine, flank (derece) }
   * Dönüş: { passes: [{ kind:'osc'|'flat', zStart, path:[[z,x]] }] }
   */
  function calc(o) {
    const revs = REVS[o.mode] || 2, t = o.table, n = t.length - 1;
    const len = o.zTop - o.zEnd, tan = Math.tan(o.flank * Math.PI / 180);
    const zs = (ap) => r3(o.zStart - (ap - t[0]) * tan);
    const passes = [];
    let prev = null, skip = null; // skip: önceki pasoda diş sonunda atlanan dip {z, x}
    for (let k = 1; k <= n; k++) {
      const D = o.od - 2 * t[k - 1], even = k % 2 === 0;
      let half = revs * o.pitch * (even ? 0.5 : 1), dense = false;
      if (o.lastFine && k === n && even && revs > 1) { half /= 2; dense = true; }
      const valley = even ? D + GAP : D;
      const path = [[o.zTop, r3(D)]];
      let dropped = null;
      for (let j = 1; j * half < len - 1e-6; j++) {
        const z = o.zTop - j * half;
        if (j % 2) {
          // tek paso: bir önceki pasonun derinliği; çift paso: önceki yolun yüzeyi − 0,02
          // atlanan dibin ötesinde yüzey, o dip kesilmiş gibi alınır
          const top = !prev ? o.od : (!even ? o.od - 2 * t[k - 2] : (!dense && skip && z < skip.z ? skip.x : xAt(prev, z)) - GAP);
          path.push([r3(z), r3(Math.max(D, top))]);
        } else if (len - j * half > half + 1e-6) {
          path.push([r3(z), r3(valley)]);
        } else {
          dropped = { z, x: r3(D) };
        }
      }
      path.push([r3(o.zEnd), r3(D)]);
      passes.push({ kind: 'osc', zStart: zs(t[k - 1]), path });
      prev = path;
      skip = dropped;
    }
    // Düz pasolar: nihai derinlikten 0,005 mm yukarıda ve nihai derinlikte
    [t[n] - 0.005, t[n]].forEach((ap) => {
      const x = r3(o.od - 2 * ap);
      passes.push({ kind: 'flat', zStart: zs(ap), path: [[o.zTop, x], [r3(o.zEnd), x]] });
    });
    return { passes };
  }

  /*
   * Dış diş radyal derinliği (büyük çaptan uç ucuna).
   * Tam profil: ISO 68-1 0,6134×P, Whitworth 0,6403×P (formu uç belirler).
   * Kısmi profil (V uç): yanaklar bölüm dairesinde kalacak şekilde, teorik V dibi − r×(1/sin(a/2) − 1).
   */
  function insertDepth(type, pitch, angle, noseR, internal) {
    const whit = Math.abs(angle - 55) < 0.01;
    if (!whit && Math.abs(angle - 60) > 0.01) return null;
    // 60° iç diş tam profil: 0,5774×P (Sandvik M24×3 iç diş programından: 1,73 mm)
    if (type === 'full') return (whit ? 0.6403 : (internal ? 0.57735 : 0.6134)) * pitch;
    const half = angle * Math.PI / 360;
    // iç dişte küçük çaptan teorik V ucuna: 60° → 3H/4, 55° → 5H/6
    const apex = pitch / (2 * Math.tan(half)) * (whit ? 5 / 6 : (internal ? 3 / 4 : 7 / 8));
    return apex - noseR * (1 / Math.sin(half) - 1);
  }

  /*
   * Aynı hesabın Fanuc Custom Macro B karşılığı (ana programın içine yazılır).
   * GOTO, N numarası ve AND/OR kullanılmaz. #101..: toplam radyal derinlik tablosu.
   * o: calc() girdileri + xOut (geri çekilme çapı). fmt: sayı biçimleyici.
   */
  function macro(o, fmt) {
    const revs = REVS[o.mode] || 2, t = o.table, n = t.length - 1;
    const tan = Math.tan(o.flank * Math.PI / 180), len = o.zTop - o.zEnd;
    const dense = o.lastFine && n % 2 === 0 && revs > 1;
    // en az bir pasonun başlangıcı dalga başlangıcının sağındaysa düz giriş bloğu gerekir
    const lead = o.zStart > o.zTop + 0.001;
    const L = ['(MACRO B GEREKLI)', '(101 VE SONRASI AP TABLOSU)'];
    t.forEach((v, i) => L.push(`#${101 + i}=${fmt(v)}`));
    L.push(
      '(1 DIS CAPI 2 HATVE 3 DALGA BOYU 4 PASO 5 YARIM DALGA)',
      `#1=${fmt(o.od)}`, `#2=${fmt(o.pitch)}`, `#3=${fmt(r3(len))}`, `#4=${n}`, `#5=${fmt(r3(revs * o.pitch))}`,
      '(6 YAN KAYMA 7 DALGA Z 8 GIRIS Z 9 CEKILME X)',
      `#6=${tan.toFixed(6)}`, `#7=${fmt(o.zTop)}`, `#8=${fmt(o.zStart)}`, `#9=${fmt(o.xOut)}`,
      '#20=1',
      'WHILE[#20LE#4]DO1',
      '#21=#1-2*#[100+#20]',
      '#22=#20-FIX[#20/2]*2',
      '#23=#5', '#24=#21',
      'IF[#22EQ0]THEN #23=#5/2',
      'IF[#22EQ0]THEN #24=#21+0.02',
      '#25=0'
    );
    if (dense) L.push('IF[#20EQ#4]THEN #25=1', 'IF[#25EQ1]THEN #23=#23/2');
    L.push(
      '(ONCEKI PASO YUZEYI)',
      '#10=#1', '#11=#1',
      'IF[#20GT1]THEN #10=#1-2*#[99+#20]',
      'IF[#20GT2]THEN #11=#1-2*#[98+#20]',
      '#18=FIX[[#3-0.0001]/#5]',
      '#19=0',
      'IF[[#18-FIX[#18/2]*2]EQ0]THEN #19=1',
      'IF[#18EQ0]THEN #19=0',
      'G00 Z[#8-[#[100+#20]-#101]*#6]',
      'G00 X#21'
    );
    // giriş bloğu yalnız paso dalga başlangıcının sağından başlıyorsa işletilir
    if (lead) L.push('#36=#8-[#[100+#20]-#101]*#6', 'WHILE[#36GT[#7+0.001]]DO3', 'G32 Z#7 F#2', '#36=#7', 'END3');
    L.push(
      '#26=1',
      'WHILE[[#26*#23]LT[#3-0.0001]]DO2',
      '#27=#26*#23',
      '#35=#26-FIX[#26/2]*2',
      '#30=#1',
      'IF[#20GT1]THEN #30=#10',
      'IF[#35EQ0]THEN #30=#24',
      '(SON DIP ATLANIR)',
      '#31=1',
      'IF[[#3-#27]LE[#23+0.0001]]THEN #31=#35',
      '(CIFT PASO TEPESI)',
      '#32=#35*[1-#22]',
      'WHILE[#32EQ1]DO3',
      '#12=FIX[#27/#5+0.0001]',
      '#13=#18-#19',
      'IF[#12LT#13]THEN #13=#12',
      '#14=#10',
      'IF[[#13-FIX[#13/2]*2]EQ1]THEN #14=#11',
      '#15=[#13+1]*#5', '#16=#10',
      'IF[[[#13+1]-FIX[[#13+1]/2]*2]EQ1]THEN #16=#11',
      'IF[#13GE[#18-#19]]THEN #16=#10',
      'IF[#13GE[#18-#19]]THEN #15=#3',
      '#30=#14+[#16-#14]*[#27-#13*#5]/[#15-#13*#5]',
      '#17=#19*[1-#25]',
      'IF[#27LE[#18*#5+0.0001]]THEN #17=0',
      'IF[#17EQ1]THEN #30=#10',
      '#30=#30-0.02',
      '#32=0',
      'END3',
      'IF[#30LT#21]THEN #30=#21',
      'WHILE[#31EQ1]DO3',
      'G32 X#30 Z[#7-#27] F#2',
      '#31=0',
      'END3',
      '#26=#26+1',
      'END2',
      `G32 X#21 Z${fmt(o.zEnd)} F#2`,
      'G00 X#9',
      '#20=#20+1',
      'END1',
      '(DUZ PASOLAR)'
    );
    [t[n] - 0.005, t[n]].forEach((ap) => {
      L.push(`G00 Z[#8-[${fmt(r3(ap))}-#101]*#6]`, `G00 X[#1-2*${ap.toFixed(3)}]`);
      if (o.zStart - (ap - t[0]) * tan > o.zTop + 0.001) L.push('G32 Z#7 F#2');
      L.push(`G32 Z${fmt(o.zEnd)} F#2`, 'G00 X#9');
    });
    // iç diş: hesap ters işaretli X ile yapılır (#1 negatif), yalnız eksen kelimeleri çevrilir
    if (o.internal) {
      return L.map((s) => (s.startsWith('G') ? s.replace('X#21', 'X[0-#21]').replace('X#30', 'X[0-#30]').replace(/X\[#1-2\*([\d.]+)\]/, 'X[2*$1-#1]') : s));
    }
    return L;
  }

  // G-kod + simülasyon hareketleri. Operasyon ağacı ve Hızlı Araçlar aynı çıktıyı buradan alır.
  // o: calc() girdileri + xOut, asMacro, fmt
  function program(o) {
    // iç dişte o.od ön delik çapıdır; hesap aynalanır (X = −x)
    const inner = o.internal ? { ...o, od: -o.od } : o;
    const f = o.fmt, res = calc(inner), lines = [], moves = [];
    if (o.internal) res.passes.forEach((ps) => { ps.path = ps.path.map(([z, x]) => [z, -x]); });
    moves.push({ type: 'rapid', z: o.zStart, r: o.xOut / 2 });
    lines.push(`G00 X${f(o.xOut)} Z${f(o.zStart)}`);
    res.passes.forEach((pass, i) => {
      const [first, ...rest] = pass.path;
      lines.push(pass.kind === 'flat' ? '(DUZ PASO)' : `(PASO ${i + 1})`);
      lines.push(`G00 Z${f(pass.zStart)}`, `G00 X${f(first[1])}`);
      moves.push({ type: 'rapid', z: pass.zStart, r: o.xOut / 2 }, { type: 'rapid', z: pass.zStart, r: first[1] / 2 });
      if (pass.zStart > first[0]) {
        lines.push(`G32 Z${f(first[0])} F${f(o.pitch)}`);
        moves.push({ type: 'feed', z: first[0], r: first[1] / 2, f: o.pitch, cut: true });
      }
      rest.forEach(([z, x]) => {
        lines.push(`G32 X${f(x)} Z${f(z)} F${f(o.pitch)}`);
        moves.push({ type: 'feed', z, r: x / 2, f: o.pitch, cut: true });
      });
      lines.push(`G00 X${f(o.xOut)}`);
      moves.push({ type: 'rapid', z: o.zEnd, r: o.xOut / 2 });
    });
    lines.push(`G00 Z${f(o.zStart)}`);
    moves.push({ type: 'rapid', z: o.zStart, r: o.xOut / 2 });
    const out = o.asMacro ? [lines[0], ...macro(inner, f), lines[lines.length - 1]] : lines;
    return { lines: out, moves, passes: res.passes };
  }

  /*
   * İç diş bara kontrolü: uç xOut çapındayken baranın arka yüzü karşı duvara değiyor mu?
   * d: bara çapı, f: bara ekseninden uca mesafe, l: sarkma boyu (0: girilmedi)
   */
  function barCheck(bore, xOut, d, f, l, len) {
    const out = [], n = (v) => String(r3(v)).replace('.', ',');
    if (d > 0 && f > 0) {
      const gap = bore / 2 - (d / 2 + f - xOut / 2);
      const maxRet = r3(2 * (bore - d / 2 - f));
      out.push([gap > 0, gap > 0
        ? `Geri çekilmede baranın arkasında ${n(gap)} mm boşluk`
        : maxRet > 0
          ? `Geri çekilmede bara karşı duvara çarpar (${n(gap)} mm). En büyük geri çekilme: delikten çapta ${n(maxRet)} mm`
          : `Bu bara Ø${n(bore)} deliğe sığmıyor, daha küçük takım seçin`]);
    } else {
      out.push([true, 'Bara çapı ve eksenden uca mesafe girilirse çarpma kontrolü yapılır']);
    }
    if (d > 0 && l > 0) {
      out.push([l <= 3 * d + 1e-9, `Bara sarkması ${n(l)} mm ≤ 3×çap (${n(3 * d)} mm)`]);
      out.push([l >= len - 1e-9, `Sarkma diş boyunu karşılıyor (${n(l)} / ${n(len)} mm)`]);
    }
    return out;
  }

  PC.ChipThread = { barCheck, program, insertDepth, macro, REVS, autoTable, parseTable, calc, xAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = PC.ChipThread;
})(typeof window !== 'undefined' ? window : globalThis);
