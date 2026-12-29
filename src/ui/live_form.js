/* Delik, kılavuz, çokgen, anahtar yüzü formları TEK tanımdan: CAM alanları Hızlı Araçlar formundan (index.html) okunur. */
(function () {
  'use strict';
  const PC = window.PocketCAM;
  const MAP = {"turn_tap": {"std":"ttS","name":"ttM","dep":"ttdep","z0":"ttz0","cs":"ttcs","rc":"ttrc","vc":"ttv","nx":"ttnx","cycle":"ttC","hand":"ttHd","fmode":"ttFm","m29":"ttM29"}, "polygon": {"io": "io", "st": "st", "lead": "lead", "n": "n", "s": "s", "raw": "raw", "c0": "c0", "d": "d", "f": "f", "cd": "cd", "pay": "pay", "ap": "ap", "zs": "zs", "z0": "z0", "z1": "z1", "pd": "pd", "fp": "fp", "pprep": "pprep", "pt": "pt"}, "drill": {"dir": "qd", "std": "qS", "name": "qM", "n": "qn", "a0": "qa", "dep": "qdep", "bt": "qbt", "cs": "qcs", "rc": "qrc", "vc": "qv", "nx": "qnx", "qq": "qq", "D": "qD", "pitch": "qpi", "drillOverride": "qdr", "fz": "qfz", "ta": "qta", "pcd": "qp", "z0": "qz0", "partD": "qo", "zPos": "qz", "prep": "qprep", "rigidM": "qms", "hand": "qh", "radRUnit": "qru", "lon": "qlon", "loff": "qloff"}, "flats": {"fso": "fso", "fyl": "fyl", "fh": "fh", "fs": "fs", "fn": "fn", "fD": "fD", "fz0": "fz0", "fz1": "fz1", "fpd": "fpd", "ff": "ff", "fcs": "fcs", "fa": "fa", "fcl": "fcl", "ffp": "ffp", "fprep": "fprep", "fd": "fd", "fpt": "fpt"}, "tap": {"dir": "qd", "std": "qS", "name": "qM", "n": "qn", "a0": "qa", "dep": "qdep", "bt": "qbt", "cs": "qcs", "rc": "qrc", "vc": "qv", "nx": "qnx", "qq": "qq", "D": "qD", "pitch": "qpi", "drillOverride": "qdr", "fz": "qfz", "ta": "qta", "pcd": "qp", "z0": "qz0", "partD": "qo", "zPos": "qz", "prep": "qprep", "rigidM": "qms", "hand": "qh", "radRUnit": "qru", "lon": "qlon", "loff": "qloff"}};
  function fields(type, p) {
    const found = [];
    Object.entries(MAP[type]).forEach(([k, id]) => {
      const el = document.getElementById(id), lb = el && el.closest('label');
      if (lb) found.push({ k, el, lb });
    });
    found.sort((a, b) => (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1));
    return found.filter(({ k, lb }) => {
      const d = lb.dataset;
      if (d.m && d.m !== (type === 'tap' ? 'tp' : 'dr')) return false;
      if (d.d && d.d !== (p.dir || 'face')) return false;
      if (d.f && !d.f.split(' ').includes(p.fd || 'rad')) return false;
      if ((k === 'pd' && p.pt === 's') || (k === 'fp' && p.pt !== 'r') || (k === 'fpd' && p.fpt === 's') || (k === 'ffp' && p.fpt !== 'r')) return false;
      return true;
    }).map(({ k, el, lb }) => {
      const t = (lb.querySelector('.lt') || lb).cloneNode(true);
      t.querySelectorAll('i,select,input,option').forEach((i) => i.remove());
      let o = el.tagName === 'SELECT' ? [...el.options].map((x) => [x.value, x.text]) : (el.getAttribute('inputmode') && !['z0', 'z1', 'zs', 'fz0', 'fz1', 'zPos', 'c0', 'a0', 'fso', 'fyl'].includes(k) ? 'dec' : 'txt');
      if (k === 'name') o = (PC.Threads.THR[p.std || 'M'] || PC.Threads.THR.M).map((r) => [r[0], r[0]]);
      return [k, t.textContent.trim() || k, o];
    });
  }
  PC.LiveForm = { MAP, fields };
})();
