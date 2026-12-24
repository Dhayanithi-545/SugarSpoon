import { useEffect, useState } from 'react';
import { store } from '../db';
import { lookup, problemText, type Lookup } from '../off';
import { go, useSaved } from '../hooks';
import { compareSentence, formatGrams, formatSize, spoonWords, type Product } from '../sugar';
import { SpoonKey, SpoonRow } from '../components/Spoon';
import { ListSkeleton, RecentList, SearchBox } from '../components/Search';
import { ScanIcon } from './Home';

type Slot = 'a' | 'b';

function useProduct(id: string | null): Lookup | null | 'empty' {
  const [state, setState] = useState<Lookup | null | 'empty'>(id ? null : 'empty');
  useEffect(() => {
    if (!id) {
      setState('empty');
      return;
    }
    let live = true;
    setState(null);
    lookup(id).then((r) => live && setState(r));
    return () => {
      live = false;
    };
  }, [id]);
  return state;
}

export function Compare({ params }: { params: URLSearchParams }) {
  const a = params.get('a');
  const b = params.get('b');
  const pa = useProduct(a);
  const pb = useProduct(b);

  const setSlot = (slot: Slot, id: string | null) => {
    const q = new URLSearchParams(params);
    if (id) q.set(slot, id);
    else q.delete(slot);
    go(`/compare?${q}`, true);
  };

  const prodA = pa && pa !== 'empty' && pa.kind === 'product' ? pa.product : null;
  const prodB = pb && pb !== 'empty' && pb.kind === 'product' ? pb.product : null;

  return (
    <div className="compare">
      <h1 tabIndex={-1}>Compare two products</h1>
      <div className="slots">
        <SlotView slot="a" label="First" state={pa} params={params} onPick={(id) => setSlot('a', id)} other={b} />
        <SlotView slot="b" label="Second" state={pb} params={params} onPick={(id) => setSlot('b', id)} other={a} />
      </div>
      {prodA && prodB && <Side a={prodA} b={prodB} />}
    </div>
  );
}

function SlotView({ slot, label, state, params, onPick, other }: {
  slot: Slot; label: string; state: Lookup | null | 'empty'; params: URLSearchParams;
  onPick: (id: string | null) => void; other: string | null;
}) {
  const [recent] = useSaved(() => store.listRecent(6), [], []);
  if (state === null) {
    return (
      <section className="slot card" aria-busy="true">
        <p className="slot-label">{label}</p>
        <ListSkeleton rows={1} />
      </section>
    );
  }
  if (state !== 'empty' && state.kind === 'product') {
    const p = state.product;
    return (
      <section className="slot card filled">
        <p className="slot-label">{label}</p>
        <p className="slot-name">{p.name}</p>
        <p className="slot-sub">
          {p.brand && <span>{p.brand}</span>}
          {p.packQty ? <span>{formatSize(p.packQty, p.unit)} pack</span> : null}
        </p>
        {p.source === 'mine' && <span className="badge badge-warn">Typed by you, not checked</span>}
        <button type="button" className="text-link" onClick={() => onPick(null)}>Change</button>
      </section>
    );
  }
  const scanQ = new URLSearchParams(params);
  scanQ.set('then', 'compare');
  scanQ.set('slot', slot);
  const choices = recent.filter((r) => r.id !== other);
  return (
    <section className="slot card">
      <p className="slot-label">{label}</p>
      {state !== 'empty' && (
        <p className="field-error" role="alert">
          {state.kind === 'notfound' ? "We couldn't find that product." : problemText[state.problem]}
        </p>
      )}
      <a className="btn btn-ink" href={`#/scan?${scanQ}`}>
        <ScanIcon /> Scan
      </a>
      {choices.length > 0 && (
        <>
          <p className="muted small">Or pick a recent one:</p>
          <RecentList items={choices} onPick={onPick} />
        </>
      )}
      <SearchBox onPick={onPick} label="Or search" memory={{ q: '', hits: null }} />
    </section>
  );
}

function Side({ a, b }: { a: Product; b: Product }) {
  const unitsDiffer = a.unit !== b.unit;
  return (
    <div className="side">
      <p className="verdict" role="status">{compareSentence(a, b)}</p>
      {unitsDiffer && (
        <p className="note">One is a food (per 100 g) and one is a drink (per 100 ml), so this is only a rough compare.</p>
      )}
      <h2 className="with-sub">Per 100 {unitsDiffer ? 'g or ml' : a.unit}</h2>
      <p className="h2-sub">The fair compare</p>
      <div className="pair">
        <Col p={a} grams={a.per100} what={`in 100 ${a.unit}`} />
        <Col p={b} grams={b.per100} what={`in 100 ${b.unit}`} />
      </div>
      <h2 className="with-sub">Whole pack</h2>
      <p className="h2-sub">What you actually eat</p>
      <div className="pair">
        <Col p={a} grams={a.packSugar} what={a.packQty ? `in ${formatSize(a.packQty, a.unit)}` : ''} missing="Pack size not given" />
        <Col p={b} grams={b.packSugar} what={b.packQty ? `in ${formatSize(b.packQty, b.unit)}` : ''} missing="Pack size not given" />
      </div>
      <SpoonKey />
    </div>
  );
}

function Col({ p, grams, what, missing = 'Sugar unknown' }: { p: Product; grams: number | null; what: string; missing?: string }) {
  const w = spoonWords(grams);
  return (
    <div className="col">
      <p className="col-name">{p.name}</p>
      {grams === null ? (
        <p className="amount-missing">{missing}</p>
      ) : (
        <>
          <SpoonRow grams={grams} size="small" max={30} label={`${p.name}: ${w.text} ${what}`} />
          <p className="col-words"><strong>{w.text}</strong> <span className="grams">({formatGrams(grams)}{what ? ` ${what}` : ''})</span></p>
        </>
      )}
    </div>
  );
}
