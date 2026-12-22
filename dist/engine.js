const asset=f=>new URL('./paddle/'+f,import.meta.url).href;
let reader,init;
export function warm(){
 if(reader)return Promise.resolve(reader);
 return init??=(async()=>{
  await import('./paddle/index-AqiXVqzE.js');
  reader=await window.PaddleOCR.create({worker:false,textDetectionModelName:'PP-OCRv6_tiny_det',textDetectionModelAsset:{url:asset('official_det.tar')},textRecognitionModelName:'PP-OCRv6_tiny_rec',textRecognitionModelAsset:{url:asset('official_rec.tar')},ortOptions:{backend:'wasm',numThreads:1,wasmPaths:asset('')}});
  return reader;
 })().catch(e=>{init=null;throw e});
}
export async function scan(image,ratio){
 const engine=await warm();
 const [res]=await engine.predict(image,{textRecScoreThresh:.3,textDetUnclipRatio:ratio,textDetLimitType:'max',textDetLimitSideLen:1280,textDetMaxSideLimit:1280});
 return res;
}
