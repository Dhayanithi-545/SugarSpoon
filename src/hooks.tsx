import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Hash routes, so the back button works and the site runs from any folder.

export interface Route {
  path: string;
  parts: string[];
  params: URLSearchParams;
}

function readRoute(): Route {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  return { path, parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query) };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(to: string, replace = false) {
  const hash = to.startsWith('#') ? to : `#${to}`;
  if (replace) location.replace(hash);
  else location.hash = hash;
}

export function productLink(id: string) {
  return `#/p/${encodeURIComponent(id)}`;
}

// ---------------------------------------------------------------------------
// Re-read saved data whenever it changes.

export function useSaved<T>(read: () => Promise<T>, deps: unknown[], initial: T): [T, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const readRef = useRef(read);
  readRef.current = read;
  useEffect(() => {
    let live = true;
    const run = () =>
      readRef.current().then((v) => {
        if (live) {
          setValue(v);
          setReady(true);
        }
      });
    run();
    window.addEventListener('ss-change', run);
    return () => {
      live = false;
      window.removeEventListener('ss-change', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return [value, ready];
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  return online;
}

// ---------------------------------------------------------------------------
// Small messages at the bottom of the screen.

const ToastContext = createContext<(msg: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState('');
  const [key, setKey] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const clear = () => setMsg('');
    window.addEventListener('hashchange', clear);
    return () => window.removeEventListener('hashchange', clear);
  }, []);
  const show = useCallback((m: string) => {
    setMsg(m);
    setKey((k) => k + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(''), 2800);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-zone" role="status" aria-live="polite">
        {msg && (
          <div className="toast" key={key}>
            {msg}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
