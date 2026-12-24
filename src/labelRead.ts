// "Read the label with a photo": pure helpers (no DOM), unit tested.
// The photo is read by a small server function (Supabase Edge Function using a vision model).
// What it returns is only ever used to PREFILL the form; the person must check and confirm.
import type { ManualInput, Unit } from './sugar';

export interface ReaderConfig {
  url: string;
  key: string;
}

/** The reader is only offered when both build-time settings are present and look right. */
export function readerConfig(env: Record<string, unknown>): ReaderConfig | null {
  const base = String(env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!key || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) return null;
  return { url: `${base}/functions/v1/sugar-label`, key };
}

/** Fields the form can take from a label reading. */
export type ReadField = 'name' | 'sugar' | 'added' | 'unit' | 'serving' | 'pack';

export interface LabelReading {
  form: ManualInput;
  /** form fields that were filled by the reader (to highlight) */
  read: ReadField[];
  confidence: 'high' | 'medium' | 'low' | '';
  notes: string;
}

const num = (v: unknown, max: number): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 100) / 100 : null;
};

function confidenceWord(v: unknown): LabelReading['confidence'] {
  if (typeof v === 'number') return v >= 0.8 ? 'high' : v >= 0.5 ? 'medium' : 'low';
  const s = String(v ?? '').toLowerCase();
  return s === 'high' || s === 'medium' || s === 'low' ? s : '';
}

/**
 * Cleans the reader's answer into form values. Anything missing or impossible is left out,
 * so the person types it. Returns null when nothing useful was read.
 */
export function readingToForm(data: unknown): LabelReading | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const form: ManualInput = {};
  const read: ReadField[] = [];

  const u = String(d.unit ?? '').toLowerCase();
  const unit: Unit | null = u === 'ml' ? 'ml' : u === 'g' ? 'g' : null;
  if (unit) {
    form.unit = unit;
    read.push('unit');
  }

  const sugar = num(d.sugars_per_100, 100);
  if (sugar !== null) {
    form.sugar = String(sugar);
    read.push('sugar');
  }
  const added = num(d.added_sugars_per_100, 100);
  if (added !== null && (sugar === null || added <= sugar)) {
    form.added = String(added);
    read.push('added');
  }
  const pack = num(d.pack_size, 100000);
  if (pack !== null && pack > 0) {
    form.pack = String(pack);
    read.push('pack');
  }
  const serving = num(d.serving_size, 100000);
  if (serving !== null && serving > 0 && (pack === null || pack === 0 || serving <= pack)) {
    form.serving = String(serving);
    read.push('serving');
  }
  const name = typeof d.product_name === 'string' ? d.product_name.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
  if (name) {
    form.name = name;
    read.push('name');
  }

  // Only the unit is not enough to be useful.
  if (!read.some((f) => f !== 'unit')) return null;
  const notes = typeof d.notes === 'string' ? d.notes.trim().slice(0, 300) : '';
  return { form, read, confidence: confidenceWord(d.confidence), notes };
}

/** Largest image size we send, in bytes. */
export const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;

/** Size (in bytes) of the data behind a base64 string. */
export function base64Bytes(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

// ---------------------------------------------------------------------------
// "Use my own Groq key": calling Groq directly from the phone (OpenAI-compatible vision chat).
// Model checked on https://console.groq.com/docs/vision (Dec 2026). Llama 4 Scout was deprecated on 17 Jul 2026.

export const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

export const LABEL_PROMPT = `You read photos of food nutrition labels. Reply with ONLY a JSON object with these keys:
"sugars_per_100": number of grams of total sugars per 100 g or 100 ml, or null;
"added_sugars_per_100": grams of added sugars per 100 g or 100 ml, or null;
"unit": "g" for food or "ml" for drinks, or null;
"serving_size": serving size as a number in that unit, or null;
"pack_size": net weight or volume of the whole pack as a number in that unit, or null;
"product_name": the product name if visible, or null;
"confidence": "high", "medium" or "low";
"notes": a short note about anything unclear, or null.
If the label only gives values per serving, work out per 100 using the serving size, and say so in notes.
Never guess a number you cannot read: use null.`;

/** True when the text looks like a Groq API key. */
export function looksLikeGroqKey(key: string): boolean {
  return /^gsk_[A-Za-z0-9]{20,}$/.test(key.trim());
}

export function groqRequestBody(base64Jpeg: string) {
  return {
    model: GROQ_VISION_MODEL,
    temperature: 0,
    max_completion_tokens: 600,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: LABEL_PROMPT },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64Jpeg}` } },
        ],
      },
    ],
  };
}

/** Pulls the JSON reading out of a Groq chat answer (ignores any thinking text or code fences). */
export function parseGroqAnswer(data: unknown): unknown {
  const content = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return null;
  const text = content.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The app's reader (sugar-label gateway) wraps its answer:
//   { ok: true, data: { sugars_per_100, ... }, meta: { ai_generated, provider, model, cached, request_id } }
//   { ok: false, error: { code, message } }   (with a 4xx/5xx status)

export type GatewayAnswer = { ok: true; reading: unknown } | { ok: false; code: string };

export function unwrapGatewayAnswer(body: unknown): GatewayAnswer {
  if (!body || typeof body !== 'object') return { ok: false, code: 'bad_response' };
  const b = body as { ok?: unknown; data?: unknown; error?: { code?: unknown } };
  if (b.ok === true && b.data && typeof b.data === 'object') return { ok: true, reading: b.data };
  if (b.ok === false) return { ok: false, code: String(b.error?.code || 'error') };
  return { ok: false, code: 'bad_response' };
}

/** Which gateway failures mean "stop offering it": network errors, 404 and 5xx. 429 and other 4xx are not. */
export function gatewayDown(status: number | null): boolean {
  return status === null || status === 404 || status >= 500;
}
