"""Prepare a reviewed, source-reconstructed Quick Scan for static hosting.
Run npm run setup and npm test first. Do not publish until notice review is complete.
"""
from pathlib import Path
from html import escape
from urllib.parse import quote
import shutil, subprocess, hashlib, json, re
root=Path(__file__).resolve().parent.parent
dist=root/'dist'
notices=dist/'paddle/third-party-notices'
if not (dist/'paddle/quickscan-sdk.mjs').is_file() or not notices.is_dir():
    raise SystemExit('Run npm run setup first.')

# This script does not alter the hash-verified OCR binaries. Gather only
# upstream text notices; fail closed if an expected source changes.
MANIFEST = {'OpenCV-4.10.0-LICENSE.txt': ['https://raw.githubusercontent.com/opencv/opencv/4.10.0/LICENSE', 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30'], 'zlib-1.3.1-LICENSE.txt': ['https://raw.githubusercontent.com/opencv/opencv/4.10.0/3rdparty/zlib/LICENSE', '845efc77857d485d91fb3e0b884aaa929368c717ae8186b66fe1ed2495753243'], 'protobuf-3.19.1-LICENSE.txt': ['https://raw.githubusercontent.com/opencv/opencv/4.10.0/3rdparty/protobuf/LICENSE', '6e5e117324afd944dcf67f36cf329843bc1a92229a8cd9bb573d7a83130fea7d'], 'flatbuffers-23.5.9-LICENSE.txt': ['https://raw.githubusercontent.com/opencv/opencv/4.10.0/3rdparty/flatbuffers/LICENSE.txt', 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30'], 'openjpeg-2.5.0-LICENSE.txt': ['https://raw.githubusercontent.com/opencv/opencv/4.10.0/3rdparty/openjpeg/LICENSE', 'a6af136f3e15038a666b61f376612a07d9a4e48cb7c01adbf3e33b3f14ab49b6'], 'Emscripten-2.0.10-LICENSE.txt': ['https://raw.githubusercontent.com/emscripten-core/emscripten/2.0.10/LICENSE', '620a78084fc7ca97c0b5dea9abf891f3ffcadfdbf305276f099c9c4e12fc1d86'], 'musl-COPYRIGHT.txt': ['https://raw.githubusercontent.com/emscripten-core/emscripten/2.0.10/system/lib/libc/musl/COPYRIGHT', '70ca142d257e2690a1f8eda8a296e64a6d1b16d8aee6784f8ddcf67f3163635d'], 'LLVM-10.0.0-LICENSE.txt': ['https://raw.githubusercontent.com/llvm/llvm-project/llvmorg-10.0.0/llvm/LICENSE.TXT', '8d85c1057d742e597985c7d4e6320b015a9139385cff4cbae06ffc0ebe89afee'], 'JSBN-Tom-Wu-LICENSE.txt': ['https://crypto.stanford.edu/~tjw/jsbn/LICENSE', 'e0e396530fd1624126e9a7e0df94811e4062e03baeccb07bc33c934b0fd93a85'], 'Emscripten-libcxx-LICENSE.txt': ['https://raw.githubusercontent.com/emscripten-core/emscripten/2.0.10/system/lib/libcxx/LICENSE.TXT', '539dd7aed86e8a4f12cbdd0e6c50c189c7d74847e4fecc64ce2c6ee3a01da38b'], 'Emscripten-libcxxabi-LICENSE.txt': ['https://raw.githubusercontent.com/emscripten-core/emscripten/2.0.10/system/lib/libcxxabi/LICENSE.TXT', 'e2b35be49f7284a45b7baca8fc7b3ab7440e7902392b2528a457816b5bb2a15c'], 'Emscripten-compiler-rt-LICENSE.txt': ['https://raw.githubusercontent.com/emscripten-core/emscripten/2.0.10/system/lib/compiler-rt/LICENSE.TXT', '1a8f1058753f1ba890de984e48f0242a3a5c29a6a8f2ed9fd813f36985387e8d'], 'Emscripten-libunwind-LICENSE.txt': ['https://raw.githubusercontent.com/emscripten-core/emscripten/2.0.10/system/lib/libunwind/LICENSE.TXT', 'ff6be834342dade210cbd1cfcbe57c13f88e7e43f889787d0fb01645059a86de']}
extra=notices/'additional-binary-notices'
extra.mkdir(exist_ok=True)
for name, (url, expected) in MANIFEST.items():
    target=extra/name
    if not target.is_file() or hashlib.sha256(target.read_bytes()).hexdigest()!=expected:
        tmp=target.with_suffix('.download')
        try:
            subprocess.run(['curl','--fail','--location','--proto','=https','--retry','2','--max-time','60','--silent','--show-error','--output',str(tmp),url],check=True)
            if hashlib.sha256(tmp.read_bytes()).hexdigest()!=expected:
                raise SystemExit(f'Notice checksum mismatch: {name}')
            tmp.replace(target)
        finally:
            tmp.unlink(missing_ok=True)
(extra/'README.txt').write_text('Additional binary-distribution notice inventory (candidate)\nOpenCV.js package: @techstark/opencv-js 4.10.0-release.1. The tagged package README identifies https://docs.opencv.org/4.10.0/opencv.js as the original distribution. Its embedded build information reports OpenCV 4.10.0, zlib 1.3.1, protobuf 3.19.1, Flatbuffers 23.5.9, JPEG 2000 (OpenJPEG 2.5.0), Emscripten target and C++ compiler 10.0.0. The recorded build info is included.\nOpenCV and its vendored libraries: https://github.com/opencv/opencv/tree/4.10.0/3rdparty and https://github.com/opencv/opencv/blob/4.10.0/LICENSE.\nEmscripten 2.0.10 is the documented OpenCV.js toolchain; exact compiler SDK version is not proven by the package. Conservatively include the Emscripten, musl, compiler-rt, libc++, libc++abi, libunwind notices from that release, and LLVM 10.0.0 notice, without asserting that every listed component was linked or that the toolchain bitstream is independently reproducible. https://github.com/emscripten-core/emscripten/tree/2.0.10/system/lib and https://github.com/llvm/llvm-project/tree/llvmorg-10.0.0\nClipper 6.4.2 includes the original Clipper, translation, JSBN attribution blocks, plus the accompanying JSBN license from https://crypto.stanford.edu/~tjw/jsbn/LICENSE.\nThese supplement the exact package notices collected by setup. This inventory is a best-effort candidate pending confirmation of remaining linked runtime provenance; see https://github.com/TechStark/opencv-js/issues/120.\n')
(extra/'source-manifest.json').write_text(json.dumps(MANIFEST,indent=2))
clipper=(root/'tools/runtime/node_modules/clipper-lib/clipper.js').read_text()
(extra/'clipper-JSBN-original-attributions.txt').write_text(clipper.split('(function ()',1)[0])
(extra/'OpenCV-4.10.0-build-information.txt').write_text(subprocess.check_output(['node','-e','const cv=require("@techstark/opencv-js");cv.then(v=>{console.log(v.getBuildInformation());process.exit()})'],cwd=root/'tools/runtime',text=True))

shutil.copyfile(root/'LICENSE',dist/'LICENSE.txt')
shutil.copyfile(root/'NOTICE',dist/'NOTICE.txt')
files=sorted(str(x.relative_to(notices)) for x in notices.rglob('*') if x.is_file() and x.name!='index.html')
(notices/'index.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Quick Scan third-party notices</title><h1>Quick Scan third-party notices</h1><p>Collected upstream notices and supplementary binary-distribution inventory.</p><p><a href="../../LICENSE.txt">Project license</a> · <a href="../../NOTICE.txt">Project notice</a> · <a href="../../index.html">Quick Scan</a></p><ul>'+''.join(f'<li><a href="{quote(s)}">{escape(s)}</a></li>' for s in files)+'</ul></html>')

headers = "/*\n  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'none'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Resource-Policy: same-origin\n"

index=dist/'index.html'
page=index.read_text()
old='Experimental recognition · verify the label before adding inventory.'
if 'paddle/third-party-notices/index.html' not in page:
    if old not in page: raise SystemExit('Expected demo footer not found')
    page=page.replace(old,old+' This is an experimental demo, not security-audited software. <a href="paddle/third-party-notices/index.html">Third-party notices</a>. <a href="LICENSE.txt">Project license</a>.')
    index.write_text(page)
# Both runtime and application assets are content-addressed. This prevents a
# deployment from loading an old SDK (or old configuration/model metadata)
# under a new policy. App-only releases retain the identical runtime URL.
runtime_files=sorted(p for p in (dist/'paddle').iterdir() if p.is_file() and
                     (p.suffix in ('.js','.mjs','.wasm','.tar','.json') or p.name.endswith('.LEGAL.txt')))
runtime_digest=hashlib.sha256()
runtime_digest.update(b'quickscan-versioned-runtime-v1')
for source in runtime_files:
    runtime_digest.update(source.name.encode()+b'\0'+source.read_bytes()+b'\0')
runtime_prefix=f'runtimes/{runtime_digest.hexdigest()[:16]}'
runtime_dir=dist/runtime_prefix
runtime_dir.mkdir(parents=True,exist_ok=True)
for source in runtime_files:
    shutil.copyfile(source,runtime_dir/source.name)
if not (runtime_dir/'quickscan-sdk.mjs').is_file() or not any(runtime_dir.glob('*.wasm')):
    raise SystemExit('Missing complete versioned OCR runtime')
version=json.loads((root/'package.json').read_text())['version']
assets=sorted(p for p in dist.iterdir() if p.is_file() and p.suffix in ('.js','.json','.css'))
digest=hashlib.sha256()
digest.update(b'quickscan-versioned-app-v2'+runtime_prefix.encode())
for source in assets:
    digest.update(source.name.encode()+b'\0'+source.read_bytes()+b'\0')
prefix=f'releases/{version}-{digest.hexdigest()[:16]}'
release=dist/prefix
release.mkdir(parents=True,exist_ok=True)
for source in assets:
    target=release/source.name
    if source.name=='engine.js':
        body=source.read_text()
        if body.count("'./paddle/")!=2:
            raise SystemExit('Unexpected OCR runtime paths; review versioned asset packaging')
        target.write_text(body.replace("'./paddle/",f"'../../{runtime_prefix}/"))
    else:
        shutil.copyfile(source,target)
for name in ('app.js','engine.js','fields.js','brands.json','brand-rules.json','style.css'):
    if not (release/name).is_file():
        raise SystemExit('Missing release asset: '+name)
if not all((release/name).exists() for name in ('brand-evidence.js','label-geometry.js')):
    raise SystemExit('Missing 0.4 application modules')
for key,name in [('href','style.css'),('src','app.js')]:
    page,count=re.subn(r'('+key+r'=")(?:releases/[^"]+/)?'+re.escape(name)+r'(")',lambda m:m.group(1)+prefix+'/'+name+m.group(2),page)
    if count!=1:
        raise SystemExit('Expected exactly one application asset reference: '+name)
index.write_text(page)
headers+=f'/{prefix}/*\n  Cache-Control: public, max-age=31536000, immutable\n/{runtime_prefix}/*\n  Cache-Control: public, max-age=31536000, immutable\n'
(dist/'_headers').write_text(headers)
oversize=[str(p.relative_to(dist)) for p in dist.rglob('*') if p.is_file() and p.stat().st_size>25*1024*1024]
print('Versioned application:',prefix)
print('Versioned runtime:',runtime_prefix)
if oversize: raise SystemExit(f'Cloudflare Pages asset limit exceeded: {oversize}')
print(f'Checked static deployment size and linked {len(files)} notice files.')
