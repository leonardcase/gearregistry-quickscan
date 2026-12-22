# Extending manufacturer rules

Edit `dist/brand-rules.json`. The OCR engine, image geometry, retry scheduling,
confidence reconciliation and editable UI are independent of the manufacturer
configuration. The browser loads this file once from its own site before
initializing OCR; photographs are never sent to a rule service.

The top-level schemaVersion is 1. Each manufacturer has a unique display name
and a case-insensitive regular expression identifying its name/aliases.
Optional rule collections recognize model text, join two observed model
parts, preserve revision suffixes, exclude misleading serial candidates and
suggest model-scoped serial formats.

A minimal hypothetical entry:

```json
{
  "name": "Example Audio",
  "aliasPattern": "\\bEXAMPLE AUDIO\\b",
  "modelPatterns": [{"pattern": "\\bEX-42\\b"}],
  "serialFallbacks": [{
    "modelPattern": "^EX-42$",
    "tokenPattern": "^X\\d{6}$",
    "minScore": 0.9,
    "method": "Example model pattern"
  }]
}
```

Add it to the manufacturers array, or adapt an existing example in the file.
The double backslashes are JSON escaping; the rule interpreter compiles
regular expressions with case-insensitive matching. No JavaScript functions
or evaluation are permitted in the JSON.

- `modelPatterns`: match model text; default value is the match. A rule may
  supply fixedValue and appendGroup, or fallbackEvidencePatterns and extraPattern.
- `joinedModels`: two observed part patterns, combinedPattern, and value.
- `revision`: a modelPattern (base and suffix capture groups), separateSuffixPattern
  for adjacent boxes, suffixMap, minSuffixScore, basePattern and extensionPattern.
- `serialExclusions`: modelPattern and textPattern that veto misleading reads.
- `serialFallbacks`: modelPattern, tokenPattern, minScore, method. Only a
  unique high-scoring candidate is offered, never treated as proof.
- `legacyModel`, `legacySerial`, fallbackAliases/fallbackModel/legacySerial:
  preserve the original generic-parser compatibility behavior.

Unknown makes still receive generic MODEL/SERIAL/S/N extraction and editable
raw crops. Manufacturer rules should be based on documented or observed
label behavior; an observed model-specific pattern is not a manufacturer-wide
serial guarantee. Add tests before relying on a new rule.

Run `node tests/fields.mjs` and `node tests/orientation-pipeline.mjs`. The
field tests include a new hypothetical manufacturer configured without
adding JavaScript and the existing label fixtures.

Version 0.2 supports optional `captureGroup` on a serial fallback. This
selects a numbered regex capture rather than the entire recognized text box.
The original box is preserved as evidence, and multiple qualified occurrences
produce a blank serial rather than choosing one. A model-scoped rule can
therefore match an explicit label within a combined OCR line, as in Oakworks'
`Ser#:` labels. See the Oakworks test and the JSON entry.
