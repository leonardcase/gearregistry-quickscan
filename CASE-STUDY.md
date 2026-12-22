# GearRegistry Quick Scan: Making equipment inventory easier with on-device OCR

**Leonard Case | Sweet Leo’s Tech House**

## The problem

An AV equipment rental operator needs to record the make, model and unique serial number of every item. Photographing a label is easy. Transcribing a small, worn, sideways or crowded label is not, particularly when distinguishing characters such as O and 0 or I and 1 is difficult. A wrong serial number can be more expensive to correct than a blank field.

I wanted a workflow that starts with a photo, works on a phone, and provides editable suggestions together with the photographic evidence needed to verify them. It needed to be fast enough that scanning equipment felt easier than typing it, while keeping the photos on the device.

## Choosing the technology by testing

Rather than committing to an OCR framework first, I evaluated Tesseract, PaddleOCR v5 and v6, and TrOCR using equipment-label photographs. With ChatGPT helping build comparable test harnesses, I could concentrate on the results and architecture instead of learning each framework’s API before evaluating it.

PaddleOCR v6 Tiny emerged as a practical choice for browser-based execution. On an initial set of 11 scorable photos, Tiny, v5 and v6 Small each found the reference serial in 10 of 11 full-photo raw OCR reads. Tiny found 10 of 11 in manual crops, compared with 11 of 11 for v5 and v6 Small. We then focused on making the smaller model more effective rather than accepting the extra processing cost of a larger model.

## What the experiments taught us

Several changes made a substantial difference:

- Compare expanded and standard text boxes to preserve characters at the edges of a crop.
- Read the original image and automatically locate likely label regions, preserving context for make and model identification.
- Compare opposite orientations, use nearby aligned text as evidence, and conditionally rotate and redetect a larger region for mixed-orientation labels.
- Apply manufacturer- or model-specific rules only where supported. Compare repeated reads and leave uncertain serial characters blank rather than entering plausible-looking errors.
- Show each proposed field’s actual text crop above its editable value. Keep detected boxes and timings available for testing without cluttering the everyday interface.

A Revox B77 MKII label illustrates the challenge. The label text is sideways relative to the controls, and its model revision was initially recognized separately. Associating the revision with neighboring model text produces the full model, B 77 MKII, even in the original orientation.

An electrical rating on the same label illustrates why confidence scores alone are not enough. The upside-down reading M08 could score higher than the upright reading 8oW. We added contextual evidence to favor the readable electrical rating and preserve the raw OCR for inspection. That correction is not applied indiscriminately to serial numbers.

## Results

A follow-up native benchmark used 13 scorable or provisionally scored Wikimedia images. Tiny found the reference serial string in 12 of 13 full-image reads at the standard detection-box padding, and all 13 when either the full-image or manual-crop result counted. With expanded boxes, the counts were 11 of 13 and 13 of 13 respectively. One serial’s final O/0 character was provisionally transcribed. These are raw OCR observations, not end-to-end automatic field accuracy; the small dataset includes development examples. A smaller attributed subset and reproducible experiments are included in this repository.

The browser prototype also ran on my Mac and iPhone with the OCR model preloaded:

| Device / Revox photo | Total scan time |
|---|---:|
| Mac, label upright | 1.59 s |
| iPhone, label upright | 1.64 s |
| iPhone, original sideways orientation | 2.17 s |

The iPhone’s additional rotated-region pass took 280 ms. The sideways scan correctly identified the full model, B 77 MKII. These are individual observed runs, not a statistically representative latency benchmark. Model download and cold initialization are not included.

A well-oriented photo is faster, but the user does not have to rotate the image manually to get a useful result. Approximately two seconds is an acceptable engineering target for this workflow if it saves the operator time verifying and entering data; the actual time savings still need to be measured.

## Engineering with AI

I used AI assistance to reduce the time between a question, an implementation and a test. My role was to define the problem, choose what mattered to the operator, examine failures and propose changes based on the evidence. ChatGPT helped implement test harnesses, compare frameworks and recognition strategies, and turn those decisions into a browser prototype.

The custom implementation is roughly 800 dense lines of JavaScript, HTML/CSS and supporting patch code; the underlying computer vision and inference are handled by established libraries. The interesting engineering is deciding what to trust, when to retry, and how to show uncertainty to the user.

The next step is to integrate Quick Scan into GearRegistry and measure the actual workflow with an equipment operator: time from photograph to verified inventory record, corrections needed and retakes. The prototype is working on desktop and mobile; those production workflow measurements are still ahead of us.

**Designed by Leonard Case, developed and tested in collaboration with ChatGPT.**

*Case study written by ChatGPT in collaboration with Leonard Case, based on their development conversations.*
