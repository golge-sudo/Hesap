/*
 * Kısa G-kod: G00/G01 satırlarında değişmeyen X/Z/F ve tekrar eden G yazılmaz.
 * Tanınmayan her satır (çevrim, G32, G92, telafi, makro, takım, home...) aynen kalır ve durum sıfırlanır.
 * G71/G72 konturunun P bloğuna dokunulmaz.
 */
(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});
  const RE = /^(N\d+\s+)?(G0?[01](?![\d.])\s*)?((?:[XZF]-?(?:\d+\.?\d*|\.\d+)\s*)*)(\(.*\))?$/;

  function compact(lines) {
    const P = new Set(), Q = new Set();
    lines.forEach((l) => {
      const m = /G7[0-3]\b.*\bP(\d+)\s+Q(\d+)/.exec(l);
      if (m) { P.add(+m[1]); Q.add(+m[2]); }
    });
    let st = {}, depth = 0;
    const out = [], map = [];
    lines.forEach((line) => {
      const t = line.trim();
      const keep = (s) => { map.push(out.length); out.push(s); };
      if (!t || /^\(.*\)$/.test(t) || /^M0?[89]$/.test(t)) return keep(line);
      if (/^WHILE/.test(t)) depth++;
      if (/^END\d/.test(t)) depth--;
      const n = /^N(\d+)/.exec(t), m = RE.exec(t);
      // yay satırı aynen kalır; bitiş noktası ve modal G izlenir
      const arc = depth ? null : /^(N\d+\s+)?G0?([23])(?![\d.])((?:\s*[XZRIKF]-?(?:\d+\.?\d*|\.\d+))+)\s*(\(.*\))?$/.exec(t);
      if (arc) {
        st.g = 'G0' + arc[2];
        (arc[3].match(/[XZF]-?[\d.]+/g) || []).forEach((w) => { st[w[0]] = parseFloat(w.slice(1)); });
        keep(line);
        if (arc[1] && Q.has(+arc[1].slice(1))) st = {};
        return;
      }
      if (depth > 0 || !m || (!m[2] && !m[3])) { st = {}; return keep(line); }
      const g = m[2] ? 'G0' + +m[2].trim().slice(1) : null;
      const words = m[3].trim() ? m[3].match(/[XZF]-?[\d.]+/g) : [];
      const isP = n && P.has(+n[1]), isQ = n && Q.has(+n[1]);
      const out2 = [];
      if (m[1]) out2.push(m[1].trim());
      if (g && (isP || st.g !== g)) out2.push(m[2].trim());
      if (g) st.g = g;
      let moved = false, feed = false;
      words.forEach((w) => {
        const a = w[0], v = parseFloat(w.slice(1));
        if (isP || st[a] !== v) { out2.push(w); if (a === 'F') feed = true; else moved = true; }
        st[a] = v;
      });
      if (m[4]) out2.push(m[4]);
      // hareket de ilerleme de kalmadıysa satır düşer (etiketli blok aynen kalır)
      if (!moved && !feed && !m[4]) {
        if (n) keep(line); else map.push(Math.max(0, out.length - 1));
      } else keep(out2.join(' '));
      if (isQ) st = {};
    });
    return { lines: out, map };
  }

  PC.Compact = { compact };
  if (typeof module !== 'undefined' && module.exports) module.exports = PC.Compact;
})(typeof window !== 'undefined' ? window : globalThis);
