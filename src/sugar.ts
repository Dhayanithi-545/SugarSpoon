// Sugar Spoons: sugar maths and data cleaning.
// Pure functions only (no DOM, no storage) so they can be unit tested with Vitest.

export type Unit = 'g' | 'ml';

/** Raw product as Open Food Facts sends it (only the fields we ask for). */
export interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string | string[];
  quantity?: string;
  product_quantity?: number | string;
  product_quantity_unit?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  nutrition_data_per?: string;
  nutriments?: Record<string, number | string | undefined>;
  image_front_small_url?: string;
  image_front_url?: string;
  nutriscore_grade?: string;
  nova_group?: number | string;
}

/** The clean product shape the app uses. Missing numbers are null, never guessed. */
export interface Product {
  id: string;
  code: string;
  name: string;
  brand: string;
  quantityText: string;
  unit: Unit;
  servingQty: number | null;
  servingText: string;
  packQty: number | null;
  prepared: boolean;
  image: string;
  nutriscore: string;
  nova: number | null;
  source: 'off' | 'mine';
  savedAt?: string;
  input?: ManualValue;
  per100: number | null;
  added100: number | null;
  servingSugar: number | null;
  packSugar: number | null;
  addedServing: number | null;
  addedPack: number | null;
  badData: boolean;
}

export interface ManualValue {
  name: string;
  code: string;
  unit: Unit;
  sugar: number;
  added: number | null;
  serving: number | null;
  pack: number | null;
}

export type ManualField = 'name' | 'code' | 'sugar' | 'added' | 'unit' | 'serving' | 'pack';
export type ManualInput = Partial<Record<ManualField, string>>;
export type ManualErrors = Partial<Record<ManualField, string>>;

/** Grams of sugar in one spoon. A level teaspoon is about 4.2 g; labels and the NHS use 4 g. */
export const SPOON_G = 4;

/** WHO 2015: ideally under about 25 g (6 teaspoons) of free sugars a day. */
export const WHO_SPOONS = 6;

const toNum = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const positive = (v: unknown): number | null => {
  const n = toNum(v);
  return n !== null && n > 0 ? n : null;
};

const round = (n: number, places = 2): number => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

// ---------------------------------------------------------------------------
// Barcodes

/** GS1 mod-10 check digit for the digits before the last one. */
export function gs1CheckDigit(body: string): number {
  let sum = 0;
  // Weights 3,1,3,1... starting from the right-most digit of the body.
  for (let i = body.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) {
    sum += Number(body[i]) * w;
  }
  return (10 - (sum % 10)) % 10;
}

export type BarcodeCheck = { ok: true; code: string } | { ok: false; reason: string };

/**
 * Checks a typed barcode. Accepts 8, 12, 13 or 14 digits with a valid GS1 check digit.
 * Spaces and dashes are ignored.
 */
export function checkBarcode(input: unknown): BarcodeCheck {
  const code = String(input ?? '').replace(/[\s-]/g, '');
  if (code === '') return { ok: false, reason: 'Please type the numbers under the barcode.' };
  if (!/^\d+$/.test(code)) return { ok: false, reason: 'A barcode has only numbers.' };
  if (![8, 12, 13, 14].includes(code.length)) {
    return {
      ok: false,
      reason: `That has ${code.length} digits. Barcodes on packs usually have 13 (sometimes 8 or 12). Please check the number.`,
    };
  }
  const want = gs1CheckDigit(code.slice(0, -1));
  if (want !== Number(code[code.length - 1])) {
    return { ok: false, reason: "That number doesn't look like a real barcode. One digit may be wrong. Please check it." };
  }
  return { ok: true, code };
}

/** True when the text is only digits (with optional spaces/dashes), i.e. the user typed a barcode. */
export function looksLikeNumber(input: unknown): boolean {
  const s = String(input ?? '').trim();
  return /^[\d\s-]+$/.test(s) && /\d/.test(s);
}

// ---------------------------------------------------------------------------
// Pack and serving sizes

const UNIT_FACTORS: Record<string, [number, Unit]> = {
  kg: [1000, 'g'], g: [1, 'g'], gm: [1, 'g'], gms: [1, 'g'], gr: [1, 'g'], gram: [1, 'g'], grams: [1, 'g'],
  mg: [0.001, 'g'],
  l: [1000, 'ml'], lt: [1000, 'ml'], ltr: [1000, 'ml'], ltrs: [1000, 'ml'], litre: [1000, 'ml'], litres: [1000, 'ml'],
  liter: [1000, 'ml'], liters: [1000, 'ml'], ml: [1, 'ml'], cl: [10, 'ml'], dl: [100, 'ml'],
};

const QTY_RE = /(?:(\d+(?:\.\d+)?)\s*[x×*]\s*)?(\d+(?:\.\d+)?)\s*(kg|mg|grams?|gms?|gr|g|ml|cl|dl|litres?|liters?|ltrs?|lt|l)(?![a-z])/;

/**
 * Reads free-text sizes like "45gm", "150ml", "1 L", "6 x 200 ml", "200 g (4x50g)".
 * Returns null when it can't tell.
 */
export function parseQuantity(text: unknown): { amount: number; unit: Unit } | null {
  if (text === null || text === undefined) return null;
  const s = String(text).toLowerCase().replace(/(\d),(\d)/g, '$1.$2');
  const m = QTY_RE.exec(s);
  if (!m) return null;
  const times = m[1] ? Number(m[1]) : 1;
  const [factor, unit] = UNIT_FACTORS[m[3]];
  const amount = round(times * Number(m[2]) * factor, 3);
  return amount > 0 ? { amount, unit } : null;
}

// ---------------------------------------------------------------------------
// Working out the sugar

interface WorkIn {
  per100: number | null;
  perServing: number | null;
  added100: number | null;
  addedServing: number | null;
  servingQty: number | null;
  packQty: number | null;
  prepared: boolean;
}

/**
 * Shared sum for products from Open Food Facts and products typed by the user.
 * All sugar values in grams; per100 means per 100 g or per 100 ml.
 */
function workOut({ per100, perServing, added100, addedServing, servingQty, packQty, prepared }: WorkIn) {
  if (per100 === null && perServing !== null && servingQty) per100 = (perServing / servingQty) * 100;
  if (added100 === null && addedServing !== null && servingQty) added100 = (addedServing / servingQty) * 100;

  let badData = false;
  if ((per100 !== null && (per100 < 0 || per100 > 100)) || (perServing !== null && perServing < 0)) badData = true;
  if (servingQty && perServing !== null && perServing > servingQty) badData = true;
  if (badData) {
    per100 = null; perServing = null; added100 = null; addedServing = null;
  }

  const servingSugar = perServing ?? (per100 !== null && servingQty ? (per100 * servingQty) / 100 : null);
  // For "as prepared" values the pack weight is the dry weight, so a pack sum would be wrong.
  const packSugar = !prepared && per100 !== null && packQty ? (per100 * packQty) / 100 : null;

  // Added sugar can't be more than total sugar. If it is, the data is wrong, so treat it as unknown.
  if (added100 !== null && (added100 < 0 || (per100 !== null && added100 > per100 + 0.05))) added100 = null;
  if (addedServing !== null && (addedServing < 0 || (servingSugar !== null && addedServing > servingSugar + 0.05))) {
    addedServing = null;
  }
  const addedServingOut = addedServing ?? (added100 !== null && servingQty && !prepared ? (added100 * servingQty) / 100 : null);
  const addedPack = !prepared && added100 !== null && packQty ? (added100 * packQty) / 100 : null;

  const r = (v: number | null) => (v === null ? null : round(v, 2));
  return {
    per100: r(per100),
    added100: r(added100),
    servingSugar: r(servingSugar),
    packSugar: r(packSugar),
    addedServing: r(addedServingOut),
    addedPack: r(addedPack),
    badData,
  };
}

const offImage = (u: unknown) =>
  typeof u === 'string' && u.startsWith('https://images.openfoodfacts.org/') ? u : '';

/**
 * Turns a raw Open Food Facts product into the small, clean shape the app uses.
 * Never invents numbers: anything missing stays null.
 */
export function normalizeProduct(p: OffProduct | null | undefined): Product | null {
  if (!p || typeof p !== 'object') return null;
  const n = p.nutriments || {};
  let per100 = toNum(n.sugars_100g);
  let perServing = toNum(n.sugars_serving);
  let added100 = toNum(n['added-sugars_100g']);
  let addedServing = toNum(n['added-sugars_serving']);
  let prepared = false;
  if (per100 === null && perServing === null) {
    const pp = toNum(n.sugars_prepared_100g);
    const ps = toNum(n.sugars_prepared_serving);
    if (pp !== null || ps !== null) {
      prepared = true;
      per100 = pp;
      perServing = ps;
      added100 = toNum(n['added-sugars_prepared_100g']);
      addedServing = toNum(n['added-sugars_prepared_serving']);
    }
  }

  const packParsed = parseQuantity(p.quantity);
  const servingParsed = parseQuantity(p.serving_size);
  const pqUnit = String(p.product_quantity_unit || '').toLowerCase();
  let unit: Unit | null = pqUnit === 'ml' || pqUnit === 'g' ? pqUnit : packParsed?.unit || servingParsed?.unit || null;
  if (!unit) unit = /ml/i.test(String(p.nutrition_data_per || '')) ? 'ml' : 'g';

  const servingQty = positive(p.serving_quantity) ?? servingParsed?.amount ?? null;
  const packQty = positive(p.product_quantity) ?? packParsed?.amount ?? null;

  const brands = Array.isArray(p.brands) ? p.brands.join(', ') : String(p.brands || '');
  const sums = workOut({ per100, perServing, added100, addedServing, servingQty, packQty, prepared });
  const grade = String(p.nutriscore_grade || '').toLowerCase();
  const nova = Number(p.nova_group);

  return {
    id: String(p.code || ''),
    code: String(p.code || ''),
    name: String(p.product_name || '').trim() || 'Unnamed product',
    brand: brands.split(',')[0].trim(),
    quantityText: String(p.quantity || '').trim(),
    unit,
    servingQty: servingQty === null ? null : round(servingQty, 1),
    servingText: String(p.serving_size || '').trim(),
    packQty: packQty === null ? null : round(packQty, 1),
    prepared,
    image: offImage(p.image_front_url) || offImage(p.image_front_small_url),
    nutriscore: /^[a-e]$/.test(grade) ? grade : '',
    nova: [1, 2, 3, 4].includes(nova) ? nova : null,
    source: 'off',
    ...sums,
  };
}

/** True when we know at least one sugar number for the product. */
export function hasSugar(prod: Product | null | undefined): boolean {
  return !!prod && (prod.per100 !== null || prod.servingSugar !== null);
}

// ---------------------------------------------------------------------------
// Typed from the label

const MAX_PACK = 100000;

/** Checks what the user typed from the label. value is the cleaned input when ok. */
export function validateManual(input: ManualInput = {}): { ok: boolean; errors: ManualErrors; value: ManualValue | null } {
  const errors: ManualErrors = {};
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  if (!name) errors.name = 'Please type the product name.';
  else if (name.length > 100) errors.name = 'Please keep the name under 100 letters.';

  let code = '';
  const rawCode = String(input.code ?? '').trim();
  if (rawCode) {
    const c = checkBarcode(rawCode);
    if (c.ok) code = c.code;
    else errors.code = c.reason;
  }

  const unit: Unit = input.unit === 'ml' ? 'ml' : 'g';
  const isEmpty = (v: unknown) => v === undefined || v === null || String(v).trim() === '';

  let sugar: number | null = null;
  if (isEmpty(input.sugar)) errors.sugar = `Please type the sugar for 100 ${unit}. It's in the nutrition table on the pack.`;
  else {
    sugar = toNum(input.sugar);
    if (sugar === null) errors.sugar = 'Please type a number, like 25.5';
    else if (sugar < 0 || sugar > 100) errors.sugar = `Sugar for 100 ${unit} must be between 0 and 100.`;
  }

  let added: number | null = null;
  if (!isEmpty(input.added)) {
    added = toNum(input.added);
    if (added === null) errors.added = 'Please type a number, or leave it empty.';
    else if (added < 0 || added > 100) errors.added = 'Added sugar must be between 0 and 100.';
    else if (sugar !== null && !errors.sugar && added > sugar) errors.added = "Added sugar can't be more than total sugar.";
  }

  let serving: number | null = null;
  if (!isEmpty(input.serving)) {
    serving = toNum(input.serving);
    if (serving === null) errors.serving = 'Please type a number, or leave it empty.';
    else if (serving <= 0) errors.serving = 'Serving size must be more than 0.';
    else if (serving > MAX_PACK) errors.serving = 'That serving size is too big. Please check it.';
  }

  let pack: number | null = null;
  if (!isEmpty(input.pack)) {
    pack = toNum(input.pack);
    if (pack === null) errors.pack = 'Please type a number, or leave it empty.';
    else if (pack <= 0) errors.pack = 'Pack size must be more than 0.';
    else if (pack > MAX_PACK) errors.pack = 'That pack size is too big. Please check it.';
  }

  if (serving !== null && pack !== null && !errors.serving && !errors.pack && serving > pack) {
    errors.serving = "Serving size can't be bigger than the whole pack.";
  }

  const ok = Object.keys(errors).length === 0;
  return { ok, errors, value: ok ? { name, code, unit, sugar: sugar as number, added, serving, pack } : null };
}

/** Builds a product (same shape as normalizeProduct) from validated label values. */
export function manualToProduct(value: ManualValue, id: string, savedAt = ''): Product {
  const sums = workOut({
    per100: value.sugar,
    perServing: null,
    added100: value.added,
    addedServing: null,
    servingQty: value.serving,
    packQty: value.pack,
    prepared: false,
  });
  return {
    id,
    code: value.code || '',
    name: value.name,
    brand: '',
    quantityText: value.pack ? `${value.pack} ${value.unit}` : '',
    unit: value.unit,
    servingQty: value.serving,
    servingText: '',
    packQty: value.pack,
    prepared: false,
    image: '',
    nutriscore: '',
    nova: null,
    source: 'mine',
    savedAt,
    input: value,
    ...sums,
  };
}

// ---------------------------------------------------------------------------
// Words people can read

/** Formats a number to the nearest half with a ½ glyph: 4.5 -> "4½", 0.5 -> "½". */
export function formatHalf(n: number): string {
  const r = Math.round(n * 2) / 2;
  const whole = Math.floor(r);
  if (r - whole !== 0.5) return String(whole);
  return whole === 0 ? '½' : `${whole}½`;
}

export function spoonsFrom(grams: number): number {
  return grams / SPOON_G;
}

/** Words for an amount of sugar in grams, plus the exact number of spoons (null when unknown). */
export function spoonWords(grams: number | null | undefined): { text: string; spoons: number | null } {
  if (grams === null || grams === undefined || !Number.isFinite(grams)) return { text: 'Sugar unknown', spoons: null };
  if (grams <= 0) return { text: 'No sugar', spoons: 0 };
  const spoons = grams / SPOON_G;
  if (spoons < 0.25) return { text: 'Less than ¼ spoon', spoons };
  const r = Math.round(spoons * 2) / 2;
  return { text: `About ${formatHalf(r)} ${r === 1 || r === 0.5 ? 'spoon' : 'spoons'}`, spoons };
}

/** "3.8 g" with sensible decimals. */
export function formatGrams(g: number | null | undefined): string {
  if (g === null || g === undefined) return '';
  if (g === 0) return '0 g';
  if (g < 1) return `${round(g, 2)} g`;
  if (g < 10) return `${round(g, 1)} g`;
  return `${Math.round(g)} g`;
}

/** "15 g", "300 ml", "1.5 L"-style size text. */
export function formatSize(amount: number | null | undefined, unit: Unit): string {
  if (!amount) return '';
  if (unit === 'ml' && amount >= 1000) return `${round(amount / 1000, 2)} L`;
  if (unit === 'g' && amount >= 1000) return `${round(amount / 1000, 2)} kg`;
  return `${round(amount, 1)} ${unit}`;
}

function timesWords(ratio: number): string | null {
  if (ratio < 1.15) return null;
  if (ratio < 1.35) return 'a bit more';
  if (ratio < 1.75) return 'about one and a half times';
  if (ratio < 2.5) return 'about twice';
  if (ratio < 3.5) return 'about three times';
  if (ratio < 4.5) return 'about four times';
  if (ratio < 5.5) return 'about five times';
  return `about ${Math.round(ratio)} times`;
}

type Comparable = Pick<Product, 'name' | 'per100' | 'unit'>;

/** A plain sentence comparing sugar per 100 g / 100 ml of two products. */
export function compareSentence(a: Comparable | null, b: Comparable | null): string {
  if (!a || !b || a.per100 === null || b.per100 === null) {
    return "We can't compare these because one of them has no sugar figure.";
  }
  const basis = a.unit === b.unit ? `per 100 ${a.unit}` : 'per 100 g or 100 ml';
  if (a.per100 === 0 && b.per100 === 0) return 'Neither has any sugar.';
  if (a.per100 === 0 || b.per100 === 0) {
    const [zero, other] = a.per100 === 0 ? [a, b] : [b, a];
    return `${zero.name} has no sugar. ${other.name} has ${formatGrams(other.per100)} ${basis}.`;
  }
  const [hi, lo] = a.per100 >= b.per100 ? [a, b] : [b, a];
  const w = timesWords((hi.per100 as number) / (lo.per100 as number));
  if (!w) return `They have about the same sugar ${basis}.`;
  if (w === 'a bit more') return `${hi.name} has a bit more sugar than ${lo.name} ${basis}.`;
  return `${hi.name} has ${w} the sugar of ${lo.name} ${basis}.`;
}

// ---------------------------------------------------------------------------
// Days

/** Local date key "YYYY-MM-DD" (the day changes at local midnight). */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The last `count` local day keys, oldest first, ending with today. */
export function lastDays(count = 7, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
  }
  return out;
}
