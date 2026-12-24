// Barcode reading: the phone's built-in scanner when it has one, otherwise the ZXing fallback.
import { checkBarcode } from './sugar';

export interface Detector {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

interface NativeDetectorClass {
  new (opts: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
}

let detector: Promise<Detector> | null = null;

async function makeDetector(): Promise<Detector> {
  const Native = (window as unknown as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (Native) {
    try {
      const formats = await Native.getSupportedFormats();
      if (formats.includes('ean_13')) return new Native({ formats: FORMATS.filter((f) => formats.includes(f)) });
    } catch {
      // fall through to the fallback reader
    }
  }
  const { BarcodeDetector } = await import('./zxing');
  return new BarcodeDetector({ formats: FORMATS as never }) as unknown as Detector;
}

export function getDetector(): Promise<Detector> {
  if (!detector) {
    detector = makeDetector().catch((e) => {
      detector = null;
      throw e;
    });
  }
  return detector;
}

/** Picks the first found code that is a real product barcode. */
export function pickCode(found: Array<{ rawValue: string }>): string | null {
  for (const f of found) {
    let raw = String(f.rawValue || '').trim();
    // UPC-E is printed short; Open Food Facts knows most products by their 13-digit form.
    if (/^\d{12}$/.test(raw)) raw = `0${raw}`;
    const c = checkBarcode(raw);
    if (c.ok) return c.code;
  }
  return null;
}

/** Reads a barcode from a photo the user picked. */
export async function scanPhoto(file: File): Promise<string | null> {
  const det = await getDetector();
  const bitmap = await createImageBitmap(file);
  try {
    return pickCode(await det.detect(bitmap));
  } finally {
    bitmap.close?.();
  }
}

export function buzz(ms = 40) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // vibration not allowed; ignore
  }
}
