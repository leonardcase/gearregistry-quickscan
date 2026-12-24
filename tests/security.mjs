import assert from 'node:assert/strict';
import {isLocalCropPreview} from '../dist/evidence-url.js';
import {manualField} from '../dist/fields.js';
import fs from 'node:fs';
for(const input of [undefined,null,false,'','data:image/jpeg;base64,','data:image/png;base64,',
 'javascript:alert(1)','https://example.invalid/photo.png','/unexpected-fetch',
 'blob:https://example.invalid/a','data:image/svg+xml,<svg onload=alert(1)>','data:text/html;base64,AAAA',
 ' data:image/jpeg;base64,AAAA','DATA:image/jpeg;base64,AAAA'])assert(!isLocalCropPreview(input),String(input));
for(const input of ['data:image/jpeg;base64,AAAA','data:image/png;base64,AAAA'])assert(isLocalCropPreview(input));
const hostile='<img src=https://example.invalid/x onerror=alert(1)><script>alert(1)</script>';
const value=manualField({text:hostile,preview:'https://example.invalid/x'},hostile);
assert.equal(value.value,hostile,'manual entry must preserve text verbatim rather than interpret it');
const source=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
assert(!/\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/.test(source),'unexpected HTML sink in scanner application');
assert(!/\b(?:localStorage|sessionStorage|indexedDB|sendBeacon)\b/.test(source),'unexpected persistence or telemetry API');
const pack=fs.readFileSync(new URL('../tools/prepare-public-demo.py',import.meta.url),'utf8');
for(const directive of ["default-src 'none'","connect-src 'self'","object-src 'none'","form-action 'none'","frame-ancestors 'none'","base-uri 'none'","style-src 'self';","img-src 'self' data:;","camera=(self)","microphone=()","geolocation=()","Cross-Origin-Opener-Policy: same-origin","Cross-Origin-Resource-Policy: same-origin"])assert(pack.includes(directive),directive);
assert(!pack.includes("script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'"),'JavaScript eval remains allowed');
assert(pack.includes("worker-src 'none'"),'unexpected worker permission');
assert(pack.includes('quickscan-versioned-runtime-v1')&&pack.includes('runtime_prefix.encode()'),'runtime digest must bind module cache');
console.log('Preview URL filtering, raw text preservation, and browser policy regression checks passed.');
