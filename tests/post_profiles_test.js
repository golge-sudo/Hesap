'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of [
  'src/core/math.js', 'src/core/materials.js', 'src/core/threads.js', 'src/core/state.js',
  'src/cam/contour.js', 'src/cam/stock_sim.js', 'src/cam/relief.js', 'src/cam/compact.js',
  'src/cam/chip_thread.js', 'src/cam/turning.js', 'src/cam/live_tools.js',
  'src/cam/thread_cycles.js', 'src/cam/machine_events.js', 'src/cam/post.js'
]) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const PC = ctx.PocketCAM;
const p = PC.State.createDefaultPreset();
p.meta.controller = 'okuma';
p.meta.barCount = 1;
p.operations = p.operations.filter(o => o.type !== 'polygon');
const result = PC.Post.compileProgram(p);
assert(/\bG95\b/.test(result.code));
assert(/\bG33 X/.test(result.code));
assert(!/^\s*G(?:70|71|75|76|92)\b/m.test(result.code));
for (const [type, extra] of [
  ['drill', { D: 12, fz: 0.1, ta: 118, qq: 2 }],
  ['tap', { std: 'M', name: 'M10' }]
]) {
  const q = PC.State.createDefaultPreset();
  q.meta.controller = 'okuma';
  q.operations = [{ id: 'test', type, name: type, enabled: true, toolId: 't1',
    params: { dir: 'face', n: 1, pcd: 0, z0: 0, cs: 5, rc: 1, dep: 12,
      vc: 80, nx: 2500, ...extra } }];
  const code = PC.Post.compileProgram(q).code;
  assert(type === 'tap' ? /\bG77\b/.test(code) : /\bG01 Z/.test(code), type);
  assert(!/\bG8[34]\b/.test(code), type);
}
// Exercise live-tool geometry with a test-only machine configuration.
const tpl = PC.Post.DEFAULT_TEMPLATES.okuma;
const oldOn = tpl.liveOn, oldOff = tpl.liveOff;
tpl.liveOn = '(TEST LIVE ON)';
tpl.liveOff = '(TEST LIVE OFF)';
const live = PC.State.createDefaultPreset();
live.meta.controller = 'okuma';
const liveResult = PC.Post.compileProgram(live);
assert(/\bG137 C/.test(liveResult.code));
assert(/\bY-?[\d.]+/.test(liveResult.code));
assert(/\bG136\b/.test(liveResult.code));
assert(!/^\s*G112\b/m.test(liveResult.code));
tpl.liveOn = oldOn;
tpl.liveOff = oldOff;
const unconfigured = PC.Post.compileProgram(live);
assert(unconfigured.opResults.some(o => o.checks.some(c => !c[0])));
for (const id of ['haas', 'okuma_lb25', 'mori_cl200', 'mori_nl2000', 'fanuc_0t', 'siemens_ctx']) {
  const q = PC.State.createDefaultPreset();
  q.meta.controller = id;
  const r = PC.Post.compileProgram(q);
  assert(r.code.length > 0, id);
  if (id === 'haas') assert(/^\s*G112\b/m.test(r.code));
  if (id === 'siemens_ctx') assert(/^\s*G351\b/m.test(r.code));
  assert(!r.opResults.some(o => o.summary && o.summary.includes('Desteklenmeyen işlem')), id);
}
console.log('Okuma ve model post testleri geçti.');

const ctxProject = PC.State.createDefaultPreset();
ctxProject.meta.controller = 'siemens_ctx';
const ctxCode = PC.Post.compileProgram(ctxProject).code;
assert(/\bG152 C/.test(ctxCode), 'CTX C indeksleme');
assert(/\bG10[01]\b.*\bXK/.test(ctxCode), 'CTX Kartezyen hareket');
assert(/\bYK-?[\d.]+/.test(ctxCode), 'CTX Kartezyen ikinci eksen');
assert(!/\bTRANSMIT\b/.test(ctxCode), 'CTX XZC postu');
assert(/\bM41\b/.test(ctxCode) && /\bM42\b/.test(ctxCode));
assert(/\bG351\b.*\bF[\d.]+.*\bU-999/.test(ctxCode), 'CTX diş çevrimi');
for (const [type, extra] of [
  ['drill', { D: 12, fz: 0.1, ta: 118, qq: 2 }],
  ['tap', { std: 'M', name: 'M10' }]
]) {
  const q = PC.State.createDefaultPreset();
  q.meta.controller = 'siemens_ctx';
  q.operations = [{ id: 'ctx-test', type, name: type, enabled: true, toolId: 't1',
    params: { dir: 'face', n: 2, pcd: 30, a0: 0, z0: 0, cs: 5, rc: 1,
      dep: 12, vc: 80, nx: 2500, ...extra } }];
  const code = PC.Post.compileProgram(q).code;
  assert(/\bG152 C/.test(code) && /\bG01 X/.test(code), 'CTX ' + type);
  assert(!/\bG8[3478]\b/.test(code), 'CTX ' + type + ' çevrimi');
}
for (const id of ['haas_st30', 'okuma_vtm120yb', 'mori_nl2000', 'fanuc_0t']) {
  const q = PC.State.createDefaultPreset();
  q.meta.controller = id;
  const code = PC.Post.compileProgram(q).code;
  assert(code.length > 0, id);
  if (id === 'haas_st30') assert(/\bM31\b/.test(code) && /\bM23\b/.test(code));
  if (id === 'okuma_vtm120yb') assert(/\bM121\b/.test(code) && /\bG12\.1\b/.test(code));
  if (id === 'mori_nl2000') assert(/\bM45\b/.test(code) && /\bM68\b/.test(code));
  if (id === 'fanuc_0t') assert(/\bG28 U0\./.test(code));
}
console.log('Kaynak modele özgü post testleri geçti.');

const machine = PC.MachineEvents.compile({ events: [
  { op: 'action', name: 'sub.select' },
  { op: 'action', name: 'sub.mill' },
  { op: 'speed', spindle: 'sub', rpm: 900, direction: 'ccw' },
  { op: 'move', mode: 'rapid', axes: { X: 40, Z: 5, C: 90, B: 30 } },
  { op: 'move', mode: 'feed', axes: { X: 38, Z: -10, C: 95 }, feedMode: 'rev', feed: 0.2 },
  { op: 'action', name: 'sync.phase' },
  { op: 'action', name: 'sync.off' }
] }, 'nl2000');
assert(machine.lines.includes('M304') && machine.lines.includes('M245'));
assert(machine.lines.includes('G97 S900. M204'));
assert(machine.lines.some(l => /G01 G95 X38\.? Z-10\.? C95\.? F0\.2/.test(l)));
assert(machine.lines.includes('M34') && machine.lines.includes('M36'));
assert.strictEqual(machine.moves.length, 2);
const bad = PC.MachineEvents.compile({ events: [
  { op: 'action', name: 'main.select' }, { op: 'action', name: 'unknown' }
] }, 'nl2000');
assert.strictEqual(bad.lines.length, 0);
assert(!bad.checks[0][0]);
assert(PC.MachineEvents.compile({ codes: { 'b.clamp': 'M74' }, events: [
  { op: 'action', name: 'b.clamp' }
] }, 'custom').lines.includes('M74'));
const sub = PC.State.createDefaultPreset();
sub.meta.controller = 'mori_nl2000';
sub.operations = sub.operations.slice(0, 1);
sub.operations[0].params.spindle = 'sub';
const subCode = PC.Post.compileProgram(sub).code;
assert(/\bM304\b/.test(subCode) && /\bM203\b/.test(subCode) && /\bM303\b/.test(subCode));
const machineProject = PC.State.createDefaultPreset();
machineProject.meta.controller = 'mori_nl2000';
const op = PC.State.createOperationTemplate('machine', machineProject);
op.params.events = JSON.stringify({ events: [{ op: 'action', name: 'sync.phase' }] });
machineProject.operations = [op];
assert(/\bM34\b/.test(PC.Post.compileProgram(machineProject).code));
for (const [id, expected] of [['okuma_lb25', /\bG71\b.*\bM32 M75 M22/],
  ['mori_cl200', /\bG76 P01\d{4}\b/]]) {
  const q = PC.State.createDefaultPreset();
  q.meta.controller = id;
  assert(expected.test(PC.Post.compileProgram(q).code), id + ' kaynak diş çevrimi');
}
const ctxTap = PC.State.createDefaultPreset();
ctxTap.meta.controller = 'siemens_ctx';
const tapOp = PC.State.createOperationTemplate('turn_tap', ctxTap);
ctxTap.operations = [tapOp];
const tapCode = PC.Post.compileProgram(ctxTap).code;
assert(/G94 M04/.test(tapCode) && /\bG01 Z/.test(tapCode) && /\bM03\b/.test(tapCode));
assert(!/\bG84\b/.test(tapCode));


// Haas, Okuma dişi ve 2 eksen profilleri
const run = (id, type, extra) => {
  const q = PC.State.createDefaultPreset();
  q.meta.controller = id;
  const o = PC.State.createOperationTemplate(type, q);
  Object.assign(o.params, extra || {});
  q.operations = [o];
  return PC.Post.compileProgram(q);
};
const face = { dir: 'face', n: 4, pcd: 33, z0: 0, cs: 5, rc: 2 };
const hd = run('haas_st30', 'drill', { ...face, qq: 4 }).code;
assert(/P\d+ M133/.test(hd) && /G83 .*R5\./.test(hd) && /Q4\./.test(hd), hd);
const ht = run('haas_st30', 'tap', { ...face, std: 'M', name: 'M6' }).code;
assert(/G95 .*R5\..*F1\./.test(ht) && !/M29|G84/.test(ht), ht);
assert(/H3\.68/.test(run('okuma_lb25', 'thread').code), 'LB25 H çap');
for (const [id, t] of [['haas', 'polygon'], ['haas_sl20', 'polygon'], ['fanuc_2x', 'polygon']])
  assert(run(id, t).opResults[0].checks.some(c => !c[0]), id);
assert(!run('haas_sl20', 'face').opResults[0].checks.some(c => !c[0]));
console.log('Haas / LB25 / 2 eksen testleri geçti.');
