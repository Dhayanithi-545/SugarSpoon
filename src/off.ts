// Talking to Open Food Facts (read only, no key). https://openfoodfacts.github.io/openfoodfacts-server/api/
import { normalizeProduct, type OffProduct, type Product } from './sugar';
import { store } from './db';

const HEADERS = { 'X-User-Agent': 'SugarSpoons/1.0 (https://github.com/Dhayanithi-545/SugarSpoon)' };
const FIELDS = [
  'code', 'product_name', 'brands', 'quantity', 'product_quantity', 'product_quantity_unit', 'serving_size',
  'serving_quantity', 'nutrition_data_per', 'nutriments', 'image_front_small_url', 'image_front_url',
  'nutriscore_grade', 'nova_group',
].join(',');

export const offProductPage = (code: string) => `https://world.openfoodfacts.org/product/${encodeURIComponent(code)}`;
export const offAddPage = (code: string) =>
  `https://world.openfoodfacts.org/cgi/product.pl?type=search_or_add&action=process&code=${encodeURIComponent(code)}`;

export type OffProblem = 'offline' | 'busy' | 'timeout' | 'error';

export class OffError extends Error {
  constructor(public kind: OffProblem) {
    super(kind);
  }
}

export const problemText: Record<OffProblem, string> = {
  offline: "You're offline. Connect to the internet to look up new products.",
  busy: 'Open Food Facts is busy right now. Please wait a minute and try again.',
  timeout: 'Open Food Facts is taking too long to answer. Please try again.',
  error: "We couldn't reach Open Food Facts. Please try again.",
};

async function getJson(url: string, timeoutMs = 10000): Promise<unknown> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new OffError('offline');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { headers: HEADERS, signal: ctrl.signal, referrerPolicy: 'no-referrer' });
  } catch (e) {
    if (ctrl.signal.aborted) throw new OffError('timeout');
    throw new OffError(navigator.onLine === false ? 'offline' : 'error');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429 || res.status === 503) throw new OffError('busy');
  if (res.status === 404) {
    // The v2 product API answers 404 with { status: 0 } for unknown barcodes.
    try {
      return await res.json();
    } catch {
      return { status: 0 };
    }
  }
  if (!res.ok) throw new OffError('error');
  try {
    return await res.json();
  } catch {
    throw new OffError('error');
  }
}

export async function fetchProduct(code: string): Promise<Product | null> {
  const data = (await getJson(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${FIELDS}`,
  )) as { status?: number; product?: OffProduct };
  if (data?.status !== 1 || !data.product) return null;
  const p = normalizeProduct({ ...data.product, code: data.product.code || code });
  return p;
}

export interface SearchHit {
  code: string;
  name: string;
  brand: string;
  quantity: string;
}

/** Search gives brand tags like "xx:parle"; show them as "Parle". */
export function cleanBrand(raw: string): string {
  const b = raw.trim().replace(/^[a-z]{2}:/i, '').replace(/-/g, ' ').trim();
  return b ? b[0].toUpperCase() + b.slice(1) : '';
}

export async function searchProducts(q: string): Promise<SearchHit[]> {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=20&fields=code,product_name,brands,quantity`;
  const data = (await getJson(url)) as { hits?: Array<Record<string, unknown>> };
  return (data?.hits || [])
    .filter((h) => typeof h.code === 'string' && h.code)
    .map((h) => ({
      code: String(h.code),
      name: String(h.product_name || '').trim() || 'Unnamed product',
      brand: cleanBrand((Array.isArray(h.brands) ? h.brands.join(',') : String(h.brands || '')).split(',')[0]),
      quantity: String(h.quantity || ''),
    }));
}

// ---------------------------------------------------------------------------
// Looking up a product: our saved copy first, then Open Food Facts.

export type Lookup =
  | { kind: 'product'; product: Product; staleFrom?: number }
  | { kind: 'notfound'; code: string }
  | { kind: 'problem'; code: string; problem: OffProblem };

const FRESH_MS = 7 * 24 * 60 * 60 * 1000;

export async function lookup(id: string): Promise<Lookup> {
  if (id.startsWith('m-')) {
    const mine = await store.getMine(id);
    return mine ? { kind: 'product', product: mine } : { kind: 'notfound', code: '' };
  }
  const cached = await store.getCached(id);
  if (cached && Date.now() - cached.savedAt < FRESH_MS) return { kind: 'product', product: cached.product };
  try {
    const product = await fetchProduct(id);
    if (product) {
      await store.putCached(product);
      return { kind: 'product', product };
    }
    const mine = await store.getMineByCode(id);
    return mine ? { kind: 'product', product: mine } : { kind: 'notfound', code: id };
  } catch (e) {
    const problem: OffProblem = e instanceof OffError ? e.kind : 'error';
    if (cached) return { kind: 'product', product: cached.product, staleFrom: cached.savedAt };
    const mine = await store.getMineByCode(id);
    if (mine) return { kind: 'product', product: mine };
    return { kind: 'problem', code: id, problem };
  }
}
