/* Convert only verified, pinned model metadata at build time; no YAML parser in the browser. */
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import yaml from 'js-yaml';
const input=resolve(process.argv[2]),output=resolve(process.argv[3]);
const names=['PP-OCRv6_tiny_det','PP-OCRv6_tiny_rec'];
function requireJsonTree(value,path='$',ancestors=new Set()){
  if(value===null||typeof value==='string'||typeof value==='boolean')return;
  if(typeof value==='number'&&Number.isFinite(value))return;
  if(typeof value!=='object'||ancestors.has(value))throw Error('Non-JSON or recursive model metadata at '+path);
  if(!Array.isArray(value)&&Object.getPrototypeOf(value)!==Object.prototype)throw Error('Non-plain metadata at '+path);
  const active=new Set(ancestors);active.add(value);
  for(const [key,child] of Object.entries(value)){
    if(['__proto__','constructor','prototype'].includes(key))throw Error('Unsafe metadata key at '+path+'.'+key);
    requireJsonTree(child,path+'.'+key,active);
  }
}
const cases=[],expected=[];
for(const name of names){
  const source=new TextDecoder('utf-8',{fatal:true}).decode(await readFile(resolve(input,name+'.yml')));
  const config=yaml.load(source);
  requireJsonTree(config);
  if(config?.Global?.model_name!==name)throw Error('Unexpected model name: '+name);
  // The exact archived text, not a permissive YAML interpretation, is accepted.
  // Return fresh data for each call, retaining the previous parser's semantics.
  expected.push([source,JSON.parse(JSON.stringify(config))]);
  cases.push('    case '+JSON.stringify(source)+': return '+JSON.stringify(config)+';');
}
await writeFile(output,
  '// Generated from hash-verified official Tiny model metadata. Do not edit.\n'+
  'export function verifiedInferenceConfig(text) {\n  switch(text) {\n'+cases.join('\n')+
  '\n    default: throw new Error("Unverified model metadata; expected pinned Tiny inference configuration.");\n  }\n}\n');

const {verifiedInferenceConfig}=await import(pathToFileURL(output).href);
for(const [source,config] of expected){
  assert.deepEqual(verifiedInferenceConfig(source),config);
  const result=verifiedInferenceConfig(source);result.Global.model_name='modified in test';
  assert.deepEqual(verifiedInferenceConfig(source),config,'fresh model config on each lookup');
  assert.throws(()=>verifiedInferenceConfig(source+'\n'),/Unverified model metadata/);
}
assert.throws(()=>verifiedInferenceConfig('Global: {}'),/Unverified model metadata/);
console.log('Verified deterministic model metadata and rejection of unexpected input.');

// The pinned SDK also contains its default pipeline as a YAML template literal.
// Convert that source at build time so the runtime accepts JSON only.
const defaults=resolve(process.argv[4]);
const defaultSource=await readFile(defaults,'utf8');
const template=/export const DEFAULT_OCR_PIPELINE_CONFIG_TEXT = `([^`]*)`\.trimStart\(\);/;
const match=defaultSource.match(template);
if(!match)throw Error('Unexpected upstream default pipeline source');
const pipeline=yaml.load(match[1].trimStart());
requireJsonTree(pipeline);
if(pipeline?.pipeline_name!=='OCR')throw Error('Unexpected default pipeline');
const json=JSON.stringify(pipeline);
assert.deepEqual(JSON.parse(json),pipeline);
await writeFile(defaults,defaultSource.replace(template,()=>
  'export const DEFAULT_OCR_PIPELINE_CONFIG_TEXT = '+JSON.stringify(json)+';'));
console.log('Converted pinned SDK default pipeline to JSON.');
