import {labelRegions} from './label-regions.js';
import {canon,revisionExtension} from './fields.js';
function inside(poly,rect,w,h){if(!poly?.length)return false;const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length/w,cy=poly.reduce((s,p)=>s+p[1],0)/poly.length/h;const [x,y,a,b]=rect;return cx>=x&&cx<=x+a&&cy>=y&&cy<=y+b}
export function chooseCloseUp(items,w,h,initial){
 const groups=labelRegions(items,w,h);
 const brandPoly=initial?.brand?.box?.poly,modelPoly=initial?.model?.box?.poly,serialPoly=initial?.serial?.box?.poly;
 const complete=['brand','model','serial'].every(k=>initial?.[k]?.value&&!initial[k].value.includes('_'));
 const matches=[];
 const gap=(a0,a1,b0,b1)=>Math.max(0,b0-a1,a0-b1);
 const overlap=(a0,a1,b0,b1)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));
 for(const g of groups){
  const [x,y,a,b]=g.rect,area=a*b,size=Math.max(a*w,b*h);
  // Only equipment-label groups, not a wide banner or isolated decorative letters.
  const text=g.text.toUpperCase();
  const anchor=inside(brandPoly,g.rect,w,h)||inside(modelPoly,g.rect,w,h)||inside(serialPoly,g.rect,w,h);
  const labelCue=/(?:SERIAL|MODEL|MADE IN|PRODUCT OF|WARNING|CAUTION|INPUT POWER|\b[0-9]{2,3}\s*V\b|INSTRUMENTS CORP)/.test(text);
  if(g.count<3||area>.30||!anchor&&!labelCue||complete&&size>=640)continue;
  // Keep the highest-value candidate; expanding around the group can recover
  // letters the first detection pass missed along the edge.
  // A logo can form its own nearby group. Include compact overlapping
  // groups before resizing, not a wide/distant marketing banner.
  let left=x,top=y,right=x+a,bottom=y+b;
  for(const other of groups){
   if(other===g)continue;const [u,v,ow,oh]=other.rect;
   if(ow>Math.max(a*2.5,.35)||oh>Math.max(b*2.5,.35))continue;
   const horizontallyAligned=overlap(left,right,u,u+ow)>=.22*Math.min(right-left,ow);
   const verticallyAligned=overlap(top,bottom,v,v+oh)>=.22*Math.min(bottom-top,oh);
   const closeVertical=gap(top,bottom,v,v+oh)<=Math.max(.035,b*.32);
   const closeHorizontal=gap(left,right,u,u+ow)<=Math.max(.025,a*.20);
   if(horizontallyAligned&&closeVertical||verticallyAligned&&closeHorizontal){
    const nl=Math.min(left,u),nt=Math.min(top,v),nr=Math.max(right,u+ow),nb=Math.max(bottom,v+oh);
    if((nr-nl)*(nb-nt)<=.40){left=nl;top=nt;right=nr;bottom=nb}
   }
  }
  const px=Math.max(12/w,(right-left)*.12),py=Math.max(12/h,(bottom-top)*.12);
  left=Math.max(0,left-px);top=Math.max(0,top-py);right=Math.min(1,right+px);bottom=Math.min(1,bottom+py);
  matches.push({rank:g.rank+(anchor?20:0)+(labelCue?5:0),rect:[left,top,right-left,bottom-top]});
 }
 return matches.sort((a,b)=>b.rank-a.rank)[0]?.rect??null;
}
export function closeCanvas(img,rect){
 const [x,y,a,b]=rect;
 const left=Math.floor(x*img.width),top=Math.floor(y*img.height);
 const width=Math.min(img.width-left,Math.ceil(a*img.width)),height=Math.min(img.height-top,Math.ceil(b*img.height));
 if(width<8||height<8)return null;
 const scale=Math.min(2,1280/Math.max(width,height));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
 const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(img,left,top,width,height,0,0,c.width,c.height);
 return {canvas:c,left,top,sx:c.width/width,sy:c.height/height};
}
export function mapCloseItems(items,crop){return items.map(i=>({...i,poly:i.poly.map(([x,y])=>[crop.left+x/crop.sx,crop.top+y/crop.sy]),closeUp:true}))}
export function combineFields(full,zoom,rect,w,h){
 const r={};
 for(const k of ['brand','model','serial']){
  const a=full[k],b=zoom[k];
  if(!b.value){r[k]=a;continue}
  // Don't combine labels from separate equipment regions.
  if(a.box&&!inside(a.box.poly,rect,w,h)){r[k]=a;continue}
  if(!a.value){r[k]={...b,note:b.note+' · close-up'};continue}
  const x=canon(a.value),y=canon(b.value);
  if(x===y){r[k]={...b,note:b.note+' · close-up'};continue}
  if(k==='model'&&revisionExtension(full.brand.value,a.value,b.value)){r[k]={...b,note:b.note+' · revision visible in close-up'};continue}
  if(k==='model'&&revisionExtension(full.brand.value,b.value,a.value)){r[k]=a;continue}
  if(k==='serial'||k==='model'){
   if(x.length!==y.length){r[k]={...a,note:a.note+' · Close-up differs; review evidence.',otherBox:b.box};continue}
   // Known characters must agree. A close-up can resolve an underscore only
   // when its own two reads agreed on that character.
   let value='';
   for(let i=0;i<x.length;i++){
    if(x[i]===y[i])value+=x[i];
    else if(x[i]==='_'&&y[i]!=='_'&&(k!=='serial'||b.first===b.second&&b.first))value+=y[i];
    else value+='_';
   }
   r[k]={...b,value,note:'Full photo and close-up compared; review any underscores.',otherBox:a.box};continue;
  }
  r[k]={...a,note:'Make reads differ; review the label.',otherBox:b.box};
 }
 return r;
}
export function replaceRegionBoxes(full,zoom,rect,w,h){return [...full.filter(i=>!inside(i.poly,rect,w,h)),...zoom].sort((a,b)=>Math.min(...a.poly.map(p=>p[1]))-Math.min(...b.poly.map(p=>p[1])))}
