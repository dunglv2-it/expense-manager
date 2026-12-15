// Copy Tesseract worker, WASM core and Vietnamese language data into public/
// so OCR runs fully on-device with no third-party CDN.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const out = 'public/tesseract';
mkdirSync(out, { recursive: true });
const copy = (from, to) => { if (!existsSync(to)) cpSync(from, to); };
copy('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`);
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-lstm.js', 'tesseract-core-simd-lstm.js',
  'tesseract-core-lstm.wasm', 'tesseract-core-simd-lstm.wasm'])
  copy(`node_modules/tesseract.js-core/${f}`, `${out}/${f}`);
copy('node_modules/@tesseract.js-data/vie/4.0.0/vie.traineddata.gz', `${out}/vie.traineddata.gz`);
console.log('OCR assets ready in', out);
