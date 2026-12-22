# GearRegistry Quick Scan: From equipment photo to inventory data

**Leonard Case | Sweet Leo’s Tech House**

## The challenge

Recording the make, model and serial number of audio equipment can be tedious, especially when labels are small, worn, or difficult to read. Quick Scan transforms a photo into editable inventory data, displaying the corresponding text crops so the user can verify each field. Recognition happens entirely on the device.

## The approach

Working with ChatGPT, I rapidly compared Tesseract, PaddleOCR v5 and v6, and TrOCR without first having to learn each framework’s API.

We moved from Tesseract to PaddleOCR for accuracy: Paddle recovered the reference serial in 10 of 11 full photos, compared with 1 of 11 for Tesseract. We then chose PaddleOCR v6 Tiny for speed. In our comparison, it matched v5 Mobile and v6 Small at 10 of 11, while taking **1.63 seconds versus 3.45 and 4.19 seconds**, respectively.[^1] We focused on improving Tiny’s recognition rather than giving up that mobile responsiveness.

We refined the pipeline to:

- Compare different text-box sizes to recover clipped characters.
- Detect and correct mixed text orientations automatically.
- Combine neighboring text and model-specific rules to identify equipment accurately, with brand knowledge maintained in an editable JSON file.
- Flag uncertain characters and make the photographic evidence easy to review.

For example, a Revox B77 MKII label has text sideways relative to its controls. The scanner now recognizes the full model, including the MKII revision, without requiring the user to rotate the photo.

## The results

The warm browser prototype processed the upright Revox photo in **1.59 seconds on a Mac and 1.64 seconds on an iPhone**. The original sideways photo took **2.17 seconds on the iPhone**.[^2]

The approximately 800-line custom implementation keeps the interface simple while adapting the recognition process to the photograph. A well-oriented image is faster, but the user is not required to orient it perfectly.

## Engineering with AI

AI made it practical to compare technologies, test hypotheses and iterate quickly. I was able to focus on the problem, examine the failures and make design decisions while ChatGPT helped implement and test those ideas.

Quick Scan is now ready for integration into GearRegistry, where the next measure of success will be the time required to create a verified equipment record.

**Designed by Leonard Case, developed and tested in collaboration with ChatGPT.**

*Case study written by ChatGPT in collaboration with Leonard Case, based on their development conversations.*

[^1]: These results use 11 development photographs with reference serials. Counts measure whether the serial appeared in raw full-photo OCR output, not fully automatic field accuracy. Paddle timings are median warm full-photo scans in Chrome under comparable settings. On manually selected serial crops, TrOCR Small recovered 9/11 exactly, compared with Tiny’s 10/11 and 11/11 for v5 Mobile and v6 Small.

[^2]: These are individual observed runs, not a statistically representative latency benchmark. The model begins downloading and initializing as soon as the page loads, while the user selects or takes a photo. Initialization before photo selection is outside the measured scan time; any remaining wait is included (0–2 ms in the observed iPhone runs). The sideways scan included a 280 ms rotated-region pass.
