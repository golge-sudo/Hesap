(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  function getInitialStockState(project) {
    const st = project.stock || {};
    const effectiveOD = st.type === 'hex' ? st.hexS / Math.cos(Math.PI / 6) : st.od;
    const initID = st.type === 'tube' ? Math.max(0, st.id || 0) : 0;
    const initZ = Math.max(0, st.faceAllow || 0);
    return {
      faceZ: initZ,
      effectiveOD: effectiveOD || 40,
      currentODMax: effectiveOD || 40,
      idBore: initID,
      idDepth: initID > 0 ? (st.partLen || 50) + 15 : 0,
      odFinished: false,
      idFinished: false,
      partedOff: false,
      cutoffZ: null,
      grooves: [],
      threads: [],
      holes: [],
      polygons: [],
      flats: []
    };
  }

  function cloneState(s) {
    return {
      faceZ: s.faceZ,
      effectiveOD: s.effectiveOD,
      currentODMax: s.currentODMax,
      idBore: s.idBore,
      idDepth: s.idDepth,
      odFinished: s.odFinished,
      idFinished: s.idFinished,
      partedOff: s.partedOff,
      cutoffZ: s.cutoffZ,
      grooves: s.grooves.slice(),
      threads: s.threads.slice(),
      holes: s.holes.slice(),
      polygons: s.polygons.slice(),
      flats: s.flats.slice()
    };
  }

  function findTool(project, toolId) {
    const tools = project.tools || [];
    return tools.find((t) => t.id === toolId) || tools[0] || { slot: 'T0101', name: 'Varsayılan', noseR: 0.4, tip: 3, width: 3, dia: 10 };
  }

  function simulateProcessStock(project) {
    const M = PC.Math;
    const st = project.stock || {};
    const chuckZ = M.parseNum(st.chuckZ, -70);
    const odResolved = PC.Contour.resolveContour(project.contours.od, 'od');
    const idResolved = project.contours.id && project.contours.id.enabled
      ? PC.Contour.resolveContour(project.contours.id, 'id')
      : null;

    let cur = getInitialStockState(project);
    const snapshots = [];

    for (let i = 0; i < project.operations.length; i++) {
      const op = project.operations[i];
      const before = cloneState(cur);
      const alerts = [];
      const tool = findTool(project, op.toolId);

      if (!op.enabled) {
        snapshots.push({ opId: op.id, enabled: false, before, after: cloneState(cur), alerts: [{ level: 'info', text: 'Operasyon pasif (atlanacak).' }] });
        continue;
      }

      if (cur.partedOff) {
        alerts.push({ level: 'error', text: 'Parça önceki adımda kesildi; kesme sonrası operasyon çalıştırılamaz!' });
      }

      const p = op.params || {};
      // Missing/wrong tool warning: required tool must point to a library tool of the right kind
      if (PC.State && PC.State.requiredToolKinds) {
        const tools = project.tools || [];
        PC.State.requiredToolKinds(op).forEach((req) => {
          if (req.onlyIf && !req.onlyIf(p)) return;
          const assigned = op[req.field];
          const tool = assigned && tools.find((t) => t.id === assigned);
          const label = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[req.kind]) || req.kind;
          if (!tool) {
            alerts.push({
              level: 'error',
              text: `Eksik takım: ${label} kütüphanede yok veya seçilmedi. Takımlardan ekleyin ya da bu işlemde bir takım seçin.`
            });
          } else if (tool.kind && req.kind && tool.kind !== req.kind) {
            const have = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[tool.kind]) || tool.kind;
            alerts.push({
              level: 'error',
              text: `Yanlış takım türü: ${label} gerekli (seçili: ${have}). Takım türünü değiştirin ya da otomatik seçin.`
            });
          }
        });
      }

      let minOpZ = 0;

      if (op.type === 'face') {
        const zT = M.parseNum(p.zTarget, 0);
        if (cur.faceZ <= zT + 1e-6) {
          alerts.push({ level: 'warn', text: `Alın payı zaten Z${M.fmtHuman(cur.faceZ)} seviyesinde (talaş yok).` });
        }
        cur.faceZ = Math.min(cur.faceZ, zT);
        minOpZ = zT;
      } else if (op.type === 'od_turn') {
        if (cur.faceZ > 0.05) {
          alerts.push({ level: 'warn', text: `Alın henüz sıfırlanmadı (mevcut alın Z+${M.fmtHuman(cur.faceZ)}). Alın tornalamayı öne almanız önerilir.` });
        }
        if (odResolved.errors.length) {
          alerts.push({ level: 'error', text: 'Dış konturda geometri hatası var.' });
        } else {
          minOpZ = odResolved.bounds.minZ;
          if (odResolved.bounds.maxR * 2 > cur.effectiveOD + 0.05) {
            alerts.push({ level: 'warn', text: `Kontur maksimum çapı (${M.fmtHuman(odResolved.bounds.maxR * 2)}) ham stoktan (${M.fmtHuman(cur.effectiveOD)}) büyük.` });
          }
          cur.currentODMax = Math.min(cur.currentODMax, odResolved.bounds.maxR * 2);
          if (p.doFinish) cur.odFinished = true;
        }
      } else if (op.type === 'id_turn') {
        if (!idResolved || idResolved.primitives.length === 0) {
          alerts.push({ level: 'error', text: 'İç çap konturu aktif değil veya boş.' });
        } else {
          minOpZ = idResolved.bounds.minZ;
          if (cur.idBore <= 0.1) {
            alerts.push({ level: 'error', text: 'Dolu malzeme! İç çap tornalama öncesi merkez ön delik (Delme) operasyonu ekleyin.' });
          } else if (tool.dia > 0 && tool.dia >= cur.idBore - 0.5) {
            alerts.push({ level: 'error', text: `İç kater çapı (Ø${M.fmtHuman(tool.dia)}) ön deliğe (Ø${M.fmtHuman(cur.idBore)}) sığmıyor!` });
          }
          if (idResolved.bounds.maxR * 2 <= cur.idBore - 0.05) {
            alerts.push({ level: 'warn', text: 'İç kontur çapı mevcut ön delikten küçük görünüyor.' });
          }
          cur.idBore = Math.max(cur.idBore, idResolved.bounds.maxR * 2);
          if (p.doFinish) cur.idFinished = true;
        }
      } else if (op.type === 'groove') {
        const zEnd = M.parseNum(p.zStart, -10) - Math.max(0, M.parseNum(p.width, 3));
        minOpZ = zEnd;
        const bw = M.parseNum(p.bladeW, tool.width || 3);
        const w = M.parseNum(p.width, 3);
        if (bw > w + 1e-6) {
          alerts.push({ level: 'error', text: `Bıçak genişliği (${M.fmtHuman(bw)}) kanal genişliğinden (${M.fmtHuman(w)}) büyük!` });
        }
        cur.grooves.push({ side: p.side || 'od', zStart: M.parseNum(p.zStart, -10), width: w, bottomD: M.parseNum(p.bottomD, 20), topD: M.parseNum(p.topD, cur.currentODMax) });
      } else if (op.type === 'thread') {
        minOpZ = Math.min(M.parseNum(p.zStart, 2), M.parseNum(p.zEnd, -20));
        cur.threads.push({ side: p.side || 'od', majorD: M.parseNum(p.majorD, 20), zStart: M.parseNum(p.zStart, 2), zEnd: M.parseNum(p.zEnd, -20) });
      } else if (op.type === 'drill') {
        const dir = p.dir || 'face';
        const dep = M.parseNum(p.dep, 15);
        const pcd = M.parseNum(p.pcd, 0);
        const z0 = M.parseNum(p.z0, 0);
        const D = M.parseNum(p.D, 8);
        minOpZ = dir === 'face' ? z0 - dep : M.parseNum(p.zPos, -10);
        if (dir === 'face' && Math.abs(pcd) < 1e-6 && M.parseNum(p.n, 1) === 1) {
          cur.idBore = Math.max(cur.idBore, D);
          cur.idDepth = Math.max(cur.idDepth, dep);
        }
        cur.holes.push({ dir, n: M.parseNum(p.n, 1), a0: M.parseNum(p.a0, 0), pcd, z0, zPos: M.parseNum(p.zPos, -10), D, dep });
      } else if (op.type === 'tap') {
        const dir = p.dir || 'face';
        const dep = M.parseNum(p.dep, 12);
        const z0 = M.parseNum(p.z0, 0);
        minOpZ = dir === 'face' ? z0 - dep : M.parseNum(p.zPos, -10);
        const th = PC.Threads.getThreadSpec(p.std || 'M', p.name || 'M6');
        cur.holes.push({ dir, isTap: true, n: M.parseNum(p.n, 1), a0: M.parseNum(p.a0, 0), pcd: M.parseNum(p.pcd, 0), z0, zPos: M.parseNum(p.zPos, -10), D: th.D, dep });
      } else if (op.type === 'polygon') {
        const z0 = M.parseNum(p.z0, 0);
        const z1 = M.parseNum(p.z1, -10);
        minOpZ = Math.min(z0, z1);
        cur.polygons.push({ n: M.parseNum(p.n, 6), s: M.parseNum(p.s, 19), st: p.st || '1', z0, z1, io: p.io || 'o' });
      } else if (op.type === 'flats') {
        const z0 = M.parseNum(p.fz0, 0);
        const z1 = M.parseNum(p.fz1, -15);
        minOpZ = Math.min(z0, z1);
        cur.flats.push({ n: M.parseNum(p.fn, 2), s: M.parseNum(p.fs, 20), a0: M.parseNum(p.fa, 0), z0, z1 });
      } else if (op.type === 'partoff') {
        const pz = M.parseNum(p.partZ, -(st.partLen || 50));
        const bw = M.parseNum(p.bladeW, tool.width || 3);
        const refOff = p.refCorner === 'r' ? 0 : bw;
        minOpZ = pz - refOff;
        cur.partedOff = true;
        cur.cutoffZ = pz;
      }

      if (minOpZ <= chuckZ + 1.0) {
        alerts.push({
          level: 'error',
          text: `AYNA ÇARPMA RİSKİ! Operasyon min Z (${M.fmtHuman(minOpZ)}) ayna sınırına (${M.fmtHuman(chuckZ)}) yaklaştı veya geçti.`
        });
      }

      snapshots.push({ opId: op.id, enabled: true, before, after: cloneState(cur), alerts });
    }

    return {
      odResolved,
      idResolved,
      snapshots,
      finalState: cur
    };
  }

  PC.StockSim = {
    getInitialStockState,
    simulateProcessStock,
    findTool
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.StockSim;
  }
})(typeof window !== 'undefined' ? window : globalThis);
