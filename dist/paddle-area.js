import {labelRelation,geometry} from './label-geometry.js';
const cue=/^(?:S\s*[\/.-]\s*N\b|SER(?:IAL)?\s*\.?\s*(?:NO\b\.?|NUMBER\b)|SERIAL\b)\s*[:.#-]*\s*/i;
const damagedCue=/^SER[IL1!ZAET]{1,4}\s*(?:NUMBER|NO\b\.?)\s*[:.#-]*\s*/i;
export const serialCue=text=>String(text??'').match(cue)||String(text??'').match(damagedCue);
const weakCue=/^NO\.?\s*[:#]?$/i;
const veto=/\b(?:NOT\s+(?:A\s+)?SERIAL|DO\s+NOT\s+SCAN)\b/i;
const fold=s=>s.normalize('NFKC').replace(/[‐‑–—]/g,'-').trim();
export function serialToken(s, weak=false){
 const t=fold(s).replace(cue,'').toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9 .-]{4,25}$/.test(t)||!/(?:.*\d){4}/.test(t)||/\d\s*(?:VAC|VDC|V|W|HZ|OHMS?|MA|A|MM|KG)$/.test(t)||
    /^\d{1,4}[ -]\d{1,2}[ -]\d{1,4}$/.test(t)||/^(?:MODEL|PART|PATENT)(?:\b|[ -])/.test(t))return null;
 if(weak&&!/^[0-9]{6,14}$/.test(t))return null;
 const compact=t.replace(/\s+/g,'');
 return compact.length>=5?compact:null;
}
function geom(poly){
 if(!Array.isArray(poly)||poly.length<4||!poly.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))return null;
 const x0=Math.min(...poly.map(p=>p[0])),x1=Math.max(...poly.map(p=>p[0])),y0=Math.min(...poly.map(p=>p[1])),y1=Math.max(...poly.map(p=>p[1]));
 return x1>x0&&y1>y0?{x0,x1,y0,y1,cx:(x0+x1)/2,cy:(y0+y1)/2,h:y1-y0,w:x1-x0}:null;
}
const gap=(a0,a1,b0,b1)=>Math.max(0,b0-a1,a0-b1);
function relation(a,b,weak){
 const h=Math.max(a.h,b.h,1),dx=b.x0-a.x1,dy=Math.abs(a.cy-b.cy);
 if(Math.min(a.h,b.h)/h<.34)return null;
 if(dx>=-.30*h&&dx<=5*h&&dy<=.84*h)return 2-Math.max(0,dx)/h*.17-dy/h*.5;
 if(weak)return null;
 const horizontal=gap(a.x0,a.x1,b.x0,b.x1),vertical=gap(a.y0,a.y1,b.y0,b.y1);
 if(dy<=2*h&&vertical<1.15*h&&b.cx>=a.x0-.3*h&&horizontal<=2.7*h)return 1.4-horizontal/h*.18-vertical/h*.3;
 return null;
}
export function suggestPaddleArea(items,width,height){
 if(!(width>0&&height>0))return null;
 const lines=(items??[]).map(i=>({box:geom(i.poly),text:fold(i.text??''),confidence:Number(i.score)}))
  .filter(l=>l.box&&l.text&&l.confidence>=.45);
 const negatives=lines.filter(l=>veto.test(l.text));
 const nearVeto=b=>negatives.some(x=>{
   const n=x.box,h=Math.max(n.h,b.h);
   return gap(n.x0,n.x1,b.x0,b.x1)<2*h&&gap(n.y0,n.y1,b.y0,b.y1)<1.3*h;
 });
 const options=[];
 const polyOf=g=>[[g.x0,g.y0],[g.x1,g.y0],[g.x1,g.y1],[g.x0,g.y1]];
 const geometric=(a,b,options)=>labelRelation({poly:polyOf(a)},{poly:polyOf(b)},options);
 const otherCues=lines.filter(c=>/^(?:ITEM(?:\s+CODE)?|PART(?:\s+(?:NO|NUMBER))?|MODEL(?:\s+(?:NO|NUMBER))?)\s*[:#.-]*$/i.test(c.text));
 function add(a,b,token,rank,weak){
  if(!token||nearVeto(a)||nearVeto(b))return;
  // A value paired with a nearer explicit non-serial cue is not a serial.
  if(a!==b){
   const serialRank=geometric(a,b,{wide:true,bar:true})??0;
   if(otherCues.some(c=>(geometric(c.box,b,{wide:true})??0)>Math.max(3.5,serialRank+.15)))return;
  }
  options.push({token,rank,weak,box:b});
 }
 for(const a of lines){
  const prefix=serialCue(a.text),weak=!prefix&&weakCue.test(a.text);
  if(!prefix&&!weak||veto.test(a.text))continue;
  if(prefix)add(a.box,a.box,serialToken(a.text.slice(prefix[0].length)),6+a.confidence*.1,false);
  for(const b of lines){
   if(b===a||b.confidence<.62)continue;
   const rank=relation(a.box,b.box,weak);
   if(rank!==null)add(a.box,b.box,serialToken(b.text,weak),rank+(weak?0:3)+b.confidence*.25,weak);
  }
 }
 if(!options.some(o=>!o.weak)){
  for(const a of lines){
   const prefix=serialCue(a.text);
   if(!prefix||veto.test(a.text)||a.confidence<.65)continue;
   for(const b of lines){
    if(a===b||b.confidence<.72||!serialToken(b.text))continue;
    const rank=geometric(a.box,b.box,{wide:true,bar:true});
    if(rank===null)continue;
    add(a.box,b.box,serialToken(b.text),rank+b.confidence*.25,false);
   }
  }
 }
 options.sort((a,b)=>b.rank-a.rank);
 const winner=options[0];
 if(!winner||options.some(o=>o.token!==winner.token&&winner.rank-o.rank<.42))return null;
 const b=winner.box,px=Math.max(6,b.h*.42),py=Math.max(5,b.h*.32);
 const x=Math.max(0,b.x0-px),y=Math.max(0,b.y0-py),r=Math.min(width,b.x1+px),bottom=Math.min(height,b.y1+py);
 if(r<=x||bottom<=y)return null;
 return {rect:[x/width,y/height,(r-x)/width,(bottom-y)/height],token:winner.token,weak:winner.weak};
}

// A bounded, brand-independent second look around an explicit serial cue.
// Barcode digits often sit several text heights away from the caption.
export function serialCropRegion(items,w,h){
 const candidates=(items??[]).filter(i=>serialCue(i.text)&&!veto.test(i.text)&&i.score>=.65&&geometry(i.poly)).sort((a,b)=>b.score-a.score);
 const item=candidates[0];if(!item||!w||!h)return null;
 const b=geometry(item.poly),vertical=b.h>1.35*b.w;
 const line=vertical?b.h:b.w,thick=vertical?b.w:b.h;
 const along=Math.max(line*.65,thick*3),cross=Math.max(thick*8,line*.68);
 const dx=vertical?cross:along,dy=vertical?along:cross;
 const x=Math.max(0,b.x0-dx),y=Math.max(0,b.y0-dy),r=Math.min(w,b.x1+dx),bottom=Math.min(h,b.y1+dy);
 if((r-x)*(bottom-y)>.38*w*h||r-x<8||bottom-y<8)return null;
 return {rect:[x/w,y/h,(r-x)/w,(bottom-y)/h],vertical};
}
