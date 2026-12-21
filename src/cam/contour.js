(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  function resolveContour(contourDef, side) {
    const M = PC.Math;
    const isID = side === 'id';
    const errors = [];
    const warnings = [];
    const segs = (contourDef && contourDef.segments) || [];
    const startZ = M.parseNum(contourDef && contourDef.startZ, 0);
    const startX = M.parseNum(contourDef && contourDef.startX, isID ? 16 : 0);
    const startPt = [startZ, startX / 2];

    if (startX < 0) errors.push('Başlangıç çapı X negatif olamaz.');

    // Step 1: Resolve raw vertices for each segment
    const rawSegs = [];
    let cur = startPt.slice();

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const idx = i + 1;
      let next = cur.slice();

      if (s.type === 'arc') {
        const tx = M.parseNum(s.x, cur[1] * 2);
        const tz = M.parseNum(s.z, cur[0]);
        const rad = M.parseNum(s.r, 0);
        const dir = s.dir === 'G02' ? 'G02' : 'G03';
        next = [tz, tx / 2];
        const arcInfo = M.solveArcCenter(cur, next, rad, dir);
        if (arcInfo.error) {
          errors.push(`Segment ${idx} (Yay): ${arcInfo.error}`);
        }
        rawSegs.push({
          index: i,
          id: s.id,
          type: 'arc',
          from: cur.slice(),
          to: next.slice(),
          R: rad,
          dir,
          arcInfo,
          cornerType: 'none',
          cornerVal: 0
        });
      } else {
        const mode = s.mode || 'xz';
        if (mode === 'xa') {
          const tx = M.parseNum(s.x, cur[1] * 2);
          const ang = M.parseNum(s.a, 45);
          const dr = tx / 2 - cur[1];
          if (!(ang > 0.01 && ang < 89.99)) {
            errors.push(`Segment ${idx}: Konik açısı 0°–90° arasında olmalı.`);
          } else {
            const dz = -Math.abs(dr) / Math.tan((ang * M.PI) / 180);
            next = [cur[0] + dz, tx / 2];
          }
        } else if (mode === 'za') {
          const tz = M.parseNum(s.z, cur[0]);
          const ang = M.parseNum(s.a, 45);
          const dz = tz - cur[0];
          if (!(ang > -89.99 && ang < 89.99)) {
            errors.push(`Segment ${idx}: Konik açısı -90°..+90° arasında olmalı.`);
          } else {
            const sign = ang < 0 ? -1 : (isID ? -1 : 1);
            const dr = sign * Math.abs(dz) * Math.tan((Math.abs(ang) * M.PI) / 180);
            next = [tz, cur[1] + dr];
          }
        } else if (mode === 'dxz') {
          const dx = M.parseNum(s.dx, 0);
          const dz = M.parseNum(s.dz, 0);
          next = [cur[0] + dz, cur[1] + dx / 2];
        } else {
          const tx = M.parseNum(s.x, cur[1] * 2);
          const tz = M.parseNum(s.z, cur[0]);
          next = [tz, tx / 2];
        }

        if (next[1] < -1e-6) {
          errors.push(`Segment ${idx}: Çap X negatif olamaz (${M.fmtHuman(next[1] * 2)}).`);
        }
        const len = Math.hypot(next[0] - cur[0], next[1] - cur[1]);
        if (len < 1e-7) {
          warnings.push(`Segment ${idx}: Sıfır uzunluklu segment atlandı.`);
        }
        rawSegs.push({
          index: i,
          id: s.id,
          type: 'line',
          from: cur.slice(),
          to: next.slice(),
          len,
          unit: len > 1e-7 ? [(next[0] - cur[0]) / len, (next[1] - cur[1]) / len] : [0, 0],
          cornerType: s.cornerType || 'none',
          cornerVal: Math.max(0, M.parseNum(s.cornerVal, 0) || 0)
        });
      }
      cur = next;
    }

    // Step 2: Apply corner chamfers / fillets between consecutive line segments
    const corners = [];
    for (let i = 0; i < rawSegs.length - 1; i++) {
      const a = rawSegs[i];
      const b = rawSegs[i + 1];
      if (a.cornerType !== 'none' && a.cornerVal > 0) {
        if (a.type !== 'line' || b.type !== 'line') {
          warnings.push(`Segment ${i + 1} köşesi: Yay bitişiğinde otomatik köşe pah/radius uygulanamadı.`);
          corners.push(null);
          continue;
        }
        if (a.len < 1e-7 || b.len < 1e-7) {
          corners.push(null);
          continue;
        }
        const fit =
          a.cornerType === 'chamfer'
            ? M.chamferCorner(a.to, a.unit, b.unit, a.cornerVal)
            : M.filletCorner(a.to, a.unit, b.unit, a.cornerVal);
        if (!fit) {
          warnings.push(`Segment ${i + 1} köşesi: Doğrusal uzantıda köşe pah/radius gerekmiyor.`);
          corners.push(null);
        } else {
          corners.push({ kind: a.cornerType, ...fit });
        }
      } else {
        corners.push(null);
      }
    }

    // Check trim lengths don't exceed segment lengths
    for (let i = 0; i < rawSegs.length; i++) {
      const s = rawSegs[i];
      if (s.type !== 'line') continue;
      const trimStart = i > 0 && corners[i - 1] ? corners[i - 1].t : 0;
      const trimEnd = i < corners.length && corners[i] ? corners[i].t : 0;
      if (trimStart + trimEnd > s.len + 1e-6) {
        errors.push(
          `Segment ${i + 1}: Köşe kırımları toplamı (${M.fmtHuman(trimStart + trimEnd)} mm) segment boyunu (${M.fmtHuman(s.len)} mm) aşıyor.`
        );
      }
    }

    // Step 3: Build final ordered CNC primitives
    const primitives = [];
    let currentPt = startPt.slice();

    for (let i = 0; i < rawSegs.length; i++) {
      const s = rawSegs[i];
      if (s.type === 'arc') {
        if (Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) > 1e-7) {
          primitives.push({
            kind: 'arc',
            segIndex: s.index,
            from: s.from.slice(),
            to: s.to.slice(),
            R: s.R,
            dir: s.dir,
            arcInfo: s.arcInfo
          });
          currentPt = s.to.slice();
        }
        continue;
      }

      if (s.len < 1e-7) continue;

      const cIn = i > 0 ? corners[i - 1] : null;
      const cOut = i < corners.length ? corners[i] : null;
      const segStart = cIn ? cIn.B : s.from;
      const segEnd = cOut ? cOut.A : s.to;

      if (Math.hypot(segEnd[0] - segStart[0], segEnd[1] - segStart[1]) > 1e-6) {
        primitives.push({
          kind: 'line',
          segIndex: s.index,
          from: segStart.slice(),
          to: segEnd.slice()
        });
        currentPt = segEnd.slice();
      }

      if (cOut) {
        if (cOut.kind === 'chamfer') {
          primitives.push({
            kind: 'line',
            segIndex: s.index,
            isCorner: true,
            from: cOut.A.slice(),
            to: cOut.B.slice()
          });
        } else {
          const dir = cOut.ccw ? 'G03' : 'G02';
          const arcInfo = M.solveArcCenter(cOut.A, cOut.B, cOut.R, dir);
          primitives.push({
            kind: 'arc',
            segIndex: s.index,
            isCorner: true,
            from: cOut.A.slice(),
            to: cOut.B.slice(),
            R: cOut.R,
            dir,
            arcInfo
          });
        }
        currentPt = cOut.B.slice();
      }
    }

    // Step 4: Sample polyline & check monotonicity (G71 Type I vs Type II)
    const polyline = [startPt.slice()];
    let needsTypeII = false;
    let zBackwards = false;
    let minR = startPt[1], maxR = startPt[1], minZ = startPt[0], maxZ = startPt[0];

    for (let i = 0; i < primitives.length; i++) {
      const p = primitives[i];
      const pts =
        p.kind === 'arc'
          ? M.sampleArcPoints(p.from, p.to, p.R, p.dir, 16)
          : [p.from, p.to];
      for (let j = 1; j < pts.length; j++) {
        const prev = polyline[polyline.length - 1];
        const pt = pts[j];
        if (!isID && pt[1] < prev[1] - 1e-4) needsTypeII = true;
        if (isID && pt[1] > prev[1] + 1e-4) needsTypeII = true;
        if (pt[0] > prev[0] + 1e-4) zBackwards = true;
        minR = Math.min(minR, pt[1]);
        maxR = Math.max(maxR, pt[1]);
        minZ = Math.min(minZ, pt[0]);
        maxZ = Math.max(maxZ, pt[0]);
        polyline.push(pt);
      }
    }

    if (zBackwards) {
      warnings.push('Kontur Z+ yönünde geri dönüyor; G71 kaba çevrimi için Z yönü monoton olmalı (eksenel cep yoksa kontrol edin).');
    }
    if (needsTypeII) {
      warnings.push(
        isID
          ? 'İç kontur çap artışı içeriyor (cep/alt kesim): G71 Tip II formatı uygulanacak.'
          : 'Dış kontur çap düşüşü içeriyor (kanal/alt kesim): G71 Tip II formatı uygulanacak.'
      );
    }

    return {
      side,
      startPt,
      endPt: currentPt,
      rawSegs,
      primitives,
      polyline,
      needsTypeII,
      zBackwards,
      bounds: { minZ, maxZ, minR, maxR },
      errors,
      warnings
    };
  }

  // Evaluate contour radius at a given axial Z coordinate (interpolating polyline)
  // Returns array of R intersections or the monotonic envelope R at z
  function contourRadiusAtZ(polyline, z, isID) {
    if (!polyline || polyline.length === 0) return null;
    let best = null;
    for (let i = 0; i < polyline.length - 1; i++) {
      const a = polyline[i];
      const b = polyline[i + 1];
      const zMin = Math.min(a[0], b[0]);
      const zMax = Math.max(a[0], b[0]);
      if (z >= zMin - 1e-6 && z <= zMax + 1e-6) {
        let r;
        if (Math.abs(b[0] - a[0]) < 1e-7) {
          r = isID ? Math.min(a[1], b[1]) : Math.max(a[1], b[1]);
        } else {
          const t = (z - a[0]) / (b[0] - a[0]);
          r = a[1] + t * (b[1] - a[1]);
        }
        if (best === null) best = r;
        else best = isID ? Math.min(best, r) : Math.max(best, r);
      }
    }
    return best;
  }

  // Given a target radial cut level rCut, find all Z intervals [zEntry, zExit] (with zEntry >= zExit)
  // where stockR needs to be removed down/up to rCut.
  function findCutIntervalsAtR(polyline, rCut, zStart, zMinLimit, isID) {
    // Sample finely along Z from zStart down to zMinLimit
    const span = Math.max(0.1, zStart - zMinLimit);
    const steps = Math.max(80, Math.min(600, Math.ceil(span / 0.25)));
    const dz = span / steps;
    const intervals = [];
    let inCut = false;
    let segStart = zStart;

    for (let i = 0; i <= steps; i++) {
      const z = zStart - i * dz;
      const rPart = contourRadiusAtZ(polyline, z, isID);
      const shouldCut = rPart !== null && (isID ? rCut <= rPart - 1e-4 : rCut >= rPart + 1e-4);
      if (shouldCut && !inCut) {
        inCut = true;
        segStart = z;
      } else if (!shouldCut && inCut) {
        inCut = false;
        intervals.push([segStart, z + dz]);
      }
    }
    if (inCut) {
      intervals.push([segStart, zMinLimit]);
    }
    return intervals;
  }

  PC.Contour = {
    resolveContour,
    contourRadiusAtZ,
    findCutIntervalsAtR
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Contour;
  }
})(typeof window !== 'undefined' ? window : globalThis);
