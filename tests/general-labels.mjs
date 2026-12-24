import assert from 'node:assert/strict';
import {fields} from '../dist/fields.js';
import {brandRules,validateRules} from '../dist/brand-rules.js';
import {serialCropRegion} from '../dist/paddle-area.js';
import fs from 'node:fs';
const mk=(text,x,y,w,h,score=.99)=>({text,score,poly:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
const sample=[mk('EXAMPLE LIGHTING',30,10,270,32),mk('MODEL:',20,70,85,18),mk('ZB-71',285,70,85,18),
 mk('ITEM CODE:',20,99,105,18),mk('12345678',285,99,100,18),mk('Seriz! Number',150,160,160,22,.88),mk('12345678-9988776655',125,278,220,24,.99),
 mk('EXAMPLE LIGHTING WORLDWIDE HEADQUARTERS',30,40,390,16,.98)];
const r=fields(sample,sample,650,500);
assert.equal(r.brand.value,'EXAMPLE LIGHTING');
assert.equal(r.model.value,'ZB-71');
assert.equal(r.serial.value,'12345678-9988776655');
assert.equal(r.model.box,sample[2]);
assert.equal(r.serial.box,sample[6]);
const rotate=items=>items.map(i=>({...i,poly:i.poly.map(([x,y])=>[500-y,x])}));
for(const s of [sample,rotate(sample)]){
 const actual=fields(s,s,650,650);
 assert.equal(actual.model.value,'ZB-71');
 assert.equal(actual.serial.value,'12345678-9988776655');
 const retry=serialCropRegion(s.filter(i=>!i.text.includes('9988')),650,650);
 assert(retry);const value=s[6].poly;
 const [x,y,w,h]=retry.rect;
 assert(value.every(([px,py])=>px>=x*650&&px<=(x+w)*650&&py>=y*650&&py<=(y+h)*650));
}
const unknown=[mk('Manufacturer:',40,20,110,20),mk('Adventure Audio',210,20,140,20)];
assert.equal(fields(unknown,unknown,650,500).brand.value,'Adventure Audio');
const logo=mk('ensonia',200,10,100,20,.86),model=mk('DP/4',10,40,45,15);
assert.equal(fields([model,logo],[model,logo],450,300).brand.box,logo);
assert.equal(fields([model,logo],[model,logo],450,300).brand.value,'Ensoniq');
assert.equal(fields([logo],[logo],450,300).brand.value,'');
const direct=mk('Ensoniq',200,12,100,20);
assert.equal(fields([model,logo,direct],[model,logo,direct],450,300).brand.box,direct);
const conflicting=[mk('SERIAL NUMBER',30,100,110,18),mk('AB123456',30,130,100,18,.99),mk('AB12345S',30,130,100,18,.99)];
const a=fields(conflicting.slice(0,2),[conflicting[0],conflicting[2]],450,300);
assert.equal(a.serial.value,'AB12345_');
assert.equal(fields([mk('NOT A SERIAL',20,20,100,15),mk('12345678',20,40,80,15)],[mk('12345678',20,40,80,15)],450,300).serial.value,'');
assert(brandRules.catalog.length>=100);
assert(!brandRules.manufacturers.find(m=>m.name==='Chauvet DJ'));
assert.equal(fields([mk('CHAUVET DJ',20,20,130,20)],[mk('CHAUVET DJ',20,20,130,20)],450,300).brand.value,'Chauvet DJ');
assert.throws(()=>validateRules({...brandRules,catalog:[...brandRules.catalog,brandRules.catalog[0]]}));
const rows=fs.readFileSync('tests/fixtures/box-results.jsonl','utf8').trim().split('\n').map(JSON.parse);
const expected=[['Ensoniq','DP/4','DP-15079'],['Denon','PMA-980R','1102403825'],['Pioneer','VSX-1020-K','JLIL004480ER'],['Revox','B 77 MKII','131430'],['Technics','RS-M270X(S)','CJ102816'],['JBL','XTREME',''],['Yamaha','KX-E30_','S172334Y_']];
for(const [i,id] of [...new Set(rows.map(x=>x.id))].entries()){
 const a=rows.find(x=>x.id===id&&x.ratio===1.8),b=rows.find(x=>x.id===id&&x.ratio===1.4);
 const get=x=>x.items.map(i=>i.alt&&i.alt.score>i.score+.05?{...i,...i.alt}:i);
 const result=fields(get(a),get(b),a.w,a.h);
 assert.deepEqual(['brand','model','serial'].map(k=>result[k].value),expected[i],a.name);
}
console.log('Generic unknown-brand, orientation, serial cue/crop, evidence, and exact baseline regressions passed.');
