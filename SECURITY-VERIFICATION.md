# 0.4.1 RC verification

December 23, 2026 PT. This candidate is based on public-demo commit 5680e3e.
The 0.4 public site remained unchanged during isolated candidate testing.

- Reconstructed the pinned SDK twice with the same integrated SHA-256:
  `1518d3505ca32c0b0e2a288d37589fbb38f32f92659960fda8943c4c4193120e`.
  Checked original model and ORT hashes; the embedded OpenCV WASM was unchanged.
- The locked npm audit reported zero known advisories. Historical Python
  benchmark dependency findings are documented separately; no complete
  native-code or penetration audit is claimed.
- All original JavaScript regressions, Oakworks tests, 0.4 generic field
  tests and new security assertions passed.
- The strict-CSP application was exercised in a real isolated Chromium
  browser at phone-sized viewport. Eight published full-photo fixtures
  produced the same make, model and serial output as 0.4 (including
  uncertainties). Two locally held mixed-orientation photos also retained
  all verified fields. The ten-test session generated 24 static resource
  requests, no external destinations, no request bodies and zero CSP
  violations. The hostile-text/preview-URL test and manual reassignment
  passed without interpreting or persisting injected text.
- A warmed paired Ensoniq performance comparison alternated the 0.4 and
  hardened runs on the same Linux browser test environment. The three
  pairs (seconds) were 12.92/13.75, 10.71/7.80 and 9.53/8.85.
  Median 10.71 s vs 8.85 s; 17.4% less time in this small run.
  Warmup observations were 7.17 s and 4.97 s. The shared test host
  exhibited substantial timing variation; do not claim a general speedup
  or infer phone performance. The tests confirm recognition equivalence
  and no evident adverse performance signal in this sample.
- No private fixture image, personal serial number or private manifest is
  part of this source package. Actual Android/iOS testing is pending.

The runtime glue change is not a new upstream OpenCV C++ build. See
[Security scope](SECURITY.md) and [dependency findings](SECURITY-DEPENDENCIES.md).
