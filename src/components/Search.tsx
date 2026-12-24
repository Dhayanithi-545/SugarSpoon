import { useId, useState, type FormEvent } from 'react';
import { checkBarcode, looksLikeNumber, spoonWords } from '../sugar';
import { OffError, problemText, searchProducts, type SearchHit } from '../off';
import type { RecentEntry } from '../db';

interface SearchProps {
  /** Called with a product barcode chosen by typing a number or tapping a result */
  onPick: (code: string) => void;
  label?: string;
  /** keeps the last results when coming back to the screen */
  memory?: { q: string; hits: SearchHit[] | null };
}

const lastSearch: { q: string; hits: SearchHit[] | null } = { q: '', hits: null };

export function SearchBox({ onPick, label = 'Or type a name or barcode number', memory = lastSearch }: SearchProps) {
  const id = useId();
  const [q, setQ] = useState(memory.q);
  const [hits, setHits] = useState<SearchHit[] | null>(memory.hits);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = q.trim();
    setError('');
    if (!text) {
      setError('Type a product name, like "Parle-G", or the numbers under the barcode.');
      return;
    }
    if (looksLikeNumber(text)) {
      const c = checkBarcode(text);
      if (!c.ok) {
        setError(c.reason);
        return;
      }
      onPick(c.code);
      return;
    }
    setBusy(true);
    setHits(null);
    try {
      const found = await searchProducts(text);
      setHits(found);
      memory.q = text;
      memory.hits = found;
    } catch (err) {
      setError(problemText[err instanceof OffError ? err.kind : 'error']);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="search">
      <form onSubmit={submit} noValidate role="search">
        <label htmlFor={id} className="search-label">
          {label}
        </label>
        <div className="search-row">
          <input
            id={id}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="e.g. Frooti or 8901719134845"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
          />
          <button type="submit" className="btn btn-ink" disabled={busy}>
            {busy ? 'Looking…' : 'Find'}
          </button>
        </div>
        {error && (
          <p id={`${id}-err`} className="field-error" role="alert">
            {error}
          </p>
        )}
      </form>
      {busy && <ListSkeleton />}
      {hits && hits.length === 0 && (
        <p className="empty-line">Nothing found for “{memory.q}”. Try a shorter name, or type the barcode number.</p>
      )}
      {hits && hits.length > 0 && (
        <ul className="list" aria-label="Search results">
          {hits.map((h) => (
            <li key={h.code}>
              <button type="button" className="list-item" onClick={() => onPick(h.code)}>
                <span className="li-main">
                  <span className="li-name">{h.name}</span>
                  <span className="li-sub">{[h.brand, h.quantity].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="li-go" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="list skeleton-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="list-item sk">
          <span className="sk-line w60" />
          <span className="sk-line w30" />
        </li>
      ))}
    </ul>
  );
}

export function RecentList({ items, onPick }: { items: RecentEntry[]; onPick: (id: string) => void }) {
  return (
    <ul className="list" aria-label="Recent products">
      {items.map((r) => {
        const g = r.packSugar ?? r.servingSugar;
        return (
          <li key={r.id}>
            <button type="button" className="list-item" onClick={() => onPick(r.id)}>
              <span className="li-main">
                <span className="li-name">{r.name}</span>
                <span className="li-sub">
                  {g === null ? 'Sugar unknown' : `${spoonWords(g).text} ${r.packSugar !== null ? 'per pack' : 'per serving'}`}
                  {r.source === 'mine' ? ' · typed by you' : ''}
                </span>
              </span>
              <span className="li-go" aria-hidden="true">›</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
