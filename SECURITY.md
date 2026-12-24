# Security hardening and threat model

This is a browser-local, experimental OCR component, not a security-audited
production inventory service. It has no account, upload, payment, database or
photo-storage endpoint. The deployment's static assets are publicly accessible.
A label scan is not proof of ownership or authenticity.

## Candidate hardening

- Keep JavaScript dynamic evaluation disabled by the deployment CSP. Permit
  only same-origin scripts and WebAssembly compilation. The hash-pinned OpenCV
  binding glue is adapted to static closures corresponding to Emscripten's
  no-dynamic-execution path; the embedded WASM is unchanged. See
  `tools/runtime/OPENCV-CSP-NOTICE.txt` and the accompanying upstream license.
- Parse only SHA-256-verified model and built-in configuration metadata during
  the build. Remove js-yaml from the distributed browser bundle. See
  [dependency audit](SECURITY-DEPENDENCIES.md).
- Serve complete application and runtime asset groups at content-derived URLs.
  Changing a runtime changes the application module URL too. This avoids a
  strict-CSP page loading an older immutable cached JavaScript runtime.
- Keep the same-origin network policy and disallow embedding, objects, forms,
  inline JavaScript and CSS, and workers (the scanner uses main-thread WASM).
  Keep the native photo picker and camera permission available for the site's
  own origin; block microphone, geolocation, payment and USB permissions.
- Render extracted and edited text via text/value properties, not HTML. Accept
  only locally generated JPEG/PNG data URLs as evidence previews; other URL
  schemes and SVG previews are rejected instead of fetching them.
- Local browser integration checks use a public label fixture and a test-only
  mock runtime with hostile OCR text and preview URLs. They assert literal
  text, correct manual reassignment, GET-only static asset loads, no request
  bodies or third-party connections, and no CSP violations. The mock runtime
  is temporary and must not be distributed.

## Reproduce the checks

```sh
npm run setup
npm test
python3 tools/prepare-public-demo.py
# Optional isolated browser integration tests; install Playwright 1.62.0
# in a separate test environment and provide its Chromium or --chromium PATH.
python3 tests/privacy-browser.py --all-public
# Compare two prepared deployments on the same device:
python3 tests/security-timing.py /path/to/baseline/dist --repeats 3
```

A private fixture manifest can be passed to the browser test for locally held
customer images; its JSON records the local image path and human-verified fields.
Keep that manifest and those image files outside the repository and deployment.

## Device-side photo resources

A particularly large or malformed image may use excessive memory or processing
time. Quick Scan does not accept remote uploads: the file must already exist on
the device and be chosen by the user, and the phone's OS, image previewer or
another application may decode it first. Browser-side pre-decode byte and pixel
limits could mitigate Quick Scan's own resource use, particularly for ordinary
high-resolution camera photos on older phones, but cannot remove the underlying
device decoder risk or protect earlier processing. This is a deferred robustness
concern, not an identified remote server exploit. This candidate does not change
image formats or impose a new camera-resolution limit.

## Remaining boundaries

Automated package audits are point-in-time and do not cover all compiled native
code in the bundled WASM. Use trusted model archives and build sources, retain
licenses and hashes, and run the tests before distributing changes. Browser CSP
is defense in depth, not a replacement for review of first- and third-party code.
Same-origin static requests must not contain user photo or OCR text data.
Unsupported browser versions and future native/device decoder flaws remain
outside these checks. Keep the prototype separate from authentication, customer
accounts, payment handling and inventory records until reviewed.
