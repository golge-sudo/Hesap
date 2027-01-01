(function (root) {
  'use strict';
  const PC = (root.PocketCAM = root.PocketCAM || {});

  const BODY = {
    od: {
      pah: 'M30 100H160V72L130 52H30Z',
      ar: 'M30 100H160V72L136 56Q130 52 124 52H30Z',
      ra: 'M30 100H160V82Q160 72 152 66.7L130 52H30Z',
      pk: 'M30 100H160V72L130 52H30Z',
      cr: 'M30 100H160V68A16 16 0 0 0 144 52H30Z',
      rs: 'M30 100H160V72H84A14 14 0 0 1 70 58V52H30Z'
    },
    id: {
      pah: 'M30 20H160V58L128 78H30Z',
      ar: 'M30 20H200V58H150L126 72Q112 80 112 92H30Z',
      ra: 'M30 20H160V50Q160 58 152 62L128 78H30Z',
      cr: 'M30 20H160V64A14 14 0 0 1 146 78H30Z',
      rs: 'M30 20H160V72H84A14 14 0 0 0 70 86V92H30Z'
    }
  };

  const SHN = {
    pah: 'Pah / konik',
    ar: 'Açı → radius',
    ra: 'Radius → açı',
    cr: ['Köşe radiusu', 'Delik ağzı radiusu'],
    rs: ['Omuza radius', 'Dibe radius'],
    pk: 'Pah + parça kesme'
  };

  const IC = {
    out: '<polygon class="p" points="52,30 44,43.9 28,43.9 20,30 28,16.1 44,16.1"/><circle class="t" cx="59" cy="30" r="5"/>',
    in: '<circle class="p" cx="36" cy="30" r="24"/><polygon style="fill:var(--card)" stroke="var(--ink)" stroke-width="1.5" points="50,30 43,42.1 29,42.1 22,30 29,17.9 43,17.9"/><circle class="t" cx="40" cy="30" r="4"/>',
    lead1: '<rect class="p" x="8" y="8" width="36" height="38"/><path class="a" d="M58 44A14 14 0 0 1 44 30L44 14"/><path class="h" d="M44 9l-3.5 7h7z"/><circle class="t" cx="58" cy="44" r="3"/>',
    lead2: '<rect class="p" x="8" y="8" width="36" height="38"/><path class="a" d="M60 44H44V14"/><path class="h" d="M44 9l-3.5 7h7z"/><circle class="t" cx="60" cy="44" r="3"/>',
    rad: '<path class="p" d="M46.6 18L25.4 18A16 16 0 1 0 46.6 18Z"/><rect class="t" x="31" y="3" width="10" height="15"/>',
    rady: '<path class="p" d="M46.6 18L25.4 18A16 16 0 1 0 46.6 18Z"/><rect class="t" x="31" y="3" width="10" height="15"/><path class="a" d="M16 50H56"/><path class="h" d="M11 50l6-3.5v7zM61 50l-6-3.5v7z"/><text x="62" y="47">Y</text>',
    ax: '<path class="p" d="M48 40.6L48 19.4A16 16 0 1 0 48 40.6Z"/><circle class="t" cx="53" cy="30" r="5"/><path class="a" d="M64 16V44"/><path class="h" d="M64 11l-3.5 6h7zM64 49l-3.5-6h7z"/><path class="a" d="M15 27A21 21 0 0 1 30 10"/><path class="h" d="M34 9l-7-2 2 7z"/><text x="6" y="14">C</text>',
    axy: '<path class="p" d="M48 40.6L48 19.4A16 16 0 1 0 48 40.6Z"/><circle class="t" cx="53" cy="30" r="5"/><path class="a" d="M64 16V44"/><path class="h" d="M64 11l-3.5 6h7zM64 49l-3.5-6h7z"/><text x="44" y="9">Y</text>',
    k_pk: '<path class="p" d="M6 24H34L42 32V46H6Z"/><rect class="t" x="38" y="6" width="10" height="34"/><path class="a" d="M30 14L40 14"/>',
    k_od: '<path class="p" d="M6 24H38L48 32V48H6Z"/><path class="t" d="M40 6H56V16L48 24Z"/>',
    k_id: '<rect class="p" x="6" y="10" width="44" height="36"/><path style="fill:var(--card)" d="M6 24H36L46 18V36H6Z"/><rect class="t" x="22" y="30" width="40" height="5"/>',
    d_face: '<rect class="p" x="6" y="14" width="40" height="26"/><rect class="t" x="52" y="24" width="18" height="6"/><path class="t" d="M52 24L52 30L45 27Z"/><path class="a" d="M70 38H56"/>',
    d_rad: '<rect class="p" x="6" y="22" width="40" height="26"/><rect class="t" x="23" y="2" width="6" height="12"/><path class="t" d="M23 14L29 14L26 21Z"/><path class="a" d="M36 4V16"/>'
  };

  function initLegacyTools(onSendToTree) {
    const $ = (id) => document.getElementById(id);
    if (!$('op')) return;

    const PROF = {
      mori: ['G112', '', 'G113'],
      tak: ['G12.1', 'G18', 'G13.1'],
      doo: ['G12.1', 'G18', 'G13.1'],
      cmz: ['', '', '']
    };

    const fmt = PC.Math.fmtCNC;
    const fd = PC.Math.fmtHuman;

    function setProf() {
      const p = PROF[$('mach').value] || PROF.mori;
      $('on').value = p[0];
      $('pl').value = p[1];
      $('off').value = p[2];
    }

    function ico(id, k) {
      const e = $(id);
      if (e) e.innerHTML = IC[k] ? '<svg viewBox="0 0 72 54" aria-hidden="true">' + IC[k] + '</svg>' : '';
    }

    function icons() {
      ico('i_io', $('io').value === 'i' ? 'in' : 'out');
      ico('i_lead', 'lead' + $('lead').value);
      ico('i_fd', $('fd').value);
      ico('i_qd', 'd_' + $('qd').value);
      ico('i_kyer', $('kyer').value ? 'k_' + $('kyer').value : '');
    }

    function calc() {
      const pt = $('pt').value;
      $('pd').closest('label').hidden = pt === 's';
      $('fp').closest('label').hidden = pt !== 'r';
      if (!$('st').value || !$('lead').value) return;

      const res = PC.LiveTools.calcPolygon({
        io: $('io').value,
        st: $('st').value,
        lead: $('lead').value,
        n: $('n').value,
        s: $('s').value,
        raw: $('raw').value,
        c0: $('c0').value,
        d: $('d').value,
        f: $('f').value,
        cd: $('cd').value,
        pay: $('pay').value,
        ap: $('ap').value,
        zs: $('zs').value,
        z0: $('z0').value,
        z1: $('z1').value,
        pt,
        pd: $('pd').value,
        fp: $('fp').value,
        mach: $('mach').value,
        on: $('on').value,
        pl: $('pl').value,
        off: $('off').value,
        pprep: $('pprep').value
      });

      const inner = $('io').value === 'i';
      $('rawl').textContent = inner ? 'Ön delik Ø (boş: otomatik)' : 'Ham çap (boş: otomatik)';

      if (res.error) {
        $('out').textContent = res.error;
        $('chk').innerHTML = '';
        $('sum').textContent = '';
        $('svg').innerHTML = '';
        return;
      }

      $('raw').placeholder = 'otomatik ' + fmt(res.autoRaw);
      $('out').textContent = res.lines.join('\n');
      $('chk').innerHTML = res.checks.map((c) => '<li class="' + (c[0] ? 'ok' : 'no') + '"><b>' + (c[0] ? '✓' : '✗') + '</b> ' + c[1] + '</li>').join('');
      $('sum').textContent = res.summary;

      const pv = res.preview;
      const ext = Math.max(pv.Rc, pv.dpp, pv.raw / 2) + 2;
      const sw = ext / 90;
      const T = (p) => p[0].toFixed(3) + ',' + ((pv.mir ? 1 : -1) * p[1]).toFixed(3);
      let d = 'M' + T(pv.pp);
      if (pv.inner) {
        if (pv.v === 1) d += ' L' + T([pv.aS - pv.arcR, pv.arcR]) + ' A' + pv.arcR + ' ' + pv.arcR + ' 0 0 1 ' + T([pv.aS, 0]);
        else d += ' L' + T([pv.aS, 0]);
        if (pv.rf) d += ' L' + T([pv.a, 0]);
        pv.V.forEach((p) => { d += ' L' + T([p[0], -p[1]]); });
        if (pv.v === 1) d += ' L' + T([pv.a, 0]) + ' A' + pv.arcR + ' ' + pv.arcR + ' 0 0 1 ' + T([pv.a - pv.arcR, -pv.arcR]);
        else d += ' L' + T([pv.a, -pv.eF]);
      } else {
        if (pv.v === 1) d += ' L' + T([pv.aS + pv.arcR, -pv.arcR]) + ' A' + pv.arcR + ' ' + pv.arcR + ' 0 0 1 ' + T([pv.aS, 0]);
        else d += ' L' + T([pv.aS, -pv.q]);
        if (pv.rf) d += ' L' + T(pv.v === 1 ? [pv.a, 0] : [pv.a, -pv.q]);
        pv.V.forEach((p) => { d += ' L' + T(p); });
        if (pv.v === 1) d += ' L' + T([pv.a, 0]) + ' A' + pv.arcR + ' ' + pv.arcR + ' 0 0 1 ' + T([pv.a + pv.arcR, pv.arcR]);
        else d += ' L' + T([pv.a, pv.q]);
      }
      d += ' L' + T(pv.xp);

      $('svg').setAttribute('viewBox', -ext + ' ' + -ext + ' ' + 2 * ext + ' ' + 2 * ext);
      $('svg').innerHTML =
        '<circle r="' + pv.raw / 2 + '" fill="none" stroke="var(--mut)" stroke-width="' + sw + '" stroke-dasharray="' + sw * 4 + ' ' + sw * 3 + '"/>' +
        '<polygon points="' + pv.V.map(T).join(' ') + '" fill="' + (pv.inner ? 'none' : 'var(--line)') + '" stroke="var(--ink)" stroke-width="' + sw + '"/>' +
        '<path d="' + d + '" fill="none" stroke="var(--acc)" stroke-width="' + sw * 1.4 + '"/>' +
        '<circle cx="' + pv.pp[0] + '" cy="' + (pv.mir ? 1 : -1) * pv.pp[1] + '" r="' + sw * 2.5 + '" fill="var(--bad)"/>';
    }

    function fillM(std, sel) {
      $('qM').innerHTML = (PC.Threads.THR[std] || PC.Threads.THR.M).map((r) => '<option>' + r[0] + '</option>').join('');
      $('qM').value = sel || PC.Threads.DEF_THREAD[std];
    }

    const mode = () => ($('op').value === 'tp' ? 'tp' : 'dr');
    const isCenter = () => $('op').value === 'md';

    function vis() {
      const m = mode();
      const d = $('qd').value;
      document.querySelectorAll('#dt [data-m],#dt [data-d]').forEach((e) => {
        e.hidden = !((!e.dataset.m || e.dataset.m === m) && (!e.dataset.d || e.dataset.d === d));
      });
      ['qn', 'qa', 'qp'].forEach((id) => { const lb = $(id).closest('label'); if (isCenter()) lb.hidden = true; else if (!lb.dataset.d) lb.hidden = false; });
      if (isCenter()) $('qd').value = 'face';
      $('s2d').hidden = isCenter() || !['dr', 'tp'].includes($('op').value);
    }

    function calcD() {
      vis();
      if (!$('qd').value) return;
      const isTap = mode() === 'tp';
      const res = PC.LiveTools.calcDrillTap({
        dir: $('qd').value,
        std: $('qS').value,
        name: $('qM').value,
        n: isCenter() ? 1 : $('qn').value,
        a0: isCenter() ? 0 : $('qa').value,
        dep: $('qdep').value,
        bt: $('qbt').value,
        cs: $('qcs').value,
        rc: $('qrc').value,
        vc: $('qv').value,
        nx: $('qnx').value,
        qq: $('qq').value,
        D: $('qD').value,
        pitch: $('qpi').value,
        drillOverride: $('qdr').value,
        fz: $('qfz').value,
        ta: $('qta').value,
        pcd: isCenter() ? 0 : $('qp').value,
        z0: $('qz0').value,
        partD: $('qo').value,
        zPos: $('qz').value,
        prep: $('qprep').value,
        rigidM: $('qms').value,
        hand: $('qh').value,
        radRUnit: $('qru').value,
        lon: $('qlon').value,
        loff: $('qloff').value
      }, isTap);

      if (!res.error && !isCenter() && $('qd').value === 'face' && Number(String($('qp').value).replace(',', '.')) === 0) {
        res.error = isTap ? 'X0 döner takım işi değil: torna grubundaki "Kılavuz (torna, merkez)" ekranını kullan.'
          : 'X0 döner takım işi değil: torna grubundaki "Merkez delme" ekranını kullan.';
      }
      if (res.autoPitch) $('qpi').placeholder = 'otomatik ' + fmt(res.autoPitch);
      if (res.error) {
        $('qout').textContent = res.error;
        $('qchk').innerHTML = '';
        $('qsum').textContent = '';
        $('qinfo').textContent = '';
        return;
      }
      $('qout').textContent = res.lines.join('\n');
      $('qchk').innerHTML = res.checks.map((c) => '<li class="' + (c[0] ? 'ok' : 'no') + '"><b>' + (c[0] ? '✓' : '✗') + '</b> ' + c[1] + '</li>').join('');
      $('qinfo').textContent = res.info || '';
      $('qsum').textContent = res.summary;
    }

    function calcF() {
      const fdn = $('fd').value;
      document.querySelectorAll('#fl [data-f]').forEach((e) => {
        e.hidden = !e.dataset.f.split(' ').includes(fdn);
      });
      if (!fdn) return;
      const fpt = $('fpt').value;
      $('fpd').closest('label').hidden = fpt === 's';
      $('ffp').closest('label').hidden = fpt !== 'r';

      const res = PC.LiveTools.calcFlats({
        fd: fdn,
        fso: $('fso').value,
        fyl: $('fyl').value,
        fh: $('fh').value,
        fs: $('fs').value,
        fn: $('fn').value,
        fD: $('fD').value,
        fz0: $('fz0').value,
        fz1: $('fz1').value,
        fpd: $('fpd').value,
        ff: $('ff').value,
        fcs: $('fcs').value,
        fa: $('fa').value,
        fcl: $('fcl').value,
        fpt,
        ffp: $('ffp').value,
        fprep: $('fprep').value,
        fm: $('fm').value
      });

      if (res.error) {
        $('fout').textContent = res.error;
        $('fchk').innerHTML = '';
        $('fsum').textContent = '';
        return;
      }
      $('fout').textContent = res.lines.join('\n');
      $('fchk').innerHTML = res.checks.map((c) => '<li class="' + (c[0] ? 'ok' : 'no') + '"><b>' + (c[0] ? '✓' : '✗') + '</b> ' + c[1] + '</li>').join('');
      $('fsum').textContent = res.summary;
    }

    function calcT() {
      const m = $('tm').value;
      document.querySelectorAll('#ptn [data-t]').forEach((e) => { e.hidden = e.dataset.t !== m; });
      if (!m) return;
      const g = (id) => parseFloat(String($(id).value).replace(',', '.'));
      const N = g('tkn'), pay = g('tkp'), S = g('tks'), Dr = g('tkr'), ty = +$('tkt').value, PI = Math.PI;
      if (!Number.isInteger(N) || N < 3 || N > 12 || !isFinite(pay) || pay < 0 || (m === 'a' && !(S > 0)) || (m === 'b' && !(Dr - pay > 0))) {
        $('tout').textContent = 'Eksik veya hatalı değer (kenar sayısı 3-12, ölçü > 0, pay ≥ 0).';
        return;
      }
      const c = Math.cos(PI / N);
      const T = [];
      if (m === 'a') {
        const a = ty === 1 ? S / 2 : (S / 2) * c;
        const corner = (2 * a) / c;
        const turn = Math.ceil((corner + pay) * 10 - 1e-9) / 10;
        T.push('Anahtar ölçüsü: ' + fmt(2 * a), 'Köşe çapı: ' + fmt(corner), "Tornalama çapı: " + fmt(turn) + " (köşe + pay, 0.1'e yukarı)", 'Köşede radyal boşluk: ' + fmt((turn - corner) / 2));
      } else {
        const corner = Dr - pay;
        const Smax = corner * c;
        const std = PC.Threads.WRENCH_SIZES.filter((x) => x <= Smax + 1e-9).pop();
        T.push('Köşe çapı (en çok): ' + fmt(corner), 'En büyük anahtar ölçüsü: ' + fmt(Smax), 'Uygun hazır ölçü: ' + (std ? fmt(std) : 'yok'));
      }
      $('tout').textContent = T.join('\n');
    }

    function calcH() {
      const n = +$('hn').value;
      if (!n) { $('hbody').innerHTML = ''; return; }
      const c = Math.cos(Math.PI / n);
      $('hbody').innerHTML = PC.Threads.WRENCH_SIZES.map((S) => {
        const k = S / c;
        const r = Math.ceil((k + 0.05) * 10 - 1e-9) / 10;
        return '<tr><td>' + fmt(S) + '</td><td>' + k.toFixed(3) + '</td><td>' + r.toFixed(1) + '</td><td>' + (PC.Threads.ISO_WRENCH.has(S) ? 'ISO' : 'DIN') + '</td><td><button type="button" data-s="' + S + '" data-n="' + n + '">Çokgene al</button></td></tr>';
      }).join('');
    }

    const shName = (sh, side) => (Array.isArray(SHN[sh]) ? SHN[sh][side === 'id' ? 1 : 0] : SHN[sh]);
    const dv = (x, y1, y2) => 'M' + x + ' ' + y1 + 'V' + y2 + 'M' + (x - 3) + ' ' + y1 + 'h6M' + (x - 3) + ' ' + y2 + 'h6';
    const dhz = (y, x1, x2) => 'M' + x1 + ' ' + y + 'H' + x2 + 'M' + x1 + ' ' + (y - 3) + 'v6M' + x2 + ' ' + (y - 3) + 'v6';
    const gk = (k, d, n, bx, by, ds) => '<g class="dm" data-k="' + k + '"><path d="' + d + '"/>' + (ds ? '<path class="ds" d="' + ds + '"/>' : '') + '<circle class="bd" cx="' + bx + '" cy="' + by + '" r="8"/><text x="' + bx + '" y="' + (by + 3.5) + '">' + n + '</text></g>';

    function dims(side, sh) {
      const o = [];
      const has = (x) => ({
        pah: ['kd1', 'kd2', 'kl', 'kr', 'ka', 'kr1', 'kr2', 'kz0', 'kz1'],
        pk: ['kd1', 'kd2', 'kl', 'kr', 'ka', 'kr1', 'kr2', 'kz0', 'kz1'],
        ar: ['kd1', 'kd2', 'kl', 'kr', 'ka', 'kr2', 'kz0', 'kz1'],
        ra: ['kd1', 'kd2', 'kl', 'kr', 'ka', 'kr1', 'kz0', 'kz1']
      }[sh] || []).includes(x);

      if (sh === 'cr' || sh === 'rs') {
        if (side === 'od' && sh === 'cr') o.push(gk('ccd', dv(178, 100, 52), 1, 190, 76, 'M144 52H182'), gk('ccr', '', 2, 150, 64), gk('ccz', 'M160 100V114', 3, 172, 110));
        if (side === 'od' && sh === 'rs') o.push(gk('ccd', dv(178, 100, 72), 1, 190, 86, 'M160 72H182'), gk('ccr', '', 2, 94, 62), gk('ccz', dhz(120, 70, 160), 3, 115, 136, 'M70 100V122M160 100V122'));
        if (side === 'id' && sh === 'cr') o.push(gk('ccd', dv(18, 100, 78), 1, 8, 90, 'M30 78H14'), gk('ccr', '', 2, 152, 86), gk('ccz', 'M160 100V114', 3, 172, 110));
        if (side === 'id' && sh === 'rs') o.push(gk('ccd', dv(178, 100, 72), 1, 190, 86, 'M160 72H182'), gk('ccr', '', 2, 96, 84), gk('ccz', dhz(120, 70, 160), 3, 115, 136, 'M70 100V122M160 100V122'));
        return o.join('');
      }
      if (side === 'od') {
        if (has('kd1')) o.push(gk('kd1', dv(178, 100, 72), 1, 190, 86, 'M160 72H182'));
        if (has('kd2')) o.push(gk('kd2', dv(20, 100, 52), 2, 10, 76, 'M30 52H16'));
        if (has('kl')) o.push(gk('kl', dhz(120, 130, 160), 3, 145, 136, 'M130 100V122M160 100V122'));
        if (has('kr')) o.push(gk('kr', dv(112, 72, 52), 4, 102, 62, 'M160 72H108M130 52H108'));
        if (has('ka')) o.push(gk('ka', 'M142 72A18 18 0 0 1 145 62', 5, 134, 86, 'M160 72H128'));
        if (has('kr1')) o.push(gk('kr1', '', 6, 176, 60));
        if (has('kr2')) o.push(gk('kr2', '', 7, 130, 38));
        if (has('kz0')) o.push(gk('kz0', 'M160 100V114', 8, 172, 110));
        if (has('kz1')) o.push(gk('kz1', 'M130 100V114', 9, 118, 110));
      } else if (sh === 'ar') {
        if (has('kd2')) o.push(gk('kd2', dv(214, 100, 58), 2, 226, 80, 'M200 58H218'));
        if (has('kd1')) o.push(gk('kd1', dv(134, 100, 72), 1, 144, 88, 'M126 72H138'));
        if (has('kl')) o.push(gk('kl', dhz(120, 126, 150), 3, 138, 136, 'M126 100V122M150 100V122'));
        if (has('kr')) o.push(gk('kr', dv(176, 72, 58), 4, 188, 66, 'M150 58H180M126 72H180'));
        if (has('ka')) o.push(gk('ka', 'M132 58A18 18 0 0 0 134.5 67', 5, 122, 52, 'M150 58H128'));
        if (has('kr2')) o.push(gk('kr2', '', 7, 122, 88));
        if (has('kz0')) o.push(gk('kz0', 'M200 100V114', 8, 210, 110));
        if (has('kz1')) o.push(gk('kz1', 'M126 100V114', 9, 114, 110));
      } else {
        if (has('kd1')) o.push(gk('kd1', dv(18, 100, 78), 1, 8, 90, 'M30 78H14'));
        if (has('kd2')) o.push(gk('kd2', dv(178, 100, 58), 2, 190, 80, 'M160 58H182'));
        if (has('kl')) o.push(gk('kl', dhz(120, 128, 160), 3, 144, 136, 'M128 100V122M160 100V122'));
        if (has('kr')) o.push(gk('kr', dv(112, 78, 58), 4, 102, 68, 'M160 58H108M128 78H108'));
        if (has('ka')) o.push(gk('ka', 'M146 78A18 18 0 0 0 143 68', 5, 152, 92, 'M128 78H152'));
        if (has('kr1')) o.push(gk('kr1', '', 6, 176, 46));
        if (has('kr2')) o.push(gk('kr2', '', 7, 122, 94));
        if (has('kz0')) o.push(gk('kz0', 'M160 100V114', 8, 172, 110));
        if (has('kz1')) o.push(gk('kz1', 'M128 100V114', 9, 116, 110));
      }
      return o.join('');
    }

    function renderDia(side, sh) {
      const sig = side + sh;
      if (renderDia.sig === sig) return;
      renderDia.sig = sig;
      $('kdia').innerHTML = '<svg viewBox="0 0 240 150" role="img" aria-label="Ölçü çizimi"><path class="p" d="' + BODY[side][sh] + '"/><path class="cl" d="M16 100H' + (side === 'id' && sh === 'ar' ? 232 : 198) + '"/>' + dims(side, sh) + '</svg>';
      $('khd').textContent = (side === 'od' ? 'Dış çap: ' : 'İç çap: ') + shName(sh, side);
      $('cczt').textContent = sh === 'rs' ? 'Omuz Z (duvar)' : side === 'id' ? 'Yüz Z (delik ağzı)' : 'Yüz Z';
    }

    const applyVis = (sh) => document.querySelectorAll('#pch [data-sh]').forEach((e) => { e.hidden = !e.dataset.sh.split(' ').includes(sh); });
    const cond = (id, c) => { const e = $(id); if (e && !e.hidden && !c) e.hidden = true; };
    let kSide = 'od';

    function renderTiles() {
      document.querySelectorAll('#kseg button').forEach((b) => b.classList.toggle('on', b.dataset.y === kSide));
      const list = kSide === 'od' ? ['pah', 'ar', 'ra', 'cr', 'rs', 'pk'] : ['pah', 'ar', 'ra', 'cr', 'rs'];
      $('ktiles').innerHTML = list.map((sh) => '<button type="button" class="tile' + ($('kyer').value === kSide && $('ksh').value === sh ? ' on' : '') + '" data-t="' + sh + '"><svg viewBox="' + (kSide === 'od' ? '14 40 196 74' : '14 10 220 98') + '"><path class="p" d="' + BODY[kSide][sh] + '"/><path class="cl" d="M16 100H198"/></svg><span>' + shName(sh, kSide) + '</span></button>').join('');
    }

    function calcR(shp, od) {
      const g = (id) => { const x = parseFloat(String($(id).value).replace(',', '.')); return isFinite(x) ? x : null; };
      const num = (id, def) => { const x = g(id); return x === null ? def : x; };
      const fail = (m) => { $('kout0').textContent = m; $('kchk').innerHTML = ''; $('kout').textContent = ''; $('ksvg').innerHTML = ''; };
      const Dd = g('ccd'), Rr = g('ccr'), Zc = g('ccz');
      if (!(Dd > 0) || !(Rr > 0) || Zc === null) return fail('Ø > 0, R > 0 ve Z girilmeli.');
      const e1 = Math.max(0, num('ke1', 2)), e2 = Math.max(0, num('ke2', 2)), cl = num('kcl', 2), F = num('kf', 0.1);
      if (!(F > 0)) return fail('İlerleme F sıfırdan büyük olmalı.');
      const nc = $('ktm').value === 'n';
      cond('kurl', nc); cond('kkcl', nc);
      const rn = nc ? Math.max(0, num('kur', 0)) : 0;
      const P = [Zc, Dd / 2];
      const u = shp === 'cr' ? (od ? [0, 1] : [0, -1]) : [-1, 0];
      const w = shp === 'cr' ? [-1, 0] : (od ? [0, 1] : [0, -1]);
      const nrm = (dd) => (od ? [dd[1], -dd[0]] : [-dd[1], dd[0]]);
      let C = P, Re = Rr, negR = false;
      const outer = (u[0] * w[1] - u[1] * w[0] > 0) === od;
      if (nc && rn > 0) {
        const a1 = nrm(u), b1 = nrm(w), k = 1 + a1[0] * b1[0] + a1[1] * b1[1];
        if (k > 1e-9) C = [P[0] + (rn * (a1[0] + b1[0])) / k, P[1] + (rn * (a1[1] + b1[1])) / k];
        Re = outer ? Rr + rn : Rr - rn;
        if (Re < -1e-9) negR = true;
        Re = Math.max(0, Re);
      }
      const f = PC.Math.filletCorner(C, u, w, Re), t = f ? f.t : 0;
      const sh = nc && rn > 0 ? (od ? [-rn, -rn] : [-rn, rn]) : [0, 0];
      const X = (p) => 'X' + fmt(2 * (p[1] + sh[1]));
      const Zs = (p) => 'Z' + fmt(p[0] + sh[0]);
      const XZ = (p) => X(p) + ' ' + Zs(p);
      const comp = nc ? '' : (od ? 'G42 ' : 'G41 '), L = ['G99'];
      if (nc) L.push('(TELAFISIZ: UC R' + fmt(rn) + ', IMAJINER UC ' + (od ? '3' : '2') + ')');
      let S, Ap;
      if (shp === 'cr') { S = f ? f.A : C; Ap = [S[0] + cl, S[1]]; }
      else { S = [C[0] + e1, C[1]]; Ap = [S[0], S[1] + (od ? cl : -cl)]; }
      L.push('G00 ' + XZ(Ap));
      L.push(shp === 'cr' ? comp + 'G01 ' + Zs(S) + ' F' + fmt(F) : comp + 'G01 ' + X(S) + ' F' + fmt(F));
      const E = [C[0] + w[0] * e2, C[1] + w[1] * e2];
      let last = C;
      if (shp === 'rs') {
        const tg = f ? f.A : C;
        if (Math.hypot(tg[0] - S[0], tg[1] - S[1]) > 1e-9) L.push('G01 ' + XZ(tg));
      }
      if (f) {
        L.push((f.ccw ? 'G03 ' : 'G02 ') + XZ(f.B) + ' R' + fmt(f.R));
        last = f.B;
        if ((E[0] - f.B[0]) * w[0] + (E[1] - f.B[1]) * w[1] > 1e-9) { L.push('G01 ' + XZ(E)); last = E; }
      } else if (e2 > 0) {
        L.push('G01 ' + XZ(E));
        last = E;
      }
      const cyl = shp === 'cr';
      const ex = cyl ? [last[0], last[1] + (od ? cl : -cl)] : [last[0] + cl, last[1]];
      L.push((nc ? '' : 'G40 ') + 'G01 ' + (cyl ? X(ex) : Zs(ex)));
      $('kout').textContent = L.join('\n');
      const info = [(shp === 'cr' ? (od ? 'Köşe radiusu' : 'Delik ağzı radiusu') : (od ? 'Omuza radius' : 'Dibe radius')) + ': Ø' + fd(Dd) + ', R' + fd(Rr) + ', Z ' + fd(Zc)];
      if (f) info.push('Yay ' + (f.ccw ? 'G03' : 'G02') + ', teğet boyu ' + fd(t) + (nc && rn > 0 ? ' (uç merkezi yolu R' + fd(Re) + ')' : ''));
      if (nc && rn > 0) info.push('Telafisiz: koordinatlar imajiner uç ' + (od ? '3' : '2') + ' için, uç R' + fd(rn) + ' hesaba katıldı.');
      $('kout0').textContent = info.join('\n');
      const ch = [
        [cl > 0, 'Yaklaşma payı > 0'],
        [shp === 'cr' || t <= e1 + 1e-9, 'Radius başlangıç payına sığıyor (' + fd(t) + ' / ' + fd(e1) + ')'],
        [t <= e2 + 1e-9 || !f, 'Radius bitiş uzatma payına sığıyor (' + fd(t) + ' / ' + fd(e2) + ')'],
        [!(shp === 'cr' && od && f) || S[1] + sh[1] >= -1e-9, 'Başlangıç noktası eksen dışında']
      ];
      if (nc) { ch.push([rn > 0, 'Uç yarıçapı > 0']); ch.push([!negR, 'İçbükey radius uç yarıçapından küçük değil (kesilebilir)']); }
      $('kchk').innerHTML = ch.map((c) => '<li class="' + (c[0] ? 'ok' : 'no') + '"><b>' + (c[0] ? '✓' : '✗') + '</b> ' + c[1] + '</li>').join('');
      const pts = [S, P, E, Ap, ex]; if (f) pts.push(f.A, f.B);
      const zs = pts.map((q) => q[0]), rs = pts.map((q) => q[1]), z0 = Math.min(...zs) - 2, z1 = Math.max(...zs) + 2, rr0 = Math.max(0, Math.min(...rs) - 2), rr1 = Math.max(...rs) + 2;
      const T = (q) => q[0].toFixed(3) + ',' + (-q[1]).toFixed(3), sw = Math.max(z1 - z0, rr1 - rr0) / 120;
      let d = 'M' + T(S);
      if (shp === 'rs') { const tg = f ? f.A : C; d += ' L' + T(tg); }
      if (f) d += ' A' + f.R + ' ' + f.R + ' 0 0 ' + (f.ccw ? 0 : 1) + ' ' + T(f.B);
      d += ' L' + T(last);
      $('ksvg').setAttribute('viewBox', z0 + ' ' + -rr1 + ' ' + (z1 - z0) + ' ' + (rr1 - rr0));
      $('ksvg').innerHTML = '<path d="' + d + '" fill="none" stroke="var(--acc)" stroke-width="' + sw * 1.6 + '"/><circle cx="' + Ap[0] + '" cy="' + -Ap[1] + '" r="' + sw * 3 + '" fill="var(--bad)"/>';
    }

    function calcK() {
      const yer = $('kyer').value, shp = $('ksh').value;
      if (!yer || !shp) return;
      const pk = shp === 'pk', od = yer !== 'id', PI = Math.PI;
      applyVis(shp);
      renderDia(yer, shp);
      if (shp === 'cr' || shp === 'rs') return calcR(shp, od);
      const g = (id) => { const x = parseFloat(String($(id).value).replace(',', '.')); return isFinite(x) ? x : null; };
      const solved = PC.Math.solveTaper({
        d1: g('kd1'), d2: g('kd2'), l: g('kl'), r: g('kr'), a: g('ka'),
        ref: $('kref').value, zA0: g('kz0'), zB0: g('kz1')
      });
      const fail = (m) => { $('kout0').textContent = m; $('kchk').innerHTML = ''; $('kout').textContent = ''; $('ksvg').innerHTML = ''; };
      if (solved.bad.length) return fail(solved.bad.join('\n'));
      if (solved.missing.length) return fail('Yetersiz bilgi. Hesaplanamayan: ' + solved.missing.join(', ') + '.\nÖrnekler: büyük Ø + açı + L, küçük Ø + büyük Ø + açı, küçük Ø + büyük Ø + L, büyük Ø + radyal + açı.');
      const { d1, d2, l, r, al, incons } = solved;
      if (d2 <= d1 + 1e-9 || r <= 0 || l <= 0) return fail('Değerler geçersiz: büyük Ø > küçük Ø, L > 0, radyal derinlik > 0 olmalı.');
      const orig = { kd1: g('kd1'), kd2: g('kd2'), kl: g('kl'), kr: g('kr') };
      [['kd1', d1], ['kd2', d2], ['kl', l], ['kr', r]].forEach((x) => {
        $(x[0]).placeholder = orig[x[0]] === null ? 'hesaplandı: ' + fd(x[1]) : '';
      });
      const ref = $('kref').value;
      $('ka').placeholder = g('ka') === null ? 'hesaplandı: ' + fd(ref === 'f' ? 90 - (al * 180) / PI : ref === 'i' ? (2 * al * 180) / PI : (al * 180) / PI) : '';
      const num = (id, def) => { const x = g(id); return x === null ? def : x; };
      const zA = num('kz0', 0);
      $('kz1').placeholder = g('kz1') === null ? 'hesaplandı: ' + fd(zA - l) : '';
      const r1 = shp === 'ar' ? 0 : Math.max(0, num('kr1', 0));
      const r2 = shp === 'ra' ? 0 : Math.max(0, num('kr2', 0));
      const e1 = Math.max(0, num('ke1', 2));
      const e2 = pk ? 0 : Math.max(0, num('ke2', 2));
      const cl = num('kcl', 2), F = num('kf', 0.1), Fp = num('kfp', 0.06), W = num('kw', 3), kxv = num('kx', -1);
      if (!(F > 0 && Fp > 0)) return fail('İlerleme F sıfırdan büyük olmalı.');
      $('kz0t').textContent = pk ? 'Parça yüzü Z (bitmiş uç)' : 'Konik başlangıç Z';
      const kst = shp === 'pah' || shp === 'ar' || shp === 'ra' ? $('kst').value : 'c';
      cond('kacl', kst === 'a');
      const nc = pk || $('ktm').value === 'n';
      cond('kurl', nc); cond('kkcl', nc && !pk);
      const rn = nc ? Math.max(0, num('kur', 0)) : 0;
      const ks = pk ? 'f' : $('ks').value, ke = pk ? 'c' : $('ke').value;
      cond('ke1l', ks === 'c');
      const ca = Math.cos(al), sa = Math.sin(al);
      const fr = od ? d1 / 2 : d2 / 2, ir = od ? d2 / 2 : d1 / 2;
      const P0 = [zA, fr], P1 = [zA - l, ir];
      const u0 = ks === 'c' ? [-1, 0] : (od ? [0, 1] : [0, -1]);
      const v = od ? [-ca, sa] : [-ca, -sa];
      const w = ke === 'c' ? [-1, 0] : (od ? [0, 1] : [0, -1]);
      const nrm = (dd) => (od ? [dd[1], -dd[0]] : [-dd[1], dd[0]]);
      let C0 = P0, C1 = P1, R1e = r1, R2e = r2, negR = false;
      const resid = [];
      if (nc && rn > 0) {
        const off = (P, u, vv) => { const a1 = nrm(u), b1 = nrm(vv), k = 1 + a1[0] * b1[0] + a1[1] * b1[1]; return k < 1e-9 ? P : [P[0] + (rn * (a1[0] + b1[0])) / k, P[1] + (rn * (a1[1] + b1[1])) / k]; };
        const outer = (u, vv) => (u[0] * vv[1] - u[1] * vv[0] > 0) === od;
        C0 = off(P0, u0, v); C1 = off(P1, v, w);
        const lineMode = $('kkc').value === 'd';
        R1e = r1 > 0 ? (outer(u0, v) ? r1 + rn : r1 - rn) : (outer(u0, v) && !lineMode ? rn : 0);
        R2e = r2 > 0 ? (outer(v, w) ? r2 + rn : r2 - rn) : (outer(v, w) && !lineMode ? rn : 0);
        const ph = (a1, b1) => Math.acos(Math.max(-1, Math.min(1, a1[0] * b1[0] + a1[1] * b1[1])));
        if (lineMode) {
          if (r1 === 0 && outer(u0, v)) resid.push(['başlangıç köşesi', rn * (1 / Math.cos(ph(u0, v) / 2) - 1)]);
          if (r2 === 0 && outer(v, w)) resid.push(['bitiş köşesi', rn * (1 / Math.cos(ph(v, w) / 2) - 1)]);
        }
        if (R1e < -1e-9 || R2e < -1e-9) negR = true;
        R1e = Math.max(0, R1e); R2e = Math.max(0, R2e);
      }
      const f1 = PC.Math.filletCorner(C0, u0, v, R1e), f2 = PC.Math.filletCorner(C1, v, w, R2e);
      const Lt = Math.hypot(C1[0] - C0[0], C1[1] - C0[1]), t1 = f1 ? f1.t : 0, t2 = f2 ? f2.t : 0;
      const S = ks === 'f' ? (f1 ? f1.A : C0) : [C0[0] + e1, C0[1]];
      const Ap = ks === 'f' ? [S[0] + cl, S[1]] : [S[0], S[1] + (od ? cl : -cl)];
      const E = [C1[0] + w[0] * e2, C1[1] + w[1] * e2];
      const sh = nc && rn > 0 ? (od ? [-rn, -rn] : [-rn, rn]) : [0, 0];
      const zref = pk && $('krc').value === 'r' ? W : 0;
      const X = (p) => 'X' + fmt(2 * (p[1] + sh[1]));
      const Zs = (p) => 'Z' + fmt(p[0] + sh[0] + zref);
      const XZ = (p) => X(p) + ' ' + Zs(p);
      const comp = nc ? '' : (od ? 'G42 ' : 'G41 '), L = ['G99'];
      if (nc) L.push('(TELAFISIZ: UC R' + fmt(rn) + ', IMAJINER UC ' + (od ? '3' : '2') + ')');
      const items = [], info2 = [];
      const lineTo = (pp) => items.push({ l: pp });
      const arcTo = (f) => items.push({ a: f });
      if (ks === 'c') { const tgt = f1 ? f1.A : C0; if (Math.hypot(tgt[0] - S[0], tgt[1] - S[1]) > 1e-9) lineTo(tgt); }
      if (f1) arcTo(f1);
      const toTaperEnd = f2 ? f2.A : C1;
      if (!f1 || Math.hypot(toTaperEnd[0] - f1.B[0], toTaperEnd[1] - f1.B[1]) > 1e-9) lineTo(toTaperEnd);
      let last = C1;
      if (f2) {
        arcTo(f2); last = f2.B;
        if ((E[0] - f2.B[0]) * w[0] + (E[1] - f2.B[1]) * w[1] > 1e-9) { lineTo(E); last = E; }
      } else if (e2 > 0) { lineTo(E); last = E; }
      const ex = ke === 'c' ? [last[0], last[1] + (od ? cl : -cl)] : [last[0] + cl, last[1]];
      const pathPts = [S].concat(items);
      const emit = (it) => (it.l ? 'G01 ' + XZ(it.l) : (it.a.ccw ? 'G03 ' : 'G02 ') + XZ(it.a.B) + ' R' + fmt(it.a.R));
      if (!pk && kst === 'c') {
        L.push('G00 ' + XZ(Ap));
        L.push(ks === 'f' ? comp + 'G01 ' + Zs(S) + ' F' + fmt(F) : comp + 'G01 ' + X(S) + ' F' + fmt(F));
        items.forEach((it) => L.push(emit(it)));
        L.push((nc ? '' : 'G40 ') + 'G01 ' + (ke === 'c' ? X(ex) : Zs(ex)));
      } else if (!pk) {
        const Rv = (x) => (x > 1e-9 ? ',R' + fmt(x) : ''), run = Math.max(t1 + 0.5, 1);
        let Aval = (Math.atan2(v[1], v[0]) * 180) / PI; if (Aval < 0) Aval += 360;
        if ($('kac').value === 'z') Aval = (al * 180) / PI;
        if (ks === 'f') {
          const S0 = R1e > 1e-9 ? [C0[0], C0[1] - (od ? 1 : -1) * run] : C0, A0 = [S0[0] + cl, S0[1]];
          L.push('G00 ' + XZ(A0)); L.push(comp + 'G01 ' + Zs(S0) + ' F' + fmt(F));
          if (R1e > 1e-9) L.push('G01 ' + X(C0) + Rv(R1e));
        } else {
          const S1 = [C0[0] + e1, C0[1]], A1 = [S1[0], S1[1] + (od ? cl : -cl)];
          L.push('G00 ' + XZ(A1)); L.push(comp + 'G01 ' + X(S1) + ' F' + fmt(F));
          L.push('G01 ' + Zs(C0) + Rv(R1e));
        }
        L.push('G01 ' + (kst === 'a' ? X(C1) + ',A' + fmt(Aval) : XZ(C1)) + Rv(R2e));
        if (e2 > 0) L.push('G01 ' + (ke === 'c' ? Zs(E) : X(E)));
        const lastN = e2 > 0 ? E : C1, exN = ke === 'c' ? [lastN[0], lastN[1] + (od ? cl : -cl)] : [lastN[0] + cl, lastN[1]];
        L.push((nc ? '' : 'G40 ') + 'G01 ' + (ke === 'c' ? X(exN) : Zs(exN)));
        info2.push((kst === 'a' ? 'Açı ve radius' : 'Radius') + ' kontrole bırakıldı (direct drawing dimension, ,A ,R opsiyonu gerekir)' + (kst === 'a' ? '; A=' + fd(Aval) + '°' : '') + '.');
        if (R2e > 1e-9 && e2 <= 0) info2.push('Dikkat: bitiş radiusu için sonraki bir G01 bloğu gerekir (bitiş uzatma payı > 0).');
      } else {
        const pts0 = [S]; items.forEach((it) => pts0.push(it.l ? it.l : it.a.B));
        const nn = items.length, Ps = pts0[nn], Apk = [Ps[0], Ps[1] + cl];
        L.push('G00 ' + XZ(Apk));
        L.push('G01 ' + X(Ps) + ' F' + fmt(F));
        for (let i = nn; i >= 1; i--) {
          const it = items[i - 1], to = pts0[i - 1];
          L.push(it.l ? 'G01 ' + XZ(to) : (it.a.ccw ? 'G02 ' : 'G03 ') + XZ(to) + ' R' + fmt(it.a.R));
        }
        L.push('G01 X' + fmt(kxv) + ' F' + fmt(Fp));
        L.push('G00 ' + X(Apk));
      }
      $('kout').textContent = L.join('\n');
      const dg = (n) => fd((n * 180) / PI);
      const info = [
        'Küçük Ø ' + fd(d1) + ', büyük Ø ' + fd(d2),
        'Eksenel boy L ' + fd(l) + ', radyal derinlik ' + fd(r) + ', çap farkı ' + fd(2 * r),
        'Açı: Z eksenine göre ' + dg(al) + '°, yüze göre ' + fd(90 - (al * 180) / PI) + '°, dahil ' + dg(2 * al) + '°',
        'Eğik kenar boyu ' + fd(Math.hypot(l, r)) + ', bitiş Z ' + fd(zA - l)
      ];
      if (f1) info.push('Başlangıç radiusu R' + fd(r1) + ': teğet boyu ' + fd(t1) + ', yay ' + (f1.ccw ? 'G03' : 'G02') + (nc && rn > 0 ? ' (uç merkezi yolu R' + fd(R1e) + ')' : ''));
      if (f2) info.push('Bitiş radiusu R' + fd(r2) + ': teğet boyu ' + fd(t2) + ', yay ' + (f2.ccw ? 'G03' : 'G02') + (nc && rn > 0 ? ' (uç merkezi yolu R' + fd(R2e) + ')' : ''));
      if (r1 > 0 && !f1) info.push('Başlangıç radiusu uygulanamadı' + (nc && R1e <= 0 ? ' (uç yarıçapı radiustan büyük)' : ' (köşe düz)') + '.');
      if (r2 > 0 && !f2) info.push('Bitiş radiusu uygulanamadı' + (nc && R2e <= 0 ? ' (uç yarıçapı radiustan büyük)' : ' (köşe düz)') + '.');
      if (pk) info.push("Parça kesme: yol sondan başa çevrildi (OD'den başlayıp pah, yüz ve merkeze), " + (zref ? 'sağ köşe referans (Z + bıçak genişliği ' + fd(W) + ')' : 'sol köşe referans') + '. Kesme sonu X' + fd(kxv) + '.');
      if (resid.length) info.push('Keskin köşelerde yay yok (düz kesişim), köşede kalan artık: ' + resid.map((q) => q[0] + ' ' + fd(q[1]) + ' mm').join(', ') + '.');
      if (nc && rn > 0) info.push('Telafisiz: koordinatlar imajiner uç ' + (od ? '3' : '2') + ' için, uç R' + fd(rn) + ' hesaba katıldı (uç merkezi yolu + (' + fd(sh[0]) + ', ' + fd(sh[1]) + ')).');
      info2.forEach((m) => info.push(m));
      $('kout0').textContent = info.join('\n');
      const ch = [
        [!incons, 'Girilen değerler birbirini tutuyor'],
        [t1 + t2 <= Lt + 1e-9, 'Radiusların teğet boyları eğik kenara sığıyor (' + fd(t1 + t2) + ' / ' + fd(Lt) + ')'],
        [ks !== 'c' || t1 <= e1 + 1e-9, 'Başlangıç radiusu başlangıç payına sığıyor (' + fd(t1) + ' / ' + fd(e1) + ')'],
        [pk || t2 <= e2 + 1e-9, 'Bitiş radiusu bitiş payına sığıyor (' + fd(t2) + ' / ' + fd(e2) + ')'],
        [!(ks === 'f' && od) || S[1] + sh[1] >= -1e-9, 'Alın üzerinde başlangıç noktası eksen dışında'],
        [cl > 0, 'Yaklaşma payı > 0']
      ];
      if (pk) { ch.push([W > 0, 'Bıçak genişliği > 0']); ch.push([kxv <= 0, 'Kesme sonu X ≤ 0 (parça merkezden kopar)']); ch.push([Fp > 0, 'Kesme ilerlemesi > 0']); }
      if (nc) { ch.push([rn > 0, 'Uç yarıçapı > 0']); ch.push([!negR, 'İçbükey radius uç yarıçapından küçük değil (kesilebilir)']); }
      $('kchk').innerHTML = ch.map((c) => '<li class="' + (c[0] ? 'ok' : 'no') + '"><b>' + (c[0] ? '✓' : '✗') + '</b> ' + c[1] + '</li>').join('');
      const pts = [S, P0, P1, E, Ap, ex]; if (f1) pts.push(f1.A, f1.B); if (f2) pts.push(f2.A, f2.B);
      const zs = pts.map((q) => q[0]), rs = pts.map((q) => q[1]);
      const z0 = Math.min(...zs) - 2, z1 = Math.max(...zs) + 2, rr0 = Math.max(0, Math.min(...rs) - 2), rr1 = Math.max(...rs) + 2;
      const T = (q) => q[0].toFixed(3) + ',' + (-q[1]).toFixed(3);
      let d = 'M' + T(S);
      pathPts.slice(1).forEach((q) => { d += q.l ? ' L' + T(q.l) : ' L' + T(q.a.A) + ' A' + q.a.R + ' ' + q.a.R + ' 0 0 ' + (q.a.ccw ? 0 : 1) + ' ' + T(q.a.B); });
      const sw = Math.max(z1 - z0, rr1 - rr0) / 120;
      $('ksvg').setAttribute('viewBox', z0 + ' ' + -rr1 + ' ' + (z1 - z0) + ' ' + (rr1 - rr0));
      $('ksvg').innerHTML = '<path d="M' + T(P0) + ' L' + T(P1) + '" stroke="var(--mut)" stroke-width="' + sw + '" stroke-dasharray="' + sw * 3 + ' ' + sw * 3 + '" fill="none"/><path d="' + d + '" fill="none" stroke="var(--acc)" stroke-width="' + sw * 1.6 + '"/><circle cx="' + Ap[0] + '" cy="' + -Ap[1] + '" r="' + sw * 3 + '" fill="var(--bad)"/>';
    }

    // ===== Diş çekme (torna) ve torna merkez kılavuzu =====
    const fillSel = (id, std, sel) => {
      $(id).innerHTML = (PC.Threads.THR[std] || PC.Threads.THR.M).map((r) => '<option>' + r[0] + '</option>').join('');
      $(id).value = sel || PC.Threads.DEF_THREAD[std];
    };

    const teeth = (xb, xa, y, h, n, slope, dir) => {
      const pw = (xb - xa) / n, yy = (x) => y + slope * (xb - x);
      let d = '';
      for (let i = 0; i < n; i++) {
        const x0 = xb - i * pw, x1 = x0 - pw / 2, x2 = x0 - pw;
        d += 'L' + x1.toFixed(1) + ' ' + (yy(x1) + dir * h).toFixed(1) + 'L' + x2.toFixed(1) + ' ' + yy(x2).toFixed(1);
      }
      return d;
    };
    const BODYT = {
      od: {
        dd: 'M30 100H200V56' + teeth(200, 80, 56, 8, 6, 0, -1) + 'L30 56Z',
        kd: 'M30 100H200V66' + teeth(200, 80, 66, 8, 6, -0.16, -1) + 'L30 46Z',
        ca: 'M30 100H200V56' + teeth(200, 80, 56, 8, 6, 0, -1) + 'L30 56Z'
      },
      id: {
        dd: 'M30 20H200V60' + teeth(200, 80, 60, 8, 6, 0, 1) + 'L30 60Z',
        kd: 'M30 20H200V50' + teeth(200, 80, 50, 8, 6, 0.16, 1) + 'L30 69Z',
        ca: 'M30 20H200V60' + teeth(200, 80, 60, 8, 6, 0, 1) + 'L30 60Z'
      }
    };
    const DSN = { dd: 'Düz diş', kd: 'Konik diş', ca: 'Çok ağızlı diş' };

    function ddims(side, sh) {
      const o = [];
      if (side === 'od') {
        o.push(gk('dsD', dv(214, 100, 56), 1, 226, 78, 'M200 56H218'), gk('dsP', dhz(34, 150, 170), 2, 160, 22),
          gk('dsL', dhz(122, 80, 200), 3, 140, 138, 'M80 100V124M200 100V124'), gk('dsZ', 'M200 56V26', 4, 192, 20),
          gk('dsI', dhz(40, 200, 226), 5, 222, 28), gk('dsH', dv(100, 56, 48), 6, 110, 40));
        if (sh === 'kd') o.push(gk('dsT', '', 7, 120, 30));
      } else {
        o.push(gk('dsD', dv(18, 100, 60), 1, 8, 82, 'M30 60H14'), gk('dsP', dhz(86, 150, 170), 2, 160, 98),
          gk('dsL', dhz(122, 80, 200), 3, 140, 138, 'M80 100V124M200 100V124'), gk('dsZ', 'M200 60V24', 4, 192, 18),
          gk('dsI', dhz(40, 200, 226), 5, 222, 28), gk('dsH', dv(100, 60, 68), 6, 110, 80));
        if (sh === 'kd') o.push(gk('dsT', '', 7, 120, 40));
      }
      return o.join('');
    }

    function renderDiaD(side, sh) {
      const sig = side + sh;
      if (renderDiaD.sig === sig) return;
      renderDiaD.sig = sig;
      const extra = sh === 'ca'
        ? '<path class="ds2" d="M200 ' + (side === 'od' ? '56' : '60') + teeth(190, 70, side === 'od' ? 56 : 60, 8, 6, 0, side === 'od' ? -1 : 1) + '" fill="none" stroke="var(--acc)" stroke-dasharray="3 2"/>'
        : '';
      $('ddia').innerHTML = '<svg viewBox="0 0 240 150" role="img" aria-label="Diş çizimi"><path class="p" d="' + BODYT[side][sh] + '"/><path class="cl" d="M16 100H228"/>' + extra + ddims(side, sh) + '</svg>';
      $('dhd').textContent = (side === 'od' ? 'Dış diş: ' : 'İç diş: ') + DSN[sh];
    }

    function applyVisD(sh, cy) {
      legRoot.querySelectorAll('#pds [data-sh],#pds [data-cy]').forEach((e) => {
        const a = !e.dataset.sh || e.dataset.sh.split(' ').includes(sh);
        const b = !e.dataset.cy || e.dataset.cy.split(' ').includes(cy);
        e.hidden = !(a && b);
      });
    }

    let dSide = 'od';
    function renderDTiles() {
      legRoot.querySelectorAll('#dseg button').forEach((b) => b.classList.toggle('on', b.dataset.y === dSide));
      $('dtiles').innerHTML = ['dd', 'kd', 'ca'].map((sh) =>
        '<button type="button" class="tile' + ($('dyer').value === dSide && $('dsh').value === sh ? ' on' : '') + '" data-t="' + sh + '">' +
        '<svg viewBox="' + (dSide === 'od' ? '14 30 220 76' : '14 14 220 92') + '"><path class="p" d="' + BODYT[dSide][sh] + '"/><path class="cl" d="M16 100H228"/></svg>' +
        '<span>' + DSN[sh] + '</span></button>').join('');
    }

    const checksHtml = (ch) => ch.map((c) => '<li class="' + (c[0] ? 'ok' : 'no') + '"><b>' + (c[0] ? '✓' : '✗') + '</b> ' + c[1] + '</li>').join('');

    function calcDS() {
      const yer = $('dyer').value, sh = $('dsh').value;
      if (!yer || !sh) return;
      const cy = $('dsC').value, man = $('dsS').value === 'MAN';
      applyVisD(sh, cy);
      renderDiaD(yer, sh);
      $('dsMl').hidden = man;
      $('dsMfl').hidden = !man;
      const res = PC.ThreadCycles.calcThreadTurn({
        side: yer, shape: sh, cycle: cy, std: $('dsS').value, name: $('dsM').value, manForm: $('dsMf').value,
        D: $('dsD').value, P: $('dsP').value, N: $('dsN').value, L: $('dsL').value, zA: $('dsZ').value,
        h: $('dsH').value, clr: $('dsCl').value, lin: $('dsI').value, ang: $('dsAng').value, rpm: $('dsRpm').value,
        taperN: $('dsT').value, taperDir: $('dsTd').value, fin: $('dsR').value, dq: $('dsQ').value,
        dmin: $('dsMin').value, mfin: $('dsFin').value, hand: $('dsHd').value, shift: $('dsSm').value,
        chamfer: $('dsCh').value, method: $('dsMeth').value, zmax: $('dsZm').value,
        insert: $('dsIns').value, noseR: $('dsNr').value, chipBreak: $('dsCb').value, chipOutput: $('dsCo').value,
        chipLast: $('dsCd').value, chipExtra: $('dsCx').value, apTable: $('dsCt').value,
        idRet: $('dsRet').value, barD: $('dsBd').value, barF: $('dsBf').value, barL: $('dsBl').value
      });
      const hn = res.hints || {};
      $('dsD').placeholder = hn.D !== undefined ? 'tablo: ' + fd(hn.D) : '';
      $('dsP').placeholder = hn.P !== undefined ? 'tablo: ' + fd(hn.P) : '';
      if (hn.hStd !== undefined) $('dsH').placeholder = 'standart: ' + fd(hn.hStd);
      if (hn.linAuto !== undefined) $('dsI').placeholder = 'otomatik: ' + fd(hn.linAuto);
      if (hn.dqAuto !== undefined) $('dsQ').placeholder = 'öneri: ' + fd(hn.dqAuto);
      if (res.error) {
        $('dsout0').textContent = res.error;
        $('dschk').innerHTML = '';
        $('dsout').textContent = '';
        return;
      }
      $('dsout').textContent = res.lines.join('\n');
      $('dsout0').textContent = res.info.join('\n');
      $('dschk').innerHTML = checksHtml(res.checks);
    }

    function renderDiaT() {
      if (renderDiaT.done) return;
      renderDiaT.done = 1;
      $('tdia').innerHTML = '<svg viewBox="0 0 240 150" role="img" aria-label="Kılavuz çizimi"><path class="p" d="M30 30H200V76H90V100H30Z"/><path class="cl" d="M16 100H236"/>' +
        '<rect x="120" y="92" width="116" height="8" style="fill:var(--acc);opacity:.85"/>' +
        gk('ttdep', dhz(122, 90, 200), 1, 145, 138, 'M90 100V124M200 100V124') + gk('ttz0', 'M200 30V14', 2, 208, 8) +
        gk('ttcs', dhz(54, 200, 232), 3, 222, 42) + gk('ttrc', dhz(70, 200, 216), 4, 226, 66) + '</svg>';
    }

    function calcTT() {
      renderDiaT();
      const res = PC.ThreadCycles.calcTurnTap({
        std: $('ttS').value, name: $('ttM').value, dep: $('ttdep').value, z0: $('ttz0').value, cs: $('ttcs').value,
        rc: $('ttrc').value, vc: $('ttv').value, nx: $('ttnx').value, cycle: $('ttC').value, hand: $('ttHd').value,
        fmode: $('ttFm').value, X: $('ttX').value, m29: $('ttM29').value
      });
      if (res.error) {
        $('ttout0').textContent = res.error;
        $('ttchk').innerHTML = '';
        $('ttout').textContent = '';
        return;
      }
      $('ttout').textContent = res.lines.join('\n');
      $('ttout0').textContent = res.info.join('\n');
      $('ttchk').innerHTML = checksHtml(res.checks);
    }

    function steps() {
      const op = $('op').value, pol = op === 'pol', dt = op === 'dr' || op === 'tp' || op === 'md';
      if (op === 'md') $('qd').value = 'face';
      $('s2p').hidden = !pol; $('pol').hidden = !(pol && $('st').value && $('lead').value);
      $('sT').hidden = op !== 'tn'; $('ptn').hidden = !(op === 'tn' && $('tm').value);
      $('sH').hidden = op !== 'ht'; $('pht').hidden = !(op === 'ht' && $('hn').value);
      $('s2c').hidden = op !== 'ch'; $('pch').hidden = !(op === 'ch' && $('kyer').value && $('ksh').value);
      $('s2f').hidden = op !== 'fl'; $('fl').hidden = !(op === 'fl' && $('fd').value);
      $('s2d').hidden = !dt || op === 'md'; $('dt').hidden = !(dt && $('qd').value);
      $('s2s').hidden = op !== 'ds'; $('pds').hidden = !(op === 'ds' && $('dyer').value && $('dsh').value);
      $('ptt').hidden = op !== 'tt';
      $('pkn').hidden = op !== 'kn';
      $('pbk').hidden = op !== 'bk';
      $('pkr').hidden = op !== 'kr';
      $('paf').hidden = op !== 'af';
      $('pks').hidden = op !== 'ks';
    }

    function pickShape(sh) {
      $('kyer').value = kSide; $('ksh').value = sh;
      const set = (id, v) => { $(id).value = v; };
      if (sh === 'ar' || sh === 'ra' || sh === 'pk' || sh === 'pah') {
        if (kSide === 'id' && sh === 'ar') { set('ks', 'c'); set('ke', 'w'); } else { set('ks', 'f'); set('ke', 'c'); }
        if (sh === 'ar') { set('kr1', 0); if (!(parseFloat($('kr2').value) > 0)) set('kr2', 0.5); }
        if (sh === 'ra') { set('kr2', 0); if (!(parseFloat($('kr1').value) > 0)) set('kr1', 0.5); }
      }
      if (sh === 'cr') set('ccz', 0);
      if (sh === 'rs') { set('ccz', -20); set('ccr', 4); }
      renderDia.sig = '';
      renderTiles();
      steps();
      calcK();
    }

    // Kırmızı kontrol varsa G-kod yerine nedeni yazılır ve kopyalama kapanır
    const CHECK_LISTS = { out: 'chk', qout: 'qchk', fout: 'fchk', kout: 'kchk', dsout: 'dschk', ttout: 'ttchk' };
    const isCode = (l) => /^[A-Z(%]/.test(l) && !/^NC üretilmedi/.test(l);
    function guard(pre) {
      const lines = pre.textContent.split('\n');
      const list = CHECK_LISTS[pre.id] && $(CHECK_LISTS[pre.id]);
      const bad = lines.filter((l) => /^✗/.test(l))
        .concat(list ? Array.from(list.querySelectorAll('li.no'), (li) => li.textContent.replace(/^✗?\s*/, '✗ ')) : []);
      const blocked = bad.length > 0 || /^NC üretilmedi/.test(lines[0]);
      if (bad.length && lines.some(isCode)) pre.textContent = ['NC üretilmedi. Önce hataları düzeltin:', ...bad].join('\n');
      const id = { out: 'cp', qout: 'qcp', fout: 'fcp', kout: 'kcp', dsout: 'dscp', ttout: 'ttcp' }[pre.id];
      const btn = id ? $(id) : pre.nextElementSibling;
      if (btn && btn.tagName === 'BUTTON') btn.disabled = blocked;
      return blocked;
    }

    function copyText(btnId, preId) {
      const b = typeof btnId === 'string' ? $(btnId) : btnId, pre = typeof preId === 'string' ? $(preId) : preId;
      if (guard(pre)) return;
      // ✓/✗ kontrol satırları programa kopyalanmaz
      const txt = pre.textContent.split('\n').filter((l) => !/^[✓✗]/.test(l)).join('\n').trim();
      const done = (m) => { b.textContent = m; setTimeout(() => { b.textContent = 'G-kodu kopyala'; }, 2000); };
      // Pano API'si yoksa veya reddedilirse (iOS / güvenli olmayan bağlam) metni seçip eski yöntemle kopyala
      const fallback = () => {
        try {
          const r = document.createRange();
          r.selectNodeContents(pre);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(r);
          done(document.execCommand('copy') ? 'Kopyalandı' : 'Metin seçildi, elle kopyala');
        } catch (e) { done('Metin seçildi, elle kopyala'); }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => done('Kopyalandı')).catch(fallback);
      } else {
        fallback();
      }
    }

    const legRoot = $('legacy-view');
    new MutationObserver(() => legRoot.querySelectorAll('pre').forEach(guard))
      .observe(legRoot, { subtree: true, childList: true, characterData: true });
    legRoot.addEventListener('click', (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      const pre = b.previousElementSibling;
      if (!pre.textContent.split('\n').some((l) => /^[A-Z(%]/.test(l))) { b.textContent = 'Kopyalanacak kod yok'; setTimeout(() => { b.textContent = 'G-kodu kopyala'; }, 2000); return; }
      copyText(b, pre);
    });
    legRoot.addEventListener('input', () => {
      icons(); steps(); calc(); calcD(); calcF(); calcT(); calcH(); calcK(); calcDS(); calcTT();
    });

    $('mach').addEventListener('change', () => { setProf(); $('fm').value = $('mach').value; calc(); calcF(); });
    $('fm').addEventListener('change', () => { $('mach').value = $('fm').value; setProf(); calc(); calcF(); });
    $('qS').addEventListener('change', () => { fillM($('qS').value); calcD(); });
    $('op').addEventListener('change', () => {
      const o = $('op').value;
      if (o === 'tp') $('qv').value = 10;
      else if (o === 'dr' || o === 'md') $('qv').value = 60;
      steps(); icons(); calcD(); calc(); calcF(); calcT(); calcH(); calcK(); calcDS(); calcTT();
    });

    $('kseg').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      kSide = b.dataset.y;
      if (kSide === 'id' && $('ksh').value === 'pk') $('ksh').value = '';
      if ($('kyer').value && $('kyer').value !== kSide) { $('kyer').value = ''; $('ksh').value = ''; }
      renderTiles(); steps();
    });
    $('ktiles').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pickShape(b.dataset.t); });
    legRoot.addEventListener('focusin', (e) => {
      const k = e.target && e.target.dataset ? e.target.dataset.b : null;
      legRoot.querySelectorAll('.dm.hi').forEach((x) => x.classList.remove('hi'));
      if (k) legRoot.querySelectorAll('.dm[data-k="' + k + '"]').forEach((g) => g.classList.add('hi'));
    });
    $('hbody').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $('op').value = 'pol'; $('n').value = b.dataset.n; $('st').value = '1'; $('s').value = b.dataset.s;
      if (!$('lead').value) $('lead').value = '1';
      steps(); icons(); calc();
    });
    $('kst').addEventListener('change', calcK);
    $('ktm').addEventListener('change', calcK);
    $('cp').onclick = () => copyText('cp', 'out');
    $('qcp').onclick = () => copyText('qcp', 'qout');
    $('fcp').onclick = () => copyText('fcp', 'fout');
    $('kcp').onclick = () => copyText('kcp', 'kout');
    $('dscp').onclick = () => copyText('dscp', 'dsout');
    $('ttcp').onclick = () => copyText('ttcp', 'ttout');

    $('dseg').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      dSide = b.dataset.y;
      if ($('dyer').value && $('dyer').value !== dSide) { $('dyer').value = ''; $('dsh').value = ''; }
      renderDTiles(); steps();
    });
    $('dtiles').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      $('dyer').value = dSide; $('dsh').value = b.dataset.t;
      renderDiaD.sig = '';
      renderDTiles(); steps(); calcDS();
      const el = $('pds');
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('dsS').addEventListener('change', () => { if ($('dsS').value !== 'MAN') fillSel('dsM', $('dsS').value); calcDS(); });
    $('ttS').addEventListener('change', () => { fillSel('ttM', $('ttS').value); calcTT(); });

    // "Süreç Ağacına Aktar" bridges
    const sendPol = $('send-pol-tree');
    if (sendPol) {
      sendPol.onclick = () => onSendToTree('polygon', {
        io: $('io').value, st: $('st').value || '1', lead: $('lead').value || '1',
        n: +$('n').value, s: +$('s').value, raw: $('raw').value, c0: +$('c0').value || 0,
        d: +$('d').value, f: +$('f').value, cd: $('cd').value, pay: +$('pay').value,
        ap: +$('ap').value, zs: +$('zs').value, z0: +$('z0').value, z1: +$('z1').value,
        pt: $('pt').value, pd: +$('pd').value, fp: +$('fp').value, rpm: 2500
      });
    }
    const sendDt = $('send-dt-tree');
    if (sendDt) {
      sendDt.onclick = () => {
        const isTap = mode() === 'tp';
        onSendToTree(isTap ? 'tap' : 'drill', {
          dir: $('qd').value || 'face', n: isCenter() ? 1 : +$('qn').value, a0: +$('qa').value,
          pcd: isCenter() ? 0 : +$('qp').value, z0: +$('qz0').value, partD: +$('qo').value, zPos: +$('qz').value,
          radRUnit: $('qru').value, D: +$('qD').value, std: $('qS').value, name: $('qM').value,
          pitch: $('qpi').value, hand: $('qh').value, dep: +$('qdep').value, bt: +$('qbt').value,
          ta: +$('qta').value, qq: +$('qq').value, cs: +$('qcs').value, rc: +$('qrc').value,
          vc: +$('qv').value, nx: +$('qnx').value, fz: +$('qfz').value, rigidM: $('qms').value,
          lon: $('qlon').value, loff: $('qloff').value
        });
      };
    }
    const sendFl = $('send-fl-tree');
    if (sendFl) {
      sendFl.onclick = () => onSendToTree('flats', {
        fd: $('fd').value || 'ax', fh: +$('fh').value, fs: +$('fs').value, fn: +$('fn').value,
        fa: +$('fa').value, fD: +$('fD').value, ff: +$('ff').value, fz0: +$('fz0').value,
        fz1: +$('fz1').value, fpt: $('fpt').value, fpd: +$('fpd').value, ffp: +$('ffp').value,
        fcs: +$('fcs').value, fcl: +$('fcl').value, fyl: $('fyl').value, fso: +$('fso').value, rpm: 2500
      });
    }

    // Add ± buttons to legacy decimal inputs
    legRoot.querySelectorAll('input[inputmode="decimal"]').forEach((inp) => {
      if (inp.parentNode.classList && inp.parentNode.classList.contains('nw')) return;
      const wrap = document.createElement('span');
      wrap.className = 'nw';
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(inp);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pm';
      b.textContent = '±';
      b.setAttribute('aria-label', 'Eksi / artı');
      b.onclick = () => {
        const v = inp.value.trim();
        inp.value = v.startsWith('-') ? v.slice(1) : '-' + v;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.focus();
      };
      wrap.appendChild(b);
    });

    renderTiles();
    renderDTiles();
    fillSel('dsM', 'M');
    fillSel('ttM', 'M');
    fillM('M', 'M8');
    setProf();
    steps();
    icons();
    calc();
    calcD();
    calcF();
    calcT();
    calcH();
    calcK();
    calcDS();
    calcTT();
  }

  PC.LegacyUI = { initLegacyTools };
})(typeof window !== 'undefined' ? window : globalThis);
