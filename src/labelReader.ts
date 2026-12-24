// Browser side of "Read the label with a photo": shrink the photo, send it, clean the answer.
import { MAX_IMAGE_BYTES, base64Bytes, readerConfig, readingToForm, type LabelReading } from './labelRead';

const config = readerConfig(import.meta.env as Record<string, unknown>);

// If the reader fails once, stop offering it for this visit.
let broken = false;
const listeners = new Set<() => void>();

export function readerAvailable(): boolean {
  return !!config && !broken;
}

export function onReaderChange(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

function markBroken() {
  broken = true;
  listeners.forEach((fn) => fn());
}

/** Resizes and compresses a photo to a JPEG (or WebP) of at most 1.5 MB. Returns plain base64. */
export async function compressPhoto(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    let longest = 1600;
    for (let attempt = 0; attempt < 6; attempt++) {
      const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.7, 0.55]) {
        const url = canvas.toDataURL('image/jpeg', quality);
        const b64 = url.slice(url.indexOf(',') + 1);
        if (base64Bytes(b64) <= MAX_IMAGE_BYTES) return b64;
      }
      longest = Math.round(longest * 0.75);
    }
    throw new Error('too big');
  } finally {
    bitmap.close?.();
  }
}

export type ReadResult =
  | { ok: true; reading: LabelReading }
  | { ok: false; reason: 'unreadable' | 'failed' | 'offline' };

export const readProblemText = {
  unreadable: "We couldn't find the sugar numbers in that photo. Try a sharp, close photo of the nutrition table, or type them.",
  failed: "Sorry, reading the photo didn't work. Please type the numbers from the label.",
  offline: "You're offline. Please type the numbers from the label.",
};

/** Sends the photo to the reader. Never throws. */
export async function readLabelPhoto(file: Blob): Promise<ReadResult> {
  if (!config) return { ok: false, reason: 'failed' };
  if (navigator.onLine === false) return { ok: false, reason: 'offline' };
  let image: string;
  try {
    image = await compressPhoto(file);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: config.key, Authorization: `Bearer ${config.key}` },
      body: JSON.stringify({ image }),
      signal: ctrl.signal,
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const reading = readingToForm(await res.json());
    return reading ? { ok: true, reading } : { ok: false, reason: 'unreadable' };
  } catch {
    markBroken();
    return { ok: false, reason: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

// A reading made on another screen (the "not found" panel), picked up by the form.
let pending: LabelReading | null = null;
export const setPendingReading = (r: LabelReading) => void (pending = r);
export function takePendingReading(): LabelReading | null {
  const r = pending;
  pending = null;
  return r;
}
