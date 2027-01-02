(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  function generateFacing(op, project, stockBefore, tool) {
    const M = PC.Math;
    const p = op.params || {};
    const od = stockBefore.effectiveOD;
    const startZ = stockBefore.faceZ;
    const zTarget = M.parseNum(p.zTarget, 0);
    const ap = Math.max(0.1, M.parseNum(p.ap, 0.75));
    const finAp = Math.max(0, M.parseNum(p.finAp, 0.25));
    const F = Math.max(0.01, M.parseNum(p.f, 0.18));
    const xOver = M.parseNum(p.xOver, -1.0);
    const clear = Math.max(0.5, M.parseNum(p.clear, 2));

    const total = startZ - zTarget;
    const lines = [];
    const moves = [];
    const checks = [];

    if (total <= 1e-6) {
      checks.push([false, `Alın payı yok (mevcut Z${M.fmtHuman(startZ)} ≤ hedef Z${M.fmtHuman(zTarget)})`]);
      return { lines, moves, checks, summary: 'Alın payı sıfır olduğu için paso üretilmedi.' };
    }

    const zPasses = [];
    if (finAp > 0 && total > finAp + 0.05) {
      const roughTotal = total - finAp;
      const nR = Math.max(1, Math.ceil(roughTotal / ap - 1e-9));
      const step = roughTotal / nR;
      for (let i = 1; i <= nR; i++) zPasses.push(startZ - i * step);
      zPasses.push(zTarget);
    } else {
      const nR = Math.max(1, Math.ceil(total / ap - 1e-9));
      const step = total / nR;
      for (let i = 1; i <= nR; i++) zPasses.push(startZ - i * step);
    }

    const xEntry = od + clear;
    const rEntry = xEntry / 2;
    const rOver = xOver / 2;

    moves.push({ type: 'rapid', z: startZ + clear, r: rEntry });
    lines.push(`G00 X${M.fmtCNC(xEntry)} Z${M.fmtCNC(startZ + clear)}`);

    zPasses.forEach((zp, idx) => {
      const fPass = idx === zPasses.length - 1 && finAp > 0 ? Math.max(0.04, +(F * 0.7).toFixed(3)) : F;
      lines.push(`G00 Z${M.fmtCNC(zp)}`);
      moves.push({ type: 'rapid', z: zp, r: rEntry });
      lines.push(`G01 X${M.fmtCNC(xOver)} F${M.fmtCNC(fPass)}`);
      moves.push({ type: 'feed', z: zp, r: rOver, f: fPass, cut: true });
      lines.push(`G00 Z${M.fmtCNC(zp + 1.0)}`);
      moves.push({ type: 'rapid', z: zp + 1.0, r: rOver });
      lines.push(`G00 X${M.fmtCNC(xEntry)}`);
      moves.push({ type: 'rapid', z: zp + 1.0, r: rEntry });
    });

    checks.push([true, `Alın payı ${M.fmtHuman(total)} mm → ${zPasses.length} pasoda temizlendi`]);
    checks.push([xOver <= 0, `Merkez geçişi X${M.fmtHuman(xOver)} (merkezde meme kalmaz)`]);

    return {
      lines,
      moves,
      checks,
      summary: `Alın Z+${M.fmtHuman(startZ)} → Z${M.fmtHuman(zTarget)}: ${zPasses.length} paso.`
    };
  }

  function generateContourTurning(op, project, stockBefore, tool, finishTool, nextBlockNum) {
    const M = PC.Math;
    const p = op.params || {};
    const isID = op.type === 'id_turn';
    const contourDef = isID ? project.contours.id : project.contours.od;
    const resolved = PC.Contour.resolveContour(contourDef, isID ? 'id' : 'od');
    const checks = [];
    const roughLines = [];
    const finishLines = [];
    const roughMoves = [];
    const finishMoves = [];

    if (resolved.errors.length || resolved.primitives.length === 0) {
      checks.push([false, resolved.errors[0] || 'Kontur boş veya hatalı.']);
      return {
        roughLines, finishLines, roughMoves, finishMoves,
        checks, summary: 'Kontur hatası nedeniyle yol üretilemedi.', nextBlockNum
      };
    }

    const ap = Math.max(0.15, M.parseNum(p.ap, 1.8));
    const retract = Math.max(0.1, M.parseNum(p.retract, 0.5));
    const doRough = p.doRough !== false;
    const doFinish = p.doFinish !== false;
    const uFin = doFinish ? Math.max(0, M.parseNum(p.uFin, 0.4)) : 0;
    const wFin = doFinish ? Math.max(0, M.parseNum(p.wFin, 0.15)) : 0;
    const fRough = Math.max(0.02, M.parseNum(p.fRough, 0.22));
    const fFinish = Math.max(0.02, M.parseNum(p.fFinish, 0.10));
    const clear = Math.max(0.5, M.parseNum(p.clear, 2));
    const useTNRC = p.useTNRC !== false;

    const ctrl = PC.Post ? PC.Post.getController((project.meta && project.meta.controller) || 'mori').id : ((project.meta && project.meta.controller) || 'mori');
    const cycleMode = (project.meta && project.meta.cycleMode) || 'cycle';
    const controller = PC.Post ? PC.Post.getController(ctrl) : { id: ctrl };
    const expandedOnly = controller.openOnly || ['siemens', 'okuma', 'haas'].includes(controller.id);
    const useG71 = cycleMode === 'cycle' && !expandedOnly;

    const startR = isID ? (stockBefore.idBore > 0 ? stockBefore.idBore / 2 : resolved.bounds.minR) : stockBefore.effectiveOD / 2;
    const endR = isID ? resolved.bounds.maxR : resolved.bounds.minR;
    const zFace = stockBefore.faceZ;
    const zMinLimit = resolved.bounds.minZ;

    // 1. Compute explicit roughing passes for simulation AND expanded/Siemens G-code
    const roughStartZ = Math.max(zFace, resolved.startPt[0]) + clear;
    const rAllowance = uFin / 2;
    const passRadii = [];
    if (doRough) {
      if (!isID) {
        const targetMinR = endR + rAllowance;
        if (startR > targetMinR + 0.02) {
          const n = Math.max(1, Math.ceil((startR - targetMinR) / ap - 1e-9));
          const step = (startR - targetMinR) / n;
          for (let k = 1; k <= n; k++) passRadii.push(startR - k * step);
        }
      } else {
        const targetMaxR = endR - rAllowance;
        if (targetMaxR > startR + 0.02) {
          const n = Math.max(1, Math.ceil((targetMaxR - startR) / ap - 1e-9));
          const step = (targetMaxR - startR) / n;
          for (let k = 1; k <= n; k++) passRadii.push(startR + k * step);
        }
      }
    }

    const rapidStartX = isID ? Math.max(2, stockBefore.idBore - clear) : stockBefore.effectiveOD + clear;
    const rapidStartR = rapidStartX / 2;
    const safeZStart = Math.max(zFace, resolved.startPt[0]) + clear;

    // Generate roughing simulation moves
    if (doRough && passRadii.length > 0) {
      roughMoves.push({ type: 'rapid', z: safeZStart, r: rapidStartR });
      passRadii.forEach((rc) => {
        const intervals = PC.Contour.findCutIntervalsAtR(resolved.polyline, rc, resolved.startPt[0], zMinLimit, isID);
        intervals.forEach(([zA, zB]) => {
          const zEntry = Math.min(safeZStart, zA + 1.0);
          roughMoves.push({ type: 'rapid', z: zEntry, r: rc });
          roughMoves.push({ type: 'feed', z: zB + (wFin > 0 ? wFin : 0), r: rc, f: fRough, cut: true });
          const rRet = isID ? rc - retract : rc + retract;
          roughMoves.push({ type: 'rapid', z: zB + retract + (wFin > 0 ? wFin : 0), r: rRet });
          roughMoves.push({ type: 'rapid', z: safeZStart, r: rRet });
        });
      });
      roughMoves.push({ type: 'rapid', z: safeZStart, r: rapidStartR });
    }

    // Build contour subroutine lines (with optional N-block start/end)
    const pNum = nextBlockNum;
    const contourLines = [];
    const comp = isID ? 'G41' : 'G42';
    const firstPt = resolved.primitives[0] ? resolved.primitives[0].from : resolved.startPt;

    resolved.primitives.forEach((prim, idx) => {
      const prefix = idx === 0 ? `N${pNum} ` : '';
      if (idx === 0) {
        // Fanuc G71 Type I vs Type II: Type II requires both X and Z on first block!
        const zStr = resolved.needsTypeII ? ` Z${M.fmtCNC(firstPt[0])}` : '';
        // Fanuc kılavuzu: G41/G42 çevrimden ÖNCE, G40 P-Q bloklarının DIŞINDA verilir; şekil programı telafisiz kalır
        // (aksi halde 30i/0i-F tipi kontrolcülerde PS0325 "UNAVAILABLE COMMAND IS IN SHAPE PROGRAM" alarmı çıkabilir)
        contourLines.push(`${prefix}G00 X${M.fmtCNC(firstPt[1] * 2)}${zStr}`);
        contourLines.push(`G01 Z${M.fmtCNC(firstPt[0])} F${M.fmtCNC(fFinish)}`);
      }
      if (prim.kind === 'line') {
        const isLast = idx === resolved.primitives.length - 1;
        const qPref = isLast ? `N${pNum + 10} ` : '';
        contourLines.push(`${qPref}G01 X${M.fmtCNC(prim.to[1] * 2)} Z${M.fmtCNC(prim.to[0])}`);
      } else {
        const isLast = idx === resolved.primitives.length - 1;
        const qPref = isLast ? `N${pNum + 10} ` : '';
        contourLines.push(`${qPref}${prim.dir} X${M.fmtCNC(prim.to[1] * 2)} Z${M.fmtCNC(prim.to[0])} R${M.fmtCNC(prim.R)}`);
      }
    });
    const qNum = pNum + 10;

    if (doRough) {
      roughLines.push(`G00 X${M.fmtCNC(rapidStartX)} Z${M.fmtCNC(safeZStart)}`);
      if (useG71) {
        const uSigned = isID ? -uFin : uFin;
        roughLines.push(`G71 U${M.fmtCNC(ap)} R${M.fmtCNC(retract)}`);
        roughLines.push(`G71 P${pNum} Q${qNum} U${M.fmtCNC(uSigned)} W${M.fmtCNC(wFin)} F${M.fmtCNC(fRough)}`);
        contourLines.forEach((l) => roughLines.push(l));
      } else {
        if (ctrl === 'siemens') {
          roughLines.push(`; ACILMIS KABA PASOLAR (${passRadii.length} PASO)`);
        } else {
          roughLines.push(`(ACILMIS KABA PASOLAR: ${passRadii.length} PASO)`);
        }
        passRadii.forEach((rc) => {
          const intervals = PC.Contour.findCutIntervalsAtR(resolved.polyline, rc, resolved.startPt[0], zMinLimit, isID);
          intervals.forEach(([zA, zB]) => {
            const zEntry = Math.min(safeZStart, zA + 1.0);
            const rRet = isID ? rc - retract : rc + retract;
            roughLines.push(`G00 X${M.fmtCNC(rc * 2)} Z${M.fmtCNC(zEntry)}`);
            roughLines.push(`G01 Z${M.fmtCNC(zB + wFin)} F${M.fmtCNC(fRough)}`);
            roughLines.push(`G00 X${M.fmtCNC(rRet * 2)} Z${M.fmtCNC(zB + retract + wFin)}`);
            roughLines.push(`G00 Z${M.fmtCNC(safeZStart)}`);
          });
        });
        roughLines.push(`G00 X${M.fmtCNC(rapidStartX)} Z${M.fmtCNC(safeZStart)}`);
      }
    }

    // Generate finish moves & lines
    if (doFinish) {
      const fEntryX = isID ? Math.max(2, firstPt[1] * 2 - clear) : Math.max(0, firstPt[1] * 2);
      finishMoves.push({ type: 'rapid', z: safeZStart, r: rapidStartR });
      finishMoves.push({ type: 'rapid', z: safeZStart, r: fEntryX / 2 });
      finishMoves.push({ type: 'feed', z: firstPt[0], r: firstPt[1], f: fFinish, cut: true });
      resolved.primitives.forEach((prim) => {
        if (prim.kind === 'line') {
          finishMoves.push({ type: 'feed', z: prim.to[0], r: prim.to[1], f: fFinish, cut: true });
        } else {
          finishMoves.push({ type: 'arc', z: prim.to[0], r: prim.to[1], R: prim.R, dir: prim.dir, f: fFinish, cut: true });
        }
      });
      const lastPt = resolved.endPt;
      const retractR = isID ? Math.max(1, lastPt[1] - clear) : lastPt[1] + clear;
      finishMoves.push({ type: 'rapid', z: lastPt[0], r: retractR });
      finishMoves.push({ type: 'rapid', z: safeZStart, r: rapidStartR });

      if (useG71 && doRough) {
        finishLines.push(`${useTNRC ? comp + ' ' : ''}G00 X${M.fmtCNC(rapidStartX)} Z${M.fmtCNC(safeZStart)}`);
        finishLines.push(`G70 P${pNum} Q${qNum}`);
        finishLines.push(useTNRC ? `G40 G00 X${M.fmtCNC(rapidStartX + (isID ? 0 : 2))} Z${M.fmtCNC(safeZStart + 1)}` : `G00 X${M.fmtCNC(rapidStartX)} Z${M.fmtCNC(safeZStart)}`);
      } else {
        finishLines.push(`G00 X${M.fmtCNC(rapidStartX)} Z${M.fmtCNC(safeZStart)}`);
        finishLines.push(`${useTNRC ? comp + ' ' : ''}G00 X${M.fmtCNC(firstPt[1] * 2)} Z${M.fmtCNC(safeZStart)}`);
        finishLines.push(`G01 Z${M.fmtCNC(firstPt[0])} F${M.fmtCNC(fFinish)}`);
        resolved.primitives.forEach((prim) => {
          if (prim.kind === 'line') {
            finishLines.push(`G01 X${M.fmtCNC(prim.to[1] * 2)} Z${M.fmtCNC(prim.to[0])}`);
          } else {
            finishLines.push(`${prim.dir} X${M.fmtCNC(prim.to[1] * 2)} Z${M.fmtCNC(prim.to[0])} R${M.fmtCNC(prim.R)}`);
          }
        });
        finishLines.push(`${useTNRC ? 'G40 ' : ''}G00 X${M.fmtCNC(retractR * 2)}`);
        finishLines.push(`G00 Z${M.fmtCNC(safeZStart)}`);
      }
    }

    checks.push([resolved.errors.length === 0, `${isID ? 'İç' : 'Dış'} kontur geometrisi geçerli (${resolved.primitives.length} eleman)`]);
    if (doRough) checks.push([passRadii.length > 0, `Kaba paso sayısı: ${passRadii.length} (ap=${M.fmtHuman(ap)} mm)`]);
    if (doFinish && finishTool && finishTool.noseR > 0) {
      const concaveDir = isID ? 'G03' : 'G02';
      const concaveArcs = resolved.primitives.filter((pr) => pr.kind === 'arc' && pr.dir === concaveDir);
      if (concaveArcs.length) {
        const minConcaveR = Math.min(...concaveArcs.map((a) => a.R));
        checks.push([
          finishTool.noseR <= minConcaveR + 1e-6,
          `İçbükey köşe R${M.fmtHuman(minConcaveR)} ≥ finiş uç yarıçapı R${M.fmtHuman(finishTool.noseR)}`
        ]);
      }
    }
    if (doFinish) {
      const nr = Math.max(0, M.parseNum(finishTool ? finishTool.noseR : (tool && tool.noseR), 0));
      if (useTNRC) {
        checks.push([true, `Takım burnu telafisi AÇIK (${comp}): ${useG71 && doRough ? 'G70 öncesinde verilir, G40 G70 sonrasındadır; P–Q şekil programı telafisizdir' : 'kontur öncesinde verilir, G40 çıkışta iptal edilir'}`]);
        if (!(nr > 0)) checks.push([true, '⚠ Finiş takımının uç yarıçapı 0: telafi etkisiz. Takım tablosuna uç yarıçapını gir']);
      } else {
        // Telafisiz: programlanan yol takım ucunun (hayali uç) yoludur; eğimli ve yaylı yüzeylerde uç yarıçapı ölçü hatası bırakır
        // Eğim açısı theta (Z eksenine göre) için normal yönde hata: r * (sin(theta) + cos(theta) - 1)
        let maxErr = 0;
        const pl = resolved.polyline || [];
        for (let i = 1; i < pl.length; i++) {
          const dz = Math.abs(pl[i][0] - pl[i - 1][0]), dr = Math.abs(pl[i][1] - pl[i - 1][1]);
          if (Math.hypot(dz, dr) < 0.02) continue;
          const th = Math.atan2(dr, dz);
          maxErr = Math.max(maxErr, nr * (Math.sin(th) + Math.cos(th) - 1));
        }
        checks.push([true, `Takım burnu telafisi KAPALI: yol hayali uç yoludur.${nr > 0 ? ` R${M.fmtHuman(nr)} uç yarıçapı eğimli/yaylı yüzeylerde en çok ≈${M.fmtHuman(Math.round(maxErr * 1000) / 1000)} mm ölçü hatası bırakır` : ''}${maxErr > 0.01 ? '; bu yüzeylerde telafi kullanman önerilir' : ''}`]);
      }
    }
    if (resolved.needsTypeII) checks.push([true, 'G71 Tip II (cep/alt kesim) profili algılandı']);
    if (resolved.warnings.length) {
      resolved.warnings.forEach((w) => checks.push([true, w]));
    }

    return {
      roughLines,
      finishLines,
      roughMoves,
      finishMoves,
      checks,
      resolved,
      nextBlockNum: qNum + 10,
      summary: `${isID ? 'İç' : 'Dış'} torna: ${passRadii.length} kaba paso` + (doFinish ? ` + ${useG71 && doRough ? 'G70' : 'açık yol'} finiş (U${M.fmtHuman(uFin)} W${M.fmtHuman(wFin)})` : '')
    };
  }

  function generateGroove(op, project, stockBefore, tool) {
    const M = PC.Math;
    const p = op.params || {};
    const side = p.side || 'od';
    const isID = side === 'id';
    const zStart = M.parseNum(p.zStart, -20);
    const width = Math.max(0.2, M.parseNum(p.width, 3));
    const bottomD = M.parseNum(p.bottomD, 20);
    const topD = M.parseNum(p.topD, stockBefore.currentODMax);
    const bladeW = Math.max(0.2, M.parseNum(p.bladeW, tool.width || 3));
    const peck = Math.max(0, M.parseNum(p.peck, 1.5));
    const dwellMs = Math.max(0, Math.round(M.parseNum(p.dwellMs, 250)));
    const F = Math.max(0.01, M.parseNum(p.f, 0.07));
    const clear = Math.max(0.5, M.parseNum(p.clear, 2));
    const cTop = Math.max(0, M.parseNum(p.cTop, 0));

    const lines = [];
    const moves = [];
    const checks = [];
    const warns = [];

    // [z0, z1] aralığında takımın ineceği üst çaptan taşan kontur çapı (yoksa null)
    const contour = project.contours && project.contours[side];
    const poly = contour && contour.segments && contour.segments.length ? PC.Contour.resolveContour(contour, side).polyline : [];
    function materialAt(z0, z1) {
      let worst = null;
      for (let n = 1; n < poly.length; n++) {
        const [za, ra] = poly[n - 1], [zb, rb] = poly[n];
        const lo = Math.max(z0, Math.min(za, zb)), hi = Math.min(z1, Math.max(za, zb));
        if (za === zb || lo > hi) continue;
        [lo, hi].forEach((z) => {
          const d = 2 * (ra + ((rb - ra) * (z - za)) / (zb - za));
          if (isID ? d < topD - 0.1 : d > topD + 0.1) worst = worst === null ? d : (isID ? Math.min(worst, d) : Math.max(worst, d));
        });
      }
      return worst;
    }

    if (bladeW > width + 1e-6) {
      checks.push([false, `Bıçak genişliği (${M.fmtHuman(bladeW)}) kanal genişliğinden (${M.fmtHuman(width)}) büyük.`]);
      return { lines, moves, checks, summary: 'Bıçak kanaldan geniş olduğu için üretilmedi.' };
    }

    // Left reference corner of grooving insert
    const zRight = zStart - bladeW;
    const zLeft = zStart - width;
    const stepPitch = Math.max(0.2, bladeW * 0.85);
    const span = Math.max(0, zRight - zLeft);
    const nSteps = span < 1e-5 ? 1 : Math.max(2, Math.ceil(span / stepPitch - 1e-9) + 1);
    const zPositions = [];
    for (let i = 0; i < nSteps; i++) {
      zPositions.push(nSteps === 1 ? zRight : zRight - (span * i) / (nSteps - 1));
    }

    const rTop = topD / 2;
    const rBot = bottomD / 2;
    const xApproach = isID ? Math.max(2, topD - 2 * clear) : topD + 2 * clear;
    const rApproach = xApproach / 2;

    const ctrl = PC.Post ? PC.Post.getController((project.meta && project.meta.controller) || 'mori').id : ((project.meta && project.meta.controller) || 'mori');
    const cycleMode = (project.meta && project.meta.cycleMode) || 'cycle';
    const family = PC.Post ? PC.Post.getController(ctrl).id : ctrl;
    const useG75 = cycleMode === 'cycle' && !['siemens', 'okuma', 'haas'].includes(family) && peck > 0; // Q=0: açık G01 dalma

    lines.push(`G00 X${M.fmtCNC(xApproach)} Z${M.fmtCNC(zPositions[0])}`);
    moves.push({ type: 'rapid', z: zPositions[0], r: rApproach });

    if (useG75 && peck > 0) {
      const pMicron = Math.round(peck * 1000);
      const qMicron = Math.round(stepPitch * 1000);
      lines.push(`G75 R${M.fmtCNC(0.5)}`);
      lines.push(`G75 X${M.fmtCNC(bottomD)} Z${M.fmtCNC(zLeft)} P${pMicron} Q${qMicron} F${M.fmtCNC(F)}`);
      lines.push(`G00 X${M.fmtCNC(xApproach)}`);
    }

    // Generate explicit plunge moves (used for simulation and expanded/Siemens mode)
    zPositions.forEach((zp) => {
      if (!useG75 || peck <= 0) {
        lines.push(`G00 Z${M.fmtCNC(zp)}`);
      }
      moves.push({ type: 'rapid', z: zp, r: rApproach });
      if (peck > 0) {
        const radialSpan = Math.abs(rTop - rBot);
        const nP = Math.max(1, Math.ceil(radialSpan / peck - 1e-9));
        for (let k = 1; k <= nP; k++) {
          const rTarget = isID
            ? rTop + (radialSpan * k) / nP
            : rTop - (radialSpan * k) / nP;
          moves.push({ type: 'feed', z: zp, r: rTarget, f: F, cut: true });
          if (!useG75) lines.push(`G01 X${M.fmtCNC(rTarget * 2)} F${M.fmtCNC(F)}`);
          if (k < nP) {
            const rRet = isID ? rTarget - 0.5 : rTarget + 0.5;
            moves.push({ type: 'rapid', z: zp, r: rRet });
            if (!useG75) lines.push(`G00 X${M.fmtCNC(rRet * 2)}`);
          }
        }
      } else {
        moves.push({ type: 'feed', z: zp, r: rBot, f: F, cut: true });
        if (!useG75) lines.push(`G01 X${M.fmtCNC(bottomD)} F${M.fmtCNC(F)}`);
      }
      if (dwellMs > 0 && !useG75) {
        lines.push(family === 'okuma' ? `G04 F${M.fmtCNC(dwellMs / 1000)}` : `G04 P${dwellMs}`);
      }
      moves.push({ type: 'rapid', z: zp, r: rApproach });
      if (!useG75) lines.push(`G00 X${M.fmtCNC(xApproach)}`);
    });

    // Optional top-edge 45° chamfers on both walls of the groove
    if (cTop > 0 && Math.abs(rTop - rBot) > cTop && 2 * cTop <= width + 1e-6) {
      const fCh = Math.max(0.02, +(F * 0.85).toFixed(3));
      const dTopClear = isID ? topD - 0.6 : topD + 0.6;
      const dChBot = isID ? topD + 2 * cTop : topD - 2 * cTop;
      const rChBot = dChBot / 2;
      // Right edge chamfer (cut with blade's right corner -> Z_prog = Z_edge - bladeW)
      const zRightStart = zStart + cTop + 0.3 - bladeW;
      const zRightEnd = zStart - bladeW;
      const rightWall = materialAt(zStart + 0.02, zStart + cTop + 0.3) !== null;
      const leftWall = materialAt(zLeft - cTop - 0.3, zLeft - 0.02) !== null;
      if (rightWall) warns.push('Kanalın sağında omuz var: o taraftaki pah pasosu üretilmedi.');
      if (leftWall) warns.push('Kanalın solunda omuz var: o taraftaki pah pasosu üretilmedi.');
      const markR = [lines.length, moves.length];
      lines.push(`G00 X${M.fmtCNC(xApproach)} Z${M.fmtCNC(zRightStart)}`);
      lines.push(`G00 X${M.fmtCNC(dTopClear)}`);
      lines.push(`G01 X${M.fmtCNC(dChBot)} Z${M.fmtCNC(zRightEnd)} F${M.fmtCNC(fCh)}`);
      lines.push(`G00 X${M.fmtCNC(xApproach)}`);
      moves.push({ type: 'rapid', z: zStart + cTop + 0.3, r: rApproach });
      moves.push({ type: 'rapid', z: zStart + cTop + 0.3, r: dTopClear / 2 });
      moves.push({ type: 'feed', z: zStart, r: rChBot, f: fCh, cut: true });
      moves.push({ type: 'rapid', z: zStart, r: rApproach });

      // Left edge chamfer (cut with blade's left corner -> Z_prog = Z_edge)
      if (rightWall) { lines.length = markR[0]; moves.length = markR[1]; }
      const markL = [lines.length, moves.length];
      const zLeftStart = zLeft - cTop - 0.3;
      const zLeftEnd = zLeft;
      lines.push(rightWall ? `G00 X${M.fmtCNC(xApproach)} Z${M.fmtCNC(zLeftStart)}` : `G00 Z${M.fmtCNC(zLeftStart)}`);
      lines.push(`G00 X${M.fmtCNC(dTopClear)}`);
      lines.push(`G01 X${M.fmtCNC(dChBot)} Z${M.fmtCNC(zLeftEnd)} F${M.fmtCNC(fCh)}`);
      lines.push(`G00 X${M.fmtCNC(xApproach)}`);
      moves.push({ type: 'rapid', z: zLeftStart, r: rApproach });
      moves.push({ type: 'rapid', z: zLeftStart, r: dTopClear / 2 });
      moves.push({ type: 'feed', z: zLeftEnd, r: rChBot, f: fCh, cut: true });
      moves.push({ type: 'rapid', z: zLeftEnd, r: rApproach });
      if (leftWall) { lines.length = markL[0]; moves.length = markL[1]; }
    }

    // Kontur denetimi: takım bitmiş parçaya girmesin (bıçağın kapladığı Z aralığı dahil)
    const bad = materialAt(zLeft + 0.02, zStart - 0.02);
    if (bad !== null) {
      checks.push([false, `Kanal üst çapı Ø${M.fmtHuman(topD)}, kontur bu bölgede Ø${M.fmtHuman(bad)}: takım malzemeye girer. Kanal Z konumunu, genişliğini veya üst çapını düzeltin.`]);
      return { lines: [], moves: [], checks, warns, summary: 'Kanal konturla çakıştığı için üretilmedi.' };
    }

    if (isID) M.boreSafe(lines, moves, Math.max(2, clear));

    checks.push([true, `Kanal Ø${M.fmtHuman(bottomD)}, genişlik ${M.fmtHuman(width)} mm (${zPositions.length} dalma)`]);
    checks.push([bladeW <= width + 1e-6, `Bıçak genişliği (${M.fmtHuman(bladeW)}) uygun`]);
    if (cTop > 0) checks.push([2 * cTop <= width + 1e-6, `Kanal üst pah C${M.fmtHuman(cTop)} genişliğe sığıyor`]);

    return { warns,
      lines,
      moves,
      checks,
      summary: `${isID ? 'İç' : 'Dış'} kanal: Z${M.fmtHuman(zStart)}..${M.fmtHuman(zLeft)}, dip Ø${M.fmtHuman(bottomD)}, ${zPositions.length} dalma` + (cTop > 0 ? `, C${M.fmtHuman(cTop)} pah.` : '.')
    };
  }

  // G32 Talaş Kırma: salınımlı pasolar (yalnız dış diş, G32 destekleyen kontrol)
  function generateChipThread(op, project, g) {
    const M = PC.Math;
    const p = op.params;
    const CT = PC.ChipThread;
    const fail = (msg) => ({
      lines: ['(G32 TALAS KIRMA HATA, OZETE BAKIN)'], moves: [], checks: [[false, msg]], summary: 'G32 Talaş Kırma: ' + msg,
      error: msg
    });

    const zTop = Math.min(0, g.zStart);
    if (!(g.zEnd < zTop)) return fail('Bitiş Z, başlangıçtan küçük olmalı.');
    let table = CT.parseTable(p.apTable);
    const manual = !!table;
    if (manual) {
      if (table.length < 3 || table.some((v, i) => !(v > (i ? table[i - 1] : 0)))) {
        return fail('ap tablosu artan, en az 3 pozitif değer olmalı.');
      }
    } else {
      table = CT.autoTable(g.H, g.passes, g.firstCut);
    }
    // kısmi profil uç tepeyi kesmez: fazla malzeme uygulanmaz
    const extra = g.insert === 'partial' ? 0 : Math.max(0, M.parseNum(p.chipExtra, 0));
    // dış: hazır mil çapı. iç: ön delik çapı (nihai X = nominal çap)
    const od = g.isID ? r(g.majorD - 2 * g.H - extra) : g.majorD + extra;
    // Otomatik tablo fazla malzemeyi de kapsar: diş dibi değişmez
    if (!manual && extra > 0) table = CT.autoTable(g.H + extra / 2, g.passes, g.firstCut);
    const final = table[table.length - 1];
    if (!(g.isID ? od > 0 : od - 2 * final > 0)) return fail('Diş derinliği çaptan büyük.');
    if (p.chipOutput === 'macro') {
      if (!['fanuc', 'mori', 'doosan', 'haas'].includes(g.ctrl)) return fail('Makro çıktısı yalnız Fanuc tipi (Fanuc, Mori, Doosan) kontrolde; düz kod seçin.');
      if (table.length > 90) return fail('Makro için ap tablosu en fazla 90 satır olabilir.');
    }
    const idRet = Math.max(0, M.parseNum(p.idRet, 1));
    const xOut = g.isID ? r(od - idRet) : od + 2 * g.clear;
    if (!(xOut > 0)) return fail('Geri çekilme çapı sıfırdan büyük olmalı.');
    const asMacro = p.chipOutput === 'macro';
    const prog = CT.program({
      od, internal: g.isID, table, pitch: g.pitch, zTop, zEnd: g.zEnd, zStart: g.zStart, mode: p.chipBreak,
      lastFine: p.chipLast !== 'no', flank: Math.max(0, g.angle / 2 - 1), xOut, asMacro, fmt: (v) => M.fmtCNC(v)
    });
    const code = ['(G32 TALAS KIRMA ' + String(p.chipBreak).toUpperCase() + (asMacro ? ' MAKRO)' : ')'), ...(g.isID ? [`(IC DIS, ON DELIK CAPI ${M.fmtCNC(od)})`] : []), ...prog.lines];
    const moves = prog.moves;

    let maxInc = 0;
    table.forEach((v, i) => { maxInc = Math.max(maxInc, v - (i ? table[i - 1] : 0)); });
    const checks = [
      [g.zStart >= 2 * g.pitch - 1e-6, `Giriş Z ≥ 2 × hatve (${M.fmtHuman(g.zStart)} / ${M.fmtHuman(2 * g.pitch)})`],
      [maxInc <= g.firstCut + 1e-6, `En büyük paso artışı ${M.fmtHuman(r(maxInc))} ≤ ilk paso ${M.fmtHuman(g.firstCut)} mm (salınımda anlık talaş yaklaşık 2 katına çıkar)`],
      [Math.abs(final - (g.H + extra / 2)) <= 0.1, `Nihai derinlik ${M.fmtHuman(final)} mm, profil ${M.fmtHuman(r(g.H + extra / 2))} mm`],
      [true, 'Diş sonunda boşaltma kanalı gerekli; ilk denemeyi parçadan uzakta boşta yapın']
    ];
    if (g.isID) {
      checks.push([true, `Ön delik Ø${M.fmtHuman(od)}, geri çekilme X${M.fmtHuman(xOut)}`]);
      checks.push([Math.abs(od + 2 * final - g.majorD) <= 0.05, `Nihai çap X${M.fmtHuman(r(od + 2 * final))}, nominal ${M.fmtHuman(g.majorD)}`]);
      checks.push(...CT.barCheck(od, xOut, M.parseNum(p.barD, 0), M.parseNum(p.barF, 0), M.parseNum(p.barL, 0), Math.abs(g.zEnd)));
    } else if (g.majorD < 12) {
      checks.push([false, 'M12 altında salınımlı kesmede parça esneyebilir']);
    }
    if (p.chipOutput === 'macro') checks.push([true, 'Makro: Custom Macro B gerekir, #1–#36 ve #101 sonrası değişkenleri kullanır']);
    return {
      lines: code, moves, checks,
      summary: `G32 talaş kırmalı ${g.isID ? 'iç' : 'dış'} diş Ø${M.fmtHuman(g.majorD)}x${M.fmtHuman(g.pitch)}, ${table.length - 1} salınımlı + 2 düz paso.`
    };
  }
  const r = (v) => Math.round(v * 1000) / 1000;

  // Diş yöntemi: 'g76', 'g92', 'g32' (düz), 'chip' (talaş kırmalı).
  function threadMethod(p, project) {
    if (['g76', 'g76a', 'g92', 'g32', 'chip'].includes(p.method)) return p.method;
    if (p.method !== 'cycle' && p.chipBreak && p.chipBreak !== 'none') return 'chip';
    // eski projeler: G76/G92 ayrımı o zamanki program ayarından gelir
    const meta = (project && project.meta) || {};
    return (meta.cycleMode || 'cycle') === 'cycle' && meta.controller !== 'siemens' ? 'g76' : 'g92';
  }

  function generateThread(op, project, stockBefore) {
    const M = PC.Math;
    const p = op.params || {};
    const side = p.side || 'od';
    const isID = side === 'id';
    const spec = PC.Threads.getThreadSpec(p.std || 'M', p.specName || 'M20');
    const customPitch = M.parseNum(p.customPitch, null);
    const pitch = customPitch && customPitch > 0 ? customPitch : spec.P;
    const form = PC.Threads.threadForm(p.std || 'M');
    const angle = { W: 55, T: 30, A: 29 }[form] || 60;
    const stop = (msg) => ({ lines: ['(DIS HATASI, OZETE BAKIN)'], moves: [], checks: [[false, msg]], summary: msg, error: msg });
    if (p.std !== 'MAN' && p.specName && spec.name !== p.specName && !(customPitch > 0)) return stop('Ölçü tabloda yok: ' + p.specName);
    if (p.std === 'NPT' && (p.shape !== 'kd' || (project.meta || {}).controller === 'siemens')) return stop('NPT koniktir: Hızlı Araçlar > Konik diş kullanın.');
    const majorD = Math.max(1, M.parseNum(p.majorD, spec.D));
    const zStart = M.parseNum(p.zStart, 2);
    const zEnd = M.parseNum(p.zEnd, -20);
    const passes = Math.max(1, Math.round(M.parseNum(p.passes, 6)));
    const springPasses = Math.max(0, Math.min(9, Math.round(M.parseNum(p.springPasses, 2))));
    const minCut = Math.max(0.02, M.parseNum(p.minCut, 0.08));
    const finishCut = Math.max(0.01, M.parseNum(p.finishCut, 0.04));
    const firstCut = Math.max(0.05, M.parseNum(p.firstCut, 0.35));
    const chamferPull = Math.max(0, Math.min(9.9, M.parseNum(p.chamferPull, 1.0)));
    const clear = Math.max(1, M.parseNum(p.clear, 3));

    let H = PC.Threads.threadDepth(form, side, pitch);

    const ctrl = PC.Post ? PC.Post.getController((project.meta && project.meta.controller) || 'mori').id : ((project.meta && project.meta.controller) || 'mori');
    const family = PC.Post ? PC.Post.getController(ctrl).id : ctrl;
    const useG76 = threadMethod(p, project) === 'g76' && !['siemens', 'okuma', 'haas'].includes(family);

    // Uç tipi: 'std' eski davranış; 'full' / 'partial' derinliği uca göre belirler (dış diş)
    const insert = p.insert === 'full' || p.insert === 'partial' ? p.insert : 'std';
    const noseR = M.parseNum(p.noseR, 0);
    const insertChecks = [];
    if (insert !== 'std') {
      const depth = PC.ChipThread.insertDepth(insert, pitch, angle, noseR, isID);
      if (depth === null) {
        insertChecks.push([false, 'Uç seçimi yalnız 60°/55° dişte uygulanır; standart derinlik kullanıldı']);
      } else if (insert === 'partial' && !(noseR > 0 && depth > 0)) {
        insertChecks.push([false, 'Kısmi profil uçta burun radyüsünü girin; standart derinlik kullanıldı']);
      } else {
        H = Math.round(depth * 1000) / 1000;
        if (insert === 'full') {
          insertChecks.push([true, `Tam profil uç (hatveye özel): derinlik ${M.fmtHuman(H)} mm; tepeyi de işlemek için ${isID ? 'deliği küçük bırakın' : 'çapta fazla malzeme bırakın'}`]);
        } else {
          const rMin = isID && angle !== 55 ? 0 : 0.125 * pitch, rMax = (angle === 55 ? 0.1373 : (isID ? 0.0722 : 0.1443)) * pitch;
          insertChecks.push([true, `Kısmi profil uç R${M.fmtHuman(noseR)}: derinlik ${M.fmtHuman(H)} mm; ${isID ? 'deliği' : 'dış çapı'} önceden ölçüsünde işleyin`]);
          insertChecks.push([noseR >= rMin - 0.001 && noseR <= rMax + 0.001, `Burun radyüsü ${M.fmtHuman(noseR)} mm, uygun aralık ${M.fmtHuman(Math.round(rMin * 1000) / 1000)}–${M.fmtHuman(Math.round(rMax * 1000) / 1000)} mm`]);
        }
      }
    }

    const D1 = form === 'T' || form === 'A' ? majorD - pitch : majorD - 2 * H; // iç dişte delik çapı
    const targetD = isID ? D1 + 2 * H : majorD - 2 * H;
    const startD = isID ? D1 - 1 : majorD + 2 * clear;
    const startR = Math.max(0.5, startD / 2);
    const method = threadMethod(p, project);
    // The supplied LB25 post uses the native G71 threading cycle.
    if ((project.meta || {}).controller === 'okuma_lb25' &&
        (p.nativeCycle || 'g71') === 'g71' && (!p.shape || p.shape === 'dd') &&
        M.parseNum(p.N, 1) <= 1 && method !== 'chip' && method !== 'g32') {
      const cycleMode = Math.round(M.parseNum(p.lbCycleMode, 1));
      const mode = ({ 1: 'M32', 2: 'M34', 3: 'M33' })[cycleMode] || 'M32';
      const lines = [
        `G00 X${M.fmtCNC(startD)} Z${M.fmtCNC(zStart)}`,
        `G71 X${M.fmtCNC(targetD)} Z${M.fmtCNC(zEnd)} H${M.fmtCNC(2 * H)} D${M.fmtCNC(2 * firstCut)} F${M.fmtCNC(pitch)} ${mode} M75 M22`,
        `G00 X${M.fmtCNC(startD)} Z${M.fmtCNC(zStart)}`
      ];
      const moves = [{ type: 'rapid', z: zStart, r: startR }];
      for (let k = 1; k <= passes + springPasses; k++) {
        const depth = k <= passes ? Math.max(0, H - finishCut) * Math.sqrt(k / passes) : H;
        const r = isID ? D1 / 2 + depth : majorD / 2 - depth;
        moves.push({ type: 'rapid', z: zStart, r }, { type: 'feed', z: zEnd, r, f: pitch, cut: true },
          { type: 'rapid', z: zEnd, r: startR }, { type: 'rapid', z: zStart, r: startR });
      }
      return { lines, moves, checks: insertChecks.concat([
        [zEnd < zStart, 'Diş bitişi başlangıçtan küçük olmalı.'],
        [pitch > 0 && targetD > 0, 'Hatve ve hedef çap geçerli olmalı.']
      ]), summary: 'LB25 G71 diş çevrimi' };
    }
    if (method === 'chip') {
      const cp = { ...p, ...(['okuma', 'siemens'].includes(family) ? { chipOutput: 'lines' } : {}), chipBreak: p.chipBreak && p.chipBreak !== 'none' ? p.chipBreak : 'normal' };
      const res = generateChipThread({ ...op, params: cp }, project, { isID, ctrl: family, H, pitch, angle, majorD, zStart, zEnd, passes, firstCut, clear, insert });
      res.checks = insertChecks.concat(res.checks);
      return res;
    }

    if (family !== 'siemens' && PC.ThreadCycles) {
      const zA = Math.min(0, zStart), has = (v) => v !== undefined && v !== '', or = (v, d) => (has(v) ? v : d), pos = (v) => (Number(v) > 0 ? v : '');
      const res = PC.ThreadCycles.calcThreadTurn({
        side, shape: p.shape || 'dd', cycle: ['okuma', 'haas'].includes(family) ? 'g32' : method, std: p.std || 'M', name: p.specName || 'M20', manForm: p.manForm || 'M',
        D: pos(p.majorD), P: pos(p.customPitch), N: p.N, shift: p.shift || 'z', taperN: or(p.taperN, 16), taperDir: p.taperDir || 'b',
        zA, L: zA - zEnd, lin: zStart - zA, h: pos(p.h), ang: p.ang || 'auto', dq: pos(p.firstCut), dmin: p.minCut, fin: p.finishCut,
        mfin: or(p.springPasses, 1), chamfer: or(p.chamfer, Math.round(chamferPull * 10)), method: p.cutP || '1', clr: or(p.clear, 2),
        hand: p.hand || 'R', rpm: or(p.rpm, 900), insert, noseR: p.noseR, zmax: p.zmax
      });
      if (res.error) return stop(res.error);
      // devir satırını program başlığı verir; sol dişte yön değiştirmek için durdurulup yeniden verilir
      const out = res.lines.flatMap((l) => (/^G97 /.test(l) ? (p.hand === 'L' ? ['M05', l] : []) : [l]));
      return { lines: out, moves: res.moves, checks: res.checks, warns: res.warns, summary: res.info[0] + '. ' + res.info[3] };
    }

    const lines = [];
    const moves = [];
    const checks = insertChecks.slice();

    lines.push(`G00 X${M.fmtCNC(startD)} Z${M.fmtCNC(zStart)}`);
    moves.push({ type: 'rapid', z: zStart, r: startR });

    if (useG76) {
      const pSpr = String(springPasses).padStart(2, '0');
      const pCh = String(Math.round(chamferPull * 10)).padStart(2, '0');
      const pAng = String(Math.round(angle)).padStart(2, '0');
      const qMin = Math.round(minCut * 1000);
      const hMicron = Math.round(H * 1000);
      const qFirst = Math.round(firstCut * 1000);
      lines.push(`G76 P${pSpr}${pCh}${pAng} Q${qMin} R${M.fmtCNC(finishCut)}`);
      lines.push(`G76 X${M.fmtCNC(targetD)} Z${M.fmtCNC(zEnd)} P${hMicron} Q${qFirst} F${M.fmtCNC(pitch)}`);
    } else if (method === 'g32' || family === 'siemens') {
      lines.push(ctrl === 'siemens' ? '; G33 DIS PASOLARI' : '(G32 DUZ DIS PASOLARI)');
    } else {
      lines.push(ctrl === 'siemens' ? `; DIS PASOLARI (${passes} + ${springPasses} yay)` : `(G92 DIS PASOLARI)`);
    }

    // Compute actual radial cutting depths for simulator & expanded G92 mode
    const roughH = Math.max(0, H - finishCut);
    for (let k = 1; k <= passes + springPasses; k++) {
      const depth = k <= passes
        ? roughH * Math.sqrt(k / passes)
        : H;
      const dPass = isID
        ? D1 + 2 * depth
        : majorD - 2 * depth;
      const rPass = dPass / 2;
      if (method === 'g32' || family === 'siemens') {
        lines.push(`G00 X${M.fmtCNC(dPass)}`,
          ctrl === 'siemens' ? `G33 Z${M.fmtCNC(zEnd)} K${M.fmtCNC(pitch)}` : `G32 Z${M.fmtCNC(zEnd)} F${M.fmtCNC(pitch)}`,
          `G00 X${M.fmtCNC(startD)}`, `G00 Z${M.fmtCNC(zStart)}`);
      } else if (!useG76) {
        lines.push(`G92 X${M.fmtCNC(dPass)} Z${M.fmtCNC(zEnd)} F${M.fmtCNC(pitch)}`);
      }
      moves.push({ type: 'rapid', z: zStart, r: rPass });
      moves.push({ type: 'feed', z: zEnd, r: rPass, f: pitch, cut: true });
      moves.push({ type: 'rapid', z: zEnd, r: startR });
      moves.push({ type: 'rapid', z: zStart, r: startR });
    }

    lines.push(`G00 X${M.fmtCNC(startD)} Z${M.fmtCNC(zStart)}`);

    checks.push([zEnd < zStart, `Diş boyu Z${M.fmtHuman(zStart)} → Z${M.fmtHuman(zEnd)}`]);
    checks.push([pitch > 0, `Hatve P=${M.fmtHuman(pitch)} mm, diş yüksekliği H=${M.fmtHuman(H)} mm`]);
    checks.push([targetD > 0, `Hedef diş dibi/üstü Ø${M.fmtHuman(targetD)} mm`]);

    return {
      lines,
      moves,
      checks,
      summary: `${isID ? 'İç' : 'Dış'} diş Ø${M.fmtHuman(majorD)}x${M.fmtHuman(pitch)} → hedef Ø${M.fmtHuman(targetD)} (${passes}+${springPasses} paso).`
    };
  }

  function generatePartOff(op, project, stockBefore, tool) {
    const M = PC.Math;
    const p = op.params || {};
    const partZ = M.parseNum(p.partZ, -(project.stock.partLen || 50));
    const od = Math.max(2, M.parseNum(p.od, stockBefore.currentODMax));
    const chLen = Math.max(0, M.parseNum(p.chamferLen, 1.0));
    const chAng = M.clamp(M.parseNum(p.chamferAng, 45), 5, 85);
    const bladeW = Math.max(0.5, M.parseNum(p.bladeW, tool.width || 3.0));
    const refCorner = p.refCorner === 'r' ? 'r' : 'l';
    const endX = M.parseNum(p.endX, -1.0);
    const fChamfer = Math.max(0.01, M.parseNum(p.fChamfer, 0.08));
    const fPart = Math.max(0.01, M.parseNum(p.fPart, 0.06));
    const clear = Math.max(0.5, M.parseNum(p.clear, 2));
    const rn = Math.max(0, M.parseNum(tool.noseR, 0.2));

    const zRef = refCorner === 'r' ? bladeW : 0;
    const xAp = od + 2 * clear;
    const rAp = xAp / 2;

    const lines = [];
    const moves = [];
    const checks = [];

    if (chLen > 0) {
      const chRad = chLen * Math.tan((chAng * M.PI) / 180);
      const dSmall = Math.max(0, od - 2 * chRad);
      const zStart = partZ + zRef - chLen - 0.5;
      const zChamferStart = partZ + zRef;
      const zChamferEnd = partZ + zRef - chLen;

      // Plunge slightly above chamfer diameter, back out, then cut rear chamfer into parting slot
      const xPre = Math.max(0, dSmall - 0.5);
      lines.push(`G00 X${M.fmtCNC(xAp)} Z${M.fmtCNC(partZ + zRef)}`);
      moves.push({ type: 'rapid', z: partZ + zRef, r: rAp });
      lines.push(`G01 X${M.fmtCNC(xPre)} F${M.fmtCNC(fPart)}`);
      moves.push({ type: 'feed', z: partZ + zRef, r: xPre / 2, f: fPart, cut: true });
      lines.push(`G00 X${M.fmtCNC(xAp)}`);
      moves.push({ type: 'rapid', z: partZ + zRef, r: rAp });
      lines.push(`G00 Z${M.fmtCNC(zStart)}`);
      moves.push({ type: 'rapid', z: zStart, r: rAp });
      lines.push(`G01 X${M.fmtCNC(od)} Z${M.fmtCNC(zChamferEnd)} F${M.fmtCNC(fChamfer)}`);
      moves.push({ type: 'feed', z: zChamferEnd, r: od / 2, f: fChamfer, cut: true });
      lines.push(`G01 X${M.fmtCNC(dSmall)} Z${M.fmtCNC(zChamferStart)}`);
      moves.push({ type: 'feed', z: zChamferStart, r: dSmall / 2, f: fChamfer, cut: true });
      lines.push(`G01 X${M.fmtCNC(endX)} F${M.fmtCNC(fPart)}`);
      moves.push({ type: 'feed', z: zChamferStart, r: endX / 2, f: fPart, cut: true });
      lines.push(`G00 X${M.fmtCNC(xAp)}`);
      moves.push({ type: 'rapid', z: zChamferStart, r: rAp });
    } else {
      lines.push(`G00 X${M.fmtCNC(xAp)} Z${M.fmtCNC(partZ + zRef)}`);
      moves.push({ type: 'rapid', z: partZ + zRef, r: rAp });
      lines.push(`G01 X${M.fmtCNC(endX)} F${M.fmtCNC(fPart)}`);
      moves.push({ type: 'feed', z: partZ + zRef, r: endX / 2, f: fPart, cut: true });
      lines.push(`G00 X${M.fmtCNC(xAp)}`);
      moves.push({ type: 'rapid', z: partZ + zRef, r: rAp });
    }

    checks.push([bladeW > 0, `Bıçak genişliği ${M.fmtHuman(bladeW)} mm (referans: ${refCorner === 'r' ? 'sağ köşe' : 'sol köşe'})`]);
    checks.push([endX <= Math.max(0, stockBefore.idBore), `Kesme sonu X${M.fmtHuman(endX)} parçayı ayırıyor`]);

    return {
      lines,
      moves,
      checks,
      summary: `Z${M.fmtHuman(partZ)}'de parça kesme` + (chLen > 0 ? ` + ${M.fmtHuman(chLen)}x${M.fmtHuman(chAng)}° arka pah.` : '.')
    };
  }

  PC.Turning = {
    threadMethod,
    generateFacing,
    generateContourTurning,
    generateGroove,
    generateThread,
    generatePartOff
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Turning;
  }
})(typeof window !== 'undefined' ? window : globalThis);


