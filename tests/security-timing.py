"""Optional paired browser performance comparison between two prepared builds.

Use the same Chromium binary and unchanged public Ensoniq fixture for both
runs. Each build warms once; alternate A/B order. Timings are measured by the
app itself and are specific to this device and current CPU load.
"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from statistics import median
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
PHOTO=ROOT/"benchmarks/dist/images/01.jpg"


def serve(directory):
    # Read the default Cloudflare header stanza from a prepared deployment.
    headers=[]
    for line in (directory/"_headers").read_text().splitlines()[1:]:
        if not line.startswith("  "):
            break
        headers.append(tuple(line.strip().split(": ",1)))
    class Handler(SimpleHTTPRequestHandler):
        def end_headers(self):
            for key,value in headers:self.send_header(key,value)
            super().end_headers()
        def log_message(self,*args):pass
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(directory)))
    Thread(target=server.serve_forever,daemon=True).start()
    return server,f"http://127.0.0.1:{server.server_port}"


def scan(page):
    page.locator("#photo").set_input_files(str(PHOTO))
    page.locator("#results").wait_for(state="visible",timeout=120000)
    text=page.locator("#timing").inner_text()
    values=[page.locator("#field-"+k).input_value() for k in ("brand","model","serial")]
    assert values==["Ensoniq","DP/4","DP-15079"],values
    val,unit,*_=text.split()
    return float(val)/(1000 if unit=="ms" else 1)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("baseline",type=Path)
    ap.add_argument("--candidate",type=Path,default=ROOT/"dist")
    ap.add_argument("--chromium",type=Path)
    ap.add_argument("--repeats",type=int,default=3)
    args=ap.parse_args()
    if args.repeats<1:ap.error("repeats must be positive")
    servers=[serve(p.resolve()) for p in (args.baseline,args.candidate)]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=str(args.chromium) if args.chromium else None,headless=True,args=["--disable-dev-shm-usage"])
        try:
            pages=[]
            for label,(server,url) in zip(("Baseline","Hardened"),servers):
                ctx=browser.new_context(viewport={"width":390,"height":844})
                page=ctx.new_page();page.goto(url,wait_until="domcontentloaded")
                page.locator("#modelStatus[data-state=ready],#modelStatus[data-state=failed]").wait_for(timeout=120000)
                assert page.locator("#modelStatus").get_attribute("data-state")=="ready"
                print(label,"warmup",page.locator("#modelStatus").inner_text(),flush=True)
                pages.append(page)
            results=[[],[]]
            for i in range(args.repeats):
                for j in ((0,1) if i%2==0 else (1,0)):
                    results[j].append(scan(pages[j]))
                print("Pair",i+1,results[0][-1],results[1][-1],flush=True)
            a,b=map(median,results)
            print("Median warm scan",a,b,"seconds; relative time change",(b/a-1)*100,"percent")
        finally:
            browser.close()
            for server,_ in servers:server.shutdown();server.server_close()


if __name__=="__main__":main()
