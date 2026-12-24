"""Apply Quick Scan's OCR extension to the pinned Apache-licensed SDK source.

The original source is fetched at setup; each anchor must match exactly.
"""
from pathlib import Path
import sys
upstream=Path(sys.argv[1])
up=upstream/'paddleocr-js/packages/core/src'
project=Path(sys.argv[2])
def patch(path,pairs):
    p=up/path; s=p.read_text()
    for a,b,n in pairs:
        if s.count(a)!=n: raise SystemExit(f'{path}: bad anchor count {s.count(a)} != {n}: {a}')
        s=s.replace(a,b)
    p.write_text(s)
patch('models/rec.ts',[
 ('export interface RecResult {\n  text: string;\n  score: number;\n}', 'export interface RecResult {\n  text: string;\n  score: number;\n  chars: number[];\n}',1),
 ('Array<{ inputIndex: number; text: string; score: number }>','Array<{ inputIndex: number } & RecResult>',1),
 ('decoded.map(({ text, score }) => ({ text, score }))','decoded.map(({ text, score, chars }) => ({ text, score, chars }))',1),
 ('): { text: string; score: number } {','): RecResult {',1),
 ('return { text, score };','return { text, score, chars: probs };',1),
 ('Array<{ text: string; score: number }>','RecResult[]',2),
])
core=up/'pipelines/ocr/core.ts'
s=core.read_text()
a='            const recResults = cropMats.length ? await recModel.predict(cv, cropMats) : [];'
b='            perImageItems.push(items);'
assert s.count(a)==s.count(b)==1
start=s.index(a); end=s.index(b,start)+len(b)
s=s[:start]+'            perImageItems.push(await quickscanRead(cv, recModel, cropMats, detBoxes, resolved));'+s[end:]
s=s.replace('import { cropByPoly } from "./crop";', 'import { cropByPoly } from "./crop";\nimport { quickscanRead } from "./quickscan-read.js";')
s=s.replace('  score: number;\n}\n\nexport interface OcrResultMetrics','  score: number;\n  chars?: number[];\n  preview?: string | null;\n  ocrText?: string | null;\n  flipped?: boolean;\n  vertical?: boolean;\n  alternate?: { text: string; score: number; chars?: number[] } | null;\n  regional?: boolean;\n  unitClue?: boolean;\n  orientationVotes?: number;\n  angleRetry?: number;\n  angleMs?: number;\n  fineAngle?: number;\n}\n\nexport interface OcrResultMetrics')
core.write_text(s)
pipeline=(project/'tools/orientation-pipeline.js.txt').read_text().strip()
assert pipeline.endswith('s.push(t)'); pipeline=pipeline[:-len('s.push(t)')]+'return t;'
helper=up/'pipelines/ocr/quickscan-read.js'
helper.write_text('/* Quick Scan modifications; original SDK Apache-2.0. */\nimport {regionalOverrides,chooseFineRead,needsElectricalReverse,electricalOverrides,electricalUnit,normalizeElectricalRating} from "./quickscan-orientation.js";\nexport async function quickscanRead(n,i,o,r,l){\n'+pipeline+'\n}\n')
(helper.parent/'quickscan-orientation.js').write_text((project/'dist/orientation.js').read_text())
patch('runtime/ort.ts', [('ortModulePromise = import("onnxruntime-web");','ortModulePromise = import("./ort.wasm.bundle.min.mjs");',1)])
for source in [up/'models/rec.ts',core,up/'runtime/ort.ts']:
    s=source.read_text()
    source.write_text('// Modified by GearRegistry Quick Scan: character confidence, crop/orientation evidence, or local WASM adapter.\n'+s)


# Restrict model metadata to the exact two pinned, build-time-converted Tiny
# configs. Raw model YAML and arbitrary pipeline YAML are no longer parsed in
# the browser. Pipeline API accepts objects or JSON text instead.
patch("models/common.ts",[
 ('import yaml from "js-yaml";','import { verifiedInferenceConfig } from "./quickscan-config.mjs";',1),
 ('const parsed = yaml.load(text);','const parsed = verifiedInferenceConfig(text);',1),
])
patch("pipelines/ocr/config.ts",[
 ('import yaml from "js-yaml";\n\n','',1),
 ('const parsed = yaml.load(input);','const parsed = JSON.parse(input);',1),
 ('OCR pipeline config must be an object or YAML text.','OCR pipeline config must be an object or JSON text.',1),
])
