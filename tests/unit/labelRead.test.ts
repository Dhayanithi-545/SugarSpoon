// Unit tests for src/labelRead.ts. Readings below are TEST DATA shaped like the label reader's answer.
import { test, assert } from 'vitest';
import { base64Bytes, readerConfig, readingToForm } from '../../src/labelRead';

test('reader is only offered when both settings are present', () => {
  assert.deepEqual(readerConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co/', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' }), {
    url: 'https://abc.supabase.co/functions/v1/sugar-label',
    key: 'k',
  });
  assert.equal(readerConfig({}), null);
  assert.equal(readerConfig({ VITE_SUPABASE_URL: 'https://abc.supabase.co' }), null);
  assert.equal(readerConfig({ VITE_SUPABASE_PUBLISHABLE_KEY: 'k' }), null);
  assert.equal(readerConfig({ VITE_SUPABASE_URL: 'http://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' }), null);
});

test('a full reading fills the form and marks every field', () => {
  const r = readingToForm({
    sugars_per_100: 25.5, added_sugars_per_100: 25, unit: 'g', serving_size: 15, pack_size: 45,
    product_name: '  TEST  Biscuit ', confidence: 'high', notes: 'Clear photo',
  })!;
  assert.deepEqual(r.form, { unit: 'g', sugar: '25.5', added: '25', pack: '45', serving: '15', name: 'TEST Biscuit' });
  assert.deepEqual([...r.read].sort(), ['added', 'name', 'pack', 'serving', 'sugar', 'unit']);
  assert.equal(r.confidence, 'high');
  assert.equal(r.notes, 'Clear photo');
});

test('nulls and impossible values are left for the person to type', () => {
  const r = readingToForm({
    sugars_per_100: 12, added_sugars_per_100: 30, unit: 'ml', serving_size: 500, pack_size: 200,
    product_name: null, confidence: 0.4, notes: null,
  })!;
  assert.deepEqual(r.form, { unit: 'ml', sugar: '12', pack: '200' });
  assert.equal(r.confidence, 'low');
  assert.equal(r.notes, '');
  assert.equal(readingToForm({ sugars_per_100: 140, unit: 'g' }), null);
  assert.equal(readingToForm({ sugars_per_100: null, added_sugars_per_100: null, unit: 'g' }), null);
  assert.equal(readingToForm(null), null);
  assert.equal(readingToForm('oops'), null);
  assert.equal(readingToForm({ sugars_per_100: '4,5 g', unit: 'kg' })!.form.sugar, '4.5');
  assert.equal(readingToForm({ sugars_per_100: '4,5 g', unit: 'kg' })!.form.unit, undefined);
  assert.equal(readingToForm({ sugars_per_100: 5, confidence: 0.9 })!.confidence, 'high');
});

test('base64 size', () => {
  assert.equal(base64Bytes('YWJj'), 3);
  assert.equal(base64Bytes('YWI='), 2);
  assert.equal(base64Bytes('YQ=='), 1);
});

test('own Groq key: key check, request shape and answer parsing', async () => {
  const { looksLikeGroqKey, groqRequestBody, parseGroqAnswer, GROQ_VISION_MODEL } = await import('../../src/labelRead');
  assert.equal(looksLikeGroqKey('gsk_' + 'a'.repeat(40)), true);
  assert.equal(looksLikeGroqKey('sk-123'), false);
  assert.equal(looksLikeGroqKey(''), false);

  const body = groqRequestBody('QUJD');
  assert.equal(body.model, GROQ_VISION_MODEL);
  assert.deepEqual(body.response_format, { type: 'json_object' });
  assert.equal(body.messages[0].content[1].image_url!.url, 'data:image/jpeg;base64,QUJD');

  const answer = (content: unknown) => ({ choices: [{ message: { content } }] });
  assert.deepEqual(parseGroqAnswer(answer('{"sugars_per_100": 12, "unit": "ml"}')), { sugars_per_100: 12, unit: 'ml' });
  assert.deepEqual(parseGroqAnswer(answer('<think>hmm {x}</think>\n```json\n{"sugars_per_100": 3}\n```')), { sugars_per_100: 3 });
  assert.equal(parseGroqAnswer(answer('no json here')), null);
  assert.equal(parseGroqAnswer(answer('{broken')), null);
  assert.equal(parseGroqAnswer({}), null);
});

test('gateway answer is unwrapped; only real outages switch it off', async () => {
  const { unwrapGatewayAnswer, gatewayDown, readingToForm } = await import('../../src/labelRead');
  const wrapped = {
    ok: true,
    data: { sugars_per_100: 25.5, added_sugars_per_100: null, unit: 'g', serving_size: 15, pack_size: 45, product_name: 'TEST Biscuit', confidence: 'high', notes: null },
    meta: { ai_generated: true, provider: 'groq', model: 'test-model', cached: false, request_id: 'test-1' },
  };
  const u = unwrapGatewayAnswer(wrapped);
  assert.equal(u.ok, true);
  assert.equal(readingToForm(u.ok ? u.reading : null)!.form.sugar, '25.5');
  assert.deepEqual(unwrapGatewayAnswer({ ok: false, error: { code: 'rate_limited', message: 'slow down' } }), { ok: false, code: 'rate_limited' });
  assert.deepEqual(unwrapGatewayAnswer({ sugars_per_100: 3 }), { ok: false, code: 'bad_response' });
  assert.deepEqual(unwrapGatewayAnswer(null), { ok: false, code: 'bad_response' });
  assert.equal(gatewayDown(null), true);
  assert.equal(gatewayDown(503), true);
  assert.equal(gatewayDown(404), true);
  assert.equal(gatewayDown(429), false);
  assert.equal(gatewayDown(400), false);
});
