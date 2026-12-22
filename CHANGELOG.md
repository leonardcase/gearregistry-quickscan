# Changelog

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
