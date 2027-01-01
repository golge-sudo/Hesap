(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  // Anahtar adı eski sürümden kalma; kayıtlı projeler kaybolmasın diye DEĞİŞTİRME.
  const STORAGE_KEY = 'pocketcam_mapps_project_v1';

  const DEFAULT_TOOLS = [
    { id: 't1', slot: 'T0101', name: 'Dış Kaba (CNMG 120408)', kind: 'od_rough', noseR: 0.8, tip: 3, width: 0, dia: 0 },
    { id: 't2', slot: 'T0202', name: 'Dış Finiş (DNMG 150404)', kind: 'od_finish', noseR: 0.4, tip: 3, width: 0, dia: 0 },
    { id: 't3', slot: 'T0303', name: 'İç Torna (S16Q-SCLCR R0.4)', kind: 'id_turn', noseR: 0.4, tip: 2, width: 0, dia: 16 },
    { id: 't4', slot: 'T0404', name: 'Kanal / Kesme Bıçağı (W3.0)', kind: 'groove_part', noseR: 0.2, tip: 3, width: 3.0, dia: 0 },
    { id: 't5', slot: 'T0505', name: 'Dış Diş Kalemi (ISO 60°)', kind: 'thread', noseR: 0.15, tip: 3, width: 0, dia: 0 },
    { id: 't6', slot: 'T0606', name: 'Merkez / Alın Matkap Ø12', kind: 'drill', noseR: 0, tip: 0, width: 0, dia: 12 },
    { id: 't7', slot: 'T0707', name: 'Kılavuz M6x1.0', kind: 'tap', noseR: 0, tip: 0, width: 0, dia: 6 },
    { id: 't8', slot: 'T0808', name: 'Canlı Parmak Freze Ø8', kind: 'live_mill', noseR: 0, tip: 0, width: 0, dia: 8 }
  ];

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8);
  }

  function createDefaultPreset() {
    return {
      version: 1,
      meta: {
        programNumber: '0001',
        partName: 'HIDROLIK_MIL_01',
        controller: 'mori',
        cycleMode: 'cycle',
        coolant: 'M08',
        maxRpm: 3500,
        safeX: 120,
        safeZ: 50
      },
      stock: {
        type: 'solid',
        od: 50,
        id: 0,
        hexS: 46,
        partLen: 52,
        faceAllow: 1.5,
        chuckZ: -70,
        chuckJawDia: 68,
        material: 'steel'
      },
      tools: JSON.parse(JSON.stringify(DEFAULT_TOOLS)),
      contours: {
        od: {
          startX: 0,
          startZ: 0,
          segments: [
            { id: 's1', type: 'line', mode: 'xz', x: 24, z: 0, a: 0, cornerType: 'chamfer', cornerVal: 1.5 },
            { id: 's2', type: 'line', mode: 'xz', x: 24, z: -22, a: 0, cornerType: 'none', cornerVal: 0 },
            { id: 's3', type: 'line', mode: 'xz', x: 36, z: -22, a: 0, cornerType: 'radius', cornerVal: 2 },
            { id: 's4', type: 'line', mode: 'xz', x: 36, z: -38, a: 0, cornerType: 'chamfer', cornerVal: 1 },
            { id: 's5', type: 'line', mode: 'xz', x: 46, z: -38, a: 0, cornerType: 'radius', cornerVal: 1.5 },
            { id: 's6', type: 'line', mode: 'xz', x: 46, z: -55, a: 0, cornerType: 'none', cornerVal: 0 }
          ]
        },
        id: {
          enabled: false,
          startX: 20,
          startZ: 0,
          segments: [
            { id: 'id1', type: 'line', mode: 'xz', x: 20, z: -20, a: 0, cornerType: 'none', cornerVal: 0 },
            { id: 'id2', type: 'line', mode: 'xz', x: 16, z: -20, a: 0, cornerType: 'none', cornerVal: 0 },
            { id: 'id3', type: 'line', mode: 'xz', x: 16, z: -35, a: 0, cornerType: 'none', cornerVal: 0 }
          ]
        }
      },
      operations: [
        {
          id: 'op1',
          type: 'face',
          name: 'Alın Tornalama',
          enabled: true,
          toolId: 't1',
          params: { ap: 0.75, finAp: 0.25, f: 0.18, vc: 180, xOver: -1.0, zTarget: 0, clear: 2 }
        },
        {
          id: 'op2',
          type: 'od_turn',
          name: 'Dış Çap Kaba + Finiş',
          enabled: true,
          toolId: 't1',
          finishToolId: 't2',
          params: {
            doRough: true,
            doFinish: true,
            ap: 1.8,
            retract: 0.5,
            uFin: 0.4,
            wFin: 0.15,
            fRough: 0.24,
            fFinish: 0.10,
            vcRough: 180,
            vcFinish: 220,
            clear: 2
          }
        },
        {
          id: 'op3',
          type: 'groove',
          name: 'Diş Dibine Emniyet Kanalı',
          enabled: true,
          toolId: 't4',
          params: {
            side: 'od',
            zStart: -19,
            width: 3.0,
            bottomD: 20.5,
            topD: 24,
            bladeW: 3.0,
            peck: 1.5,
            dwellMs: 250,
            cTop: 0.3,
            f: 0.07,
            vc: 110,
            clear: 2
          }
        },
        {
          id: 'op4',
          type: 'thread',
          name: 'Dış Diş Çekme (M24x1.5)',
          enabled: true,
          toolId: 't5',
          params: {
            side: 'od',
            std: 'MF',
            specName: 'M24x2',
            customPitch: 1.5,
            majorD: 24,
            zStart: 5,
            zEnd: -19.5,
            passes: 6,
            springPasses: 2,
            minCut: 0.08,
            finishCut: 0.04,
            firstCut: 0.35,
            angle: 60,
            chamferPull: 1.0,
            rpm: 900,
            clear: 3
          }
        },
        {
          id: 'op5',
          type: 'polygon',
          name: 'G112 Altıgen Baş (SW 36)',
          enabled: true,
          toolId: 't8',
          params: {
            io: 'o',
            st: '1',
            lead: '1',
            n: 6,
            s: 36,
            raw: 46,
            c0: 0,
            d: 8,
            f: 160,
            cd: 'p',
            pay: 0.5,
            ap: 4,
            zs: 2,
            z0: -38,
            z1: -50,
            pt: 'r',
            pd: 4,
            fp: 0.2,
            rpm: 2800
          }
        },
        {
          id: 'op6',
          type: 'partoff',
          name: 'Arka Pah + Parça Kesme',
          enabled: true,
          toolId: 't4',
          params: {
            partZ: -52,
            od: 46,
            chamferLen: 1.2,
            chamferAng: 45,
            bladeW: 3.0,
            refCorner: 'l',
            endX: -1.0,
            fChamfer: 0.08,
            fPart: 0.06,
            vc: 110,
            clear: 2
          }
        }
      ]
    };
  }

  function createBushingPreset() {
    return {
      version: 1,
      meta: {
        programNumber: '0002',
        partName: 'FLANSLI_BURC_02',
        controller: 'fanuc',
        cycleMode: 'cycle',
        coolant: 'M08',
        maxRpm: 3500,
        safeX: 120,
        safeZ: 50
      },
      stock: {
        type: 'solid',
        od: 60,
        id: 0,
        hexS: 50,
        partLen: 36,
        faceAllow: 1.5,
        chuckZ: -58,
        chuckJawDia: 75,
        material: 'aluminum'
      },
      tools: JSON.parse(JSON.stringify(DEFAULT_TOOLS)),
      contours: {
        od: {
          startX: 18,
          startZ: 0,
          segments: [
            { id: 'b1', type: 'line', mode: 'xz', x: 40, z: 0, a: 0, cornerType: 'chamfer', cornerVal: 1.0 },
            { id: 'b2', type: 'line', mode: 'xz', x: 40, z: -22, a: 0, cornerType: 'radius', cornerVal: 2.0 },
            { id: 'b3', type: 'line', mode: 'xz', x: 56, z: -22, a: 0, cornerType: 'chamfer', cornerVal: 1.0 },
            { id: 'b4', type: 'line', mode: 'xz', x: 56, z: -39, a: 0, cornerType: 'none', cornerVal: 0 }
          ]
        },
        id: {
          enabled: true,
          startX: 26,
          startZ: 0,
          segments: [
            { id: 'bi1', type: 'line', mode: 'xz', x: 26, z: -18, a: 0, cornerType: 'none', cornerVal: 0 },
            { id: 'bi2', type: 'line', mode: 'xz', x: 20, z: -18, a: 0, cornerType: 'none', cornerVal: 0 },
            { id: 'bi3', type: 'line', mode: 'xz', x: 20, z: -38, a: 0, cornerType: 'none', cornerVal: 0 }
          ]
        }
      },
      operations: [
        {
          id: 'bop1',
          type: 'face',
          name: 'Alın Tornalama',
          enabled: true,
          toolId: 't1',
          params: { ap: 1.0, finAp: 0.25, f: 0.22, vc: 350, xOver: -1.0, zTarget: 0, clear: 2 }
        },
        {
          id: 'bop2',
          type: 'drill',
          name: 'Merkez Ön Delik Ø18',
          enabled: true,
          toolId: 't6',
          params: {
            dir: 'face',
            n: 1,
            a0: 0,
            pcd: 0,
            z0: 0,
            partD: 60,
            zPos: -10,
            radRUnit: 'R',
            D: 18,
            dep: 38,
            bt: 2,
            ta: 118,
            qq: 6,
            cs: 5,
            rc: 2,
            vc: 110,
            nx: 3500,
            fz: 0.14
          }
        },
        {
          id: 'bop3',
          type: 'od_turn',
          name: 'Dış Çap Kaba + Finiş',
          enabled: true,
          toolId: 't1',
          finishToolId: 't2',
          params: {
            doRough: true,
            doFinish: true,
            ap: 2.2,
            retract: 0.5,
            uFin: 0.4,
            wFin: 0.15,
            fRough: 0.28,
            fFinish: 0.10,
            vcRough: 350,
            vcFinish: 420,
            clear: 2
          }
        },
        {
          id: 'bop4',
          type: 'id_turn',
          name: 'İç Çap Kaba + Finiş',
          enabled: true,
          toolId: 't3',
          finishToolId: 't3',
          params: {
            doRough: true,
            doFinish: true,
            ap: 1.2,
            retract: 0.4,
            uFin: 0.3,
            wFin: 0.1,
            fRough: 0.16,
            fFinish: 0.08,
            vcRough: 240,
            vcFinish: 300,
            clear: 2
          }
        },
        {
          id: 'bop5',
          type: 'drill',
          name: 'Alın Delikleri (6x Ø5.0)',
          enabled: true,
          toolId: 't6',
          params: {
            dir: 'face',
            n: 6,
            a0: 0,
            pcd: 48,
            z0: -22,
            partD: 56,
            zPos: -10,
            radRUnit: 'R',
            D: 5.0,
            dep: 14,
            bt: 1,
            ta: 118,
            qq: 4,
            cs: 5,
            rc: 2,
            vc: 60,
            nx: 4000,
            fz: 0.10
          }
        },
        {
          id: 'bop6',
          type: 'tap',
          name: 'Alın Kılavuz (6x M6)',
          enabled: true,
          toolId: 't7',
          params: {
            dir: 'face',
            n: 6,
            a0: 0,
            pcd: 48,
            z0: -22,
            partD: 56,
            zPos: -10,
            radRUnit: 'R',
            std: 'M',
            name: 'M6',
            pitch: '',
            hand: 'R',
            dep: 11,
            cs: 5,
            rc: 2,
            vc: 18,
            nx: 2000,
            rigidM: 'M29',
            lon: 'M176',
            loff: 'M177'
          }
        },
        {
          id: 'bop7',
          type: 'partoff',
          name: 'Arka Pah + Parça Kesme',
          enabled: true,
          toolId: 't4',
          params: {
            partZ: -36,
            od: 56,
            chamferLen: 1.0,
            chamferAng: 45,
            bladeW: 3.0,
            refCorner: 'l',
            endX: 16,
            fChamfer: 0.09,
            fPart: 0.08,
            vc: 200,
            clear: 2
          }
        }
      ]
    };
  }

  function createBlankProject() {
    return {
      version: 1,
      meta: {
        programNumber: '0010',
        partName: 'YENI_PARCA',
        controller: 'mori',
        cycleMode: 'cycle',
        coolant: 'M08',
        maxRpm: 3500,
        safeX: 120,
        safeZ: 50
      },
      stock: {
        type: 'solid',
        od: 40,
        id: 0,
        hexS: 36,
        partLen: 40,
        faceAllow: 1.0,
        chuckZ: -60,
        chuckJawDia: 60,
        material: 'steel'
      },
      tools: JSON.parse(JSON.stringify(DEFAULT_TOOLS)),
      contours: {
        od: {
          startX: 0,
          startZ: 0,
          segments: [
            { id: uid('s'), type: 'line', mode: 'xz', x: 36, z: 0, a: 0, cornerType: 'chamfer', cornerVal: 1.0 },
            { id: uid('s'), type: 'line', mode: 'xz', x: 36, z: -43, a: 0, cornerType: 'none', cornerVal: 0 }
          ]
        },
        id: {
          enabled: false,
          startX: 16,
          startZ: 0,
          segments: []
        }
      },
      operations: [
        {
          id: uid('op'),
          type: 'face',
          name: 'Alın Tornalama',
          enabled: true,
          toolId: 't1',
          params: { ap: 0.5, finAp: 0.2, f: 0.18, vc: 180, xOver: -1.0, zTarget: 0, clear: 2 }
        },
        {
          id: uid('op'),
          type: 'od_turn',
          name: 'Dış Çap Kaba + Finiş',
          enabled: true,
          toolId: 't1',
          finishToolId: 't2',
          params: {
            doRough: true,
            doFinish: true,
            ap: 1.5,
            retract: 0.5,
            uFin: 0.4,
            wFin: 0.15,
            fRough: 0.22,
            fFinish: 0.10,
            vcRough: 180,
            vcFinish: 220,
            clear: 2
          }
        }
      ]
    };
  }

  const TOOL_KINDS = {
    od_rough: 'Dış Kaba Takım',
    od_finish: 'Dış Finiş Takımı',
    id_turn: 'İç Tornalama Takımı',
    groove_part: 'Kanal / Kesme Bıçağı',
    thread: 'Diş Kalemi',
    drill: 'Matkap',
    tap: 'Kılavuz',
    live_mill: 'Canlı Freze'
  };

  function toolByKind(project, kind) {
    const tools = (project && project.tools) || [];
    return tools.find((t) => t && t.kind === kind) || null;
  }

  // Which tool slots each operation type needs, selected automatically by tool.kind
  function requiredToolKinds(op) {
    if (!op) return [];
    const p = op.params || {};
    switch (op.type) {
      case 'face':
        return [{ field: 'toolId', kind: 'od_rough' }];
      case 'od_turn':
        return [
          { field: 'toolId', kind: 'od_rough' },
          { field: 'finishToolId', kind: 'od_finish', onlyIf: () => p.doFinish !== false }
        ];
      case 'id_turn':
        return [
          { field: 'toolId', kind: 'id_turn' },
          { field: 'finishToolId', kind: 'id_turn', onlyIf: () => p.doFinish !== false }
        ];
      case 'groove':
      case 'partoff':
        return [{ field: 'toolId', kind: 'groove_part' }];
      case 'thread':
        return [{ field: 'toolId', kind: 'thread' }];
      case 'relief':
        return [{ field: 'toolId', kind: p.side === 'id' ? 'id_turn' : 'od_finish' }];
      case 'drill':
        return [{ field: 'toolId', kind: 'drill' }];
      case 'tap':
      case 'turn_tap':
        return [{ field: 'toolId', kind: 'tap' }];
      case 'polygon':
      case 'flats':
        return [{ field: 'toolId', kind: 'live_mill' }];
      default:
        return [];
    }
  }

  // Assign tools by kind; leaves the slot null when the library has no matching tool
  // so the simulator/compiler can raise a visible "Eksik takım" warning.
  function autoAssignTools(op, project) {
    if (!op) return op;
    const p = op.params || {};
    requiredToolKinds(op).forEach((req) => {
      if (req.onlyIf && !req.onlyIf(p)) return;
      const tool = toolByKind(project, req.kind);
      op[req.field] = tool ? tool.id : null;
    });
    return op;
  }

  function buildOperationTemplate(type, project) {
    const mat = PC.Materials.getMaterial(project && project.stock ? project.stock.material : 'steel');
    const st = (project && project.stock) || {};
    // Hex stock has no `od`; use its across-corners diameter so template defaults never become NaN
    const od = st.type === 'hex' ? (st.hexS / Math.cos(Math.PI / 6)) : (st.od || 40);
    const partLen = st.partLen || 40;
    const id = uid('op');
    switch (type) {
      case 'machine':
        return {
          id, type: 'machine', name: 'Makine İşlevleri', enabled: true, toolId: null,
          params: { events: JSON.stringify({ events: [] }, null, 2) }
        };
      case 'face':
        return {
          id, type: 'face', name: 'Alın Tornalama', enabled: true, toolId: 't1',
          params: { ap: 0.75, finAp: 0.25, f: mat.turning.roughF, vc: mat.turning.roughVc, xOver: -1.0, zTarget: 0, clear: 2 }
        };
      case 'od_turn':
        return {
          id, type: 'od_turn', name: 'Dış Çap Kaba + Finiş', enabled: true, toolId: 't1', finishToolId: 't2',
          params: {
            doRough: true, doFinish: true, ap: mat.turning.roughAp, retract: 0.5,
            uFin: 0.4, wFin: 0.15, fRough: mat.turning.roughF, fFinish: mat.turning.finishF,
            vcRough: mat.turning.roughVc, vcFinish: mat.turning.finishVc, clear: 2
          }
        };
      case 'id_turn':
        return {
          id, type: 'id_turn', name: 'İç Çap Kaba + Finiş', enabled: true, toolId: 't3', finishToolId: 't3',
          params: {
            doRough: true, doFinish: true, ap: Math.min(1.5, mat.turning.roughAp), retract: 0.4,
            uFin: 0.3, wFin: 0.1, fRough: +(mat.turning.roughF * 0.75).toFixed(2), fFinish: mat.turning.finishF,
            vcRough: Math.round(mat.turning.roughVc * 0.8), vcFinish: Math.round(mat.turning.finishVc * 0.85), clear: 2
          }
        };
      case 'groove':
        return {
          id, type: 'groove', name: 'Kanal Açma', enabled: true, toolId: 't4',
          params: {
            side: 'od', zStart: -Math.round(partLen * 0.4), width: 4.0, bottomD: Math.max(10, od - 8),
            topD: od, bladeW: 3.0, peck: 1.5, dwellMs: 250, cTop: 0.3, f: mat.groove.f, vc: mat.groove.vc, clear: 2
          }
        };
      case 'thread': {
        const front = Number(project?.contours?.od?.segments?.[0]?.x) || 0;
        const hit = front > 0 && PC.ThreadCycles ? PC.ThreadCycles.threadInfo('M', 'M' + front) : null;
        const size = hit && hit.P ? front : 20;
        return {
          id, type: 'thread', name: 'Diş Çekme', enabled: true, toolId: 't5',
          params: {
            side: 'od', std: 'M', specName: 'M' + size, customPitch: '', majorD: size,
            zStart: hit && hit.P ? Math.max(8, Math.ceil(3 * hit.P)) : 8, zEnd: -18, passes: 6, springPasses: 2, minCut: 0.08, finishCut: 0.04,
            firstCut: 0.35, angle: 60, chamferPull: 1.0, rpm: 900, clear: 3,
            insert: 'std', noseR: 0, chipBreak: 'none', chipOutput: 'code', idRet: 1, barD: 0, barF: 0, barL: 0, chipLast: 'yes', chipExtra: 0, apTable: ''
          }
        };
      }
      case 'drill':
        return {
          id, type: 'drill', name: 'Delik Delme', enabled: true, toolId: 't6',
          params: {
            dir: 'face', n: 4, a0: 0, pcd: Math.round(od * 0.65), z0: 0, partD: od, zPos: -10,
            radRUnit: 'R', D: 8, dep: 15, bt: 0, ta: 118, qq: 4, cs: 5, rc: 2,
            vc: mat.drill.vc, nx: mat.drill.maxRpm, fz: mat.drill.fz
          }
        };
      case 'tap':
        return {
          id, type: 'tap', name: 'Kılavuz Çekme', enabled: true, toolId: 't7',
          params: {
            dir: 'face', n: 4, a0: 0, pcd: Math.round(od * 0.65), z0: 0, partD: od, zPos: -10,
            radRUnit: 'R', std: 'M', name: 'M6', pitch: '', hand: 'R', dep: 12,
            cs: 5, rc: 2, vc: mat.tap.vc, nx: mat.tap.maxRpm, rigidM: 'M29', lon: 'M176', loff: 'M177'
          }
        };
      case 'polygon':
        return {
          id, type: 'polygon', name: 'G112 Çokgen', enabled: true, toolId: 't8',
          params: {
            io: 'o', st: '1', lead: '1', n: 6, s: Math.round(od * 0.75), raw: od, c0: 0,
            d: 8, f: mat.mill.f, cd: 'p', pay: 0.5, ap: 5, zs: 2, z0: 0, z1: -10,
            pt: 'r', pd: 3, fp: 0.2, rpm: 2500
          }
        };
      case 'flats':
        return {
          id, type: 'flats', name: 'Anahtar Yüzü', enabled: true, toolId: 't8',
          params: {
            fd: 'ax', fh: od, fs: Math.round(od * 0.75), fn: 2, fa: 0, fD: 12, ff: mat.mill.f,
            fz0: 0, fz1: -15, fpt: 'r', fpd: 3, ffp: 0.2, fcs: 5, fcl: 1, fyl: '', fso: 70, rpm: 2500
          }
        };
      case 'relief':
        return {
          id, type: 'relief', name: 'Boşaltma Kanalı', enabled: true, toolId: 't2',
          params: {
            rstd: 'din76', side: 'od', rform: 'long', rload: 'normal', dia: 20, pitch: 2.5,
            zShoulder: -20, f: 0.08, vc: 120, ap: 0.8, clear: 2, idRet: 1, useTNRC: true
          }
        };
      case 'turn_tap':
        return {
          id, type: 'turn_tap', name: 'Torna Kılavuzu', enabled: true, toolId: buildOperationTemplate('tap', project).toolId,
          params: { std: 'M', name: 'M10', dep: 15, z0: 0, cs: 5, rc: 2, vc: 10, nx: 3000, cycle: 'g84r', hand: 'R', fmode: 'G99', m29: '' }
        };
      case 'partoff':
        return {
          id, type: 'partoff', name: 'Parça Kesme + Arka Pah', enabled: true, toolId: 't4',
          params: {
            partZ: -partLen, od, chamferLen: 1.0, chamferAng: 45, bladeW: 3.0,
            refCorner: 'l', endX: -1.0, fChamfer: 0.08, fPart: mat.groove.partF, vc: mat.groove.vc, clear: 2
          }
        };
      default:
        return buildOperationTemplate('face', project);
    }
  }

  function createOperationTemplate(type, project) {
    const op = buildOperationTemplate(type, project);
    autoAssignTools(op, project);
    return op;
  }

  function saveToStorage(project) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      }
    } catch (e) {
      // ignore storage quota / private mode
    }
  }

  function loadFromStorage() {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.stock && parsed.contours && Array.isArray(parsed.operations)) {
            return parsed;
          }
        }
      }
    } catch (e) {
      // ignore corrupted storage
    }
    return null;
  }

  PC.State = {
    DEFAULT_TOOLS,
    TOOL_KINDS,
    uid,
    toolByKind,
    requiredToolKinds,
    autoAssignTools,
    createDefaultPreset,
    createBushingPreset,
    createBlankProject,
    createOperationTemplate,
    saveToStorage,
    loadFromStorage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.State;
  }
})(typeof window !== 'undefined' ? window : globalThis);

