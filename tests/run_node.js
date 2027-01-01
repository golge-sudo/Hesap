// Node (DOM'suz) test çalıştırıcı: birim testleri + G-kod altın kopya karşılaştırması.
//   node tests/run_node.js            -> çalıştır
//   node tests/run_node.js --update   -> altın kopyayı BİLEREK yenile (G-kod değişikliği onaylandıysa)
'use strict';
require('./thread_fix_tests.js');
require('./groove_tests.js');
require('./post_profiles_test.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const MODULES = [
  'src/core/math.js', 'src/core/materials.js', 'src/core/threads.js', 'src/core/state.js',
  'src/cam/contour.js', 'src/cam/stock_sim.js', 'src/cam/relief.js', 'src/cam/compact.js', 'src/cam/chip_thread.js', 'src/cam/turning.js', 'src/cam/live_tools.js', 'src/cam/thread_cycles.js',
  'src/cam/post.js', 'src/sim/toolpath.js', 'src/sim/view2d.js', 'src/sim/view3d.js', 'src/sim/view3d_gl.js',
  'tests/macro_sim.js', 'tests/cam_tests.js'
];
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of MODULES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
const PC = ctx.PocketCAM;

let failed = 0;

// 1) Birim testleri (canvas testleri DOM olmadığı için atlanır)
const unit = PC.Tests.runAllTests();
console.log(`Birim testleri: ${unit.passed}/${unit.total} geçti`);
unit.failed.forEach((r) => { failed++; console.log('  BAŞARISIZ:', r.msg); });

// 2) G-kod altın kopya: 3 proje x 5 kontrolcü
const GOLDEN = path.join(__dirname, 'golden', 'post_golden.json');
const makers = ['createDefaultPreset', 'createBushingPreset', 'createBlankProject'];
const ctrls = ['mori', 'fanuc', 'siemens', 'mitsubishi', 'doosan'];
const current = {};
for (const m of makers) for (const c of ctrls) {
  const p = PC.State[m](); p.meta.controller = c;
  current[`${m}:${c}`] = PC.Post.compileProgram(p).code;
}
if (process.argv.includes('--update')) {
  fs.writeFileSync(GOLDEN, JSON.stringify(current, null, 1), 'utf8');
  console.log('Altın kopya yenilendi:', Object.keys(current).length, 'kombinasyon');
  process.exit(failed ? 1 : 0);
}
const gold = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
let same = 0;
for (const k of Object.keys(gold)) {
  if (current[k] === gold[k]) { same++; continue; }
  failed++;
  const a = gold[k].split('\n'), b = (current[k] || '').split('\n');
  let i = 0; while (a[i] === b[i]) i++;
  console.log(`  G-KOD FARKI ${k}, satır ${i + 1}:\n    beklenen: ${a[i]}\n    üretilen: ${b[i]}`);
}
console.log(`G-kod altın kopya: ${same}/${Object.keys(gold).length} aynı`);
process.exit(failed ? 1 : 0);

