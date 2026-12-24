// Everything the app remembers lives on this phone only, in IndexedDB (via Dexie).
// If IndexedDB is not available (some private modes), we fall back to memory so the app still works.
import Dexie, { type Table } from 'dexie';
import type { Product } from './sugar';

export interface CachedProduct {
  code: string;
  product: Product;
  savedAt: number;
}

export interface LogEntry {
  id?: number;
  day: string;
  ts: number;
  productId: string;
  name: string;
  kind: 'serving' | 'pack';
  grams: number;
}

export interface RecentEntry {
  id: string;
  name: string;
  brand: string;
  packSugar: number | null;
  servingSugar: number | null;
  per100: number | null;
  source: 'off' | 'mine';
  at: number;
}

interface Setting {
  key: string;
  value: unknown;
}

class SugarDB extends Dexie {
  products!: Table<CachedProduct, string>;
  mine!: Table<Product, string>;
  log!: Table<LogEntry, number>;
  recent!: Table<RecentEntry, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super('sugar-spoons');
    this.version(1).stores({
      products: 'code, savedAt',
      mine: 'id, code',
      log: '++id, day',
      recent: 'id, at',
      settings: 'key',
    });
  }
}

let db: SugarDB | null = null;
try {
  db = new SugarDB();
} catch {
  db = null;
}

// Memory fallback (used only when IndexedDB fails)
const mem = {
  products: new Map<string, CachedProduct>(),
  mine: new Map<string, Product>(),
  log: new Map<number, LogEntry>(),
  recent: new Map<string, RecentEntry>(),
  settings: new Map<string, unknown>(),
  nextLog: 1,
};

async function safe<T>(useDb: (d: SugarDB) => Promise<T>, useMem: () => T): Promise<T> {
  if (db) {
    try {
      return await useDb(db);
    } catch (e) {
      console.warn('Storage is not available, using memory for now.', e);
      db = null;
    }
  }
  return useMem();
}

// Tell screens that saved data changed, so they can re-read it.
const changed = () => window.dispatchEvent(new Event('ss-change'));

const MAX_CACHED = 200;
const MAX_RECENT = 30;

export const store = {
  async getCached(code: string) {
    return safe((d) => d.products.get(code), () => mem.products.get(code));
  },
  async putCached(product: Product) {
    const row = { code: product.code, product, savedAt: Date.now() };
    await safe(
      async (d) => {
        await d.products.put(row);
        const count = await d.products.count();
        if (count > MAX_CACHED) {
          const old = await d.products.orderBy('savedAt').limit(count - MAX_CACHED).primaryKeys();
          await d.products.bulkDelete(old);
        }
      },
      () => void mem.products.set(row.code, row),
    );
  },
  async allCached() {
    return safe((d) => d.products.orderBy('savedAt').reverse().toArray(), () => [...mem.products.values()]);
  },

  async getMine(id: string) {
    return safe((d) => d.mine.get(id), () => mem.mine.get(id));
  },
  async getMineByCode(code: string) {
    return safe(
      (d) => d.mine.where('code').equals(code).first(),
      () => [...mem.mine.values()].find((p) => p.code === code),
    );
  },
  async putMine(product: Product) {
    await safe((d) => d.mine.put(product), () => void mem.mine.set(product.id, product));
    changed();
  },
  async deleteMine(id: string) {
    await safe(
      async (d) => {
        await d.mine.delete(id);
        await d.recent.delete(id);
      },
      () => {
        mem.mine.delete(id);
        mem.recent.delete(id);
      },
    );
    changed();
  },

  async addRecent(p: Product) {
    const row: RecentEntry = {
      id: p.id, name: p.name, brand: p.brand, packSugar: p.packSugar, servingSugar: p.servingSugar,
      per100: p.per100, source: p.source, at: Date.now(),
    };
    await safe(
      async (d) => {
        await d.recent.put(row);
        const count = await d.recent.count();
        if (count > MAX_RECENT) {
          const old = await d.recent.orderBy('at').limit(count - MAX_RECENT).primaryKeys();
          await d.recent.bulkDelete(old);
        }
      },
      () => void mem.recent.set(row.id, row),
    );
    changed();
  },
  async listRecent(limit = 10) {
    return safe(
      (d) => d.recent.orderBy('at').reverse().limit(limit).toArray(),
      () => [...mem.recent.values()].sort((a, b) => b.at - a.at).slice(0, limit),
    );
  },

  async addLog(entry: Omit<LogEntry, 'id'>) {
    await safe(
      async (d) => {
        await d.log.add(entry as LogEntry);
      },
      () => {
        const id = mem.nextLog++;
        mem.log.set(id, { ...entry, id });
      },
    );
    changed();
  },
  async logForDays(days: string[]) {
    return safe(
      (d) => d.log.where('day').anyOf(days).sortBy('ts'),
      () => [...mem.log.values()].filter((e) => days.includes(e.day)).sort((a, b) => a.ts - b.ts),
    );
  },
  async deleteLog(id: number) {
    await safe((d) => d.log.delete(id), () => void mem.log.delete(id));
    changed();
  },
  async clearDay(day: string) {
    await safe(
      async (d) => {
        await d.log.where('day').equals(day).delete();
      },
      () => {
        for (const [id, e] of mem.log) if (e.day === day) mem.log.delete(id);
      },
    );
    changed();
  },

  async getSetting<T>(key: string, fallback: T): Promise<T> {
    const row = await safe((d) => d.settings.get(key), () =>
      mem.settings.has(key) ? { key, value: mem.settings.get(key) } : undefined);
    return row === undefined ? fallback : (row.value as T);
  },
  async setSetting(key: string, value: unknown) {
    await safe((d) => d.settings.put({ key, value }), () => void mem.settings.set(key, value));
    changed();
  },
};
