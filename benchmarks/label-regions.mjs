// Cluster spatially neighboring OCR boxes; retain separated groups rather than
// treating every detected word on an equipment panel as one physical label.
const median=a=>{let b=[...a].sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:0};
const gap=(a,b,c,d)=>Math.max(0,c-b,a-d);
const overlap=(a,b,c,d)=>Math.max(0,Math.min(b,d)-Math.max(a,c));
const cue=/\b(?:model|type|mod\.?|serial|ser\.?|s\s*\/\s*n|seriennummer|made in|product|manufacturer)\b/i;
function box(item,w,h){
 const p=item.poly;if(!Array.isArray(p)||p.length<4||!p.every(v=>Array.isArray(v)&&Number.isFinite(v[0])&&Number.isFinite(v[1])))return null;
 const x0=Math.max(0,Math.min(...p.map(v=>v[0]))),y0=Math.max(0,Math.min(...p.map(v=>v[1])));
 const x1=Math.min(w,Math.max(...p.map(v=>v[0]))),y1=Math.min(h,Math.max(...p.map(v=>v[1])));
 if(x1<=x0||y1<=y0)return null;
 const text=String(item.text||'').trim(),score=Number(item.score)||0;
 if(!text||score<.36||Math.min(x1-x0,y1-y0)<3)return null;
 return {x0,y0,x1,y1,text,score,h:y1-y0,w:x1-x0,size:Math.min(y1-y0,x1-x0)};
}
export function labelRegions(items,width,height){
 if(!(width>0&&height>0))return [];
 const boxes=(items||[]).map(i=>box(i,width,height)).filter(Boolean);
 const med=median(boxes.map(b=>b.size))||8, parent=boxes.map((_,i)=>i);
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
  const a=boxes[i],b=boxes[j],sx=gap(a.x0,a.x1,b.x0,b.x1),sy=gap(a.y0,a.y1,b.y0,b.y1);
  // Size adapts to the writing near both boxes, but cannot bridge long stretches
  // of blank equipment merely because one logo or text line is very large.
  const scale=Math.min(2.2*med, Math.max(med*.7, Math.sqrt(a.size*b.size)));
  const capX=.09*width,capY=.12*height;
  const ox=overlap(a.x0,a.x1,b.x0,b.x1),oy=overlap(a.y0,a.y1,b.y0,b.y1);
  const beside=oy>=.20*Math.min(a.h,b.h)&&sx<=Math.min(capX,3.1*scale);
  const stacked=ox>=.13*Math.min(a.w,b.w)&&sy<=Math.min(capY,2.25*scale);
  const near=sx<=Math.min(capX,1.25*scale)&&sy<=Math.min(capY,1.25*scale);
  if(beside||stacked||near)parent[root(j)]=root(i);
 }
 const groups=new Map();
 boxes.forEach((b,i)=>{let r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(b)});
 const regions=[];
 for(const arr of groups.values()){
  const hasCue=arr.some(b=>cue.test(b.text));
  // A single credible string may be a separate serial sticker. Ignore only
  // weak single-character clutter; do not require a keyword or a brand.
  if(arr.length===1&&!hasCue&&(arr[0].text.length<3||arr[0].score<.55))continue;
  const p=Math.max(5,.45*median(arr.map(b=>b.size)));
  let x0=Math.max(0,Math.min(...arr.map(b=>b.x0))-p),y0=Math.max(0,Math.min(...arr.map(b=>b.y0))-p);
  let x1=Math.min(width,Math.max(...arr.map(b=>b.x1))+p),y1=Math.min(height,Math.max(...arr.map(b=>b.y1))+p);
  const text=arr.slice().sort((a,b)=>a.y0-b.y0||a.x0-b.x0).map(b=>b.text).join(' · ');
  regions.push({rect:[x0/width,y0/height,(x1-x0)/width,(y1-y0)/height],count:arr.length,hasCue,text,
    rank:(hasCue?5:0)+Math.min(12,arr.length)+median(arr.map(b=>b.score))});
 }
 return regions.sort((a,b)=>b.rank-a.rank||a.rect[1]-b.rect[1]||a.rect[0]-b.rect[0]);
}
export function mapRect(rect,scope=[0,0,1,1]){
 const [x,y,w,h]=rect,[a,b,c,d]=scope;
 return [a+x*c,b+y*d,w*c,h*d];
}
