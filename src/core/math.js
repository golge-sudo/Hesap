(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  const PI = Math.PI;

  function fmt(n, decimals) {
    const d = decimals === undefined ? 3 : decimals;
    if (!Number.isFinite(n)) return '0';
    if (Math.abs(n) < 5e-7) n = 0;
    const s = n.toFixed(d);
    return d > 0 ? s.replace(/\.?0+$/, (m) => (m.startsWith('.') ? '' : m)) : s;
  }

  // Keep CNC decimal point on integer coordinates when desired (e.g. X40. or X40)
  // Matches original G kod üretici.html fmt(): toFixed(3).replace(/0+$/,'') -> leaves trailing dot on whole numbers (Fanuc standard!)
  function fmtCNC(n) {
    if (!Number.isFinite(n)) return '0.';
    if (Math.abs(n) < 5e-7) n = 0;
    return n.toFixed(3).replace(/0+$/, '');
  }

  function fmtHuman(n) {
    if (!Number.isFinite(n)) return '0';
    if (Math.abs(n) < 5e-7) n = 0;
    return String(+n.toFixed(3));
  }

  function parseNum(v, fallback) {
    if (v === null || v === undefined || v === '') return fallback !== undefined ? fallback : null;
    const x = parseFloat(String(v).replace(',', '.').trim());
    return Number.isFinite(x) ? x : (fallback !== undefined ? fallback : null);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function hypot2(dz, dr) {
    return Math.hypot(dz, dr);
  }

  function normalize2(v) {
    const len = Math.hypot(v[0], v[1]);
    if (len < 1e-12) return [0, 0];
    return [v[0] / len, v[1] / len];
  }

  // Corner fillet between incoming unit vector u (pointing into P) and outgoing unit vector v (pointing out of P)
  // Points are [z, r].
  function filletCorner(P, u, v, rad) {
    const cr = u[0] * v[1] - u[1] * v[0];
    const dt = clamp(u[0] * v[0] + u[1] * v[1], -1, 1);
    const phi = Math.acos(dt);
    if (!(rad > 0) || phi < 1e-7 || phi > PI - 1e-6) return null;
    const t = rad * Math.tan(phi / 2);
    const A = [P[0] - u[0] * t, P[1] - u[1] * t];
    const B = [P[0] + v[0] * t, P[1] + v[1] * t];
    const left = cr > 0;
    const n = left ? [-u[1], u[0]] : [u[1], -u[0]];
    const C = [A[0] + n[0] * rad, A[1] + n[1] * rad];
    return { A, B, C, t, ccw: left, phi, R: rad };
  }

  // Symmetric 45-degree / equal-leg chamfer at vertex P
  function chamferCorner(P, u, v, leg) {
    const cr = u[0] * v[1] - u[1] * v[0];
    const dt = clamp(u[0] * v[0] + u[1] * v[1], -1, 1);
    const phi = Math.acos(dt);
    if (!(leg > 0) || phi < 1e-7 || phi > PI - 1e-6) return null;
    const A = [P[0] - u[0] * leg, P[1] - u[1] * leg];
    const B = [P[0] + v[0] * leg, P[1] + v[1] * leg];
    return { A, B, t: leg, ccw: cr > 0, phi, C_leg: leg };
  }

  // Given start point P0=[z0,r0], end point P1=[z1,r1], radius R, and G-code dir ('G02'|'G03') in Z-X(+) plane:
  // In standard rear-turret Z (right = +Z) and X/R (up = +R) coordinate frame:
  // CCW in (z, r) is G03, CW in (z, r) is G02.
  function solveArcCenter(P0, P1, R, dir) {
    const dz = P1[0] - P0[0];
    const dr = P1[1] - P0[1];
    const chord = Math.hypot(dz, dr);
    if (chord < 1e-9 || R <= 0) return { error: 'Yay başlangıç ve bitiş noktaları çakışıyor veya R ≤ 0.' };
    if (chord > 2 * R + 1e-5) {
      return { error: `Yay yarıçapı (R${fmtHuman(R)}) kirişin yarısından (${fmtHuman(chord / 2)}) küçük.` };
    }
    const mid = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
    const h = Math.sqrt(Math.max(0, R * R - (chord / 2) * (chord / 2)));
    // Unit normal to chord pointing left of P0->P1
    const nx = -dr / chord;
    const nr = dz / chord;
    // For CCW (G03), minor arc (<=180 deg) center is to the LEFT of P0->P1
    const sign = dir === 'G03' ? 1 : -1;
    const cz = mid[0] + sign * h * nx;
    const cr = mid[1] + sign * h * nr;
    const a0 = Math.atan2(P0[1] - cr, P0[0] - cz);
    let a1 = Math.atan2(P1[1] - cr, P1[0] - cz);
    if (dir === 'G03') {
      while (a1 <= a0) a1 += 2 * PI;
    } else {
      while (a1 >= a0) a1 -= 2 * PI;
    }
    return { cz, cr, a0, a1, ccw: dir === 'G03', R };
  }

  function sampleArcPoints(P0, P1, R, dir, steps) {
    const info = solveArcCenter(P0, P1, R, dir);
    if (info.error) return [P0, P1];
    const n = steps || 18;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const th = info.a0 + (info.a1 - info.a0) * (i / n);
      pts.push([info.cz + R * Math.cos(th), info.cr + R * Math.sin(th)]);
    }
    return pts;
  }

  // Solve taper/chamfer parameters from any 3+ independent inputs (generalized from original calcK)
  function solveTaper({ d1, d2, l, r, a, ref, zA0, zB0 }) {
    let al = a === null || a === undefined ? null : (ref === 'f' ? 90 - a : ref === 'i' ? a / 2 : a) * PI / 180;
    let _d1 = d1, _d2 = d2, _l = l, _r = r;
    const bad = [];
    if (_d1 !== null && _d1 < 0) bad.push('Küçük Ø negatif olamaz');
    if (_l === null && zB0 !== null && zA0 !== null) _l = zA0 - zB0;
    if (_l !== null && _l <= 0) bad.push('L > 0 olmalı (bitiş Z, başlangıç Z\'den küçük olmalı)');
    if (_r !== null && _r <= 0) bad.push('Radyal derinlik > 0 olmalı');
    if (al !== null && !(al > 1e-9 && al < PI / 2 - 1e-9)) bad.push('Açı Z eksenine göre 0°–90° arasında olmalı');

    for (let it = 0; it < 6; it++) {
      if (_r === null && _d1 !== null && _d2 !== null) _r = (_d2 - _d1) / 2;
      if (_d2 === null && _d1 !== null && _r !== null) _d2 = _d1 + 2 * _r;
      if (_d1 === null && _d2 !== null && _r !== null) _d1 = _d2 - 2 * _r;
      if (al === null && _r !== null && _l !== null && _l > 0 && _r > 0) al = Math.atan2(_r, _l);
      if (_l === null && _r !== null && al !== null && al > 0 && al < PI / 2) _l = _r / Math.tan(al);
      if (_r === null && _l !== null && al !== null && al > 0 && al < PI / 2) _r = _l * Math.tan(al);
    }

    const missing = [];
    if (_d1 === null) missing.push('küçük Ø');
    if (_d2 === null) missing.push('büyük Ø');
    if (_l === null) missing.push('L');
    if (_r === null) missing.push('radyal derinlik');
    if (al === null) missing.push('açı');

    const tol = 0.002;
    const incons =
      missing.length === 0 &&
      (Math.abs((_d2 - _d1) / 2 - _r) > tol ||
        Math.abs(_r - _l * Math.tan(al)) > tol ||
        (l !== null && zB0 !== null && zA0 !== null && Math.abs(zA0 - zB0 - l) > tol));

    return {
      d1: _d1,
      d2: _d2,
      l: _l,
      r: _r,
      al,
      degZ: al !== null ? (al * 180) / PI : null,
      bad,
      missing,
      incons
    };
  }

  PC.Math = {
    // girilmiş ama sıfır/eksi/sayı olmayan ilerleme alanı varsa adını döndürür (boş: varsayılan)
    badFeed(p) {
      return ['f', 'fPart', 'fChamfer', 'fRough', 'fFinish', 'ff'].find((k) => p[k] !== undefined && p[k] !== '' && !(Number(String(p[k]).replace(',', '.')) > 0));
    },
    // iç çap işlemi: delik önünde konumlan, içeri Z ile gir, sonunda Z ile çık
    boreSafe(lines, moves, z) {
      const m = lines.map((l) => /^G00 X(-?[\d.]+)/.exec(l)).find(Boolean);
      if (!m) return;
      lines.unshift(`G00 X${m[1]} Z${this.fmtCNC(z)}`);
      lines.push(`G00 Z${this.fmtCNC(z)}`);
      moves.unshift({ type: 'rapid', z, r: moves[0].r });
      moves.push({ type: 'rapid', z, r: moves[moves.length - 1].r });
    },
    PI,
    fmt,
    fmtCNC,
    fmtHuman,
    parseNum,
    clamp,
    hypot2,
    normalize2,
    filletCorner,
    chamferCorner,
    solveArcCenter,
    sampleArcPoints,
    solveTaper
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Math;
  }
})(typeof window !== 'undefined' ? window : globalThis);
