// Project glyph geometry into a reading axis and a cross-line axis. Handle
// vertical and horizontal layouts without requiring OCR boxes in reading order.
export function geometry(poly){
 if(!Array.isArray(poly)||poly.length<4||!poly.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])))return null;
 const x0=Math.min(...poly.map(p=>p[0])),x1=Math.max(...poly.map(p=>p[0])),y0=Math.min(...poly.map(p=>p[1])),y1=Math.max(...poly.map(p=>p[1]));
 return x1>x0&&y1>y0?{x0,x1,y0,y1,cx:(x0+x1)/2,cy:(y0+y1)/2,w:x1-x0,h:y1-y0}:null;
}
export const gap=(a0,a1,b0,b1)=>Math.max(0,b0-a1,a0-b1);
export function readingAxes(a,b){
 const vertical=a.h>1.35*a.w;
 const axes=g=>vertical?{l0:g.y0,l1:g.y1,lc:g.cy,t0:g.x0,t1:g.x1,tc:g.cx,th:g.w}:{l0:g.x0,l1:g.x1,lc:g.cx,t0:g.y0,t1:g.y1,tc:g.cy,th:g.h};
 return {a:axes(a),b:axes(b),vertical};
}
// Explicit cues may be separated from values by a form column or barcode.
// Use either direction only for vertical text, whose rotation can be CW or CCW.
export function labelRelation(cue,value,{wide=false,bar=false}={}){
 const a=geometry(cue.poly),b=geometry(value.poly);if(!a||!b)return null;
 const p=readingAxes(a,b),u=p.a,v=p.b,h=Math.max(u.th,v.th,1);
 if(Math.min(u.th,v.th)/h<.30)return null;
 const forward=v.l0-u.l1,backward=u.l0-v.l1,dy=Math.abs(u.tc-v.tc);
 const along=p.vertical?Math.min(Math.abs(forward),Math.abs(backward)):Math.abs(forward);
 if((p.vertical||forward>=-.3*h)&&along<=(wide?16:5)*h&&dy<=.8*h)return 5-along/h*.12-dy/h*.8;
 const overlap=Math.max(0,Math.min(u.l1,v.l1)-Math.max(u.l0,v.l0));
 const lg=gap(u.l0,u.l1,v.l0,v.l1),tg=gap(u.t0,u.t1,v.t0,v.t1);
 // A serial label may sit above a barcode whose human-readable value is below it.
 if((p.vertical||v.tc>=u.tc)&&tg<=(bar?9:2)*h&&lg<=(bar?2:1)*h&&(overlap>0||lg<h))return 3.8-tg/h*.16-lg/h*.25;
 return null;
}
