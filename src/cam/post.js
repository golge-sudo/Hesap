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
    doosan: { id: 'doosan', name: 'Doosan Puma / Syntec' },
    okuma: { id: 'okuma', name: 'Okuma OSP — genel torna' },
    haas: { id: 'haas', name: 'Haas torna' }
  };

  const DEFAULT_TEMPLATES = {
    okuma: {
      tStart: 'G18 G40 G90 G95',
      tTool: '{T}',
      tCss: '{MAXSPINDLE} S{MAXRPM}\nG96 S{VC} M03',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}', tCoolOff: 'M09', tOptStop: '',
      tLiveSpeed: 'SB={RPM} M13', tSpinStop: 'M05', tEnd: 'M30', home: '',
      header: '', footer: '', maxSpindleCode: 'G50',
      rigidM: '', polarOn: 'G137 C0', polarPlane: '', polarOff: 'G136',
      liveOn: '', liveOff: '', liveSpin: '',
      comment: (s) => `(${s.replace(/[()]/g, '')})`, style: 'paren'
    },
    haas: {
      tStart: 'G21 G18 G40 G80 G99',
      tTool: '{T}',
      tCss: '{MAXSPINDLE} S{MAXRPM}\nG96 S{VC} M03',
      tRpm: 'G97 S{RPM} M03',
      tCoolOn: '{COOLANT}', tCoolOff: 'M09', tOptStop: '',
      tLiveSpeed: 'P{RPM} M133', tSpinStop: 'M05', tEnd: 'M30', home: '',
      header: '', footer: '', maxSpindleCode: 'G50',
      rigidM: '', polarOn: 'G112', polarPlane: '', polarOff: 'G113',
      liveOn: 'M154', liveOff: 'M135\nM155', liveSpin: 'M133',
      comment: (s) => `(${s.replace(/[()]/g, '')})`, style: 'paren'
    },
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

  // Starting profiles for the machine names found in the SolidCAM collection.
  // These inherit controller templates and do not certify machine kinematics.
  const MODEL_PROFILES = {
    okuma_lb25: {
      base: 'okuma', model: 'lb25', name: 'Okuma LB25',
      tTool: '{T}', home: '', tOptStop: ''
    },
    mori_cl200: { base: 'mori', name: 'Mori Seiki CL200 — kontrolcü şablonu' },
    mori_nl2000: {
      base: 'mori', model: 'nl2000', name: 'Mori Seiki NL2000',
      tCss: 'G50 S{MAXRPM} Q500\nG96 S{VC} M03',
      liveOn: 'M45\nM68', liveOff: 'M69\nM46',
      tLiveSpeed: 'G97 S{RPM} M13', rigidM: 'M329',
      home: '', tOptStop: ''
    },
    fanuc_0t: {
      base: 'fanuc', model: 'fanuc_0t', name: 'Fanuc 0T',
      toolPrep: 'M01\nN{TNUM}\nG0 X150. Z200.\nG28 U0.',
      tTool: 'T{TPAIR}\nG0 X150. Z200.', footer: 'G0 X190. Z200.',
      home: '', tOptStop: ''
    },
    siemens_ctx: {
      base: 'siemens', model: 'ctx310', name: 'Siemens 840D / CTX310 XZC',
      tStart: 'G40 G95', tTool: 'T{TNUM}',
      tCss: 'G26 S{MAXRPM}\nG96 S{VC} M04', tRpm: 'G97 S{RPM} M04',
      tLiveSpeed: 'G197 S{RPM} G94 M103', tSpinStop: 'M05',
      home: '', header: '', footer: 'G0 X150 Z150', toolPrep: 'G0 Z150\nM05',
      liveOn: 'M41\nM14', liveOff: 'M15\nM42',
      polarOn: '(CTX_CART_ON)', polarPlane: '', polarOff: '(CTX_CART_OFF)'
    },
    haas_st30: {
      base: 'haas', model: 'haas_st30', name: 'Haas ST30',
      header: 'M31', footer: 'M33'
    },
    okuma_vtm120yb: {
      base: 'fanuc', model: 'vtm120yb', name: 'Okuma VTM-120YB — SolidCAM biçimi',
      tStart: 'M120\nM10 M26 M52\nM121\nG80 G40 G99',
      tTool: 'M06\n{T}', header: 'M112', footer: 'G69\nG49\nM113',
      home: '', tOptStop: '', liveOn: 'M121\nM64\nM68', liveOff: 'M69\nM65\nM120',
      tLiveSpeed: 'G97 S{RPM} M13', rigidM: 'M29',
      polarOn: 'G12.1', polarPlane: '', polarOff: 'G13.1'
    }
  };

  // SolidCAM gTurn 2 eksen postları: kontrolcü ailesi şablonu, döner takım yok
  for (const [id, base, name] of [
    ['haas_sl20', 'haas', 'Haas SL20'], ['haas_hl2', 'haas', 'Haas HL2'], ['haas_tl2', 'haas', 'Haas TL2'],
    ['haas_gt20', 'haas', 'Haas GT20'], ['okuma_2x', 'okuma', 'Okuma 2 eksen'], ['fanuc_2x', 'fanuc', 'Fanuc 2 eksen'],
    ['hurco_2x', 'fanuc', 'Hurco torna'], ['yang_2x', 'fanuc', 'Yang (Fanuc)'], ['viper_2x', 'fanuc', 'Viper torna'],
    ['nakamura_2x', 'fanuc', 'Nakamura 2 eksen'], ['ezpath_2x', 'fanuc', 'EZPath (Fanuc)'],
    ['centroid_2x', 'fanuc', 'Centroid torna'], ['cincinnati_250t', 'fanuc', 'Cincinnati Avenger 250T']
  ]) MODEL_PROFILES[id] = { base, turnOnly: true, name: name + ' — 2 eksen, aile şablonu' };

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
    const ctrl = { ...base, id: baseId, model: profile && profile.model, toolPrep: (profile && profile.toolPrep) || '', name: (profile && profile.name) || CONTROLLER_META[baseId]?.name || baseId,
      turnOnly: !!(profile && profile.turnOnly),
      openOnly: !!(profile && profile.openOnly) || ['okuma', 'haas'].includes(baseId) };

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
    const models = Object.entries(MODEL_PROFILES).map(([id, p]) => ({
      id, name: p.name, builtIn: true
    }));
    return [...builtIn, ...models, ...custom];
  }

  // Get controller by id (built-in or custom)
  function getController(id) {
    if (MODEL_PROFILES[id]) {
      const p = MODEL_PROFILES[id];
      return buildController({ home: '', tOptStop: '', ...p, openOnly: p.base === 'okuma' });
    }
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
    if (vars && vars.T !== undefined && vars.TNUM === undefined) {
      const digits = String(vars.T).replace(/\D/g, '');
      const num = digits.length > 2 ? String(Number(digits.slice(0, 2))) : String(Number(digits));
      const pair = num.padStart(2, '0');
      vars = { ...vars, TNUM: num, TPAIR: pair + pair };
    }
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

  // OSP uses non-modal threading moves and separate live-tool cycles.
  // Keep the original toolpath geometry and replace only its post syntax.
  function siemensThreadLines(input) {
    return input.map(line => /^G32\b/.test(line) ? line.replace(/^G32\b/, 'G33').replace(/\bF(-?[\d.]+)/, 'K$1') : line);
  }

  function ctxThreadLines(input, internal) {
    return input.map(line => {
      if (!/^G(?:32|33)\b/.test(line)) return line;
      return line.replace(/^G(?:32|33)\b/, 'G351')
        .replace(/\bK(-?[\d.]+)/, 'F$1') + (internal ? ' U999' : ' U-999');
    });
  }

  function cl200ThreadLines(input) {
    return input.map(line => {
      const header = /^G76 P(\d{6})\b/.exec(line);
      if (header) return 'G76 P01' + header[1].slice(2);
      const cut = /^G76 X(\S+) Z(\S+) P(\d+) Q(\d+) F(\S+)/.exec(line);
      if (!cut) return line;
      return 'G76 X' + cut[1] + ' Z' + cut[2] + ' P' + (Number(cut[3]) / 1000).toFixed(4) +
        ' Q' + Math.round(Number(cut[4]) * 10) + ' F' + cut[5];
    });
  }

  function nlSubLines(input, live) {
    const out = ['M304'];
    if (!live) out.push('M246');
    for (const line of input) {
      out.push(line.replace(/\bM0?3\b/g, 'M203').replace(/\bM0?4\b/g, 'M204')
        .replace(/\bM45\b/g, 'M245').replace(/\bM68\b/g, 'M268')
        .replace(/\bM69\b/g, 'M269').replace(/\bM46\b/g, 'M246'));
    }
    out.push('M303', 'M46');
    return out;
  }

  function okumaThreadLines(input) {
    let x = null;
    return input.map(line => {
      const xm = /\bX(-?[\d.]+)/.exec(line);
      if (xm) x = xm[1];
      if (!/^G32\b/.test(line)) return line;
      if (x === null) return line;
      let out = line.replace(/^G32\b/, 'G33');
      if (!xm) out = out.replace(/^G33\b/, 'G33 X' + x);
      return out.replace(/\s+Q(\d+(?:\.\d+)?)/g, (_, q) => ' C' + (Number(q) / 1000));
    });
  }

  function okumaDrillTapLines(res, p, isTap) {
    if (res.error || !res.moves || res.moves.length < 2) return res.lines || [];
    const M = PC.Math, f = M.fmtCNC, rad = p.dir === 'rad';
    const start = res.moves[0], end = res.moves[1];
    const n = Math.max(1, Math.floor(M.parseNum(p.n, 1)));
    const pcd = M.parseNum(p.pcd, 0);
    const center = !rad && Math.abs(pcd) < 1e-9;
    const live = rad || !center;
    const a0 = M.parseNum(p.a0, 0);
    const cs = M.parseNum(p.cs, 0), rc = M.parseNum(p.rc, 0);
    const spec = PC.Threads.getThreadSpec(p.std || 'M', p.name || 'M8');
    const pitch = M.parseNum(p.pitch, 0) || spec.P;
    const lines = [isTap ? 'G95' : 'G94'];
    const cutR = rad ? (M.parseNum(p.partD, 0) / 2 + rc) : null;
    const cutZ = !rad ? M.parseNum(p.z0, 0) + rc : null;
    const peck = Math.max(0, M.parseNum(p.qq, 0));
    if (!rad && !isTap && peck > 0 && Math.ceil(Math.abs(cutZ - end.z) / peck) > 10000) {
      res.checks.push([false, 'Gagalama adımı çok küçük. Paso sayısını azaltın.']);
      return [];
    }
    for (let i = 0; i < (center ? 1 : n); i++) {
      const angle = ((a0 + 360 * i / n) % 360 + 360) % 360;
      const c = live ? ' C' + f(angle) : '';
      const x = rad ? 2 * start.r : pcd;
      const z = rad ? start.z : start.z;
      lines.push('G00 X' + f(x) + ' Z' + f(z) + c);
      if (isTap && !live) {
        lines.push((p.hand === 'L' ? 'G78' : 'G77') + ' X' + f(x) + ' Z' + f(end.z) + ' F' + f(pitch));
      } else if (live) {
        const code = isTap ? 'G184' : peck > 0 ? 'G183' : 'G181';
        const targetX = rad ? 2 * end.r : pcd;
        const targetZ = rad ? start.z : end.z;
        const approach = rad ? ' I' + f(cs - rc) : ' K' + f(cs - rc);
        lines.push(code + ' X' + f(targetX) + ' Z' + f(targetZ) + c + approach +
          (isTap ? ' F' + f(pitch) : ' F' + f(end.f) + (peck > 0 ? ' D' + f(peck) : '')));
        lines.push('G180');
      } else {
        const target = end.z;
        let zCut = peck > 0 ? Math.max(target, cutZ - peck) : target;
        while (true) {
          lines.push('G00 Z' + f(cutZ));
          lines.push('G01 Z' + f(zCut) + ' F' + f(end.f));
          lines.push('G00 Z' + f(start.z));
          if (zCut <= target + 1e-9) break;
          const next = Math.max(target, zCut - peck);
          if (!(next < zCut)) break;
          zCut = next;
        }
      }
      lines.push('G00 X' + f(2 * start.r) + ' Z' + f(start.z));
    }
    lines.push('G95');
    return lines;
  }

  // Haas: R mutlak düzlem, Q mm, döner takım kılavuzu G95/G186, devir P
  function haasDrillTapLines(res, p, isTap, live) {
    const f = PC.Math.fmtCNC;
    const zStart = res.moves[0].z;
    const out = [];
    for (let line of res.lines) {
      if (/^(G97 )?S\d+( M29)?( M[01]3)?$/.test(line.trim())) {
        const rpm = /S(\d+)/.exec(line)[1];
        line = live ? (isTap ? 'S' + rpm : 'P' + rpm + ' M133')
          : 'G97 S' + rpm + (isTap && p.hand === 'L' ? ' M04' : ' M03');
      }
      if (/^G8[34]\b/.test(line)) {
        line = line.replace(/\bR-?[\d.]+/, 'R' + f(zStart))
          .replace(/\bQ(\d+)/, (_, q) => 'Q' + f(Number(q) / 1000));
        if (isTap) {
          line = line.replace(/^G84/, live ? (p.hand === 'L' ? 'G186' : 'G95') : (p.hand === 'L' ? 'G184' : 'G84'))
            .replace(/\bF[\d.]+/, 'F' + f(res.pitchOut));
        }
      }
      out.push(isTap ? line.replace(/^G98\b/, 'G99') : line);
    }
    return out;
  }

  function okumaPolarLines(input, ctrl) {
    let polar = false, angle = '0';
    return input.map(line => {
      if (!polar) {
        const c = /\bC(-?[\d.]+)/.exec(line);
        if (c) angle = c[1];
      }
      if (line.trim() === ctrl.polarOn) {
        polar = true;
        return line === 'G137 C0' ? 'G137 C' + angle : line;
      }
      if (line.trim() === ctrl.polarOff) { polar = false; return line; }
      return polar ? line.replace(/\bC(-?[\d.]+)/g, 'Y$1') : line;
    });
  }

  // CTX310's XZC post uses G152 for indexing and G100/G101 for
  // Cartesian interpolation. The C word inside the Cartesian section
  // represents the second Cartesian coordinate in PocketCAM's geometry.
  function ctxPolarLines(input, ctrl) {
    let cart = false;
    const out = [];
    for (let line of input) {
      if (line.trim() === ctrl.polarOn) { cart = true; continue; }
      if (line.trim() === ctrl.polarOff) { cart = false; continue; }
      if (cart) {
        line = line.replace(/\bG0?([0-3])\b/g, (_, n) => 'G' + (100 + Number(n)))
          .replace(/\bX(-?[\d.]+)/g, 'XK$1').replace(/\bC(-?[\d.]+)/g, 'YK$1');
      } else if (/^G0?0\b/.test(line) && /\bC-?[\d.]+/.test(line)) {
        const c = line.match(/\bC-?[\d.]+/)[0];
        out.push('G152 ' + c);
        line = line.replace(/\s*\bC-?[\d.]+/, '').trim();
      } else if (/^C-?[\d.]+$/.test(line)) {
        line = 'G152 ' + line;
      }
      out.push(line);
    }
    return out;
  }

  function ctxDrillLines(res, p, tap, live) {
    if (res.error || res.moves.length < 3) return [];
    const M = PC.Math, f = M.fmtCNC;
    const [start, bottom] = res.moves;
    const rad = p.dir === 'rad';
    const n = Math.max(1, Math.floor(M.parseNum(p.n, 1)));
    const a = M.parseNum(p.a0, 0), rpm = res.rpm;
    const pitch = tap ? (M.parseNum(p.pitch, 0) || PC.ThreadCycles.threadInfo(p.std || 'M', p.name || 'M8').P) : 0;
    const feed = tap ? pitch * rpm : bottom.f;
    const word = (r, z) => 'X' + f(2 * r) + ' Z' + f(z);
    const out = [live ? 'G197 S' + rpm + ' G94 M103' : 'G97 S' + rpm + ' G94 M04'];
    const count = live ? n : 1;
    for (let i = 0; i < count; i++) {
      if (live) out.push('G152 C' + f((a + 360 * i / n) % 360));
      out.push('G00 ' + word(start.r, start.z));
      const distance = rad ? Math.abs(bottom.r - start.r) : Math.abs(bottom.z - start.z);
      const requested = tap ? distance : Math.min(distance, Math.max(0, M.parseNum(p.qq, 0)) || distance);
      const step = Math.max(requested, distance / 10000);
      const passes = distance > 0 ? Math.ceil(distance / step) : 0;
      for (let j = 1; j <= passes; j++) {
        const t = Math.min(1, j * step / distance);
        out.push('G01 ' + word(start.r + (bottom.r - start.r) * t, start.z + (bottom.z - start.z) * t) + ' F' + f(feed));
        if (j < passes) out.push('G00 ' + word(start.r, start.z));
      }
      if (tap) {
        out.push(live ? 'M104' : 'M03');
        out.push('G01 ' + word(start.r, start.z) + ' F' + f(feed));
        if (i < count - 1) out.push(live ? 'M103' : 'M04');
      } else out.push('G00 ' + word(start.r, start.z));
    }
    return out;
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
    let previousTool = null;
    function emitTool(slot) {
      if (previousTool !== null && previousTool !== slot) {
        fillTpl(ctrl.toolPrep, { T: slot }).forEach(l => lines.push(l));
      }
      fillTpl(ctrl.tTool, { T: slot }).forEach(l => lines.push(l));
      previousTool = slot;
    }
    const opResults = [];
    const simOps = [];
    // Controller-specific output is selected by the resolved family, including model profiles.
    if (ctrl.openOnly && ctrl.id !== 'okuma') {
      lines.push(ctrl.comment('DENEYSEL PROFIL - MAKINEDE DOGRULANMADI'));
    }
    let nextBlockNum = 100;
    let totalSec = 0;

    // Program start
    if (ctrl.id === 'siemens') {
      lines.push(`%_N_${sanitizeName(meta.partName)}_MPF`);
      lines.push(`;$PATH=/_N_MPF_DIR`);
    } else {
      if (ctrl.id !== 'okuma') lines.push('%');
      const progNum = String(meta.programNumber || '0001').replace(/\D/g, '').padStart(4, '0').slice(0, 4);
      if (ctrl.id === 'okuma') {
        lines.push(`O${progNum}`, ctrl.comment('OKUMA OSP - MAKINE AYARLARINI DOGRULAYIN'));
      } else lines.push(`O${progNum} (${sanitizeName(meta.partName)})`);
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

      if (PC.Math.badFeed(p)) {
        summary = 'İlerleme sıfırdan büyük olmalı (alan: ' + PC.Math.badFeed(p) + '). Kod üretilmedi.';
        lines.push(ctrl.comment('HATA: ILERLEME GECERSIZ, KOD URETILMEDI'));
        checks = [[false, summary]];
        opMoves = [];
      } else if (op.type === 'machine') {
        res = PC.MachineEvents.compile(p.events, ctrl.model);
        res.lines.forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary || 'Makine işlevleri';
      } else if (op.type === 'face') {
        res = PC.Turning.generateFacing(op, project, snap.before, tool);
        emitTool(tool.slot);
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
          emitTool(tool.slot);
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
            emitTool(finTool.slot);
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
        (res.warns || []).forEach((text) => snap.alerts.push({ level: 'warn', text }));
        emitTool(tool.slot);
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
        emitTool(tool.slot);
        fillTpl(ctrl.tRpm, { RPM: Math.round(M.parseNum(p.rpm, 900)) }).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        if (ctrl.model === 'haas_st30') lines.push(M.parseNum(p.chamferPull, 1) > 0 ? 'M23' : 'M24');
        (ctrl.model === 'ctx310' ? ctxThreadLines(res.lines, p.side === 'id') :
          (project.meta || {}).controller === 'mori_cl200' ? cl200ThreadLines(res.lines) :
          ctrl.id === 'okuma' ? okumaThreadLines(res.lines) :
          ctrl.id === 'siemens' ? siemensThreadLines(res.lines) : res.lines).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        (res.warns || []).forEach((text) => snap.alerts.push({ level: 'warn', text }));
        // Dış diş: anma çapı konturla uyuşmalı (yalnız silindirik diş)
        const poly = sim.odResolved && sim.odResolved.polyline, major = M.parseNum(p.majorD, 0), zEnd = M.parseNum(p.zEnd, 0);
        if (p.side !== 'id' && (!p.shape || p.shape === 'dd') && poly && major > 0 && zEnd < 0) {
          let dia = 0;
          for (let z = zEnd + 0.05; z < -0.05; z += 0.25) {
            for (let n = 1; n < poly.length; n++) {
              const [z0, r0] = poly[n - 1], [z1, r1] = poly[n];
              if (z0 !== z1 && z >= Math.min(z0, z1) && z <= Math.max(z0, z1)) dia = Math.max(dia, 2 * (r0 + ((r1 - r0) * (z - z0)) / (z1 - z0)));
            }
          }
          const pitch = PC.ThreadCycles.threadInfo(p.std, p.specName) || {};
          const P = M.parseNum(p.customPitch, 0) || pitch.P || 1.5;
          if (dia > major + 0.1) checks = [...checks, [false, `Kontur çapı Ø${M.fmtHuman(dia)} diş anma çapı Ø${M.fmtHuman(major)} değerinden büyük: takım malzemeye dalar.`]];
          else if (dia > 0 && dia < major - 0.6 * P) checks = [...checks, [false, `Kontur çapı Ø${M.fmtHuman(dia)} diş anma çapı Ø${M.fmtHuman(major)} için küçük: diş oluşmaz.`]];
        }
        summary = res.summary;
      } else if (op.type === 'drill' || op.type === 'tap') {
        const isTap = op.type === 'tap';
        const needsC = (p.dir || 'face') !== 'face' || Math.abs(M.parseNum(p.pcd, 0)) > 1e-6;
        res = PC.LiveTools.calcDrillTap({
          ...p,
          rigidM: p.rigidM !== undefined ? p.rigidM : ctrl.rigidM
        }, isTap);
        if (ctrl.id === 'okuma' && !res.error) res.lines = okumaDrillTapLines(res, p, isTap);
        if (ctrl.id === 'haas' && !res.error && res.lines.length) {
          if (p.dir === 'rad') {
            res.lines = [];
            res.error = 'Haas radyal delik/kılavuz postu doğrulanmadı, NC üretilmedi.';
          } else {
            res.pitchOut = M.parseNum(p.pitch, 0) || PC.Threads.getThreadSpec(p.std || 'M', p.name || 'M8').P;
            res.lines = haasDrillTapLines(res, p, isTap, needsC);
          }
        }
        emitTool(tool.slot);
        if (needsC) fillTpl(ctrl.liveOn, {}).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        if (ctrl.model === 'ctx310' && res.lines.length) {
          ctxDrillLines(res, p, isTap, needsC).forEach(l => lines.push(l));
          fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
        } else if (ctrl.id === 'okuma' && res.lines.length) {
          fillTpl(needsC ? ctrl.tLiveSpeed : ctrl.tRpm, { RPM: res.rpm }).forEach(l => lines.push(l));
          res.lines.forEach(l => lines.push(l));
          fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
        } else if (ctrl.id === 'haas' && res.lines.length) {
          res.lines.forEach(l => lines.push(l));
          fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
        } else if (res.lines.length) {
          // devir: canlı takımda profil şablonu, merkezde ana fener mili (G97 ile G96 iptal)
          res.lines.forEach(l => {
            const m = /^(?:G97 )?S(\d+)/.exec(l);
            if (!m || (isTap && p.hand === 'L')) return lines.push(l);
            fillTpl(needsC ? ctrl.tLiveSpeed : ctrl.tRpm, { RPM: +m[1] }).forEach(x => lines.push(x));
            if (isTap) lines.push(l);
          });
          if (needsC) fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
          else lines.push('M05');
        } else if (res.error) {
          lines.push(ctrl.comment(`HATA: ${res.error}`));
        }
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        if (needsC) fillTpl(ctrl.liveOff, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
        opMoves = res.moves || [];
        checks = (res.checks || []).slice();
        if (ctrl.id === 'okuma' && needsC && (!ctrl.liveOn || !ctrl.liveOff)) checks.push([false, 'Okuma canlı takım / C ekseni açma ve kapama kodlarını özel post profilinde tanımlayın.']);
        summary = res.summary || res.error || '';
        if (!res.lines.length && res.error) checks.push([false, res.error]);
      } else if (op.type === 'polygon' || op.type === 'flats') {
        const isPoly = op.type === 'polygon';
        res = isPoly
          ? PC.LiveTools.calcPolygon({ ...p, mach: ctrl.id, on: ctrl.polarOn, pl: ctrl.polarPlane, off: ctrl.polarOff })
          : PC.LiveTools.calcFlats({ ...p, fm: ctrl.id, on: ctrl.polarOn, pl: ctrl.polarPlane, off: ctrl.polarOff });
        if (ctrl.id === 'okuma' && !res.error) res.lines = okumaPolarLines(res.lines, ctrl);
        if (ctrl.model === 'ctx310' && !res.error) res.lines = ctxPolarLines(res.lines, ctrl);
        emitTool(tool.slot);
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
        if (ctrl.id === 'okuma' && (!ctrl.liveOn || !ctrl.liveOff)) checks.push([false, 'Okuma canlı takım / C ekseni açma ve kapama kodlarını özel post profilinde tanımlayın.']);
        summary = res.summary || res.error || '';
        if (!res.lines.length && res.error) checks.push([false, res.error]);
      } else if (op.type === 'relief') {
        res = PC.Relief.generate(op, project, tool);
        emitTool(tool.slot);
        formatSpindleSpeed(ctrl, M.parseNum(p.vc, 120), maxRpm).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        res.lines.forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary;
      } else if (op.type === 'turn_tap') {
        // Hızlı Araçlar ile aynı çekirdek; ana fener mili, X0
        let r = PC.ThreadCycles.calcTurnTap({ ...p, X: 0, fmode: p.fmode || 'G99' });
        checks = r.error ? [[false, r.error]] : r.checks;
        summary = r.error || r.info[0];
        opMoves = [];
        if (!r.error) {
          emitTool(tool.slot);
          if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
          if (ctrl.id === 'siemens') {
            const M = PC.Math, ti = PC.ThreadCycles.threadInfo(p.std, p.name);
            const spin = r.lines.find(l => /^G97 S/.test(l)) || '';
            const rpm = Number((/S(\d+)/.exec(spin) || [0, 0])[1]);
            const zs = M.parseNum(p.z0, 0) + M.parseNum(p.cs, 5);
            const zb = M.parseNum(p.z0, 0) - M.parseNum(p.dep, 15);
            const forward = ctrl.model === 'ctx310' ? 'M04' : 'M03';
            const reverse = ctrl.model === 'ctx310' ? 'M03' : 'M04';
            const left = p.hand === 'L', f = M.fmtCNC(rpm * ti.P);
            lines.push('G97 S' + rpm + ' G94 ' + (left ? reverse : forward),
              'G00 X0. Z' + M.fmtCNC(zs), 'G01 Z' + M.fmtCNC(zb) + ' F' + f,
              left ? forward : reverse, 'G01 Z' + M.fmtCNC(zs) + ' F' + f, 'M05', 'G95');
          } else if (ctrl.id === 'okuma') {
            const ti = PC.ThreadCycles.threadInfo(p.std, p.name);
            const spin = r.lines.find(l => /^G97 S/.test(l));
            if (spin) lines.push(spin);
            lines.push('G95', 'G00 X0. Z' + M.fmtCNC(M.parseNum(p.z0, 0) + M.parseNum(p.cs, 5)));
            lines.push((p.hand === 'L' ? 'G78' : 'G77') + ' X0. Z' + M.fmtCNC(M.parseNum(p.z0, 0) - M.parseNum(p.dep, 15)) + ' F' + M.fmtCNC(ti.P));
          } else r.lines.forEach(l => lines.push(l));
          if (p.fmode === 'G98') lines.push('G99'); // sonraki operasyonlar mm/dev çalışır
          if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
          fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
          fillTpl(ctrl.tOptStop, {}).forEach(l => lines.push(l));
          const z0 = M.parseNum(p.z0, 0), zs = z0 + M.parseNum(p.cs, 5), zb = z0 - M.parseNum(p.dep, 15);
          const f = PC.ThreadCycles.threadInfo(p.std, p.name).P;
          opMoves = [{ type: 'rapid', z: zs, r: 0 }, { type: 'feed', z: zb, r: 0, f, cut: true }, { type: 'feed', z: zs, r: 0, f }];
        }
      } else if (op.type === 'partoff') {
        res = PC.Turning.generatePartOff(op, project, snap.before, tool);
        emitTool(tool.slot);
        formatSpindleSpeed(ctrl, M.parseNum(p.vc, mat.groove.vc), maxRpm).forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOn, { COOLANT: coolant }).forEach(l => lines.push(l));
        res.lines.forEach(l => lines.push(l));
        if (coolant !== 'NONE') fillTpl(ctrl.tCoolOff, { COOLANT: coolant }).forEach(l => lines.push(l));
        fillTpl(ctrl.home, {}).forEach(l => lines.push(l));
        opMoves = res.moves;
        checks = res.checks;
        summary = res.summary;
      }

      // Doğrulanmamış döner takım çıktısı NC vermez
      const liveOp = ['polygon', 'flats'].includes(op.type) || (['drill', 'tap'].includes(op.type) &&
        ((p.dir || 'face') !== 'face' || Math.abs(M.parseNum(p.pcd, 0)) > 1e-6));
      if (ctrl.turnOnly && liveOp) checks.push([false, 'Bu profil 2 eksen torna: döner takım işlemi yok.']);
      if (ctrl.id === 'haas' && ['polygon', 'flats'].includes(op.type)) {
        checks.push([false, 'Haas G112 X-Y biçimi henüz uyarlanmadı, NC üretilmedi.']);
      }
      if (ctrl.model === 'nl2000' && p.spindle === 'sub' && op.type !== 'machine') {
        const live = ['polygon', 'flats'].includes(op.type) ||
          (['drill', 'tap'].includes(op.type) &&
            ((p.dir || 'face') !== 'face' || Math.abs(M.parseNum(p.pcd, 0)) > 1e-6));
        const part = lines.splice(lineStart + 1);
        nlSubLines(part, live).forEach(l => lines.push(l));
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

    if (ctrl.id === 'okuma' && M.parseNum(meta.barCount, 1) > 1 && opResults.length) {
      opResults[opResults.length - 1].checks.push([false, 'Okuma çubuk tekrar programı için makineye özel alt program ve çubuk sürme tanımı gerekiyor.']);
    }
    const bodyEnd = lines.length;

    // Footer
    fillTpl(ctrl.footer, {}).forEach(l => lines.push(l));
    fillTpl(ctrl.tSpinStop, {}).forEach(l => lines.push(l));
    fillTpl(ctrl.tEnd, {}).forEach(l => lines.push(l));
    if (!['siemens', 'okuma'].includes(ctrl.id)) lines.push('%');

    // Çubuktan çoklu parça: gövde alt programa taşınır, ana program M98 ile tekrarlar
    const bar = wrapBar(lines, { meta, ctrl, project, opResults, simOps, bodyEnd });

    // Kısa G-kod (Siemens hariç): satır sayısı değiştiği için operasyon aralıkları da taşınır
    if (ctrl.id === 'okuma' || ctrl.model === 'ctx310') {
      for (let i = 0; i < lines.length; i++) lines[i] = lines[i].replace(/\bG98\b/g, 'G94').replace(/\bG99\b/g, 'G95');
    }
    let out = lines;
    if (meta.compact !== false && !['siemens', 'okuma'].includes(ctrl.id)) {
      const c = PC.Compact.compact(lines);
      out = c.lines;
      [...opResults, ...simOps].forEach((o) => {
        if (o.lineStart === undefined) return;
        o.lineStart = c.map[Math.min(o.lineStart, c.map.length - 1)] ?? out.length - 1;
        o.lineEnd = Math.max(o.lineStart, c.map[Math.min(o.lineEnd, c.map.length - 1)] ?? out.length - 1);
      });
    }

    return {
      code: out.join('\n'),
      lines: out,
      sim,
      opResults,
      simOps,
      bar,
      totalSec: bar ? totalSec * bar.count : totalSec
    };
  }

  function wrapBar(lines, x) {
    const { meta, ctrl, project, opResults, simOps, bodyEnd } = x;
    const M = PC.Math;
    const count = Math.min(999, Math.floor(M.parseNum(meta.barCount, 1)));
    const ops = simOps.filter((o) => o.lineStart !== undefined);
    if (!(count > 1) || ctrl.id === 'siemens' || ctrl.id === 'okuma' || !ops.length) return null;
    const start = Math.min(...opResults.map((o) => o.lineStart));
    const sub = Math.min(9999, Math.max(1, Math.floor(M.parseNum(meta.barSub, 8000))));
    const lform = (meta.barFmt || (ctrl.id === 'mitsubishi' ? 'l' : 'p')) === 'l';
    const pad = (v) => String(v).padStart(4, '0');
    const call = lform ? `M98 P${sub} L${count}` : `M98 P${count}${pad(sub)}`;
    const clean = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9 .]/g, '').trim();
    const st = project.stock || {};
    const faceZ = Math.max(0, M.parseNum(st.faceAllow, 0));
    const stopZ = M.parseNum(meta.barStopZ, faceZ);
    const tool = Math.max(1, Math.floor(M.parseNum(meta.barStopTool, 9)));
    const open = clean(meta.barOpen) || 'M00', close = clean(meta.barClose);
    const part = (project.operations || []).find((o) => o.type === 'partoff' && o.enabled !== false);
    const each = part ? Math.abs(M.parseNum(part.params.partZ, 0)) + M.parseNum(part.params.bladeW, 3) + faceZ : 0;
    const stop = [
      '(CUBUK DAYAMA)',
      ...fillTpl(ctrl.home, {}),
      ...fillTpl(ctrl.tSpinStop, {}),
      ...fillTpl(ctrl.tTool, { T: 'T' + String(tool).padStart(2, '0') + String(tool).padStart(2, '0') }),
      `G00 X0. Z${M.fmtCNC(stopZ + 30)}`,
      `G01 Z${M.fmtCNC(stopZ)} F2000 G98`,
      open + ' (AYNA AC CUBUGU DAYA)',
      'G04 X1.0',
      ...(close ? [close + ' (AYNA KAPAT)', 'G04 X0.5'] : []),
      `G00 Z${M.fmtCNC(stopZ + 30)}`,
      'G99',
      ...fillTpl(ctrl.home, {})
    ];
    // dayama beslemesi mm/dk: G98 hareketten önce ayrı satırda
    const i = stop.findIndex((l) => / G98$/.test(l));
    stop.splice(i, 1, 'G98', stop[i].replace(/ G98$/, ''));
    const body = lines.slice(start, bodyEnd);
    const tail = lines.slice(bodyEnd).filter((l) => l !== '%');
    const info = `(CUBUKTAN ${count} PARCA${each ? ', PARCA BASI ' + Math.round(each * 10) / 10 + ' MM, TOPLAM ' + Math.round(each * count) + ' MM + AYNA PAYI' : ''})`;
    // parça kesme yoksa veya sonda değilse çubuk ilerletilemez: programın başında uyarılır
    const enabled = (project.operations || []).filter((o) => o.enabled !== false);
    const warn = !part ? ['(UYARI: PARCA KESME OPERASYONU YOK)']
      : (enabled[enabled.length - 1] !== part ? ['(UYARI: PARCA KESME SON OPERASYON DEGIL)'] : []);
    const head = lines.slice(0, start).concat([...warn, info, call, ...tail, '', `O${pad(sub)} (PARCA)`], stop);
    const shift = head.length - start;
    [...opResults, ...simOps].forEach((o) => {
      if (o.lineStart === undefined) return;
      o.lineStart += shift;
      o.lineEnd += shift;
    });
    const out = head.concat(body, ['M99', '%']);
    lines.length = 0;
    out.forEach((l) => lines.push(l));
    return { count, call, sub, each, hasPartoff: !!part };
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

