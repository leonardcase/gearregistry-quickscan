import {canon,revisionExtension} from './fields.js';
// Clockwise quarter-turn of a region. Keep the original dimensions and
// preserve the inverse mapping; the OCR engine handles its own resolution.
export function regionCanvas(img,region){
 const {left,top,width,height}=region;
 const canvas=document.createElement('canvas');
 canvas.width=height;canvas.height=width;
 const ctx=canvas.getContext('2d');ctx.translate(height,0);ctx.rotate(Math.PI/2);
 ctx.drawImage(img,left,top,width,height,0,0,width,height);
 return canvas;
}
export function mapRotatedItems(items,region){
 return items.map(i=>({...i,poly:i.poly.map(([x,y])=>[region.left+y,region.top+region.height-x]),rotatedRegion:true}));
}
function bounds(poly){return [Math.min(...poly.map(p=>p[0])),Math.min(...poly.map(p=>p[1])),Math.max(...poly.map(p=>p[0])),Math.max(...poly.map(p=>p[1]))]}
function overlapFraction(a,b){
 if(!a.poly?.length||!b.poly?.length)return 0;
 const A=bounds(a.poly),B=bounds(b.poly);
 return Math.max(0,Math.min(A[2],B[2])-Math.max(A[0],B[0]))*Math.max(0,Math.min(A[3],B[3])-Math.max(A[1],B[1]))/Math.max(1,(A[2]-A[0])*(A[3]-A[1]));
}
// Keep text that did not get redetected, especially isolated characters.
// For significantly overlapping boxes show the new, correctly aligned detection.
// Field suggestions retain original evidence even if a retry clips a serial.
export function mergeRotatedBoxes(full,rotated){
 return [...full.filter(a=>!rotated.some(b=>b.text&&b.score>=.65&&overlapFraction(a,b)>=.60)),...rotated].sort((a,b)=>Math.min(...a.poly.map(p=>p[1]))-Math.min(...b.poly.map(p=>p[1])));
}
export function supplementFields(previous,retry){
 const result={...previous};
 for(const k of ['brand','model','serial']){
  if(!previous[k].value&&retry[k].value)result[k]={...retry[k],note:'Rotated-region candidate; verify against the crop.'};
  else if(k==='model'&&revisionExtension(previous.brand.value,previous[k].value,retry[k].value))result[k]={...retry[k],note:'Model revision visible in rotated region; verify against the crop.'};
  else if(k==='model'&&revisionExtension(previous.brand.value,retry[k].value,previous[k].value))result[k]=previous[k];
  else if(previous[k].value&&retry[k].value&&canon(previous[k].value)!==canon(retry[k].value))result[k]={...previous[k],note:previous[k].note+' Rotated-region read differs; original retained.'};
 }
 return result;
}
