# Changelog

## 0.4.1 RC — Security hardening (candidate)

- Disable JavaScript dynamic evaluation while retaining the WebAssembly-specific permission; leave the pinned embedded OpenCV WASM unchanged.
- Convert verified model and default pipeline YAML to known JSON at build time, removing the YAML parser from the browser bundle, and update the locked build-only parser.
- Restrict evidence previews to locally generated JPEG/PNG data URLs and tighten browser policies.
- Content-address the runtime as well as the application so cached modules cannot mix security policies or SDK versions.
- Add hostile-text, network privacy, strict CSP and paired timing checks. Device-side image resource limits remain a separate deferred robustness concern.

## 0.4 — More general label recognition

- Separate manufacturer names and genuine aliases from exceptional extraction behavior; new names need no extraction rule.
- Corroborate plausible OCR character alternatives with matching model evidence, retaining logo evidence and distinguishing inferred makes.
- Suggest unlisted makes from explicit manufacturer labels or corroborating company text.
- Associate model and serial cues with nearby values in horizontal or vertical photos; reject candidates belonging to competing item, part, or model labels.
- Recognize damaged serial-number cues and retry a bounded sticker region when serial extraction is empty.
- Add synthetic tests for new manufacturers, mixed orientations, evidence selection, damaged cues, serial disagreements, and exact prior-fixture outputs.

## 0.3 — Reproducible source-only public beta candidate

- Introduce `npm run setup`, with pinned upstream SDK source, npm dependency lock, source-level OCR modifications and checksum-verified Tiny model and CPU WASM assets.
- The new browser SDK preserves crop evidence, raw CTC confidences and orientation correction without relying on the original minified demo bundle.
- Rebuild confirmed in a separate source-only copy; all existing automated tests passed, and eight original sample photographs were scanned in the browser.
- No generated vendor runtime, model binaries, private photo assets or credentials tracked.
- Show a compact green readiness indicator in the footer and measure background warmup separately from scan latency. Keep scan timings and individual OCR box previews in independent disclosures.
- Add the Apache-2.0 project license and attribution notice; retain separate upstream and photograph licenses.

## 0.2.0 — Separate cross-industry extension candidate

An independent AI worker tested two previously unsupported Oakworks sample
labels from the manufacturer's salon treatment-table manuals and proposed a
JSON rule plus a generic capture-group enhancement. Both sample strings were
recovered by native Tiny OCR; the initial JSON-only rule populated make and
model but did not isolate the serial from a combined line.

- Add Oakworks manufacturer and model rules.
- Add optional scoped serial regex capture groups. Preserve original visual
  evidence rather than returning the entire combined text box.
- Reject nonunique captures and invalid capture indexes, preserve uncertainty
  when reads disagree, and avoid selecting unrelated order numbers.
- Regression tests replay the worker's recorded OCR excerpts; manufacturer
  manual images are not redistributed.

Sources: https://www.oakworks.com/pdfdocs/manuals/spa-ra-pm-164-rev_6.pdf#page=20
and https://www.oakworks.com/pdfdocs/manuals/spa-ra-pm-159-rev_8.pdf#page=24.

## 0.1.0 — AV-focused baseline

Automatic orientation and crop detection, editable text-crop evidence,
confidence reconciliation, benchmark tests and data-driven manufacturer rules.
