// The sugar pour: grains fall into each spoon, the heap rises, then a small glint.
// One canvas per tray, a capped number of grains, requestAnimationFrame only while on screen.
// Spoons switch state through data-state (empty -> filling -> full); CSS animates the heap
// with transform and the glint with opacity. Reduced motion shows the final state at once.

interface Grain {
  x0: number; y0: number; x1: number; y1: number;
  start: number; dur: number; size: number;
}

interface SpoonPlan {
  el: SVGSVGElement;
  fillAt: number;
  fullAt: number;
  state: 'empty' | 'filling' | 'full';
}

const FALL_MS = 340;
const SPOON_WINDOW = 260; // grains for one spoon arrive over this time
const FILL_DELAY = 170;
const FILL_MS = 520;
const MAX_STAGGER = 120;
const TOTAL_BUDGET = 1300; // the last spoon starts by then, so the whole pour ends in about 2 s

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isLowEnd() {
  const n = navigator as Navigator & { deviceMemory?: number };
  return (n.hardwareConcurrency || 8) <= 4 || (n.deviceMemory !== undefined && n.deviceMemory <= 2);
}

function finish(spoons: Iterable<SVGSVGElement>) {
  for (const s of spoons) s.dataset.state = 'full';
}

/** Starts the pour for every filled spoon inside `host`. Returns a cleanup function. */
export function startPour(host: HTMLElement): () => void {
  const all = [...host.querySelectorAll<SVGSVGElement>('svg.spoon')];
  const filled = all.filter((s) => Number(s.dataset.fill) > 0);
  if (!filled.length || reducedMotion() || typeof requestAnimationFrame !== 'function') {
    finish(all);
    return () => {};
  }

  host.dataset.pour = 'on';
  for (const s of all) s.dataset.state = Number(s.dataset.fill) > 0 ? 'empty' : 'full';

  const lite = isLowEnd();
  const stagger = Math.min(MAX_STAGGER, TOTAL_BUDGET / Math.max(1, filled.length));
  const cap = lite ? 60 : 160;
  const perSpoon = Math.max(2, Math.min(lite ? 5 : 12, Math.floor(cap / filled.length)));

  const plans: SpoonPlan[] = filled.map((el, i) => ({
    el,
    fillAt: i * stagger + FILL_DELAY,
    fullAt: i * stagger + FILL_DELAY + FILL_MS,
    state: 'empty',
  }));
  const endAt = plans[plans.length - 1].fullAt + 60;

  // Canvas over the tray
  const canvas = document.createElement('canvas');
  canvas.className = 'pour-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let grains: Grain[] = [];
  let dpr = 1;

  const layout = () => {
    const box = host.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(box.width * dpr));
    canvas.height = Math.max(1, Math.round(box.height * dpr));
    grains = [];
    filled.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const cx = r.left - box.left + r.width / 2;
      const bowlY = r.top - box.top + r.height * (24 / 120);
      const bowlW = r.width * 0.5;
      const fill = Math.min(1, Number(el.dataset.fill));
      const n = Math.max(2, Math.round(perSpoon * (0.5 + fill / 2)));
      for (let g = 0; g < n; g++) {
        const x1 = cx + (Math.random() - 0.5) * bowlW;
        const y1 = bowlY + (Math.random() - 0.3) * r.height * 0.12;
        grains.push({
          x0: cx + (Math.random() - 0.5) * bowlW * 0.35,
          y0: Math.max(-4, y1 - 50 - Math.random() * 50),
          x1,
          y1,
          start: i * stagger + (g / n) * SPOON_WINDOW,
          dur: FALL_MS * (0.8 + Math.random() * 0.4),
          size: (1.3 + Math.random() * 1.2) * (r.width / 40),
        });
      }
    });
  };
  layout();

  let colour = '';
  if (ctx) {
    const token = getComputedStyle(host).getPropertyValue('--color-sugar-1').trim();
    ctx.fillStyle = '#000';
    ctx.fillStyle = token || '';
    colour = ctx.fillStyle === '#000000' ? 'rgb(255, 252, 244)' : ctx.fillStyle; // older browsers without oklch
  }

  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let visible = false;
  let done = false;
  let slowFrames = 0;
  let frames = 0;

  const draw = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = colour;
    for (const g of grains) {
      const t = (elapsed - g.start) / g.dur;
      if (t <= 0 || t >= 1) continue;
      const e = t * t; // falling: ease in
      const x = g.x0 + (g.x1 - g.x0) * t;
      const y = g.y0 + (g.y1 - g.y0) * e;
      ctx.globalAlpha = t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1;
      const s = g.size * dpr;
      ctx.fillRect(x * dpr - s / 2, y * dpr - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  };

  const step = (now: number) => {
    if (done) return;
    if (last) {
      const dt = Math.min(64, now - last);
      elapsed += dt;
      // Frame-time check: if the phone struggles, drop half the grains once.
      frames++;
      if (dt > 28) slowFrames++;
      if (frames === 12 && slowFrames >= 6) grains = grains.filter((_, i) => i % 2 === 0);
    }
    last = now;
    for (const p of plans) {
      if (p.state === 'empty' && elapsed >= p.fillAt) {
        p.state = 'filling';
        p.el.dataset.state = 'filling';
      }
      if (p.state === 'filling' && elapsed >= p.fullAt) {
        p.state = 'full';
        p.el.dataset.state = 'full';
      }
    }
    draw();
    if (elapsed >= endAt) {
      stop();
      return;
    }
    raf = requestAnimationFrame(step);
  };

  const play = () => {
    if (done || raf) return;
    last = 0;
    raf = requestAnimationFrame(step);
  };
  const pause = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  function stop() {
    done = true;
    pause();
    io?.disconnect();
    finish(all);
    canvas.remove();
  }

  // Run only while the tray is on screen; start when it first appears.
  let io: IntersectionObserver | null = null;
  let firstReport = true;
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (firstReport) {
          firstReport = false;
          // Off screen when the page opened: show the result, don't make people wait for it.
          if (!visible) {
            stop();
            return;
          }
        }
        if (visible) play();
        else pause();
      },
      { threshold: 0.2 },
    );
    io.observe(host);
  } else {
    play();
  }

  return () => {
    if (!done) stop();
  };
}
