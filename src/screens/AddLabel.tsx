import { useEffect, useRef, useState, type FormEvent } from 'react';
import { store } from '../db';
import { go, productLink } from '../hooks';
import { manualToProduct, validateManual, type ManualErrors, type ManualField, type ManualInput } from '../sugar';

export function AddLabel({ params }: { params: URLSearchParams }) {
  const editId = params.get('edit') || '';
  const [form, setForm] = useState<ManualInput>({
    name: params.get('name') || '',
    code: params.get('code') || '',
    unit: 'g',
    sugar: '', added: '', serving: '', pack: '',
  });
  const [errors, setErrors] = useState<ManualErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!editId) return;
    store.getMine(editId).then((p) => {
      if (!p?.input) return;
      const v = p.input;
      const s = (n: number | null) => (n === null ? '' : String(n));
      setForm({ name: v.name, code: v.code, unit: v.unit, sugar: s(v.sugar), added: s(v.added), serving: s(v.serving), pack: s(v.pack) });
    });
  }, [editId]);

  const set = (k: ManualField) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const u = form.unit === 'ml' ? 'ml' : 'g';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = validateManual(form);
    setErrors(r.errors);
    if (!r.ok || !r.value) {
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    const id = editId || (r.value.code ? `m-${r.value.code}` : `m-${Date.now().toString(36)}`);
    await store.putMine(manualToProduct(r.value, id, new Date().toISOString()));
    go(productLink(id), true);
  }

  const field = (k: ManualField, label: string, hint: string, props: Record<string, unknown> = {}) => (
    <div className="field">
      <label htmlFor={`f-${k}`}>{label}</label>
      {hint && <p className="hint" id={`f-${k}-hint`}>{hint}</p>}
      <input
        id={`f-${k}`}
        name={k}
        value={form[k] ?? ''}
        onChange={set(k)}
        aria-invalid={!!errors[k]}
        aria-describedby={[hint ? `f-${k}-hint` : '', errors[k] ? `f-${k}-err` : ''].filter(Boolean).join(' ') || undefined}
        autoComplete="off"
        {...props}
      />
      {errors[k] && <p className="field-error" id={`f-${k}-err`}>{errors[k]}</p>}
    </div>
  );

  const num = { inputMode: 'decimal', enterKeyHint: 'next' };
  return (
    <div className="add">
      <h1 tabIndex={-1}>{editId ? 'Edit your numbers' : 'Type it from the label'}</h1>
      <p className="lead">
        Find the nutrition table on the pack. We'll work out the spoons. This is saved <strong>only on this phone</strong> and
        marked "not checked" — kept private so a typing mistake can't mislead anyone.
      </p>
      <form ref={formRef} onSubmit={submit} noValidate className="card form">
        {field('name', 'Product name', '', { required: true, enterKeyHint: 'next' })}
        {field('code', 'Barcode number (optional)', 'The numbers under the barcode.', { inputMode: 'numeric' })}
        <fieldset className="field">
          <legend>Is it food or a drink?</legend>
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
        <button type="submit" className="btn btn-jam btn-xl">Save and show spoons</button>
      </form>
    </div>
  );
}
