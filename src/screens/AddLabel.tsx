import { useEffect, useRef, useState, type FormEvent } from 'react';
import { store } from '../db';
import { go, productLink } from '../hooks';
import { manualToProduct, validateManual, type ManualErrors, type ManualField, type ManualInput } from '../sugar';
import type { LabelReading, ReadField } from '../labelRead';
import { takePendingReading } from '../labelReader';
import { LabelPhotoButton } from '../components/LabelPhoto';

const CONFIDENCE_TEXT = { high: 'The reader was fairly sure.', medium: 'The reader was not fully sure.', low: 'The reader was unsure. Check every number.' };

export function AddLabel({ params }: { params: URLSearchParams }) {
  const editId = params.get('edit') || '';
  const [form, setForm] = useState<ManualInput>({
    name: params.get('name') || '',
    code: params.get('code') || '',
    unit: 'g',
    sugar: '', added: '', serving: '', pack: '',
  });
  const [errors, setErrors] = useState<ManualErrors>({});
  // Fields filled by the label reader, still unchanged by the person
  const [aiFields, setAiFields] = useState<Set<ReadField>>(new Set());
  const [aiInfo, setAiInfo] = useState<Pick<LabelReading, 'confidence' | 'notes'> | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [confirmError, setConfirmError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  function applyReading(r: LabelReading) {
    setForm((f) => ({ ...f, ...r.form, name: r.form.name && !f.name ? r.form.name : f.name || r.form.name || '' }));
    setAiFields(new Set(r.read.filter((k) => k !== 'name' || !form.name)));
    setAiInfo({ confidence: r.confidence, notes: r.notes });
    setConfirmed(false);
    setErrors({});
    setTimeout(() => document.getElementById('ai-summary')?.focus(), 50);
  }

  useEffect(() => {
    const pending = takePendingReading();
    if (pending) applyReading(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!editId) return;
    store.getMine(editId).then((p) => {
      if (!p?.input) return;
      const v = p.input;
      const s = (n: number | null) => (n === null ? '' : String(n));
      setForm({ name: v.name, code: v.code, unit: v.unit, sugar: s(v.sugar), added: s(v.added), serving: s(v.serving), pack: s(v.pack) });
    });
  }, [editId]);

  const set = (k: ManualField) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (aiFields.has(k as ReadField)) {
      const next = new Set(aiFields);
      next.delete(k as ReadField);
      setAiFields(next);
    }
  };
  const u = form.unit === 'ml' ? 'ml' : 'g';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = validateManual(form);
    setErrors(r.errors);
    const needConfirm = !!aiInfo && !confirmed;
    setConfirmError(needConfirm ? 'Please check the numbers against the label, then tick this box.' : '');
    if (!r.ok || !r.value || needConfirm) {
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    const id = editId || (r.value.code ? `m-${r.value.code}` : `m-${Date.now().toString(36)}`);
    await store.putMine(manualToProduct(r.value, id, new Date().toISOString()));
    go(productLink(id), true);
  }

  const aiTag = (k: ReadField) =>
    aiFields.has(k) ? <span className="ai-tag" id={`f-${k}-ai`}>Read by AI — please check</span> : null;

  const field = (k: ManualField, label: string, hint: string, props: Record<string, unknown> = {}) => {
    const ai = aiFields.has(k as ReadField);
    return (
      <div className={`field${ai ? ' ai-read' : ''}`}>
        <label htmlFor={`f-${k}`}>{label}</label>
        {aiTag(k as ReadField)}
        {hint && <p className="hint" id={`f-${k}-hint`}>{hint}</p>}
        <input
          id={`f-${k}`}
          name={k}
          value={form[k] ?? ''}
          onChange={set(k)}
          aria-invalid={!!errors[k]}
          aria-describedby={[ai ? `f-${k}-ai` : '', hint ? `f-${k}-hint` : '', errors[k] ? `f-${k}-err` : ''].filter(Boolean).join(' ') || undefined}
          autoComplete="off"
          {...props}
        />
        {errors[k] && <p className="field-error" id={`f-${k}-err`}>{errors[k]}</p>}
      </div>
    );
  };

  const num = { inputMode: 'decimal', enterKeyHint: 'next' };
  return (
    <div className="add">
      <h1 tabIndex={-1}>{editId ? 'Edit your numbers' : 'Type it from the label'}</h1>
      <p className="lead">
        Find the nutrition table on the pack. We'll work out the spoons. This is saved <strong>only on this phone</strong> and
        marked "not checked" — kept private so a typing mistake can't mislead anyone.
      </p>
      {!editId && <LabelPhotoButton onRead={applyReading} className="btn btn-ink btn-wide" />}
      {aiInfo && (
        <div className="ai-summary" id="ai-summary" tabIndex={-1} role="status">
          <p>
            <strong>We filled in what we could read.</strong> The numbers marked “Read by AI” can be wrong — please check
            each one against the label.
            {aiInfo.confidence && ` ${CONFIDENCE_TEXT[aiInfo.confidence]}`}
          </p>
          {aiInfo.notes && <p className="ai-notes">Note from the reader: {aiInfo.notes}</p>}
        </div>
      )}
      <form ref={formRef} onSubmit={submit} noValidate className="card form">
        {field('name', 'Product name', '', { required: true, enterKeyHint: 'next' })}
        {field('code', 'Barcode number (optional)', 'The numbers under the barcode.', { inputMode: 'numeric' })}
        <fieldset className={`field${aiFields.has('unit') ? ' ai-read' : ''}`}>
          <legend>Is it food or a drink?</legend>
          {aiTag('unit')}
          <div className="segmented">
            <label className={u === 'g' ? 'on' : ''}>
              <input type="radio" name="unit" value="g" checked={u === 'g'} onChange={set('unit')} /> Food (grams)
            </label>
            <label className={u === 'ml' ? 'on' : ''}>
              <input type="radio" name="unit" value="ml" checked={u === 'ml'} onChange={set('unit')} /> Drink (ml)
            </label>
          </div>
        </fieldset>
        {field('sugar', `Sugar per 100 ${u}`, `Look for "Total sugars" or "Sugars" in the 100 ${u} column.`, { ...num, required: true })}
        {field('added', `Added sugar per 100 ${u} (optional)`, 'Only if the label shows it.', num)}
        {field('serving', `Serving size in ${u} (optional)`, 'Often written as "per serve" or "serving size".', num)}
        {field('pack', `Whole pack in ${u} (optional)`, 'The net weight or volume, e.g. 45 g or 200 ml.', num)}
        {aiInfo && (
          <div className="field">
            <label className="check">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => {
                  setConfirmed(e.target.checked);
                  if (e.target.checked) setConfirmError('');
                }}
                aria-invalid={!!confirmError}
                aria-describedby={confirmError ? 'f-confirm-err' : undefined}
              />
              <span>I checked these numbers against the label</span>
            </label>
            {confirmError && <p className="field-error" id="f-confirm-err">{confirmError}</p>}
          </div>
        )}
        <button type="submit" className="btn btn-jam btn-xl">Save and show spoons</button>
      </form>
    </div>
  );
}
