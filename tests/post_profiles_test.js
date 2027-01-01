'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.resolve(__dirname, '..');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
const modules = [
  'src/core/math.js', 'src/core/materials.js', 'src/core/threads.js', 'src/core/state.js',
  'src/cam/contour.js', 'src/cam/stock_sim.js', 'src/cam/relief.js', 'src/cam/compact.js',
  'src/cam/chip_thread.js', 'src/cam/turning.js', 'src/cam/live_tools.js',
  'src/cam/thread_cycles.js', 'src/cam/post.js'
];
for (const file of modules) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx, { filename: file });
const PC = ctx.PocketCAM;
for (const family of ['okuma', 'haas']) {
  const project = PC.State.createDefaultPreset();
  project.meta.controller = family;
  project.meta.barCount = 1;
  project.operations = project.operations.filter(o => ['face', 'od_turn', 'id_turn'].includes(o.type));
  if (family === 'okuma') {
    project.tools.forEach(t => { t.slot = t.slot + '00'; });
  }
  const result = PC.Post.compileProgram(project);
  assert(result.code.includes(family === 'okuma' ? 'G95' : 'G99'));
  assert(!/^\s*(?:N\d+\s+)?G(?:70|71|76)\b/m.test(result.code));
  assert(result.code.includes('DENEYSEL PROFIL'));
  const bad = PC.State.createDefaultPreset();
  bad.meta.controller = family;
  bad.operations.push({ id: 'unsupported', type: 'thread', enabled: true, toolId: bad.tools[0].id });
  const blocked = PC.Post.compileProgram(bad);
  assert.strictEqual(blocked.code, '');
  assert(blocked.opResults.some(r => r.checks.some(c => !c[0])));
}
const invalid = PC.State.createDefaultPreset();
invalid.meta.controller = 'okuma';
invalid.operations = invalid.operations.filter(o => o.type === 'face');
assert.strictEqual(PC.Post.compileProgram(invalid).code, '');
for (const id of ['okuma_lb25', 'mori_cl200', 'mori_nl2000', 'fanuc_0t', 'siemens_ctx']) {
  assert(PC.Post.getAllControllers().some(c => c.id === id));
  const p = PC.State.createDefaultPreset();
  p.meta.controller = id;
  p.meta.barCount = 1;
  p.operations = p.operations.filter(o => ['face', 'od_turn', 'id_turn'].includes(o.type));
  if (id === 'okuma_lb25') p.tools.forEach(t => { t.slot += '00'; });
  const result = PC.Post.compileProgram(p);
  assert(result.code.includes('DENEYSEL PROFIL'), id);
  assert(!/^\s*(?:N\d+\s+)?G(?:70|71|76)\b/m.test(result.code), id);
  p.operations.push({ id: 'bad', type: 'thread', enabled: true, toolId: p.tools[0].id });
  assert.strictEqual(PC.Post.compileProgram(p).code, '', id);
}
console.log('Okuma / Haas deneysel profil testleri geçti.');

