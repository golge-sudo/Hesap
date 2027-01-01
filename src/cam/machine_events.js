(function (root) {
  'use strict';
  const PC = root.PocketCAM = root.PocketCAM || {};

  // Machine functions declared in the supplied SolidCAM model posts.
  const MODEL_CODES = {
    nl2000: {
      'main.select': 'M303', 'sub.select': 'M304',
      'main.turn': 'M46', 'sub.turn': 'M246',
      'main.mill': 'M45', 'sub.mill': 'M245',
      'main.clamp': 'M68', 'main.unclamp': 'M69',
      'sub.clamp': 'M268', 'sub.unclamp': 'M269',
      'main.orient': 'M19', 'main.orientOff': 'M18',
      'sub.orient': 'M219', 'sub.orientOff': 'M118',
      'main.chuckOpen': 'M11', 'main.chuckClose': 'M10',
      'sub.chuckOpen': 'M211', 'sub.chuckClose': 'M210',
      'sync.forward': 'M35', 'sync.reverse': 'M204',
      'sync.off': 'M36', 'sync.phase': 'M34',
      'main.cw': 'M03', 'main.ccw': 'M04', 'sub.cw': 'M203', 'sub.ccw': 'M204',
      'live.cw': 'M13', 'live.ccw': 'M14',
      'main.stop': 'M5', 'sub.stop': 'M5'
    },
    vtm120yb: {
      'main.turn': 'M120', 'main.mill': 'M121',
      'main.clamp': 'M68', 'main.unclamp': 'M69',
      'main.orient': 'M19', 'main.orientOff': 'M18',
      'main.chuckOpen': 'M11', 'main.chuckClose': 'M10',
      'b.clamp': 'M74', 'b.unclamp': 'M75',
      'main.cw': 'M03', 'main.ccw': 'M04', 'live.cw': 'M13', 'live.ccw': 'M14',
      'main.stop': 'M5'
    },
    ctx310: {
      'main.mill': 'M41\nM14', 'main.turn': 'M15\nM42',
      'main.stop': 'M5'
    }
  };

  function compile(document, model) {
    const M = PC.Math;
    let spec;
    try { spec = typeof document === 'string' ? JSON.parse(document) : document; }
    catch (e) { return { lines: [], moves: [], checks: [[false, 'Makine olayları JSON biçiminde okunamadı.']] }; }
    if (Array.isArray(spec)) spec = { events: spec };
    const events = spec && spec.events;
    if (!Array.isArray(events)) return { lines: [], moves: [], checks: [[false, 'events dizisi gerekli.']] };
    const codes = { ...(MODEL_CODES[model] || {}), ...(spec.codes || {}) };
    const lines = [], moves = [], pos = {};
    let distanceMode = null;
    const number = (v, label) => {
      if (v === '' || v === null || v === undefined || !Number.isFinite(Number(v))) throw Error(label + ' sayısal olmalı.');
      return Number(v);
    };
    const fmt = v => M.fmtCNC(v);
    const add = v => String(v).split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach(s => lines.push(s));
    try {
      events.forEach((e, index) => {
        if (!e || typeof e !== 'object') throw Error('Olay nesne olmalı.');
        switch (e.op) {
          case 'action': {
            const code = codes[e.name];
            if (typeof code !== 'string' || !code.trim()) throw Error('Tanımsız makine işlevi: ' + e.name);
            add(code);
            break;
          }
          case 'code':
            if (typeof e.lines !== 'string') throw Error('lines metin olmalı.');
            add(e.lines);
            break;
          case 'tool':
            if (!/^T\d+$/i.test(String(e.slot))) throw Error('Takım T ile başlamalı.');
            add(String(e.slot).toUpperCase());
            break;
          case 'dwell': {
            const sec = number(e.seconds, 'Bekleme süresi');
            if (sec < 0) throw Error('Bekleme süresi negatif olamaz.');
            add('G04 ' + (e.unit === 'ms' ? 'P' + fmt(sec * 1000) : 'X' + fmt(sec)));
            break;
          }
          case 'speed': {
            const rpm = number(e.rpm, 'Devir');
            if (rpm <= 0) throw Error('Devir pozitif olmalı.');
            const name = e.spindle || 'main';
            const code = codes[name + '.' + (e.direction || 'cw')];
            if (typeof code !== 'string') throw Error('Mil yön kodu tanımlı değil: ' + name);
            add('G97 S' + fmt(rpm) + ' ' + code);
            break;
          }
          case 'move': {
            const modes = { rapid: 'G00', feed: 'G01', cw: 'G02', ccw: 'G03' };
            const mode = modes[e.mode];
            if (!mode) throw Error('Hareket türü tanımsız.');
            const axes = e.axes || {};
            const words = [];
            const incremental = e.distance === 'incremental';
            if (e.distance && !['absolute', 'incremental'].includes(e.distance)) throw Error('Mesafe modu geçersiz.');
            const nextDistance = incremental ? 'incremental' : 'absolute';
            if (nextDistance !== distanceMode) {
              words.push(incremental ? 'G91' : 'G90');
              distanceMode = nextDistance;
            }
            if (e.plane) {
              const plane = { xy: 'G17', xz: 'G18', yz: 'G19' }[e.plane];
              if (!plane) throw Error('Düzlem xy, xz veya yz olmalı.');
              words.push(plane);
            }
            for (const axis of ['X', 'Y', 'Z', 'A', 'B', 'C', 'U', 'V', 'W']) {
              if (Object.prototype.hasOwnProperty.call(axes, axis)) {
                const value = number(axes[axis], axis);
                if (e.space !== 'machine') {
                  if (!incremental) pos[axis] = value;
                  else if (pos[axis] !== undefined) pos[axis] += value;
                }
                words.push(axis + fmt(value));
              }
            }
            if (!Object.keys(axes).some(a => ['X', 'Y', 'Z', 'A', 'B', 'C', 'U', 'V', 'W'].includes(a))) throw Error('En az bir eksen gerekli.');
            if (e.space === 'machine') words.unshift('G53');
            if (e.arc) for (const a of ['I', 'J', 'K', 'R']) {
              if (e.arc[a] !== undefined) words.push(a + fmt(number(e.arc[a], a)));
            }
            if (['cw', 'ccw'].includes(e.mode) && !['I', 'J', 'K', 'R'].some(a => e.arc && e.arc[a] !== undefined)) {
              throw Error('Yay için I/J/K veya R gerekli.');
            }
            if (e.mode !== 'rapid') {
              if (e.feedMode) {
                if (!['min', 'rev'].includes(e.feedMode)) throw Error('İlerleme modu min veya rev olmalı.');
                words.unshift(e.feedMode === 'min' ? 'G94' : 'G95');
              }
              const feed = number(e.feed, 'İlerleme');
              if (feed <= 0) throw Error('İlerleme pozitif olmalı.');
              words.push('F' + fmt(feed));
            }
            add(mode + ' ' + words.join(' '));
            if (e.space !== 'machine' && pos.X !== undefined && pos.Z !== undefined) {
              moves.push({ type: e.mode === 'rapid' ? 'rapid' : 'feed', r: pos.X / 2, z: pos.Z,
                f: Number(e.feed) || 0, cut: e.cut === true, axes: { ...pos } });
            }
            break;
          }
          default: throw Error('Bilinmeyen olay: ' + e.op);
        }
      });
    } catch (e) {
      return { lines: [], moves: [], checks: [[false, e.message]] };
    }
    return { lines, moves, checks: [[true, 'Makine olayları işlendi.']], summary: events.length + ' makine olayı' };
  }
  PC.MachineEvents = { MODEL_CODES, compile };
  if (typeof module !== 'undefined' && module.exports) module.exports = PC.MachineEvents;
})(typeof window !== 'undefined' ? window : globalThis);
