// Manufacturer knowledge is data. The only executable behavior is the generic
// rule interpreter; no functions, executable strings or eval in the JSON.
const resource=new URL('./brand-rules.json',import.meta.url);
const catalogResource=new URL('./brands.json',import.meta.url);
const patterns=new Map();
export function pattern(source){
 if(typeof source!=='string'||!source.length||source.length>1000)throw new TypeError('Invalid rule pattern');
 if(!patterns.has(source))patterns.set(source,new RegExp(source,'i'));
 return patterns.get(source);
}
export function validateRules(data){
 if(data.schemaVersion!==1||!Array.isArray(data.manufacturers)||!Array.isArray(data.fallbackAliases))throw new Error('Unsupported brand rules schema');
 const names=new Set();
 const catalogNames=new Set();
 for(const entry of data.catalog??[]){
  if(typeof entry.name!=='string'||!entry.name.trim()||catalogNames.has(entry.name.toLowerCase())||entry.aliases!==undefined&&(!Array.isArray(entry.aliases)||entry.aliases.some(a=>typeof a!=='string'||!a.trim())))throw new Error('Invalid or duplicate brand catalog entry');
  catalogNames.add(entry.name.toLowerCase());
 }
 for(const maker of data.manufacturers){
  if(typeof maker.name!=='string'||!maker.name.trim()||names.has(maker.name))throw new Error('Missing or duplicate manufacturer name');
  names.add(maker.name);
  if(maker.aliasPattern!==undefined)pattern(maker.aliasPattern);
  if(maker.inferredPattern!==undefined)pattern(maker.inferredPattern);
  for(const r of maker.modelPatterns??[]){pattern(r.pattern);for(const p of r.fallbackEvidencePatterns??[])pattern(p);if(r.extraPattern)pattern(r.extraPattern);}
  for(const r of maker.joinedModels??[]){if(!Array.isArray(r.parts)||r.parts.length!==2||typeof r.value!=='string')throw new Error('Joined model requires exactly two parts and a value');r.parts.forEach(pattern);pattern(r.combinedPattern);}
  for(const r of maker.serialFallbacks??[]){pattern(r.modelPattern);pattern(r.tokenPattern);if(!Number.isFinite(r.minScore)||r.minScore<0||r.minScore>1)throw new Error('Invalid serial confidence threshold');if(Object.hasOwn(r,'captureGroup')){if(!Number.isSafeInteger(r.captureGroup)||r.captureGroup<1)throw new Error('Serial captureGroup must be a positive integer');const slots=new RegExp('(?:'+r.tokenPattern+')|','i').exec('').length-1;if(r.captureGroup>slots)throw new Error('Serial captureGroup does not exist in tokenPattern');}}
  for(const r of maker.serialExclusions??[]){pattern(r.modelPattern);pattern(r.textPattern);}
  if(maker.revision){const r=maker.revision;[r.modelPattern,r.separateSuffixPattern,r.basePattern,r.extensionPattern].forEach(pattern);if(!Number.isFinite(r.minSuffixScore)||!r.suffixMap||Object.values(r.suffixMap).some(v=>typeof v!=='string'))throw new Error('Invalid revision rule');}
  if(maker.legacyModel)pattern(maker.legacyModel.pattern);
  if(maker.legacySerial){pattern(maker.legacySerial.cuePattern);pattern(maker.legacySerial.uncertainPattern);}
 }
 for(const r of data.fallbackAliases)pattern(r.aliasPattern);
 pattern(data.fallbackModel.pattern);pattern(data.fallbackModel.stripPrefixPattern);
 pattern(data.legacySerial.anchorPattern);pattern(data.legacySerial.cuePattern);pattern(data.legacySerial.uncertainPattern);
 return data;
}
// Node fixture tests use the exact same JSON; the browser loads it from the
// same origin once, before model initialization and any photo selection.
async function readRules(){
 if(typeof window==='undefined'){
  const {readFile}=await import('node:fs/promises');
  const data=JSON.parse(await readFile(resource,'utf8')),catalog=JSON.parse(await readFile(catalogResource,'utf8'));
  if(catalog.schemaVersion!==1||!Array.isArray(catalog.brands))throw new Error('Invalid brand catalog schema');
  return {...data,catalog:catalog.brands};
 }
 const [response,catalogResponse]=await Promise.all([fetch(resource),fetch(catalogResource)]);
 if(!response.ok||!catalogResponse.ok)throw new Error('Could not load brand rules or catalog');
 const data=await response.json(),catalog=await catalogResponse.json();
 if(catalog.schemaVersion!==1||!Array.isArray(catalog.brands))throw new Error('Invalid brand catalog schema');
 return {...data,catalog:catalog.brands};
}
export const brandRules=validateRules(await readRules());
export const manufacturer=(name,rules=brandRules)=>rules.manufacturers.find(m=>m.name===name);
