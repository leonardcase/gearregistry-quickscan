"""Reconstruct the Quick Scan browser runtime entirely from pinned public sources.

Requires Python 3.9+, Node >=20.11, npm, curl, and internet access.
Caches only verified dependencies; nothing in .work is tracked or published.
"""
from pathlib import Path, PurePosixPath
import hashlib, json, shutil, subprocess, tempfile, tarfile, os

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "tools/runtime"
WORK = BUILD / ".work"
CACHE = WORK / "downloads"
DEST = ROOT / "dist/paddle"
REV = "e5046169b225bcdfbe25d45b4e809ff0f1a69c2c"
ORT_REV = "6af1a932e2286d5c58166085d24c68783033edee"
BASE = "https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/"
FILES = {
  "upstream.tar.gz": ("https://codeload.github.com/PaddlePaddle/PaddleOCR/tar.gz/" + REV, "8b8e95dc2d938a1a959840bc274a61ebed046cda74a4bb7cec2c28ad791db20c"),
  "official_det.tar": (BASE + "PP-OCRv6_tiny_det_onnx_infer.tar", "ff6ab415b0a6e0c488550f2fb5d5046f1719848df220b2dc21b56402a65bc05d"),
  "official_rec.tar": (BASE + "PP-OCRv6_tiny_rec_onnx_infer.tar", "1e13b22717b1edd89d4cde4fda272b6c17d5b505c97c2baea99da1a3a2d54b29"),
  "ort-LICENSE.txt": ("https://raw.githubusercontent.com/microsoft/onnxruntime/" + ORT_REV + "/LICENSE", "2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c"),
  "ort-ThirdPartyNotices.txt": ("https://raw.githubusercontent.com/microsoft/onnxruntime/" + ORT_REV + "/ThirdPartyNotices.txt", "143764b952fdb1a7c69ce653bfba74a7744d6a8a573bfb73e235fba356c83de3"),
  "boost-LICENSE.txt": ("https://www.boost.org/LICENSE_1_0.txt", "c9bff75738922193e67fa726fa225535870d2aa1059f91452c411736284ad566"),
}
OLD_MANIFEST = json.loads((ROOT / "tools/runtime-sha256.json").read_text())
ORT_ASSETS = ("ort.wasm.bundle.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm")
def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for b in iter(lambda: f.read(1024*1024), b""): h.update(b)
    return h.hexdigest()
def require_hash(path, expected):
    if not path.is_file() or sha(path) != expected:
        raise SystemExit(f"SHA-256 mismatch for {path.name}; refusing different bytes.")
def run(*args, cwd=ROOT):
    subprocess.run([str(a) for a in args], cwd=cwd, check=True)
def download(name, url, expected):
    p = CACHE/name
    if p.exists():
        require_hash(p, expected)
    else:
        tmp = p.with_suffix(p.suffix + ".partial")
        try:
            print("Downloading", name, flush=True)
            run("curl", "--fail", "--location", "--proto", "=https", "--retry", "2",
                "--connect-timeout", "15", "--max-time", "300", "--silent", "--show-error",
                "--output", tmp, url)
            require_hash(tmp, expected)
            tmp.replace(p)
        finally:
            tmp.unlink(missing_ok=True)
    return p
def extract_sdk(archive, dest):
    prefix = "PaddleOCR-" + REV
    with tarfile.open(archive, "r:gz") as tar:
        for m in tar:
            parts = PurePosixPath(m.name).parts
            if len(parts) < 2 or parts[0] != prefix: continue
            if parts[1] != "paddleocr-js" and parts[1:] != ("LICENSE",): continue
            if any(x in ("..", ".", "") for x in parts) or m.name.startswith("/"):
                raise SystemExit("Unexpected archive path")
            out = dest.joinpath(*parts[1:])
            if m.isdir(): out.mkdir(parents=True, exist_ok=True)
            elif m.isfile():
                out.parent.mkdir(parents=True, exist_ok=True)
                with tar.extractfile(m) as src, out.open("wb") as dst: shutil.copyfileobj(src, dst)
            else: raise SystemExit(f"Unsupported SDK archive entry {m.name}")
    if not (dest/"paddleocr-js/packages/core/src/index.ts").is_file(): raise SystemExit("Missing SDK source")
    if not (dest/"LICENSE").is_file(): raise SystemExit("Missing upstream license")
def extract_model_configs(output):
    # The model archives have already passed their pinned SHA-256 checks.
    # Only read the exact metadata entries; do not extract archive paths.
    output.mkdir()
    for role in ("det", "rec"):
        name = "PP-OCRv6_tiny_"+role
        with tarfile.open(CACHE/("official_"+role+".tar"), "r:") as archive:
            path = name+"_onnx_infer/inference.yml"
            matches = [m for m in archive if m.name == path]
            if len(matches) != 1 or not matches[0].isfile() or matches[0].size > 1024*1024:
                raise SystemExit("Unexpected pinned model metadata entry: "+path)
            with archive.extractfile(matches[0]) as src:
                (output/(name+".yml")).write_bytes(src.read())
def collect_notices(sdk, notices):
    notices.mkdir()
    shutil.copyfile(sdk/"LICENSE", notices/"PaddleOCR-Apache-2.0.txt")
    for name in ("ort-LICENSE.txt","ort-ThirdPartyNotices.txt","boost-LICENSE.txt"):
        shutil.copyfile(CACHE/name, notices/name)
    node_modules = BUILD/"node_modules"
    # Copy exact package notices, including dependencies; these are for local output,
    # not a grant to redistribute the generated assets independently.
    lock=json.loads((BUILD/"package-lock.json").read_text())
    for package,meta in lock["packages"].items():
        p=BUILD/package
        if not package.startswith("node_modules/") or not p.is_dir(): continue
        label = package.removeprefix("node_modules/").replace("/", "__").replace("@","")
        for f in p.iterdir():
            if f.is_file() and f.name.lower().startswith(("license","notice","copying")):
                shutil.copyfile(f, notices/(label+"-"+f.name))
    clipper=(node_modules/"clipper-lib/clipper.js").read_text()
    start=clipper.find("/*"); end=clipper.find("*/",start)
    if start>=0 and end>=0:
        (notices/"clipper-lib-source-attribution.txt").write_text(clipper[start:end+2]+"\n",encoding="utf-8")
    shutil.copyfile(BUILD/"OPENCV-CSP-NOTICE.txt",notices/"OpenCV-CSP-glue-compat.txt")
    require_hash(BUILD/"EMSCRIPTEN-2.0.10-LICENSE.txt","620a78084fc7ca97c0b5dea9abf891f3ffcadfdbf305276f099c9c4e12fc1d86")
    shutil.copyfile(BUILD/"EMSCRIPTEN-2.0.10-LICENSE.txt",notices/"Emscripten-2.0.10-LICENSE.txt")
    shutil.copyfile(ROOT/"dist/paddle/NOTICES.txt",notices/"QuickScan-NOTICES.txt")
    (notices/"README.txt").write_text(
        "Locally generated dependency notices. PaddleOCR source commit "+REV+"; ORT commit "+ORT_REV+"; "
        "PaddleOCR PP-OCRv6 Tiny official ONNX archives retain upstream Apache-2.0 terms. "
        "All package versions and integrity pins are recorded in tools/runtime/package-lock.json. "
        "The OpenCV.js package includes embedded compiled code: independently verify any additional "
        "upstream/transitive notices if redistributing your generated runtime.\n", encoding="utf-8")
def main():
    CACHE.mkdir(parents=True,exist_ok=True)
    for name,(url,expected) in FILES.items(): download(name,url,expected)
    run("npm","ci","--ignore-scripts","--no-audit","--no-fund","--cache",WORK/"npm-cache","--registry","https://registry.npmjs.org",cwd=BUILD)
    run("python3",BUILD/"patch-opencv-csp.py",BUILD/"node_modules/@techstark/opencv-js/dist/opencv.js")
    with tempfile.TemporaryDirectory(prefix="build-",dir=WORK) as temp:
        temp=Path(temp); sdk=temp/"sdk"; sdk.mkdir(); stage=temp/"runtime"; stage.mkdir()
        extract_sdk(CACHE/"upstream.tar.gz",sdk)
        run("python3",BUILD/"patch-source.py",sdk,ROOT)
        configs=temp/"model-configs"
        extract_model_configs(configs)
        run("node",BUILD/"compile-model-configs.mjs",configs,
            sdk/"paddleocr-js/packages/core/src/models/quickscan-config.mjs",
            sdk/"paddleocr-js/packages/core/src/pipelines/ocr/default-config.ts",cwd=BUILD)
        run("node",BUILD/"build.mjs",sdk,stage,cwd=BUILD)
        for name in ORT_ASSETS:
            src=BUILD/"node_modules/onnxruntime-web/dist"/name
            require_hash(src,OLD_MANIFEST[name]); shutil.copyfile(src,stage/name)
        for name in ("official_det.tar","official_rec.tar"):
            shutil.copyfile(CACHE/name,stage/name); require_hash(stage/name,OLD_MANIFEST[name])
        collect_notices(sdk,stage/"third-party-notices")
        rebuilt=json.loads((ROOT/"tools/runtime-rebuild-sha256.json").read_text())
        for name,value in rebuilt.items(): require_hash(stage/name,value)
        DEST.mkdir(parents=True,exist_ok=True)
        # Legal notices are collected separately for every pinned package.
        # esbuild emits a linked comment file only when the source needs one.
        if not (stage/"quickscan-sdk.mjs.LEGAL.txt").exists():
            (DEST/"quickscan-sdk.mjs.LEGAL.txt").unlink(missing_ok=True)
        # Only install after all source, assets and generated SDK checks succeeded.
        for item in stage.iterdir():
            if item.is_dir(): shutil.copytree(item,DEST/item.name,dirs_exist_ok=True)
            else: shutil.copyfile(item,DEST/item.name)
        print("Verified upstream-only Quick Scan runtime installed.")
if __name__=="__main__": main()
