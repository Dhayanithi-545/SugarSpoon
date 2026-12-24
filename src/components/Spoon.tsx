import type { CSSProperties } from 'react';
import { SPOON_G, WHO_SPOONS } from '../sugar';

const HANDLE = 'M15 44 C17 62 16 82 14.5 98 Q20 110 25.5 98 C24 82 23 62 25 44 Z';
// Bowl inside: top at y=6.5, bottom at y=45.5
const BOWL_TOP = 6.5;
const BOWL_H = 39;

// Where sugar grains land in the bowl, and from how high they fall.
const GRAINS = [
  [17, 30], [23, 34], [20, 22], [14, 38], [26, 26], [19, 40], [22, 16],
];

interface SpoonProps {
  /** 0..1 how full the bowl is */
  fill: number;
  /** order in the row, used to stagger the pour */
  index?: number;
  animate?: boolean;
}

/** One teaspoon seen from above, with sugar clipped to the bowl. */
export function Spoon({ fill, index = 0, animate = true }: SpoonProps) {
  const f = Math.max(0, Math.min(1, fill));
  const top = BOWL_TOP + BOWL_H * (1 - f);
  const style = { '--i': index } as CSSProperties;
  const grains = animate && f > 0 ? GRAINS.slice(0, Math.max(2, Math.round(GRAINS.length * f))) : [];
  return (
    <svg className={`spoon${animate ? ' pour' : ''}`} viewBox="0 0 40 110" aria-hidden="true" style={style}>
      <path d={HANDLE} className="metal" />
      <ellipse cx="20" cy="26" rx="16" ry="22" className="metal" />
      <ellipse cx="20" cy="26" rx="13.5" ry="19.5" className="bowl" />
      {f > 0 && (
        <g clipPath="url(#ss-bowl)">
          <g className="sugar">
            <rect x="0" y={top} width="40" height={46 - top + 1} className="sugar-fill" />
            <rect x="0" y={top} width="40" height={46 - top + 1} fill="url(#ss-grain)" />
            {f >= 0.98 && <ellipse cx="20" cy="24" rx="9" ry="12" className="sugar-heap" />}
          </g>
        </g>
      )}
      <path d="M10 14 Q13 7 19 5.5" className="shine" />
      {grains.map(([x, y], g) => (
        <circle
          key={g}
          cx={x}
          cy={Math.max(y, top + 2)}
          r="1.5"
          className="grain"
          style={{ '--g': g } as CSSProperties}
        />
      ))}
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
  const spoons = Math.max(0, grams / SPOON_G);
  const count = spoons === 0 ? 1 : Math.ceil(spoons - 1e-9);
  const drawn = Math.min(count, max);
  const extra = count - drawn;
  const sizeClass =
    size === 'small' ? 'sz-s' : drawn <= 3 ? 'sz-xl' : drawn <= 6 ? 'sz-l' : drawn <= 16 ? 'sz-m' : 'sz-s';
  const items = [];
  for (let i = 0; i < drawn; i++) {
    if (markAt !== undefined && i === markAt) {
      items.push(
        <span className="mark" key="mark" aria-hidden="true">
          <span className="mark-tag">{markAt}</span>
        </span>,
      );
    }
    items.push(<Spoon key={i} index={i} fill={spoons - i} animate={animate} />);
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
    <div className="tray" role="img" aria-label={label}>
      <div className={`spoons ${sizeClass}`}>{items}</div>
      {extra > 0 && <p className="more">+{extra} more {extra === 1 ? 'spoon' : 'spoons'}</p>}
    </div>
  );
}

export function SpoonKey() {
  return (
    <p className="key">
      <Spoon fill={1} animate={false} />
      <span>
        1 spoon = <strong>4 g</strong> of sugar
      </span>
    </p>
  );
}

export { WHO_SPOONS };
