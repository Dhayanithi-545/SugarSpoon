// Browser side of "Read the label with a photo": shrink the photo, send it, clean the answer.
// Two ways to read: the app's own reader (Supabase function, set at build time), or the person's
// own Groq key (kept on this phone only) calling Groq directly.
import { store } from './db';
import {
  GROQ_URL, MAX_IMAGE_BYTES, base64Bytes, gatewayDown, groqRequestBody, parseGroqAnswer, readerConfig, readingToForm,
  unwrapGatewayAnswer, type LabelReading,
} from './labelRead';

const gateway = readerConfig(import.meta.env as Record<string, unknown>);
export const hasGateway = !!gateway;

let gatewayBroken = false;
let ownKeyBroken = false;
let ownKey = '';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

// Load the saved key once at start.
store.getSetting<string>('groqKey', '').then((k) => {
  ownKey = k || '';
  notify();
});

export async function setOwnKey(key: string) {
  ownKey = key.trim();
  ownKeyBroken = false;
  await store.setSetting('groqKey', ownKey);
  notify();
}

export const getOwnKey = () => ownKey;

export function readerAvailable(): boolean {
  return (!!gateway && !gatewayBroken) || (!!ownKey && !ownKeyBroken);
}

export function onReaderChange(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Resizes and compresses a photo to a JPEG of at most 1.5 MB. Returns plain base64. */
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
  | { ok: false; reason: 'unreadable' | 'failed' | 'offline' | 'badkey' | 'busy' };

export const readProblemText = {
  unreadable: "We couldn't find the sugar numbers in that photo. Try a sharp, close photo of the nutrition table, or type them.",
  failed: "Sorry, reading the photo didn't work. Please type the numbers from the label.",
  offline: "You're offline. Please type the numbers from the label.",
  badkey: "Groq didn't accept your key. Check it in About, or type the numbers from the label.",
  busy: 'Too many label reads right now, try again in a minute.',
};

class HttpError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      referrerPolicy: 'no-referrer',
    });
    if (!res.ok) throw new HttpError(res.status);
    return await res.json();
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(0); // network error, timeout or unreadable body
  } finally {
    clearTimeout(timer);
  }
}

/** Sends the photo to a reader. Never throws. */
export async function readLabelPhoto(file: Blob): Promise<ReadResult> {
  if (!readerAvailable()) return { ok: false, reason: 'failed' };
  if (navigator.onLine === false) return { ok: false, reason: 'offline' };
  let image: string;
  try {
    image = await compressPhoto(file);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }

  if (gateway && !gatewayBroken) {
    try {
      const body = await postJson(
        gateway.url,
        { apikey: gateway.key, Authorization: `Bearer ${gateway.key}` },
        { image: `data:image/jpeg;base64,${image}` },
      );
      const answer = unwrapGatewayAnswer(body);
      if (!answer.ok) return { ok: false, reason: answer.code === 'rate_limited' ? 'busy' : 'failed' };
      const reading = readingToForm(answer.reading);
      return reading ? { ok: true, reading } : { ok: false, reason: 'unreadable' };
    } catch (e) {
      const status = e instanceof HttpError && e.status > 0 ? e.status : null;
      if (status === 429) return { ok: false, reason: 'busy' };
      if (!gatewayDown(status)) return { ok: false, reason: 'failed' };
      // A real outage: stop offering the app's reader for this visit.
      gatewayBroken = true;
      notify();
      if (!ownKey || ownKeyBroken) return { ok: false, reason: 'failed' };
      // fall through to the person's own key
    }
  }

  try {
    const data = await postJson(GROQ_URL, { Authorization: `Bearer ${ownKey}` }, groqRequestBody(image));
    const reading = readingToForm(parseGroqAnswer(data));
    return reading ? { ok: true, reading } : { ok: false, reason: 'unreadable' };
  } catch (e) {
    ownKeyBroken = true;
    notify();
    return { ok: false, reason: e instanceof HttpError && (e.status === 401 || e.status === 403) ? 'badkey' : 'failed' };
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
