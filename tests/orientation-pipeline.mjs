import assert from 'node:assert/strict';
import fs from 'node:fs';
import {regionalOverrides,chooseFineRead,needsElectricalReverse,electricalOverrides,electricalUnit,normalizeElectricalRating} from '../dist/orientation.js';
const rows=fs.readFileSync('tests/fixtures/box-results.jsonl','utf8').trim().split('\n').map(JSON.parse);
const row=rows.find(i=>i.id===9&&i.ratio===1.8);
const raw=row.items;
class Mat{constructor(id=-1){this.id=id;this.deleted=false;}delete(){assert(!this.deleted);this.deleted=true}}
class Canvas {
 constructor(){this.width=100;this.height=20;this.angle=0;this.id=-1}
 getContext(){const c=this;return {getImageData(){return {data:[0,0,0,255]}},fillRect(){},translate(){},rotate(a){c.angle=a},drawImage(source){c.id=source.id}}}
 toDataURL(){return 'data:image/jpeg;base64,preview'+this.id+'-'+this.angle}
}
const created=[];
const n={
 Mat,rotate(c,r){r.id=c.id;r.rotated=true;created.push(r)},
 imshow(c,m){c.id=m.id;c.width=100;c.height=20},
 imread(c){const m=new Mat(c.id);m.angle=c.angle;created.push(m);return m}
};
const i={async predict(cv,inputs){return inputs.map(m=>{
 if(m.angle){return {text:'80W',score:.8,chars:[.8,.8,.8]}}
 if(m.rotated)return raw[m.id].alt??{text:'',score:0};
 return {text:raw[m.id].text,score:raw[m.id].score};
})}};
const o=raw.map((_,j)=>new Mat(j)),r=raw.map(x=>({poly:x.poly})),s=[],l={pipeline:{scoreThresh:.3}};
const doc={createElement(){return new Canvas()}};
const pipeline=fs.readFileSync('tools/orientation-pipeline.js.txt','utf8');
const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
await new AsyncFunction('o','i','n','r','s','l','regionalOverrides','chooseFineRead','needsElectricalReverse','electricalOverrides','electricalUnit','normalizeElectricalRating','document',pipeline)(o,i,n,r,s,l,regionalOverrides,chooseFineRead,needsElectricalReverse,electricalOverrides,electricalUnit,normalizeElectricalRating,doc);
const corrected=s[0].filter(b=>b.regional);
assert.equal(corrected.length,2);
assert.equal(corrected[0].text,'80W');assert.equal(corrected[0].angleRetry,3);assert.notEqual(corrected[0].fineAngle,0);
assert.equal(corrected[1].text,'60 Hz');
assert(created.every(m=>m.deleted));
assert(o.every(m=>!m.deleted),'outer pipeline owns original crops');
console.log('Patched pipeline control flow and resource cleanup passed (mock recognizer)');

// Leonard's browser observed an upright lower-case o read, then an incorrectly
// preferred inverted M08. Exercise the actual pipeline with those scores.
assert.equal(normalizeElectricalRating('8oW'),'80W');
assert.equal(normalizeElectricalRating('8OW'),'80W');
assert.equal(normalizeElectricalRating('OOW'),null);
assert.equal(normalizeElectricalRating('B-8oW'),null);
const fixture=[
 {poly:[[0,0],[60,0],[60,16],[0,16]],base:{text:'8oW',score:.72},alt:{text:'M08',score:.94}},
 {poly:[[0,20],[150,20],[150,36],[0,36]],base:{text:'50 ...60 Hz',score:.96},alt:{text:'ZH09',score:.5}}
];
const originals=fixture.map((_,j)=>new Mat(j)), output=[];
const rec={async predict(cv,inputs){return inputs.map(m=>m.angle?{text:'8oW',score:.72}:m.rotated?fixture[m.id].alt:fixture[m.id].base)}};
await new AsyncFunction('o','i','n','r','s','l','regionalOverrides','chooseFineRead','needsElectricalReverse','electricalOverrides','electricalUnit','normalizeElectricalRating','document',pipeline)(originals,rec,n,fixture,output,l,regionalOverrides,chooseFineRead,needsElectricalReverse,electricalOverrides,electricalUnit,normalizeElectricalRating,doc);
assert.equal(output[0][0].text,'80W');assert.equal(output[0][0].ocrText,'8oW');assert.equal(output[0][0].flipped,false);
assert.equal(output[0][0].alternate.text,'M08');assert.equal(output[0][0].score,.72);
assert.equal(output[0][1].text,'50 ...60 Hz');
console.log('Upright electrical rating wins against misleading inverted score; raw text retained');
