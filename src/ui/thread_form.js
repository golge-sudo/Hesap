/* Diş formu TEK tanımdan: CAM alanları Hızlı Araçlar diş formundan (index.html) okunur. */
(function () {
  'use strict';
  const PC = window.PocketCAM;
  const KEYS = {};
  ('S:std Mf:manForm M:specName D:majorD P:customPitch N:N Sm:shift T:taperN Td:taperDir Ang:ang H:h Q:firstCut Min:minCut R:finishCut ' +
    'Fin:springPasses Cl:clear C:method Ins:insert Nr:noseR Cb:chipBreak Co:chipOutput Cd:chipLast Cx:chipExtra Ret:idRet Bd:barD Bf:barF Bl:barL ' +
    'Ct:apTable Hd:hand Rpm:rpm Ch:chamfer Meth:cutP Zm:zmax').split(' ').forEach((s) => { const [a, k] = s.split(':'); KEYS['ds' + a] = k; });
  function fields(p) {
    const out = [];
    document.querySelectorAll('[id^="ds"]').forEach((el) => {
      const k = KEYS[el.id], lb = el.closest('label');
      if (!k || !lb) return;
      const has = (a, v) => !a || a.split(' ').includes(v);
      if (!has(lb.dataset.cy, p.method) || !has(lb.dataset.sh, p.shape || 'dd')) return;
      const t = lb.querySelector('.lt').cloneNode(true);
      t.querySelectorAll('i').forEach((i) => i.remove());
      const text = t.textContent;
      if ((text.startsWith('İç diş') && p.side !== 'id') || (k === 'manForm' && p.std !== 'MAN') || (k === 'specName' && p.std === 'MAN') || (k === 'noseR' && p.insert !== 'partial')) return;
      let o = el.tagName === 'SELECT' ? [...el.options].map((x) => [x.value, x.text]) : (k === 'apTable' ? 'txt' : 'any');
      if (k === 'specName') o = (PC.Threads.THR[p.std || 'M'] || PC.Threads.THR.M).map((r) => [r[0], r[0]]);
      out.push([k, text, o]);
    });
    return out;
  }
  PC.ThreadForm = { KEYS, fields };
})();
