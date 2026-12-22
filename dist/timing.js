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
