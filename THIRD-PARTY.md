# Dependency provenance and public-release boundary

The original project code is separate from the runtime and model files. In the private runnable review package, the following assets are present. In the public-source candidate, generated runtime assets are excluded; install an authorized exact local copy with the provided script and verify the SHA-256 manifest.

| Dependency | Version / identity | Upstream |
|---|---|---|
| PaddleOCR.js | 0.4.2, browser demo bundle with local Quick Scan patches | [PaddleOCR official repository](https://github.com/PaddlePaddle/PaddleOCR), [browser deployment docs](https://www.paddleocr.ai/latest/en/version3.x/inference_deployment/cross_platform/browser.html), [SDK npm package](https://www.npmjs.com/package/@paddleocr/paddleocr-js/v/0.4.2) |
| PaddleOCR | PP-OCRv6 Tiny detection and recognition ONNX weights, repacked to model/config only | [official model documentation](https://www.paddleocr.ai/latest/en/version3.x/inference_deployment/cross_platform/browser.html) |
| ONNX Runtime Web | 1.31.1, CPU-only WASM | [ONNX Runtime](https://github.com/microsoft/onnxruntime) |
| OpenCV.js | OpenCV 4.10.0, @techstark/opencv-js | [OpenCV.js package source](https://github.com/TechStark/opencv-js) |
| Clipper | clipper-lib, embedded version 6.4.2.2 | [clipper-lib npm](https://www.npmjs.com/package/clipper-lib) |
| js-yaml | major version 4, exact version needs confirmation | [js-yaml](https://github.com/nodeca/js-yaml) |

The main PaddleOCR and OpenCV projects use Apache-2.0, and ONNX Runtime uses MIT. These top-level identifications alone do not demonstrate all redistribution obligations are met. The minified browser bundle contains dependencies whose individual notices and exact versions must be checked, as do the compiled WASM transitive libraries and model redistribution terms. The private bundle's existing NOTICES.txt is an incomplete starting inventory.

The local environment could not download the upstream npm metadata and package archives to collect and validate the full notices. The network permission review timed out; this does not indicate the dependency is unsafe. Do not publish the bundled SDK/runtime/model files until that check is complete. Alternatively, complete and test a documented setup that builds from pinned upstream package source and downloads verified model weights.

The exact tested runtime asset hashes are stored in tools/runtime-sha256.json; tools/install-runtime.py verifies every asset and applies the reproducible SDK patch when given the matching unpatched bundle. Local runtime reconstruction was checked against the original deployed bytes, but a fresh public-only installation from upstream network sources has not yet been validated. No public demo should be advertised as ready until that is done.

The model archive URLs identified by the bundled SDK are:
- https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv6_tiny_det_onnx_infer.tar
- https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv6_tiny_rec_onnx_infer.tar

These upstream archives are not necessarily byte-identical to the local repacked archives, so the install script deliberately does not accept a different digest.

See benchmarks/IMAGE-CREDITS.md for the licenses and attribution of the eight included public photographs and their reference crops.
