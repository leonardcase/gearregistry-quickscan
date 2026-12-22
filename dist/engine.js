import {createWarmup} from './timing.js';
const asset=f=>new URL('./paddle/'+f,import.meta.url).href;
const {warm,info:warmupInfo}=createWarmup(async ledger=>{
 const {PaddleOCR}=await ledger.measure('OCR SDK loading',()=>import('./paddle/quickscan-sdk.mjs'));
 return ledger.measure('Model and WASM initialization (including downloads)',()=>PaddleOCR.create({worker:false,textDetectionModelName:'PP-OCRv6_tiny_det',textDetectionModelAsset:{url:asset('official_det.tar')},textRecognitionModelName:'PP-OCRv6_tiny_rec',textRecognitionModelAsset:{url:asset('official_rec.tar')},ortOptions:{backend:'wasm',numThreads:1,wasmPaths:asset('')}}));
});
export {warm,warmupInfo};
export async function scan(image,ratio){
 const engine=await warm();
 const [res]=await engine.predict(image,{textRecScoreThresh:.3,textDetUnclipRatio:ratio,textDetLimitType:'max',textDetLimitSideLen:1280,textDetMaxSideLimit:1280});
 return res;
}
