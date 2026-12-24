import {suggestPaddleArea,serialToken} from './paddle-area.js';
import {parse} from './parse.js';
export const canon=s=>String(s??'').normalize('NFKC').toUpperCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,'');
import {brandRules,manufacturer,pattern} from './brand-rules.js';
import {identifyBrand} from './brand-evidence.js';
import {labelRelation} from './label-geometry.js';
const findBox=(items,token)=>items.filter(x=>token&&canon(x.text).includes(canon(token))).sort((a,b)=>b.score-a.score)[0]??null;

// Revision markings may be on the same line or an adjacent crop.
const suffixName=(rule,value)=>rule.suffixMap[String(value??'').toUpperCase()];
function adjacentOnLine(a,b){
 if(!a?.poly?.length||!b?.poly?.length)return false;
 const bounds=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];
 const A=bounds(a.poly),B=bounds(b.poly),vertical=A[3]-A[1]>A[2]-A[0];
 const [x,y]=vertical?[1,0]:[0,1];
 const overlap=Math.min(A[y+2],B[y+2])-Math.max(A[y],B[y]);
 const short=Math.min(A[y+2]-A[y],B[y+2]-B[y]);
 const gap=Math.max(0,A[x]-B[x+2],B[x]-A[x+2]);
 return overlap>=.5*short&&gap<=1.5*Math.max(A[y+2]-A[y],B[y+2]-B[y]);
}
function revisionModel(items,rule){
 const choices=[];
 for(const box of items){
  const v=box.text.match(pattern(rule.modelPattern));
  if(!v)continue;
  const base=v[1].replace(/\s+/g,' ').toUpperCase();
  if(v[2]){choices.push({value:base+' '+suffixName(rule,v[2]),box,extra:null,revision:true,score:box.score});continue}
  choices.push({value:base,box,extra:null,revision:false,score:box.score});
  for(const extra of items){
   if(extra===box||extra.score<rule.minSuffixScore||!adjacentOnLine(box,extra))continue;
   const m=extra.text.trim().match(pattern(rule.separateSuffixPattern));
   if(m)choices.push({value:base+' '+suffixName(rule,m[1]),box,extra,revision:true,score:Math.min(box.score,extra.score)});
  }
 }
 return choices.sort((a,b)=>Number(b.revision)-Number(a.revision)||b.score-a.score)[0];
}
// Verified revision extension is scoped by the matching manufacturer rule.
export function revisionExtension(brand,short,long,rules=brandRules){
 const rule=manufacturer(brand,rules)?.revision,x=canon(short),y=canon(long);
 return !!(rule&&pattern(rule.basePattern).test(x)&&y.startsWith(x)&&pattern(rule.extensionPattern).test(y.slice(x.length)));
}

const identify=(items,rules)=>{
 const text=items.map(x=>x.text).join('\n');
 const evidence=identifyBrand(items,rules);
 const maker=evidence?.name??'';
 const box=evidence?.box??null;
 const config=manufacturer(maker,rules);
 let m='',source=null,extra=null;
 if(config?.revision){const candidate=revisionModel(items,config.revision);if(candidate){m=candidate.value;source=candidate.box;extra=candidate.extra;}}
 for(const rule of config?.joinedModels??[]){
  if(m)break;
  const [first,second]=rule.parts.map(p=>items.find(i=>pattern(p).test(i.text.trim())));
  const combined=items.find(i=>pattern(rule.combinedPattern).test(i.text));
  if(first&&second||combined){m=rule.value;source=first??combined;extra=first?second:null;}
 }
 for(const rule of config?.modelPatterns??[]){
  if(m)break;
  const re=pattern(rule.pattern),v=text.match(re);if(!v)continue;
  m=rule.fixedValue??v[0];
  if(rule.appendGroup&&v[rule.appendGroup])m+=' '+v[rule.appendGroup];
  source=items.find(i=>re.test(i.text))??(rule.fallbackEvidencePatterns??[]).map(p=>items.find(i=>pattern(p).test(i.text))).find(Boolean);
  if(rule.extraPattern)extra=items.find(i=>i!==source&&pattern(rule.extraPattern).test(i.text))??null;
 }
 if(!m){
  for(const i of items){
   const v=i.text.match(/MODEL\s*(?:NO\.?|NUMBER)?\s*[:.#-]*\s*([A-Z0-9][A-Z0-9._/-]{2,30})/i);
   if(v&&/\d/.test(v[1])&&!/^\d+(?:V|W|HZ)$/i.test(v[1])){m=v[1].toUpperCase();source=i;break;}
  }
 }
 if(!m){
  const choices=[];
  for(const cue of items){
   if(!/^\s*(?:MODEL(?:L)?(?:\s*(?:NO\.?|NUMBER))?|MOD\.)\s*[:.#-]*\s*$/i.test(cue.text)||cue.score<.65)continue;
   for(const box of items){
    const v=box.text.trim();
    if(box===cue||box.score<.72||!/^[A-Z0-9][A-Z0-9._/() -]{1,30}$/i.test(v)||!/\d/.test(v)||/^\d+(?:V|W|HZ|MA|A)$/i.test(v)||/^\d{6,}$/.test(v)||/^(?:ITEM|PART|SERIAL|MODEL|INPUT|WARNING|CAUTION|MADE|TYPE)\b/i.test(v))continue;
    const rank=labelRelation(cue,box,{wide:true});
    if(rank!==null)choices.push({value:v.toUpperCase(),box,rank:rank+box.score*.4});
   }
  }
  choices.sort((a,b)=>b.rank-a.rank);
  if(choices[0]&&!choices.some(c=>canon(c.value)!==canon(choices[0].value)&&choices[0].rank-c.rank<.35)){
   m=choices[0].value;source=choices[0].box;
  }
 }
 if(!m){m=parse(text,rules).model;source=findBox(items,m)}
 return {brand:maker,brandBox:box,brandNote:evidence?.note,brandMethod:evidence?.method,brandRank:evidence?.rank??0,model:m,modelBox:source,modelExtra:extra};
};
function near(a,b){if(!a?.poly||!b?.poly)return false;const bb=p=>[Math.min(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[0])),Math.max(...p.map(v=>v[1]))];let A=bb(a.poly),B=bb(b.poly);let x=Math.max(0,Math.min(A[2],B[2])-Math.max(A[0],B[0])),y=Math.max(0,Math.min(A[3],B[3])-Math.max(A[1],B[1]));return x*y/Math.max(1,Math.min((A[2]-A[0])*(A[3]-A[1]),(B[2]-B[0])*(B[3]-B[1])))>.45}
function serialCandidate(items,w,h,brand,model,rules){
 const a=suggestPaddleArea(items,w,h),config=manufacturer(brand,rules);
 if(a){const box=findBox(items,a.token);if(box&&!(config?.serialExclusions??[]).some(r=>pattern(r.modelPattern).test(model)&&pattern(r.textPattern).test(box.text)))return {value:a.token,box,method:'serial label'};}
 // A model-scoped pattern is a tentative candidate, not manufacturer proof.
 for(const rule of config?.serialFallbacks??[]){
  if(!pattern(rule.modelPattern).test(model))continue;
  if(rule.captureGroup!==undefined){
   const candidates=[];
   for(const box of items){
    if(!Number.isFinite(box.score)||box.score<rule.minScore)continue;
    const re=new RegExp(rule.tokenPattern,'gi');
    for(const match of box.text.trim().matchAll(re)){const value=canon(match[rule.captureGroup]);if(value)candidates.push({value,box,method:rule.method});}
   }
   if(candidates.length===1)return candidates[0];
   if(candidates.length>1)return {ambiguous:true,box:candidates[0].box};
   continue;
  }
  const candidates=items.filter(i=>pattern(rule.tokenPattern).test(i.text.trim())&&i.score>=rule.minScore);
  if(candidates.length===1)return {value:canon(candidates[0].text),box:candidates[0],method:rule.method};
 }
 return null;
}

function sameSpotCandidate(items,ref){
 if(!ref)return null;
 const alternatives=items.filter(i=>near(i,ref.box)).map(i=>({box:i,value:serialToken(i.text),method:'same text box'})).filter(i=>i.value);
 return alternatives.sort((a,b)=>b.box.score-a.box.score)[0]??null;
}
function charConfidence(c){
 if(!c?.box?.chars?.length)return null;
 const raw=Array.from(c.box.text),chars=c.box.chars;
 let compact='',indexes=[];
 for(let i=0;i<raw.length;i++){const v=canon(raw[i]);for(const x of v){compact+=x;indexes.push(i)}}
 const at=compact.indexOf(canon(c.value));
 if(at<0)return null;
 return indexes.slice(at,at+canon(c.value).length).map(i=>chars[i]??null);
}
export function reconcile(a,b){
 if(!a&&!b)return {value:'',box:null,note:'No reliable serial-number candidate'};
 const c=a??b,other=a&&b?b:null,x=canon(c.value),y=other?canon(other.value):'',pa=charConfidence(c),pb=charConfidence(other);
 if(other&&!near(c.box,other.box)&&x!==y)return {value:'',box:c.box,otherBox:other.box,note:'Two different candidate locations; review detected text'};
 if(other&&x.length!==y.length&&x!==y)return {value:'',box:c.box,otherBox:other.box,note:'Different lengths in the two reads; review evidence'};
 let val='';
 for(let i=0;i<x.length;i++){
  if(other&&x[i]!==y[i])val+='_';
  else if((pa?.[i]??c.box.score)<.85&&(pb?.[i]??(other?.box.score??0))<.85)val+='_';
  else val+=x[i];
 }
 return {value:val,box:c.box,otherBox:other?.box,note:val.includes('_')?'Uncertain characters left blank (_).':other?'Both reads agree. Verify against the crop.':'One candidate found; verify against the crop.',method:c.method,first:x,second:y};
}
export function fields(expanded,standard,w,h,rules=brandRules){
 const a=identify(expanded,rules),b=identify(standard,rules);
 const brandChoice=a.brandRank>=b.brandRank?a:b;
 const brandConflict=a.brand&&b.brand&&canon(a.brand)!==canon(b.brand)&&Math.abs(a.brandRank-b.brandRank)<.6;
 const brand=brandConflict?'':brandChoice.brand||a.brand||b.brand;let selected=a.model?a:b;
 if(revisionExtension(brand,a.model,b.model,rules))selected=b;
 let model=selected.model;let modelNote=model?'Check the detected model.':'No reliable model found.';
 if(a.model&&b.model&&canon(a.model)!==canon(b.model)&&canon(a.model).length===canon(b.model).length){model=Array.from(canon(a.model)).map((x,i)=>x===canon(b.model)[i]?x:'_').join('');modelNote='Model reads disagree; uncertain characters left blank (_).'}
 let p=serialCandidate(expanded,w,h,brand,model,rules),q=serialCandidate(standard,w,h,brand,model,rules);
 const captureScoped=(manufacturer(brand,rules)?.serialFallbacks??[]).some(r=>r.captureGroup!==undefined&&pattern(r.modelPattern).test(model));
 if(!captureScoped){if(p&&!q)q=sameSpotCandidate(standard,p);if(q&&!p)p=sameSpotCandidate(expanded,q);}
 const serial=p?.ambiguous||q?.ambiguous?{value:'',box:(p?.ambiguous?p:q).box,note:'Multiple explicit serial-number candidates; review detected text'}:reconcile(p,q);
 return {brand:{value:brand,box:brandChoice.brandBox||a.brandBox||b.brandBox,note:brand?(brandChoice.brandNote??'Check the detected maker.'):brandConflict?'Make reads disagree; review the detected text.':'No reliable maker found.',method:brandChoice.brandMethod},model:{value:model,box:selected.modelBox,extra:selected.modelExtra,note:modelNote},serial};
}

// Explicit user choice: preserve the editable raw text verbatim (apart from surrounding whitespace).
// Replace just the requested field and retain the selected crop; no automatic confidence claim.
export function manualField(box,text){
 const value=String(text??'').trim();
 if(!value)return null;
 return {value,box,note:'Selected by you. Check the text against this crop.',method:'Manual selection'};
}
