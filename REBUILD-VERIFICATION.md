# Quick Scan 0.3 source rebuild verification

December 22, 2026. This verifies the release candidate's reproducible Linux setup and its browser behavior and individual mobile observations, not independent production accuracy or a representative mobile performance benchmark.

## Independent-from-private-bundle setup

A new copy of the 0.2 source tree, with only the 0.3 setup and engine changes and no runtime assets, was used for `npm run setup`. The official PaddleOCR gitHead archive at e5046169b225bcdfbe25d45b4e809ff0f1a69c2c and both model archives downloaded successfully. The two official model archive hashes and three ONNX Runtime Web files exactly match the historic 0.1/0.2 manifest. The rebuilt SDK hash is recorded in `tools/runtime-rebuild-sha256.json`; two independent source extractions/bundles produced the same SHA-256. The previous minified demo bundle was not used.

All tests passed: field extraction/reconciliation, orientation and fine-angle logic, close-up grouping, manual reassignment, timing, original recorded OCR fixtures and Oakworks capture/ambiguity tests. The Oakworks tests replay recorded manufacturer manual OCR excerpts rather than redistributing the images.

## Actual browser test of rebuilt SDK

| Sample | Make | Model | Suggested serial |
| --- | --- | --- | --- |
| Ensoniq | Ensoniq | DP/4 | DP-15079 |
| Denon | Denon | PMA-980R | 1102403825 |
| Pioneer | Pioneer | VSX-1020-K | JLIL004480ER |
| Revox | Revox | B 77 MKII | 131430 |
| Technics | Technics | RS-M270X(S) | CJ102816 |
| JBL | JBL | XTREME | blank (unscored label; no reference serial) |
| Yamaha | Yamaha | KX-E3__ | S172334Y0 (provisional visual transcription) |
| Fender | Fender | Hot Rod DeVille 212 | B-032343 |

Revox and Fender used rotated-region detection. Actual text crops remained visible. Yamaha's model was left uncertain, not silently inferred; the historical 0.2 replay yielded KX-E30_ and S172334Y_. These are eight development samples, not a held-out corpus. This browser environment's elapsed times ranged from 2.86 to 11.88 seconds for the warm sequence; the prior iPhone numbers remain historical 0.1/0.2 observations. 

## Observed iPhone performance, 0.3 rebuilt SDK

Leonard tested the private hosted 0.3 demo on his iPhone on December 22. The timing disclosure reported SDK loading 1.30 s, model/WASM initialization 1.22 s, total warmup 2.52 s, and ready 2.92 s after page navigation. The scan took 2.19 s, including a 279 ms rotated-region pass, with 0 ms remaining model wait after photo selection. These are user-reported individual observations, not a statistical benchmark or evidence of cold-download performance. They establish a reference for later Android and slower-device tests. A separate clean setup on Leonard’s Mac remains to be verified.
