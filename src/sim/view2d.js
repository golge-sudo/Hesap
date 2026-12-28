(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  function createStockGrid(project, zMin, zMax, step) {
    const st = project.stock || {};
    const effR = (st.type === 'hex' ? st.hexS / Math.cos(Math.PI / 6) : st.od) / 2;
    const initIDR = st.type === 'tube' ? Math.max(0, (st.id || 0) / 2) : 0;
    const faceZ = Math.max(0, st.faceAllow || 0);
    const n = Math.max(10, Math.ceil((zMax - zMin) / step) + 1);
    const od = new Float32Array(n);
    const id = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const z = zMin + i * step;
      if (z <= faceZ + 1e-4) {
        od[i] = effR;
        id[i] = initIDR;
      } else {
        od[i] = 0;
        id[i] = 0;
      }
    }
    return { zMin, zMax, step, n, od, id, effR };
  }

  function applyCutSegmentToGrid(grid, seg, uLimit) {
    if (!seg.cut) return;
    const zEnd = seg.z0 + (seg.z1 - seg.z0) * uLimit;
    const rEnd = seg.r0 + (seg.r1 - seg.r0) * uLimit;
    const zLo = Math.min(seg.z0, zEnd);
    const zHi = Math.max(seg.z0, zEnd);
    const i0 = Math.max(0, Math.floor((zLo - grid.zMin) / grid.step));
    const i1 = Math.min(grid.n - 1, Math.ceil((zHi - grid.zMin) / grid.step));
    const dz = zEnd - seg.z0;

    for (let i = i0; i <= i1; i++) {
      const z = grid.zMin + i * grid.step;
      let t = 0.5;
      if (Math.abs(dz) > 1e-5) {
        t = Math.max(0, Math.min(1, (z - seg.z0) / dz));
      }
      const r = Math.abs(seg.r0 + (rEnd - seg.r0) * t);

      if (seg.opType === 'face') {
        // Facing removes material at Z > z down to the lowest radius reached (0 if crossing centerline)
        const rMinSeg = seg.r0 * rEnd <= 0 ? 0 : Math.min(Math.abs(seg.r0), Math.abs(rEnd));
        if (rMinSeg < grid.od[i]) {
          for (let j = i; j < grid.n; j++) {
            const zj = grid.zMin + j * grid.step;
            if (zj > z + 0.02 && grid.od[j] > rMinSeg) {
              grid.od[j] = Math.min(grid.od[j], Math.max(0, rMinSeg));
            }
          }
        }
      } else if (seg.opType === 'id_turn' || seg.opType === 'drill' || seg.opType === 'tap' || seg.inner) {
        if (r > grid.id[i]) {
          grid.id[i] = Math.min(grid.od[i], r);
        }
      } else if (seg.opType === 'partoff') {
        const rCut = seg.r0 * rEnd <= 0 ? 0 : r;
        if (rCut < grid.od[i]) {
          grid.od[i] = Math.max(grid.id[i], rCut);
        }
      } else {
        if (r < grid.od[i]) {
          grid.od[i] = Math.max(grid.id[i], r);
        }
      }
    }
  }

  function render2D(canvas, project, compiled, timeline, opts) {
    if (!canvas) return [];
    const ctx = canvas.getContext('2d');
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(300, rect.width || canvas.clientWidth || 640);
    const cssH = Math.max(240, rect.height || canvas.clientHeight || 360);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const isDark = typeof document !== 'undefined' &&
      (document.documentElement.dataset.theme === 'dark' ||
        (!document.documentElement.dataset.theme && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));

    const col = {
      bg: isDark ? '#0D1419' : '#F7FAFC',
      grid: isDark ? '#1A2630' : '#E2E9EE',
      axis: isDark ? '#4F6575' : '#8A9AA6',
      chuck: isDark ? '#2B3944' : '#B8C4CC',
      chuckStroke: isDark ? '#5A6D7A' : '#61717D',
      stockFill: isDark ? 'rgba(90, 169, 255, 0.14)' : 'rgba(11, 107, 203, 0.12)',
      stockEdge: isDark ? '#6D92B2' : '#4C7496',
      partStroke: isDark ? '#5AA9FF' : '#0B6BCB',
      idStroke: isDark ? '#F5A623' : '#C97A00',
      selected: '#FF5252',
      rapid: isDark ? 'rgba(255, 193, 7, 0.55)' : 'rgba(200, 120, 0, 0.55)',
      cut: isDark ? '#4CC27F' : '#1E7A46',
      cutFaint: isDark ? 'rgba(76, 194, 127, 0.18)' : 'rgba(30, 122, 70, 0.15)',
      tool: '#FF5252',
      text: isDark ? '#DCE6EC' : '#16232C',
      mut: isDark ? '#8FA1AD' : '#5A6B76'
    };

    ctx.fillStyle = col.bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const st = project.stock || {};
    const effR = (st.type === 'hex' ? st.hexS / Math.cos(Math.PI / 6) : st.od) / 2;
    const chuckZ = PC.Math.parseNum(st.chuckZ, -70);
    const faceAllow = Math.max(0, PC.Math.parseNum(st.faceAllow, 1.5));
    const zMinWorld = chuckZ - 18;
    const zMaxWorld = faceAllow + 16;
    const rMaxWorld = Math.max(effR, (st.chuckJawDia || effR * 1.4) / 2) + 12;

    const padL = 42, padR = 20, padT = 26, padB = 26;
    const plotW = cssW - padL - padR;
    const plotH = cssH - padT - padB;
    const scaleZ = plotW / (zMaxWorld - zMinWorld);
    const scaleR = plotH / (2 * rMaxWorld);
    const view = (opts && opts.view) || { zoom: 1, panX: 0, panY: 0 };
    const baseScale = Math.min(scaleZ, scaleR);
    const scale = baseScale * view.zoom;

    const zMid = (zMinWorld + zMaxWorld) / 2;
    const toX = (z) => padL + plotW / 2 + (z - zMid) * scale + view.panX;
    const toY = (r) => padT + plotH / 2 - r * scale + view.panY;

    // 1. Grid lines (10 mm step)
    const baseStep = rMaxWorld > 50 ? 20 : 10;
    const gridStep = [baseStep, 10, 5, 2, 1, 0.5].find((s) => s <= baseStep && s * scale <= 90) || (view.zoom > 1 ? 0.5 : baseStep);
    ctx.strokeStyle = col.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let z = Math.ceil(zMinWorld / gridStep) * gridStep; z <= zMaxWorld; z += gridStep) {
      const x = toX(z);
      ctx.moveTo(x, padT);
      ctx.lineTo(x, cssH - padB);
    }
    for (let r = -Math.floor(rMaxWorld / gridStep) * gridStep; r <= rMaxWorld; r += gridStep) {
      const y = toY(r);
      ctx.moveTo(padL, y);
      ctx.lineTo(cssW - padR, y);
    }
    ctx.stroke();

    // Axis ticks
    ctx.fillStyle = col.mut;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let z = Math.ceil(zMinWorld / gridStep) * gridStep; z <= zMaxWorld; z += gridStep) {
      ctx.fillText('Z' + Math.round(z * 10) / 10, toX(z), cssH - 8);
    }
    ctx.textAlign = 'right';
    for (let r = 0; r <= rMaxWorld; r += gridStep) {
      ctx.fillText('Ø' + Math.round(r * 20) / 10, padL - 6, toY(r) + 3);
    }

    // 2. Chuck Jaws (Z <= chuckZ)
    const jawTop = (st.chuckJawDia || effR * 1.45) / 2;
    const xChuck0 = toX(zMinWorld);
    const xChuck1 = toX(chuckZ);
    const chuckW = Math.max(4, xChuck1 - xChuck0);
    ctx.fillStyle = col.chuck;
    ctx.strokeStyle = col.chuckStroke;
    ctx.lineWidth = 1.5;
    // Top jaw
    ctx.fillRect(xChuck0, toY(jawTop), chuckW, (jawTop - effR * 0.7) * scale);
    ctx.strokeRect(xChuck0, toY(jawTop), chuckW, (jawTop - effR * 0.7) * scale);
    // Bottom jaw
    ctx.fillRect(xChuck0, toY(-effR * 0.7), chuckW, (jawTop - effR * 0.7) * scale);
    ctx.strokeRect(xChuck0, toY(-effR * 0.7), chuckW, (jawTop - effR * 0.7) * scale);

    // Chuck safety vertical line
    ctx.save();
    ctx.strokeStyle = '#E53935';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(xChuck1, padT);
    ctx.lineTo(xChuck1, cssH - padB);
    ctx.stroke();
    ctx.restore();

    // 3. Raw Stock Dashed Outline
    ctx.save();
    ctx.strokeStyle = col.mut;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(toX(chuckZ), toY(effR), toX(faceAllow) - toX(chuckZ), 2 * effR * scale);
    ctx.restore();

    // 4. Dynamic In-Process Stock Removal Fill
    const progress = opts && opts.progress !== undefined ? opts.progress : 1;
    const showSim = opts && opts.showSim !== false;
    const grid = createStockGrid(project, chuckZ, faceAllow + 1, Math.max(0.03, 0.35 / view.zoom));

    if (showSim && timeline && timeline.segments.length) {
      for (let i = 0; i < timeline.segments.length; i++) {
        const s = timeline.segments[i];
        if (s.tStart > progress) break;
        // iç diş delik tarafından keser
        if ((s.opType === 'thread' || s.opType === 'relief') && s.inner === undefined) {
          const op = (project.operations || []).find((o) => o.id === s.opId);
          s.inner = !!(op && op.params.side === 'id');
        }
        const span = Math.max(1e-9, s.tEnd - s.tStart);
        const u = Math.min(1, (progress - s.tStart) / span);
        applyCutSegmentToGrid(grid, s, u);
      }
    }

    // Draw upper and lower cross-section polygon from grid
    ctx.fillStyle = col.stockFill;
    ctx.strokeStyle = col.stockEdge;
    ctx.lineWidth = 1.3;
    [1, -1].forEach((sgn) => {
      ctx.beginPath();
      for (let i = 0; i < grid.n; i++) {
        const z = grid.zMin + i * grid.step;
        const x = toX(z);
        const y = toY(sgn * grid.od[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = grid.n - 1; i >= 0; i--) {
        const z = grid.zMin + i * grid.step;
        ctx.lineTo(toX(z), toY(sgn * grid.id[i]));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // 5. Centerline (Z-axis)
    ctx.save();
    ctx.strokeStyle = col.axis;
    ctx.setLineDash([12, 4, 3, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL, toY(0));
    ctx.lineTo(cssW - padR, toY(0));
    ctx.stroke();
    ctx.restore();

    // 6. Target OD & ID Contour Overlay + Hit Regions
    const hitSegments = [];
    const selectedSeg = opts && opts.selectedSeg;

    function drawContourSide(resolved, side, baseColor) {
      if (!resolved || !resolved.primitives.length) return;
      resolved.primitives.forEach((prim) => {
        const isSel = selectedSeg && selectedSeg.side === side && selectedSeg.index === prim.segIndex;
        const pts = prim.kind === 'arc'
          ? PC.Math.sampleArcPoints(prim.from, prim.to, prim.R, prim.dir, 14)
          : [prim.from, prim.to];

        [1, -1].forEach((sgn) => {
          ctx.save();
          ctx.strokeStyle = isSel ? col.selected : baseColor;
          ctx.lineWidth = isSel ? 3.2 : (sgn === 1 ? 2.2 : 1.3);
          if (sgn === -1 && !isSel) ctx.globalAlpha = 0.55;
          ctx.beginPath();
          pts.forEach((pt, idx) => {
            const x = toX(pt[0]);
            const y = toY(sgn * pt[1]);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
          ctx.restore();
        });

        hitSegments.push({
          side,
          index: prim.segIndex,
          pts: pts.map((pt) => [toX(pt[0]), toY(pt[1])])
        });
      });

      // Draw vertex handles & smart non-overlapping dimension labels on upper profile
      if (!opts || opts.showDims !== false) {
        const placedBoxes = [];
        const canPlace = (bx, by, bw, bh) => {
          for (let k = 0; k < placedBoxes.length; k++) {
            const b = placedBoxes[k];
            if (Math.abs(bx - b[0]) < (bw + b[2]) / 2 + 4 && Math.abs(by - b[1]) < (bh + b[3]) / 2 + 2) {
              return false;
            }
          }
          placedBoxes.push([bx, by, bw, bh]);
          return true;
        };

        ctx.save();
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        resolved.primitives.forEach((prim) => {
          const isSel = selectedSeg && selectedSeg.side === side && selectedSeg.index === prim.segIndex;
          const ex = toX(prim.to[0]);
          const ey = toY(prim.to[1]);

          // Vertex dot
          ctx.fillStyle = isSel ? col.selected : baseColor;
          ctx.beginPath();
          ctx.arc(ex, ey, isSel ? 4.2 : 2.6, 0, Math.PI * 2);
          ctx.fill();

          // Label: corner radius R, or diameter/Z for main segments
          let label = '';
          if (prim.isCorner && prim.kind === 'arc') {
            label = 'R' + PC.Math.fmtHuman(prim.R);
          } else if (!prim.isCorner) {
            const dz = Math.abs(prim.to[0] - prim.from[0]);
            const dr = Math.abs(prim.to[1] - prim.from[1]);
            if (dz > 1.5 && dr < 0.05) {
              label = 'Ø' + PC.Math.fmtHuman(prim.to[1] * 2);
            } else if (dr > 1.5 && dz < 0.05) {
              label = 'Z' + PC.Math.fmtHuman(prim.to[0]);
            } else if (prim.kind === 'arc') {
              label = 'R' + PC.Math.fmtHuman(prim.R);
            } else if (dz > 1 || dr > 1) {
              label = 'Ø' + PC.Math.fmtHuman(prim.to[1] * 2);
            }
          }

          if (label) {
            const mx = toX((prim.from[0] + prim.to[0]) / 2);
            const my = toY((prim.from[1] + prim.to[1]) / 2) - (side === 'od' ? 12 : -12);
            const bw = ctx.measureText(label).width + 8;
            const bh = 14;
            if (isSel || canPlace(mx, my, bw, bh)) {
              ctx.fillStyle = isSel ? col.selected : (isDark ? 'rgba(16,23,28,0.88)' : 'rgba(255,255,255,0.92)');
              ctx.strokeStyle = isSel ? col.selected : baseColor;
              ctx.lineWidth = 1;
              ctx.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
              ctx.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
              ctx.fillStyle = isSel ? '#FFFFFF' : col.text;
              ctx.fillText(label, mx, my + 0.5);
            }
          }
        });
        ctx.restore();
      }
    }

    if (compiled && compiled.sim) {
      drawContourSide(compiled.sim.odResolved, 'od', col.partStroke);
      if (compiled.sim.idResolved) {
        drawContourSide(compiled.sim.idResolved, 'id', col.idStroke);
      }
    }

    // 7. Toolpath Overlay (faint full path + active animated path)
    if (showSim && timeline && timeline.segments.length) {
      // Faint cutting preview
      ctx.save();
      ctx.strokeStyle = col.cutFaint;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      timeline.segments.forEach((s) => {
        if (s.type !== 'rapid') {
          ctx.moveTo(toX(s.z0), toY(s.r0));
          ctx.lineTo(toX(s.z1), toY(s.r1));
        }
      });
      ctx.stroke();
      ctx.restore();

      // Active path up to progress
      for (let i = 0; i < timeline.segments.length; i++) {
        const s = timeline.segments[i];
        if (s.tStart > progress) break;
        const span = Math.max(1e-9, s.tEnd - s.tStart);
        const u = Math.min(1, (progress - s.tStart) / span);
        const zx = s.z0 + (s.z1 - s.z0) * u;
        const rx = s.r0 + (s.r1 - s.r0) * u;
        ctx.save();
        if (s.type === 'rapid') {
          ctx.strokeStyle = col.rapid;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.1;
        } else {
          ctx.strokeStyle = col.cut;
          ctx.lineWidth = 1.9;
        }
        ctx.beginPath();
        ctx.moveTo(toX(s.z0), toY(s.r0));
        ctx.lineTo(toX(zx), toY(rx));
        ctx.stroke();
        ctx.restore();
      }

      // Draw animated tool insert at current sample
      const curSample = PC.Toolpath.sampleTimelineAt(timeline, progress);
      if (curSample) {
        const tx = toX(curSample.z);
        const ty = toY(curSample.r);
        ctx.save();
        ctx.fillStyle = col.tool;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + 9, ty - 14);
        ctx.lineTo(tx - 5, ty - 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Live DRO HUD in top-right
        const hud = `${curSample.seg.toolSlot} | ${curSample.seg.opName} | X${PC.Math.fmtHuman(curSample.r * 2)} Z${PC.Math.fmtHuman(curSample.z)}`;
        ctx.fillStyle = isDark ? 'rgba(16,23,28,0.86)' : 'rgba(255,255,255,0.9)';
        ctx.strokeStyle = isDark ? '#2B3A44' : '#CBD5DB';
        const tw = ctx.measureText(hud).width + 16;
        ctx.fillRect(cssW - tw - 10, 8, tw, 22);
        ctx.strokeRect(cssW - tw - 10, 8, tw, 22);
        ctx.fillStyle = col.text;
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText(hud, cssW - 18, 23);
        ctx.restore();
      }
    }

    ctx.restore();
    return hitSegments;
  }

  function hitTestSegment(hitSegments, x, y, maxDist) {
    const tol = maxDist || 12;
    let best = null;
    let bestD = tol;
    for (let i = 0; i < hitSegments.length; i++) {
      const hs = hitSegments[i];
      for (let j = 0; j < hs.pts.length - 1; j++) {
        const a = hs.pts[j];
        const b = hs.pts[j + 1];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len2 = dx * dx + dy * dy;
        let t = 0;
        if (len2 > 1e-6) {
          t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len2));
        }
        const px = a[0] + t * dx;
        const py = a[1] + t * dy;
        const d = Math.hypot(x - px, y - py);
        if (d < bestD) {
          bestD = d;
          best = { side: hs.side, index: hs.index };
        }
      }
    }
    return best;
  }

  PC.View2D = {
    render2D,
    hitTestSegment
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.View2D;
  }
})(typeof window !== 'undefined' ? window : globalThis);
