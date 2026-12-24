# Dependency audit and metadata hardening

December 23, 2026 (PT). Candidate changes against public-demo commit `5680e3e`. This is a narrowly scoped dependency assessment, not a security certification.

## Browser and npm build

`npm audit --package-lock-only` in `tools/runtime` reported four applicable advisories for the previous pinned direct dependency js-yaml 4.1.1: [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68) (moderate), [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m), [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj), and [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) (high). The old browser SDK parsed the downloaded inference.yml metadata from known model archive URLs; the application did not expose a YAML upload endpoint.

The new pinned js-yaml 4.3.3 is a **build-only** dependency. The two original model archives remain byte-for-byte unchanged and are checked against their existing SHA-256 pins before conversion. The setup script extracts only the exact bounded metadata members; a build-time conversion checks expected model names, JSON-safe types, and emits fresh configuration objects for exact known text. Regression checks confirm the output and reject changed/unknown metadata. The pinned upstream default OCR pipeline YAML is also converted into JSON at build time. Pipeline text configuration exported by the purpose-built SDK is JSON-only; object configuration remains supported. Esbuild checks its dependency graph and fails if js-yaml is included. The old and new parser results for both pinned inputs were compared and are identical after conversion to JSON.

The new npm audit output reported zero currently known advisories across the full npm package lock, including build/dev dependencies. This does not audit all C/C++ code statically embedded in OpenCV or ONNX Runtime binaries; their own provenance and release-specific security advisories also matter.

The setup process retains license notices for all installed dependencies, including build-time js-yaml, and retains the original model/ORT asset hashes. It verifies the newly built SDK hash. Run:

```sh
cd tools/runtime
npm audit --package-lock-only
cd ../..
npm run setup
npm test
```

## Additional native-code scope

[OpenCV CVE-2025-53644](https://securitylab.github.com/advisories/GHSL-2025-057_OpenCV/) concerns the native JPEG 2000 decoder; the report tested 4.11.0 and records a fix in 4.12.0. The pinned 4.10.0 OpenCV.js package contains native compiled libraries, so npm's zero-advisory result must not be read as a native-code audit. In Quick Scan's reviewed path, the browser decodes the selected photo into a canvas, the PaddleOCR browser adapter passes that canvas to JavaScript `cv.imread(canvas)`, and the helper copies `getImageData` into a matrix. It does not call native `cv::imdecode` on the compressed image. Thus this particular decoder path is not invoked by the reviewed scan flow; upgrading or rebuilding the native OpenCV version remains a separate follow-up, not a claim that older embedded code is free of defects. ONNX Runtime's model inputs are the two hash-verified Tiny archives, not arbitrary user-supplied models.

## Historical Python CPU benchmarks (not browser dependencies)

A direct pinned-requirements audit with `pip-audit --no-deps --disable-pip -r benchmarks/requirements.txt` found one advisory in Pillow 13.0.0 ([CVE-2026-137940 / GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9)). The advisory covers a 32-bit integer divide/modulo operation in ImageMath; no fixed version was reported at the time of the audit. The historical benchmark scripts import Pillow's Image and ImageDraw only, and do not use ImageMath. They process the checked-in public fixtures; Pillow is neither downloaded by the browser nor installed by the static demo build. Keep these scripts restricted to trusted test inputs. Recheck the advisory before any future change that introduces ImageMath or updates the benchmark dependencies.

The Python requirements pin direct packages but not all transitives. A temporary pip dry-run resolution on Linux x86-64/Python 3.12 identified protobuf 7.37.1, flatbuffers 26.12.11, and packaging 26.4 in addition to the six direct pins. Auditing all nine resolved versions returned only the same Pillow advisory. This is a point-in-time, platform-specific result, not a lock for future benchmark installations; resolve and audit per platform when running it.
