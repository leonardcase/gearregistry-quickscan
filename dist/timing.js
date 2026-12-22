// Wall-clock milliseconds, measured on the device performing the scan.
export const displayTime=ms=>ms<1000?Math.round(ms)+' ms':(ms/1000).toFixed(2)+' s';
export function timingLedger(clock=()=>performance.now()){
 const start=clock(),rows=[];
 return {rows,async measure(label,fn){
  const before=clock();let failed=false;
  try{return await fn()}catch(e){failed=true;throw e}
  finally{rows.push({label,ms:Math.max(0,clock()-before),failed})}
 },total:()=>Math.max(0,clock()-start)};
}

// One successful warmup per page, with failed attempts available for diagnostics.
// Concurrent scans share the in-flight promise; warmup never enters scan totals.
export function createWarmup(load,clock=()=>performance.now()){
 let promise=null,attempts=[];
 function warm(){
  if(promise)return promise;
  const started=clock(),ledger=timingLedger(clock);
  const attempt={started,ready:null,failed:false,ledger};
  attempts.push(attempt);
  promise=Promise.resolve().then(()=>load(ledger)).then(value=>{
   attempt.ready=clock();return value;
  },error=>{attempt.ready=clock();attempt.failed=true;promise=null;throw error});
  return promise;
 }
 function info(){
  return attempts.map(a=>({started:a.started,ready:a.ready,failed:a.failed,
   ms:Math.max(0,(a.ready??clock())-a.started),rows:a.ledger.rows.map(r=>({...r}))}));
 }
 return {warm,info};
}
