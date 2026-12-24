import { useLayoutEffect, useRef } from 'react';
import { SPOON_G, WHO_SPOONS } from '../sugar';
import { startPour } from '../pour';

// A real teaspoon seen from above (viewBox 40 x 120): egg-shaped bowl with depth, slim neck,
// flat paddle end. Steel, sugar and crystal fills are shared defs in index.html.
const INNER_TOP = 6;
const INNER_BOTTOM = 41.4;
const INNER_H = INNER_BOTTOM - INNER_TOP;
// The inner bowl is close to an ellipse centred at (20, 23.7) with radii 11.3 x 17.7.
const halfWidthAt = (y: number) => {
  const t = (y - 23.7) / 17.7;
  return t >= 1 || t <= -1 ? 0 : 11.3 * Math.sqrt(1 - t * t);
};
// The full heap: slightly bigger than the inner bowl, so it domes over the rim.
const HEAP = 'M20 4.6 C29.4 4.6 33.4 13.6 32.6 25 C31.9 35.4 26.4 42.6 20 42.6 C13.6 42.6 8.1 35.4 7.4 25 C6.6 13.6 10.6 4.6 20 4.6 Z';
const TWINKLES: Array<[number, number, number]> = [[15, 14, 2.2], [24.5, 22, 1.7], [17.5, 32, 1.4]];
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`;

interface SpoonProps {
  /** 0..1 how full the bowl is */
  fill: number;
}

/** One teaspoon with granulated sugar. The pour (if any) is run by startPour on the row. */
export function Spoon({ fill }: SpoonProps) {
  const f = Math.max(0, Math.min(1, fill));
  const full = f >= 0.98;
  const top = INNER_BOTTOM - INNER_H * f;
  const hw = halfWidthAt(top);
  return (
    <svg className="spoon" viewBox="0 0 40 120" aria-hidden="true" data-fill={f.toFixed(2)}>
      <g className="spoon-shadow" transform="translate(1.6 2.8)">
        <use href="#ss-handle-shape" />
        <use href="#ss-bowl-shape" />
      </g>
      <use href="#ss-handle-shape" className="steel" />
      <use href="#ss-bowl-shape" className="steel" />
      <path
        className="bowl"
        d="M20 6 C28.3 6 32 14 31.3 25 C30.6 34.6 25.6 41.4 20 41.4 C14.4 41.4 9.4 34.6 8.7 25 C8 14 11.7 6 20 6 Z"
      />
      {f > 0 && (
        <g className="sugar">
          <g clipPath="url(#ss-bowl)">
            <rect x="0" y={top} width="40" height={INNER_BOTTOM - top + 1} className="sugar-body" />
            <rect x="0" y={top} width="40" height={INNER_BOTTOM - top + 1} className="sugar-crystals" />
            <rect x="0" y={top} width="40" height={INNER_BOTTOM - top + 1} className="sugar-crystals-2" />
            <path d="M20 6 C28.3 6 32 14 31.3 25 C30.6 34.6 25.6 41.4 20 41.4 C14.4 41.4 9.4 34.6 8.7 25 C8 14 11.7 6 20 6 Z" className="sugar-rim" />
            {!full && hw > 1 && <ellipse cx="20" cy={top} rx={hw} ry={Math.min(2.4, hw / 3)} className="sugar-top" />}
          </g>
          {full && (
            <>
              <path d={HEAP} className="sugar-body" />
              <path d={HEAP} className="sugar-crystals" />
              <path d={HEAP} className="sugar-crystals-2" />
              <ellipse cx="17.5" cy="19" rx="6.5" ry="9" className="sugar-light" />
              {TWINKLES.map(([x, y, r]) => (
                <path key={`${x}-${y}`} d={star(x, y, r)} className="twinkle" />
              ))}
            </>
          )}
        </g>
      )}
      <path d="M9.2 15.5 C10.8 9.2 14.4 5.6 20 4.6" className="shine" />
      <path d="M16.4 101 C16.7 90 18.2 76 18.8 63" className="shine thin" />
    </svg>
  );
}

interface RowProps {
  grams: number;
  /** most spoons to draw before "+N more" */
  max?: number;
  /** draw a marked line after this many spoons */
  markAt?: number;
  label: string;
  size?: 'auto' | 'small';
  animate?: boolean;
}

/** A tray of spoons filling up. The picture is hidden from screen readers; `label` says it in words. */
export function SpoonRow({ grams, max = 60, markAt, label, size = 'auto', animate = true }: RowProps) {
  const trayRef = useRef<HTMLDivElement>(null);
  const spoons = Math.max(0, grams / SPOON_G);
  const count = spoons === 0 ? 1 : Math.ceil(spoons - 1e-9);
  const drawn = Math.min(count, max);
  const extra = count - drawn;
  const sizeClass =
    size === 'small' ? 'sz-s' : drawn <= 3 ? 'sz-xl' : drawn <= 6 ? 'sz-l' : drawn <= 16 ? 'sz-m' : 'sz-s';

  useLayoutEffect(() => {
    const el = trayRef.current;
    if (!el || !animate) return;
    return startPour(el);
  }, [grams, animate]);

  const items = [];
  for (let i = 0; i < drawn; i++) {
    if (markAt !== undefined && i === markAt) {
      items.push(
        <span className="mark" key="mark" aria-hidden="true">
          <span className="mark-tag">{markAt}</span>
        </span>,
      );
    }
    items.push(<Spoon key={i} fill={spoons - i} />);
  }
  if (markAt !== undefined && drawn <= markAt) {
    // Show where the line would be, even when under it.
    items.push(
      <span className="mark ghost" key="mark" aria-hidden="true">
        <span className="mark-tag">{markAt}</span>
      </span>,
    );
  }
  return (
    <div className="tray pour-host" role="img" aria-label={label} ref={trayRef}>
      <div className={`spoons ${sizeClass}`}>{items}</div>
      {extra > 0 && <p className="more">+{extra} more {extra === 1 ? 'spoon' : 'spoons'}</p>}
    </div>
  );
}

/** A few spoons that pour once when they come into view (home screen). */
export function PourGroup({ fills, className }: { fills: number[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (ref.current ? startPour(ref.current) : undefined), []);
  return (
    <div className={`pour-host ${className ?? ''}`} ref={ref} aria-hidden="true">
      {fills.map((f, i) => (
        <Spoon key={i} fill={f} />
      ))}
    </div>
  );
}

export function SpoonKey() {
  return (
    <p className="key">
      <Spoon fill={1} />
      <span>
        1 spoon = <strong>4 g</strong> of sugar
      </span>
    </p>
  );
}

export { WHO_SPOONS };
