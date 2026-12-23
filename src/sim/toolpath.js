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
        if (mv.type === 'arc' && mv.R > 0) {
          const pts = M.sampleArcPoints([curZ, curR], [mv.z, mv.r], mv.R, mv.dir || 'G02', 12);
          for (let k = 1; k < pts.length; k++) {
            const p0 = pts[k - 1];
            const p1 = pts[k];
            const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            const w = Math.max(0.2, dist);
            segments.push({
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

  PC.Toolpath = {
    buildTimeline,
    sampleTimelineAt
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Toolpath;
  }
})(typeof window !== 'undefined' ? window : globalThis);
