/*
 * WebGL 3D: parça kesiti (dış + iç profil) kapalı bir halka olarak döndürülür.
 * Diş gerçek hatveli helis, kanal / çokgen / anahtar ağzı yarıçap kırpmasıdır. Delikler koyu disk olarak işaretlenir.
 */
(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});
  const TAU = Math.PI * 2;
  const num = (v, d) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };

  function threadList(project) {
    return (project.operations || []).filter((o) => o.type === 'thread' && o.enabled !== false).map((o) => {
      const p = o.params;
      let P = num(p.customPitch, 0);
      if (!(P > 0) && PC.Threads) { const s = PC.Threads.getThreadSpec(p.std, p.specName); P = s ? s.P : 1.5; }
      P = P > 0 ? P : 1.5;
      const inner = p.side === 'id';
      return { inner, P, H: (inner ? 0.5413 : 0.6134) * P, R: num(p.majorD, 20) / 2, z0: num(p.zEnd, -20), z1: Math.min(num(p.zStart, 2), 2) };
    });
  }

  // Dişin eksenel kesiti: 0 = diş üstü (parça yüzeyi), 1 = diş dibi
  function tooth(phase) {
    const t = Math.abs(2 * (phase - Math.floor(phase)) - 1);
    return Math.max(0, Math.min(1, 1.25 * t - 0.125));
  }

  function makeRadius(project, finalState) {
    const threads = threadList(project), fs = finalState || {};
    const breaks = [];
    // boşaltma kanalları: profil noktaları arasında doğrusal
    const reliefs = !PC.Relief ? [] : (project.operations || []).filter((o) => o.type === 'relief' && o.enabled !== false).map((o) => {
      const p = o.params;
      const pr = PC.Relief.profile({ rstd: p.rstd, side: p.side, rform: p.rform, rload: p.rload, dia: num(p.dia, 0), pitch: num(p.pitch, 0), zShoulder: num(p.zShoulder, NaN) });
      return pr.error ? null : { inner: p.side === 'id', pts: pr.pts.map((q) => [q.z, q.x / 2]).reverse(), d: pr.d / 2 };
    }).filter(Boolean);
    reliefs.forEach((g) => g.pts.forEach((q) => breaks.push(q[0])));
    (fs.grooves || []).forEach((g) => breaks.push(g.zStart, g.zStart - g.width));
    (fs.polygons || []).forEach((g) => breaks.push(g.z0, g.z1));
    (fs.flats || []).forEach((g) => breaks.push(g.z0, g.z1));
    threads.forEach((t) => breaks.push(t.z0, t.z1));
    // surf: 'od' | 'id' | 'face'
    function radius(z, r, th, surf) {
      let R = r, mat = surf === 'id' ? 1 : 0;
      for (const t of threads) {
        if (z < t.z0 - 1e-6 || z > t.z1 + 1e-6) continue;
        const d = tooth(z / t.P - th / TAU);
        if (!t.inner && surf !== 'id' && r >= t.R - 0.6) { R = Math.min(R, t.R - t.H * d); mat = 2; }
        // iç dişte delik küçükse olduğu gibi kalır, diş kanalı dışa doğru açılır
        if (t.inner && surf === 'id' && r <= t.R + 0.05 && r >= t.R - 2 * t.H - 1) { R = Math.max(R, t.R - t.H * d); mat = 2; }
      }
      for (const g of reliefs) {
        const a = g.pts[0][0], b = g.pts[g.pts.length - 1][0];
        if (z < a - 1e-6 || z > b + 1e-6 || g.inner !== (surf === 'id') || surf === 'face') continue;
        for (let i = 1; i < g.pts.length; i++) {
          if (z > g.pts[i][0]) continue;
          const [z0, r0] = g.pts[i - 1], [z1, r1] = g.pts[i];
          const q = z1 - z0 > 1e-9 ? r0 + ((r1 - r0) * (z - z0)) / (z1 - z0) : r1;
          if (!g.inner && R > q && r < g.d + 2) R = q;
          if (g.inner && R < q && r > g.d - 2) R = q;
          break;
        }
      }
      (fs.grooves || []).forEach((g) => {
        if (z > g.zStart + 1e-6 || z < g.zStart - g.width - 1e-6) return;
        if (g.side !== 'id' && surf !== 'id') R = Math.min(R, g.bottomD / 2);
        if (g.side === 'id' && surf === 'id') R = Math.max(R, g.bottomD / 2);
      });
      if (surf !== 'id') {
        (fs.polygons || []).forEach((g) => {
          if (g.io === 'i' || z > Math.max(g.z0, g.z1) + 1e-6 || z < Math.min(g.z0, g.z1) - 1e-6) return;
          const a = g.st === '1' ? g.s / 2 : (g.s / 2) * Math.cos(Math.PI / g.n), sec = TAU / g.n;
          const rel = (((th % sec) + sec) % sec) - sec / 2;
          R = Math.min(R, a / Math.max(0.2, Math.cos(rel)));
        });
        (fs.flats || []).forEach((g) => {
          if (z > Math.max(g.z0, g.z1) + 1e-6 || z < Math.min(g.z0, g.z1) - 1e-6) return;
          for (let k = 0; k < g.n; k++) {
            const c = Math.cos(th - ((g.a0 || 0) * Math.PI) / 180 - (TAU * k) / g.n);
            if (c > 0.1) R = Math.min(R, g.s / 2 / c);
          }
        });
      }
      return { R: Math.max(0, R), mat };
    }
    return { radius, breaks, threads };
  }

  // Kapalı (z, r) halkası: dış profil arkadan öne, ön alın, iç profil önden arkaya, arka alın
  function buildLoop(sim, project, feat) {
    const clean = (poly) => poly.filter((p, i) => !i || Math.hypot(p[0] - poly[i - 1][0], p[1] - poly[i - 1][1]) > 1e-5);
    let od = clean(sim.odResolved.polyline.slice());
    if (od[0][0] > od[od.length - 1][0]) od.reverse();
    // alın yüzeyleri halkayı kapatırken ayrıca çizilir: uçlardaki radyal parçalar ayıklanır (çakışan yüzey olmasın)
    const trim = (a, b) => {
      while (od.length > 2 && Math.abs(od[a()][0] - od[b()][0]) < 1e-4 && od[a()][1] < od[b()][1]) od.splice(a(), 1);
    };
    trim(() => 0, () => 1);
    trim(() => od.length - 1, () => od.length - 2);
    // kesilen parça: kesme yüzeyinin gerisi gösterilmez
    const fs = sim.finalState || {};
    const clip = (poly, zMin) => {
      const out = [];
      poly.forEach((p, i) => {
        const q = poly[i - 1];
        if (q && (q[0] - zMin) * (p[0] - zMin) < 0) out.push([zMin, q[1] + ((p[1] - q[1]) * (zMin - q[0])) / (p[0] - q[0])]);
        if (p[0] >= zMin - 1e-6) out.push(p);
      });
      return out;
    };
    const cut = fs.partedOff && Number.isFinite(fs.cutoffZ) && fs.cutoffZ > od[0][0] ? fs.cutoffZ : null;
    if (cut !== null) od = clip(od, cut);
    const zBack = od[0][0], zFront = od[od.length - 1][0];
    let id = sim.idResolved && sim.idResolved.polyline && sim.idResolved.polyline.length >= 2
      ? clean(sim.idResolved.polyline.slice()) : null;
    const bore = sim.finalState && sim.finalState.idBore;
    if (!id && bore > 0.5) id = [[zBack, bore / 2], [zFront, bore / 2]];
    if (id) {
      if (id[0][0] > id[id.length - 1][0]) id.reverse();
      if (cut !== null) id = clip(id, cut);
      const depth = id[0];
      // kör delik: dip yüzeyi eksene iner
      if (depth[0] > zBack + 0.01) id.unshift([depth[0], 0]);
      else id[0] = [zBack, depth[1]];
      const last = id[id.length - 1];
      if (last[0] < zFront - 0.01) id.push([zFront, last[1]]);
    }
    const loop = [];
    od.forEach((p, i) => { if (i < od.length) loop.push({ z: p[0], r: Math.max(0, p[1]), surf: 'od' }); });
    if (id) {
      for (let i = id.length - 1; i >= 0; i--) loop.push({ z: id[i][0], r: Math.max(0, id[i][1]), surf: 'id' });
    } else {
      loop.push({ z: zFront, r: 0, surf: 'face' }, { z: zBack, r: 0, surf: 'face' });
    }
    // kenarlar: özellik sınırlarında bölünür ve ince örneklenir
    const fine = feat.threads.length ? Math.min(...feat.threads.map((t) => t.P)) / 12 : 2;
    const edges = [];
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      const len = Math.hypot(b.z - a.z, b.r - a.r);
      if (len < 1e-5) continue;
      const surf = a.surf === b.surf ? a.surf : 'face';
      const ts = [0, 1];
      if (Math.abs(b.z - a.z) > 1e-6) {
        feat.breaks.forEach((z) => [z - 1e-4, z + 1e-4].forEach((q) => {
          const t = (q - a.z) / (b.z - a.z);
          if (t > 0 && t < 1) ts.push(t);
        }));
      }
      ts.sort((x, y) => x - y);
      const pts = [];
      for (let k = 0; k < ts.length - 1; k++) {
        const za = a.z + (b.z - a.z) * ts[k], zb = a.z + (b.z - a.z) * ts[k + 1], mid = (za + zb) / 2;
        const inThread = feat.threads.some((t) => mid >= t.z0 && mid <= t.z1);
        const step = inThread ? fine : 2;
        const n = Math.max(1, Math.min(1200, Math.ceil((len * (ts[k + 1] - ts[k])) / step)));
        for (let j = 0; j < n; j++) pts.push(ts[k] + ((ts[k + 1] - ts[k]) * j) / n);
      }
      pts.push(1);
      edges.push({ surf, pts: pts.map((t) => ({ z: a.z + (b.z - a.z) * t, r: a.r + (b.r - a.r) * t })) });
    }
    return { edges, zBack, zFront, maxR: Math.max(...od.map((p) => p[1])) };
  }

  // Basit çokgen üçgenleme (kesit yüzeyi için kulak kesme)
  function earClip(P) {
    const n = P.length, idx = [...Array(n).keys()], out = [];
    let area = 0;
    for (let i = 0; i < n; i++) area += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1];
    const sg = area >= 0 ? 1 : -1;
    const cr = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sg;
    let guard = 0, i = 0;
    while (idx.length > 3 && guard < idx.length * 2) {
      const m = idx.length, ia = idx[(i + m - 1) % m], ib = idx[i % m], ic = idx[(i + 1) % m];
      const a = P[ia], b = P[ib], c = P[ic], turn = cr(a, b, c);
      let ear = turn > 1e-10;
      if (ear) {
        for (const j of idx) {
          if (j === ia || j === ib || j === ic) continue;
          const p = P[j];
          if (cr(a, b, p) > 1e-10 && cr(b, c, p) > 1e-10 && cr(c, a, p) > 1e-10) { ear = false; break; }
        }
      }
      if (ear || Math.abs(turn) <= 1e-10) {
        if (ear) out.push(ia, ib, ic);
        idx.splice(i % m, 1);
        guard = 0;
      } else { i++; guard++; }
    }
    if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
    return out;
  }

  function buildMesh(project, compiled, opts) {
    const sim = compiled && compiled.sim;
    if (!sim || !sim.odResolved || sim.odResolved.polyline.length < 2) return null;
    const feat = makeRadius(project, sim.finalState);
    const loop = buildLoop(sim, project, feat);
    const section = !!(opts && opts.section);
    const NT = feat.threads.length ? 240 : 180;
    // kesitte 90°–180° çeyreği çıkarılır
    const th0 = section ? Math.PI : 0, span = section ? TAU * 0.75 : TAU, nt = Math.round((NT * span) / TAU);
    const pos = [], nor = [], col = [], ind = [];
    const COLORS = [[0.42, 0.66, 0.92], [0.30, 0.46, 0.62], [0.86, 0.68, 0.36], [0.95, 0.55, 0.20], [0.08, 0.10, 0.12]];
    const vert = (p, n, m) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(...COLORS[m]); return pos.length / 3 - 1; };

    loop.edges.forEach((e) => {
      const rows = e.pts.length, base = pos.length / 3;
      for (let i = 0; i < rows; i++) {
        const p = e.pts[i];
        const dz = e.pts[rows - 1].z - e.pts[0].z, dr = e.pts[rows - 1].r - e.pts[0].r;
        const L = Math.hypot(dz, dr) || 1, uz = dz / L, ur = dr / L, h = 0.02;
        for (let j = 0; j <= nt; j++) {
          const th = th0 + (span * j) / nt, c = Math.cos(th), s = Math.sin(th);
          const cur = feat.radius(p.z, p.r, th, e.surf), R = cur.R;
          // sayısal türevle normal (diş ve çokgen yüzeyleri için)
          const dRt = (feat.radius(p.z, p.r, th + 0.004, e.surf).R - feat.radius(p.z, p.r, th - 0.004, e.surf).R) / 0.008;
          const ahead = feat.radius(p.z + uz * h, p.r + ur * h, th, e.surf).R;
          const behind = feat.radius(p.z - uz * h, p.r - ur * h, th, e.surf).R;
          let dRu = (ahead - behind) / (2 * h);
          if (Math.abs(dRu) > 8) dRu = ur;
          const tu = [dRu * c, dRu * s, uz], tt = [dRt * c - R * s, dRt * s + R * c, 0];
          let n = [tu[1] * tt[2] - tu[2] * tt[1], tu[2] * tt[0] - tu[0] * tt[2], tu[0] * tt[1] - tu[1] * tt[0]];
          // halka yönü: dışa normal = (−θ türevi) × (ilerleme)
          let l = Math.hypot(n[0], n[1], n[2]);
          if (l < 1e-9) { n = [-ur * c, -ur * s, uz]; l = 1; }
          vert([R * c, R * s, p.z], [-n[0] / l, -n[1] / l, -n[2] / l], cur.mat);
        }
      }
      for (let i = 0; i < rows - 1; i++) {
        for (let j = 0; j < nt; j++) {
          const a = base + i * (nt + 1) + j, b = a + nt + 1;
          ind.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    });

    // Halkanın yönüne göre normalleri dışa çevir: dış yüzeyde en büyük yarıçaplı köşe dışa bakmalı
    let best = -1, bestR = -1;
    for (let v = 0; v < pos.length / 3; v++) {
      const rr = Math.hypot(pos[3 * v], pos[3 * v + 1]);
      if (rr > bestR && Math.abs(nor[3 * v + 2]) < 0.5) { bestR = rr; best = v; }
    }
    if (best >= 0 && nor[3 * best] * pos[3 * best] + nor[3 * best + 1] * pos[3 * best + 1] < 0) {
      for (let i = 0; i < nor.length; i++) nor[i] = -nor[i];
    }

    if (section) {
      [[th0 + span, [0, 0, 0]], [th0, [0, 0, 0]]].forEach(([th], side) => {
        const c = Math.cos(th), s = Math.sin(th), P = [];
        loop.edges.forEach((e) => e.pts.slice(0, -1).forEach((p) => {
          const R = feat.radius(p.z, p.r, th, e.surf).R;
          const last = P[P.length - 1];
          if (!last || Math.hypot(last[0] - p.z, last[1] - R) > 1e-5) P.push([p.z, R]);
        }));
        const tri = earClip(P), base = pos.length / 3;
        const n = side === 0 ? [-s, c, 0] : [s, -c, 0];
        P.forEach((p) => vert([p[1] * c, p[1] * s, p[0]], n, 3));
        tri.forEach((t) => ind.push(base + t));
      });
    }

    // Delik işaretleri
    (sim.finalState.holes || []).forEach((h) => {
      const count = Math.max(1, h.n || 1);
      for (let i = 0; i < count; i++) {
        const a = (((h.a0 || 0) + (360 * i) / count) * Math.PI) / 180, rad = Math.max(0.4, (h.D || 4) / 2);
        const radial = h.dir === 'rad';
        if (!radial && !(h.pcd > 0.5)) return;
        // kesitte çıkarılan çeyrekteki delik çizilmez
        if (section && ((a % TAU) + TAU) % TAU >= Math.PI / 2 - 0.02 && ((a % TAU) + TAU) % TAU <= Math.PI + 0.02) return;
        const R = radial ? (sim.finalState.currentODMax || loop.maxR * 2) / 2 + 0.03 : (h.pcd || 0) / 2;
        const C = [R * Math.cos(a), R * Math.sin(a), radial ? (h.zPos ?? -10) : (h.z0 || 0) + 0.03];
        const N = radial ? [Math.cos(a), Math.sin(a), 0] : [0, 0, 1];
        const U = radial ? [0, 0, 1] : [1, 0, 0];
        const V = radial ? [-Math.sin(a), Math.cos(a), 0] : [0, 1, 0];
        const c0 = vert(C, N, 4);
        for (let k = 0; k <= 32; k++) {
          const t = (TAU * k) / 32;
          vert([0, 1, 2].map((q) => C[q] + rad * (U[q] * Math.cos(t) + V[q] * Math.sin(t))), N, 4);
          if (k) ind.push(c0, c0 + k, c0 + k + 1);
        }
      }
    });

    return {
      pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), ind: new Uint32Array(ind),
      zMid: (loop.zBack + loop.zFront) / 2, size: Math.max(loop.zFront - loop.zBack, loop.maxR * 2, 10),
      radius: Math.max(5, Math.hypot((loop.zFront - loop.zBack) / 2, loop.maxR))
    };
  }

  const VS = 'attribute vec3 p,n,c;uniform mat3 m;uniform vec3 s;uniform vec2 o;uniform float zm,dz;varying vec3 vn,vc;' +
    'void main(){vec3 q=m*(p-vec3(0.,0.,zm));vn=m*n;vc=c;gl_Position=vec4(q.x*s.x+o.x,q.y*s.y+o.y,-q.z*dz,1.);}';
  const FS = 'precision mediump float;varying vec3 vn,vc;uniform float al;void main(){vec3 n=normalize(vn);if(!gl_FrontFacing)n=n;' +
    'vec3 l=normalize(vec3(-.45,.65,.62));float d=abs(dot(n,l));float g=dot(vc,vec3(.3,.5,.2));vec3 st=vec3(.66,.69,.74)*(.82+.36*g);float band=pow(1.-abs(n.y-.42),9.)+.5*pow(1.-abs(n.y+.55),12.);float f=max(dot(n,normalize(vec3(.6,-.2,.5))),0.);' +
    'float sp=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),28.);gl_FragColor=vec4(st*(.16+.62*d+.14*f)+vec3(.30*band+.35*sp),al);}';

  function setup(canvas) {
    if (canvas._gl !== undefined) return canvas._gl;
    const o = { antialias: true, alpha: true, preserveDrawingBuffer: true };
    const gl = canvas.getContext('webgl', o) || canvas.getContext('experimental-webgl', o);
    if (!gl || !gl.getExtension('OES_element_index_uint')) return (canvas._gl = null);
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    gl.useProgram(pr);
    const u = {}, a = {};
    ['m', 's', 'o', 'zm', 'dz', 'al'].forEach((k) => (u[k] = gl.getUniformLocation(pr, k)));
    ['p', 'n', 'c'].forEach((k) => (a[k] = gl.getAttribLocation(pr, k)));
    const ctx = { gl, u, a, buf: { p: gl.createBuffer(), n: gl.createBuffer(), c: gl.createBuffer(), i: gl.createBuffer() }, key: '', mesh: null };
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
    canvas.addEventListener('webglcontextrestored', () => { canvas._gl = undefined; });
    return (canvas._gl = ctx);
  }

  // Takım yolu (dış tornalama kesme hareketleri), kesici uç ve torna eksenleri
  function overlay(canvas, compiled, to) {
    let o = canvas._ov;
    if (!o) {
      o = canvas._ov = root.document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      o.setAttribute('class', 'pc-ov'); canvas.after(o);
    }
    const W = canvas.clientWidth, H = canvas.clientHeight;
    o.style.cssText = `position:absolute;pointer-events:none;left:${canvas.offsetLeft + canvas.clientLeft}px;top:${canvas.offsetTop + canvas.clientTop}px;width:${W}px;height:${H}px`;
    o.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const segs = PC.Toolpath ? PC.Toolpath.buildTimeline(compiled).segments : [];
    let d = '', rMax = 0;
    segs.filter((g) => g.opType === 'od_turn' && g.cut).forEach((g) => {
      d += `M${to([0, g.r0, g.z0])}L${to([0, g.r1, g.z1])}`; rMax = Math.max(rMax, g.r0, g.r1);
    });
    const tip = to([0, rMax || 25, 2]);
    canvas._to = to;
    const a = [34, H - 30], unit = (v) => { const p = to(v), q = to([0, 0, 0]), dx = p[0] - q[0], dy = p[1] - q[1], n = Math.hypot(dx, dy) || 1; return [a[0] + (34 * dx) / n, a[1] + (34 * dy) / n]; };
    const x = unit([0, 10, 0]), z = unit([0, 0, 10]);
    o.innerHTML = `<path d="${d}" fill="none" stroke="#2b8cff" stroke-width="1.4"/>` +
      `<g transform="translate(${tip})"><path d="M11 -27L27 -52L44 -41L28 -16Z" fill="#59636f"/><path d="M0 0L4 -21L23 -30L19 -9Z" fill="#f2b62c"/><circle cx="11.5" cy="-15" r="2.6" fill="#5c4308"/></g>` +
      `<path d="M${a}L${x}" stroke="#ff5a52" stroke-width="3"/><path d="M${a}L${z}" stroke="#3f9bff" stroke-width="3"/>` +
      `<g font-size="12" font-weight="700"><text x="${x[0] - 4}" y="${x[1] - 4}" fill="#ff5a52">X</text><text x="${z[0] + 3}" y="${z[1] + 6}" fill="#3f9bff">Z</text></g>`;
  }

  function renderGL(canvas, project, compiled, view) {
    const c = setup(canvas);
    if (!c) return false;
    const { gl, u, a, buf } = c;
    const dpr = Math.min(3, (root.devicePixelRatio || 1));
    const rect = canvas.getBoundingClientRect();
    const W = Math.round(Math.max(300, rect.width || 640) * dpr), H = Math.round(Math.max(240, rect.height || 340) * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const sim = compiled && compiled.sim;
    const key = sim ? JSON.stringify([sim.odResolved && sim.odResolved.polyline, sim.idResolved && sim.idResolved.polyline, sim.finalState, threadList(project), !!view.section]) : '';
    if (key !== c.key) {
      c.key = key;
      c.mesh = buildMesh(project, compiled, view);
      if (c.mesh) {
        [['p', c.mesh.pos], ['n', c.mesh.nor], ['c', c.mesh.col]].forEach(([k, d]) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.mesh.ind, gl.STATIC_DRAW);
      }
    }
    const doc = root.document;
    const dark = doc && (doc.documentElement.dataset.theme === 'dark' || (!doc.documentElement.dataset.theme && root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches));
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!c.mesh) return true;
    const yaw = view.yaw ?? -0.65, pitch = view.pitch ?? 0.42;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // parça (X,Y,Z) -> ekran ekseni (Z, Y, −X), sonra yaw ve pitch; sütun öncelikli
    const rot = (v) => { const x = v[2], y = v[1], z = -v[0]; const x1 = x * cy + z * sy, z1 = -x * sy + z * cy; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; };
    gl.uniformMatrix3fv(u.m, false, new Float32Array([...rot([1, 0, 0]), ...rot([0, 1, 0]), ...rot([0, 0, 1])]));
    // sığdır: parçayı saran küre ekranın kısa kenarına yerleşir
    const k = (Math.min(W * 0.96, H * 1.06) * (view.zoom || 1)) / (2 * c.mesh.radius);
    gl.uniform3f(u.s, (2 * k) / W, (2 * k) / H, 0);
    gl.uniform2f(u.o, (2 * (view.panX || 0) * dpr) / W, (-2 * (view.panY || 0) * dpr) / H);
    gl.uniform1f(u.zm, c.mesh.zMid);
    gl.uniform1f(u.dz, 0.6 / c.mesh.size);
    const alpha = view.glass ? 0.32 : 1;
    gl.uniform1f(u.al, alpha);
    ['p', 'n', 'c'].forEach((q) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf[q]); gl.enableVertexAttribArray(a[q]); gl.vertexAttribPointer(a[q], 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.i);
    if (view.glass) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
    else { gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); }
    gl.drawElements(gl.TRIANGLES, c.mesh.ind.length, gl.UNSIGNED_INT, 0);
    overlay(canvas, compiled, (v) => {
      const q = rot([v[0], v[1], v[2] - c.mesh.zMid]);
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      return [+(cw / 2 + (q[0] * k) / dpr + (view.panX || 0)).toFixed(1), +(ch / 2 - (q[1] * k) / dpr + (view.panY || 0)).toFixed(1)];
    });
    return true;
  }

  const fallback = PC.View3D.render3D;
  PC.View3D.render3D = function (canvas, project, compiled, view) {
    if (!canvas) return;
    if (!renderGL(canvas, project, compiled, view || {})) fallback(canvas, project, compiled, view);
  };
  PC.View3D.buildMesh = buildMesh;
  PC.View3D.earClip = earClip;
})(typeof window !== 'undefined' ? window : globalThis);
