import {brandRules,manufacturer,pattern} from './brand-rules.js';
import {identifyBrand} from './brand-evidence.js';
const word='[A-Z0-9][A-Z0-9._/-]{1,31}';
export function parse(text,rules=brandRules) {
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 const brand=identifyBrand(lines.map(text=>({text,score:1})),rules)?.name||'';
 const config=manufacturer(brand,rules);
 const token=(re,validate)=>{for(let i=0;i<lines.length;i++){
   const m=lines[i].match(re);if(!m)continue;
   const tail=lines[i].slice(m.index+m[0].length).trim();
   const str=tail||lines[i+1]||'';const v=str.match(new RegExp('^'+word,'i'))?.[0];
   if(v&&validate(v))return v.toUpperCase();
 }return '';};
 const special=config?.legacyModel;
 const model=(special&&pattern(special.pattern).test(text)?special.value:'')||token(/\b(?:MODEL(?:L)?(?:\s*(?:NO\.?|NUMBER))?|MOD\.)\s*[:#.-]?\s*/i,v=>/\d/.test(v)&&!/^\d+(?:V|W|HZ)$/i.test(v))
 ||(text.match(pattern(rules.fallbackModel.pattern))?.[0]||'').toUpperCase().replace(pattern(rules.fallbackModel.stripPrefixPattern),'');
 const legacy=config?.legacySerial||(pattern(rules.legacySerial.anchorPattern).test(text)?rules.legacySerial:null);
 const specialSerial=legacy?text.match(pattern(legacy.cuePattern)):null;
 const serial=specialSerial?(specialSerial[1]+specialSerial[2].replace(new RegExp(legacy.uncertainPattern,'gi'),'_')).toUpperCase():token(/\b(?:S\s*\/\s*N|SERIAL(?:\s*(?:NO\.?|NUMBER))?|SER\s*\.?\s*NO\.?)\s*[:#.-]?\s*/i,v=>v.length>=5&&/\d/.test(v)&&!/^\d+(?:V|W|HZ)$/i.test(v));
 return {brand,model,serial};
}
