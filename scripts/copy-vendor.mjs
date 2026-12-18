// Copies runtime files that must be served from our own origin (cross-origin isolation blocks
// some CDN script loads) into public/vendor/. Runs before dev and build.
import { cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const out = new URL('../public/vendor/tesseract/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const tjs = dirname(require.resolve('tesseract.js/package.json'));
const core = dirname(require.resolve('tesseract.js-core/package.json'));
cpSync(join(tjs, 'dist/worker.min.js'), join(out, 'worker.min.js'));
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']) {
  cpSync(join(core, f), join(out, f));
}
console.log('vendor: copied tesseract.js worker + LSTM cores');

// MediaPipe Tasks (vision) WebAssembly runtime, also served from our own origin.
const mp = dirname(require.resolve('@mediapipe/tasks-vision/vision_wasm_internal.js'));
const mpOut = new URL('../public/vendor/mediapipe/', import.meta.url).pathname;
mkdirSync(mpOut, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) cpSync(join(mp, f), join(mpOut, f));
console.log('vendor: copied MediaPipe vision wasm');
