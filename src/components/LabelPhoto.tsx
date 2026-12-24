import { useEffect, useRef, useState } from 'react';
import { onReaderChange, readLabelPhoto, readProblemText, readerAvailable } from '../labelReader';
import type { LabelReading } from '../labelRead';

/** "Read the label with a photo" button. Hidden when the reader isn't set up or has failed. */
export function LabelPhotoButton({ onRead, className = 'btn btn-ink' }: { onRead: (r: LabelReading) => void; className?: string }) {
  const [available, setAvailable] = useState(readerAvailable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => onReaderChange(() => setAvailable(readerAvailable())), []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    const r = await readLabelPhoto(file);
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
    if (r.ok) onRead(r.reading);
    else setError(readProblemText[r.reason]);
  }

  if (!available && !error) return null;
  return (
    <div className="label-photo">
      {available && (
        <>
          <button type="button" className={className} onClick={() => fileRef.current?.click()} disabled={busy} aria-describedby="label-photo-note">
            <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
              <path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
              <path d="M9 11h6M9 14h4" />
            </svg>
            {busy ? 'Reading the label…' : 'Read the label with a photo'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="visually-hidden"
            tabIndex={-1}
            aria-label="Photo of the nutrition label"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <p className="hint" id="label-photo-note">
            Take a clear photo of the nutrition table. It is sent to our label reader (it uses AI) to find the numbers;
            you check them before saving.
          </p>
        </>
      )}
      {busy && <p className="visually-hidden" role="status">Reading the label…</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
