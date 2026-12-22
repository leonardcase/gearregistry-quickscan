const cue=/^(?:S\s*[\/.-]\s*N\b|SER(?:IAL)?\s*\.?\s*(?:NO\b\.?|NUMBER\b)|SERIAL\b)\s*[:.#-]*\s*/i;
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
 function add(a,b,token,rank,weak){
  if(!token||nearVeto(a)||nearVeto(b))return;
  options.push({token,rank,weak,box:b});
 }
 for(const a of lines){
  const prefix=a.text.match(cue),weak=!prefix&&weakCue.test(a.text);
  if(!prefix&&!weak||veto.test(a.text))continue;
  if(prefix)add(a.box,a.box,serialToken(a.text.slice(prefix[0].length)),6+a.confidence*.1,false);
  for(const b of lines){
   if(b===a||b.confidence<.62)continue;
   const rank=relation(a.box,b.box,weak);
   if(rank!==null)add(a.box,b.box,serialToken(b.text,weak),rank+(weak?0:3)+b.confidence*.25,weak);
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
