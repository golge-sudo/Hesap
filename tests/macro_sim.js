// Test yardımcısı: üretilen Macro B satırlarını yorumlar, G32 noktalarını döndürür.
(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});
  function run(lines) {
    const V = {}, passes = [];
    let X = 0, Z = 0, cur = null, steps = 0;
    const js = (s) => s.replace(/#\[/g, 'V[').replace(/#(\d+)/g, 'V[$1]').replace(/\[/g, '(').replace(/\]/g, ')')
      .replace(/V\(([^()]*(?:\([^()]*\))*[^()]*)\)/g, 'V[$1]')
      .replace(/EQ/g, '===').replace(/LE/g, '<=').replace(/LT/g, '<').replace(/GE/g, '>=').replace(/GT/g, '>')
      .replace(/FIX/g, 'Math.trunc');
    // köşeli parantezli ifadeyi JS'e çevirir (#[a+b] dolaylı adres dahil)
    const conv = (s) => {
      let out = '', stack = [];
      for (let i = 0; i < s.length; i++) {
        if (s[i] === '#' && s[i + 1] === '[') { out += 'V['; stack.push(']'); i++; }
        else if (s[i] === '#') { const m = /^\d+/.exec(s.slice(i + 1))[0]; out += `V[${m}]`; i += m.length; }
        else if (s[i] === '[') { out += '('; stack.push(')'); }
        else if (s[i] === ']') out += stack.pop();
        else out += s[i];
      }
      return out.replace(/EQ/g, '===').replace(/LE/g, '<=').replace(/LT/g, '<').replace(/GE/g, '>=').replace(/GT/g, '>')
        .replace(/FIX/g, 'Math.trunc').replace(/(\d)\.(?!\d)/g, '$1');
    };
    const cache = {};
    const ev = (s) => {
      const f = cache[s] || (cache[s] = new Function('V', `return (${conv(s)});`));
      const v = f(V);
      if (Number.isNaN(v) || v === undefined) throw new Error('boş değişken: ' + s);
      return v;
    };
    const L = lines.filter((l) => !/^\(.*\)$/.test(l));
    const pair = {}, st = [];
    L.forEach((l, i) => {
      if (l.startsWith('WHILE')) st.push(i);
      if (/^END\d/.test(l)) { const j = st.pop(); pair[j] = i; pair[i] = j; }
    });
    if (st.length) throw new Error('kapanmayan DO');
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (++steps > 2e6) throw new Error('sonsuz döngü');
      let m;
      if ((m = /^WHILE(.*)DO\d$/.exec(l))) { if (!ev(m[1])) i = pair[i]; }
      else if (/^END\d/.test(l)) i = pair[i] - 1;
      else if ((m = /^IF(.*?)THEN #(\d+)=(.*)$/.exec(l))) { if (ev(m[1])) V[m[2]] = ev(m[3]); }
      else if ((m = /^#(\d+)=(.*)$/.exec(l))) V[m[1]] = ev(m[2]);
      else if ((m = /^G(00|32) (.*)$/.exec(l))) {
        const w = {};
        m[2].replace(/([XZF])(\[(?:[^\[\]]|\[(?:[^\[\]]|\[[^\[\]]*\])*\])*\]|#\d+|-?[\d.]+)/g, (_, a, e) => { w[a] = ev(e); });
        if (w.X !== undefined) X = w.X;
        if (w.Z !== undefined) Z = w.Z;
        if (m[1] === '32') { if (!cur) { cur = []; passes.push(cur); } cur.push([Z, X]); } else cur = null;
      } else throw new Error('tanınmayan satır: ' + l);
    }
    return passes;
  }
  PC.MacroSim = { run };
})(typeof window !== 'undefined' ? window : globalThis);
