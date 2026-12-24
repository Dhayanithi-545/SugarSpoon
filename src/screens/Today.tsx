import { store, type LogEntry } from '../db';
import { productLink, useSaved } from '../hooks';
import { SPOON_G, WHO_SPOONS, dayKey, formatGrams, formatHalf, lastDays, spoonWords } from '../sugar';
import { Spoon, SpoonRow } from '../components/Spoon';
import { BigWords } from './Result';

const WHO_URL = 'https://www.who.int/news/item/04-03-2015-who-calls-on-countries-to-reduce-sugars-intake-among-adults-and-children';

export function Today() {
  const days = lastDays(7);
  const today = dayKey();
  const [entries, ready] = useSaved(() => store.logForDays(days), [today], [] as LogEntry[]);
  const todays = entries.filter((e) => e.day === today);
  const total = todays.reduce((s, e) => s + e.grams, 0);
  const byDay = days.map((d) => ({ d, g: entries.filter((e) => e.day === d).reduce((s, e) => s + e.grams, 0) }));
  const maxSpoons = Math.max(WHO_SPOONS + 2, ...byDay.map((x) => x.g / SPOON_G));

  return (
    <div className="today">
      <h1 tabIndex={-1}>Today’s spoons</h1>
      {!ready ? null : todays.length === 0 ? (
        <section className="card empty">
          <div className="empty-art" aria-hidden="true">
            <Spoon fill={0} animate={false} />
          </div>
          <p><strong>Nothing logged today.</strong></p>
          <p>Scan something and tap <strong>“I had this”</strong> to add it here.</p>
          <a className="btn btn-jam" href="#/scan">Scan a barcode</a>
        </section>
      ) : (
        <>
          <section className="amount amount-big">
            <h2 className="amount-title">Total today</h2>
            <SpoonRow grams={total} markAt={WHO_SPOONS} label={`${spoonWords(total).text} of sugar today, ${formatGrams(total)}`} />
            <p className="amount-words">
              <BigWords text={spoonWords(total).text} /> <span className="grams">({formatGrams(total)} sugar)</span>
            </p>
            <p className="who-legend">
              <span className="who-swatch" aria-hidden="true" />
              <span>
                WHO: ideally under 6 spoons of free sugars a day.{' '}
                <a href={WHO_URL} target="_blank" rel="noopener noreferrer">WHO, 2015</a>
              </span>
            </p>
          </section>
          <p className="note">
            This counts <strong>total</strong> sugar from labels (including natural sugar in milk and fruit), while the
            WHO limit is for <strong>free</strong> sugars. So it’s a rough guide, not a score.
          </p>
          <section className="card">
            <h2>What you had</h2>
            <ul className="list">
              {todays.map((e) => (
                <li key={e.id} className="log-row">
                  <a className="li-main" href={productLink(e.productId)}>
                    <span className="li-name">{e.name}</span>
                    <span className="li-sub">
                      {e.kind === 'pack' ? 'Whole pack' : '1 serving'}, {spoonWords(e.grams).text.toLowerCase()} ({formatGrams(e.grams)})
                    </span>
                  </a>
                  <button type="button" className="icon-btn" aria-label={`Delete ${e.name}`} onClick={() => e.id && store.deleteLog(e.id)}>
                    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="text-link danger" onClick={() => confirm('Clear everything logged today?') && store.clearDay(today)}>
              Clear today
            </button>
          </section>
        </>
      )}

      <section className="card">
        <h2>Last 7 days</h2>
        <div className="bars" role="img" aria-label={byDay.map((x) => `${dayName(x.d, today)}: ${formatHalf(x.g / SPOON_G)} spoons`).join(', ')}>
          <span className="bars-line" style={{ bottom: `${(WHO_SPOONS / maxSpoons) * 100}%` }} aria-hidden="true" />
          {byDay.map((x) => (
            <div className="bar-col" key={x.d} aria-hidden="true">
              <span className="bar-num">{x.g > 0 ? formatHalf(x.g / SPOON_G) : ''}</span>
              <span className={`bar${x.g / SPOON_G > WHO_SPOONS ? ' over' : ''}`} style={{ height: `${(x.g / SPOON_G / maxSpoons) * 100}%` }} />
              <span className="bar-day">{dayName(x.d, today)}</span>
            </div>
          ))}
        </div>
        <p className="muted small">Spoons a day. The red line is 6 spoons. The day starts again at midnight.</p>
      </section>
    </div>
  );
}

function dayName(key: string, today: string) {
  if (key === today) return 'Today';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' });
}
