// Local, axis-aware orientation voting. A neighbor must be parallel, nearby,
// elongated and show a strong recognition preference. This avoids radial dial
// numbers influencing a label merely because they are in the same photograph.
function geometry(i){
 const p=i.poly;
 if(!Array.isArray(p)||p.length<4)return null;
 const edges=p.map((a,j)=>{const b=p[(j+1)%p.length],x=b[0]-a[0],y=b[1]-a[1];return [Math.hypot(x,y),(Math.atan2(y,x)*180/Math.PI+360)%180]});
 edges.sort((a,b)=>b[0]-a[0]);
 return {x:p.reduce((s,v)=>s+v[0],0)/p.length,y:p.reduce((s,v)=>s+v[1],0)/p.length,long:edges[0][0],short:edges.at(-1)[0],angle:edges[0][1]};
}
function near(a,b){
 if(!a||!b||a.long/Math.max(.1,a.short)<1.5||b.long/Math.max(.1,b.short)<1.5)return false;
 const diff=Math.abs(((a.angle-b.angle+270)%180)-90);
 if(diff>6)return false;
 const rad=a.angle*Math.PI/180,dx=b.x-a.x,dy=b.y-a.y;
 const parallel=Math.abs(dx*Math.cos(rad)+dy*Math.sin(rad));
 const perp=Math.abs(-dx*Math.sin(rad)+dy*Math.cos(rad));
 return parallel<=.5*(a.long+b.long)+75&&perp<=Math.max(65,Math.min(130,2.2*Math.max(a.short,b.short)))&&Math.hypot(dx,dy)<260;
}
function vote(i){
 const a=i.alt,b=i.base;
 if(!a||!b||Math.max(a.text.length,b.text.length)<5)return 0;
 if(a.score>=.85&&a.score-b.score>=.18)return 1;
 if(b.score>=.85&&b.score-a.score>=.18)return -1;
 return 0;
}
export function regionalOverrides(items){
 const gs=items.map(geometry),vs=items.map(vote),out=new Map();
 for(let j=0;j<items.length;j++){
  const {base,alt}=items[j];
  if(!alt?.text||alt.score<.6||base.score-alt.score>.35||alt.score>base.score+.05)continue;
  const neighbors=items.map((_,k)=>k).filter(k=>k!==j&&near(gs[j],gs[k])&&vs[k]);
  const positive=neighbors.filter(k=>vs[k]===1),negative=neighbors.filter(k=>vs[k]===-1);
  if(positive.length>=2&&!negative.length)out.set(j,positive.length);
 }
 return out;
}
const normalized=x=>String(x??'').toUpperCase().replace(/\s+/g,'');
// Repeated disagreement is not solved merely by selecting the highest score.
// Only change the proposed reading when a normalized string has >=2 votes
// and strictly more supporting reads than every competing string.
export function chooseFineRead(base,retries){
 const reads=[base,...retries].filter(r=>r?.text&&r.score>=.6);
 const groups=new Map();
 for(const r of reads){const k=normalized(r.text);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 const ranked=[...groups.values()].sort((a,b)=>b.length-a.length);
 if(!ranked.length||ranked[0].length<2||ranked[1]?.length===ranked[0].length)return base;
 return ranked[0].slice().sort((a,b)=>b.score-a.score)[0];
}

// Narrow semantic tie-breaker, not a serial rewrite. An inverted "60 Hz" often
// resembles "ZH09". Require the actual opposite read to express an electrical
// unit AND nearby corroboration. Only allow O/o as zero in a numeric rating.
export function needsElectricalReverse(text){
 return /^(?:ZH|Z\s*H|M|V)\s*[0-9OISZL .…~\-–]+$/i.test(String(text??'').trim());
}
export function normalizeElectricalRating(text){
 const value=String(text??'').trim();
 const match=value.match(/^([0-9Oo]{1,4}(?:[.,][0-9Oo]+)?(?:\s*(?:[-–—~…/]|\.{1,3})\s*[0-9Oo]{1,4}(?:[.,][0-9Oo]+)?)?)\s*(HZ|KHZ|W|KW|V|VAC|VDC)$/i);
 if(!match||!/[0-9]/.test(match[1]))return null;
 // Keep the recognized unit and separator; only replace the ambiguous glyph
 // within the numeric portion. Never modify identifiers or serial numbers.
 return value.slice(0,match[1].length).replace(/[Oo]/g,'0')+value.slice(match[1].length);
}
export function electricalUnit(text){return normalizeElectricalRating(text)!==null;}
const electricalCue=text=>electricalUnit(text)||/\b(?:FUSE|VOLTAGE|WATTS|POWER|AC INPUT|MAINS)\b/i.test(String(text??''));
export function electricalOverrides(items){
 const gs=items.map(geometry),vs=items.map(vote),out=new Set();
 for(let j=0;j<items.length;j++){
  const {base,alt}=items[j];
  if(!gs[j]||!alt?.text||electricalUnit(base.text)||!needsElectricalReverse(base.text)||!electricalUnit(alt.text)||alt.score<.65||base.score-alt.score>.30)continue;
  const supporting=items.some((i,k)=>{
   if(k===j||!gs[k])return false;
   const a=gs[j],b=gs[k];
   if(Math.hypot(a.x-b.x,a.y-b.y)>300)return false;
   return electricalCue(i.base?.text)||electricalCue(i.alt?.text)||(near(a,b)&&vs[k]===1);
  });
  if(supporting)out.add(j);
 }
 return out;
}

// Select a single compact region of strongly corroborated sideways text. Run
// detection on the quarter-turned region rather than on a rotated full image.
// Geometry is normalized to the 1920-pixel reference used in the experiment.
export function rotatedRegion(items,w,h){
 const unit=Math.max(w,h)/1920;
 if(!w||!h||!Number.isFinite(unit))return null;
 const normalized=items.map(i=>({...i,poly:i.poly?.map(([x,y])=>[x/unit,y/unit])}));
 const gs=normalized.map(geometry);
 const seeds=normalized.map((i,j)=>j).filter(j=>{
  const i=normalized[j],g=gs[j];
  return g&&i.vertical&&i.flipped&&i.score>=.85&&i.alternate&&i.score-i.alternate.score>=.18&&Math.max(i.text.length,i.alternate.text.length)>=5;
 });
 const remaining=new Set(seeds),groups=[];
 while(remaining.size){
  const first=remaining.values().next().value,group=[first];remaining.delete(first);
  for(const a of group)for(const b of [...remaining])if(near(gs[a],gs[b])){remaining.delete(b);group.push(b);}
  if(group.length>=2)groups.push(group);
 }
 const candidates=[];
 for(const group of groups){
  const polys=group.flatMap(j=>normalized[j].poly);
  let x=Math.min(...polys.map(v=>v[0])),y=Math.min(...polys.map(v=>v[1])),xx=Math.max(...polys.map(v=>v[0])),yy=Math.max(...polys.map(v=>v[1]));
  for(let j=0;j<gs.length;j++){
   const g=gs[j];if(!g||group.includes(j))continue;
   const axis=Math.abs(((g.angle-90+270)%180)-90);
   if(g.x>x-130&&g.x<xx+130&&g.y>y-100&&g.y<yy+100&&(axis<12||g.long/Math.max(.1,g.short)<1.7)){
    const p=normalized[j].poly;
    x=Math.min(x,...p.map(v=>v[0]));y=Math.min(y,...p.map(v=>v[1]));
    xx=Math.max(xx,...p.map(v=>v[0]));yy=Math.max(yy,...p.map(v=>v[1]));
   }
  }
  const left=Math.max(0,Math.floor((x-26)*unit)),top=Math.max(0,Math.floor((y-26)*unit)),right=Math.min(w,Math.ceil((xx+26)*unit)),bottom=Math.min(h,Math.ceil((yy+26)*unit));
  const width=right-left,height=bottom-top;
  if(width<16||height<16||width*height>.45*w*h)continue;
  candidates.push({left,top,width,height,seeds:group.length,angle:90});
 }
 return candidates.sort((a,b)=>b.seeds-a.seeds||b.width*b.height-a.width*a.height)[0]??null;
}
