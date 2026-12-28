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
      // WebGL varsa parça pikseli oradan, yoksa 2D yedek çizimden okunur
      const cx = Math.floor(c3.width / 2), cy = Math.floor(c3.height / 2);
      let px;
      if (c3._gl) {
        const gl = c3._gl.gl;
        px = new Uint8Array(4);
        gl.readPixels(cx, cy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const bg = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bg);
        assert([0, 1, 2].some((i) => Math.abs(px[i] - bg[i]) > 20), 'View3D WebGL ile parçayı çizer (orta piksel arka plandan farklı)');
      } else {
        px = c3.getContext('2d').getImageData(cx, cy, 1, 1).data;
        assert(px[3] === 255, 'View3D renders opaque 3D part onto canvas');
      }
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
        const pi = lines.findIndex((l) => /^N\d+ /.test(l)), qi = lines.findIndex((l) => /^N\d+ .*Z-55\./.test(l));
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

    // G32 Talaş Kırma
    {
      const CT = PC.ChipThread;
      const table = [0.325, 0.637, 0.934, 1.22, 1.48, 1.73, 1.97, 2.18, 2.37, 2.54, 2.68, 2.78, 2.79];
      const res = CT.calc({ od: 45.1, table, pitch: 4.5, zTop: 0, zEnd: -30, zStart: 9, mode: 'normal', lastFine: false, flank: 29 });
      assert(res.passes.length === 14, 'Talaş kırma M45: 12 salınımlı + 2 düz paso');
      assert(Math.abs(CT.xAt(res.passes[1].path, -4.5) - 44.755) < 0.0015 && Math.abs(res.passes[1].zStart - 8.827) < 0.0015, 'Talaş kırma: çift paso tepesi ve Z kayması');
      assert(res.passes[13].path[0][1] === 39.52, 'Talaş kırma: son paso nihai çapta');
      const auto = CT.autoTable(1.534, 6, 0.35);
      assert((auto.length - 1) % 2 === 0 && auto.every((v, i) => v - (i ? auto[i - 1] : 0) <= 0.3501), 'Otomatik ap tablosu çift sayıda paso, artış ilk pasoyu aşmaz');
      const p = PC.State.createDefaultPreset();
      p.meta.controller = 'fanuc';
      const op = p.operations.find((o) => o.type === 'thread');
      op.params.chipBreak = 'normal';
      const c = PC.Post.compileProgram(p).code;
      assert(c.includes('G32 TALAS KIRMA NORMAL') && /G32 X[\d.]+ Z-[\d.]+ F1\.5/.test(c) && !c.includes('G76 X21'), 'Talaş kırma açıkken salınımlı G32 üretilir');
      assert(Math.abs(CT.insertDepth('partial', 1.5, 60, 0.1443 * 1.5) - 0.6134 * 1.5) < 0.001, 'Kısmi uç: ISO kök radyüsünde derinlik tam profille aynı');
      assert(Math.abs(CT.insertDepth('partial', 3.175, 55, 0.1373 * 3.175) - 0.6403 * 3.175) < 0.002, 'Kısmi uç: Whitworth radyüsünde derinlik 0,6403×P');
      op.params.insert = 'partial'; op.params.noseR = 0.2; op.params.chipExtra = 0.1;
      const pc = PC.Post.compileProgram(p);
      assert(pc.code.includes('TALAS KIRMA') && !pc.code.includes('G00 X24.1 '), 'Kısmi uçta tepe fazlası uygulanmaz');
      Object.assign(op.params, { insert: 'std', method: 'g32' });
      const g = PC.Post.compileProgram(p).code;
      assert(g.includes('G32 DUZ DIS') && !g.includes('TALAS KIRMA') && !g.includes('G76 X21'), 'Düz G32 yöntemi');
      op.params.method = 'cycle';
      assert(!PC.Post.compileProgram(p).code.includes('TALAS'), 'Çevrim yönteminde talaş kırma üretilmez');
      Object.assign(op.params, { method: 'chip', chipOutput: 'macro', zStart: 4 });
      const mc = PC.Post.compileProgram(p).code;
      assert(mc.includes('MACRO B GEREKLI') && mc.includes('WHILE[#20LE#4]DO1'), 'Makro çıktısı üretilir');
      if (PC.MacroSim) {
        [['fine', 2, 8], ['normal', 4.5, 30], ['coarse', 6, 47.3], ['normal', 1.5, 19.7]].forEach(([mode, P, len]) => {
          const o = { od: 45.1, table: CT.autoTable(0.6134 * P, 6, 0.35), pitch: P, zTop: 0, zEnd: -len, zStart: 2 * P, mode, lastFine: true, flank: 29, xOut: 60 };
          const a = CT.calc(o).passes, b = PC.MacroSim.run(CT.macro(o, (v) => String(Math.round(v * 1000) / 1000)));
          const same = a.length === b.length && a.every((ps, i) => {
            const q = b[i].length === ps.path.length ? b[i] : [ps.path[0], ...b[i]];
            return q.length === ps.path.length && ps.path.every(([z, x], k) => Math.abs(q[k][0] - z) < 0.002 && Math.abs(q[k][1] - x) < 0.0025);
          });
          assert(same, `Makro ile düz kod aynı noktaları üretir (${mode}, P${P}, L${len})`);
        });
      }
      op.params.chipOutput = 'code';
      // G76 ve G92 ayrı seçilir, program ayarından bağımsızdır
      for (const cm of ['cycle', 'expanded']) {
        p.meta.cycleMode = cm;
        op.params.method = 'g76';
        const a = PC.Post.compileProgram(p).code;
        op.params.method = 'g92';
        const b = PC.Post.compileProgram(p).code;
        assert(/G76 X[\d.]+ Z-[\d.]+ P\d+/.test(a) && !a.includes('G92 X'), 'G76 seçimi: ' + cm);
        assert(b.includes('G92 X') && !/G76 X[\d.]+ Z-[\d.]+ P\d+/.test(b), 'G92 seçimi: ' + cm);
      }
      assert(PC.Turning.threadMethod({}, { meta: { cycleMode: 'expanded' } }) === 'g92' && PC.Turning.threadMethod({ method: 'cycle' }, p) === 'g92', 'Eski projede G76/G92 program ayarından gelir');
      p.meta.cycleMode = 'cycle';
      // Hızlı Araçlar: aynı ayarla operasyon ağacıyla aynı kod
      {
        Object.assign(op.params, { method: 'chip', insert: 'std', chipExtra: 0, apTable: '0.3 0.55 0.75 0.92', zStart: 4, zEnd: -18, chipBreak: 'normal' });
        const tree = PC.Post.compileProgram(p).code.split('TALAS KIRMA NORMAL)')[1];
        const q = { side: 'od', shape: 'dd', cycle: 'chip', std: 'M', name: 'M24', P: String(op.params.customPitch || PC.Threads.getThreadSpec(op.params.std, op.params.specName).P), D: String(op.params.majorD), L: '18', zA: '0', lin: '4', clr: String(op.params.clear), ang: 'auto', rpm: '900', apTable: '0.3 0.55 0.75 0.92', chipBreak: 'normal' };
        const quick = PC.ThreadCycles.calcThreadTurn(q);
        const g32 = (t) => t.split('\n').filter((l) => /^(N\d+ )?G32/.test(l)).map((l) => l.replace(/^N\d+ /, ''));
        assert(!quick.error && g32(tree).length > 10 && g32(tree).join() === g32(quick.lines.join('\n')).join(), 'Hızlı Araçlar talaş kırma = operasyon ağacı');
        assert(PC.ThreadCycles.calcThreadTurn({ ...q, chipOutput: 'macro' }).lines.join().includes('MACRO B'), 'Hızlı Araçlar makro çıktısı');
        
      }
      op.params.side = 'id';
    }

    // İç diş talaş kırma: M24x3 tam profil (Sandvik ile aynı noktalar)
    {
      const CT = PC.ChipThread, f = (v) => String(Math.round(v * 1000) / 1000);
      const table = [0.224, 0.437, 0.64, 0.832, 1.01, 1.18, 1.33, 1.47, 1.59, 1.7, 1.77, 1.78];
      const o = { od: 20.44, internal: true, table, pitch: 3, zTop: 0, zEnd: -30, zStart: 6, mode: 'normal', lastFine: false, flank: 29, xOut: 19.44, fmt: f };
      const r = CT.program(o);
      assert(r.passes.length === 13 && Math.abs(CT.xAt(r.passes[0].path, -6) - 20.44) < 0.0025 && Math.abs(CT.xAt(r.passes[1].path, -21) - 20.572) < 0.0025 && r.passes[12].path[0][1] === 24, 'İç diş M24x3 noktaları');
      assert(Math.abs(CT.insertDepth('full', 3, 60, 0, true) - 1.732) < 0.001 && Math.abs(CT.insertDepth('partial', 3, 60, 0.0722 * 3, true) - 1.732) < 0.002, 'İç diş uç derinliği');
      assert(CT.barCheck(22, 21, 16, 12, 40, 30)[0][0] === true && CT.barCheck(20.44, 18.44, 16, 12, 60, 30)[0][0] === false && CT.barCheck(20.44, 18.44, 16, 12, 60, 30)[1][0] === false, 'Bara çarpma ve sarkma kontrolü');
      if (PC.MacroSim) {
        const a = r.passes, b = PC.MacroSim.run(CT.program({ ...o, asMacro: true }).lines.filter((l) => !/^G00 X[\d.]+ Z|^G00 Z6/.test(l)));
        assert(a.length === b.length && a.every((ps, i) => { const q = b[i].length === ps.path.length ? b[i] : [ps.path[0], ...b[i]]; return q.length === ps.path.length && ps.path.every(([z, x], k) => Math.abs(q[k][0] - z) < 0.002 && Math.abs(q[k][1] - x) < 0.0025); }), 'İç diş makrosu düz kodla aynı');
      }
      const p = PC.State.createDefaultPreset();
      p.meta.controller = 'fanuc';
      const op = p.operations.find((q) => q.type === 'thread');
      Object.assign(op.params, { side: 'id', method: 'chip', chipBreak: 'normal', insert: 'full', majorD: 24, customPitch: 3, zStart: 6, zEnd: -30, apTable: table.join(' '), chipExtra: 0.1 });
      const tree = PC.Post.compileProgram(p).code;
      assert(tree.includes('ON DELIK CAPI 20.436') && /G00 X19\.436/.test(tree), 'İç diş: ön delik ve 1 mm geri çekilme');
      const q = PC.ThreadCycles.calcThreadTurn({ side: 'id', shape: 'dd', cycle: 'chip', std: 'M', name: 'M24', P: '3', D: '24', L: '30', zA: '0', lin: '6', ang: 'auto', rpm: '900', insert: 'full', chipExtra: '0.1', apTable: table.join(' '), chipBreak: 'normal', chipLast: 'yes' });
      const g32 = (t) => t.split('\n').map((l) => l.replace(/^N\d+ /, '')).filter((l) => l.startsWith('G32'));
      const sec = tree.split('TALAS KIRMA NORMAL)')[1];
      assert(!q.error && g32(sec).length > 50 && g32(sec).join() === g32(q.lines.join('\n')).join(), 'İç diş: Hızlı Araçlar = operasyon ağacı');
    }

    // Kısa G-kod: tam yazımla aynı hareketler
    {
      const expand = (code) => {
        let st = { g: null, X: null, Z: null, F: null }, q = null;
        const out = [];
        code.split('\n').forEach((line) => {
          const t = line.replace(/\(.*?\)/g, '').trim();
          if (!t) return;
          const cyc = /G7[0-3]\b.*\bP(\d+)\s+Q(\d+)/.exec(t);
          if (cyc) q = cyc[2];
          const m = /^(?:N(\d+)\s+)?(G0?[0123](?![\d.])\s*)?((?:[XZF]-?[\d.]+\s*)+|)(.*)$/.exec(t);
          if (!m || m[4] || (!m[2] && !m[3])) {
            out.push(t);
            const g = /\bG(0?[0-3]|32|92)\b/.exec(t);
            if (g) st.g = 'G' + Number(g[1]);
            const f = /\bF([\d.]+)/.exec(t);
            if (f) st.F = Number(f[1]);
            if (/\bG(28|50|7\d|8\d|92|32|41|42|40)\b/.test(t)) st.X = st.Z = null;
            else (t.match(/[XZ]-?[\d.]+/g) || []).forEach((w) => { st[w[0]] = Number(w.slice(1)); });
            return;
          }
          if (m[2]) st.g = 'G' + Number(m[2].trim().slice(1));
          let changed = false;
          (m[3].match(/[XZF]-?[\d.]+/g) || []).forEach((w) => { const v = Number(w.slice(1)); if (st[w[0]] !== v && w[0] !== 'F') changed = true; st[w[0]] = v; });
          if (changed) out.push(`${m[1] || ''}|${st.g}|${st.X}|${st.Z}|${st.F}`);
          if (m[1] && m[1] === q) { st.X = st.Z = null; st.g = null; st.F = null; }
        });
        return out;
      };
      let same = true, shorter = 0, total = 0, first = '';
      for (const make of ['createDefaultPreset', 'createBushingPreset', 'createBlankProject'])
        for (const ctrl of ['mori', 'fanuc', 'mitsubishi', 'doosan'])
          for (const mode of ['cycle', 'expanded'])
            for (const method of ['g76', 'g32', 'chip']) {
              const p = PC.State[make]();
              p.meta.controller = ctrl; p.meta.cycleMode = mode;
              p.operations.filter((o) => o.type === 'thread').forEach((o) => { o.params.method = method; });
              p.meta.compact = false;
              const full = PC.Post.compileProgram(p).code;
              p.meta.compact = true;
              const short = PC.Post.compileProgram(p).code;
              total++;
              if (short.length < full.length) shorter++;
              const a = expand(full), b = expand(short);
              if (a.join('\n') !== b.join('\n')) {
                same = false;
                const i = a.findIndex((x, k) => x !== b[k]);
                first = first || `${make} ${ctrl} ${mode} ${method}: ${a[i]} / ${b[i]}`;
              }
            }
      assert(same, `Kısa G-kod tam yazımla aynı hareketleri verir (${total} program) ${first}`);
      assert(shorter === total, 'Kısa G-kod her programda daha kısa');
      const ex = PC.Compact.compact(['G71 P100 Q110 U0.4 W0.15 F0.24', 'N100 G00 X0.', 'G01 Z0. F0.1', 'G01 X21. Z0.', 'G01 X24. Z-1.5', 'G01 X24. Z-22.', 'G01 X32. Z-22.', 'G03 X36. Z-24. R2.', 'G01 X36. Z-37.', 'N110 G01 X36. Z-55.']).lines;
      assert(ex.join('|') === 'G71 P100 Q110 U0.4 W0.15 F0.24|N100 G00 X0.|G01 Z0. F0.1|X21.|X24. Z-1.5|Z-22.|X32.|G03 X36. Z-24. R2.|G01 Z-37.|N110 Z-55.', 'Kısa G-kod: kullanıcı örneği ' + ex.join('|'));
    }

    // Simülasyon: satır eşleme, tek blok, M01, 3D ağ
    {
      const p = PC.State.createDefaultPreset();
      p.meta.controller = 'fanuc';
      const c = PC.Post.compileProgram(p);
      const tl = PC.Toolpath.assignLines(c, PC.Toolpath.buildTimeline(c));
      assert(tl.segments.every((s) => Number.isInteger(s.line) && s.line >= 0 && s.line < c.lines.length), 'Her hareketin NC satırı var');
      assert(tl.segments.every((s, i) => !i || s.opIndex !== tl.segments[i - 1].opIndex || s.line >= tl.segments[i - 1].line), 'Satırlar operasyon içinde geri gitmez');
      let pr = 0, n = 0;
      while (pr < 1 && n < 20000) { const nx = PC.Toolpath.stepTarget(tl, pr, 1); if (!(nx > pr)) break; pr = nx; n++; }
      assert(Math.abs(pr - 1) < 1e-9 && n === new Set(tl.segments.map((s) => s.moveId)).size, 'Tek blok: her hareket bir adım');
      assert(PC.Toolpath.stepTarget(tl, 1, -1) < 1, 'Geri adım');
      const stop = PC.Toolpath.optionalStop(c, tl, 0, 1);
      assert(stop !== null && stop > 0 && stop < 1, 'M01 operasyon sonunda durdurur');
      const mesh = PC.View3D.buildMesh(p, c, {});
      const cut = PC.View3D.buildMesh(p, c, { section: true });
      const ok = (m) => m && m.pos.length === m.nor.length && m.pos.every(Number.isFinite) && m.nor.every(Number.isFinite) && m.ind.every((i) => i < m.pos.length / 3);
      assert(ok(mesh) && ok(cut) && mesh.ind.length > 30000, '3D ağ geçerli');
      const tri = PC.View3D.earClip([[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]]);
      assert(tri.length === 12, 'Kesit üçgenlemesi');
    }

    // Boşaltma kanalı DIN 76 / DIN 509
    {
      const R = PC.Relief;
      const pr = (o) => R.profile(Object.assign({ rstd: 'din76', side: 'od', rform: 'long', dia: 24, pitch: 3, zShoulder: -30 }, o));
      const a = pr({});
      assert(a.dg === 19.6 && Math.abs(a.pts[1].z + 23.3) < 1e-9 && a.r === 1.5, 'DIN 76-A M24: dg 19,6 g1 6,7 r 1,5');
      let ok = true;
      for (const P of Object.keys(R.D76)) for (const side of ['od', 'id']) for (const rform of ['long', 'short']) {
        const q = pr({ pitch: +P, dia: 80, side, rform });
        // g1 + 30° rampa, tablodaki g2 üst sınırını aşmaz (yuvarlama payı 0,11)
        if (q.error || q.width - q.limit > 0.11 || q.limit - q.width > 1) ok = false;
        const G = R.generate({ params: { rstd: 'din76', side, rform, dia: 80, pitch: +P, zShoulder: -30, ap: 0.8 } }, {}, { noseR: 0.1 });
        if (!G.lines.some((l) => l.startsWith(side === 'id' ? 'G03' : 'G02')) || !G.moves.every((m) => Number.isFinite(m.r) && Number.isFinite(m.z))) ok = false;
      }
      assert(ok, 'DIN 76 tüm hatveler: g2 tutarlı, iç/dış kod üretilir');
      const e = pr({ rstd: 'din509', rform: 'E', dia: 25, rload: 'normal' });
      assert(e.r === 0.8 && e.depth === 0.3 && e.width === 2.5 && e.pts[1].x === 24.4, 'DIN 509 E Ø25: 0,8x0,3 f2,5');
      const f = pr({ rstd: 'din509', rform: 'F', dia: 40, rload: 'fatigue' });
      assert(f.r === 1.2 && Math.abs(Math.min(...f.pts.map((q) => q.z), -30 - 0.1) + 30.1) < 0.012, 'DIN 509 F: alna t2 kadar girer');
      assert(!!pr({ pitch: 1.1 }).error && !!pr({ rstd: 'din509', dia: 1 }).error, 'Boşaltma kanalı: geçersiz giriş hata verir');
      const p = PC.State.createDefaultPreset();
      p.meta.controller = 'fanuc';
      p.operations.push(PC.State.createOperationTemplate('relief', p));
      const c = PC.Post.compileProgram(p);
      assert(c.code.includes('DIN 76-A P2.5 DIS') && /G02 X19\. Z-20\. R1\.3|G02 X19 Z-20 R1\.3|G02 X[\d.]+ Z-20\.? R1\.3/.test(c.code) && c.code.includes('G42') && c.code.includes('G40'), 'Boşaltma kanalı programa girer');
      assert(!!PC.View3D.buildMesh(p, c, {}), '3D: boşaltma kanalı');
    }

    // Çubuktan çoklu parça
    {
      const p = PC.State.createDefaultPreset();
      p.meta.controller = 'fanuc';
      const one = PC.Post.compileProgram(p);
      p.meta.barCount = 5;
      const c = PC.Post.compileProgram(p);
      const L = c.lines;
      const iCall = L.indexOf('M98 P58000'), iSub = L.findIndex((l) => l.startsWith('O8000')), iEnd = L.indexOf('M99'), iM30 = L.indexOf('M30');
      assert(iCall > 0 && iM30 > iCall && iSub > iM30 && iEnd > iSub && L[L.length - 1] === '%' && L.filter((l) => l === '%').length === 2, 'Çoklu parça: M98, M30, alt program, M99 sırası');
      assert(c.simOps.every((o) => o.lineStart > iSub && o.lineEnd < iEnd) && L[c.simOps[0].lineStart].includes('OP 1'), 'Çoklu parça: operasyon satırları alt programda');
      assert(L.includes('M00 (AYNA AC CUBUGU DAYA)') && L.slice(iSub, c.simOps[0].lineStart).includes('T0909') && Math.abs(c.totalSec - 5 * one.totalSec) < 1e-6, 'Çoklu parça: dayama ve toplam süre');
      p.operations.push(PC.State.createOperationTemplate('relief', p));
      assert(PC.Post.compileProgram(p).code.includes('PARCA KESME SON OPERASYON DEGIL'), 'Çoklu parça: kesme sonda değilse uyarır');
      p.operations.pop();
      p.meta.barFmt = 'l';
      p.meta.barOpen = 'M11'; p.meta.barClose = 'M10';
      const d = PC.Post.compileProgram(p).code;
      assert(d.includes('M98 P8000 L5') && d.includes('M11 (AYNA AC') && d.includes('M10 (AYNA KAPAT)'), 'Çoklu parça: L yazımı ve ayna kodları');
      const tl = PC.Toolpath.assignLines(c, PC.Toolpath.buildTimeline(c));
      assert(tl.segments.every((s) => s.line > iSub && s.line < iEnd), 'Çoklu parça: simülasyon satırları alt programda');
    }

    const passed = results.filter((r) => r.ok).length;
    const failed = results.filter((r) => !r.ok);
    return { total: results.length, passed, failed, results };
  }

  PC.Tests = { runAllTests };
})(typeof window !== 'undefined' ? window : globalThis);
