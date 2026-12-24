import { useEffect, useId, useState, type FormEvent } from 'react';
import { getOwnKey, hasGateway, onReaderChange, setOwnKey } from '../labelReader';
import { looksLikeGroqKey } from '../labelRead';
import { useToast } from '../hooks';

/** Optional: the person's own Groq key for "Read the label with a photo". Kept on this phone only. */
export function GroqKeyField() {
  const id = useId();
  const toast = useToast();
  const [saved, setSaved] = useState(getOwnKey);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  useEffect(() => onReaderChange(() => setSaved(getOwnKey())), []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!looksLikeGroqKey(value)) {
      setError("That doesn't look like a Groq key. Groq keys start with gsk_.");
      return;
    }
    setError('');
    await setOwnKey(value);
    setValue('');
    toast('Key saved on this phone');
  }

  return (
    <div className="groq-key">
      <p className="switch-title">Use my own Groq key (optional)</p>
      <p className="switch-sub">
        For “Read the label with a photo”.{' '}
        {hasGateway
          ? 'This app already has a label reader; your key is only used if that is not working.'
          : 'This copy of the app has no label reader set up, so the button only appears with your own key.'}{' '}
        Get a free key at <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer">console.groq.com</a>.
      </p>
      {saved ? (
        <div className="key-saved">
          <p>
            <strong>Key saved</strong> (ends in …{saved.slice(-4)}) — kept on this phone only.
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => setOwnKey('').then(() => toast('Key removed'))}>
            Remove key
          </button>
        </div>
      ) : (
        <form onSubmit={save} noValidate className="key-form">
          <label htmlFor={id}>Groq API key — kept on this phone only</label>
          <div className="search-row">
            <input
              id={id}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="gsk_…"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-err` : undefined}
            />
            <button type="submit" className="btn btn-ink">Save</button>
          </div>
          {error && <p className="field-error" id={`${id}-err`}>{error}</p>}
          <p className="hint">The key is stored in this browser and sent only to Groq, together with your label photo.</p>
        </form>
      )}
    </div>
  );
}
