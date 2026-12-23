(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  // ISO material groups with realistic carbide/HSS shop-floor defaults
  const MATERIALS = {
    steel: {
      id: 'steel',
      iso: 'P',
      name: 'Karbon Çelik (St37 / 1045)',
      color: '#4E86C6',
      turning: { roughVc: 180, roughF: 0.25, roughAp: 2.0, finishVc: 220, finishF: 0.10, maxRpm: 3500 },
      groove: { vc: 110, f: 0.08, partF: 0.06 },
      thread: { vc: 120 },
      drill: { vc: 65, fz: 0.10, maxRpm: 3500 },
      tap: { vc: 12, maxRpm: 1500 },
      mill: { vc: 110, f: 180 }
    },
    alloy: {
      id: 'alloy',
      iso: 'P+',
      name: 'Alaşımlı Çelik (4140 / 4340)',
      color: '#3A6B9E',
      turning: { roughVc: 145, roughF: 0.22, roughAp: 1.6, finishVc: 185, finishF: 0.08, maxRpm: 3200 },
      groove: { vc: 90, f: 0.07, partF: 0.05 },
      thread: { vc: 100 },
      drill: { vc: 50, fz: 0.08, maxRpm: 3200 },
      tap: { vc: 9, maxRpm: 1200 },
      mill: { vc: 90, f: 140 }
    },
    stainless: {
      id: 'stainless',
      iso: 'M',
      name: 'Paslanmaz Çelik (304 / 316)',
      color: '#D6A445',
      turning: { roughVc: 125, roughF: 0.18, roughAp: 1.4, finishVc: 160, finishF: 0.08, maxRpm: 3000 },
      groove: { vc: 80, f: 0.06, partF: 0.045 },
      thread: { vc: 85 },
      drill: { vc: 38, fz: 0.07, maxRpm: 2800 },
      tap: { vc: 7, maxRpm: 1000 },
      mill: { vc: 75, f: 120 }
    },
    aluminum: {
      id: 'aluminum',
      iso: 'N',
      name: 'Alüminyum (6061 / 7075)',
      color: '#5CC29F',
      turning: { roughVc: 350, roughF: 0.28, roughAp: 2.5, finishVc: 420, finishF: 0.10, maxRpm: 4500 },
      groove: { vc: 220, f: 0.10, partF: 0.08 },
      thread: { vc: 200 },
      drill: { vc: 130, fz: 0.14, maxRpm: 4500 },
      tap: { vc: 22, maxRpm: 2500 },
      mill: { vc: 220, f: 350 }
    },
    brass: {
      id: 'brass',
      iso: 'N-Cu',
      name: 'Pirinç / Bronz',
      color: '#E0B954',
      turning: { roughVc: 260, roughF: 0.24, roughAp: 2.2, finishVc: 320, finishF: 0.09, maxRpm: 4200 },
      groove: { vc: 180, f: 0.09, partF: 0.07 },
      thread: { vc: 170 },
      drill: { vc: 100, fz: 0.12, maxRpm: 4200 },
      tap: { vc: 18, maxRpm: 2000 },
      mill: { vc: 180, f: 280 }
    },
    castiron: {
      id: 'castiron',
      iso: 'K',
      name: 'Dökme Demir (GG25 / GGG40)',
      color: '#7E8C96',
      turning: { roughVc: 165, roughF: 0.24, roughAp: 2.0, finishVc: 200, finishF: 0.10, maxRpm: 3400 },
      groove: { vc: 105, f: 0.08, partF: 0.06 },
      thread: { vc: 110 },
      drill: { vc: 60, fz: 0.11, maxRpm: 3200 },
      tap: { vc: 12, maxRpm: 1500 },
      mill: { vc: 100, f: 160 }
    }
  };

  function getMaterial(id) {
    return MATERIALS[id] || MATERIALS.steel;
  }

  function listMaterials() {
    return Object.values(MATERIALS);
  }

  function rpmFromVc(vc, diameterMm, maxRpm) {
    if (!(vc > 0) || !(diameterMm > 0)) return 0;
    const raw = (1000 * vc) / (Math.PI * diameterMm);
    return Math.max(1, Math.floor(maxRpm > 0 ? Math.min(raw, maxRpm) : raw));
  }

  PC.Materials = {
    MATERIALS,
    getMaterial,
    listMaterials,
    rpmFromVc
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PC.Materials;
  }
})(typeof window !== 'undefined' ? window : globalThis);
