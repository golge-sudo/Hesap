(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  // ============================================================
  // TEMPLATE-BASED POST PROCESSOR SYSTEM
  // ============================================================
  // Template keys used by compileProgram:
  // - tStart: Program başlangıç güvenli satırları
  // - tTool: Takım çağırma (değişken: {T})
  // - tCss: Sabit kesme hızı kalıbı (değişkenler: {VC}, {MAXRPM}, {MAXSPINDLE})
  // - tRpm: Sabit devir kalıbı (değişken: {RPM})
  // - tCoolOn: Soğutma AÇ (değişken: {COOLANT})
  // - tCoolOff: Soğutma KAPA
  // - tOptStop: Opsiyonel stop
  // - tLiveSpeed: Canlı mil devir kalıbı (değişken: {RPM})
  // - tSpinStop: Mil durdur
  // - tEnd: Program sonu kodu
  // - home: Ana konum (her işlem sonunda)
  // - header: Ek satırlar: program başı (güvenli satır ve ana konumdan sonra)
  // - footer: Ek satırlar: program sonu (mil durdurmadan önce)
  // - maxSpindleCode: Maks. devir kodu ({MAXSPINDLE})
  // - rigidM: Rijit kılavuz M
  // - polarOn: Çokgen aç
  // - polarPlane: Çokgen düzlem
  // - polarOff: Çokgen kapa
  // - liveOn: C ekseni / canlı takım AÇ
  // - liveOff: C ekseni / canlı takım KAPA
  // - liveSpin: Canlı mil dönüş kodu
  // - comment: Yorum formatı fonksiyonu
  // ============================================================

  // Controller metadata for UI
  const CONTROLLER_META = {
    mori: { id: 'mori', name: 'Mori Seiki (MAPPS / NL)' },
    fanuc: { id: 'fanuc', name: 'Fanuc (0i-TF / 31i)' },
    siemens: { id: 'siemens', name: 'Siemens (828D / 840D ISO)' },
    mitsubishi: { id: 'mitsubishi', name: 'Mitsubishi (M70 / M80)' },
    doosan: { id: 'doosan', name: 'Doosan Puma / Syntec' }
  };

  const DEFAULT_TEMPLATES = {
    mori: {
      tStart: 'G21 G40 G80 G99',
      tTool: '{T}',
      tCss: '{MAXSPINDLE} S{MAXRPM}\nG96 S{VC} M03',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}',
      tCoolOff: 'M09',
      tOptStop: 'M01',
      tLiveSpeed: 'G97 S{RPM} M13',
      tSpinStop: 'M05',
      tEnd: 'M30',
      home: 'G28 U0. W0.',
      header: '',
      footer: '',
      maxSpindleCode: 'G50',
      rigidM: 'M329',
      polarOn: 'G112',
      polarPlane: '',
      polarOff: 'G113',
      liveOn: 'M45',
      liveOff: 'M46',
      liveSpin: 'M13',
      comment: (s) => `(${s.replace(/[()]/g, '')})`,
      style: 'paren'
    },
    fanuc: {
      tStart: 'G21 G40 G80 G99',
      tTool: '{T}',
      tCss: '{MAXSPINDLE} S{MAXRPM}\nG96 S{VC} M03',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}',
      tCoolOff: 'M09',
      tOptStop: 'M01',
      tLiveSpeed: 'G97 S{RPM} M13',
      tSpinStop: 'M05',
      tEnd: 'M30',
      home: 'G28 U0. W0.',
      header: '',
      footer: '',
      maxSpindleCode: 'G50',
      rigidM: 'M29',
      polarOn: 'G12.1',
      polarPlane: 'G18',
      polarOff: 'G13.1',
      liveOn: 'M05\nM45',
      liveOff: 'M46',
      liveSpin: 'M13',
      comment: (s) => `(${s.replace(/[()]/g, '')})`,
      style: 'paren'
    },
    siemens: {
      tStart: 'G21 G40 G95',
      tTool: '{T}',
      tCss: 'LIMS={MAXRPM}\nG96 S{VC} M3',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}',
      tCoolOff: 'M09',
      tOptStop: 'M01',
      tLiveSpeed: 'G97 S{RPM} M3',
      tSpinStop: 'M05',
      tEnd: 'M30',
      home: 'G00 G53 X250. Z200.',
      header: '',
      footer: '',
      maxSpindleCode: 'LIMS',
      rigidM: 'M29',
      polarOn: 'TRANSMIT',
      polarPlane: 'G17',
      polarOff: 'TRAFOOF',
      liveOn: 'SPOS=0\nSETMS(2)',
      liveOff: 'SETMS(1)',
      liveSpin: 'M3',
      comment: (s) => `; ${s}`,
      style: 'semi'
    },
    mitsubishi: {
      tStart: 'G21 G40 G80 G99',
      tTool: '{T}',
      tCss: '{MAXSPINDLE} S{MAXRPM}\nG96 S{VC} M03',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}',
      tCoolOff: 'M09',
      tOptStop: 'M01',
      tLiveSpeed: 'G97 S{RPM} M13',
      tSpinStop: 'M05',
      tEnd: 'M30',
      home: 'G28 U0. W0.',
      header: '',
      footer: '',
      maxSpindleCode: 'G92',
      rigidM: 'M29',
      polarOn: 'G12.1',
      polarPlane: 'G18',
      polarOff: 'G13.1',
      liveOn: 'M05\nM19',
      liveOff: 'M05',
      liveSpin: 'M13',
      comment: (s) => `(${s.replace(/[()]/g, '')})`,
      style: 'paren'
    },
    doosan: {
      tStart: 'G21 G40 G80 G99',
      tTool: '{T}',
      tCss: '{MAXSPINDLE} S{MAXRPM}\nG96 S{VC} M03',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}',
      tCoolOff: 'M09',
      tOptStop: 'M01',
      tLiveSpeed: 'G97 S{RPM} M13',
      tSpinStop: 'M05',
      tEnd: 'M30',
      home: 'G28 U0. W0.',
      header: '',
      footer: '',
      maxSpindleCode: 'G50',
      rigidM: 'M29',
      polarOn: 'G12.1',
      polarPlane: 'G18',
      polarOff: 'G13.1',
      liveOn: 'M35',
      liveOff: 'M34',
      liveSpin: 'M13',
      comment: (s) => `(${s.replace(/[()]/g, '')})`,
      style: 'paren'
    }
  };

  // Template keys that are simple strings (not functions)
  const TEMPLATE_KEYS = [
    'tStart', 'tTool', 'tCss', 'tRpm', 'tCoolOn', 'tCoolOff',
    'tOptStop', 'tLiveSpeed', 'tSpinStop', 'tEnd',
    'home', 'header', 'footer',
    'maxSpindleCode', 'rigidM',
    'polarOn', 'polarPlane', 'polarOff',
    'liveOn', 'liveOff', 'liveSpin'
  ];

  // Storage key for custom post profiles
  const POST_PROFILES_KEY = 'pocketcam_post_profiles_v1';

  // Load custom profiles from localStorage
  function loadCustomProfiles() {
    try {
      const raw = localStorage.getItem(POST_PROFILES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [];
  }

  // Save custom profiles to localStorage
  function saveCustomProfiles(profiles) {
    try {
      localStorage.setItem(POST_PROFILES_KEY, JSON.stringify(profiles));
    } catch (e) {
      // ignore quota/private mode
    }
  }

  // Build a controller object from a profile (base + overrides)
  function buildController(profile) {
    const baseId = profile && profile.base && DEFAULT_TEMPLATES[profile.base] ? profile.base : 'mori';
    const base = DEFAULT_TEMPLATES[baseId];
    // ctrl.id is the controller family (mori/fanuc/siemens/...) used by compileProgram
    const ctrl = { ...base, id: baseId, name: (profile && profile.name) || CONTROLLER_META[baseId]?.name || baseId };

    // Apply template overrides; an explicitly empty template means "do not emit that line"
    TEMPLATE_KEYS.forEach(key => {
      if (profile && Object.prototype.hasOwnProperty.call(profile, key) && profile[key] !== undefined) {
        ctrl[key] = profile[key] === null ? '' : String(profile[key]);
      }
    });

    // Comment function based on style
    if (profile && profile.style === 'semi') {
      ctrl.comment = (s) => `; ${s}`;
    } else {
      ctrl.comment = (s) => `(${s.replace(/[()]/g, '')})`;
    }

    return ctrl;
  }

  // Get all available controllers (built-in + custom)
  function getAllControllers() {
    const builtIn = Object.keys(DEFAULT_TEMPLATES).map(id => ({
      id,
      name: CONTROLLER_META[id]?.name || id,
      builtIn: true
    }));
    const custom = loadCustomProfiles().map(p => ({
      id: p.key,
      name: p.name,
      builtIn: false
    }));
    return [...builtIn, ...custom];
  }

  // Get controller by id (built-in or custom)
  function getController(id) {
    // Check built-in first
    if (DEFAULT_TEMPLATES[id]) {
      return buildController({ ...DEFAULT_TEMPLATES[id], name: CONTROLLER_META[id]?.name || id, base: id });
    }
    // Check custom profiles
    const custom = loadCustomProfiles().find(p => p.key === id);
    if (custom) {
      return buildController(custom);
    }
    // Fallback to mori
    return buildController({ ...DEFAULT_TEMPLATES.mori, name: DEFAULT_TEMPLATES.mori.name, base: 'mori' });
  }

  // Fill template with variables
  function fillTpl(tpl, vars) {
    if (!tpl) return [];
    return String(tpl).split(/\r?\n/).map(line => {
      return line.replace(/\{(\w+)\}/g, (m, k) => vars && vars[k] !== undefined ? vars[k] : m).trim();
    }).filter(Boolean);
  }

  function formatSpindleSpeed(ctrl, vc, maxRpm) {
    return fillTpl(ctrl.tCss, {
      VC: Math.round(vc),
      MAXRPM: Math.round(maxRpm),
      MAXSPINDLE: ctrl.maxSpindleCode
    });
  }

  function sanitizeName(s) {
    return String(s || 'PARCA')
      .toUpperCase()
      .replace(/[ÇĞİÖŞÜ]/g, (c) => ({ Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' }[c] || c))
      .replace(/[^A-Z0-9_ -]/g, '')
      .trim() || 'PARCA';
  }

  function estimateMoveTimeSec(moves, rpmFallback) {
    let sec = 0;
    let curZ = 50;
    let curR = 60;
    const rapidRate = 12000; // mm/min
    const rpm = Math.max(100, rpmFallback || 1200);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const dz = (m.z !== undefined ? m.z : curZ) - curZ;
      const dr = (m.r !== undefined ? m.r : curR) - curR;
      const dist = Math.hypot(dz, dr);
      if (m.type === 'rapid') {
        sec += (dist / rapidRate) * 60;
      } else {
        const f = m.f || 0.15;
        const mmPerMin = f < 5 ? f * rpm : f;
        sec += (dist / Math.max(10, mmPerMin)) * 60;
      }
      if (m.z !== undefined) curZ = m.z;
      if (m.r !== undefined) curR = m.r;
    }
    return Math.max(1, sec);
  }

  function compileProgram(project) {
    const M = PC.Math;
    const meta = project.meta || {};
    const st = project.stock || {};
    const ctrl = getController(meta.controller || 'mori');
    const maxRpm = Math.max(200, M.parseNum(meta.maxRpm, 3500));
    const coolant = meta.coolant || 'M08';
    const mat = PC.Materials.getMaterial(st.material || 'steel');
    const sim = PC.StockSim.simulateProcessStock(project);

    const lines = [];
    const opResults = [];
    const simOps = [];
    let nextBlockNum = 100;
    let totalSec = 0;

    // Program start
    if (ctrl.id === 'siemens') {
      lines.push(`%_N_${sanitizeName(meta.partName)}_MPF`);
      lines.push(`;$PATH=/_N_MPF_DIR`);
    } else {
      lines.push('%');
      const progNum = String(meta.programNumber || '0001').replace(/\D/g, '').padStart(4, '0').slice(0, 4);
      lines.push(`O${progNum} (${sanitizeName(meta.partName)})`);
    }

    // Stock & material comments
    lines.push(ctrl.comment(`STOK: ${st.type === 'tube' ? `BORU OD${st.od} ID${st.id}` : st.type === 'hex' ? `ALTIGEN SW${st.hexS}` : `DOLU MIL OD${st.od}`} L${st.partLen} ALIN+${st.faceAllow}`));
    lines.push(ctrl.comment(`MALZEME: ${sanitizeName(mat.name)} | KONTROLOR: ${sanitizeName(ctrl.name)}`));

    // Header templates (safe start block, home, extra header lines)
    fillTpl(ctrl.tStart, {}).forEach(l => lines.push(l));
    fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
    fillTpl(ctrl.header, {}).forEach(l => lines.push(l));
    lines.push('');

    for (let i = 0; i < project.operations.length; i++) {
      const op = project.operations[i];
      const snap = sim.snapshots[i];
      const tool = PC.StockSim.findTool(project, op.toolId);
      const finTool = PC.StockSim.findTool(project, op.finishToolId || op.toolId);

      if (!op.enabled) {
        opResults.push({
          opId: op.id,
          enabled: false,
          checks: [],
          alerts: snap.alerts,
          summary: 'Pasif operasyon',
          sec: 0,
          lineStart: lines.length,
          lineEnd: lines.length
        });
        continue;
      }

      const lineStart = lines.length;
      const p = op.params || {};
      let res = null;
      let opMoves = [];
      let checks = [];
      let summary = '';

      lines.push(ctrl.comment(`=== OP ${i + 1}: ${sanitizeName(op.name)} ===`));

      if (op.type === 'face') {
        res = PC.Turning.generateFacing(op, project, snap.before, tool);
        fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
        formatSpindleSpeed(ctrl, M.parseNum(p.vc, mat.turning.roughVc), maxRpm).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        res.lines.forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary;
      } else if (op.type === 'od_turn' || op.type === 'id_turn') {
        res = PC.Turning.generateContourTurning(op, project, snap.before, tool, finTool, nextBlockNum);
        nextBlockNum = res.nextBlockNum || nextBlockNum + 20;
        const sameTool = tool.id === finTool.id;

        if (res.roughLines.length) {
          fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
          formatSpindleSpeed(ctrl, M.parseNum(p.vcRough, mat.turning.roughVc), maxRpm).forEach(l => lines.push(l));
          if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
          res.roughLines.forEach(l => lines.push(l));
          if (!sameTool || !res.finishLines.length) {
            if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
            fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
            fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
          }
        }
        if (res.finishLines.length) {
          if (!sameTool || !res.roughLines.length) {
            fillTpl(ctrl.tTool, { T: finTool.slot }).forEach(l => lines.push(l));
            formatSpindleSpeed(ctrl, M.parseNum(p.vcFinish, mat.turning.finishVc), maxRpm).forEach(l => lines.push(l));
            if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
          } else {
            formatSpindleSpeed(ctrl, M.parseNum(p.vcFinish, mat.turning.finishVc), maxRpm).forEach(l => lines.push(l));
          }
          res.finishLines.forEach(l => lines.push(l));
          if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
          fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
          fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        }
        opMoves = res.roughMoves.concat(res.finishMoves);
        checks = res.checks;
        summary = res.summary;
      } else if (op.type === 'groove') {
        res = PC.Turning.generateGroove(op, project, snap.before, tool);
        fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
        formatSpindleSpeed(ctrl, M.parseNum(p.vc, mat.groove.vc), maxRpm).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        res.lines.forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary;
      } else if (op.type === 'thread') {
        res = PC.Turning.generateThread(op, project, snap.before);
        fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
        fillTpl(ctrl.tRpm, { RPM: Math.round(M.parseNum(p.rpm, 900)) }).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        res.lines.forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary;
      } else if (op.type === 'drill' || op.type === 'tap') {
        const isTap = op.type === 'tap';
        const needsC = p.dir !== 'face' || Math.abs(M.parseNum(p.pcd, 0)) > 1e-6;
        res = PC.LiveTools.calcDrillTap({
          ...p,
          rigidM: p.rigidM !== undefined ? p.rigidM : ctrl.rigidM
        }, isTap);
        fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
        if (needsC) fillTpl(ctrl.liveOn, {}).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        if (res.lines.length) {
          res.lines.forEach(l => lines.push(l));
        } else if (res.error) {
          lines.push(ctrl.comment(`HATA: ${res.error}`));
        }
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        if (needsC) fillTpl(ctrl.liveOff, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves || [];
        checks = (res.checks || []).slice();
        summary = res.summary || res.error || '';
        if (!res.lines.length && res.error) checks.push([false, res.error]);
      } else if (op.type === 'polygon' || op.type === 'flats') {
        const isPoly = op.type === 'polygon';
        res = isPoly
          ? PC.LiveTools.calcPolygon({ ...p, mach: ctrl.id, on: ctrl.polarOn, pl: ctrl.polarPlane, off: ctrl.polarOff })
          : PC.LiveTools.calcFlats({ ...p, fm: ctrl.id, on: ctrl.polarOn, pl: ctrl.polarPlane, off: ctrl.polarOff });
        fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
        fillTpl(ctrl.liveOn, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tLiveSpeed, { RPM: Math.round(M.parseNum(p.rpm, 2500)) }).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        if (res.lines.length) {
          res.lines.forEach(l => lines.push(l));
        } else if (res.error) {
          lines.push(ctrl.comment(`HATA: ${res.error}`));
        }
        lines.push('G99');
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.liveOff, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves || [];
        checks = (res.checks || []).slice();
        summary = res.summary || res.error || '';
        if (!res.lines.length && res.error) checks.push([false, res.error]);
      } else if (op.type === 'partoff') {
        res = PC.Turning.generatePartOff(op, project, snap.before, tool);
        fillTpl(ctrl.tTool, { T: tool.slot }).forEach(l => lines.push(l));
        formatSpindleSpeed(ctrl, M.parseNum(p.vc, mat.groove.vc), maxRpm).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        res.lines.forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary;
      }

      lines.push('');
      const lineEnd = lines.length - 1;
      const sec = estimateMoveTimeSec(opMoves, M.parseNum(p.rpm, 1200)) + 2.5;
      totalSec += sec;

      opResults.push({
        opId: op.id,
        type: op.type,
        name: op.name,
        enabled: true,
        toolSlot: tool.slot,
        checks,
        alerts: snap.alerts,
        summary,
        sec,
        lineStart,
        lineEnd
      });

      simOps.push({
        opId: op.id,
        type: op.type,
        name: op.name,
        toolSlot: tool.slot,
        moves: opMoves,
        lineStart,
        lineEnd
      });
    }

    // Footer
    fillTpl(ctrl.footer, {}).forEach(l => lines.push(l));
    fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
    fillTpl(ctrl.tEnd, {}).forEach(l => lines.push(l));
    if (ctrl.id !== 'siemens') lines.push('%');

    return {
      code: lines.join('\n'),
      lines,
      sim,
      opResults,
      simOps,
      totalSec
    };
  }

  // Public API
  PC.Post = {
    DEFAULT_TEMPLATES,
    TEMPLATE_KEYS,
    POST_PROFILES_KEY,
    loadCustomProfiles,
    saveCustomProfiles,
    buildController,
    getAllControllers,
    getController,
    fillTpl,
    compileProgram
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Post;
  }
})(typeof window !== 'undefined' ? window : globalThis);