# Extending manufacturer rules

For a new manufacturer, first add only its canonical name and optional genuine aliases to `dist/brands.json`. No extraction rule is necessary. Use `dist/brand-rules.json` only for exceptional extraction behavior. The OCR engine, image geometry, retry scheduling,
confidence reconciliation and editable UI are independent of the manufacturer
configuration. The browser loads both JSON files once from its own site before
initializing OCR; photographs are never sent to a rule service.

Both files use schemaVersion 1. Catalog entries have a unique display name and optional literal aliases. Exception entries refer to that name. An optional inferredPattern recognizes an identifying model pattern, but is not considered direct brand evidence. Legacy custom entries may still supply aliasPattern.
Optional rule collections recognize model text, join two observed model
parts, preserve revision suffixes, exclude misleading serial candidates and
suggest model-scoped serial formats.

A minimal hypothetical entry:

```json
{
  "name": "Example Audio",
  "modelPatterns": [{"pattern": "\\bEX-42\\b"}],
  "serialFallbacks": [{
    "modelPattern": "^EX-42$",
    "tokenPattern": "^X\\d{6}$",
    "minScore": 0.9,
    "method": "Example model pattern"
  }]
}
```

Add the name to the catalog brands array and this exceptional entry to the rules manufacturers array only if needed.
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

Unlisted makes can be suggested from explicit manufacturer labels or corroborating company text; ambiguous names are left blank. All makes receive generic MODEL/SERIAL/S/N extraction and editable raw crops. A known name can corroborate a plausible one-character OCR confusion when an identifying model is also observed. Manufacturer rules should be based on documented or observed
label behavior; an observed model-specific pattern is not a manufacturer-wide
serial guarantee. Add tests before relying on a new rule.

Run `npm test`. The
field tests include a new hypothetical manufacturer configured without
adding JavaScript and the existing label fixtures.

Version 0.2 supports optional `captureGroup` on a serial fallback. This
selects a numbered regex capture rather than the entire recognized text box.
The original box is preserved as evidence, and multiple qualified occurrences
produce a blank serial rather than choosing one. A model-scoped rule can
therefore match an explicit label within a combined OCR line, as in Oakworks'
`Ser#:` labels. See the Oakworks test and the JSON entry.
