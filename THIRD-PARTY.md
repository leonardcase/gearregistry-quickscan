# Dependency provenance and release boundary

Quick Scan 0.3 is a source-only release candidate. Its repository does not distribute generated vendor runtime/model binaries; `npm run setup` fetches pinned public upstream sources and creates the local runtime. The old 0.1/0.2 exact-bundle installer remains only for historical reproducibility.

| Dependency | Pin | Upstream |
| --- | --- | --- |
| PaddleOCR.js | npm 0.4.2; release source gitHead e5046169b225bcdfbe25d45b4e809ff0f1a69c2c | [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR/tree/e5046169b225bcdfbe25d45b4e809ff0f1a69c2c/paddleocr-js) |
| PP-OCRv6 Tiny detector/recognizer | Official ONNX tar archives; SHA-256 identical to original prototype | [PaddleOCR browser documentation](https://www.paddleocr.ai/latest/en/version3.x/inference_deployment/cross_platform/browser.html); [detector model card](https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_det_onnx), [recognizer model card](https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_rec_onnx) |
| ONNX Runtime Web | 1.31.1, CPU WASM; license/notices pinned to release commit 6af1a932e2286d5c58166085d24c68783033edee | [ONNX Runtime](https://github.com/microsoft/onnxruntime/tree/6af1a932e2286d5c58166085d24c68783033edee) |
| OpenCV.js | @techstark/opencv-js 4.10.0-release.1 | [OpenCV.js](https://github.com/TechStark/opencv-js) |
| Clipper | clipper-lib 6.4.2 | [npm](https://www.npmjs.com/package/clipper-lib/v/6.4.2) |
| js-yaml (build only) | 4.3.3 | [js-yaml](https://github.com/nodeca/js-yaml) |
| Build tool | esbuild 0.25.12 | [esbuild](https://github.com/evanw/esbuild) |

The npm package integrity pins and complete resolved dependency versions are in `tools/runtime/package-lock.json`. `tools/setup-runtime.py` pins the GitHub source archive, model archives and license/notice downloads by SHA-256. `tools/runtime/patch-source.py` applies the source modifications to the exact SDK, checks expected anchors and identifies changes; `tools/runtime/build.mjs` builds the local browser SDK. `tools/runtime-rebuild-sha256.json` verifies the generated SDK; `tools/runtime-sha256.json` preserves the historic runtime/model hashes.

PaddleOCR and the model cards declare Apache-2.0; OpenCV.js's package includes Apache-2.0 license text. ONNX Runtime is MIT; Clipper declares the Boost Software License 1.0; js-yaml is MIT. Setup collects the upstream PaddleOCR license, exact ORT license and ThirdPartyNotices.txt, the Boost license, Clipper attribution and available license/notice files for the pinned npm dependencies at `dist/paddle/third-party-notices/`. The generated bundle's esbuild legal-comment file, if emitted, is also kept locally. The YAML dependency is build-only: setup converts metadata from the two SHA-256-verified model archives into exact, embedded configuration lookups; browser SDK initialization rejects any other model metadata. No js-yaml code is bundled or downloaded by the browser. The pinned OpenCV JavaScript glue compatibility patch preserves embedded WASM bytes and adapts static binding closures from Emscripten 2.0.10; its exact license and attribution are retained in tools/runtime/ and copied into generated notices. The source-level Quick Scan changes do not redistribute a prebuilt SDK.

See [SECURITY-DEPENDENCIES.md](SECURITY-DEPENDENCIES.md) for the scope and limits of the dependency audit.

This source-only workflow avoids redistributing the third-party binaries. Any separate distribution of the generated browser SDK, the OpenCV/WASM files, or model archive requires confirming the applicable additional third-party notices, including transitive libraries in the compiled OpenCV.js runtime. The license and notice inventory is not a claim that a redistributed binary package has received a complete legal audit. Do not commit generated runtime, cache or node_modules.

The eight public sample photographs and their reference crops retain the separately listed licenses in [benchmarks/IMAGE-CREDITS.md](benchmarks/IMAGE-CREDITS.md).
