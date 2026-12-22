"""Quick Scan changes to browser PaddleOCR.js 0.4.2:
retain CTC character scores, check opposite orientation for uncertain/vertical boxes,
and return the actual rectified recognition image. SDK remains Apache-2.0.
"""
from pathlib import Path
p=Path('dist/paddle/index-AqiXVqzE.js')
s=p.read_text()
def patch(a,b):
 global s
 assert s.count(a)==1,(s.count(a),a[:80])
 s=s.replace(a,b)
patch('return d.sort((e,t)=>e.inputIndex-t.inputIndex),d.map(({text:e,score:t})=>({text:e,score:t}))','return d.sort((e,t)=>e.inputIndex-t.inputIndex),d.map(({text:e,score:t,chars:n})=>({text:e,score:t,chars:n}))')
patch('return{text:o,score:c}}function sd(e,t)','return{text:o,score:c,chars:s}}function sd(e,t)')
patch('let e=o.length?await i.predict(n,o):[],t=[];for(let n=0;n<e.length;n+=1){let i=e[n];i.text&&i.score>=l.pipeline.scoreThresh&&t.push({poly:r[n].poly,text:i.text,score:i.score})}s.push(t)', Path('tools/orientation-pipeline.js.txt').read_text().strip())
s='import {regionalOverrides,chooseFineRead,needsElectricalReverse,electricalOverrides,electricalUnit,normalizeElectricalRating} from "../orientation.js";\n'+s
p.write_text(s)
