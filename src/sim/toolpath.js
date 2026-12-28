(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  function buildTimeline(compiled) {
    const M = PC.Math;
    const simOps = (compiled && compiled.simOps) || [];
    const segments = [];
    let curZ = 40;
    let curR = 45;
    let totalDist = 0;

    for (let oi = 0; oi < simOps.length; oi++) {
      const op = simOps[oi];
      const moves = op.moves || [];
      for (let mi = 0; mi < moves.length; mi++) {
        const mv = moves[mi];
        const moveId = oi + ':' + mi;
        if (mv.type === 'arc' && mv.R > 0) {
          const pts = M.sampleArcPoints([curZ, curR], [mv.z, mv.r], mv.R, mv.dir || 'G02', 12);
          for (let k = 1; k < pts.length; k++) {
            const p0 = pts[k - 1];
            const p1 = pts[k];
            const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            const w = Math.max(0.2, dist);
            segments.push({
              moveId,
              opIndex: oi,
              opId: op.opId,
              opName: op.name,
              toolSlot: op.toolSlot,
              opType: op.type,
              type: 'feed',
              cut: true,
              z0: p0[0], r0: p0[1],
              z1: p1[0], r1: p1[1],
              weight: w,
              lineStart: op.lineStart,
              lineEnd: op.lineEnd
            });
            totalDist += w;
          }
          curZ = mv.z;
          curR = mv.r;
        } else {
          const nz = mv.z !== undefined ? mv.z : curZ;
          const nr = mv.r !== undefined ? mv.r : curR;
          const dist = Math.hypot(nz - curZ, nr - curR);
          if (dist > 1e-5) {
            const w = mv.type === 'rapid' ? Math.max(0.3, dist * 0.35) : Math.max(0.3, dist);
            segments.push({
              moveId,
              opIndex: oi,
              opId: op.opId,
              opName: op.name,
              toolSlot: op.toolSlot,
              opType: op.type,
              type: mv.type,
              cut: !!mv.cut,
              z0: curZ, r0: curR,
              z1: nz, r1: nr,
              weight: w,
              lineStart: op.lineStart,
              lineEnd: op.lineEnd
            });
            totalDist += w;
          }
          curZ = nz;
          curR = nr;
        }
      }
    }

    let acc = 0;
    segments.forEach((s) => {
      s.tStart = totalDist > 0 ? acc / totalDist : 0;
      acc += s.weight;
      s.tEnd = totalDist > 0 ? acc / totalDist : 1;
    });

    return { segments, totalDist };
  }

  function sampleTimelineAt(timeline, progress) {
    const segs = timeline.segments;
    if (!segs.length) return null;
    const p = Math.max(0, Math.min(1, progress));
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (p <= s.tEnd + 1e-9 || i === segs.length - 1) {
        const span = Math.max(1e-9, s.tEnd - s.tStart);
        const u = Math.max(0, Math.min(1, (p - s.tStart) / span));
        return {
          segIndex: i,
          seg: s,
          z: s.z0 + (s.z1 - s.z0) * u,
          r: s.r0 + (s.r1 - s.r0) * u,
          u
        };
      }
    }
    return null;
  }

  // Her hareketi NC satırına bağlar. Çevrim (G71/G70/G76...) açılımları çevrim satırında görünür.
  function assignLines(compiled, timeline) {
    const lines = compiled.lines, inContour = new Set();
    lines.forEach((l) => {
      const m = /G7[0-3]\b.*\bP(\d+)\s+Q(\d+)/.exec(l);
      if (!m) return;
      let on = false;
      lines.forEach((x, i) => {
        if (new RegExp('^N' + m[1] + '\\b').test(x)) on = true;
        if (on) inContour.add(i);
        if (new RegExp('^N' + m[2] + '\\b').test(x)) on = false;
      });
    });
    const motion = [], cycles = [];
    let X = null, Z = null;
    lines.forEach((l, i) => {
      const t = l.replace(/\(.*?\)/g, '');
      if (/\bG(28|50)\b/.test(t)) { X = Z = null; return; }
      if (/\bG(7\d|8\d)\b/.test(t)) { cycles.push(i); return; }
      if (inContour.has(i)) return;
      const x = /\bX(-?[\d.]+)/.exec(t), z = /\bZ(-?[\d.]+)/.exec(t);
      if (!x && !z) return;
      if (x) X = parseFloat(x[1]);
      if (z) Z = parseFloat(z[1]);
      motion.push({ i, r: X === null ? null : X / 2, z: Z });
    });
    let ptr = 0, last = 0, prevOp = -1;
    timeline.segments.forEach((s, k) => {
      const next = timeline.segments[k + 1];
      if (s.opIndex !== prevOp) {
        prevOp = s.opIndex; last = s.lineStart || 0;
        ptr = motion.findIndex((m) => m.i >= last);
        if (ptr < 0) ptr = motion.length;
      }
      const end = s.lineEnd !== undefined ? s.lineEnd : lines.length;
      let hit = -1;
      // yay örneklemesinde satır, hareketin son noktasıyla eşleşir
      let tail = s;
      for (let j = k + 1; timeline.segments[j] && timeline.segments[j].moveId === s.moveId; j++) tail = timeline.segments[j];
      for (let j = ptr; j < Math.min(motion.length, ptr + 4) && motion[j].i <= end; j++) {
        const m = motion[j];
        if ((m.r === null || Math.abs(m.r - tail.r1) < 0.002) && (m.z === null || Math.abs(m.z - tail.z1) < 0.002)) { hit = j; break; }
      }
      if (hit >= 0) {
        last = motion[hit].i; s.line = last;
        if (!next || next.moveId !== s.moveId) ptr = hit + 1;
      } else {
        const until = ptr < motion.length ? motion[ptr].i : end;
        const c = cycles.filter((i) => i > last && i <= Math.min(until, end));
        s.line = c.length ? c[c.length - 1] : last;
      }
    });
    return timeline;
  }

  // Bir adım = bir takım hareketi (yay tek adımdır)
  function stepTarget(timeline, progress, dir) {
    const segs = timeline.segments, ends = [0];
    segs.forEach((s, i) => { if (!segs[i + 1] || segs[i + 1].moveId !== s.moveId) ends.push(s.tEnd); });
    if (dir > 0) return ends.find((e) => e > progress + 1e-9) ?? 1;
    for (let i = ends.length - 1; i >= 0; i--) if (ends[i] < progress - 1e-9) return ends[i];
    return 0;
  }

  // from → to arasında M01 satırı varsa, durulacak zamanı döndürür (yoksa null)
  function optionalStop(compiled, timeline, from, to) {
    const segs = timeline.segments;
    for (let i = 0; i < segs.length - 1; i++) {
      const a = segs[i], b = segs[i + 1];
      if (a.tEnd <= from + 1e-9 || a.tEnd > to + 1e-9 || a.line === b.line) continue;
      for (let j = a.line + 1; j <= b.line; j++) if (/^(N\d+\s+)?M0?1\b/.test(compiled.lines[j])) return a.tEnd;
    }
    return null;
  }

  PC.Toolpath = {
    assignLines,
    stepTarget,
    optionalStop,
    buildTimeline,
    sampleTimelineAt
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Toolpath;
  }
})(typeof window !== 'undefined' ? window : globalThis);
