// Kanal–omuz çakışma testleri
const assert = require('assert');
['core/math', 'cam/contour', 'cam/turning'].forEach((f) => require('../src/' + f));
const PC = globalThis.PocketCAM;
const seg = (x, z) => ({ type: 'line', mode: 'xz', x, z, cornerType: 'none', cornerVal: 0 });
const project = { meta: { controller: 'fanuc' }, contours: { od: { startX: 0, startZ: 0, segments: [seg(24, 0), seg(24, -22), seg(36, -22), seg(36, -40)] } } };
const run = (p) => PC.Turning.generateGroove({ params: { side: 'od', zStart: -19, width: 3, bottomD: 20.5, topD: 24, chamfer: 0.3, ...p } }, project, { currentODMax: 36 }, { bladeW: 3 });

const onShoulder = run({});
assert(onShoulder.lines.length && !/Z-22\.6/.test(onShoulder.lines.join('\n')), 'omuz tarafında pah pasosu üretilmemeli');
assert(/Z-18\.4/.test(onShoulder.lines.join('\n')), 'açık taraftaki pah kalmalı');
assert(onShoulder.warns.length === 1);
const into = run({ zStart: -21 });
assert(into.lines.length === 0 && into.checks.some((c) => !c[0]), 'omuza giren kanal üretilmemeli');
const free = run({ zStart: -10 });
assert(free.warns.length === 0 && free.checks.every((c) => c[0]));
console.log('Kanal–omuz çakışma testleri geçti');
