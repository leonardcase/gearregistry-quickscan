# Quick Scan benchmark experiments

This directory preserves the native CPU experiments that informed the browser demo. The ONNX detector and recognizer are the same Tiny weights bundled with the demo. Native OpenCV and ONNX preprocessing differs from the browser SDK; these measurements are not end-to-end browser or phone accuracy/latency.

## Reproduce

From the repository root, run `npm run setup` first to install the verified official model archives. Then, from this directory, with Python 3 and Node.js installed:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python prepare_models.py
python native.py
python auto-crop.py
node evaluate.mjs
python rescan-auto.py
python fender-test.py
python summarize.py
```

On Windows use the corresponding virtual environment activation command. The model preparation script extracts the local model files, with no downloads. The pinned versions are those used for the release-candidate rerun; wheel availability may vary by platform.

- native.py: compares standard (1.4) and expanded (1.8) detection on whole photos and manually selected, optionally rotated references.
- auto-crop.py and evaluate.mjs: capture raw boxes and compare opposite orientation for weak or vertical detections; replay historical serial-area and label grouping heuristics.
- rescan-auto.py: crop the selected region and re-read it.
- fender-test.py: isolate mixed-orientation text from the Fender plate; compare baseline and opposite readings.
- summarize.py: report raw serial presence and automatic crop reread; character disagreement is not a verified serial.
- results/: recorded results on the included licensed subset. Run outputs are written to the current directory and ignored by Git.

## Dataset

Seven public Wikimedia Commons photos, six provisional transcriptions plus one unscored JBL label; a separate public Fender plate is included for the orientation case. The Yamaha final 0/O is genuinely uncertain, so the summary reports both a five-image clearly transcribed subset and the six-image provisional subset. Reference strings are visually transcribed, not verified by the manufacturers. The earlier exploratory runs used more photos; these are deliberately a smaller reproducible demonstration set.

The stored source links, photographer, image license, modifications, and SHA-256 are in dist/manifest.json and fender-manifest.json; see [IMAGE-CREDITS.md](IMAGE-CREDITS.md). Photos are supplied in the downloaded rendition, with metadata stripped without changing decoded pixels. Manually selected reference crops (including rotated Revox) preserve the original image license.

We score whether the reference serial occurs within a single recognized text box, ignoring case and whitespace; this is a *recognition* metric, not a fully automatic extraction metric. Unscored pictures do not count as either correct or wrong. Retaining a correct fragment somewhere in a page is not proof of a correct field. Early results are influenced by development-time selection and are not a held-out benchmark. No user-supplied private equipment photos or Amazon marketing image are included.

## Recorded release-candidate results

On the five clearly transcribed photos, excluding the intentionally ambiguous Yamaha and unscored JBL:

| Detector ratio | Whole image | Manual reference crop | Either | Automatic crop re-read |
| --- | ---: | ---: | ---: | ---: |
| 1.4 | 4/5 | 5/5 | 5/5 | 3/5 |
| 1.8 | 4/5 | 5/5 | 5/5 | 4/5 |

Including Yamaha's provisional zero makes the denominators six: 1.4 reads 5/6 whole, 5/6 manual and 6/6 either; 1.8 reads 4/6 whole, 6/6 manual and 6/6 either. Automatic crop reread is 4/6 for both. This is an honest small-sample demonstration, not an assertion of general accuracy. Fender's rotated serial was recovered by the opposite-orientation check at both ratios. See results/summary.txt for the actual rerun and native timings.

The UI regression replay uses the final field selection code, not the historical crop selector. The replay retains the uncertain Yamaha character as an underscore and leaves the unscored JBL serial blank.

## Orientation follow-up

After generating native boxes, run:

```sh
python orientation-experiment.py
python rotated-region-experiment.py
```

These historical native experiments test geometry voting and a rotated Revox region with different padding and scale. The stored result is for the attributed Revox B77 photograph. The JS tests also replay the latest model-revision and electrical-rating decisions; the browser pipeline test uses a mocked recognizer for control flow, not an inference benchmark.

The user-observed warm browser timings are separately documented in the case study, not pooled with native CPU timings.
