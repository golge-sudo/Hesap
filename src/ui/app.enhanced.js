(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  const OP_LABELS = {
    face: 'Alın Tornalama',
    od_turn: 'Dış Çap Kaba + Finiş',
    id_turn: 'İç Çap Kaba + Finiş',
    groove: 'Kanal Açma (G75)',
    thread: 'Diş Çekme (G76)',
    drill: 'Delik Delme (G83/G87)',
    tap: 'Kılavuz Çekme (G84/G88)',
    polygon: 'G112 Çokgen',
    flats: 'Anahtar Yüzü',
    relief: 'Boşaltma Kanalı (DIN 76 / 509)',
    partoff: 'Parça Kesme + Arka Pah'
  };

  const OP_DESCRIPTIONS = {
    face: 'Alın düzeltme',
    od_turn: 'Dış kaba + finiş',
    id_turn: 'İç kaba + finiş',
    groove: 'Kanal / kesme',
    thread: 'G76 diş çekme',
    drill: 'Delik delme',
    tap: 'Kılavuz çekme',
    polygon: 'G112 kutupsal',
    flats: 'Anahtar yüzü',
    relief: 'DIN 76 / DIN 509',
    partoff: 'Kesme + arka pah'
  };

  const OP_TILE_ORDER = ['face', 'od_turn', 'id_turn', 'groove', 'thread', 'drill', 'tap', 'polygon', 'flats', 'relief', 'partoff'];

  // Element / işlem türü ikonları: sade çizgi şemaları (marka görseli değil)
  function opIconSvg(type) {
    const open = '<svg viewBox="0 0 64 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">';
    switch (type) {
      case 'face': return open + '<path d="M46 6v24M46 6h12M46 30h12"/><path d="M8 18h24"/><path d="M25 12l7 6-7 6"/></svg>';
      case 'od_turn': return open + '<path d="M6 8h18v6h14v6h20"/><path d="M6 28h52" stroke-dasharray="3 3"/></svg>';
      case 'id_turn': return open + '<path d="M6 28h16V16h18V8h18"/><path d="M6 6h52" stroke-dasharray="3 3"/></svg>';
      case 'groove': return open + '<path d="M6 9h16v13h8V9h28"/><path d="M6 30h52" stroke-dasharray="3 3"/></svg>';
      case 'thread': return open + '<path d="M6 18l5-9 5 18 5-18 5 18 5-18 5 18 5-18 5 18 5-18 5 9"/></svg>';
      case 'drill': return open + '<path d="M16 11h18v14H16z"/><path d="M34 18l22-7v14z"/><path d="M4 18h8" stroke-dasharray="2 2"/></svg>';
      case 'tap': return open + '<path d="M8 10h30v16H8z"/><path d="M13 10v16M18 10v16M23 10v16M28 10v16M33 10v16"/><path d="M38 18h14M46 12v12M52 12v12"/></svg>';
      case 'polygon': return open + '<path d="M20 6h24l12 12-12 12H20L8 18z"/><circle cx="32" cy="18" r="2.4" fill="currentColor" stroke="none"/></svg>';
      case 'flats': return open + '<path d="M18 8h28M18 28h28"/><path d="M18 8a14 14 0 0 0 0 20M46 8a14 14 0 0 1 0 20"/></svg>';
      case 'relief': return open + '<path d="M6 24h24l6 6h10V8h12"/><path d="M6 33h52" stroke-dasharray="3 3"/></svg>';
      case 'partoff': return open + '<path d="M6 8h24v20H6z"/><path d="M50 8h8v20h-8z"/><path d="M40 3v18" stroke-width="3.4"/><path d="M40 21l-3-5M40 21l3-5"/></svg>';
      default: return open + '</svg>';
    }
  }

  function elemIconSvg(kind) {
    const open = '<svg viewBox="0 0 56 26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">';
    switch (kind) {
      case 'line': return open + '<path d="M6 20h22V8h22"/><circle cx="50" cy="8" r="2.4" fill="currentColor" stroke="none"/></svg>';
      case 'taper': return open + '<path d="M6 21L46 5"/><path d="M34 5h12v7" stroke-dasharray="3 2"/><circle cx="46" cy="5" r="2.4" fill="currentColor" stroke="none"/></svg>';
      case 'arc': return open + '<path d="M6 20Q28 1 50 20"/><circle cx="50" cy="20" r="2.4" fill="currentColor" stroke="none"/></svg>';
      case 'chamfer': return open + '<path d="M6 21h20l14-14h10"/><path d="M20 21l6 0 0-6" stroke-width="1.4" stroke-dasharray="2 2"/></svg>';
      case 'radius': return open + '<path d="M6 21h18Q40 21 40 6v-1"/><path d="M26 21a14 14 0 0 0 14-14" stroke-width="1.3" stroke-dasharray="2 2"/></svg>';
      default: return open + '</svg>';
    }
  }

  // Hızlı şablonlar - mobil için tek tık hazır parçalar
  const QUICK_PRESETS = {
    'steel-shaft': {
      name: 'Çelik Mil (Standart)',
      icon: '🔩',
      stock: { type: 'solid', od: 50, partLen: 80, faceAllow: 1.5, chuckZ: -90, chuckJawDia: 68, material: 'steel' },
      ops: [
        { type: 'face', name: 'Alın Düzeltme', params: { ap: 1, finAp: 0.2, f: 0.2, vc: 180 } },
        { type: 'od_turn', name: 'Dış Tornalama', params: { doRough: true, doFinish: true, ap: 2, retract: 0.5, uFin: 0.4, wFin: 0.15, fRough: 0.25, fFinish: 0.1, vcRough: 180, vcFinish: 220 } },
        { type: 'groove', name: 'Emniyet Kanalı', params: { side: 'od', zStart: -15, width: 3, bottomD: 22, topD: 48, bladeW: 3, peck: 1.5, f: 0.08, vc: 110 } },
        { type: 'thread', name: 'M24x1.5 Diş', params: { side: 'od', std: 'MF', specName: 'M24x1.5', majorD: 24, zStart: 2, zEnd: -18, passes: 6, springPasses: 2, rpm: 900 } },
        { type: 'partoff', name: 'Parça Kesme', params: { partZ: -80, od: 48, chamferLen: 1.5, bladeW: 3, fChamfer: 0.08, fPart: 0.06, vc: 110 } }
      ]
    },
    'alu-shaft': {
      name: 'Alüminyum Mil (Hızlı)',
      icon: '⚡',
      stock: { type: 'solid', od: 40, partLen: 60, faceAllow: 1, chuckZ: -70, chuckJawDia: 55, material: 'aluminum' },
      ops: [
        { type: 'face', name: 'Alın', params: { ap: 1.5, finAp: 0.2, f: 0.3, vc: 350 } },
        { type: 'od_turn', name: 'Dış Tornalama', params: { doRough: true, doFinish: true, ap: 3, retract: 0.8, uFin: 0.3, wFin: 0.1, fRough: 0.3, fFinish: 0.12, vcRough: 350, vcFinish: 420 } },
        { type: 'partoff', name: 'Kesme', params: { partZ: -60, od: 38, chamferLen: 1, bladeW: 2.5, fChamfer: 0.1, fPart: 0.08, vc: 200 } }
      ]
    },
    'hex-nut': {
      name: 'Altıgen Somun (G112)',
      icon: '🔷',
      stock: { type: 'hex', hexS: 36, partLen: 25, faceAllow: 1, chuckZ: -35, chuckJawDia: 50, material: 'steel' },
      ops: [
        { type: 'face', name: 'Alın', params: { ap: 1, finAp: 0.2, f: 0.2, vc: 180 } },
        { type: 'polygon', name: 'G112 Altıgen SW36', params: { io: 'o', st: '1', lead: '1', n: 6, s: 36, raw: 42, d: 8, f: 160, pt: 'r', pd: 4, zs: 2, z0: 0, z1: -22, ap: 4, rpm: 2800 } },
        { type: 'drill', name: 'Merkez Delik Ø12', params: { dir: 'face', n: 1, pcd: 0, z0: 0, D: 12, dep: 18, vc: 65, fz: 0.12 } },
        { type: 'tap', name: 'M12 Kılavuz', params: { dir: 'face', n: 1, pcd: 0, z0: 0, std: 'M', name: 'M12', dep: 16, vc: 12 } }
      ]
    },
    'bushing': {
      name: 'Flanşlı Burç (İç/Dış)',
      icon: '🔧',
      stock: { type: 'solid', od: 60, id: 0, partLen: 40, faceAllow: 1.5, chuckZ: -55, chuckJawDia: 75, material: 'alloy' },
      // İç kontur: Ø25 ön delikten Ø32 × 30 mm iç çapa
      id: { enabled: true, startX: 32, startZ: 0, segments: [{ x: 32, z: -30 }] },
      ops: [
        { type: 'face', name: 'Alın', params: { ap: 1.5, finAp: 0.2, f: 0.22, vc: 145 } },
        { type: 'drill', name: 'Merkez Ön Delik', params: { dir: 'face', n: 1, pcd: 0, z0: 0, D: 25, dep: 30, vc: 50, fz: 0.1 } },
        { type: 'od_turn', name: 'Dış Tornalama', params: { doRough: true, doFinish: true, ap: 2, retract: 0.5, uFin: 0.4, wFin: 0.15, fRough: 0.22, fFinish: 0.08, vcRough: 145, vcFinish: 185 } },
        { type: 'id_turn', name: 'İç Tornalama', params: { doRough: true, doFinish: true, ap: 1.5, retract: 0.4, uFin: 0.3, wFin: 0.1, fRough: 0.16, fFinish: 0.08, vcRough: 115, vcFinish: 155 } },
        { type: 'groove', name: 'İç Kanal', params: { side: 'id', zStart: -10, width: 4, bottomD: 36, topD: 32, bladeW: 3, peck: 1.5, f: 0.07, vc: 90 } },
        { type: 'partoff', name: 'Arka Pah + Kes', params: { partZ: -40, od: 58, chamferLen: 1, chamferAng: 45, bladeW: 3, refCorner: 'l', fChamfer: 0.08, fPart: 0.06, vc: 110 } }
      ]
    },
    'threaded-rod': {
      name: 'Dişli Çubuk (Uzun)',
      icon: '📏',
      stock: { type: 'solid', od: 20, partLen: 150, faceAllow: 1, chuckZ: -160, chuckJawDia: 40, material: 'steel' },
      ops: [
        { type: 'face', name: 'Alın', params: { ap: 0.8, finAp: 0.2, f: 0.18, vc: 180 } },
        { type: 'od_turn', name: 'Dış Kaba', params: { doRough: true, doFinish: false, ap: 2, fRough: 0.24, vcRough: 180 } },
        { type: 'thread', name: 'M20x1.5 Uzun Diş', params: { side: 'od', std: 'MF', specName: 'M20x1.5', majorD: 20, zStart: 2, zEnd: -145, passes: 8, springPasses: 3, rpm: 800 } },
        { type: 'partoff', name: 'Kesme', params: { partZ: -150, od: 18, bladeW: 2.5, fPart: 0.06, vc: 110 } }
      ]
    }
  };

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 📱 Mobile detection & haptic
  const isMobile = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const vibrate = (pattern) => {
    if (navigator.vibrate && isMobile()) navigator.vibrate(pattern);
  };

  // 🔗 Share via URL (localStorage -> URL hash)
  function encodeProjectToHash(project) {
    try {
      const json = JSON.stringify(project);
      const compressed = btoa(unescape(encodeURIComponent(json)));
      return compressed;
    } catch (e) { return null; }
  }

  function decodeProjectFromHash(hash) {
    try {
      const json = decodeURIComponent(escape(atob(hash)));
      return JSON.parse(json);
    } catch (e) { return null; }
  }

  function initApp() {
    const $ = (id) => document.getElementById(id);
    if (!$('cam-view')) return;

    // 🎯 Load from URL hash if present (shareable links)
    let project = PC.State.loadFromStorage() || PC.State.createDefaultPreset();
    if (location.hash.startsWith('#p=')) {
      const loaded = decodeProjectFromHash(location.hash.slice(3));
      if (loaded && loaded.stock && loaded.contours && Array.isArray(loaded.operations)) {
        project = loaded;
        PC.State.saveToStorage(project);
      }
    }

    let appMode = 'cam';
    let activeStep = 'contour';
    let contourSide = 'od';
    let selectedSeg = { side: 'od', index: 0 };
    let selectedOpId = project.operations[0] ? project.operations[0].id : null;
    let viewMode = '2d';
    let simPlaying = false;
    let simProgress = 1.0;
    let simSpeed = 1.0;
    let lastFrameTs = 0;
    let rafId = null;
    let view3dState = { yaw: -0.65, pitch: 0.42, zoom: 1, panX: 0, panY: 0, section: false, glass: false };
    const view2dState = { zoom: 1, panX: 0, panY: 0 };
    let optStop = false, singleBlock = false, stopAt = null, stopNote = '';
    let compiled = null;
    let timeline = null;
    let hitSegments = [];
    let dragOpIndex = null;
    let quickPanelOpen = false;

    function recompile() {
      PC.State.saveToStorage(project);
      compiled = PC.Post.compileProgram(project);
      timeline = PC.Toolpath.assignLines(compiled, PC.Toolpath.buildTimeline(compiled));
      // Süreç ağacı açıksa listeyi (süre/özet/kontroller) odak kaybettirmeden tazele
      if (activeStep === 'tree') refreshTreeList();
      renderPreview();
      renderGCodePane();
      renderTopMetrics();
      renderProgStrip();
      if (activeStep === 'gcode') renderGCodeSummaryStep();
      updateShareButton();
    }

    // Üst şeritteki program numarası + aktif N satırı (program şeridi)
    function renderProgStrip() {
      const el = $('prog-strip');
      if (!el) return;
      const progNum = String((project.meta && project.meta.programNumber) || '0001')
        .replace(/\D/g, '').padStart(4, '0').slice(-4);
      let lineNo = 1;
      if (timeline && timeline.segments.length) {
        const p = Math.min(0.999, Math.max(0, simProgress));
        const samp = PC.Toolpath.sampleTimelineAt(timeline, p);
        if (samp && samp.seg) lineNo = (samp.seg.lineStart || 0) + 1;
      }
      el.innerHTML = `<b>O${esc(progNum)}</b><span>N${String(lineNo).padStart(5, '0')}</span>`;
    }

    function updateShareButton() {
      const btn = $('share-btn');
      if (!btn) return;
      const hash = encodeProjectToHash(project);
      btn.onclick = () => {
        if (!hash) return alert('Proje çok büyük, kısaltılamıyor.');
        const url = location.origin + location.pathname + '#p=' + hash;
        if (navigator.share && isMobile()) {
          navigator.share({ title: 'PocketCAM Proje', text: project.meta.partName, url });
        } else {
          navigator.clipboard.writeText(url).then(() => {
            btn.textContent = '✓ Kopyalandı';
            vibrate(50);
            setTimeout(() => { btn.textContent = '🔗 Paylaş'; }, 1500);
          });
        }
      };
    }

    function renderTopMetrics() {
      const mEl = $('top-metrics');
      if (!mEl || !compiled) return;
      const errCount = compiled.opResults.reduce((acc, r) => acc + r.alerts.filter((a) => a.level === 'error').length + r.checks.filter((c) => !c[0]).length, 0) +
        compiled.sim.odResolved.errors.length + (compiled.sim.idResolved ? compiled.sim.idResolved.errors.length : 0);
      const warnCount = compiled.opResults.reduce((acc, r) => acc + r.alerts.filter((a) => a.level === 'warn').length, 0);
      const mins = Math.floor(compiled.totalSec / 60);
      const secs = Math.round(compiled.totalSec % 60);
      const timeStr = mins > 0 ? `${mins} dk ${secs} sn` : `${secs} sn`;
      mEl.innerHTML =
        `<span class="pill pill-time">Süre ~<b>${timeStr}</b></span>` +
        `<span class="pill pill-ops">Op: <b>${compiled.opResults.filter((r) => r.enabled).length}</b></span>` +
        (errCount > 0 ? `<span class="pill err">Hata: <b>${errCount}</b></span>` : `<span class="pill ok">Hazır ✓</span>`) +
        (warnCount > 0 ? `<span class="pill warn pill-warn">Uyarı: <b>${warnCount}</b></span>` : '');
    }

    function renderPreview() {
      const c2 = $('sim-canvas-2d');
      const c3 = $('sim-canvas-3d');
      if (c2 && c3) {
        c2.hidden = viewMode !== '2d';
        c3.hidden = viewMode !== '3d';
      }
      if (viewMode === '2d' && c2) {
        hitSegments = PC.View2D.render2D(c2, project, compiled, timeline, {
          progress: simProgress,
          showSim: true,
          selectedSeg: activeStep === 'contour' ? selectedSeg : null,
          view: view2dState
        });
      } else if (viewMode === '3d' && c3) {
        PC.View3D.render3D(c3, project, compiled, view3dState);
      }
      const scrub = $('sim-scrub');
      if (scrub) scrub.value = Math.round(simProgress * 1000);
      const pct = $('sim-pct');
      if (pct) pct.textContent = Math.round(simProgress * 100) + '%';
      renderProgStrip();
      renderSimLine();
    }

    function currentSample() {
      if (!timeline || !timeline.segments.length) return null;
      return PC.Toolpath.sampleTimelineAt(timeline, simProgress);
    }

    // o anki NC satırı ve takım konumu
    function renderSimLine() {
      const el = $('sim-line');
      if (!el) return;
      const s = currentSample();
      el.textContent = !s ? '' : `${stopNote}${s.seg.line + 1} · ${compiled.lines[s.seg.line] || ''} → X${(2 * s.r).toFixed(3)} Z${s.z.toFixed(3)}`;
    }

    function renderGCodePane() {
      const pre = $('nc-output');
      const sum = $('nc-summary');
      if (!pre || !compiled) return;

      let activeRange = null;
      if (simProgress < 0.999 && timeline && timeline.segments.length) {
        const samp = PC.Toolpath.sampleTimelineAt(timeline, simProgress);
        if (samp) activeRange = [samp.seg.line, samp.seg.line];
      }

      const htmlLines = compiled.lines.map((l, idx) => {
        const isHi = activeRange && idx >= activeRange[0] && idx <= activeRange[1];
        return `<span class="ncl${isHi ? ' hi' : ''}"><i class="ln">${idx + 1}</i>${esc(l)}</span>`;
      });
      pre.innerHTML = htmlLines.join('\n');
      // etkin satır NC penceresinde görünür kalsın (sayfa kaydırılmaz)
      const hi = pre.querySelector('.hi');
      if (hi) {
        const d = hi.getBoundingClientRect().top - pre.getBoundingClientRect().top;
        if (d < 0 || d > pre.clientHeight - 24) pre.scrollTop += d - pre.clientHeight / 2;
      }

      if (sum) {
        const ctrl = PC.Post.getController(project.meta.controller);
        sum.textContent = `${ctrl.name} • ${compiled.lines.length} satır • Tahmini çevrim ~${Math.round(compiled.totalSec)} sn`;
      }
    }

    function toolKindOptions(selected) {
      const kinds = (PC.State && PC.State.TOOL_KINDS) || {};
      let html = '';
      if (selected && !kinds[selected]) {
        html += `<option value="${esc(selected)}" selected>${esc(selected)}</option>`;
      }
      html += Object.keys(kinds).map((k) => `<option value="${esc(k)}"${k === selected ? ' selected' : ''}>${esc(kinds[k])}</option>`).join('');
      return html;
    }

    function addToolToLibrary(kind) {
      const proto = ((PC.State && PC.State.DEFAULT_TOOLS) || []).find((t) => t.kind === kind) || {};
      let maxNum = 0;
      (project.tools || []).forEach((t) => {
        const mm = /T(\d+)/.exec(t.slot || '');
        if (mm) maxNum = Math.max(maxNum, parseInt(mm[1].slice(0, 2), 10) || 0);
      });
      const n = maxNum + 1;
      const pad = String(n).padStart(2, '0');
      const kindLabel = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[kind]) || kind || 'Takım';
      const tool = {
        id: PC.State.uid('t'),
        slot: 'T' + pad + pad,
        name: proto.name || kindLabel,
        kind: kind || proto.kind || 'od_finish',
        noseR: proto.noseR !== undefined ? proto.noseR : 0.4,
        tip: proto.tip !== undefined ? proto.tip : 3,
        width: proto.width !== undefined ? proto.width : 0,
        dia: proto.dia !== undefined ? proto.dia : 0
      };
      project.tools.push(tool);
      return tool;
    }

    function requiredToolIssue(op) {
      if (!op || !PC.State || !PC.State.requiredToolKinds) return null;
      const p = op.params || {};
      const reqs = PC.State.requiredToolKinds(op).filter((req) => !req.onlyIf || req.onlyIf(p));
      for (let i = 0; i < reqs.length; i++) {
        const req = reqs[i];
        const assigned = op[req.field];
        const tool = assigned ? (project.tools || []).find((t) => t.id === assigned) : null;
        const label = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[req.kind]) || req.kind;
        if (!tool) return { field: req.field, kind: req.kind, label, text: `Eksik takım: ${label}` };
        if (req.kind && tool.kind && tool.kind !== req.kind) {
          const have = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[tool.kind]) || tool.kind;
          return { field: req.field, kind: req.kind, label, text: `Yanlış takım türü: ${label} gerekli (seçili: ${have})` };
        }
      }
      return null;
    }

    function renderStockPanel() {
      const el = $('step-stock');
      if (!el) return;
      const st = project.stock;
      const meta = project.meta;
      const mats = PC.Materials.listMaterials();
      const ctrls = PC.Post.getAllControllers();
      const kindOpts = (sel) => toolKindOptions(sel);

      const allowRows = project.operations.map((op, idx) => {
        const p = op.params || {};
        const reqs = PC.State.requiredToolKinds(op).filter((req) => !req.onlyIf || req.onlyIf(p));
        const issue = requiredToolIssue(op);
        const isSel = op.id === selectedOpId;
        const fields = reqs.map((req) => {
          const assigned = op[req.field];
          const opts = project.tools.map((t) => `<option value="${esc(t.id)}"${t.id === assigned ? ' selected' : ''}>${esc(t.slot)} — ${esc(t.name)}</option>`).join('');
          const kindLabel = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[req.kind]) || req.kind;
          return `<label class="w">${req.field === 'finishToolId' ? 'Finiş takımı' : 'Takım'} <span class="kind-tag">${esc(kindLabel)}</span>
            <select data-ak="${esc(req.field)}" data-oi="${esc(op.id)}"><option value="">— Seçilmedi (eksik) —</option>${opts}</select>
          </label>`;
        }).join('');
        const allowance = (op.type === 'od_turn' || op.type === 'id_turn')
          ? `<label>X Finiş Payı U (mm)<input type="number" step="0.05" data-apf="uFin" data-oi="${esc(op.id)}" value="${esc(p.uFin !== undefined ? p.uFin : '')}"></label>
             <label>Z Finiş Payı W (mm)<input type="number" step="0.05" data-apf="wFin" data-oi="${esc(op.id)}" value="${esc(p.wFin !== undefined ? p.wFin : '')}"></label>
             <label class="chk-row w" title="Açıkken G41/G42 G70 çevriminden önce verilir, G40 sonra iptal eder. Kapalıyken yol hayali uç yoludur."><input type="checkbox" data-apc="useTNRC" data-oi="${esc(op.id)}"${p.useTNRC !== false ? ' checked' : ''}><span>Takım burnu telafisi (G41/G42)</span></label>`
          : '';
        return `<div class="allow-row${isSel ? ' sel' : ''}" data-allowop="${esc(op.id)}">
          <div class="allow-hd">
            <b>${idx + 1}. ${esc(op.name)}</b>
            <span class="kind-tag">${esc(OP_LABELS[op.type] || op.type)}</span>
          </div>
          <div class="allow-grid">${fields}${allowance}</div>
          ${issue ? `<div class="miss"><span>${esc(issue.text)}</span>${
            PC.State.toolByKind(project, issue.kind)
              ? `<button type="button" class="btn-sm" data-autoop="${esc(op.id)}">Otomatik Seç</button>`
              : `<button type="button" class="btn-sm" data-addkind="${esc(issue.kind)}" data-addop="${esc(op.id)}">Bu türden ekle</button>`
          }</div>` : ''}
        </div>`;
      }).join('');

      try {
        el.innerHTML = `
        <div class="card">
          <div class="card-hd"><h2>Ham Stok ve Parça Tanımı</h2>
            <button type="button" class="btn-sm" id="apply-mat-btn">Malzeme Önerilerini Uygula</button>
          </div>
          <div class="g">
            <label>Stok Tipi
              <select id="st-type">
                <option value="solid"${st.type === 'solid' ? ' selected' : ''}>Dolu Mil (OD Ø)</option>
                <option value="tube"${st.type === 'tube' ? ' selected' : ''}>Boru / Ön Delikli</option>
                <option value="hex"${st.type === 'hex' ? ' selected' : ''}>Altıgen Stok (SW)</option>
              </select>
            </label>
            <label>Malzeme Grubu
              <select id="st-mat">${mats.map((m) => `<option value="${m.id}"${st.material === m.id ? ' selected' : ''}>[${m.iso}] ${esc(m.name)}</option>`).join('')}</select>
            </label>
            <label id="lbl-st-od"${st.type === 'hex' ? ' hidden' : ''}>Ham Dış Çap Ø (mm)
              <input id="st-od" type="number" step="0.5" value="${esc(st.od)}">
            </label>
            <label id="lbl-st-hex"${st.type !== 'hex' ? ' hidden' : ''}>Altıgen Anahtar Ölçüsü SW (mm)
              <input id="st-hex" type="number" step="0.5" value="${esc(st.hexS)}">
            </label>
            <label id="lbl-st-id"${st.type !== 'tube' ? ' hidden' : ''}>Ön Delik İç Çap ID Ø (mm)
              <input id="st-id" type="number" step="0.5" value="${esc(st.id)}">
            </label>
            <label>Bitmiş Parça Boyu L (mm)
              <input id="st-len" type="number" step="0.5" value="${esc(st.partLen)}">
            </label>
            <label>Alın Payı Z+ (mm)
              <input id="st-face" type="number" step="0.1" value="${esc(st.faceAllow)}">
            </label>
            <label>Ayna Çenesi Sınırı Z− (mm)
              <input id="st-chuck" type="number" step="1" value="${esc(st.chuckZ)}">
            </label>
            <label>Ayna Çene Çapı (görsel, mm)
              <input id="st-jaw" type="number" step="1" value="${esc(st.chuckJawDia || 68)}">
            </label>
          </div>
        </div>

        <div class="card">
          <div class="card-hd"><h2>Takım &amp; Paylar — Otomatik Takım Seçimi</h2>
            <span class="todo-tag" title="Referans etiketi doğrulanmadı: alan adları tezgah ekranından teyit edilecek">TODO-ETIKET</span>
          </div>
          <div class="allow-list">${allowRows || '<p class="n">Henüz operasyon yok. 3. İşlemler adımından ekleyin.</p>'}</div>
          <div class="btn-bar" style="margin-bottom:0">
            <button type="button" class="btn-sm btn-sec" id="auto-all-tools">Tümüne Otomatik Takım Seç</button>
          </div>
        </div>

        <div class="card">
          <div class="card-hd"><h2>Takım Kütüphanesi (${project.tools.length} İstasyon)</h2>
            <button type="button" class="btn-sm" id="add-tool-btn">+ Takım Ekle</button>
          </div>
          <div class="tool-list">
            ${project.tools.map((t, ti) => `
              <div class="tool-row" data-ti="${ti}">
                <input class="t-slot" data-tf="slot" value="${esc(t.slot)}" aria-label="İstasyon">
                <input class="t-name" data-tf="name" value="${esc(t.name)}" aria-label="Takım adı">
                <select class="t-kind-lbl" data-tf="kind" aria-label="Takım türü">${kindOpts(t.kind)}</select>
                <label class="mini t-r">R<input type="number" step="0.05" data-tf="noseR" value="${esc(t.noseR)}"></label>
                <label class="mini t-size">Ø/W<input type="number" step="0.5" data-tf="size" value="${esc(t.width || t.dia || 0)}"></label>
                <button type="button" class="btn-icon del-tool" data-ti="${ti}" title="Sil" aria-label="Takımı sil">✕</button>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h2>Kontrolör ve Program Ayarları</h2>
          <div class="g">
            <label class="w">Hedef Kontrolör (Post-Processor)
              <select id="meta-ctrl">${ctrls.map((c) => `<option value="${c.id}"${meta.controller === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
            </label>
            <label>Program No (O)
              <input id="meta-prog" value="${esc(meta.programNumber)}">
            </label>
            <label>Parça Adı
              <input id="meta-name" value="${esc(meta.partName)}">
            </label>
            <label>Kaba / Diş Çıktı Modu
              <select id="meta-cycle">
                <option value="cycle"${meta.cycleMode === 'cycle' ? ' selected' : ''}>Çevrim (G71/G70/G75/G76)</option>
                <option value="expanded"${meta.cycleMode === 'expanded' ? ' selected' : ''}>Açık Paso (G01/G92)</option>
              </select>
            </label>
            <label>G-Kod Yazımı
              <select id="meta-compact">
                <option value="short"${meta.compact !== false ? ' selected' : ''}>Kısa (tekrarlar yazılmaz)</option>
                <option value="full"${meta.compact === false ? ' selected' : ''}>Tam (her eksen yazılır)</option>
              </select>
            </label>
            <label>Çubuktan Parça Adedi (1: tek parça)
              <input id="meta-bar" type="number" min="1" max="999" step="1" value="${esc(meta.barCount || 1)}">
            </label>
            ${Number(meta.barCount) > 1 ? `<label>Alt Program No
              <input id="meta-barsub" type="number" value="${esc(meta.barSub || 8000)}">
            </label>
            <label>M98 Yazımı
              <select id="meta-barfmt">
                <option value="p"${(meta.barFmt || (meta.controller === 'mitsubishi' ? 'l' : 'p')) === 'p' ? ' selected' : ''}>M98 P(adet)(no)</option>
                <option value="l"${(meta.barFmt || (meta.controller === 'mitsubishi' ? 'l' : 'p')) === 'l' ? ' selected' : ''}>M98 P(no) L(adet)</option>
              </select>
            </label>
            <label>Dayama Takım No
              <input id="meta-bartool" type="number" min="1" value="${esc(meta.barStopTool || 9)}">
            </label>
            <label>Dayama Z (alın payı konumu)
              <input id="meta-barz" type="number" step="0.5" value="${esc(meta.barStopZ ?? project.stock.faceAllow ?? 0)}">
            </label>
            <label>Ayna Açma Kodu (M00: elle)
              <input id="meta-baropen" value="${esc(meta.barOpen || 'M00')}">
            </label>
            <label>Ayna Kapama Kodu (boş: yok)
              <input id="meta-barclose" value="${esc(meta.barClose || '')}">
            </label>` : ''}
            <label>Max Devir (G50 / LIMS)
              <input id="meta-rpm" type="number" step="100" value="${esc(meta.maxRpm)}">
            </label>
            <label>Soğutma Sıvısı
              <select id="meta-cool">
                <option value="M08"${meta.coolant === 'M08' ? ' selected' : ''}>Açık (M08 / M09)</option>
                <option value="NONE"${meta.coolant === 'NONE' ? ' selected' : ''}>Kapalı</option>
              </select>
            </label>
          </div>
          <button type="button" class="btn-sm" id="pm-btn" data-a="pm" style="margin-top:8px">Tezgah post ayarları</button>
        </div>
      `;

      const bind = (id, fn) => {
        const inp = $(id);
        if (inp) inp.addEventListener('input', () => { fn(inp.value); recompile(); });
      };
      $('st-type').onchange = (e) => {
        project.stock.type = e.target.value;
        renderStockPanel();
        recompile();
      };
      $('st-mat').onchange = (e) => { project.stock.material = e.target.value; recompile(); };
      bind('st-od', (v) => { project.stock.od = PC.Math.parseNum(v, 40); });
      bind('st-hex', (v) => { project.stock.hexS = PC.Math.parseNum(v, 36); });
      bind('st-id', (v) => { project.stock.id = PC.Math.parseNum(v, 0); });
      bind('st-len', (v) => { project.stock.partLen = PC.Math.parseNum(v, 40); });
      bind('st-face', (v) => { project.stock.faceAllow = PC.Math.parseNum(v, 0); });
      bind('st-chuck', (v) => { project.stock.chuckZ = PC.Math.parseNum(v, -60); });
      bind('st-jaw', (v) => { project.stock.chuckJawDia = PC.Math.parseNum(v, 68); });

      $('meta-ctrl').onchange = (e) => { project.meta.controller = e.target.value; recompile(); };
      bind('meta-prog', (v) => { project.meta.programNumber = v; });
      bind('meta-name', (v) => { project.meta.partName = v; });
      $('meta-cycle').onchange = (e) => {
        // diş yöntemi program ayarından bağımsız: değişmeden önce her diş operasyonuna yazılır
        (project.operations || []).forEach((o) => { if (o.type === 'thread') o.params.method = PC.Turning.threadMethod(o.params, project); });
        project.meta.cycleMode = e.target.value; recompile();
      };
      $('meta-compact').onchange = (e) => { project.meta.compact = e.target.value === 'short'; recompile(); };
      $('meta-bar').onchange = (e) => {
        project.meta.barCount = Math.max(1, Math.floor(PC.Math.parseNum(e.target.value, 1)));
        recompile();
        setActiveStep(activeStep);
      };
      [['meta-barsub', 'barSub'], ['meta-barfmt', 'barFmt'], ['meta-bartool', 'barStopTool'], ['meta-barz', 'barStopZ'], ['meta-baropen', 'barOpen'], ['meta-barclose', 'barClose']].forEach(([id, key]) => {
        if ($(id)) $(id).onchange = (e) => { project.meta[key] = e.target.value; recompile(); };
      });
      bind('meta-rpm', (v) => { project.meta.maxRpm = PC.Math.parseNum(v, 3500); });
      $('meta-cool').onchange = (e) => { project.meta.coolant = e.target.value; recompile(); };

      $('apply-mat-btn').onclick = () => {
        const mat = PC.Materials.getMaterial(project.stock.material);
        project.operations.forEach((op) => {
          const p = op.params;
          if (op.type === 'face') { p.vc = mat.turning.roughVc; p.f = mat.turning.roughF; }
          if (op.type === 'od_turn') { p.vcRough = mat.turning.roughVc; p.vcFinish = mat.turning.finishVc; p.ap = mat.turning.roughAp; p.fRough = mat.turning.roughF; p.fFinish = mat.turning.finishF; }
          if (op.type === 'id_turn') { p.vcRough = Math.round(mat.turning.roughVc * 0.8); p.vcFinish = Math.round(mat.turning.finishVc * 0.85); p.fRough = +(mat.turning.roughF * 0.75).toFixed(2); p.fFinish = mat.turning.finishF; }
          if (op.type === 'groove') { p.vc = mat.groove.vc; p.f = mat.groove.f; }
          if (op.type === 'drill') { p.vc = mat.drill.vc; p.fz = mat.drill.fz; }
          if (op.type === 'tap') { p.vc = mat.tap.vc; }
          if (op.type === 'polygon') { p.f = mat.mill.f; }
          if (op.type === 'flats') { p.ff = mat.mill.f; }
          if (op.type === 'partoff') { p.vc = mat.groove.vc; p.fPart = mat.groove.partF; }
        });
        recompile();
        renderStockPanel();
      };

      $('add-tool-btn').onclick = () => {
        addToolToLibrary('od_finish');
        renderStockPanel();
        recompile();
      };

      $('auto-all-tools').onclick = () => {
        project.operations.forEach((op) => PC.State.autoAssignTools(op, project));
        recompile();
        renderStockPanel();
      };

      // Operation tool / allowance fields
      el.querySelectorAll('[data-ak]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const op = project.operations.find((o) => o.id === sel.dataset.oi);
          if (!op) return;
          op[sel.dataset.ak] = sel.value || null;
          recompile();
          renderStockPanel();
        });
      });
      el.querySelectorAll('[data-apf]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const op = project.operations.find((o) => o.id === inp.dataset.oi);
          if (!op) return;
          if (!op.params) op.params = {};
          op.params[inp.dataset.apf] = inp.value === '' ? '' : PC.Math.parseNum(inp.value, 0);
          recompile();
        });
      });
      el.querySelectorAll('[data-apc]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const op = project.operations.find((o) => o.id === inp.dataset.oi);
          if (!op) return;
          if (!op.params) op.params = {};
          op.params[inp.dataset.apc] = inp.checked;
          recompile();
        });
      });
      el.querySelectorAll('[data-autoop]').forEach((btn) => {
        btn.onclick = () => {
          const op = project.operations.find((o) => o.id === btn.dataset.autoop);
          if (!op) return;
          PC.State.autoAssignTools(op, project);
          recompile();
          renderStockPanel();
        };
      });
      el.querySelectorAll('[data-addkind]').forEach((btn) => {
        btn.onclick = () => {
          addToolToLibrary(btn.dataset.addkind);
          const op = project.operations.find((o) => o.id === btn.dataset.addop);
          if (op) PC.State.autoAssignTools(op, project);
          recompile();
          renderStockPanel();
        };
      });

      el.querySelectorAll('.tool-row input, .tool-row select').forEach((inp) => {
        inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
          const ti = +inp.closest('.tool-row').dataset.ti;
          const tf = inp.dataset.tf;
          const tool = project.tools[ti];
          if (!tool) return;
          if (tf === 'size') {
            const val = PC.Math.parseNum(inp.value, 0);
            if (tool.kind === 'groove_part') tool.width = val;
            else tool.dia = val;
          } else if (tf === 'noseR') {
            tool.noseR = PC.Math.parseNum(inp.value, 0);
          } else if (tf === 'kind') {
            tool.kind = inp.value;
            // Reassign operations whose selected tool no longer matches the required kind
            project.operations.forEach((op) => {
              const p = op.params || {};
              PC.State.requiredToolKinds(op).forEach((req) => {
                if (req.onlyIf && !req.onlyIf(p)) return;
                const cur = project.tools.find((t) => t.id === op[req.field]);
                if (!cur || (cur.kind && cur.kind !== req.kind)) {
                  const match = PC.State.toolByKind(project, req.kind);
                  op[req.field] = match ? match.id : null;
                }
              });
            });
            recompile();
            renderStockPanel();
            return;
          } else {
            tool[tf] = inp.value;
          }
          recompile();
        });
      });

      el.querySelectorAll('.del-tool').forEach((btn) => {
        btn.onclick = () => {
          if (project.tools.length <= 1) return;
          project.tools.splice(+btn.dataset.ti, 1);
          renderStockPanel();
          recompile();
        };
      });

      // Mobile: enhance number inputs (tool rows kept compact without steppers)
      enhanceNumberInputs(el);
    } catch (e) {
      console.error('[renderStockPanel] Error:', e);
      el.innerHTML = '<div class="card"><h2>Hata</h2><p>Panel yüklenemedi: ' + e.message + '</p></div>';
    }
  }

    function miniContourSvg(resolved, side, selIndex) {
      const poly = (resolved && resolved.polyline) || [];
      if (poly.length < 2) {
        return `<div class="mini-contour" data-mini-contour><svg viewBox="0 0 300 150" role="img" aria-label="Canlı kontur grafiği"><line class="axis" x1="10" y1="136" x2="290" y2="136"/><text class="cap" x="150" y="76" text-anchor="middle">Kontur bekleniyor…</text></svg></div>`;
      }
      const zs = poly.map((p) => p[0]);
      const rs = poly.map((p) => p[1]);
      let minZ = Math.min.apply(null, zs);
      let maxZ = Math.max.apply(null, zs);
      const maxR = Math.max(Math.max.apply(null, rs), 1);
      if (maxZ - minZ < 0.01) maxZ = minZ + 1;
      const W = 300, H = 150, padL = 16, padR = 12, padT = 10, padB = 18;
      const baseY = H - padB;
      const plotW = W - padL - padR;
      const plotH = baseY - padT;
      const xOf = (z) => padL + ((z - minZ) / (maxZ - minZ)) * plotW;
      const yOf = (r) => baseY - (r / (maxR * 1.14)) * plotH;
      const toPath = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${xOf(p[0]).toFixed(1)} ${yOf(p[1]).toFixed(1)}`).join(' ');
      const profPath = toPath(poly);
      const mirrorPath = poly.map((p, i) => `${i ? 'L' : 'M'}${xOf(p[0]).toFixed(1)} ${(baseY + (baseY - yOf(p[1]))).toFixed(1)}`).join(' ');
      let selPts = [];
      (resolved.primitives || []).forEach((pr) => {
        if (pr.segIndex !== selIndex) return;
        if (pr.kind === 'arc' && PC.Math.sampleArcPoints) {
          const pts = PC.Math.sampleArcPoints(pr.from, pr.to, pr.R, pr.dir, 12);
          if (selPts.length) selPts.pop();
          selPts = selPts.concat(pts);
        } else {
          if (!selPts.length) selPts.push(pr.from);
          selPts.push(pr.to);
        }
      });
      const selPath = selPts.length >= 2 ? toPath(selPts) : '';
      const lastSel = selPts.length ? selPts[selPts.length - 1] : null;
      const z0x = xOf(0) >= padL && xOf(0) <= W - padR ? xOf(0) : null;
      return `<div class="mini-contour" data-mini-contour><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Canlı kontur grafiği">
        <line class="axis" x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}"/>
        ${z0x !== null ? `<line class="axis" x1="${z0x.toFixed(1)}" y1="${padT}" x2="${z0x.toFixed(1)}" y2="${baseY}"/>` : ''}
        <path class="mirror" d="${mirrorPath}"/>
        <path class="prof" d="${profPath}"/>
        ${selPath ? `<path class="selp" d="${selPath}"/>` : ''}
        ${lastSel ? `<circle class="pt" cx="${xOf(lastSel[0]).toFixed(1)}" cy="${yOf(lastSel[1]).toFixed(1)}" r="3"/>` : ''}
        <text class="cap" x="${padL}" y="${H - 5}">Z ${minZ.toFixed(1)}…${maxZ.toFixed(1)} mm</text>
        <text class="cap" x="${W - padR}" y="${H - 5}" text-anchor="end">Ø ${(maxR * 2).toFixed(1)} mm</text>
        <text class="cap" x="${padL}" y="${padT + 8}">${side === 'id' ? 'İÇ (ID)' : 'DIŞ (OD)'}</text>
      </svg></div>`;
    }

    function renderContourPanel() {
      const el = $('step-contour');
      if (!el) return;
      const cDef = project.contours[contourSide];
      const resolved = PC.Contour.resolveContour(cDef, contourSide);
      const segs = cDef.segments || [];
      if (selectedSeg.side !== contourSide || selectedSeg.index >= segs.length) {
        selectedSeg = { side: contourSide, index: Math.max(0, segs.length - 1) };
      }

      el.innerHTML = `
        <div class="card">
          <div class="card-hd">
            <h2>1. Kontur Geometrisi</h2>
            <span class="todo-tag" title="Referans etiketi doğrulanmadı: eleman adları tezgah ekranından teyit edilecek">TODO-ETIKET</span>
            <div class="seg-mini">
              <button type="button" id="c-side-od" class="${contourSide === 'od' ? 'on' : ''}">Dış Çap (OD)</button>
              <button type="button" id="c-side-id" class="${contourSide === 'id' ? 'on' : ''}">İç Çap (ID)</button>
            </div>
          </div>

          ${miniContourSvg(resolved, contourSide, selectedSeg.index)}

          ${contourSide === 'id' ? `
            <label class="chk-row">
              <input type="checkbox" id="id-enable"${cDef.enabled ? ' checked' : ''}>
              <span>İç Çap (ID) Konturunu Aktif Et</span>
            </label>
          ` : ''}

          <div class="g">
            <label>Başlangıç Çapı X (mm)<input id="c-sx" type="number" step="0.5" value="${esc(cDef.startX)}"></label>
            <label>Başlangıç Z (mm)<input id="c-sz" type="number" step="0.5" value="${esc(cDef.startZ)}"></label>
          </div>

          <div class="elem-palette" id="elem-palette" role="toolbar" aria-label="Kontur elemanı ekle">
            <button type="button" class="elem-btn" data-addseg="line" title="Düz çizgi / kademe ekle">${elemIconSvg('line')}<span>Çizgi</span></button>
            <button type="button" class="elem-btn" data-addseg="taper" title="Konik geçiş ekle">${elemIconSvg('taper')}<span>Konik</span></button>
            <button type="button" class="elem-btn" data-addseg="arc" title="Yay (G02/G03) ekle">${elemIconSvg('arc')}<span>Yay</span></button>
            <button type="button" class="elem-btn" data-addseg="chamfer" title="Seçili segmente pah (C) uygula">${elemIconSvg('chamfer')}<span>Pah</span></button>
            <button type="button" class="elem-btn" data-addseg="radius" title="Seçili segmente radüs (R) uygula">${elemIconSvg('radius')}<span>Radüs</span></button>
          </div>

          <div class="seg-list">
            ${segs.map((s, idx) => {
              const isSel = selectedSeg.side === contourSide && selectedSeg.index === idx;
              const badge = s.type === 'arc' ? (s.dir || 'G03') : (s.mode === 'xa' ? 'Konik' : s.mode === 'za' ? 'Z+Açı' : 'Çizgi');
              const cornerTxt = s.cornerType === 'chamfer' && s.cornerVal > 0 ? `C${s.cornerVal}` : (s.cornerType === 'radius' && s.cornerVal > 0 ? `R${s.cornerVal}` : '');
              return `
                <div class="seg-item${isSel ? ' sel' : ''}" data-si="${idx}">
                  <div class="seg-hd">
                    <button type="button" class="seg-pick" data-si="${idx}">
                      <span class="badge">${idx + 1}</span>
                      <b>${badge}</b>
                      <span class="seg-coords">X${esc(s.x)} Z${esc(s.z)}${s.type === 'arc' ? ' R' + esc(s.r) : ''}${s.mode === 'xa' || s.mode === 'za' ? ' ∠' + esc(s.a) + '°' : ''}</span>
                      ${cornerTxt ? `<em class="cbadge">${cornerTxt}</em>` : ''}
                    </button>
                    <div class="seg-acts">
                      <button type="button" data-mv="-1" data-si="${idx}" title="Yukarı">↑</button>
                      <button type="button" data-mv="1" data-si="${idx}" title="Aşağı">↓</button>
                      <button type="button" data-del="${idx}" title="Sil">✕</button>
                    </div>
                  </div>
                  ${isSel ? renderSegmentEditor(s) : ''}
                </div>
              `;
            }).join('')}
          </div>

          ${resolved.errors.length ? `<ul class="alerts">${resolved.errors.map((e) => `<li class="no"><b>✗</b> ${esc(e)}</li>`).join('')}</ul>` : ''}
          ${resolved.warnings.length ? `<ul class="alerts">${resolved.warnings.map((w) => `<li class="warn"><b>⚠</b> ${esc(w)}</li>`).join('')}</ul>` : ''}
        </div>
      `;

      $('c-side-od').onclick = () => { contourSide = 'od'; selectedSeg = { side: 'od', index: 0 }; renderContourPanel(); renderPreview(); };
      $('c-side-id').onclick = () => { contourSide = 'id'; selectedSeg = { side: 'id', index: 0 }; renderContourPanel(); renderPreview(); };
      if ($('id-enable')) {
        $('id-enable').onchange = (e) => { cDef.enabled = e.target.checked; recompile(); };
      }

      const refreshMini = () => {
        const host = el.querySelector('[data-mini-contour]');
        if (!host) return;
        const r2 = PC.Contour.resolveContour(cDef, contourSide);
        host.outerHTML = miniContourSvg(r2, contourSide, selectedSeg.index);
      };
      $('c-sx').oninput = (e) => { cDef.startX = PC.Math.parseNum(e.target.value, 0); refreshMini(); recompile(); };
      $('c-sz').oninput = (e) => { cDef.startZ = PC.Math.parseNum(e.target.value, 0); refreshMini(); recompile(); };

      el.querySelectorAll('[data-addseg]').forEach((btn) => {
        btn.onclick = () => {
          const kind = btn.dataset.addseg;
          if (kind === 'chamfer' || kind === 'radius') {
            if (!segs.length) {
              const newSeg = { id: PC.State.uid('s'), type: 'line', mode: 'xz', x: cDef.startX, z: cDef.startZ, a: 0, cornerType: kind, cornerVal: kind === 'chamfer' ? 1 : 1.5 };
              segs.push(newSeg);
              selectedSeg = { side: contourSide, index: segs.length - 1 };
              renderContourPanel();
              recompile();
              return;
            }
            let target = selectedSeg.index;
            if (target === segs.length - 1 && target > 0) target -= 1;
            const seg = segs[target];
            if (seg) {
              seg.cornerType = kind;
              seg.cornerVal = kind === 'chamfer' ? (PC.Math.parseNum(seg.cornerVal, 0) || 1) : (PC.Math.parseNum(seg.cornerVal, 0) || 1.5);
            }
            selectedSeg = { side: contourSide, index: target };
            renderContourPanel();
            recompile();
            return;
          }
          const last = segs[segs.length - 1];
          const lx = last ? PC.Math.parseNum(last.x, cDef.startX) : cDef.startX;
          const lz = last ? PC.Math.parseNum(last.z, cDef.startZ) : cDef.startZ;
          const newSeg = kind === 'arc'
            ? { id: PC.State.uid('s'), type: 'arc', x: lx + 6, z: lz - 3, r: 3, dir: 'G03' }
            : kind === 'taper'
              ? { id: PC.State.uid('s'), type: 'line', mode: 'xa', x: lx + 4, z: lz - 4, a: 30, cornerType: 'none', cornerVal: 0 }
              : { id: PC.State.uid('s'), type: 'line', mode: 'xz', x: lx, z: lz - 10, a: 0, cornerType: 'none', cornerVal: 0 };
          segs.push(newSeg);
          selectedSeg = { side: contourSide, index: segs.length - 1 };
          renderContourPanel();
          recompile();
        };
      });

      el.querySelectorAll('.seg-pick').forEach((btn) => {
        btn.onclick = () => {
          selectedSeg = { side: contourSide, index: +btn.dataset.si };
          renderContourPanel();
          renderPreview();
        };
      });

      el.querySelectorAll('[data-mv]').forEach((btn) => {
        btn.onclick = () => {
          const idx = +btn.dataset.si;
          const dir = +btn.dataset.mv;
          const target = idx + dir;
          if (target < 0 || target >= segs.length) return;
          const tmp = segs[idx];
          segs[idx] = segs[target];
          segs[target] = tmp;
          selectedSeg = { side: contourSide, index: target };
          renderContourPanel();
          recompile();
        };
      });

      el.querySelectorAll('[data-del]').forEach((btn) => {
        btn.onclick = () => {
          segs.splice(+btn.dataset.del, 1);
          selectedSeg = { side: contourSide, index: Math.max(0, segs.length - 1) };
          renderContourPanel();
          recompile();
        };
      });

      el.querySelectorAll('.seg-edit input, .seg-edit select').forEach((inp) => {
        const handler = () => {
          const s = segs[selectedSeg.index];
          if (!s) return;
          const f = inp.dataset.sf;
          if (f === 'type' || f === 'mode' || f === 'dir' || f === 'cornerType') {
            s[f] = inp.value;
            renderContourPanel();
          } else {
            s[f] = PC.Math.parseNum(inp.value, 0);
            refreshMini();
          }
          recompile();
        };
        inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', handler);
      });

      enhanceNumberInputs(el);
    }

    function renderSegmentEditor(s) {
      if (s.type === 'arc') {
        return `
          <div class="seg-edit g">
            <label>Tip<select data-sf="type"><option value="line">Çizgi</option><option value="arc" selected>Yay (G02/G03)</option></select></label>
            <label>Yön<select data-sf="dir"><option value="G02"${s.dir === 'G02' ? ' selected' : ''}>G02 (Saat Yönü)</option><option value="G03"${s.dir === 'G03' ? ' selected' : ''}>G03 (Saat Tersi)</option></select></label>
            <label>Hedef X (Ø)<input type="number" step="0.5" data-sf="x" value="${esc(s.x)}"></label>
            <label>Hedef Z<input type="number" step="0.5" data-sf="z" value="${esc(s.z)}"></label>
            <label>Yarıçap R<input type="number" step="0.5" data-sf="r" value="${esc(s.r)}"></label>
          </div>`;
      }
      const mode = s.mode || 'xz';
      return `
        <div class="seg-edit g">
          <label>Tip<select data-sf="type"><option value="line" selected>Çizgi / Konik</option><option value="arc">Yay (G02/G03)</option></select></label>
          <label>Tanım Modu<select data-sf="mode">
            <option value="xz"${mode === 'xz' ? ' selected' : ''}>X ve Z Koordinatı</option>
            <option value="xa"${mode === 'xa' ? ' selected' : ''}>Hedef X + Konik Açısı</option>
            <option value="za"${mode === 'za' ? ' selected' : ''}>Hedef Z + Konik Açısı</option>
            <option value="dxz"${mode === 'dxz' ? ' selected' : ''}>Artımlı ΔX / ΔZ</option>
          </select></label>
          ${mode === 'xz' || mode === 'xa' ? `<label>Hedef X (Ø)<input type="number" step="0.5" data-sf="x" value="${esc(s.x)}"></label>` : ''}
          ${mode === 'xz' || mode === 'za' ? `<label>Hedef Z<input type="number" step="0.5" data-sf="z" value="${esc(s.z)}"></label>` : ''}
          ${mode === 'xa' || mode === 'za' ? `<label>Açı (° Z'ye göre)<input type="number" step="1" data-sf="a" value="${esc(s.a || 30)}"></label>` : ''}
          ${mode === 'dxz' ? `<label>ΔX (çap)<input type="number" step="0.5" data-sf="dx" value="${esc(s.dx || 0)}"></label><label>ΔZ<input type="number" step="0.5" data-sf="dz" value="${esc(s.dz || -10)}"></label>` : ''}
          <label>Sonraki Köşe<select data-sf="cornerType">
            <option value="none"${s.cornerType === 'none' ? ' selected' : ''}>Keskin</option>
            <option value="chamfer"${s.cornerType === 'chamfer' ? ' selected' : ''}>Pah (C)</option>
            <option value="radius"${s.cornerType === 'radius' ? ' selected' : ''}>Radius (R)</option>
          </select></label>
          ${s.cornerType && s.cornerType !== 'none' ? `<label>${s.cornerType === 'chamfer' ? 'Pah C (mm)' : 'Radius R (mm)'}<input type="number" step="0.2" data-sf="cornerVal" value="${esc(s.cornerVal || 0)}"></label>` : ''}
        </div>`;
    }

    function renderOpInspector(op) {
      if (!op) return '<p class="n">Düzenlemek için listeden bir operasyon seçin.</p>';
      const p = op.params || {};
      const tools = project.tools || [];
      const toolOpts = (sel) => {
        const exists = tools.some((t) => t.id === sel);
        let html = '';
        if (sel && !exists) html += `<option value="${esc(sel)}" selected>Eksik: ${esc(sel)}</option>`;
        html += tools.map((t) => {
          const kl = (PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[t.kind]) || t.kind || '';
          return `<option value="${esc(t.id)}"${t.id === sel ? ' selected' : ''}>${esc(t.slot)} — ${esc(t.name)}${kl ? ' [' + esc(kl) + ']' : ''}</option>`;
        }).join('');
        return html;
      };
      const reqs = PC.State.requiredToolKinds(op).filter((req) => !req.onlyIf || req.onlyIf(p));
      const firstKind = reqs[0] ? ((PC.State.TOOL_KINDS && PC.State.TOOL_KINDS[reqs[0].kind]) || reqs[0].kind) : '';
      const issue = requiredToolIssue(op);

      let fields = `
        <label class="w">Operasyon Adı<input data-of="name" value="${esc(op.name)}"></label>
        <label>Takım${firstKind ? ` <span class="kind-tag">Tür: ${esc(firstKind)}</span>` : ''}<select data-of="toolId"><option value="">— Seçilmedi (eksik) —</option>${toolOpts(op.toolId)}</select></label>
      `;

      if (op.type === 'od_turn' || op.type === 'id_turn') {
        fields += `<label>Finiş Takımı<select data-of="finishToolId"><option value="">— Seçilmedi (eksik) —</option>${toolOpts(op.finishToolId || op.toolId)}</select></label>`;
      }
      if (issue) {
        fields += `<div class="w miss"><span>${esc(issue.text)}</span><button type="button" class="btn-sm" data-a="autoop" data-v="${esc(op.id)}">Otomatik Seç</button></div>`;
      }

      const num = (key, label, step) => `<label>${label}<input type="number" step="${step || '0.1'}" data-pf="${key}" value="${esc(p[key] !== undefined ? p[key] : '')}"></label>`;
      const txt = (key, label) => `<label>${label}<input data-pf="${key}" value="${esc(p[key] !== undefined ? p[key] : '')}"></label>`;
      const sel = (key, label, opts) => `<label>${label}<select data-pf="${key}">${opts.map(([v, l]) => `<option value="${v}"${String(p[key]) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
      const chk = (key, label) => `<label class="chk-row"><input type="checkbox" data-pf="${key}"${p[key] !== false ? ' checked' : ''}><span>${label}</span></label>`;

      if (op.type === 'face') {
        fields += num('ap', 'Kaba Paso ap (mm)', '0.1') + num('finAp', 'Finiş Paso (mm)', '0.05') + num('f', 'İlerleme F (mm/dev)', '0.02') + num('vc', 'Kesme Hızı Vc', '10') + num('zTarget', 'Hedef Z', '0.1') + num('xOver', 'Merkez Geçişi X', '0.2');
      } else if (op.type === 'od_turn' || op.type === 'id_turn') {
        fields += chk('doRough', 'Kaba Tornalama (G71)') + chk('doFinish', 'Finiş Tornalama (G70)') +
          chk('useTNRC', 'Takım burnu telafisi (G41/G42) kullan') +
          num('ap', 'Paso Derinliği ap (mm)', '0.2') + num('retract', 'Geri Çekilme R (mm)', '0.1') +
          num('uFin', 'Çap Finiş Payı U (mm)', '0.05') + num('wFin', 'Boy Finiş Payı W (mm)', '0.05') +
          num('fRough', 'Kaba İlerleme F', '0.02') + num('fFinish', 'Finiş İlerleme F', '0.01') +
          num('vcRough', 'Kaba Vc (m/dk)', '10') + num('vcFinish', 'Finiş Vc (m/dk)', '10');
      } else if (op.type === 'groove') {
        fields += sel('side', 'Yön', [['od', 'Dış Çap (OD)'], ['id', 'İç Çap (ID)']]) +
          num('zStart', 'Kanal Başlangıç Z', '0.5') + num('width', 'Kanal Genişliği (mm)', '0.5') +
          num('bottomD', 'Dip Çap Ø (mm)', '0.5') + num('topD', 'Üst Çap Ø (mm)', '0.5') +
          num('bladeW', 'Bıçak Genişliği (mm)', '0.2') + num('peck', 'Gagalama Q (mm)', '0.2') +
          num('dwellMs', 'Dip Bekleme (ms)', '50') + num('f', 'İlerleme F', '0.01') + num('vc', 'Vc (m/dk)', '10');
      } else if (op.type === 'thread') {
        const stdList = Object.keys(PC.Threads.THR).map((k) => [k, k]);
        const specList = (PC.Threads.THR[p.std || 'M'] || PC.Threads.THR.M).map((r) => [r[0], r[0]]);
        p.method = PC.Turning.threadMethod(p, project);
        if (p.method === 'chip' && (!p.chipBreak || p.chipBreak === 'none')) p.chipBreak = 'normal';
        fields += sel('side', 'Yön', [['od', 'Dış Diş'], ['id', 'İç Diş']]) +
          sel('std', 'Standart', stdList) + sel('specName', 'Ölçü', specList) +
          num('majorD', 'Anma Çapı Ø (mm)', '0.5') + num('customPitch', 'Özel Hatve P (boş: tablo)', '0.25') +
          num('zStart', 'Başlangıç Z', '0.5') + num('zEnd', 'Bitiş Z', '0.5') +
          num('passes', 'Kaba Paso Sayısı', '1') + num('springPasses', 'Yay (Boş) Paso', '1') +
          num('firstCut', 'İlk Paso (mm)', '0.05') + num('minCut', 'Min Paso (mm)', '0.01') +
          num('rpm', 'Devir (S sabit)', '50') +
          sel('insert', 'Elmas (Uç) Tipi', [['std', 'Standart derinlik'], ['full', 'Tam profil'], ['partial', 'Kısmi profil (V)']]) +
          (p.insert === 'partial' ? num('noseR', 'Burun Radyüsü (mm)', '0.01') : '') +
          sel('method', 'Diş Yöntemi', [['g76', 'G76 Çevrimi'], ['g92', 'G92 Çevrimi'], ['g32', 'Düz G32'], ['chip', 'G32 Talaş Kırma']]);
        if (p.method === 'chip') {
          fields += sel('chipBreak', 'Dalga Sıklığı', [['fine', 'Sık (1 devir)'], ['normal', 'Normal (2 devir)'], ['coarse', 'Seyrek (3 devir)']]) +
            sel('chipOutput', 'Çıktı', [['code', 'Düz kod'], ['macro', 'Fanuc Macro B']]) +
            sel('chipLast', 'Son Salınımlı Pasoda Sık Dalga', [['yes', 'Evet'], ['no', 'Hayır']]) +
            (p.insert === 'partial' ? '' : num('chipExtra', 'Tepe Sıyırma: Çapta Fazla Malzeme (mm)', '0.05')) +
            txt('apTable', 'ap Tablosu: toplam radyal derinlikler (boş: otomatik)');
          if (p.side === 'id') {
            if (p.idRet === undefined) p.idRet = 1;
            fields += num('idRet', 'İç Diş Geri Çekilme (delikten, çapta mm)', '0.1') +
              num('barD', 'Bara Çapı (mm)', '1') + num('barF', 'Bara Ekseninden Uca (mm)', '0.5') +
              num('barL', 'Bara Sarkma Boyu (mm)', '1');
          }
        }
      } else if (op.type === 'drill') {
        fields += sel('dir', 'Delik Yönü', [['face', 'Alın (Z)'], ['rad', 'Radyal (X)']]) +
          num('n', 'Delik Sayısı', '1') + num('a0', 'Başlangıç Açısı C', '15') +
          (p.dir === 'rad' ? num('partD', 'Parça Ø (X)', '1') + num('zPos', 'Delik Z Konumu', '0.5') : num('pcd', 'Delik Dairesi Ø (0: Merkez)', '1') + num('z0', 'Alın Yüzey Z', '0.5')) +
          num('D', 'Matkap Ø (mm)', '0.5') + num('dep', 'Derinlik (mm)', '1') +
          num('bt', 'Çıkış Payı (mm)', '0.5') + num('qq', 'Gagalama Q (mm)', '1') +
          num('vc', 'Vc (m/dk)', '5') + num('fz', 'Devir Başı İlerleme', '0.01');
      } else if (op.type === 'tap') {
        const stdList = Object.keys(PC.Threads.THR).map((k) => [k, k]);
        const specList = (PC.Threads.THR[p.std || 'M'] || PC.Threads.THR.M).map((r) => [r[0], r[0]]);
        fields += sel('dir', 'Kılavuz Yönü', [['face', 'Alın (Z)'], ['rad', 'Radyal (X)']]) +
          sel('std', 'Standart', stdList) + sel('name', 'Ölçü', specList) +
          num('n', 'Delik Sayısı', '1') + num('a0', 'Başlangıç Açısı C', '15') +
          (p.dir === 'rad' ? num('partD', 'Parça Ø (X)', '1') + num('zPos', 'Konum Z', '0.5') : num('pcd', 'Delik Dairesi Ø', '1') + num('z0', 'Alın Yüzey Z', '0.5')) +
          num('dep', 'Diş Derinliği (mm)', '1') + sel('hand', 'Yön', [['R', 'Sağ'], ['L', 'Sol']]) +
          num('vc', 'Vc (m/dk)', '2') + txt('rigidM', 'Rijit Kodu (M29 / M329)');
      } else if (op.type === 'polygon') {
        fields += sel('io', 'Kontur', [['o', 'Dış Kontur'], ['i', 'İç Kontur']]) +
          sel('st', 'Ölçü Türü', [['1', 'Anahtar Ölçüsü (S)'], ['2', 'Köşe Çapı']]) +
          sel('lead', 'Giriş', [['1', 'Teğet Yay'], ['2', 'Dik Giriş']]) +
          num('n', 'Kenar Sayısı', '1') + num('s', 'Ölçü (mm)', '0.5') + num('raw', 'Ham Çap Ø', '0.5') +
          num('d', 'Takım Ø (mm)', '0.5') + num('f', 'İlerleme F (mm/dk)', '10') +
          num('z0', 'Z Başlangıç', '0.5') + num('z1', 'Z Son', '0.5') +
          sel('pt', 'Paso Türü', [['m', 'Çok Paso'], ['s', 'Tek Paso'], ['r', 'Kaba + Finiş']]) +
          num('pd', 'Kademe (mm)', '0.5') + num('rpm', 'Canlı Takım Devir', '100');
      } else if (op.type === 'flats') {
        fields += sel('fd', 'Kinematik', [['rad', 'Radyal (C sabit)'], ['rady', 'Radyal + Y'], ['ax', 'Eksenel Polar'], ['axy', 'Eksenel + Y']]) +
          num('fh', 'Parça Ø (mm)', '0.5') + num('fs', 'Anahtar Ölçüsü (mm)', '0.5') +
          num('fn', 'Yüz Sayısı', '1') + num('fa', 'Başlangıç Açısı C', '15') +
          num('fD', 'Takım Ø (mm)', '0.5') + num('ff', 'İlerleme F (mm/dk)', '10') +
          num('fz0', 'Z Yüzey', '0.5') + num('fz1', 'Z Duvar', '0.5') +
          sel('fpt', 'Paso', [['m', 'Çok Paso'], ['s', 'Tek Paso'], ['r', 'Kaba + Finiş']]) +
          num('fpd', 'Kademe (mm)', '0.5') + num('rpm', 'Canlı Takım Devir', '100');
      } else if (op.type === 'relief') {
        fields += sel('rstd', 'Standart', [['din76', 'DIN 76 (diş sonu)'], ['din509', 'DIN 509 (omuz)']]) +
          sel('side', 'Konum', [['od', 'Dış'], ['id', 'İç']]);
        if (p.rstd === 'din509') {
          fields += sel('rform', 'Form', [['E', 'E (yalnız silindir)'], ['F', 'F (silindir + alın)']]) +
            sel('rload', 'Zorlanma', [['normal', 'Normal'], ['fatigue', 'Yüksek (yorulma)']]) +
            num('dia', 'Silindir Çapı Ø', '0.5');
        } else {
          fields += sel('rform', p.side === 'id' ? 'Form (C uzun / D kısa)' : 'Form (A uzun / B kısa)', [['long', 'Normal (uzun)'], ['short', 'Kısa']]) +
            num('dia', 'Diş Anma Çapı Ø', '0.5') + num('pitch', 'Hatve', '0.25');
        }
        fields += num('zShoulder', 'Omuz Alnı Z', '0.5') + num('ap', 'Paso Derinliği (yarıçap)', '0.1') +
          num('f', 'İlerleme F', '0.01') + num('vc', 'Vc (m/dk)', '10') +
          sel('useTNRC', 'Takım Burnu Telafisi', [['yes', 'G41/G42 kullan'], ['no', 'Kullanma']]) +
          (p.side === 'id' ? num('idRet', 'Geri Çekilme (yarıçap)', '0.5') : num('clear', 'Güvenli Mesafe', '0.5'));
      } else if (op.type === 'partoff') {
        fields += num('partZ', 'Kesme Z Konumu', '0.5') + num('od', 'Dış Çap Ø', '0.5') +
          num('chamferLen', 'Arka Pah Boyu (0: yok)', '0.2') + num('chamferAng', 'Arka Pah Açısı (°)', '5') +
          num('bladeW', 'Bıçak Genişliği (mm)', '0.2') + sel('refCorner', 'Referans Köşe', [['l', 'Sol Köşe'], ['r', 'Sağ Köşe']]) +
          num('endX', 'Kesme Sonu X', '0.5') + num('fPart', 'Kesme İlerlemesi F', '0.01') + num('vc', 'Vc (m/dk)', '10');
      }

      return `<div class="g op-inspector">${fields}</div>`;
    }

    function buildOpListHtml(ops, resMap, snapMap) {
      return ops.map((op, idx) => {
        const r = resMap[op.id];
        const sn = snapMap[op.id];
        const isSel = op.id === selectedOpId;
        const assignedTool = (project.tools || []).find((t) => t.id === op.toolId) || null;
        const tool = assignedTool || PC.StockSim.findTool(project, op.toolId);
        const hasErr = (r && r.alerts.some((a) => a.level === 'error')) || (r && r.checks.some((c) => !c[0]));
        const hasWarn = r && r.alerts.some((a) => a.level === 'warn');
        const badgeCls = !op.enabled ? 'off' : hasErr ? 'err' : hasWarn ? 'warn' : 'ok';
        const stockNote = sn && sn.after ? `Alın Z${PC.Math.fmtHuman(sn.after.faceZ)} • Ön Delik Ø${PC.Math.fmtHuman(sn.after.idBore)}` : '';
        const toolLabel = assignedTool ? tool.slot : 'Takım yok';
        return `
          <div class="op-card${isSel ? ' sel' : ''}${!op.enabled ? ' disabled' : ''}" draggable="true" data-oi="${idx}" data-opid="${op.id}">
            <div class="op-row">
              <button type="button" class="op-pick" data-opid="${op.id}">
                <span class="status-dot ${badgeCls}"></span>
                <span class="op-idx">${idx + 1}.</span>
                <span class="op-title"><b>${esc(op.name)}</b><small>${esc(toolLabel)} • ${r ? Math.round(r.sec) + ' sn' : ''}</small></span>
              </button>
              <div class="op-acts">
                <button type="button" data-op-tog="${idx}" title="Aktif/Pasif">${op.enabled ? 'Açık' : 'Pasif'}</button>
                <button type="button" data-op-mv="-1" data-oi="${idx}" title="Yukarı" aria-label="Yukarı taşı">↑</button>
                <button type="button" data-op-mv="1" data-oi="${idx}" title="Aşağı" aria-label="Aşağı taşı">↓</button>
                <button type="button" data-op-del="${idx}" title="Sil" aria-label="Operasyonu sil">✕</button>
              </div>
            </div>
            ${isSel ? `
              <div class="op-meta-bar">
                <span>Sonrası stok: <b>${esc(stockNote)}</b></span>
                ${r && r.summary ? `<span>${esc(r.summary)}</span>` : ''}
              </div>
              ${r && r.alerts.length ? `<ul class="alerts">${r.alerts.map((a) => `<li class="${a.level === 'error' ? 'no' : a.level === 'warn' ? 'warn' : 'ok'}"><b>${a.level === 'error' ? '✗' : a.level === 'warn' ? '⚠' : '•'}</b> ${esc(a.text)}</li>`).join('')}</ul>` : ''}
              ${r && r.checks.length ? `<ul class="alerts">${r.checks.map((c) => `<li class="${c[0] ? 'ok' : 'no'}"><b>${c[0] ? '✓' : '✗'}</b> ${esc(c[1])}</li>`).join('')}</ul>` : ''}
            ` : ''}
          </div>
        `;
      }).join('');
    }

    function bindOpListHandlers(root, ops) {
      if (!root) return;
      root.querySelectorAll('.op-pick').forEach((b) => {
        b.onclick = () => {
          selectedOpId = b.dataset.opid;
          renderTreePanel();
        };
      });

      root.querySelectorAll('[data-op-tog]').forEach((b) => {
        b.onclick = () => {
          const op = ops[+b.dataset.opTog];
          if (op) op.enabled = !op.enabled;
          recompile();
          renderTreePanel();
        };
      });

      root.querySelectorAll('[data-op-mv]').forEach((b) => {
        b.onclick = () => {
          const i = +b.dataset.oi;
          const j = i + +b.dataset.opMv;
          if (j < 0 || j >= ops.length) return;
          const tmp = ops[i];
          ops[i] = ops[j];
          ops[j] = tmp;
          recompile();
          renderTreePanel();
        };
      });

      root.querySelectorAll('[data-op-del]').forEach((b) => {
        b.onclick = () => {
          ops.splice(+b.dataset.opDel, 1);
          if (!ops.some((o) => o.id === selectedOpId)) selectedOpId = ops[0] ? ops[0].id : null;
          recompile();
          renderTreePanel();
        };
      });

      // Drag and drop reorder
      root.querySelectorAll('.op-card').forEach((card) => {
        card.addEventListener('dragstart', () => { dragOpIndex = +card.dataset.oi; });
        card.addEventListener('dragover', (e) => { e.preventDefault(); });
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          const dropIdx = +card.dataset.oi;
          if (dragOpIndex === null || dragOpIndex === dropIdx) return;
          const moved = ops.splice(dragOpIndex, 1)[0];
          ops.splice(dropIdx, 0, moved);
          dragOpIndex = null;
          recompile();
          renderTreePanel();
        });
      });
    }

    // Recompile sonrası süreç ağacındaki kartları odak kaybettirmeden tazele
    function refreshTreeList() {
      const list = $('op-list');
      if (!list || activeStep !== 'tree') return;
      const resMap = {};
      if (compiled) compiled.opResults.forEach((r) => { resMap[r.opId] = r; });
      const snapMap = {};
      if (compiled && compiled.sim) compiled.sim.snapshots.forEach((s) => { snapMap[s.opId] = s; });
      list.innerHTML = buildOpListHtml(project.operations, resMap, snapMap);
      bindOpListHandlers(list, project.operations);
    }

    function renderTreePanel() {
      const el = $('step-tree');
      if (!el) return;
      const ops = project.operations;
      const resMap = {};
      if (compiled) compiled.opResults.forEach((r) => { resMap[r.opId] = r; });
      const snapMap = {};
      if (compiled && compiled.sim) compiled.sim.snapshots.forEach((s) => { snapMap[s.opId] = s; });

      const selectedOp = ops.find((o) => o.id === selectedOpId) || ops[0] || null;
      if (selectedOp) selectedOpId = selectedOp.id;

      el.innerHTML = `
        <div class="card">
          <div class="card-hd"><h2>3. İşlem Türü Seç</h2>
            <span class="todo-tag" title="Referans etiketi doğrulanmadı: işlem türü adları tezgah ekranından teyit edilecek">TODO-ETIKET</span>
          </div>
          <p class="n" style="margin:0 0 8px">Tek tıkla işlem ekleyin. Takımlar <b>tool.kind</b> türüne göre otomatik atanır; kütüphanede eksikse uyarı çıkar.</p>
          <div class="op-type-grid" id="op-type-grid">
            ${OP_TILE_ORDER.map((type) => {
              const desc = OP_DESCRIPTIONS[type] || '';
              const label = OP_LABELS[type] || type;
              const wide = type === 'partoff';
              return `<button type="button" class="op-tile${wide ? ' wide' : ''}" data-a="addop" data-v="${esc(type)}" title="${esc(label + ' — ' + desc)}">${opIconSvg(type)}<span class="t-txt"><b>${esc(label)}</b><small>${esc(desc)}</small></span></button>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-hd"><h2>Süreç Ağacı (Operasyon Sırası)</h2>
            <span class="pill">${ops.length} işlem</span>
          </div>
          <p class="n" style="margin:0 0 10px">Sırayı sürükle-bırak veya oklarla değiştirin. Her adım bir önceki operasyonun bıraktığı güncel stoğu devralır.</p>
          <div class="op-list" id="op-list">${buildOpListHtml(ops, resMap, snapMap)}</div>
        </div>

        <div class="card">
          <h2>Seçili Operasyon Parametreleri</h2>
          ${renderOpInspector(selectedOp)}
        </div>
      `;

      bindOpListHandlers($('op-list'), ops);

      // Bind inspector inputs
      el.querySelectorAll('.op-inspector input, .op-inspector select').forEach((inp) => {
        const handler = () => {
          if (!selectedOp) return;
          if (inp.dataset.of) {
            const of = inp.dataset.of;
            selectedOp[of] = (of === 'toolId' || of === 'finishToolId') ? (inp.value || null) : inp.value;
            recompile();
            if (inp.tagName === 'SELECT') renderTreePanel();
            return;
          }
          const key = inp.dataset.pf;
          if (!key) return;
          if (inp.type === 'checkbox') {
            selectedOp.params[key] = inp.checked;
          } else if (inp.type === 'number') {
            selectedOp.params[key] = inp.value === '' ? '' : PC.Math.parseNum(inp.value, 0);
          } else {
            selectedOp.params[key] = inp.value;
          }
          recompile();
          if (inp.tagName === 'SELECT' && (key === 'std' || key === 'dir' || key === 'fd' || key === 'side' || key === 'chipBreak' || key === 'insert' || key === 'method' || key === 'rstd')) {
            if (key === 'std') {
              const firstSpec = PC.Threads.DEF_THREAD[inp.value] || PC.Threads.THR[inp.value][0][0];
              if (selectedOp.type === 'thread') selectedOp.params.specName = firstSpec;
              else selectedOp.params.name = firstSpec;
            }
            renderTreePanel();
          }
        };
        inp.addEventListener(inp.tagName === 'SELECT' || inp.type === 'checkbox' ? 'change' : 'input', handler);
      });

      enhanceNumberInputs(el);
    }

    function renderGCodeSummaryStep() {
      const el = $('step-gcode');
      if (!el || !compiled) return;
      const items = compiled.opResults.filter((r) => r.enabled).map((r) => {
        const hasErr = r.alerts.some((a) => a.level === 'error') || r.checks.some((c) => !c[0]);
        const cls = hasErr ? 'no' : 'ok';
        return `<li class="${cls}"><b>${hasErr ? '✗' : '✓'}</b> <b>${esc(r.toolSlot)} — ${esc(r.name)}</b>: ${esc(r.summary)}</li>`;
      });
      el.innerHTML = `<div class="card"><h2>4. Program Özeti &amp; Kontrol</h2><ul class="alerts" style="border-top:0;padding:0;margin:0">${items.join('')}</ul></div>`;
    }

    function renderSoftkeys() {
      const inner = $('softkeys-inner');
      if (!inner) return;
      const steps = ['contour', 'stock', 'tree', 'gcode'];
      const idx = Math.max(0, steps.indexOf(activeStep));
      const prev = steps[idx - 1];
      const next = steps[idx + 1];
      inner.innerHTML = `
        <button type="button" class="sk" data-a="go" data-v="${prev || activeStep}"${prev ? '' : ' disabled'}><i>F1</i><span>◀ Geri</span></button>
        <button type="button" class="sk" data-a="go" data-v="${next || activeStep}"${next ? '' : ' disabled'}><i>F2</i><span>İleri ▶</span></button>
        <button type="button" class="sk" data-a="quick"><i>F3</i><span>Şablon</span></button>
        <button type="button" class="sk" data-a="pm"><i>F4</i><span>Post</span></button>
        <button type="button" class="sk pri" data-a="go" data-v="gcode"><i>F5</i><span>Program</span></button>
      `;
    }

    function setActiveStep(step) {
      if (['stock', 'contour', 'tree', 'gcode'].indexOf(step) < 0) return;
      activeStep = step;
      document.querySelectorAll('#step-nav button').forEach((b) => {
        b.setAttribute('aria-selected', b.dataset.v === step ? 'true' : 'false');
      });
      ['stock', 'contour', 'tree', 'gcode'].forEach((s) => {
        const p = $('step-' + s);
        if (p) p.hidden = s !== step;
      });
      document.body.dataset.step = step;
      if (step === 'stock') renderStockPanel();
      if (step === 'contour') renderContourPanel();
      if (step === 'tree') renderTreePanel();
      if (step === 'gcode') renderGCodeSummaryStep();
      renderSoftkeys();
      renderPreview();
    }

    function tickSim(ts) {
      if (!simPlaying) return;
      if (!lastFrameTs) lastFrameTs = ts;
      const dt = (ts - lastFrameTs) / 1000;
      lastFrameTs = ts;
      let next = simProgress + dt * 0.14 * simSpeed;
      const stop = optStop && timeline ? PC.Toolpath.optionalStop(compiled, timeline, simProgress, next) : null;
      if (stop !== null) {
        next = stop; simPlaying = false; stopNote = 'M01 DURDU · ';
        updatePlayButton();
      } else if (stopAt !== null && next >= stopAt) {
        next = stopAt; simPlaying = false;
        updatePlayButton();
      }
      simProgress = next;
      if (simProgress >= 1) {
        simProgress = 1;
        simPlaying = false;
        updatePlayButton();
      }
      renderPreview();
      renderGCodePane();
      if (simPlaying) rafId = requestAnimationFrame(tickSim);
    }

    function updatePlayButton() {
      const btn = $('sim-play');
      if (btn) btn.textContent = simPlaying ? '⏸ Duraklat' : '▶ Oynat';
    }

    // ========== NEW: QUICK PRESET SYSTEM ==========

    function closeQuickPreset() {
      const panel = $('quick-preset-panel');
      if (panel) panel.remove();
      quickPanelOpen = false;
    }

    function renderQuickPresetPanel() {
      closeQuickPreset();

      const panel = document.createElement('div');
      panel.id = 'quick-preset-panel';
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-label', 'Hızlı şablonlar');
      panel.innerHTML = `
        <div class="quick-panel-hd">
          <b style="font-size:15px">⚡ Hızlı Başlangıç</b>
          <button type="button" id="close-quick" class="btn-icon" aria-label="Kapat">✕</button>
        </div>
        <p class="n" style="margin:0 0 10px">Tek tıkla hazır parça şablonu yükle; malzeme ve operasyonlar otomatik ayarlanır.</p>
        <div style="display:grid;gap:8px">
          ${Object.entries(QUICK_PRESETS).map(([key, p]) => `
            <button type="button" class="quick-preset-btn" data-key="${esc(key)}">
              <span class="qp-ico">${p.icon}</span>
              <span style="flex:1;min-width:0">
                <span class="qp-name" style="display:block">${esc(p.name)}</span>
                <span class="qp-sub" style="display:block">${p.ops.length} operasyon • ${esc(p.stock.material)}</span>
              </span>
            </button>
          `).join('')}
        </div>
      `;
      document.body.appendChild(panel);

      panel.querySelectorAll('.quick-preset-btn').forEach(btn => {
        btn.onclick = () => {
          loadQuickPreset(btn.dataset.key);
          closeQuickPreset();
          vibrate(80);
        };
      });
      $('close-quick').onclick = () => closeQuickPreset();
      quickPanelOpen = true;
    }

    function loadQuickPreset(key) {
      const preset = QUICK_PRESETS[key];
      if (!preset) return;

      project.meta.controller = 'mori';
      project.meta.cycleMode = 'cycle';
      project.meta.coolant = 'M08';
      project.meta.maxRpm = 3500;
      project.meta.programNumber = String(Math.floor(Math.random() * 9000) + 1000);
      project.meta.partName = preset.name.toUpperCase().replace(/[^A-Z0-9]/g, '_');

      project.stock = { ...preset.stock };
      project.tools = JSON.parse(JSON.stringify(PC.State.DEFAULT_TOOLS));
      const finalOD = Math.max(2, preset.stock.od - 2);
      const idSpec = preset.id;
      project.contours = {
        od: {
          startX: 0, startZ: 0,
          segments: [
            { id: PC.State.uid('s'), type: 'line', mode: 'xz', x: finalOD, z: 0, a: 0, cornerType: 'chamfer', cornerVal: 1 },
            { id: PC.State.uid('s'), type: 'line', mode: 'xz', x: finalOD, z: -(preset.stock.partLen + 5), a: 0, cornerType: 'none', cornerVal: 0 }
          ]
        },
        id: idSpec && idSpec.enabled
          ? {
              enabled: true,
              startX: idSpec.startX,
              startZ: idSpec.startZ || 0,
              segments: (idSpec.segments || []).map(s => ({
                id: PC.State.uid('s'), type: 'line', mode: 'xz', x: s.x, z: s.z, a: 0,
                cornerType: s.cornerType || 'none', cornerVal: s.cornerVal || 0
              }))
            }
          : { enabled: false, startX: preset.stock.id || 16, startZ: 0, segments: [] }
      };

      project.operations = preset.ops.map(op => PC.State.createOperationTemplate(op.type, project)).map((op, i) => {
        const src = preset.ops[i];
        op.name = src.name;
        op.enabled = true;
        op.params = { ...op.params, ...src.params };
        if (src.type === 'polygon') op.toolId = 't8';
        else if (src.type === 'thread') op.toolId = 't5';
        else if (src.type === 'drill') op.toolId = 't6';
        else if (src.type === 'tap') op.toolId = 't7';
        else if (src.type === 'groove' || src.type === 'partoff') op.toolId = 't4';
        else if (src.type === 'face') op.toolId = 't1';
        else if (src.type === 'od_turn') { op.toolId = 't1'; op.finishToolId = 't2'; }
        else if (src.type === 'id_turn') { op.toolId = 't3'; op.finishToolId = 't3'; }
        return op;
      });

      selectedOpId = project.operations[0]?.id || null;
      selectedSeg = { side: 'od', index: 0 };
      simProgress = 1;
      simPlaying = false;
      recompile();
      setActiveStep('tree');
      vibrate([50, 30, 50]);
    }

    // ========== MOBILE HELPERS ==========

    function ensureFAB() {
      if ($('fab-quick')) return;
      const fab = document.createElement('button');
      fab.type = 'button';
      fab.id = 'fab-quick';
      fab.className = 'fab';
      fab.innerHTML = '⚡';
      fab.title = 'Hızlı Şablonlar';
      fab.setAttribute('aria-label', 'Hızlı şablonlar');
      fab.onclick = (e) => {
        e.stopPropagation();
        if (quickPanelOpen) closeQuickPreset();
        else renderQuickPresetPanel();
        vibrate(50);
      };
      document.body.appendChild(fab);
    }

    function enhanceNumberInputs(container) {
      container.querySelectorAll('input[type="number"]').forEach(inp => {
        if (inp.dataset.enhanced) return;
        // Compact rows (tool library, allowance grid) keep native inputs: steppers would overflow
        if (inp.closest('.tool-row') || inp.closest('.allow-grid')) return;
        inp.dataset.enhanced = '1';
        inp.style.textAlign = 'center';
        inp.style.paddingRight = '60px';
        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:relative;display:inline-flex;width:100%';
        inp.parentNode.insertBefore(wrap, inp);
        wrap.appendChild(inp);
        const dec = document.createElement('button');
        dec.type = 'button';
        dec.textContent = '−';
        dec.style.cssText = 'position:absolute;right:32px;top:2px;bottom:2px;width:28px;background:var(--bg);border:1px solid var(--ln);border-radius:6px;font-size:18px;line-height:1';
        dec.onclick = () => { inp.stepDown(); inp.dispatchEvent(new Event('input')); vibrate(10); };
        const inc = document.createElement('button');
        inc.type = 'button';
        inc.textContent = '+';
        inc.style.cssText = 'position:absolute;right:2px;top:2px;bottom:2px;width:28px;background:var(--bg);border:1px solid var(--ln);border-radius:6px;font-size:16px;line-height:1';
        inc.onclick = () => { inp.stepUp(); inp.dispatchEvent(new Event('input')); vibrate(10); };
        wrap.appendChild(dec);
        wrap.appendChild(inc);
      });
    }

    // Swipe navigation between steps (filtered: no trigger inside inputs/canvas/buttons/overlays)
    let touchStartX = 0;
    let touchStartY = 0;
    let touchActive = false;
    const swipeSkipSel = 'canvas, input, select, textarea, button, a, #ov, #quick-preset-panel, #softkeys';
    const swipeIsBlocked = (target) => {
      if (!target || !target.closest) return true;
      return swipeSkipSel.split(', ').some((s) => {
        try { return !!target.closest(s); } catch (e) { return true; }
      });
    };
    document.addEventListener('touchstart', e => {
      touchActive = false;
      if (appMode !== 'cam' || !e.touches || !e.touches[0] || swipeIsBlocked(e.target)) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchActive = true;
    }, { passive: true });
    document.addEventListener('touchend', e => {
      if (!touchActive || !e.changedTouches || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      touchActive = false;
      // Only horizontal swipes; vertical scrolling must not change step
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        const steps = ['contour', 'stock', 'tree', 'gcode'];
        const idx = steps.indexOf(activeStep);
        if (dx < 0 && idx >= 0 && idx < steps.length - 1) setActiveStep(steps[idx + 1]);
        else if (dx > 0 && idx > 0) setActiveStep(steps[idx - 1]);
        vibrate(30);
      }
    }, { passive: true });

    // ========== TOP CONTROLS ==========

    $('mode-cam').onclick = () => {
      appMode = 'cam';
      document.body.dataset.mode = 'cam';
      $('mode-cam').setAttribute('aria-selected', 'true');
      $('mode-legacy').setAttribute('aria-selected', 'false');
      $('cam-view').hidden = false;
      $('legacy-view').hidden = true;
      renderPreview();
    };
    $('mode-legacy').onclick = () => {
      appMode = 'legacy';
      document.body.dataset.mode = 'legacy';
      $('mode-cam').setAttribute('aria-selected', 'false');
      $('mode-legacy').setAttribute('aria-selected', 'true');
      $('cam-view').hidden = true;
      $('legacy-view').hidden = false;
      closeQuickPreset();
      closeMenu();
    };

    $('preset-sel').onchange = (e) => {
      const v = e.target.value;
      if (!v) return;
      if (v === 'hidrolik') project = PC.State.createDefaultPreset();
      else if (v === 'burc') project = PC.State.createBushingPreset();
      else if (v === 'bos') project = PC.State.createBlankProject();
      selectedOpId = project.operations[0] ? project.operations[0].id : null;
      selectedSeg = { side: 'od', index: 0 };
      simProgress = 1;
      simPlaying = false;
      updatePlayButton();
      recompile();
      setActiveStep(activeStep);
    };

    $('theme-btn').onclick = () => {
      const cur = document.documentElement.dataset.theme;
      document.documentElement.dataset.theme = cur === 'dark' ? 'light' : 'dark';
      renderPreview();
    };

    // Top bar menu toggle
    function closeMenu() {
      const tb = $('topbar');
      if (tb) tb.classList.remove('menu-open');
      const btn = $('top-menu-btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
    $('top-menu-btn').onclick = () => {
      const tb = $('topbar');
      if (tb) {
        tb.classList.toggle('menu-open');
        const expanded = tb.classList.contains('menu-open');
        $('top-menu-btn').setAttribute('aria-expanded', expanded);
      }
    };

    // Escape key closes the top menu and quick preset panel
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const tb = $('topbar');
      if (tb && tb.classList.contains('menu-open')) {
        tb.classList.remove('menu-open');
        $('top-menu-btn').setAttribute('aria-expanded', 'false');
      }
      if (quickPanelOpen) closeQuickPreset();
    });

    // Outside click closes the top menu and quick preset panel
    document.addEventListener('click', (e) => {
      const tb = $('topbar');
      if (tb && tb.classList.contains('menu-open') && !e.target.closest('#topbar')) {
        tb.classList.remove('menu-open');
        $('top-menu-btn').setAttribute('aria-expanded', 'false');
      }
      if (quickPanelOpen) {
        const panel = $('quick-preset-panel');
        if (panel && !panel.contains(e.target) && !e.target.closest('#fab-quick')) closeQuickPreset();
      }
    });

    // Step navigation is handled by the central [data-a="go"] click handler below

    // Simulation controls
    $('view-2d-btn').onclick = () => {
      viewMode = '2d';
      $('sim-section').hidden = $('sim-glass').hidden = true;
      $('view-2d-btn').classList.add('on');
      $('view-3d-btn').classList.remove('on');
      renderPreview();
    };
    $('view-3d-btn').onclick = () => {
      viewMode = '3d';
      $('sim-section').hidden = $('sim-glass').hidden = false;
      $('view-3d-btn').classList.add('on');
      $('view-2d-btn').classList.remove('on');
      renderPreview();
    };
    $('sim-play').onclick = () => {
      if (simPlaying) {
        simPlaying = false;
        if (rafId) cancelAnimationFrame(rafId);
      } else {
        if (simProgress >= 0.999) simProgress = 0;
        simPlaying = true;
        stopNote = '';
        stopAt = singleBlock && timeline ? PC.Toolpath.stepTarget(timeline, simProgress, 1) : null;
        lastFrameTs = 0;
        rafId = requestAnimationFrame(tickSim);
      }
      updatePlayButton();
      vibrate(30);
    };
    $('sim-reset').onclick = () => {
      stopNote = ''; stopAt = null;
      simPlaying = false;
      simProgress = 0;
      updatePlayButton();
      renderPreview();
      renderGCodePane();
    };
    $('sim-end').onclick = () => {
      stopNote = ''; stopAt = null;
      simPlaying = false;
      simProgress = 1;
      updatePlayButton();
      renderPreview();
      renderGCodePane();
    };
    $('sim-scrub').oninput = (e) => {
      stopNote = ''; stopAt = null;
      simPlaying = false;
      updatePlayButton();
      simProgress = +e.target.value / 1000;
      renderPreview();
      renderGCodePane();
    };
    $('sim-speed').onchange = (e) => {
      simSpeed = parseFloat(e.target.value) || 1;
    };

    // 2D Canvas segment click selection
    $('sim-canvas-2d').addEventListener('click', (e) => {
      if (viewMode !== '2d' || dragged) return;
      const rect = e.target.getBoundingClientRect();
      const hit = PC.View2D.hitTestSegment(hitSegments, e.clientX - rect.left, e.clientY - rect.top, 14);
      if (hit) {
        contourSide = hit.side;
        selectedSeg = hit;
        if (activeStep === 'contour') renderContourPanel();
        renderPreview();
        vibrate(15);
      }
    });

    // Yakınlaştırma / kaydırma / döndürme (fare, dokunma, iki parmak)
    const c3 = $('sim-canvas-3d');
    const c2 = $('sim-canvas-2d');
    const pointers = new Map();
    let dragged = false;
    const activeView = () => (viewMode === '3d' ? view3dState : view2dState);
    const touchMode = () => { c2.style.touchAction = view2dState.zoom > 1.001 ? 'none' : 'pan-y'; };
    function zoomBy(f, cx, cy) {
      const v = activeView();
      const canvas = viewMode === '3d' ? c3 : c2;
      const rect = canvas.getBoundingClientRect();
      // 2D çizim alanı merkezi (kenar boşlukları dahil)
      const ox = viewMode === '3d' ? rect.width / 2 : 42 + (rect.width - 62) / 2;
      const oy = rect.height / 2;
      const x = cx === undefined ? ox : cx - rect.left;
      const y = cy === undefined ? oy : cy - rect.top;
      const z = PC.Math.clamp(v.zoom * f, 0.5, viewMode === '3d' ? 20 : 60);
      const k = z / v.zoom;
      v.panX = x - ox - (x - ox - v.panX) * k;
      v.panY = y - oy - (y - oy - v.panY) * k;
      v.zoom = z;
      touchMode();
      renderPreview();
    }
    $('sim-zin').onclick = () => zoomBy(1.5);
    $('sim-zout').onclick = () => zoomBy(1 / 1.5);
    $('sim-fit').onclick = () => {
      Object.assign(activeView(), { zoom: 1, panX: 0, panY: 0 });
      if (viewMode === '3d') Object.assign(view3dState, { yaw: -0.65, pitch: 0.42 });
      touchMode();
      renderPreview();
    };
    [['sim-section', 'section'], ['sim-glass', 'glass']].forEach(([id, key]) => {
      $(id).onclick = () => {
        view3dState[key] = !view3dState[key];
        $(id).setAttribute('aria-pressed', String(view3dState[key]));
        renderPreview();
      };
    });
    [c2, c3].forEach((canvas) => {
      canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
      canvas.addEventListener('pointerdown', (e) => {
        if (!pointers.size) dragged = false;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, btn: e.button, shift: e.shiftKey });
      });
      canvas.addEventListener('pointermove', (e) => {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        const v = activeView();
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 6) dragged = true;
        if (pointers.size === 2) {
          const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)[1];
          const before = Math.hypot(p.x - other.x, p.y - other.y);
          const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
          v.panX += dx / 2;
          v.panY += dy / 2;
          p.x = e.clientX; p.y = e.clientY;
          dragged = true;
          zoomBy(before > 1 ? after / before : 1, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
          return;
        }
        p.x = e.clientX; p.y = e.clientY;
        if (viewMode === '3d' && p.btn !== 2 && !p.shift) {
          view3dState.yaw += dx * 0.012;
          view3dState.pitch = PC.Math.clamp(view3dState.pitch + dy * 0.012, -1.45, 1.45);
        } else if (dragged) {
          v.panX += dx;
          v.panY += dy;
        }
        if (dragged) renderPreview();
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => canvas.addEventListener(type, (e) => pointers.delete(e.pointerId)));
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    touchMode();

    // Tek blok (SB), M01 ve adımlama
    function goTo(progress) {
      simPlaying = false;
      stopNote = '';
      simProgress = progress;
      updatePlayButton();
      renderPreview();
      renderGCodePane();
    }
    $('sim-step').onclick = () => { if (timeline) goTo(PC.Toolpath.stepTarget(timeline, simProgress, 1)); };
    $('sim-back').onclick = () => { if (timeline) goTo(PC.Toolpath.stepTarget(timeline, simProgress, -1)); };
    $('sim-sb').onclick = () => {
      singleBlock = !singleBlock;
      stopAt = null;
      if (singleBlock && simPlaying) stopAt = PC.Toolpath.stepTarget(timeline, simProgress, 1);
      if (singleBlock && !simPlaying && simProgress >= 0.999) goTo(0);
      $('sim-sb').setAttribute('aria-pressed', String(singleBlock));
    };
    $('sim-m01').onclick = () => {
      optStop = !optStop;
      $('sim-m01').setAttribute('aria-pressed', String(optStop));
    };

    // Export / Download buttons
    function downloadText(filename, text) {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    $('nc-copy').onclick = () => {
      const txt = compiled ? compiled.code : '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => {
          $('nc-copy').textContent = 'Kopyalandı ✓';
          vibrate(50);
          setTimeout(() => { $('nc-copy').textContent = 'G-Kodu Kopyala'; }, 2000);
        }).catch(() => {});
      }
    };
    $('nc-dl-nc').onclick = () => {
      const name = (project.meta.partName || 'program').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadText(name + '.nc', compiled.code);
      vibrate(50);
    };
    $('nc-dl-txt').onclick = () => {
      const name = (project.meta.partName || 'program').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadText(name + '.txt', compiled.code);
      vibrate(50);
    };
    $('proj-export').onclick = () => {
      const name = (project.meta.partName || 'proje').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadText(name + '.pocketcam.json', JSON.stringify(project, null, 2));
      vibrate(50);
    };
    $('proj-import-btn').onclick = () => $('proj-import').click();
    $('proj-import').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (parsed && parsed.stock && parsed.contours && Array.isArray(parsed.operations)) {
            project = parsed;
            selectedOpId = project.operations[0] ? project.operations[0].id : null;
            recompile();
            setActiveStep(activeStep);
            vibrate([50, 30, 50]);
          }
        } catch (err) {
          alert('Geçersiz proje JSON dosyası.');
        }
      };
      reader.readAsText(file);
    };

    // Bridge from Legacy Quick Tools into the Process Tree
    PC.LegacyUI.initLegacyTools((type, params) => {
      const newOp = PC.State.createOperationTemplate(type, project);
      newOp.params = { ...newOp.params, ...params };
      project.operations.push(newOp);
      selectedOpId = newOp.id;
      $('mode-cam').click();
      recompile();
      setActiveStep('tree');
    });

    // ========== POST SETTINGS HELPERS ==========
    let pm = null; // 'list' | profile key | null

    // Render the post-template example program for a controller/profile object
    function postPreviewText(source) {
      const vars = {
        T: 'T0101', VC: 250, RPM: 900, MAXRPM: 3500,
        MAXSPINDLE: source.maxSpindleCode || 'G50', COOLANT: 'M08'
      };
      return [
        '--- Tornalama örneği ---',
        ...PC.Post.fillTpl(source.tTool, vars),
        ...PC.Post.fillTpl(source.tCss, vars),
        ...PC.Post.fillTpl(source.tCoolOn, vars),
        ['(hareketler)'],
        ...PC.Post.fillTpl(source.tCoolOff, vars),
        ...PC.Post.fillTpl(source.home, vars),
        ...PC.Post.fillTpl(source.tOptStop, vars),
        '--- Canlı takım örneği ---',
        ...PC.Post.fillTpl(source.tTool, vars),
        ...PC.Post.fillTpl(source.liveOn, vars),
        ...PC.Post.fillTpl(source.tLiveSpeed, vars),
        ...PC.Post.fillTpl(source.tCoolOn, vars),
        ['(hareketler)'],
        ...PC.Post.fillTpl(source.tCoolOff, vars),
        ...PC.Post.fillTpl(source.tSpinStop, vars),
        ...PC.Post.fillTpl(source.liveOff, vars),
        ...PC.Post.fillTpl(source.home, vars),
        ...PC.Post.fillTpl(source.tOptStop, vars)
      ].join('\n');
    }

    function refreshOverlay() {
      const ov = $('ov');
      if (!ov) return;
      if (pm) closeQuickPreset();
      if (pm) renderPostSettings();
      else ov.innerHTML = '';
    }

    function renderPostSettings() {
      const ov = $('ov');
      if (!ov) return;

      if (pm && pm !== 'list') {
        // Edit mode
        const profile = PC.Post.loadCustomProfiles().find(p => p.key === pm);
        const builtIn = PC.Post.DEFAULT_TEMPLATES[pm];
        const base = builtIn || PC.Post.DEFAULT_TEMPLATES.mori;
        const source = profile || { ...base, key: pm, name: base.name, base: pm, style: base.style || 'paren' };

        const ADVANCED_KEYS = ['maxSpindleCode', 'rigidM', 'polarOn', 'polarPlane', 'polarOff', 'liveSpin'];
        const templateKeys = PC.Post.TEMPLATE_KEYS.filter(k => ADVANCED_KEYS.indexOf(k) < 0);
        const templateLabels = {
          tStart: 'Program başı güvenli satır',
          home: 'Ana konum',
          tTool: 'Takım çağırma',
          tCss: 'Sabit kesme hızı kalıbı (devir sınırı + G96)',
          tRpm: 'Sabit devir kalıbı (diş vb.)',
          tCoolOn: 'Soğutma AÇ',
          tCoolOff: 'Soğutma KAPA',
          tOptStop: 'Opsiyonel stop',
          liveOn: 'C ekseni / canlı takım AÇ',
          liveOff: 'C ekseni / canlı takım KAPA',
          tLiveSpeed: 'Canlı mil devir kalıbı',
          tSpinStop: 'Mil durdur',
          tEnd: 'Program sonu kodu',
          header: 'Ek satırlar: program başı',
          footer: 'Ek satırlar: program sonu',
          maxSpindleCode: 'Maks. devir kodu ({MAXSPINDLE})',
          rigidM: 'Rijit kılavuz M',
          polarOn: 'Çokgen aç',
          polarPlane: 'Çokgen düzlem',
          polarOff: 'Çokgen kapa',
          liveSpin: 'Canlı mil dönüş kodu'
        };

        const baseNames = {};
        PC.Post.getAllControllers().filter(c => c.builtIn).forEach(c => { baseNames[c.id] = c.name; });

        const templateInputs = templateKeys.map(key => {
          const label = templateLabels[key] || key;
          const val = source[key] || '';
          const isTextarea = ['tCss', 'liveOn', 'liveOff', 'header', 'footer'].includes(key);
          if (isTextarea) {
            return `<label>${esc(label)}<textarea rows="3" data-t="m" data-id="${pm}" data-k="${key}" style="width:100%;font-size:13px;font-family:monospace;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx)">${esc(val)}</textarea></label>`;
          }
          return `<label>${esc(label)}<input data-t="m" data-id="${pm}" data-k="${key}" value="${esc(val)}" style="width:100%;min-height:36px;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx);font-size:13px"></label>`;
        }).join('');

        ov.innerHTML = `
          <div class="ov"><main>
            <div class="card">
              <div class="card-hd"><h3>Tezgah post düzenle: ${esc(source.name)}</h3></div>
              <div class="g">
                <label>Ad<input data-t="m" data-id="${pm}" data-k="name" value="${esc(source.name)}" style="width:100%;min-height:36px;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx);font-size:13px"></label>
                <label>Taban mantığı<select data-t="m" data-id="${pm}" data-k="base" style="width:100%;min-height:36px;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx);font-size:13px">${Object.keys(PC.Post.DEFAULT_TEMPLATES).map(k => `<option value="${k}"${k === source.base ? ' selected' : ''}>${esc(baseNames[k] || k)}</option>`).join('')}</select></label>
                <label>Yorum biçimi<select data-t="m" data-id="${pm}" data-k="style" style="width:100%;min-height:36px;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx);font-size:13px"><option value="paren"${source.style === 'paren' ? ' selected' : ''}>(yorum)</option><option value="semi"${source.style === 'semi' ? ' selected' : ''}>; yorum</option></select></label>
              </div>
              <p class="n" style="margin:8px 0;font-size:12px">Her kutu satır satır bir kalıptır. Boş bırakırsan o satır hiç yazılmaz. Süslü parantezli değişkenler üretimde gerçek değerle değişir.</p>
            </div>
            <div class="card"><h3>Kalıplar</h3>${templateInputs}</div>
            <div class="card"><h3>Gelişmiş kodlar</h3><div class="g">${ADVANCED_KEYS
              .map(key => `<label>${esc(templateLabels[key] || key)}<input data-t="m" data-id="${pm}" data-k="${key}" value="${esc(source[key] || '')}" style="width:100%;min-height:36px;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx);font-size:13px"></label>`).join('')}</div></div>
            <div class="card"><h3>Önizleme</h3><pre id="pm-preview" style="background:var(--code);color:var(--cf);font:12px/1.5 monospace;padding:10px;border-radius:8px;overflow:auto;max-height:300px">${esc(postPreviewText(source))}</pre></div>
            <div class="bar"><button class="btn p" data-a="pmback">Tamam</button></div>
          </main></div>
        `;
        return;
      }

      // List mode
      const controllers = PC.Post.getAllControllers();
      const rows = controllers.map(c => {
        const isCustom = !c.builtIn;
        return `
          <div class="op">
            <div class="t"${isCustom ? ` data-a="pmedit" data-v="${c.id}"` : ''}>
              <b>${esc(c.name)}</b>
              <small>${isCustom ? 'Özel · düzenle ›' : 'Hazır (kopyalayıp düzenle)'}</small>
            </div>
            <button class="btn" data-a="pmcopy" data-v="${c.id}">Kopyala</button>
            ${isCustom ? `<button class="ic" data-a="pmdel" data-v="${c.id}">✕</button>` : ''}
          </div>
        `;
      }).join('');

      ov.innerHTML = `
        <div class="ov"><main>
          <div class="card"><h3>Tezgah postları</h3>${rows}</div>
          <div class="seg">
            <button class="btn" data-a="pmexp">Yedekle (kopyala)</button>
            <button class="btn" data-a="pmimp">İçe aktar</button>
          </div>
          <div class="bar"><button class="btn p" data-a="pmclose">Kapat</button></div>
        </main></div>
      `;
    }

    // Clone a built-in or custom profile for editing
    function cloneProfile(key) {
      const builtIn = PC.Post.DEFAULT_TEMPLATES[key];
      const custom = PC.Post.loadCustomProfiles().find(p => p.key === key);
      const source = custom || builtIn;
      const newKey = 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const profile = {
        key: newKey,
        name: (source.name || key) + ' (kopya)',
        base: custom ? custom.base : key,
        style: source.style || 'paren'
      };
      PC.Post.TEMPLATE_KEYS.forEach(k => {
        if (source[k] !== undefined) profile[k] = source[k];
      });
      return profile;
    }

    // Import profiles from JSON
    function importProfiles(jsonText) {
      try {
        const data = JSON.parse(jsonText);
        const arr = Array.isArray(data) ? data : [data];
        let count = 0;
        const existing = PC.Post.loadCustomProfiles();
        for (const p of arr) {
          if (!p || typeof p.name !== 'string' || !PC.Post.DEFAULT_TEMPLATES[p.base]) continue;
          if (!p.key || PC.Post.DEFAULT_TEMPLATES[p.key] || existing.some(x => x.key === p.key)) {
            p.key = 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          }
          p.style = p.style === 'semi' ? 'semi' : 'paren';
          existing.push(p);
          count++;
        }
        PC.Post.saveCustomProfiles(existing);
        existing.forEach(p => PC.Post.getController(p.key));
        return count;
      } catch (e) {
        return 0;
      }
    }

    // Export profiles to JSON
    function exportProfiles() {
      const profiles = PC.Post.loadCustomProfiles();
      return JSON.stringify(profiles, null, 2);
    }

    // ========== MAIN CLICK HANDLER FOR data-a ACTIONS ==========
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      const v = b.dataset.v;

      if (a === 'go') {
        setActiveStep(v);
        if (v === 'tree' || v === 'gcode') closeMenu();
      } else if (a === 'addop') {
        const newOp = PC.State.createOperationTemplate(v, project);
        // boşaltma kanalı parça kesilmeden önce yapılır
        const cutAt = project.operations.findIndex((o) => o.type === 'partoff');
        if (newOp.type === 'relief' && cutAt >= 0) project.operations.splice(cutAt, 0, newOp);
        else project.operations.push(newOp);
        selectedOpId = newOp.id;
        recompile();
        renderTreePanel();
        vibrate(20);
      } else if (a === 'autoop') {
        const op = project.operations.find((o) => o.id === v);
        if (op) PC.State.autoAssignTools(op, project);
        recompile();
        if (activeStep === 'tree') renderTreePanel();
        else if (activeStep === 'stock') renderStockPanel();
        vibrate(20);
      } else if (a === 'quick') {
        closeMenu();
        if (quickPanelOpen) closeQuickPreset();
        else renderQuickPresetPanel();
      } else if (a === 'side') {
        contourSide = v;
        renderContourPanel();
        renderPreview();
      } else if (a === 'addline' || a === 'addarc') {
        const segs = project.contours[contourSide].segments;
        const last = segs[segs.length - 1];
        const lx = last ? PC.Math.parseNum(last.x, project.contours[contourSide].startX) : project.contours[contourSide].startX;
        const lz = last ? PC.Math.parseNum(last.z, project.contours[contourSide].startZ) : project.contours[contourSide].startZ;
        const newSeg = a === 'addarc'
          ? { id: PC.State.uid('s'), type: 'arc', x: lx + 6, z: lz - 3, r: 3, dir: 'G03' }
          : { id: PC.State.uid('s'), type: 'line', mode: 'xz', x: lx, z: lz - 10, a: 0, cornerType: 'none', cornerVal: 0 };
        segs.push(newSeg);
        recompile();
        renderContourPanel();
      } else if (a === 'delseg') {
        project.contours[contourSide].segments = project.contours[contourSide].segments.filter(s => s.id !== v);
        recompile();
        renderContourPanel();
      } else if (a === 'pm') {
        pm = 'list';
        refreshOverlay();
      } else if (a === 'pmclose') {
        pm = null;
        refreshOverlay();
        if (activeStep === 'stock') renderStockPanel();
      } else if (a === 'pmback') {
        pm = 'list';
        refreshOverlay();
      } else if (a === 'pmedit') {
        pm = v;
        refreshOverlay();
      } else if (a === 'pmcopy') {
        const cloned = cloneProfile(v);
        const profiles = PC.Post.loadCustomProfiles();
        profiles.push(cloned);
        PC.Post.saveCustomProfiles(profiles);
        project.meta.controller = cloned.key;
        pm = cloned.key;
        recompile();
        if (activeStep === 'stock') renderStockPanel();
        refreshOverlay();
      } else if (a === 'pmdel') {
        if (confirm('Bu post profili silinsin mi?')) {
          const profiles = PC.Post.loadCustomProfiles().filter(p => p.key !== v);
          PC.Post.saveCustomProfiles(profiles);
          if (project.meta.controller === v) {
            project.meta.controller = 'mori';
            recompile();
            if (activeStep === 'stock') renderStockPanel();
          }
          pm = 'list';
          refreshOverlay();
        }
      } else if (a === 'pmexp') {
        try {
          navigator.clipboard.writeText(exportProfiles());
          b.textContent = 'Kopyalandı ✓';
          setTimeout(() => { b.textContent = 'Yedekle (kopyala)'; }, 2000);
        } catch (e) {
          b.textContent = 'Kopyalanamadı';
        }
        return;
      } else if (a === 'pmimp') {
        const txt = prompt('Yedeklenen post JSON metnini yapıştırın');
        if (txt) {
          try {
            const count = importProfiles(txt);
            b.textContent = count + ' profil eklendi';
            setTimeout(() => { b.textContent = 'İçe aktar'; }, 2000);
          } catch (e) {
            alert('JSON okunamadı');
          }
        }
        return;
      } else if (a === 'copy') {
        const txt = compiled ? compiled.code : '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => {
            b.textContent = 'Kopyalandı ✓';
            setTimeout(() => { b.textContent = 'G-Kodu Kopyala'; }, 2000);
          }).catch(() => {});
        }
        return;
      } else if (a === 'theme') {
        const cur = document.documentElement.dataset.theme;
        document.documentElement.dataset.theme = cur === 'dark' ? 'light' : 'dark';
        renderPreview();
      }

    });

    // Post settings field handler: saves profile, refreshes live preview, recompiles if active
    function syncPostField(el) {
      const d = el.dataset || {};
      if (d.t !== 'm' || !d.id || !d.k) return;
      const profiles = PC.Post.loadCustomProfiles();
      const profile = profiles.find(p => p.key === d.id);
      if (!profile) return;
      const val = el.type === 'checkbox' ? el.checked : el.value;
      if (d.k === 'base') {
        const newBase = PC.Post.DEFAULT_TEMPLATES[val];
        if (!newBase) return;
        // Switching base reloads that controller's default templates
        PC.Post.TEMPLATE_KEYS.forEach(k => {
          if (newBase[k] !== undefined) profile[k] = newBase[k];
        });
        profile.base = val;
      } else {
        profile[d.k] = val;
      }
      PC.Post.saveCustomProfiles(profiles);
      if (project.meta.controller === profile.key) recompile();
      const active = profiles.find(p => p.key === pm);
      if (active) {
        const previewEl = document.getElementById('pm-preview');
        if (previewEl) previewEl.textContent = postPreviewText(active);
        const h3 = document.querySelector('#ov .card-hd h3');
        if (h3) h3.textContent = 'Tezgah post düzenle: ' + active.name;
      }
      if (d.k === 'base') refreshOverlay();
    }

    // Selects and checkboxes commit on change; text fields/templates update live on input
    document.addEventListener('change', e => {
      const el = e.target;
      if (!el || !el.dataset || el.dataset.t !== 'm') return;
      if (el.tagName === 'SELECT' || el.type === 'checkbox') syncPostField(el);
    });
    document.addEventListener('input', e => {
      const el = e.target;
      if (!el || !el.dataset || el.dataset.t !== 'm') return;
      if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type !== 'checkbox')) syncPostField(el);
    });

    // ========== SHARE BUTTON ==========
    const shareBtn = document.createElement('button');
    shareBtn.id = 'share-btn';
    shareBtn.className = 'btn-sm btn-sec';
    shareBtn.textContent = '🔗 Paylaş';
    shareBtn.title = 'Projeyi link olarak paylaş (localStorage → URL)';
    const topActions = document.querySelector('.top-actions');
    if (topActions) topActions.insertBefore(shareBtn, topActions.firstChild);

    // Initialize
    document.body.dataset.mode = 'cam';
    ensureFAB();
    window.addEventListener('resize', renderPreview);
    recompile();
    setActiveStep('contour');

    // Apply mobile enhancements after first render
    setTimeout(() => {
      document.querySelectorAll('.card, .op-card, .seg-item').forEach(el => enhanceNumberInputs(el));
    }, 100);
  }

  PC.App = { initApp };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initApp);
    } else {
      initApp();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);