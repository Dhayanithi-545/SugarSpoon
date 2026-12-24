import { useRef, useState } from 'react';
import { store } from '../db';
import { go, productLink, useSaved, useToast } from '../hooks';
import { buzz, scanPhoto } from '../scan';
import { dayKey, spoonWords } from '../sugar';
import { Spoon } from '../components/Spoon';
import { RecentList, SearchBox } from '../components/Search';
import { GuessSwitch } from '../components/GuessSwitch';

export function Home() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [recent] = useSaved(() => store.listRecent(8), [], []);
  const [todayGrams, ready] = useSaved(
    async () => (await store.logForDays([dayKey()])).reduce((s, e) => s + e.grams, 0),
    [],
    0,
  );

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setReading(true);
    try {
      const code = await scanPhoto(file);
      if (code) {
        buzz();
        go(productLink(code));
      } else {
        toast('No barcode found in that photo. Try a closer, sharper photo, or type the number.');
      }
    } catch {
      toast("We couldn't read that photo. Please try again, or type the number.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-art halftone" aria-hidden="true">
          <Spoon fill={1} index={0} />
          <Spoon fill={1} index={1} />
          <Spoon fill={0.5} index={2} />
        </div>
        <h1 className="hero-title" tabIndex={-1}>
          How much sugar is in it?
        </h1>
        <p className="hero-sub">Scan a packet. See the sugar as teaspoons.</p>
        <a className="btn btn-jam btn-xl" href="#/scan">
          <ScanIcon /> Scan a barcode
        </a>
        <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={reading}>
          <PhotoIcon /> {reading ? 'Reading photo…' : 'Scan from a photo'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => onPhoto(e.target.files?.[0])}
        />
      </section>

      <div className="home-side">
      <section className="card">
        <SearchBox onPick={(code) => go(productLink(code))} />
      </section>

      <a className="card today-mini" href="#/today">
        <span className="today-mini-label">Today</span>
        <span className="today-mini-value">
          {!ready ? '…' : todayGrams > 0 ? spoonWords(todayGrams).text : 'Nothing logged yet'}
        </span>
        <svg viewBox="0 0 24 24" className="icon chev" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </a>

      <section className="card">
        <h2>Recent</h2>
        {recent.length > 0 ? (
          <RecentList items={recent} onPick={(id) => go(productLink(id))} />
        ) : (
          <div className="empty">
            <div className="empty-art" aria-hidden="true">
              <Spoon fill={0} animate={false} />
            </div>
            <p>Products you look at will show here, and they’ll open even without internet.</p>
          </div>
        )}
      </section>

      <section className="card">
        <GuessSwitch />
      </section>
      </div>
    </div>
  );
}

export function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
      <path d="M7 9v6M10 9v6M12.5 9v6M15 9v6M17 9v6" />
    </svg>
  );
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <circle cx="12" cy="12.5" r="3.5" />
    </svg>
  );
}
