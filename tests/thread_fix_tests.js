const assert = require('assert');
['core/math','core/threads','cam/chip_thread','cam/thread_cycles','cam/turning'].forEach((f) => require('../src/' + f));
const PC = globalThis.PocketCAM;
const cam = (p, c) => PC.Turning.generateThread({ params: { side: 'od', zStart: 3, zEnd: -20, method: 'g76', ...p } }, { meta: { controller: c || 'fanuc' } }).lines.join('\n');
const quick = (p) => PC.ThreadCycles.calcThreadTurn({ side: 'id', shape: 'dd', cycle: 'g92', std: 'M', name: 'M24', L: 20, rpm: 500, ang: 'auto', ...p }).lines.join('\n');
assert(/F1\.5/.test(cam({ std: 'MF', specName: 'M24x1.5', majorD: 24 })));
assert(/P\d{4}55[\s\S]*P1162/.test(cam({ std: 'G', specName: 'G1/2', majorD: 20.955, angle: 60 })));
assert(/P\d{4}30[\s\S]*P2250/.test(cam({ std: 'TR', specName: 'Tr20x4', majorD: 20 })));
assert(/HATASI/.test(cam({ std: 'NPT', specName: '1/2 NPT' })));
assert(/HATASI/.test(cam({ std: 'M', specName: 'M99' })));
assert(/G00 X19\.752 /.test(cam({ side: 'id', std: 'M', specName: 'M24' })));
assert(/G00 X19\.752 /.test(quick({})) && /DIS CEKME IC/.test(quick({})));
console.log('Diş düzeltme testleri geçti');
assert(/G76 .* R-/.test(cam({ std: 'NPT', specName: '1/2 NPT', shape: 'kd' })) || /G76 .* R/.test(cam({ std: 'NPT', specName: '1/2 NPT', shape: 'kd' })));
assert(/2\. AGIZ/.test(cam({ std: 'M', specName: 'M20', shape: 'ca', N: 2 })));
assert(/ K[\d.]+ D[\d.]+ A60/.test(cam({ std: 'M', specName: 'M20', method: 'g76a' })));
const fs = require('fs'), path = require('path'), at = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ids = [...at('index.html').matchAll(/<(?:input|select) id="(ds[A-Za-z]+)"/g)].map((m) => m[1]);
global.window = globalThis; require('../src/ui/thread_form.js'); delete global.window;
assert.deepStrictEqual(ids.filter((i) => !PC.ThreadForm.KEYS[i] && !['dsL', 'dsZ', 'dsI', 'dsh'].includes(i)), [], 'CAM formunda eksik diş alanı');
console.log('Ortak diş formu testleri geçti');
global.window = globalThis; require('../src/ui/live_form.js'); delete global.window;
const lt = at('src/ui/legacy_tools.js'), ctrlKeys = ['mach', 'on', 'pl', 'off', 'fm'];
[['calc', 'polygon'], ['calcD', 'drill'], ['calcF', 'flats']].forEach(([fn, type]) => {
  const a = lt.indexOf('PC.LiveTools.', lt.indexOf('function ' + fn + '()'));
  const keys = [...lt.slice(a, lt.indexOf('});', a)).matchAll(/(\w+): \$\('\w+'\)\.value/g)].map((m) => m[1]);
  assert.deepStrictEqual(keys.filter((k) => !ctrlKeys.includes(k) && !PC.LiveForm.MAP[type][k]), [], 'CAM formunda eksik alan: ' + type);
});
console.log('Ortak canlı takım formu testleri geçti');
global.window = globalThis; require('../src/ui/groove_form.js'); delete global.window;
require('../src/core/materials.js'); require('../src/core/state.js');
const gk = PC.GrooveForm.fields().map((f) => f[0]), pre = PC.State.createDefaultPreset();
assert.deepStrictEqual(Object.keys(PC.State.createOperationTemplate('groove', pre).params).filter((k) => !gk.includes(k)), [], 'Kanal formunda eksik alan');
console.log('Ortak kanal formu testleri geçti');
require('../src/cam/relief.js');
const gr = (p) => PC.Turning.generateGroove({ params: { zStart: -20, width: 4, bladeW: 3, bottomD: 32, topD: 40, ...p } }, { meta: { controller: 'fanuc' } }, {}, {}).lines;
assert(gr({ peck: 0 }).some((l) => /^G01 X32\./.test(l)), 'Q=0 dalma satırı');
assert(gr({ cTop: 0.3 }).includes('G00 X44. Z-22.4'), 'pah 45°');
const gi = gr({ side: 'id', bottomD: 36, topD: 30 });
assert(gi[0] === 'G00 X26. Z2.' && gi[gi.length - 1] === 'G00 Z2.', 'iç kanal giriş/çıkış');
const ri = PC.Relief.generate({ params: { rstd: 'din76', side: 'id', dia: 20, pitch: 2.5, zShoulder: -20 } }, {}, { noseR: 0.4 }).lines;
assert(ri[ri.length - 1] === 'G00 Z2.' && / Z2\.$/.test(ri[0]), 'iç boşaltma kanalı çıkış');
global.window = globalThis; require('../src/ui/turn_forms.js'); delete global.window;
['facing', 'partoff'].forEach((t) => assert.deepStrictEqual(Object.keys(PC.State.createOperationTemplate(t, pre).params).filter((k) => !PC.TurnForm.fields(t).some((f) => f[0] === k)), [], 'eksik alan: ' + t));
console.log('Kanal hata düzeltme ve tornalama formu testleri geçti');
const tt = PC.State.createOperationTemplate('turn_tap', pre).params;
assert.deepStrictEqual(Object.keys(tt).filter((k) => !PC.LiveForm.MAP.turn_tap[k]), [], 'torna kılavuzu formunda eksik alan');
assert(PC.ThreadCycles.calcTurnTap({ ...tt, X: 0 }).lines.some((l) => /^G99 G84 X0\. Z-15\./.test(l)), 'torna kılavuzu G84');
console.log('Torna kılavuzu testleri geçti');
['math', 'materials'].forEach(() => 0);
['cam/live_tools', 'cam/contour', 'cam/stock_sim', 'cam/compact', 'cam/post'].forEach((f) => require('../src/' + f));
const dp = PC.State.createDefaultPreset(); dp.meta.controller = 'fanuc';
for (const pcd of [0, 33]) {
  const o = PC.State.createOperationTemplate('drill', dp); Object.assign(o.params, { pcd, dir: 'face', rigidM: 29 }); dp.operations = [o];
  const t = PC.Post.compileProgram(dp).lines.join('\n');
  assert(pcd ? /G97 S\d+ M13/.test(t) : /G97 S\d+ M0?3/.test(t), 'delmede devir başlatma ' + pcd);
  assert(!/S\d+ (M)?29\b/.test(t) && /G80[\s\S]*G99/.test(t), 'delmede M29 yok, G99 geri');
}
console.log('Delme devir ve besleme modu testleri geçti');
for (const [t, k] of [['facing', 'f'], ['groove', 'f'], ['partoff', 'fPart'], ['relief', 'f'], ['polygon', 'f'], ['flats', 'ff']]) for (const v of [0, -1]) {
  dp.operations = [PC.State.createOperationTemplate(t, dp)]; dp.operations[0].params[k] = v;
  const r = PC.Post.compileProgram(dp);
  assert(r.lines.some((l) => /ILERLEME GECERSIZ/.test(l)) && !r.lines.some((l) => /^G0?[123]\b|G7\d/.test(l)), 'geçersiz F kod üretmemeli: ' + t);
}
for (const t of ['thread', 'polygon']) { dp.operations = [PC.State.createOperationTemplate(t, dp)]; assert.deepStrictEqual(PC.Post.compileProgram(dp).opResults[0].checks.filter((c) => !c[0]), [], 'şablon uyarısı: ' + t); }
console.log('Geçersiz ilerleme ve şablon testleri geçti');
