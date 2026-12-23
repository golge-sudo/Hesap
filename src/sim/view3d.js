(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  function render3D(canvas, project, compiled, viewState) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(300, rect.width || canvas.clientWidth || 640);
    const cssH = Math.max(240, rect.height || canvas.clientHeight || 340);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const isDark = typeof document !== 'undefined' &&
      (document.documentElement.dataset.theme === 'dark' ||
        (!document.documentElement.dataset.theme && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));

    ctx.fillStyle = isDark ? '#0D1419' : '#F4F8FB';
    ctx.fillRect(0, 0, cssW, cssH);

    const sim = compiled && compiled.sim;
    if (!sim || !sim.odResolved || sim.odResolved.polyline.length < 2) {
      ctx.fillStyle = isDark ? '#93A4AF' : '#5A6B76';
      ctx.font = '14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('3D önizleme için dış kontur tanımlayın.', cssW / 2, cssH / 2);
      ctx.restore();
      return;
    }

    const yaw = (viewState && viewState.yaw !== undefined) ? viewState.yaw : -0.65;
    const pitch = (viewState && viewState.pitch !== undefined) ? viewState.pitch : 0.42;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    // Center part around mid-Z
    const polyOD = sim.odResolved.polyline;
    const finalState = sim.finalState;
    const zMin = Math.min(...polyOD.map((p) => p[0]));
    const zMax = Math.max(...polyOD.map((p) => p[0]));
    const zCenter = (zMin + zMax) / 2;
    const maxR = Math.max(10, ...polyOD.map((p) => p[1]));
    const span = Math.max(maxR * 2.2, zMax - zMin, 20);
    const scale = Math.min(cssW, cssH) * 0.62 / span;

    function projectPt(x, y, z) {
      // Part axis along Z; rotate around Y (yaw) then X (pitch)
      const zc = z - zCenter;
      const x1 = x * cy + zc * sy;
      const z1 = -x * sy + zc * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      return {
        sx: cssW / 2 + x1 * scale,
        sy: cssH / 2 - y2 * scale,
        depth: z2
      };
    }

    // Build profile stations including groove dips and polygon/flat clipping
    const segs = [];
    const N_ANG = 28;

    function effectiveRadiusAt(z, rBase, theta) {
      let r = rBase;
      // Apply grooves
      (finalState.grooves || []).forEach((g) => {
        if (g.side === 'od' && z <= g.zStart + 0.01 && z >= g.zStart - g.width - 0.01) {
          r = Math.min(r, g.bottomD / 2);
        }
      });
      // Apply polygons (e.g. hex)
      (finalState.polygons || []).forEach((pg) => {
        if (pg.io !== 'i' && z <= Math.max(pg.z0, pg.z1) + 0.01 && z >= Math.min(pg.z0, pg.z1) - 0.01) {
          const a = pg.st === '1' ? pg.s / 2 : (pg.s / 2) * Math.cos(Math.PI / pg.n);
          const sector = (2 * Math.PI) / pg.n;
          let rel = ((theta % sector) + sector) % sector - sector / 2;
          const rPoly = a / Math.max(0.2, Math.cos(rel));
          r = Math.min(r, rPoly);
        }
      });
      // Apply wrench flats
      (finalState.flats || []).forEach((fl) => {
        if (z <= Math.max(fl.z0, fl.z1) + 0.01 && z >= Math.min(fl.z0, fl.z1) - 0.01) {
          const halfS = fl.s / 2;
          for (let k = 0; k < fl.n; k++) {
            const ang = ((fl.a0 || 0) * Math.PI) / 180 + (2 * Math.PI * k) / fl.n;
            const d = Math.cos(theta - ang);
            if (d > 0.1) {
              r = Math.min(r, halfS / d);
            }
          }
        }
      });
      return Math.max(0, r);
    }

    // Subdivide OD polyline finely along Z so grooves/polygons/flats render cleanly
    const refined = [];
    for (let i = 0; i < polyOD.length - 1; i++) {
      const a = polyOD[i];
      const b = polyOD[i + 1];
      const dz = Math.abs(b[0] - a[0]);
      const steps = Math.max(1, Math.min(18, Math.ceil(dz / 2.5)));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        refined.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    refined.push(polyOD[polyOD.length - 1]);

    const quads = [];
    for (let i = 0; i < refined.length - 1; i++) {
      const [z0, r0] = refined[i];
      const [z1, r1] = refined[i + 1];
      if (Math.hypot(z1 - z0, r1 - r0) < 1e-4) continue;

      const isThreadZone = (finalState.threads || []).some(
        (th) => th.side === 'od' && z0 <= Math.max(th.zStart, th.zEnd) && z1 >= Math.min(th.zStart, th.zEnd)
      );

      for (let j = 0; j < N_ANG; j++) {
        const th0 = (2 * Math.PI * j) / N_ANG;
        const th1 = (2 * Math.PI * (j + 1)) / N_ANG;
        const rr0a = effectiveRadiusAt(z0, r0, th0);
        const rr0b = effectiveRadiusAt(z0, r0, th1);
        const rr1a = effectiveRadiusAt(z1, r1, th0);
        const rr1b = effectiveRadiusAt(z1, r1, th1);

        const p00 = projectPt(rr0a * Math.cos(th0), rr0a * Math.sin(th0), z0);
        const p01 = projectPt(rr0b * Math.cos(th1), rr0b * Math.sin(th1), z0);
        const p11 = projectPt(rr1b * Math.cos(th1), rr1b * Math.sin(th1), z1);
        const p10 = projectPt(rr1a * Math.cos(th0), rr1a * Math.sin(th0), z1);

        const depth = (p00.depth + p01.depth + p11.depth + p10.depth) / 4;
        // Simple directional shading based on angular position & slope
        const thMid = (th0 + th1) / 2;
        const nx = Math.cos(thMid) * cy + 0.3 * sy;
        const ny = Math.sin(thMid) * cp;
        const shade = Math.max(0.28, Math.min(1.0, 0.58 + 0.32 * ny - 0.15 * nx));

        quads.push({
          pts: [p00, p01, p11, p10],
          depth,
          shade,
          isThread: isThreadZone,
          isBore: false
        });
      }
    }

    // Hollow ID Bore walls & annular end caps
    const idPoly = sim.idResolved && sim.idResolved.polyline && sim.idResolved.polyline.length >= 2
      ? sim.idResolved.polyline
      : (finalState.idBore > 0.5 ? [[zMax, finalState.idBore / 2], [Math.max(zMin, zMax - (finalState.idDepth || (zMax - zMin))), finalState.idBore / 2]] : null);

    if (idPoly && idPoly.length >= 2) {
      for (let i = 0; i < idPoly.length - 1; i++) {
        const [z0, r0] = idPoly[i];
        const [z1, r1] = idPoly[i + 1];
        if (Math.hypot(z1 - z0, r1 - r0) < 1e-4) continue;
        for (let j = 0; j < N_ANG; j++) {
          const th0 = (2 * Math.PI * j) / N_ANG;
          const th1 = (2 * Math.PI * (j + 1)) / N_ANG;
          const p00 = projectPt(r0 * Math.cos(th0), r0 * Math.sin(th0), z0);
          const p01 = projectPt(r0 * Math.cos(th1), r0 * Math.sin(th1), z0);
          const p11 = projectPt(r1 * Math.cos(th1), r1 * Math.sin(th1), z1);
          const p10 = projectPt(r1 * Math.cos(th0), r1 * Math.sin(th0), z1);
          const depth = (p00.depth + p01.depth + p11.depth + p10.depth) / 4;
          const thMid = (th0 + th1) / 2;
          const shade = Math.max(0.2, Math.min(0.65, 0.42 - 0.2 * Math.sin(thMid) * cp));
          quads.push({ pts: [p00, p01, p11, p10], depth, shade, isThread: false, isBore: true });
        }
      }
    }

    // Back annular end cap at refined[last]
    const [zBack, rOdBack] = refined[refined.length - 1];
    const rIdBack = idPoly && idPoly.length ? idPoly[idPoly.length - 1][1] : 0;
    if (rOdBack > rIdBack + 0.1) {
      for (let j = 0; j < N_ANG; j++) {
        const th0 = (2 * Math.PI * j) / N_ANG;
        const th1 = (2 * Math.PI * (j + 1)) / N_ANG;
        const rrA = effectiveRadiusAt(zBack, rOdBack, th0);
        const rrB = effectiveRadiusAt(zBack, rOdBack, th1);
        const p00 = projectPt(rIdBack * Math.cos(th0), rIdBack * Math.sin(th0), zBack);
        const p01 = projectPt(rIdBack * Math.cos(th1), rIdBack * Math.sin(th1), zBack);
        const p11 = projectPt(rrB * Math.cos(th1), rrB * Math.sin(th1), zBack);
        const p10 = projectPt(rrA * Math.cos(th0), rrA * Math.sin(th0), zBack);
        const depth = (p00.depth + p01.depth + p11.depth + p10.depth) / 4;
        quads.push({ pts: [p00, p01, p11, p10], depth, shade: 0.48, isThread: false, isBore: false });
      }
    }

    // Painter's algorithm sort (back to front)
    quads.sort((a, b) => a.depth - b.depth);

    quads.forEach((q) => {
      const baseR = q.isBore ? 75 : (q.isThread ? 195 : (isDark ? 95 : 105));
      const baseG = q.isBore ? 105 : (q.isThread ? 155 : (isDark ? 165 : 155));
      const baseB = q.isBore ? 130 : (q.isThread ? 85 : (isDark ? 230 : 210));
      ctx.fillStyle = `rgb(${Math.round(baseR * q.shade)},${Math.round(baseG * q.shade)},${Math.round(baseB * q.shade)})`;
      ctx.strokeStyle = isDark ? 'rgba(20,30,38,0.35)' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(q.pts[0].sx, q.pts[0].sy);
      ctx.lineTo(q.pts[1].sx, q.pts[1].sy);
      ctx.lineTo(q.pts[2].sx, q.pts[2].sy);
      ctx.lineTo(q.pts[3].sx, q.pts[3].sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Draw drill/tap holes markers in 3D
    (finalState.holes || []).forEach((h) => {
      const count = Math.max(1, h.n || 1);
      for (let i = 0; i < count; i++) {
        const ang = (((h.a0 || 0) + (360 * i) / count) * Math.PI) / 180;
        const pt = h.dir === 'rad'
          ? projectPt((sim.finalState.currentODMax / 2) * Math.cos(ang), (sim.finalState.currentODMax / 2) * Math.sin(ang), h.zPos || -10)
          : projectPt((h.pcd / 2) * Math.cos(ang), (h.pcd / 2) * Math.sin(ang), h.z0 || 0);
        const radPx = Math.max(2.5, (h.D / 2) * scale * 0.9);
        ctx.fillStyle = h.isTap ? '#FF9800' : '#16232C';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, radPx, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      }
    });

    // HUD hint
    ctx.fillStyle = isDark ? '#8FA1AD' : '#5A6B76';
    ctx.font = '11px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('Sürükleyerek 3D döndürün • Canlı unsurlar (diş, kanal, çokgen, delik) işlenir', 12, cssH - 10);

    ctx.restore();
  }

  PC.View3D = {
    render3D
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.View3D;
  }
})(typeof window !== 'undefined' ? window : globalThis);
