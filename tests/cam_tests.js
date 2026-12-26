(function (root) {
  'use strict';
  const PC = root.PocketCAM;
  const results = [];

  function assert(cond, msg) {
    results.push({ ok: !!cond, msg });
  }

  function runAllTests() {
    results.length = 0;

    // 1. Math & Geometry Tests
    {
      const M = PC.Math;
      assert(M.fmtCNC(40) === '40.', 'fmtCNC(40) trailing dot');
      assert(M.fmtCNC(12.3456) === '12.346', 'fmtCNC rounds to 3 decimals');
      assert(M.fmtCNC(-1e-9) === '0.', 'fmtCNC clamps near-zero negative');

      const arcCW = M.solveArcCenter([0, 10], [-5, 15], 5, 'G02');
      assert(!arcCW.error && Math.abs(arcCW.cz - 0) < 1e-4 && Math.abs(arcCW.cr - 15) < 1e-4, 'solveArcCenter 90deg CW G02');

      const arcCCW = M.solveArcCenter([0, 10], [-5, 15], 5, 'G03');
      assert(!arcCCW.error && Math.abs(arcCCW.cz - (-5)) < 1e-4 && Math.abs(arcCCW.cr - 10) < 1e-4, 'solveArcCenter 90deg CCW G03');

      const arcErr = M.solveArcCenter([0, 0], [-20, 0], 5, 'G02');
      assert(!!arcErr.error, 'solveArcCenter detects impossible radius < chord/2');

      const fil = M.filletCorner([0, 10], [0, 1], [-1, 0], 2);
      assert(fil && Math.abs(fil.t - 2) < 1e-6 && fil.ccw === true, 'filletCorner 90deg outer corner');

      const tap = M.solveTaper({ d1: null, d2: 40, l: 2, r: null, a: 30, ref: 'z', zA0: 0, zB0: null });
      assert(tap.missing.length === 0 && !tap.incons && Math.abs(tap.r - 2 * Math.tan(Math.PI / 6)) < 1e-4, 'solveTaper solves d1 & r from d2, L, angle');
    }

    // 2. Materials & Threads Tests
    {
      const al = PC.Materials.getMaterial('aluminum');
      assert(al.iso === 'N' && al.turning.roughVc > 250, 'Material aluminum preset loaded');
      const rpm = PC.Materials.rpmFromVc(180, 50, 3500);
      assert(rpm === Math.floor((1000 * 180) / (Math.PI * 50)), 'rpmFromVc calculation accurate');

      const m8 = PC.Threads.getThreadSpec('M', 'M8');
      assert(m8.D === 8 && m8.P === 1.25 && m8.drill === 6.8, 'Metric M8 thread lookup');

      const unc = PC.Threads.getThreadSpec('UNC', '1/4-20');
      assert(Math.abs(unc.D - 6.35) < 0.01 && Math.abs(unc.P - 1.27) < 0.01, 'UNC 1/4-20 inch-to-mm conversion');

      const npt = PC.Threads.getThreadSpec('NPT', '1/4 NPT');
      assert(npt.std === 'NPT' && npt.tpi === 18, 'NPT 1/4 lookup');
    }

    // 3. Contour Chain Solver Tests
    {
      const c1 = PC.Contour.resolveContour({
        startX: 0,
        startZ: 0,
        segments: [
          { id: '1', type: 'line', mode: 'xz', x: 20, z: 0, cornerType: 'chamfer', cornerVal: 1.5 },
          { id: '2', type: 'line', mode: 'xz', x: 20, z: -20, cornerType: 'radius', cornerVal: 2.0 },
          { id: '3', type: 'line', mode: 'xz', x: 30, z: -20, cornerType: 'none', cornerVal: 0 },
          { id: '4', type: 'line', mode: 'xz', x: 30, z: -35, cornerType: 'none', cornerVal: 0 }
        ]
      }, 'od');
      assert(c1.errors.length === 0, 'Monotone OD contour with chamfer + radius resolves with 0 errors');
      assert(!c1.needsTypeII, 'Monotone OD contour does not trigger G71 Type II');
      assert(c1.primitives.some((p) => p.kind === 'arc' && p.isCorner && Math.abs(p.R - 2.0) < 1e-6), 'Corner radius generates R2.0 arc primitive');

      // Non-monotone pocket contour -> Type II
      const c2 = PC.Contour.resolveContour({
        startX: 0,
        startZ: 0,
        segments: [
          { id: '1', type: 'line', mode: 'xz', x: 30, z: 0 },
          { id: '2', type: 'line', mode: 'xz', x: 30, z: -10 },
          { id: '3', type: 'line', mode: 'xz', x: 22, z: -14 },
          { id: '4', type: 'line', mode: 'xz', x: 30, z: -20 }
        ]
      }, 'od');
      assert(c2.needsTypeII === true, 'Undercut OD contour flags G71 Type II');

      // Overlapping corner trims -> error
      const c3 = PC.Contour.resolveContour({
        startX: 0,
        startZ: 0,
        segments: [
          { id: '1', type: 'line', mode: 'xz', x: 20, z: 0, cornerType: 'chamfer', cornerVal: 3 },
          { id: '2', type: 'line', mode: 'xz', x: 20, z: -4, cornerType: 'chamfer', cornerVal: 3 },
          { id: '3', type: 'line', mode: 'xz', x: 30, z: -4 }
        ]
      }, 'od');
      assert(c3.errors.length > 0, 'Overlapping corner chamfers (> segment length) produce validation error');
    }

    // 4. Default Preset (Hidrolik Mil) Full Compilation & Checks
    {
      const p1 = PC.State.createDefaultPreset();
      const comp1 = PC.Post.compileProgram(p1);
      assert(comp1.code.includes('G71') && comp1.code.includes('G70'), 'Hidrolik Mil compiles with G71/G70');
      assert(comp1.code.includes('G75'), 'Hidrolik Mil compiles with G75 grooving');
      assert(comp1.code.includes('G76'), 'Hidrolik Mil compiles with G76 threading');
      assert(comp1.code.includes('G112') && comp1.code.includes('G113'), 'Hidrolik Mil compiles with Mori G112/G113');
      assert(comp1.code.includes('M30'), 'Program ends with M30');

      const badChecks1 = [];
      comp1.opResults.forEach((r) => {
        r.alerts.filter((a) => a.level === 'error').forEach((a) => badChecks1.push(`${r.name}: ${a.text}`));
        r.checks.filter((c) => !c[0]).forEach((c) => badChecks1.push(`${r.name}: ${c[1]}`));
      });
      assert(badChecks1.length === 0, 'Hidrolik Mil preset has 0 errors/failed checks (got: ' + badChecks1.join('; ') + ')');

      const tl1 = PC.Toolpath.buildTimeline(comp1);
      assert(tl1.segments.length > 15, 'Hidrolik Mil produces dense simulation timeline');
    }

    // 5. Bushing Preset (Flansli Burc - OD + ID + Drill + Tap + Partoff)
    {
      const p2 = PC.State.createBushingPreset();
      const comp2 = PC.Post.compileProgram(p2);
      assert(comp2.code.includes('G83') && comp2.code.includes('G84'), 'Flansli Burc compiles with G83 drilling & G84 tapping');
      assert(comp2.sim.finalState.idBore >= 26, 'In-process stock ID updates from drill -> ID boring');
      assert(comp2.sim.finalState.partedOff === true, 'In-process stock marks partedOff after part-off');

      const badChecks2 = [];
      comp2.opResults.forEach((r) => {
        r.alerts.filter((a) => a.level === 'error').forEach((a) => badChecks2.push(`${r.name}: ${a.text}`));
        r.checks.filter((c) => !c[0]).forEach((c) => badChecks2.push(`${r.name}: ${c[1]}`));
      });
      assert(badChecks2.length === 0, 'Flansli Burc preset has 0 errors/failed checks (got: ' + badChecks2.join('; ') + ')');
    }

    // 6. Stock Safety & Sequence Validation Tests
    {
      // ID boring without pre-drill on solid bar -> error
      const pErr = PC.State.createBlankProject();
      pErr.contours.id.enabled = true;
      pErr.contours.id.segments = [{ id: 'x1', type: 'line', mode: 'xz', x: 20, z: -20 }];
      pErr.operations.push(PC.State.createOperationTemplate('id_turn', pErr));
      const simErr = PC.StockSim.simulateProcessStock(pErr);
      const idSnap = simErr.snapshots[simErr.snapshots.length - 1];
      assert(idSnap.alerts.some((a) => a.level === 'error'), 'ID boring on solid bar without pre-drill flags error');

      // Chuck collision detection
      const pChuck = PC.State.createBlankProject();
      pChuck.stock.chuckZ = -20;
      const simChuck = PC.StockSim.simulateProcessStock(pChuck);
      const turnSnap = simChuck.snapshots.find((s) => s.before && s.opId === pChuck.operations[1].id);
      assert(turnSnap && turnSnap.alerts.some((a) => a.level === 'error' && a.text.includes('AYNA')), 'Chuck collision flags critical error');
    }

    // 6b. Hex stock templates & compile error reporting
    {
      const pHex = PC.State.createBlankProject();
      pHex.stock = { type: 'hex', hexS: 36, partLen: 25, faceAllow: 1, chuckZ: -35, chuckJawDia: 50, material: 'steel' };
      ['drill', 'tap', 'polygon', 'flats', 'groove', 'partoff'].forEach((type) => {
        const tpl = PC.State.createOperationTemplate(type, pHex);
        const vals = Object.values(tpl.params || {});
        assert(!vals.some((v) => typeof v === 'number' && !Number.isFinite(v)),
          'Hex stock ' + type + ' template has no NaN/null numeric defaults');
      });

      const pBad = PC.State.createBlankProject();
      const badOp = PC.State.createOperationTemplate('drill', pBad);
      badOp.params.D = -5;
      pBad.operations.push(badOp);
      const badComp = PC.Post.compileProgram(pBad);
      const badRes = badComp.opResults[badComp.opResults.length - 1];
      assert(badRes.checks.some((c) => !c[0] && /Eksik|hatalı/.test(c[1])), 'Compile error surfaces as a failed op check');
      assert(badComp.code.includes('(HATA:'), 'Compile error is emitted as a G-code comment');
    }

    // 7. Multi-Controller Post-Processor Tests (Fanuc, Mori, Siemens, Mitsubishi, Doosan) & Expanded Mode
    {
      const pM = PC.State.createDefaultPreset();
      ['mori', 'fanuc', 'siemens', 'mitsubishi', 'doosan'].forEach((ctrlId) => {
        pM.meta.controller = ctrlId;
        const c = PC.Post.compileProgram(pM);
        if (ctrlId === 'siemens') {
          assert(c.code.includes('_MPF') && c.code.includes('TRANSMIT') && c.code.includes('TRAFOOF') && c.code.includes('LIMS='), 'Siemens post emits _MPF, TRANSMIT/TRAFOOF, LIMS');
        } else if (ctrlId === 'mori') {
          assert(c.code.includes('G112') && c.code.includes('G113'), 'Mori post emits G112/G113');
        } else {
          assert(c.code.includes('G12.1') && c.code.includes('G13.1'), `${ctrlId} post emits G12.1/G13.1`);
        }
      });

      pM.meta.controller = 'fanuc';
      pM.meta.cycleMode = 'expanded';
      const exp = PC.Post.compileProgram(pM);
      assert(exp.code.includes('ACILMIS KABA PASOLAR') && exp.code.includes('G92'), 'Expanded cycleMode emits explicit roughing & G92 threading passes');
    }

    // 8. LiveTools Parity Tests (Polygon, Drill, Tap, Flats)
    {
      const polRes = PC.LiveTools.calcPolygon({
        io: 'o', st: '1', lead: '1', n: 6, s: 19, d: 5.5, f: 150, cd: 'p',
        pay: 0.5, ap: 3, zs: 2, z0: 0, z1: -5, pt: 'm', pd: 2.5, mach: 'mori'
      });
      assert(!polRes.error && polRes.lines.includes('G112') && polRes.lines.includes('G113'), 'Polygon calc generates valid Mori G112/G113');

      const tapRes = PC.LiveTools.calcDrillTap({
        dir: 'face', std: 'M', name: 'M8', n: 4, a0: 0, pcd: 40, z0: 0, dep: 15,
        cs: 5, rc: 2, vc: 12, nx: 4000, hand: 'L', rigidM: 'M29', lon: 'M176', loff: 'M177'
      }, true);
      assert(!tapRes.error && tapRes.lines.some((l) => l.includes('G84')) && tapRes.lines.includes('M176') && tapRes.lines.includes('M177'), 'Left-hand face tap emits G84 + M176/M177');

      const flRes = PC.LiveTools.calcFlats({
        fd: 'rady', fh: 30, fs: 24, fn: 2, fa: 0, fD: 12, ff: 150, fz0: 0, fz1: -15,
        fpt: 'r', fpd: 3, ffp: 0.2, fcs: 5, fso: 70, fyl: 50
      });
      assert(!flRes.error && flRes.checks.every((c) => c[0]), 'Wrench flats radial+Y passes all checks');
    }

    // 8b. Tool kind auto-assignment, missing/wrong tool alerts
    {
      const p = PC.State.createBlankProject();
      const faceOp = PC.State.createOperationTemplate('face', p);
      assert(faceOp.toolId === 't1', 'autoAssignTools assigns od_rough tool for face op');

      const turnOp = PC.State.createOperationTemplate('od_turn', p);
      assert(turnOp.toolId === 't1' && turnOp.finishToolId === 't2', 'autoAssignTools assigns rough+finish tools for od_turn');

      turnOp.params.doFinish = false;
      p.tools = p.tools.filter((t) => t.kind !== 'od_finish');
      PC.State.autoAssignTools(turnOp, p);
      assert(turnOp.toolId === 't1', 'autoAssignTools ignores finish tool when doFinish=false');

      const reqs = PC.State.requiredToolKinds(turnOp).filter((r) => !r.onlyIf || r.onlyIf(turnOp.params));
      assert(reqs.length === 1 && reqs[0].field === 'toolId', 'requiredToolKinds drops finish tool when doFinish=false');

      // Missing tool kind in library -> toolId null + simulator error alert
      p.tools = p.tools.filter((t) => t.kind !== 'drill');
      const drillOp = PC.State.createOperationTemplate('drill', p);
      assert(drillOp.toolId === null, 'autoAssignTools leaves null when required tool kind is missing');
      p.operations = [drillOp];
      const sim = PC.StockSim.simulateProcessStock(p);
      assert(sim.snapshots[0].alerts.some((a) => a.level === 'error' && /Eksik takım/.test(a.text)),
        'stock_sim flags error alert for missing tool');

      // Wrong tool kind assigned to operation -> simulator error alert
      const p2 = PC.State.createBlankProject();
      const drill2 = PC.State.createOperationTemplate('drill', p2);
      drill2.toolId = 't1'; // od_rough tool on a drill operation
      p2.operations = [drill2];
      const sim2 = PC.StockSim.simulateProcessStock(p2);
      assert(sim2.snapshots[0].alerts.some((a) => a.level === 'error' && /Yanlış takım türü/.test(a.text)),
        'stock_sim flags error alert for mismatched tool kind');
    }

    // 9. 2D & 3D Canvas Simulators Render Without Errors
    if (typeof document !== 'undefined' && PC.View2D && PC.View3D) {
      const c2 = document.getElementById('test-c2d');
      const c3 = document.getElementById('test-c3d');
      const p = PC.State.createDefaultPreset();
      const comp = PC.Post.compileProgram(p);
      const tl = PC.Toolpath.buildTimeline(comp);
      const hits = PC.View2D.render2D(c2, p, comp, tl, { progress: 0.5, showSim: true, selectedSeg: { side: 'od', index: 0 } });
      assert(Array.isArray(hits) && hits.length >= 4, 'View2D renders and returns clickable contour hitSegments');
      const hitFound = hits[0] && hits[0].pts[0] ? PC.View2D.hitTestSegment(hits, hits[0].pts[0][0], hits[0].pts[0][1], 10) : null;
      assert(hitFound && hitFound.side === 'od', 'View2D.hitTestSegment detects clicked OD contour segment');
      PC.View3D.render3D(c3, p, comp, { yaw: -0.65, pitch: 0.42 });
      const ctx3 = c3.getContext('2d');
      const px = ctx3.getImageData(Math.floor(c3.width / 2), Math.floor(c3.height / 2), 1, 1).data;
      assert(px[3] === 255, 'View3D renders opaque 3D part onto canvas');
    }

    // 10. Diş çekme (torna) ve torna merkez kılavuzu: beklenen değerler standart formüllerden elle hesaplandı
    {
      const TC = PC.ThreadCycles, TH = PC.Threads;
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const base = { side: 'od', shape: 'dd', cycle: 'g76', std: 'MAN', manForm: 'M', D: '24', P: '1.5', N: '1', L: '20', zA: '0',
        h: '', clr: '2', lin: '', ang: 'auto', rpm: '600', taperN: '16', taperDir: 'b', fin: '0.05', dq: '', dmin: '0.1',
        mfin: '1', hand: 'R', shift: 'z', chamfer: '0', method: '1', zmax: '' };
      const run = (o) => TC.calcThreadTurn(Object.assign({}, base, o));

      // Diş derinliği kuralları (ISO 262: h3 = 17H/24, H1 = 5H/8; DIN 103; ASME B1.5)
      const H = Math.sqrt(3) / 2;
      assert(Math.abs(TH.threadDepth('M', 'od', 1) - 17 * H / 24) < 1e-6, 'ISO metrik dış diş derinliği 0.6134P');
      assert(Math.abs(TH.threadDepth('M', 'id', 1) - 5 * H / 8) < 1e-6, 'ISO metrik iç diş derinliği 0.5413P');
      assert(Math.abs(TH.threadDepth('T', 'od', 4) - 2.25) < 1e-9 && Math.abs(TH.threadDepth('T', 'od', 8) - 4.5) < 1e-9, 'Trapez 0.5P + ac (P4 -> 2.25, P8 -> 4.5)');
      assert(Math.abs(TH.threadDepth('A', 'od', 2.54) - 1.524) < 1e-9 && Math.abs(TH.threadDepth('A', 'od', 25.4 / 16) - 0.92075) < 1e-6, 'ACME 0.5P + 0.010" (<=10 TPI) / 0.005" (>10 TPI)');
      assert(Math.abs(TH.turningThreadMetrics(1.5, 60, 'od').height - 0.9201525) < 1e-6, 'Süreç ağacı diş yüksekliği ortak kuraldan geliyor');

      // M24x1.5 dış, G76 iki satır
      const a = run({});
      assert(a.lines && same(a.lines, ['(DIS CEKME DIS ELLE P1.5)', 'G97 S600 M03', 'G00 X28. Z4.5', 'G76 P010060 Q100 R0.05', 'G76 X22.16 Z-20. P920 Q230 F1.5', 'G00 X28.']), 'G76 dış metrik M24x1.5 satırları (X22.16, P920, Q230)');
      // Tr20x4 iç diş: küçük Ø = D - P, büyük Ø = küçük + 2h, açı 30
      const b = run({ side: 'id', std: 'TR', name: 'Tr20x4', D: '', P: '' });
      assert(b.lines && same(b.lines, ['(DIS CEKME IC TR20X4 P4.)', 'G97 S600 M03', 'G00 X12. Z12.', 'G76 P010030 Q100 R0.05', 'G76 X20.5 Z-20. P2250 Q560 F4.', 'G00 X12.']), 'G76 iç Trapez Tr20x4 (X20.5, P2250, açı 30)');
      // ACME 1/2-10 dış: h = 1.524, açı 29
      const c = run({ std: 'AC', name: '1/2-10 ACME', D: '', P: '' });
      assert(c.lines && c.lines[3] === 'G76 P010029 Q100 R0.05' && c.lines[4] === 'G76 X9.652 Z-20. P1524 Q380 F2.54', 'G76 dış ACME 1/2-10 (X9.652, P1524, açı 29)');
      // Çok ağızlı: hatve x ağız = ilerleme, her ağız Z'de bir hatve kayar
      const d = run({ shape: 'ca', N: '2', D: '30', P: '2' });
      assert(d.lines && d.lines.includes('G00 X34. Z12.') && d.lines.includes('G00 X34. Z14.') && d.lines.some((l) => l === 'G76 X27.546 Z-20. P1227 Q310 F4.'), 'Çok ağızlı diş: F = hatve x ağız, ikinci ağız +1 hatve Z kaydırma');
      // Tablo değerleri ve hatalı giriş
      assert(!!run({ L: '0' }).error && !!run({ rpm: '0' }).error && !!run({ D: '', P: '' }).error, 'Diş çekme: L, devir, çap/hatve eksikse hata döner');
      assert(run({ cycle: 'g92' }).lines.some((l) => l.startsWith('G92 X')) && run({ cycle: 'g32' }).lines.some((l) => l.startsWith('G32 Z-20. F1.5')), 'G92 ve G32 çevrimleri üretiliyor');
      // Kaba paso planı: ilk paso dq, artışlar >= min paso, toplam = h - finiş payı
      const sc = TC.sched(0.9201525, 0.05, 0.23, 0.1);
      assert(Math.abs(sc[0] - 0.23) < 1e-9 && Math.abs(sc[sc.length - 1] - 0.8701525) < 1e-9 && sc.every((x, i) => i === 0 || x > sc[i - 1]), 'Paso planı: ilk paso dq, son kümülatif = h - finiş payı');
      assert(sc.every((x, i) => i === 0 || i === sc.length - 1 || x - sc[i - 1] >= 0.1 - 1e-9), 'Paso planı: ara pasolarda artış min pasodan küçük değil');

      // Torna merkez kılavuzu M8x1.25: devir = floor(1000*10/(pi*8)) = 397
      const tb = { std: 'M', name: 'M8', dep: '15', z0: '0', cs: '5', rc: '2', vc: '10', nx: '3000', cycle: 'g84r', hand: 'R', fmode: 'G99', X: '', m29: 'M29' };
      const t1 = TC.calcTurnTap(tb);
      assert(t1.lines && same(t1.lines, ['(KILAVUZ M8 P1.25)', 'G97 S397 M03', 'G00 Z5.', 'M29 S397', 'G99 G84 Z-15. R-3. F1.250', 'G80']), 'Torna kılavuzu rijit G84 G99: F = hatve, R artımlı -3');
      const t2 = TC.calcTurnTap(Object.assign({}, tb, { fmode: 'G98', hand: 'L' }));
      assert(t2.lines[1] === 'G97 S397 M04' && t2.lines[4] === 'G98 G84 Z-15. R-3. F496.250', 'Sol diş G98: M04 ve F = devir x hatve (397 x 1.25)');
      const t3 = TC.calcTurnTap(Object.assign({}, tb, { cycle: 'g32' }));
      assert(same(t3.lines.slice(3, 8), ['G32 Z-15. F1.250', 'M05', 'M04', 'G32 Z5. F1.250', 'M05']), 'G32 kılavuz: ileri M03, geri M04 ters dönüş');
      assert(!!TC.calcTurnTap(Object.assign({}, tb, { dep: '0' })).error, 'Torna kılavuzu: derinlik 0 ise hata');

      // Vida tabloları: adlar sayılarla uyumlu, ISO 261 kaba hatveler
      const COARSE = { 1.6: 0.35, 2: 0.4, 2.5: 0.45, 3: 0.5, 3.5: 0.6, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5, 24: 3, 27: 3, 30: 3.5 };
      assert(TH.THR.M.every((r) => COARSE[r[1]] === r[2] && r[0] === 'M' + r[1]), 'Metrik kaba tablo ISO 261 hatveleriyle uyumlu');
      assert(TH.THR.MF.length === 14 && TH.THR.MF.every((r) => r[0] === 'M' + r[1] + 'x' + r[2]), 'Metrik ince tablo 14 satır ve adlar sayılarla uyumlu');
      assert(TH.THR.TR.every((r) => r[0] === 'Tr' + r[1] + 'x' + r[2] && r[2] < r[1]), 'Trapez tablosu: ad = Tr + Ø + x + hatve');
      assert(TH.THR.AC.length === 23 && TH.THR.AC.every((r) => new RegExp('-' + r[2] + ' ACME$').test(r[0])), 'ACME tablosu 23 satır, adlardaki TPI sayılarla uyumlu');
    }

    // 11. Takım burnu telafisi (G41/G42): Fanuc kılavuzu kuralı. G41/G42 çevrimden ÖNCE, G40 çevrimden SONRA,
    //     P-Q şekil programı telafisiz. Seçenek kapalıysa tornalamada hiç G41/G42/G40 yok.
    {
      const mk = (ctrl, useTNRC, maker) => {
        const pr = PC.State[maker || 'createDefaultPreset']();
        pr.meta.controller = ctrl;
        pr.operations.filter((o) => o.type === 'od_turn' || o.type === 'id_turn').forEach((o) => { o.params.useTNRC = useTNRC; });
        const res = PC.Post.compileProgram(pr);
        return { lines: res.code.split('\n'), res };
      };
      const isComp = (l) => /\bG4[012]\b/.test(l) && !/G21 G40/.test(l);
      for (const ctrl of ['mori', 'fanuc', 'mitsubishi', 'doosan']) {
        const { lines } = mk(ctrl, true);
        const pi = lines.findIndex((l) => /^N\d+ /.test(l)), qi = lines.findIndex((l) => /^N\d+ G01 X46\. Z-55\./.test(l));
        const g70 = lines.findIndex((l) => /^G70 P/.test(l));
        assert(pi > 0 && qi > pi && lines.slice(pi, qi + 1).every((l) => !isComp(l)), ctrl + ': P-Q şekil programında G40/G41/G42 yok');
        assert(g70 > 0 && /^G42 G00 X/.test(lines[g70 - 1]), ctrl + ': G42, G70 çevriminden hemen önceki yaklaşma bloğunda');
        assert(/^G40 G00 X/.test(lines[g70 + 1]), ctrl + ': G40, G70 çevriminden sonra (P-Q dışında)');
        assert(!lines.slice(0, g70 - 1).some((l, i) => i < pi && /\bG42\b/.test(l) && !/G112|C-?\d/.test(l)), ctrl + ': kaba paso (G71) telafisiz');
      }
      // iç çap: G41
      const idl = mk('mori', true, 'createBushingPreset').lines, gi = idl.findIndex((l, i) => /^G70 P/.test(l) && /^G41 G00 X/.test(idl[i - 1]));
      assert(gi > 0 && /^G40 G00 X/.test(idl[gi + 1]), 'İç tornalama: G41 G70 öncesi, G40 sonrası');
      // kapalı: tornalama bölümünde telafi kodu yok (G112 çokgen frezeleme satırları hariç)
      const off = mk('mori', false).lines;
      const turn = off.slice(0, off.findIndex((l) => /OP 3/.test(l)));
      assert(turn.filter(isComp).length === 0, 'Telafi KAPALI: tornalama operasyonlarında G40/G41/G42 yok');
      assert(off.some((l) => /^G70 P/.test(l)), 'Telafi KAPALI: G70 çevrimi yine üretiliyor');
      // Siemens (açılmış kaba paso, G71 yok): telafi kontur öncesinde verilir, çıkışta G40 ile iptal edilir
      const sm = mk('siemens', true).lines;
      assert(sm.some((l) => /^G42 G00 X/.test(l)) && sm.some((l) => /^G40 G00 X/.test(l)), 'Siemens: kontur öncesi G42, çıkışta G40');
      // kontrol mesajları ve 45 derece pah için ölçü hatası tahmini: r * (sin45 + cos45 - 1) = 0.4 * 0.4142 = 0.166
      const txt = JSON.stringify(mk('mori', false).res.opResults), txtOn = JSON.stringify(mk('mori', true).res.opResults);
      assert(/telafisi KAPALI/.test(txt) && /telafisi AÇIK/.test(txtOn), 'Telafi durumu operasyon kontrollerinde yazıyor');
      assert(/0\.1[0-9]+ mm ölçü hatası/.test(txt), 'Telafi kapalıyken eğimli yüzey ölçü hatası tahmini veriliyor (45° pah, R0.4 ≈ 0.166 mm)');
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.filter((r) => !r.ok);
    return { total: results.length, passed, failed, results };
  }

  PC.Tests = { runAllTests };
})(typeof window !== 'undefined' ? window : globalThis);
