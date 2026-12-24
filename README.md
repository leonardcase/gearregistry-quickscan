# GearRegistry Quick Scan — 0.4.1 security-hardening candidate

Privacy-first, browser-local equipment-label OCR: photograph an equipment label and review editable make, model and serial-number suggestions with the actual text crops directly above the fields.

**Designed by Leonard Case, developed and tested in collaboration with ChatGPT.**

Version 0.4 separates the name and alias catalog from exceptional extraction rules, uses geometric association of model and serial labels, and makes a bounded serial-label retry when no serial is found. Version 0.3 reconstructs the browser OCR runtime entirely from pinned public upstream sources, retaining the independently tested Oakworks extension and generic serial capture groups from 0.2. See [CHANGELOG.md](CHANGELOG.md).

## Security and usage limitations

Quick Scan is an experimental prototype, not a security-audited production component. The security-hardening candidate eliminates runtime YAML parsing, disables JavaScript dynamic evaluation, and restricts browser network and evidence-preview behavior. Model files and rebuilt runtime assets are hash-verified. See [security scope and limits](SECURITY.md) and the [dependency audit](SECURITY-DEPENDENCIES.md), including the deferred device-side resource concern.

## Why

Reading tiny, crowded equipment labels and typing long serial numbers is difficult, especially for users with dyslexia. A small recognition error can make an inventory entry unusable. Quick Scan prioritizes a correctable suggestion backed by visual evidence over a confident-looking guess. This is an experimental standalone component of GearRegistry, not the inventory management or rental application itself.

## Run the demo

Requirements: recent browser with WebAssembly, Node.js 20.11 or newer, npm, Python 3.9 or newer, curl and an internet connection for setup. Run from the repository root:

```sh
npm run setup
npm test
npm run serve
```

Setup downloads the pinned PaddleOCR source commit, official Tiny ONNX archives, ONNX Runtime Web and npm build dependencies. It applies the source patch, builds a browser-local SDK and verifies all critical runtime hashes before installing the generated assets. No private bundle or API key is required. The first setup downloads a roughly 111 MB source archive; later runs reuse the verified cache. Generated files and dependencies are ignored by Git. See [dependency provenance](THIRD-PARTY.md).

Open http://localhost:8000, choose a photo, and wait for the model to finish reading. Try one of the attributed images in `benchmarks/dist/images/`, or `benchmarks/fender.jpg`. When hosted via HTTPS, a mobile browser can use its normal photo/file picker. Keep a sharp photo with good lighting; use a second photo when uncertain. No API key or server-side recognition is required. All model assets load from the same site; photo processing stays within the browser.

## Architecture and design decisions

- **JavaScript ES modules + HTML/CSS**; no client framework. The source-only setup builds the SDK; the application itself needs no framework build.
- **PaddleOCR PP-OCRv6 Tiny**, ONNX Runtime Web (WASM, single thread) and OpenCV.js. Preload the model while waiting for a photograph.
- Run detection twice with 1.8 and 1.4 unclip ratios. Extra padding sometimes recovers clipped character strokes; tighter boxes avoid merging crowded text.
- Rectify perspective for each detected quadrilateral. Compare opposite orientations, then use nearby aligned text as corroboration. Retry small angles on conflicted crops when justified. Conditionally rotate and redetect a compact cluster of sideways label text, mapping its coordinates back to the original image.
- Identify compact groups of related equipment text. When needed, enlarge a candidate label region and run local recognition again without discarding the rest of the photo.
- Extract fields using nearby label cues and scoped make/model rules. The Fender Hot Rod DeVille pattern is observed, not a manufacturer-wide guarantee; the Revox B77 fallback is explicitly tentative.
- Compare candidates and leave uncertain serial characters as underscores. Preserve recognized model revisions such as B 77 MKII, including a separate adjacent revision box. Electrical rating context can favor a lower-scored upright read; the raw OCR remains inspectable, and the O/o correction is not applied to serial numbers. No assumption that model output scores are calibrated probabilities. Show actual recognition crops and allow edits. The disclosed detected-text grid allows selecting a crop for any field and includes per-stage timings.

### Code map

| Module | Responsibility |
| --- | --- |
| `dist/engine.js` | Preload the OCR engine; expose scan(image, ratio) |
| `dist/fields.js`, `parse.js` | Field extraction and reconciliation |
| `dist/label-regions.js`, `paddle-area.js` | Text grouping and serial-area heuristics |
| `dist/closeup.js` | Automatic enlargement, coordinate mapping, conservative merge |
| `dist/orientation.js`, `rotated-region.js` | Orientation voting, conditional quarter-turn region pass and coordinate-preserving merge |
| `dist/timing.js` | Scan timing instrumentation |
| `dist/app.js` | UI and orchestration |
| `tools/setup-runtime.py`, `tools/runtime/` | Download and verify pinned upstream assets; apply OCR source patch and rebuild SDK |
| `tools/patch-paddle.py`, `tools/install-runtime.py` | Historical 0.1/0.2 exact-bundle reconstruction (not needed for 0.3) |
| `tests/` | JavaScript regression tests using recorded native OCR observations and synthetic cases |
| `benchmarks/` | Python/Node experiments and licensed photographs |

The browser engine returns OCR items with quadrilateral, recognized text, line score, per-CTC-character scores, actual rectified crop, and orientation information. Field extraction returns editable make/model/serial suggestions plus evidence and uncertainty notes. These are internal interfaces, not a stable published API yet.

## Evaluation and limitations

See [the benchmark README](benchmarks/README.md) for the exact commands, the dataset and scoring, and the difference between experiments and automatic field extraction. Earlier exploratory tests found that a wider detector box helped some images but hurt others. Orientation correction recovered vertically aligned serials that the initial pass missed. The ambiguous last character of a Yamaha label is a useful example of why we leave a blank instead of guessing.

```sh
npm test
```

The 0.3 clean upstream setup rebuilt the byte-identical new SDK from a separate source-only copy on Linux and all regression tests passed. Actual browser scans of eight attributed photos are documented in [0.3 rebuild verification](REBUILD-VERIFICATION.md). The benchmark set was used while developing rules; it is not an independent production accuracy estimate. The demo has been exercised in desktop and iPhone browsers. In individual warm Revox tests, upright scans were 1.59 s on Mac and 1.64 s on iPhone; the original sideways photo took 2.17 s on iPhone, including a 280 ms rotated-region pass. The latest iPhone test confirmed B 77 MKII in the original orientation. These are individual runs, not statistical performance estimates. The scan disclosure separately reports full model warmup, including SDK loading, cached or downloaded model assets and WASM initialization, and time to readiness after page navigation. Warmup overlaps photo selection; only remaining model wait is counted in scan time. Android hardware, barcode decoding, GearRegistry integration and real inventory workflow impact still need validation. The tool does not authenticate a serial or register equipment automatically.

See [the brief portfolio case study](CASE-STUDY-BRIEF.md) or [the detailed engineering case study](CASE-STUDY.md) for the design rationale and observed measurements. Manufacturer names, aliases, model and serial rules now live in the editable [name catalog](dist/brands.json) and [exception rules](dist/brand-rules.json); see [the configuration guide](BRAND-RULES.md).

## Credits and licensing

Designed by Leonard Case. Developed and tested in collaboration with ChatGPT, including code implementation, test harnesses and OCR evaluation. Upstream model and software: [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), [OpenCV.js](https://github.com/TechStark/opencv-js), and [ONNX Runtime](https://github.com/microsoft/onnxruntime). See [vendor notices](dist/paddle/NOTICES.txt) and [photo attribution](benchmarks/IMAGE-CREDITS.md).

Copyright (c) 2026 Leonard Case. The original project code is licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE) for attribution. Photos and derived crops retain their own licenses listed in [IMAGE-CREDITS.md](benchmarks/IMAGE-CREDITS.md). Third-party code and models retain their upstream terms.

**Source-only release candidate for review.** The project excludes generated vendor runtime and model binaries. Setup retrieves them locally from their original publishers and collects dependency notices. Redistribution of generated bundles is not part of this release; see THIRD-PARTY.md. Public release follows verification of the source-only setup and approval of the repository contents.
