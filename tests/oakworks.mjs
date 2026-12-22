import assert from 'node:assert/strict';
import {fields} from '../dist/fields.js';
import {brandRules,validateRules} from '../dist/brand-rules.js';
// Recorded native OCR excerpts from the manufacturer's sample label renderings:
// Oakworks Clodagh Leo manual p17, Clodagh Gemini manual p21.
// Geometry rounded to 0.001; private source images not included.
const box=(text,score,poly)=>({text,score,poly});
const A=[[516.5,222.094],[58.5,222.094],[58.5,202.781],[516.5,202.781]],B=[[518.07,223.69],[56.93,223.69],[56.93,201.185],[518.07,201.185]];
const C=[[530.18,223.801],[57.82,223.801],[57.82,202.09],[530.18,202.09]],D=[[531.94,225.59],[56.06,225.59],[56.06,200.301],[531.94,200.301]];
const brand=[[118,464],[297,464],[297,492],[118,492]],cert=[[617,232],[693,232],[693,256],[617,256]],order=[[56,250],[413,250],[413,273],[56,273]];
function fixture(model,serial,poly,score,brandScore,other){return [box('16796025 '+model+' Ser#:'+serial,score,poly),box('OAKWORKS, INC.',brandScore,brand),box('3034177',.99998,cert),box(other,.969,order)];}
const leo=[fixture('LESX4EX1T411USXX','CFK123456',B,.984675,.980251,'TTClay 09/01/2021 Order#:654321'),fixture('LESX4EX1T411USXX','CFK123456',A,.977208,.983552,'TTClay 09/01/2021 Order#:654321')];
const gem=[fixture('GNSX4EX1T411USXX','GMC563146',D,.959924,.987655,'TTPewter 01/01/2021 Order#:654321'),fixture('GNSX4EX1T411USXX','GMC563146',C,.973722,.977339,'TTPewter 01/01/2021 Order#:654321')];
const run=(a,b)=>fields(a,b,832,618);
for(const [pair,model,serial] of [[leo,'LESX4EX1T411USXX','CFK123456'],[gem,'GNSX4EX1T411USXX','GMC563146']]){
 const f=run(...pair);assert.equal(f.brand.value,'Oakworks');assert.equal(f.model.value,model);assert.equal(f.serial.value,serial);assert.equal(f.serial.box.text,pair[0][0].text);
 assert.equal(f.serial.note,'Both reads agree. Verify against the crop.');console.log('Oakworks',model,serial,'verified');
}
const modify=(items,fn)=>items.map((i,j)=>j===0?fn({...i}):i);
const duplicate=modify(leo[0],i=>({...i,text:i.text+' Ser#:CFK777777'}));
assert.equal(run(duplicate,leo[1]).serial.value,'');
assert.equal(run([...leo[0],box('Ser#:CFK777777',.98,order)],leo[1]).serial.value,'');
const disagree=modify(leo[1],i=>({...i,text:i.text.replace('CFK123456','CFK123457')}));
assert.equal(run(leo[0],disagree).serial.value,'CFK12345_');
const missing=modify(leo[1],i=>({...i,text:i.text.replace('Ser#:','Other:')}));
assert.equal(run(leo[0],missing).serial.value,'CFK123456');
const orderOnly=pair=>pair.map(i=>({...i,text:i.text.replace('Ser#:','Order#:')}));
assert.equal(run(orderOnly(leo[0]),orderOnly(leo[1])).serial.value,'');
const low=pair=>modify(pair,i=>({...i,score:.5}));
assert.equal(run(low(leo[0]),low(leo[1])).serial.value,'');
const unknown=pair=>pair.map(i=>({...i,text:i.text.replace('OAKWORKS, INC.','UNRELATED MAKER')}));
assert.equal(run(unknown(leo[0]),unknown(leo[1])).serial.value,'');
const conventional=[box('OAKWORKS',.95,brand),box('MODEL XYZ42',.95,A),box('SERIAL NUMBER X123456',.95,order)];
assert.equal(run(conventional,conventional).serial.value,'X123456');
for(const captureGroup of [0,-1,1.5,99,'1',null]){const r=structuredClone(brandRules);r.manufacturers.at(-1).serialFallbacks[0].captureGroup=captureGroup;assert.throws(()=>validateRules(r));}
console.log('Oakworks capture tests, ambiguity vetoes and validation passed');
