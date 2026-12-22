import fs from 'node:fs';
import {suggestPaddleArea} from './paddle-area.mjs';
import {labelRegions} from './label-regions.mjs';
const norm=t=>(t??'').toUpperCase().replace(/\s+/g,'');
const data=fs.readFileSync('box-results.jsonl','utf8').trim().split('\n').map(JSON.parse);
let results=[];
for(const r of data){
 const base=r.items.filter(x=>x.score>=.3);
 const rotated=r.items.map(x=>x.alt&&x.alt.score>x.score+.05?{...x,text:x.alt.text,score:x.alt.score,flipped:true}:x).filter(x=>x.score>=.3);
 for (const [mode,items] of [['baseline',base],['rotation',rotated]]){
  const s=suggestPaddleArea(items,r.w,r.h);
  const groups=labelRegions(items,r.w,r.h);
  const correct=r.truth?items.filter(x=>norm(x.text).includes(norm(r.truth))):[];
  let contains=null;
  if(s&&correct.length){
   contains=correct.some(x=>x.poly.every(p=>p[0]>=s.rect[0]*r.w-2 && p[0]<=(s.rect[0]+s.rect[2])*r.w+2 && p[1]>=s.rect[1]*r.h-2 && p[1]<=(s.rect[1]+s.rect[3])*r.h+2));
  }
  let grouped=groups.findIndex(g=>correct.some(x=>x.poly.every(p=>p[0]>=g.rect[0]*r.w-2&&p[0]<=(g.rect[0]+g.rect[2])*r.w+2&&p[1]>=g.rect[1]*r.h-2&&p[1]<=(g.rect[1]+g.rect[3])*r.h+2)));
  results.push({id:r.id,name:r.name,truth:r.truth,ratio:r.ratio,mode,raw:correct.map(x=>x.text),contains,grouped,groups:groups.length,suggestion:s,flipped:items.filter(x=>x.flipped).map(x=>x.text)});
 }
}
fs.writeFileSync('auto-results.json',JSON.stringify(results,null,2));
for(const r of results.filter(r=>r.ratio===1.8)) console.log(r.name,r.mode,'raw',r.raw.join(','),'group',r.grouped,'select',r.suggestion?.token??'blank',r.contains,'flip',r.flipped.join(','));
