import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fields,reconcile} from '../dist/fields.js';
const data=JSON.parse(fs.readFileSync('tests/fixtures/fender-results.json'));
const toItems=r=>data.filter(x=>x.ratio===r).map(x=>({poly:x.poly,text:x.selected,score:x.selected_score}));
const f=fields(toItems(1.8),toItems(1.4),data[0].w,data[0].h);
assert.equal(f.brand.value,'Fender');assert.equal(f.serial.value,'B-032343');assert.match(f.model.value,/Hot Rod DeVille/i);
const rows=fs.readFileSync('tests/fixtures/box-results.jsonl','utf8').trim().split('\n').map(JSON.parse);
for(const id of [...new Set(rows.map(x=>x.id))]){
 const a=rows.find(x=>x.id===id&&x.ratio===1.8),b=rows.find(x=>x.id===id&&x.ratio===1.4);
 const get=x=>x.items.map(i=>i.alt&&i.alt.score>i.score+.05?{...i,...i.alt}:i);
 const ff=fields(get(a),get(b),a.w,a.h);
 console.log(a.name,ff.brand.value,ff.model.value,ff.serial.value,'truth',a.truth);
 if([0,7,13].includes(id))assert.equal(ff.serial.value,'');
}
let box={text:'S12345',score:.99,chars:[.99,.99,.99,.7,.99,.99],poly:[[0,0],[60,0],[60,20],[0,20]]};
const a={box,value:'S12345'},b={box:{...box,text:'S1234S'},value:'S1234S'};
assert.equal(reconcile(a,b).value,'S12_4_');
assert.equal(reconcile(null,null).value,'');
console.log('Field and disagreement tests passed');
// Small equipment label under a distant marketing heading; select the label not the banner.
const {chooseCloseUp,combineFields}=await import('../dist/closeup.js');
const mk=(text,x,y,w,h)=>({text,score:.98,poly:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
const photo=[mk('CLEAN AND SWITCHABLE OVERDRIVE',150,100,1100,55),mk('CHANNELS',150,160,330,48),mk('Fender',620,770,220,15),mk('Product of',640,750,100,16),mk('20G',710,720,50,25),mk('Frontman 20G #2',690,876,155,20),mk('WARNING',690,846,140,17),mk('TYPE PR 495',690,908,140,16)];
const f2=fields(photo,photo,1500,1500);assert.equal(f2.brand.value,'Fender');assert.equal(f2.model.value,'Frontman 20G');assert.equal(f2.serial.value,'');
const r=chooseCloseUp(photo,1500,1500,f2);assert(r&&r[1]>.3&&r[1]+r[3]>.6);
assert.equal(combineFields(f2,f2,r,1500,1500).serial.value,'');
console.log('Close-up grouping and fake serial tests passed');

const {manualField}=await import('../dist/fields.js');
const manual=manualField(box,'  131430  ');
assert.equal(manual.value,'131430');assert.equal(manual.box,box);assert.equal(manual.method,'Manual selection');
assert.equal(manualField(box,'   '),null);
console.log('Manual field reassignment tests passed');

const {timingLedger,displayTime}=await import('../dist/timing.js');
let clock=0;const ledger=timingLedger(()=>clock);
assert.equal(await ledger.measure('prep',()=>{clock=12;return 'ok'}),'ok');
await assert.rejects(()=>ledger.measure('failed',()=>{clock=42;throw new Error('failure')}));
clock=50;assert.deepEqual(ledger.rows,[{label:'prep',ms:12,failed:false},{label:'failed',ms:30,failed:true}]);
assert.equal(ledger.total(),50);assert.equal(displayTime(1210),'1.21 s');assert.equal(displayTime(12.3),'12 ms');
console.log('Scan timing instrumentation tests passed');
const {createWarmup}=await import('../dist/timing.js');
let wc=0,calls=0,fail=true;
const tracker=createWarmup(async l=>{
 calls++;
 await l.measure('SDK',()=>{wc+=100});
 return l.measure('Init',()=>{wc+=200;if(fail)throw new Error('retry');return 'reader'});
},()=>wc);
const attempt=tracker.warm();assert.equal(attempt,tracker.warm());
await assert.rejects(attempt,/retry/);assert.equal(tracker.info()[0].failed,true);
fail=false;const retry=tracker.warm();assert.equal(retry,tracker.warm());
assert.equal(await retry,'reader');wc+=1000;assert.equal(await tracker.warm(),'reader');
assert.equal(calls,2);assert.equal(tracker.info().length,2);
assert.equal(tracker.info()[1].ms,300);assert.equal(tracker.info()[1].ready,600);
assert.deepEqual(tracker.info()[1].rows.map(r=>r.ms),[100,200]);
console.log('Warmup timing, shared initialization and retry tests passed');

const {regionalOverrides,chooseFineRead}=await import('../dist/orientation.js');
let changes=[];
for(const row of rows){
 const observations=row.items.map(i=>({poly:i.poly,base:{text:i.text,score:i.score},alt:i.alt}));
 const overrides=regionalOverrides(observations);
 for(const [j,votes] of overrides)changes.push([row.id,row.ratio,j+1,observations[j].alt.text,votes]);
 if(row.truth){
  const old=observations.some(i=>canonTest(i.alt?.score>i.base.score+.05?i.alt.text:i.base.text).includes(canonTest(row.truth)));
  const next=observations.some((i,j)=>canonTest(overrides.has(j)||i.alt?.score>i.base.score+.05?i.alt.text:i.base.text).includes(canonTest(row.truth)));
  assert.equal(next,old,'regional rule must not alter raw serial presence in this fixture');
 }
}
function canonTest(s){return String(s||'').toUpperCase().replace(/\s+/g,'')}
assert.deepEqual(changes.map(i=>i.slice(0,4)),[[9,1.4,23,'80W'],[9,1.4,26,'60 Hz'],[9,1.8,23,'8ow'],[9,1.8,26,'60 Hz']]);
const uncertain={text:'8ow',score:.646};
assert.equal(chooseFineRead(uncertain,[{text:'80W',score:.84},{text:'80W',score:.81},{text:'80w',score:.80}]).text,'80W');
assert.equal(chooseFineRead(uncertain,[{text:'80W',score:.999}]),uncertain,'one conflicting high score is not proof');
console.log('Regional orientation and fine-angle consensus tests passed');
const {electricalOverrides,needsElectricalReverse,electricalUnit}=await import('../dist/orientation.js');
assert(needsElectricalReverse('ZH09'));assert(electricalUnit('50 ...60 Hz'));assert(!electricalUnit('B-032343'));
let unitChanges=[];
for(const row of rows){
 const obs=row.items.map(i=>({poly:i.poly,base:{text:i.text,score:i.score},alt:i.alt}));
 const regional=regionalOverrides(obs),units=electricalOverrides(obs);
 for(const j of units)unitChanges.push([row.name,row.ratio,j+1,obs[j].base.text,obs[j].alt.text]);
 if(row.truth){
  const old=obs.some((i,j)=>canonTest(regional.has(j)||i.alt?.score>i.base.score+.05?i.alt.text:i.base.text).includes(canonTest(row.truth)));
  const next=obs.some((i,j)=>canonTest(regional.has(j)||units.has(j)||i.alt?.score>i.base.score+.05?i.alt.text:i.base.text).includes(canonTest(row.truth)));
  assert.equal(next,old,'unit clue changed serial recall');
 }
}
assert(unitChanges.some(r=>r[0]==='Revox B77'&&r[4]==='60 Hz'));
assert.equal(electricalOverrides([{poly:box.poly,base:{text:'ZH09',score:.96},alt:{text:'60 Hz',score:.94}}]).size,0,'no unit override without a neighbor');
console.log('Electrical unit tie-breaker passed',JSON.stringify(unitChanges));
const {rotatedRegion}=await import('../dist/orientation.js');
const {mapRotatedItems,mergeRotatedBoxes,supplementFields}=await import('../dist/rotated-region.js');
const revox=rows.find(r=>r.id===9&&r.ratio===1.8);
const observed=revox.items.map(i=>({...i,...(i.alt&&i.alt.score>i.score+.05?i.alt:{}),flipped:!!(i.alt&&i.alt.score>i.score+.05),alternate:i.alt&&i.alt.score>i.score+.05?{text:i.text,score:i.score}:i.alt}));
const rotateRegion=rotatedRegion(observed,revox.w,revox.h);
assert(rotateRegion&&rotateRegion.seeds>=3);
assert(rotateRegion.left<=1320&&rotateRegion.top<=225&&rotateRegion.left+rotateRegion.width>=1500&&rotateRegion.top+rotateRegion.height>=895);
console.log('Region selection',rotateRegion);
const [mapped]=mapRotatedItems([{text:'50...60 Hz',score:.95,poly:[[0,0],[100,0],[100,20],[0,20]]}],{left:20,top:30,width:200,height:300});
assert.deepEqual(mapped.poly,[[20,330],[20,230],[40,230],[40,330]]);
assert(mapped.rotatedRegion);
assert.equal(mergeRotatedBoxes([{text:'old',poly:mapped.poly},{text:'outside',poly:[[0,0],[1,0],[1,1],[0,1]]}],[mapped]).length,2);
assert.equal(supplementFields({brand:{value:'Revox'},model:{value:'B 77'},serial:{value:'131430',note:'Verify'}},{brand:{value:'Revox'},model:{value:'B77'},serial:{value:'13143'}}).serial.value,'131430');
assert.equal(rotatedRegion([{poly:[[0,0],[20,0],[20,20],[0,20]],text:'4',score:.99}],100,100),null);
console.log('Rotated region selection, coordinate mapping and serial preservation passed');

// Full one-line read, split revision, both scan-pass orders, and actual Revox fixture.
const partial=mk('REVOX B 77',10,10,120,20);
const full=mk('REVOX B 77 MKII',10,10,180,20);
const separate=mk('MKIl',132,10,48,20);
const distant=mk('MKII',15,200,50,20);
const serial=mk('131430',10,60,60,20);
for(const [x,y] of [[[partial,full,serial],[partial,serial]],[[partial,serial],[full,serial]],[[partial,separate,serial],[partial,serial]]]){
 const r=fields(x,y,400,300);
 assert.equal(r.model.value,'B 77 MKII');assert.equal(r.serial.value,'131430');
}
assert.equal(fields([partial,separate],[partial],400,300).model.extra,separate);
assert.equal(fields([partial,distant],[partial],400,300).model.value,'B 77');
const baseFields=fields([partial,serial],[partial,serial],400,300);
const revFields=fields([full,serial],[full,serial],400,300);
assert.equal(supplementFields(baseFields,revFields).model.value,'B 77 MKII');
assert.equal(combineFields(baseFields,revFields,[0,0,1,1],400,300).model.value,'B 77 MKII');
assert.equal(supplementFields(revFields,baseFields).model.value,'B 77 MKII');
assert.equal(fields(observed,[],revox.w,revox.h).model.value,'B 77 MKII');
assert.equal(fields(observed,[],revox.w,revox.h).serial.value,'131430');
console.log('Model revision preservation passed, including native Revox split-box fixture');

// A new brand may be supported by data alone. Validate rules without adding an
// engine branch, then verify the generic extraction and model-scoped serial.
const {brandRules,validateRules}=await import('../dist/brand-rules.js');
const extended=structuredClone(brandRules);
extended.manufacturers.push({name:'Example Audio',aliasPattern:'\\bEXAMPLE AUDIO\\b',modelPatterns:[{pattern:'\\bEX-42\\b'}],serialFallbacks:[{modelPattern:'^EX-42$',tokenPattern:'^X\\d{6}$',minScore:.9,method:'Example model pattern'}]});
validateRules(extended);
const novel=[mk('EXAMPLE AUDIO',10,10,140,20),mk('EX-42',10,35,70,20),mk('X123456',10,60,90,20)];
assert.equal(fields(novel,novel,400,300).brand.value,'');
const novelFields=fields(novel,novel,400,300,extended);
assert.equal(novelFields.brand.value,'Example Audio');
assert.equal(novelFields.model.value,'EX-42');
assert.equal(novelFields.serial.value,'X123456');
const malformed=structuredClone(extended);
malformed.manufacturers.at(-1).aliasPattern='[';
assert.throws(()=>validateRules(malformed));
assert.throws(()=>validateRules({...extended,schemaVersion:99}));
console.log('JSON brand extension and schema validation passed');
