"""Automated headless Chrome test runner for PocketCAM."""
import html
import json
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")


def get_browser() -> Path:
    if CHROME.exists():
        return CHROME
    if EDGE.exists():
        return EDGE
    raise RuntimeError("Neither Chrome nor Edge found for headless browser tests.")


def dump_dom(url: str) -> str:
    browser = get_browser()
    proc = subprocess.run(
        [str(browser), "--headless=new", "--disable-gpu", "--no-sandbox", "--dump-dom", url],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=30,
    )
    return proc.stdout


def to_file_url(p: Path) -> str:
    return "file:///" + quote(str(p.resolve()).replace("\\", "/"), safe=":/")


def main() -> int:
    # 1. Run CAM & Geometry unit/integration tests
    runner_url = to_file_url(ROOT / "tests" / "test_runner.html")
    dom = dump_dom(runner_url)
    m = re.search(r'<pre id="test-json">(.*?)</pre>', dom, re.S)
    if not m:
        print("FAIL: Could not extract test-json from headless browser output.")
        print(dom[:1000])
        return 1

    report = json.loads(html.unescape(m.group(1)))
    print(f"Unit & Integration Tests: {report['passed']}/{report['total']} passed")
    for item in report["results"]:
        status = "PASS" if item["ok"] else "FAIL"
        print(f"  [{status}] {item['msg']}")

    failures = len(report["failed"])

    # 1b. G-kod altın kopya karşılaştırması (Node, DOM'suz): tests/run_node.js
    import shutil
    node = shutil.which("node")
    if node:
        proc = subprocess.run([node, str(ROOT / "tests" / "run_node.js")], capture_output=True, text=True, encoding="utf-8", errors="replace")
        print(proc.stdout.strip())
        if proc.returncode != 0:
            print(proc.stderr.strip())
            failures += 1
    else:
        print("UYARI: Node bulunamadı, G-kod altın kopya testi atlandı.")

    # 2. Verify live index.html AND dist/PocketCAM.html render cleanly with 0 errors
    for target in [ROOT / "index.html", ROOT / "dist" / "PocketCAM.html"]:
        app_dom = dump_dom(to_file_url(target))
        m_nc = re.search(r'<pre id="nc-output"[^>]*>(.*?)</pre>', app_dom, re.S)
        m_metrics = re.search(r'id="top-metrics">(.*?)</div>', app_dom, re.S)
        metrics_html = m_metrics.group(1) if m_metrics else ""
        has_nc = bool(m_nc and "M30" in m_nc.group(1))
        has_ready = "Hazır" in metrics_html and "Hata:" not in metrics_html
        ok = has_nc and has_ready
        print(f"  [{'PASS' if ok else 'FAIL'}] Live DOM render check: {target.relative_to(ROOT)} (nc={has_nc}, ready={has_ready})")
        if not ok:
            failures += 1
            print("    top-metrics:", metrics_html)

    # 3. End-to-end UI interaction test against index.html (clicks tabs, contour, legacy tools, Süreç Ağacına Aktar)
    e2e_script = r"""
    <script>
      window.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
          const out = [];
          const check = (c, m) => out.push({ ok: !!c, msg: m });
          try {
            document.querySelector('#step-nav [data-a="go"][data-v="stock"]').click();
            check(document.getElementById('st-od') && document.getElementById('meta-ctrl'), 'Stock & Tool tab renders inputs');
            check(!!document.getElementById('pm-btn'), 'Post settings button is present');

            // Softkey bar + top menu open/Escape-close
            check(document.querySelectorAll('#softkeys-inner .sk').length === 5, 'Softkey bar renders 5 keys');
            const tbEl = document.getElementById('topbar');
            const tmb = document.getElementById('top-menu-btn');
            tmb.click();
            check(tbEl.classList.contains('menu-open') && tmb.getAttribute('aria-expanded') === 'true', 'Top menu opens');
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            check(!tbEl.classList.contains('menu-open') && tmb.getAttribute('aria-expanded') === 'false', 'Escape closes top menu');
            tmb.click();
            document.getElementById('step-contour').click();
            check(!tbEl.classList.contains('menu-open') && tmb.getAttribute('aria-expanded') === 'false', 'Outside click closes top menu');

            // Stock panel: tool kind selects, allowance rows, missing tool warning, auto-assign
            check(document.querySelectorAll('#step-stock .tool-row select[data-tf="kind"]').length === 8, 'Tool library renders kind select per tool');
            check(document.querySelectorAll('#step-stock .allow-row').length === 6, 'Stock allow list shows all operations');
            const allowSel = document.querySelector('#step-stock [data-ak="toolId"]');
            if (allowSel) { allowSel.value = ''; allowSel.dispatchEvent(new Event('change', { bubbles: true })); }
            const missEl = document.querySelector('#step-stock .allow-row .miss');
            check(!!missEl && missEl.textContent.includes('Eksik takım'), 'Empty tool selection raises missing-tool warning');
            const autoBtn = document.querySelector('#step-stock [data-autohint], #step-stock [data-autoop]');
            if (autoBtn) autoBtn.click();
            check(!document.querySelector('#step-stock .allow-row .miss'), 'Auto-assign button fixes missing tool');

            // Post settings modal: open, copy built-in profile, edit, verify live preview & G-code, delete
            document.getElementById('pm-btn').click();
            check(!!document.querySelector('#ov .ov') && document.getElementById('ov').textContent.includes('Tezgah postları'), 'Post settings modal opens');
            const copyBtn = document.querySelector('#ov [data-a="pmcopy"][data-v="mori"]');
            check(!!copyBtn, 'Built-in Mori profile has copy button');
            if (copyBtn) copyBtn.click();
            const fieldCount = document.querySelectorAll('#ov [data-t="m"]').length;
            check(fieldCount >= 20 && !!document.getElementById('pm-preview'), 'Copied profile edit form renders template fields and preview');
            const customKey = window.PocketCAM.State.loadFromStorage().meta.controller;
            check(!!customKey && customKey.indexOf('c_') === 0, 'Project switches to copied controller');
            const optInput = document.querySelector('#ov [data-k="tOptStop"]');
            if (optInput) {
              optInput.value = 'M00';
              optInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
            check(!!document.getElementById('pm-preview') && document.getElementById('pm-preview').textContent.includes('M00'), 'Live preview updates when template is edited');
            check(document.getElementById('nc-output').textContent.includes('M00'), 'G-code recompiles with edited template');
            const backBtn = document.querySelector('#ov [data-a="pmback"]');
            if (backBtn) backBtn.click();
            check(!!document.querySelector('#ov [data-a="pmdel"]'), 'Custom profile is listed with delete button');
            window.confirm = () => true;
            const delBtn = document.querySelector('#ov [data-a="pmdel"]');
            if (delBtn) delBtn.click();
            check(window.PocketCAM.State.loadFromStorage().meta.controller === 'mori', 'Deleting active custom post falls back to Mori');
            const closeBtn = document.querySelector('#ov [data-a="pmclose"]');
            if (closeBtn) closeBtn.click();
            check(document.getElementById('ov').innerHTML === '', 'Post settings modal closes');
            localStorage.removeItem('pocketcam_post_profiles_v1');

            document.querySelector('#step-nav [data-a="go"][data-v="contour"]').click();
            check(document.querySelectorAll('#elem-palette .elem-btn').length === 5, 'Contour element palette renders 5 tools');
            check(!!document.querySelector('#step-contour .mini-contour svg'), 'Contour live mini graph renders');
            const segBefore = document.querySelectorAll('.seg-item').length;
            document.querySelector('[data-addseg="line"]').click();
            const segAfter = document.querySelectorAll('.seg-item').length;
            check(segAfter === segBefore + 1, 'Contour Editor adds new segment');

            document.querySelector('#step-nav [data-a="go"][data-v="tree"]').click();
            const opBefore = document.querySelectorAll('.op-card').length;
            check(opBefore === 6, 'Process Tree shows 6 operations');
            check(document.querySelectorAll('#op-type-grid .op-tile').length === 12, 'Op type grid shows 12 operation types');

            document.getElementById('view-3d-btn').click();
            check(!document.getElementById('sim-canvas-3d').hidden, '3D view toggle switches canvas');
            document.getElementById('view-2d-btn').click();

            document.getElementById('mode-legacy').click();
            check(document.body.dataset.mode === 'legacy' && getComputedStyle(document.getElementById('softkeys')).display === 'none', 'Legacy mode hides MAPPS softkeys');
            const opSel = document.getElementById('op');
            opSel.value = 'ch';
            opSel.dispatchEvent(new Event('change', { bubbles: true }));
            document.querySelector('#ktiles [data-t="pah"]').click();
            check(document.getElementById('kout').textContent.includes('G01'), 'Legacy Chamfer/Taper generates G-code');

            opSel.value = 'ht';
            opSel.dispatchEvent(new Event('change', { bubbles: true }));
            const hn = document.getElementById('hn');
            hn.value = '6';
            hn.dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelector('#hbody button').click();
            check(opSel.value === 'pol' && document.getElementById('out').textContent.includes('G112'), 'Legacy Ready Sizes transfers to Polygon G112');

            document.getElementById('send-pol-tree').click();
            const opAfterSend = document.querySelectorAll('.op-card').length;
            check(opAfterSend === opBefore + 1, 'Send to Process Tree bridges Legacy -> Process Tree');

            // Quick presets: each must load a clean program (no failed checks, valid G-code)
            const quickKeys = ['steel-shaft', 'alu-shaft', 'hex-nut', 'bushing', 'threaded-rod'];
            for (const key of quickKeys) {
              if (document.getElementById('mode-cam').getAttribute('aria-selected') !== 'true') document.getElementById('mode-cam').click();
              document.getElementById('fab-quick').click();
              const qbtn = document.querySelector('#quick-preset-panel .quick-preset-btn[data-key="' + key + '"]');
              if (!qbtn) { check(false, 'Quick preset available: ' + key); continue; }
              qbtn.click();
              const errDots = document.querySelectorAll('#step-tree .status-dot.err').length;
              const metrics = (document.getElementById('top-metrics').textContent || '').replace(/\s+/g, ' ').trim();
              const nc = document.getElementById('nc-output').textContent || '';
              const ok = errDots === 0 && metrics.includes('Hazır') && !metrics.includes('Hata:') && nc.includes('M30') && !nc.includes('(HATA:');
              check(ok, 'Quick preset ' + key + ' loads with 0 errors (errDots=' + errDots + ', metrics=' + metrics + ')');
            }

            // Op type tile adds a new operation
            document.querySelector('#step-nav [data-a="go"][data-v="tree"]').click();
            const tileBefore = document.querySelectorAll('#step-tree .op-card').length;
            const tapTile = document.querySelector('#op-type-grid .op-tile[data-v="tap"]');
            if (tapTile) tapTile.click();
            check(!!tapTile && document.querySelectorAll('#step-tree .op-card').length === tileBefore + 1, 'Op type tile adds an operation');

            // Inspector: clearing the tool raises a missing-tool warning; "Otomatik Seç" fixes it
            const toolSel = document.querySelector('#step-tree .op-inspector select[data-of="toolId"]');
            if (toolSel) { toolSel.value = ''; toolSel.dispatchEvent(new Event('change', { bubbles: true })); }
            const fixBtn = document.querySelector('#step-tree .op-inspector .miss [data-a="autoop"]');
            check(!!fixBtn && fixBtn.textContent.includes('Otomatik Seç'), 'Inspector shows missing-tool warning with auto-select button');
            if (fixBtn) fixBtn.click();
            const fixedSel = document.querySelector('#step-tree .op-inspector select[data-of="toolId"]');
            check(!!fixedSel && fixedSel.value !== '' && !document.querySelector('#step-tree .op-inspector .miss'), 'Inspector auto-select restores matching tool');

            // Inspector typing keeps focus (Process Tree list refreshes without replacing inspector)
            const numInp = document.querySelector('#step-tree .op-inspector input[inputmode], #step-tree .op-inspector input[type="text"]:not([data-of="name"]), #step-tree .op-inspector input[type="number"]');
            if (numInp) {
              numInp.focus();
              numInp.value = String(parseFloat(numInp.value || '0') + 0.1);
              numInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            check(!!numInp && document.activeElement === numInp, 'Process Tree keeps inspector focus while typing');

            // Swipe navigation (touchstart/touchend on body): left -> next step, right -> previous, vertical ignored
            const touchEv = (type, x, y) => {
              const ev = new Event(type, { bubbles: true });
              const list = [{ clientX: x, clientY: y }];
              Object.defineProperty(ev, type === 'touchstart' ? 'touches' : 'changedTouches', { value: list });
              document.body.dispatchEvent(ev);
            };
            document.querySelector('#step-nav [data-a="go"][data-v="contour"]').click();
            touchEv('touchstart', 300, 300); touchEv('touchend', 140, 305);
            check(!document.getElementById('step-stock').hidden, 'Swipe left moves to next step');
            touchEv('touchstart', 140, 300); touchEv('touchend', 320, 420);
            check(!document.getElementById('step-stock').hidden, 'Vertical swipe does not change step');
            touchEv('touchstart', 140, 300); touchEv('touchend', 300, 305);
            check(!document.getElementById('step-contour').hidden, 'Swipe right moves to previous step');

            // Softkeys navigate steps (F2 Ileri -> stock)
            document.querySelector('#softkeys-inner .sk[data-v="stock"]').click();
            check(!document.getElementById('step-stock').hidden, 'Softkey Ileri navigates to stock step');

            // Quick preset panel closes on outside click
            document.getElementById('fab-quick').click();
            const qpOutside = !!document.getElementById('quick-preset-panel');
            document.getElementById('step-contour').click();
            check(qpOutside && !document.getElementById('quick-preset-panel'), 'Quick preset panel closes on outside click');

            // Quick preset panel closes on Escape
            document.getElementById('fab-quick').click();
            const qpOpen = !!document.getElementById('quick-preset-panel');
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            check(qpOpen && !document.getElementById('quick-preset-panel'), 'Quick preset panel closes on Escape');
          } catch (err) {
            check(false, 'E2E exception: ' + (err && err.message ? err.message : err));
          }
          const pre = document.createElement('pre');
          pre.id = 'e2e-json';
          pre.textContent = JSON.stringify(out);
          document.body.appendChild(pre);
        }, 120);
      });
    </script>
    """
    e2e_html = (ROOT / "index.html").read_text(encoding="utf-8").replace("</body>", e2e_script + "\n</body>")
    e2e_path = ROOT / "tests" / "_tmp_e2e.html"
    # Fix relative src/ paths since temp file lives in tests/
    e2e_html = e2e_html.replace('href="src/', 'href="../src/').replace('src="src/', 'src="../src/')
    try:
        e2e_path.write_text(e2e_html, encoding="utf-8")
        proc_e2e = subprocess.run(
            [str(get_browser()), "--headless=new", "--disable-gpu", "--no-sandbox", "--virtual-time-budget=1500", "--dump-dom", to_file_url(e2e_path)],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30,
        )
        m_e2e = re.search(r'<pre id="e2e-json">(.*?)</pre>', proc_e2e.stdout, re.S)
        if not m_e2e:
            print("  [FAIL] E2E UI test did not produce #e2e-json")
            failures += 1
        else:
            e2e_res = json.loads(html.unescape(m_e2e.group(1)))
            for item in e2e_res:
                print(f"  [{'PASS' if item['ok'] else 'FAIL'}] E2E UI: {item['msg']}")
                if not item["ok"]:
                    failures += 1
    finally:
        if e2e_path.exists():
            e2e_path.unlink()

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
