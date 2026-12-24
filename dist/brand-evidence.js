import {pattern} from './brand-rules.js';
import {labelRelation} from './label-geometry.js';
const norm=s=>String(s??'').normalize('NFKC').toUpperCase().replace(/[‐‑–—]/g,'-').replace(/[^A-Z0-9&]+/g,' ').trim();
const exact=(text,name)=>(' '+norm(text)+' ').includes(' '+norm(name)+' ');
const common=new Set(['ART','BOSS','MARK','ROSS','VOX','ETC','GLP','ZOOM','SHARP','CROWN','RODE','MARTIN','ORANGE','PRELUDE']);
const confusions=['QAO0','IL1','O0','S5','B8','Z2','G6'];
function nearWord(word,target){
 const a=norm(word),b=norm(target);if(a.length<5||a.length!==b.length||a.includes(' ')||b.includes(' '))return false;
 let miss=0;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i]){if(!confusions.some(group=>group.includes(a[i])&&group.includes(b[i])))return false;miss++;}
 return miss===1;
}
export function identifyBrand(items,rules){
 const list=items.filter(i=>i.text&&i.score>=.55),text=list.map(i=>i.text).join('\n');
 const candidates=[];
 for(const entry of rules.catalog??[]){
  const names=[entry.name,...(entry.aliases??[])];
  for(const box of list){
   for(const name of names){
    const n=norm(name),t=norm(box.text);
    if(!n||!exact(t,n))continue;
    if(common.has(n)&&t!==n&&!/\b(?:MANUFACTURER|MADE BY|BRAND|PRODUCT OF)\b/.test(t))continue;
    // Prefer canonical, exact, isolated, readable text over inferred evidence.
    candidates.push({name:entry.name,box,rank:8+(t===n?2:0)+Math.min(1.6,n.length/10)+(name===entry.name ? .2 : 0)+box.score*.3,note:'Brand text detected.'});
   }
  }
 }
 // Compatibility: supplied older rules with literal regex aliases still work.
 for(const rule of [...rules.manufacturers,...rules.fallbackAliases]){
  if(rule.aliasPattern){const box=list.find(x=>pattern(rule.aliasPattern).test(x.text));if(box)candidates.push({name:rule.name,box,rank:8+box.score*.3,note:'Brand alias detected.'});}
  if(!rule.inferredPattern||!pattern(rule.inferredPattern).test(text))continue;
  const evidence=list.find(x=>pattern(rule.inferredPattern).test(x.text));
  const logo=list.filter(x=>nearWord(x.text,rule.name)).sort((a,b)=>b.score-a.score)[0];
  if(logo)candidates.push({name:rule.name,box:logo,rank:9.5+logo.score*.2,note:'Brand suggested by similar logo text and matching model; verify against crop.',method:'Corroborated OCR alternative'});
  else candidates.push({name:rule.name,box:evidence,rank:5,note:'Make inferred from model; no direct name match.',method:'Model inference'});
 }
 // Generic cues work even for names absent from the entire catalog.
 for(const box of list){
  const phrase=box.text.match(/^(?:MANUFACTURER|MFR\.?|BRAND|MADE BY|PRODUCT OF)\s*[:#-]?\s+([A-Z][A-Z0-9 .&'-]{2,40})$/i);
  if(phrase&&box.score>=.83)candidates.push({name:phrase[1].trim(),box,rank:7+box.score,note:'Manufacturer label; verify name.'});
  if(/^(?:MANUFACTURER|MFR\.?|BRAND|MADE BY|PRODUCT OF)\s*[:#-]*$/i.test(box.text)){
   const values=list.filter(i=>i!==box&&i.score>=.86&&/^[A-Z][A-Z0-9 &.'-]{2,35}$/i.test(i.text.trim())&&!/^(?:WARNING|CAUTION|MODEL|SERIAL|MADE|INPUT|VOLTAGE|PART|ITEM|ORIGIN)\b/i.test(i.text));
   const related=values.map(i=>({i,rank:labelRelation(box,i,{wide:true})})).filter(x=>x.rank!==null).sort((a,b)=>b.rank-a.rank);
   if(related[0]&&(!related[1]||related[0].rank-related[1].rank>=.45))candidates.push({name:related[0].i.text.trim(),box:related[0].i,rank:8.1,note:'Manufacturer label; verify name.'});
  }
  const corp=box.text.match(/^([A-Z][A-Z0-9& .'-]{2,30}?)\s+(?:WORLDWIDE HEADQUARTERS|HEADQUARTERS|CORPORATION|INC\.|LTD\.)\s*$/i);
  if(corp&&box.score>=.87){
   const raw=corp[1].trim(),key=norm(raw);
   const logo=list.find(i=>i!==box&&norm(i.text).startsWith(key)&&norm(i.text).length<=key.length+5&&i.score>=.75);
   if(logo)candidates.push({name:raw,box:logo,rank:7.8,note:'Manufacturer name corroborated by company text; verify name.'});
  }
 }
 candidates.sort((a,b)=>b.rank-a.rank);
 const winner=candidates[0];if(!winner)return null;
 // Close competing names leave the decision to the user. A more specific
 // standalone brand or canonical full phrase wins over its shorter family.
 if(candidates.some(c=>c.name!==winner.name&&winner.rank-c.rank<.14&&!norm(winner.name).includes(norm(c.name))))return null;
 return winner;
}
