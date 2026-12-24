import {warm,scan,warmupInfo} from './engine.js';
import {displayTime,timingLedger} from './timing.js';
import {rotatedRegion} from './orientation.js';
import {regionCanvas,mapRotatedItems,mergeRotatedBoxes,supplementFields} from './rotated-region.js';
import {fields,manualField} from './fields.js';
import {isLocalCropPreview} from './evidence-url.js';
import {serialCropRegion} from './paddle-area.js';
import {chooseCloseUp,closeCanvas,mapCloseItems,combineFields,replaceRegionBoxes} from './closeup.js';
const $=id=>document.getElementById(id);
const picker=$('photo'),status=$('status'),view=$('photoView'),wrap=$('imageWrap');
let seq=0, running=false, pending=null, photoLoaded=false;
function state(text){status.textContent=text}
function modelStatus(message,kind,label){const el=$('modelStatus');el.textContent=message;el.dataset.state=kind;el.setAttribute('aria-label',label);el.title=label}
function warmWithStatus(){
 const prior=warmupInfo().at(-1);if(prior&&prior.ready!==null&&!prior.failed)return warm();
 modelStatus('','warming','OCR model warming up');
 return warm().then(value=>{
  const last=warmupInfo().at(-1);const elapsed=(last.ms/1000).toFixed(2)+' s';modelStatus(elapsed,'ready','OCR model ready in '+elapsed);return value;
 },error=>{modelStatus('Retry needed','failed','OCR model could not load; retry when selecting a photo');throw error});
}
warmWithStatus().then(()=>{if(!photoLoaded)state('Choose a photo to scan automatically.')}).catch(()=>{if(!photoLoaded)state('OCR could not preload. Select a photo to retry.')});
function picture(box){
 const el=document.createElement('div');el.className='evidence';
 if(isLocalCropPreview(box?.preview)){let im=document.createElement('img');im.src=box.preview;im.alt='Detected text crop';el.append(im)}
 else{el.classList.add('empty');el.textContent='No matching crop'}
 return el;
}
function draw(img,items=[]){
 const scale=Math.min(1,1024/Math.max(img.width,img.height));view.width=Math.round(img.width*scale);view.height=Math.round(img.height*scale);let ctx=view.getContext('2d');ctx.drawImage(img,0,0,view.width,view.height);ctx.lineWidth=Math.max(1.5,view.width/480);ctx.strokeStyle='#28c2a0';for(const i of items){if(!i.poly?.length)continue;ctx.beginPath();for(let n=0;n<i.poly.length;n++){let [x,y]=i.poly[n];n?ctx.lineTo(x*scale,y*scale):ctx.moveTo(x*scale,y*scale)}ctx.closePath();ctx.stroke()}wrap.hidden=false;
}
function card(field,data){
 const el=document.createElement('div');el.className='field'+(!data.value||data.value.includes('_')?' uncertain':'');
 const label=document.createElement('label');label.htmlFor='field-'+field;label.textContent=field==='brand'?'Make':field==='model'?'Model':'Serial number';
 const input=document.createElement('input');input.id=label.htmlFor;input.value=data.value||'';input.autocomplete='off';input.spellcheck=false;input.autocapitalize='characters';input.placeholder='Enter from label';
 const note=document.createElement('small');note.textContent=data.note+(data.method?' · '+data.method:'');
 el.append(label);if(data.extra){const group=document.createElement('div');group.className='evidence-pair';group.append(picture(data.extra),picture(data.box));el.append(group)}else el.append(picture(data.box));el.append(input,note);
 if(data.first&&data.second&&data.first!==data.second){let n=document.createElement('small');n.textContent='Expanded: '+data.first+' | Standard: '+data.second;el.append(n)}
 input.addEventListener('input',()=>el.classList.toggle('uncertain',!input.value||input.value.includes('_')));
 return el;
}
const fieldNames={brand:'Make',model:'Model',serial:'Serial number'};
function assignBox(field,box,text){
 const replacement=manualField(box,text);
 if(!replacement)return false;
 const old=$('field-'+field)?.closest('.field');
 if(!old)return false;
 old.replaceWith(card(field,replacement));
 $('assignmentStatus').textContent=fieldNames[field]+' updated from selected text.';
 const target=$('field-'+field);
 target.focus({preventScroll:true});
 target.closest('.field').scrollIntoView({block:'center',behavior:'auto'});
 return true;
}
function show(result,items){
 const f=$('fields');f.replaceChildren(...['brand','model','serial'].map(k=>card(k,result[k])));
 const boxes=$('allBoxes');boxes.replaceChildren();$('assignmentStatus').textContent='';
 items.forEach((i,n)=>{
  const el=document.createElement('div');el.className='box';
  const label=document.createElement('label');label.htmlFor='raw-'+n;label.textContent='Box '+(n+1);
  const input=document.createElement('input');input.id=label.htmlFor;input.value=i.text;input.spellcheck=false;input.autocomplete='off';
  const note=document.createElement('small');note.textContent=Math.round(i.score*100)+'% model score'+(i.flipped?' · orientation corrected':'')+(i.closeUp?' · close-up':'')+(i.rotatedRegion?' · rotated-region detection':'')+(i.regional?' · regional orientation ('+i.orientationVotes+' votes)':'')+(i.unitClue?' · electrical-unit clue':'')+(i.angleRetry?' · '+i.angleRetry+' angle retries'+(i.fineAngle?' · '+i.fineAngle+'° selected':''):'');
  const pick=document.createElement('button');pick.type='button';pick.className='cropPick';pick.setAttribute('aria-label','Choose field for detected box '+(n+1));pick.setAttribute('aria-expanded','false');pick.setAttribute('aria-controls','assign-'+n);
  const hint=document.createElement('span');hint.textContent='Use this crop';
  pick.append(picture(i),hint);
  const choices=document.createElement('div');choices.className='assignChoices';choices.id='assign-'+n;choices.hidden=true;
  const caption=document.createElement('span');caption.textContent='Replace which field?';choices.append(caption);
  const closeChoice=()=>{choices.hidden=true;pick.setAttribute('aria-expanded','false')};
  pick.addEventListener('click',()=>{
   const open=choices.hidden;
   boxes.querySelectorAll('.assignChoices').forEach(c=>{c.hidden=true;});
   boxes.querySelectorAll('.cropPick').forEach(b=>b.setAttribute('aria-expanded','false'));
   choices.hidden=!open;pick.setAttribute('aria-expanded',String(open));
  });
  for(const field of Object.keys(fieldNames)){
   const button=document.createElement('button');button.type='button';button.textContent=fieldNames[field];
   button.setAttribute('aria-label','Use box '+(n+1)+' for '+fieldNames[field]);
   button.addEventListener('click',()=>{
    if(assignBox(field,i,input.value)){closeChoice();}
    else{input.focus();$('assignmentStatus').textContent='Enter text before assigning this box.';}
   });choices.append(button);
  }
  el.append(label,pick,input,note);
  if(i.ocrText){const raw=document.createElement('small');raw.textContent='Raw OCR: '+i.ocrText+' · O/o interpreted as zero in electrical rating';el.append(raw);}
  if(i.alternate){const other=document.createElement('small');other.textContent='Opposite read: '+(i.alternate.text||'(no text)')+' · '+Math.round(i.alternate.score*100)+'% model score';el.append(other);}
  el.append(choices);boxes.append(el);
 });
 $('boxCount').textContent='('+items.length+')';
 $('results').hidden=false;
}
async function decode(file){
 const im=await createImageBitmap(file);
 // Keep an owned canvas. The SDK may transfer and close its input bitmap.
 const s=Math.min(1,4096/Math.max(im.width,im.height));
 const c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
 c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();return c;
}
function showTiming(ledger,closeAttempted,allPasses,rotationAttempted){
 const total=ledger.total(),rows=ledger.rows,main=$('mainTimings'),details=$('timingDetails');
 const lookup=label=>rows.find(r=>r.label===label);
 const closeRows=rows.filter(r=>r.label.startsWith('Close-up'));
 const closeMs=closeRows.reduce((sum,r)=>sum+r.ms,0);
 const entries=[['Total',displayTime(total)],['Expanded',displayTime(lookup('Expanded full image').ms)],['Standard',lookup('Standard full image').failed?'Failed ('+displayTime(lookup('Standard full image').ms)+')':displayTime(lookup('Standard full image').ms)],['Close-up',closeAttempted?displayTime(closeMs):'Skipped']];
 if(rows.some(r=>r.label==='Serial retry preparation'))entries.push(['Serial retry',displayTime(rows.filter(r=>r.label.startsWith('Serial retry')).reduce((sum,r)=>sum+r.ms,0))]);
 if(rotationAttempted)entries.push(['Rotated region',displayTime(rows.filter(r=>r.label.startsWith('Rotated region')).reduce((sum,r)=>sum+r.ms,0))]);
 main.replaceChildren(...entries.map(([name,value])=>{const span=document.createElement('span');const strong=document.createElement('strong');strong.textContent=value;span.append(name+' ',strong);return span;}));main.hidden=false;
 $('timing').textContent=displayTime(total)+' total';
 const dl=document.createElement('dl');dl.className='timingList';
 for(const r of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=r.label;dd.textContent=displayTime(r.ms)+(r.failed?' (failed)':'');dl.append(dt,dd);}
 const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent='Total scan';dd.textContent=displayTime(total);dl.append(dt,dd);
 details.replaceChildren(dl);
 const warmups=warmupInfo(),latest=warmups.at(-1);
 if(latest){
  const heading=document.createElement('h4');heading.textContent='Model warmup (once per page)';
  const warmRows=document.createElement('dl');warmRows.className='timingList';
  const warmEntries=[...latest.rows.map(r=>[r.label,displayTime(r.ms)]),
   ['Ready from page navigation',displayTime(latest.ready??0)],
   ...(warmups.length>1?[['Failed warmup attempts',String(warmups.filter(r=>r.failed).length)]]:[]),
   ['Total successful warmup',displayTime(latest.ms)]];
  for(const [label,value] of warmEntries){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;warmRows.append(dt,dd)}
  details.append(heading,warmRows);
 }
 const all=allPasses.flat(),count=all.filter(i=>i.regional).length,unitCount=all.filter(i=>i.unitClue).length,retries=all.reduce((a,i)=>a+(i.angleRetry||0),0),ms=all.reduce((a,i)=>a+(i.angleMs||0),0);
 const note=document.createElement('p');note.className='small';note.textContent='Regional orientation corrections: '+count+' · Electrical-unit clues: '+unitCount+' · Fine-angle retries: '+retries+(retries?' ('+displayTime(ms)+', included in OCR pass timings)':'');details.append(note);
}
async function process(file,token){
 let img;
 const ledger=timingLedger();
 let closeAttempted=false,rotationAttempted=false,rotationUsed=false;const allPasses=[];
 try{
  photoLoaded=true;$('results').hidden=true;$('details').open=false;$('timingDisclosure').open=false;$('mainTimings').hidden=true;
  state('Loading your photo…');img=await ledger.measure('Image preparation',()=>decode(file));if(token!==seq)return;
  draw(img);state('Reading label and automatically straightening text…');
  await ledger.measure('Model wait after photo selection',()=>warmWithStatus());if(token!==seq)return;
  const wide=await ledger.measure('Expanded full image',()=>scan(img,1.8));if(token!==seq)return;allPasses.push(wide.items);
  draw(img,wide.items);state('Checking the text with standard-size boxes…');
  let normal;
  try{normal=await ledger.measure('Standard full image',()=>scan(img,1.4))}catch(e){normal={items:[]};console.warn('Second pass failed',e)}
  if(token!==seq)return;allPasses.push(normal.items);
  let result,boxes=wide.items,closeUsed=false;
  const region=await ledger.measure('Field extraction and label grouping',()=>{
   result=fields(wide.items,normal.items,wide.image.width,wide.image.height);
   return chooseCloseUp(wide.items,wide.image.width,wide.image.height,result);
  });
  if(region){
   closeAttempted=true;
   state('Enlarging the detected equipment label for a closer look…');
   const crop=await ledger.measure('Close-up preparation',()=>closeCanvas(img,region));
   if(crop){try{
     const zWide=await ledger.measure('Close-up expanded pass',async()=>mapCloseItems((await scan(crop.canvas,1.8)).items,crop));if(token!==seq)return;allPasses.push(zWide);
     const zNormal=await ledger.measure('Close-up standard pass',async()=>mapCloseItems((await scan(crop.canvas,1.4)).items,crop));if(token!==seq)return;allPasses.push(zNormal);
     if(zWide.length)await ledger.measure('Close-up merge',()=>{const zoom=fields(zWide,zNormal,wide.image.width,wide.image.height);result=combineFields(result,zoom,region,wide.image.width,wide.image.height);boxes=replaceRegionBoxes(wide.items,zWide,region,wide.image.width,wide.image.height);closeUsed=true;draw(img,boxes)});
    }catch(e){console.warn('Close-up pass unavailable',e)}}
  }
  const rotated=await ledger.measure('Regional rotation selection',()=>rotatedRegion(wide.items,img.width,img.height)||rotatedRegion(normal.items,img.width,img.height));
  if(rotated){
   rotationAttempted=true;
   state('Turning the sideways label region and detecting its text again…');
   try{
    const canvas=await ledger.measure('Rotated region preparation',()=>regionCanvas(img,rotated));
    const read=await ledger.measure('Rotated region detection and OCR',()=>scan(canvas,1.8));if(token!==seq)return;
    const mapped=mapRotatedItems(read.items,rotated);allPasses.push(mapped);
    if(mapped.length)await ledger.measure('Rotated region merge',()=>{
     const extra=fields(mapped,[],img.width,img.height);result=supplementFields(result,extra);
     boxes=mergeRotatedBoxes(boxes,mapped);rotationUsed=true;draw(img,boxes);
    });
   }catch(e){console.warn('Rotated region scan unavailable',e)}
  }
  if(!result.serial.value){
   const retry=await ledger.measure('Serial retry selection',()=>serialCropRegion([...wide.items,...normal.items,...boxes],img.width,img.height));
   if(retry){
    state('Looking more closely at the serial-number label…');
    try{
     const crop=await ledger.measure('Serial retry preparation',()=>closeCanvas(img,retry.rect));
     if(crop){
      const reg={left:0,top:0,width:crop.canvas.width,height:crop.canvas.height};
      const input=retry.vertical?regionCanvas(crop.canvas,reg):crop.canvas;
      const map=items=>mapCloseItems(retry.vertical?mapRotatedItems(items,reg):items,crop);
      const a=await ledger.measure('Serial retry expanded pass',async()=>map((await scan(input,1.8)).items));if(token!==seq)return;
      const b=await ledger.measure('Serial retry standard pass',async()=>map((await scan(input,1.4)).items));if(token!==seq)return;
      allPasses.push(a,b);
      await ledger.measure('Serial retry merge',()=>{
       const extra=fields(a,b,img.width,img.height);
       if(extra.serial.value){result={...result,serial:{...extra.serial,note:extra.serial.note+' · targeted serial-label retry'}};}
       boxes=mergeRotatedBoxes(boxes,a);draw(img,boxes);
      });
     }
    }catch(error){console.warn('Serial-label retry unavailable',error);}
   }
  }
  await ledger.measure('Render results',()=>show(result,boxes));showTiming(ledger,closeAttempted,allPasses,rotationAttempted);
  state(normal.items.length?(rotationUsed?'Scan complete, including rotated label detection. Review the fields.':closeUsed?'Scan complete, including the automatic close-up. Review the fields.':'Scan complete. Review the three fields.'):'First pass complete; no second-pass text available. Review the fields.');
  $('pickText').textContent='Choose or take another photo';
 }catch(e){if(token===seq)state('Could not read this photo. Choose it again or try a sharper image. '+(e.message??''));console.error(e)}
 finally{img?.close?.()}
}
picker.addEventListener('change',async()=>{
 const file=picker.files?.[0];if(!file)return;pending={file,token:++seq};picker.value='';if(running)return;
 running=true;try{while(pending){const p=pending;pending=null;await process(p.file,p.token)}}finally{running=false}
});
