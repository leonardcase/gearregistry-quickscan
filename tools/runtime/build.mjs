import {build} from 'esbuild';
import {resolve} from 'node:path';
const upstream=resolve(process.argv[2]);
const dest=resolve(process.argv[3]);
await build({
  entryPoints:[resolve(upstream,'paddleocr-js/packages/core/src/index.ts')],
  outfile:resolve(dest,'quickscan-sdk.mjs'),
  bundle:true,format:'esm',platform:'browser',target:'es2022',
  minify:true,legalComments:'linked',external:['./ort.wasm.bundle.min.mjs','fs','path'],
  define:{__ORT_WASM_CDN_PREFIX__:JSON.stringify('')},
  // The actual adapter always uses the main-thread CPU WASM path.
  logLevel:'info'
});
