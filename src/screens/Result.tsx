import { useEffect, useState, type CSSProperties } from 'react';
import { store } from '../db';
import { lookup, offAddPage, offProductPage, problemText, type Lookup } from '../off';
import { formatDate, go, productLink, useSaved, useToast } from '../hooks';
import { cardBlob, fileName, shareBlob } from '../share';
import {
  SPOON_G, dayKey, formatGrams, formatHalf, formatSize, hasSugar, spoonWords, type Product,
} from '../sugar';
import { SpoonKey, SpoonRow } from '../components/Spoon';
import { RecentList } from '../components/Search';
import { useGuessSetting } from '../components/GuessSwitch';
import { LabelPhotoButton } from '../components/LabelPhoto';
import { setPendingReading } from '../labelReader';

export function Result({ id }: { id: string }) {
  const [state, setState] = useState<Lookup | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let live = true;
    setState(null);
    lookup(id).then((r) => {
      if (!live) return;
      setState(r);
      if (r.kind === 'product') store.addRecent(r.product);
    });
    return () => {
      live = false;
    };
  }, [id, tries]);

  if (!state) return <ResultSkeleton />;
  if (state.kind === 'notfound') return <NotFound code={state.code} />;
  if (state.kind === 'problem') return <Problem text={problemText[state.problem]} retry={() => setTries((t) => t + 1)} />;
  return <ProductView key={state.product.id} product={state.product} staleFrom={state.staleFrom} />;
}

function ResultSkeleton() {
  return (
    <div className="result" aria-busy="true" aria-label="Looking up the product">
      <p className="visually-hidden" role="status">Looking up the product…</p>
      <div className="prod-head">
        <span className="sk-block sk-photo" />
        <div className="grow">
          <span className="sk-line w80 tall" />
          <span className="sk-line w40" />
        </div>
      </div>
      {[0, 1].map((i) => (
        <div className="amount sk-card" key={i}>
          <span className="sk-line w40" />
          <div className="tray sk-tray" />
          <span className="sk-line w60 tall" />
        </div>
      ))}
    </div>
  );
}

function ProductView({ product: p, staleFrom }: { product: Product; staleFrom?: number }) {
  const [guessOn, settingReady] = useGuessSetting();
  const [revealed, setRevealed] = useState(false);
  const known = hasSugar(p);
  const showGuess = settingReady && guessOn && !revealed && known && (p.packSugar ?? p.servingSugar) !== null;
  const drink = p.unit === 'ml';
  const whole = drink ? 'Whole bottle' : 'Whole pack';
  const [guess, setGuess] = useState<number | null>(null);

  return (
    <div className="result">
      <header className="prod-head">
        {p.image && (
          <figure className="prod-photo">
            <img src={p.image} alt={`Front of ${p.name}`} fetchPriority="high" referrerPolicy="no-referrer"
              onError={(e) => ((e.target as HTMLElement).closest('figure')!.hidden = true)} />
          </figure>
        )}
        <div className="grow">
          <h1 tabIndex={-1}>{p.name}</h1>
          <p className="prod-sub">
            {p.brand && <span>{p.brand}</span>}
            {(p.packQty || p.quantityText) && <span>{p.packQty ? formatSize(p.packQty, p.unit) : p.quantityText} pack</span>}
          </p>
          <div className="badges">
            {p.source === 'mine' && <span className="badge badge-warn">Typed by you, not checked</span>}
            {staleFrom && <span className="badge">Saved copy from {formatDate(staleFrom)}</span>}
            {p.prepared && <span className="badge">Values are for the food as prepared</span>}
          </div>
          {p.image && (
            <p className="photo-credit">
              Photo: <a href={offProductPage(p.code)} target="_blank" rel="noopener noreferrer">Open Food Facts</a>, CC BY-SA
            </p>
          )}
        </div>
      </header>

      {!known ? (
        <SugarUnknown p={p} />
      ) : showGuess ? (
        <GuessGame p={p} onReveal={(g) => { setGuess(g); setRevealed(true); }} />
      ) : (
        <>
          <div className="result-main">
          {guess !== null && <GuessResult guess={guess} grams={(p.packSugar ?? p.servingSugar) as number} pack={p.packSugar !== null} />}
          <div className="amounts">
            <Amount
              title="One serving"
              size={p.servingQty ? formatSize(p.servingQty, p.unit) : ''}
              grams={p.servingSugar}
              missing="Serving size not given"
            />
            <Amount
              title={whole}
              size={p.packQty ? formatSize(p.packQty, p.unit) : ''}
              grams={p.packSugar}
              missing={p.prepared ? 'Not worked out, because the values are for the food as prepared' : 'Pack size not given'}
              big
              delay={p.servingSugar !== null ? Math.min(6, Math.ceil(p.servingSugar / SPOON_G)) : 0}
            />
          </div>
          {p.servingSugar === null && p.packSugar === null && p.per100 !== null && (
            <Amount title={`In 100 ${p.unit}`} size="" grams={p.per100} missing="" />
          )}
          <SpoonKey />
          </div>
          <div className="result-side">
          <AddedSugar p={p} />
          <p className="scale">
            <strong>For scale:</strong> the WHO suggests adults ideally have under about 6 spoons (25 g) of{' '}
            <em>free</em> sugars a day.{' '}
            <a href="https://www.who.int/news/item/04-03-2015-who-calls-on-countries-to-reduce-sugars-intake-among-adults-and-children" target="_blank" rel="noopener noreferrer">
              WHO, 2015
            </a>
          </p>
          <OffScores p={p} />
          <Actions p={p} />
          </div>
        </>
      )}

      <p className="credit">
        {p.source === 'mine' ? (
          <>Numbers typed by you from the label. Saved only on this phone.</>
        ) : (
          <>
            Data:{' '}
            <a href={offProductPage(p.code)} target="_blank" rel="noopener noreferrer">Open Food Facts</a>{' '}
            (<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>).
            Labels show total sugar.
          </>
        )}
      </p>
    </div>
  );
}

function Amount({ title, size, grams, missing, big, delay = 0 }: {
  title: string; size: string; grams: number | null; missing: string; big?: boolean; delay?: number;
}) {
  const words = spoonWords(grams);
  return (
    <section className={`amount${big ? ' amount-big' : ''}`} style={{ '--delay': delay } as CSSProperties}>
      <h2 className="amount-title">
        {title}
        {size && <span className="amount-size">{size}</span>}
      </h2>
      {grams === null ? (
        <p className="amount-missing">{missing}</p>
      ) : (
        <>
          <SpoonRow grams={grams} label={`${words.text}, ${formatGrams(grams)} of sugar`} />
          <p className="amount-words">
            <BigWords text={words.text} />{' '}
            <span className="grams">({formatGrams(grams)} sugar)</span>
          </p>
        </>
      )}
    </section>
  );
}

/** "About 3 spoons" with the number printed big; reads the same to screen readers and tests. */
export function BigWords({ text }: { text: string }) {
  const m = /^(About )(\S+)( spoons?)$/.exec(text);
  if (!m) return <span className="words">{text}</span>;
  return (
    <span className="words">
      {m[1]}
      <span className="words-num">{m[2]}</span>
      {m[3]}
    </span>
  );
}

function SugarUnknown({ p }: { p: Product }) {
  const q = new URLSearchParams({ name: p.name, ...(p.code ? { code: p.code } : {}) });
  return (
    <section className="panel">
      <h2>Sugar: unknown</h2>
      <p>
        {p.badData
          ? 'The sugar figure on Open Food Facts looks wrong (it is impossible), so we are not showing it.'
          : 'Open Food Facts has no sugar figure for this product yet.'}
      </p>
      <p>You can read it from the nutrition table on the pack.</p>
      <div className="btn-stack">
        <a className="btn btn-jam" href={`#/add?${q}`}>Type it from the label</a>
        {p.code && (
          <a className="btn btn-ghost" href={offProductPage(p.code)} target="_blank" rel="noopener noreferrer">
            Fix it on Open Food Facts
          </a>
        )}
      </div>
    </section>
  );
}

function AddedSugar({ p }: { p: Product }) {
  const added = p.addedPack ?? p.addedServing;
  const per = p.addedPack !== null ? 'per pack' : 'per serving';
  return (
    <section className="added">
      <p>
        <strong>Added sugar:</strong>{' '}
        {added === null ? 'unknown' : added === 0 ? 'none' : `${spoonWords(added).text.replace('About', 'about')} ${per} (${formatGrams(added)})`}
      </p>
      <details>
        <summary>What’s the difference?</summary>
        <p>
          <strong>Total sugar</strong> (the spoons above) includes sugar that is naturally in milk or fruit.{' '}
          <strong>Added sugar</strong> is sugar the maker puts in. Many packs only show total sugar, so we never
          guess the added part.
        </p>
      </details>
    </section>
  );
}

function OffScores({ p }: { p: Product }) {
  if (!p.nutriscore && !p.nova) return null;
  return (
    <section className="scores" aria-label="Scores from Open Food Facts">
      <p className="scores-title">From Open Food Facts</p>
      <div className="score-row">
        {p.nutriscore && (
          <a className={`score ns-${p.nutriscore}`} href="https://world.openfoodfacts.org/nutriscore" target="_blank" rel="noopener noreferrer">
            Nutri-Score <strong>{p.nutriscore.toUpperCase()}</strong>
          </a>
        )}
        {p.nova && (
          <a className={`score nova-${p.nova}`} href="https://world.openfoodfacts.org/nova" target="_blank" rel="noopener noreferrer">
            NOVA <strong>{p.nova}</strong>
          </a>
        )}
      </div>
    </section>
  );
}

function Actions({ p }: { p: Product }) {
  const toast = useToast();
  const [logOpen, setLogOpen] = useState(false);
  const [share, setShare] = useState<{ url: string; name: string } | null>(null);
  const [making, setMaking] = useState(false);

  useEffect(() => () => {
    if (share) URL.revokeObjectURL(share.url);
  }, [share]);

  async function log(kind: 'serving' | 'pack') {
    const grams = kind === 'serving' ? p.servingSugar : p.packSugar;
    if (grams === null) return;
    await store.addLog({ day: dayKey(), ts: Date.now(), productId: p.id, name: p.name, kind, grams });
    setLogOpen(false);
    toast(`Added ${spoonWords(grams).text.replace('About', 'about')} to today`);
  }

  async function onShare() {
    setMaking(true);
    try {
      const blob = await cardBlob(p);
      const r = await shareBlob(blob, p);
      if (r === 'unsupported') setShare({ url: URL.createObjectURL(blob), name: fileName(p) });
    } catch {
      toast("Sorry, we couldn't make the picture.");
    } finally {
      setMaking(false);
    }
  }

  const canLog = p.servingSugar !== null || p.packSugar !== null;
  return (
    <section className="actions">
      {canLog && (
        <div className="log-box">
          <button type="button" className="btn btn-jam" aria-expanded={logOpen} onClick={() => setLogOpen(!logOpen)}>
            I had this
          </button>
          {logOpen && (
            <div className="log-choices">
              {p.servingSugar !== null && (
                <button type="button" className="btn btn-ghost" onClick={() => log('serving')}>+ 1 serving</button>
              )}
              {p.packSugar !== null && (
                <button type="button" className="btn btn-ghost" onClick={() => log('pack')}>
                  + {p.unit === 'ml' ? 'whole bottle' : 'whole pack'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <div className="action-grid">
        <a className="btn btn-ghost" href={`#/compare?a=${encodeURIComponent(p.id)}`}>Compare</a>
        {p.source === 'off' && (
          <button type="button" className="btn btn-ghost" onClick={onShare} disabled={making}>
            {making ? 'Making…' : 'Share picture'}
          </button>
        )}
        {p.source === 'mine' && (
          <a className="btn btn-ghost" href={`#/add?edit=${encodeURIComponent(p.id)}`}>Edit numbers</a>
        )}
      </div>
      {share && (
        <div className="share-sheet" role="dialog" aria-label="Share picture">
          <img src={share.url} alt="Share picture preview" />
          <a className="btn btn-ink" href={share.url} download={share.name}>Download picture</a>
          <button type="button" className="btn btn-ghost" onClick={() => setShare(null)}>Close</button>
        </div>
      )}
      {p.source === 'off' ? (
        <a className="text-link" href={offProductPage(p.code)} target="_blank" rel="noopener noreferrer">
          Wrong? Fix it on Open Food Facts
        </a>
      ) : (
        <>
          {p.code && (
            <p className="link-with-note">
              <a className="text-link" href={offAddPage(p.code)} target="_blank" rel="noopener noreferrer">
                Add it to Open Food Facts
              </a>
              <span className="hint">So everyone gets it. Needs a free account.</span>
            </p>
          )}
          <button
            type="button"
            className="text-link danger"
            onClick={async () => {
              if (confirm('Delete this product you typed?')) {
                await store.deleteMine(p.id);
                go('/', true);
              }
            }}
          >
            Delete this entry
          </button>
        </>
      )}
    </section>
  );
}

function GuessGame({ p, onReveal }: { p: Product; onReveal: (guess: number) => void }) {
  const [g, setG] = useState(3);
  const what = p.packSugar !== null ? (p.unit === 'ml' ? 'the whole bottle' : 'the whole pack') : 'one serving';
  return (
    <section className="panel guess">
      <h2>Guess first!</h2>
      <label htmlFor="guess" className="guess-q">How many spoons of sugar in {what}?</label>
      <p className="guess-value" aria-hidden="true">{g >= 20 ? '20+' : g}</p>
      <input id="guess" type="range" min={0} max={20} step={1} value={g} onChange={(e) => setG(Number(e.target.value))}
        aria-valuetext={`${g >= 20 ? '20 or more' : g} spoons`} />
      <button type="button" className="btn btn-jam btn-xl" onClick={() => onReveal(g)}>Show me</button>
    </section>
  );
}

function GuessResult({ guess, grams, pack }: { guess: number; grams: number; pack: boolean }) {
  const real = Math.round((grams / SPOON_G) * 2) / 2;
  const close = Math.abs(real - guess) <= 0.5;
  return (
    <p className={`guess-result${close ? ' close' : ''}`} role="status">
      You guessed {guess >= 20 ? '20+' : guess}, and it’s {formatHalf(real)} {pack ? 'for the whole pack' : 'per serving'}.
      {close ? ' Spot on!' : guess < real ? ' More than you thought!' : ' Less than you thought.'}
    </p>
  );
}

export function NotFound({ code }: { code: string }) {
  return (
    <div className="result">
      <section className="panel">
        <h1 tabIndex={-1}>We couldn’t find this product</h1>
        <p>
          {code ? <>Barcode <strong className="mono">{code}</strong> is not on Open Food Facts yet. </> : null}
          Lots of Indian products are still missing. You can still see its sugar:
        </p>
        <div className="btn-stack">
          <a className="btn btn-jam" href={`#/add${code ? `?code=${encodeURIComponent(code)}` : ''}`}>Type it from the label</a>
          <LabelPhotoButton
            className="btn btn-ink btn-wide"
            onRead={(r) => {
              setPendingReading(r);
              go(`/add${code ? `?code=${encodeURIComponent(code)}` : ''}`);
            }}
          />
          {code && (
            <div className="btn-with-note">
              <a className="btn btn-ghost btn-wide" href={offAddPage(code)} target="_blank" rel="noopener noreferrer">
                Add it to Open Food Facts
              </a>
              <p className="hint">So everyone gets it. Needs a free account.</p>
            </div>
          )}
          <a className="btn btn-ghost" href="#/">Try searching by name</a>
        </div>
      </section>
    </div>
  );
}

function Problem({ text, retry }: { text: string; retry: () => void }) {
  const [saved] = useSaved(() => store.listRecent(12), [], []);
  return (
    <div className="result">
      <section className="panel">
        <h1 tabIndex={-1}>Can’t look it up right now</h1>
        <p>{text}</p>
        <button type="button" className="btn btn-ink" onClick={retry}>Try again</button>
      </section>
      {saved.length > 0 && (
        <section className="card">
          <h2>Saved on this phone</h2>
          <p className="muted">These open without internet.</p>
          <RecentList items={saved} onPick={(id) => go(productLink(id))} />
        </section>
      )}
    </div>
  );
}
