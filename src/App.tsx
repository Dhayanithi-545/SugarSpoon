import { useEffect, useRef } from 'react';
import { ToastProvider, useOnline, useRoute, type Route } from './hooks';
import { Home } from './screens/Home';
import { Result } from './screens/Result';
import { Scanner } from './screens/Scanner';
import { AddLabel } from './screens/AddLabel';
import { Compare } from './screens/Compare';
import { Today } from './screens/Today';
import { About } from './screens/About';

function Screen({ route }: { route: Route }) {
  const [first, second] = route.parts;
  switch (first) {
    case undefined:
      return <Home />;
    case 'p':
      return second ? <Result id={second} /> : <Home />;
    case 'add':
      return <AddLabel params={route.params} />;
    case 'compare':
      return <Compare params={route.params} />;
    case 'today':
      return <Today />;
    case 'about':
      return <About />;
    default:
      return (
        <div className="panel">
          <h1 tabIndex={-1}>Page not found</h1>
          <a className="btn btn-ink" href="#/">Go home</a>
        </div>
      );
  }
}

export function App() {
  const route = useRoute();
  const online = useOnline();
  const mainRef = useRef<HTMLElement>(null);
  const scanning = route.parts[0] === 'scan';
  const isFirst = useRef(true);

  // Move focus to the new screen's heading for screen readers (not on first load).
  useEffect(() => {
    if (scanning) return;
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    const t = setTimeout(() => mainRef.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, [route.path, route.params.toString(), scanning]);

  // The screen under the scanner stays as it was (home by default).
  const under: Route = scanning ? { path: '/', parts: [], params: new URLSearchParams() } : route;
  const nav = (to: string, label: string) => (
    <a href={`#/${to}`} aria-current={route.parts[0] === to ? 'page' : undefined}>{label}</a>
  );

  return (
    <ToastProvider>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>Skip to content</a>
      <header className="top">
        <a className="brand" href="#/" aria-label="Sugar Spoons home">
          <svg className="brand-spoon" viewBox="0 0 40 110" aria-hidden="true">
            <path d="M15 44 C17 62 16 82 14.5 98 Q20 110 25.5 98 C24 82 23 62 25 44 Z" className="metal" />
            <ellipse cx="20" cy="26" rx="16" ry="22" className="metal" />
            <ellipse cx="20" cy="26" rx="13.5" ry="19.5" className="sugar-fill" />
          </svg>
          <span>Sugar Spoons</span>
        </a>
        <nav className="top-nav" aria-label="Main">
          {nav('today', 'Today')}
          {nav('compare', 'Compare')}
        </nav>
      </header>
      {!online && <p className="offline-bar" role="status">You’re offline. Saved products still work.</p>}
      <main id="main" ref={mainRef} tabIndex={-1} key={scanning ? '/' : route.path} className="screen">
        <Screen route={under} />
      </main>
      <footer className="foot">
        <p>
          Data: <a href="https://openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a> (
          <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL</a>)
        </p>
        <p>Facts, not medical advice.</p>
        <p><a href="#/about">About Sugar Spoons</a></p>
      </footer>
      {scanning && <Scanner params={route.params} />}
    </ToastProvider>
  );
}
