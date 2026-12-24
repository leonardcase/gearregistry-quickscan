"""Optional isolated Chromium integration tests; no network service or third-party
site is used. Install Playwright 1.62.0 and its Chromium, or pass a local
Chromium binary via --chromium. Run npm run setup first for the real OCR test.
The fixture engine exists only in a temporary directory and is never deployed.
"""
import argparse
import ast
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
import re
import shutil
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PHOTO = ROOT / "benchmarks/dist/images/01.jpg"
PAYLOAD = '<img src="https://example.invalid/forbidden" onerror="window.__quickscanXss=1"><script>window.__quickscanXss=1</script>'
EXTERNAL = "https://example.invalid/forbidden-preview"
SVG = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' onload='window.__quickscanXss=1'/>"
PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII="


def policy_headers():
    # Parse the static literal, rather than executing the release packager.
    tree = ast.parse((ROOT / "tools/prepare-public-demo.py").read_text())
    value = next(ast.literal_eval(node.value) for node in tree.body if isinstance(node, ast.Assign)
                 and any(isinstance(t, ast.Name) and t.id == "headers" for t in node.targets))
    return [tuple(line.strip().split(": ", 1)) for line in value.splitlines() if line.startswith("  ")]


def mock_runtime(directory):
    for path in (ROOT / "dist").iterdir():
        if path.is_file() and path.suffix in (".html", ".js", ".json", ".css"):
            shutil.copyfile(path, directory / path.name)
    # Packaged index references content-addressed application files. Only this
    # isolated mock uses unversioned copies of the source module graph.
    index=directory/"index.html"
    index.write_text(re.sub(r'releases/[^"/]+/(app\.js|style\.css)',r'\1',index.read_text()))
    encoded = json.dumps([PAYLOAD, EXTERNAL, SVG, PIXEL])
    (directory / "engine.js").write_text("""
const [payload,external,svg,pixel]=%s;
let ready=false;
export async function warm(){ready=true;return true}
export function warmupInfo(){return ready?[{ms:1,ready:2,failed:false,rows:[]}]:[]}
export async function scan(img){
 const w=img.width,h=img.height;
 const mk=(text,x,y,a,b,preview)=>({text,score:.99,preview,poly:[[x*w,y*h],[(x+a)*w,y*h],[(x+a)*w,(y+b)*h],[x*w,(y+b)*h]]});
 return {image:{width:w,height:h},items:[
  mk('ENSONIQ',.1,.1,.2,.04,pixel),
  mk('MODEL: DP/4',.1,.2,.2,.04,pixel),
  mk('SERIAL NUMBER: DP-15079',.1,.3,.3,.04,pixel),
  mk(payload,.6,.7,.3,.04,external),
  mk('Untrusted evidence URL',.6,.8,.3,.04,svg)
 ]};
}
""" % encoded)


def test(browser, directory, mock, cases=None):
    headers = policy_headers()
    # The mock should work under strict CSP independently of the vendor SDK.
    if mock:
        headers = [(key, value.replace(" 'unsafe-eval'", "")) for key, value in headers]

    class Handler(SimpleHTTPRequestHandler):
        def end_headers(self):
            for key, value in headers:
                self.send_header(key, value)
            super().end_headers()

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(directory)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    requests, errors = [], []
    page.add_init_script("""window.__quickscanViolations=[];
document.addEventListener('securitypolicyviolation', e=>window.__quickscanViolations.push([e.violatedDirective,e.blockedURI]));
""")
    page.on("request", lambda r: requests.append((r.method, r.url, r.post_data is not None)))
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        page.goto(base, wait_until="domcontentloaded")
        page.locator("#modelStatus[data-state=ready],#modelStatus[data-state=failed]").wait_for(timeout=120000)
        assert page.locator("#modelStatus").get_attribute("data-state") == "ready", f"runtime failed to warm up: {errors}"
        cases = cases or [("Ensoniq", PHOTO, ["Ensoniq", "DP/4", "DP-15079"])]
        print("Warmup:", page.locator("#modelStatus").inner_text(), flush=True)
        for name, image, expected in cases:
            page.locator("#photo").set_input_files(str(image))
            page.locator("#results").wait_for(state="visible", timeout=180000)
            values = [page.locator("#field-" + k).input_value() for k in ("brand", "model", "serial")]
            assert values == expected, f"{name}: recognition output differs from reference"
            print(name, "PASS", page.locator("#timing").inner_text(), flush=True)
        if mock:
            page.locator("#details summary").click()
            boxes = page.locator("#allBoxes input").evaluate_all("(elements)=>elements.map(e=>e.value)")
            index = boxes.index(PAYLOAD) + 1
            assert page.locator("#allBoxes img[src^='https:']").count() == 0
            assert page.locator("#allBoxes img[src^='data:image/svg']").count() == 0
            assert page.locator("#allBoxes img[src^='data:image/png;base64,']").count() > 0
            page.get_by_role("button", name=f"Choose field for detected box {index}").click()
            page.get_by_role("button", name=f"Use box {index} for Make").click()
            assert page.locator("#field-brand").input_value() == PAYLOAD
            assert page.locator("#fields img[src^='https:']").count() == 0
            assert page.evaluate("window.__quickscanXss===undefined")
            assert page.locator("script").count() == 1
        # No request bodies, third-party connections, dynamic query data or
        # paths outside the static build may be sent during scanning.
        for method, url, body in requests:
            if url.startswith("data:"):
                continue
            assert url.startswith(base + "/") and method in ("GET", "HEAD") and not body, (method, url)
            path = urlsplit(url).path
            assert not urlsplit(url).query, f"unexpected request query: {url}"
            assert path == "/" or (directory / path.lstrip("/")).is_file(), f"unexpected static path: {url}"
        assert not errors, errors
        violations = page.evaluate("window.__quickscanViolations")
        assert not violations, violations
        print(("MOCK injection and manual reassignment" if mock else "REAL OCR and privacy"),
              "PASS;", len(requests), "static requests; no external connections, request bodies or CSP violations")
    finally:
        context.close()
        server.shutdown()
        server.server_close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path, help="Optional local Chromium executable")
    parser.add_argument("--mock-only", action="store_true", help="Unit-level browser security test without OCR dependencies")
    parser.add_argument("--all-public", action="store_true", help="Verify all eight published full-photo cases")
    parser.add_argument("--private-manifest", type=Path, help="Optional separate JSON manifest of [{name,image,expected:[make,model,serial]}]; not committed")
    args = parser.parse_args()
    cases=[("Ensoniq", PHOTO, ["Ensoniq", "DP/4", "DP-15079"])]
    if args.all_public:
        expected=[
          ("Denon","03.jpg",["Denon","PMA-980R","1102403825"]),
          ("Pioneer","04.jpg",["Pioneer","VSX-1020-K","JLIL004480ER"]),
          ("Revox","09.jpg",["Revox","B 77 MKII","131430"]),
          ("Technics","12.jpg",["Technics","RS-M270X(S)","CJ102816"]),
          ("JBL","13.jpg",["JBL","XTREME",""]),
          ("Yamaha","14.jpg",["Yamaha","KX-E3__","S172334Y0"]),
        ]
        cases.extend((name,PHOTO.parent/image,values) for name,image,values in expected)
        cases.append(("Fender",ROOT/"benchmarks/fender.jpg",["Fender","Hot Rod DeVille 212","B-032343"]))
    if args.private_manifest:
        for row in json.loads(args.private_manifest.read_text()):
            cases.append((row["name"],Path(row["image"]),row["expected"]))
    with sync_playwright() as p, TemporaryDirectory(prefix="quickscan-security-") as temporary:
        directory = Path(temporary)
        browser = p.chromium.launch(executable_path=str(args.chromium) if args.chromium else None,
                                    headless=True, args=["--disable-dev-shm-usage"])
        try:
            mock_runtime(directory)
            test(browser, directory, True)
            if not args.mock_only:
                test(browser, ROOT / "dist", False, cases)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
