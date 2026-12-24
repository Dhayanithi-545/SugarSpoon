// Fallback barcode reader (ZXing compiled to WebAssembly, MIT). Loaded only on phones without
// a built-in barcode scanner (mainly iPhones). The .wasm file is served from this site, not a CDN.
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
  },
});

export { BarcodeDetector };
