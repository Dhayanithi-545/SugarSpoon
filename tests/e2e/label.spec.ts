// "Read the label with a photo". The label reader endpoint is mocked with TEST DATA; nothing real is called.
import { test, expect, type Page } from '@playwright/test';
import { CODES, PIXEL, mockOff } from './fixtures';

const READER = 'https://npphpdhfkizrosvpwobm.supabase.co/functions/v1/sugar-label';
const photo = { name: 'label.png', mimeType: 'image/png', buffer: PIXEL };

async function mockReader(page: Page, answer: { status: number; body: unknown }, seen: Array<Record<string, unknown>> = []) {
  await page.route(READER, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
    }
    seen.push({ headers: route.request().headers(), body: route.request().postDataJSON() });
    return route.fulfill({
      status: answer.status,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify(answer.body),
    });
  });
  return seen;
}

test.beforeEach(async ({ page }) => {
  await mockOff(page);
});

test('photo of the label prefills the form, marked for checking, and needs confirming', async ({ page }) => {
  const seen = await mockReader(page, {
    status: 200,
    body: {
      ok: true,
      data: {
        sugars_per_100: 30, added_sugars_per_100: null, unit: 'g', serving_size: 20, pack_size: 200,
        product_name: 'TEST Coconut Laddoo', confidence: 'medium', notes: 'Added sugar not shown on label.',
      },
      meta: { ai_generated: true, provider: 'test', model: 'test-model', cached: false, request_id: 'test-1' },
    },
  });
  await page.goto(`./#/p/${CODES.missing}`);
  await expect(page.getByRole('heading', { name: "We couldn't find this product" })).toBeVisible();
  await page.getByLabel('Photo of the nutrition label').setInputFiles(photo);

  // Lands on the form with the reading
  await expect(page.getByRole('heading', { name: 'Type it from the label' })).toBeVisible();
  await expect(page.getByLabel('Barcode number (optional)')).toHaveValue(CODES.missing);
  await expect(page.getByLabel('Product name')).toHaveValue('TEST Coconut Laddoo');
  await expect(page.getByLabel('Sugar per 100 g', { exact: true })).toHaveValue('30');
  await expect(page.getByLabel('Whole pack in g (optional)')).toHaveValue('200');
  await expect(page.getByLabel('Added sugar per 100 g (optional)')).toHaveValue('');
  await expect(page.getByText('Read by AI — please check')).toHaveCount(5);
  await expect(page.getByText('Note from the reader: Added sugar not shown on label.')).toBeVisible();

  // The request: compressed photo as a JPEG data URL with the publishable key
  expect(seen).toHaveLength(1);
  const sent = seen[0] as { headers: Record<string, string>; body: { image: string } };
  expect(sent.headers.apikey).toBe('test-publishable-key');
  expect(sent.headers.authorization).toBe('Bearer test-publishable-key');
  expect(sent.body.image).toMatch(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);

  // Must confirm before saving
  await page.getByRole('button', { name: 'Save and show spoons' }).click();
  await expect(page.getByText('Please check the numbers against the label, then tick this box.')).toBeVisible();
  // Editing a field removes its AI mark
  await page.getByLabel('Sugar per 100 g', { exact: true }).fill('32');
  await expect(page.getByText('Read by AI — please check')).toHaveCount(4);
  await page.getByLabel('I checked these numbers against the label').check();
  await page.getByRole('button', { name: 'Save and show spoons' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'TEST Coconut Laddoo' })).toBeVisible();
  await expect(page.getByText('Typed by you — not checked')).toBeVisible();
  await expect(page.locator('.amount', { hasText: 'Whole pack' })).toContainText('About 16 spoons');
});

test('when the reader fails, a friendly message shows and the button goes away', async ({ page }) => {
  await mockReader(page, { status: 500, body: { ok: false, error: { code: 'internal', message: 'boom' } } });
  await page.goto('./#/add');
  await page.getByLabel('Photo of the nutrition label').setInputFiles(photo);
  await expect(page.getByRole('alert')).toContainText("reading the photo didn't work");
  await expect(page.getByRole('button', { name: 'Read the label with a photo' })).toHaveCount(0);
  // The form still works by hand
  await expect(page.getByLabel('Product name')).toBeVisible();
});

test('too many reads (429) is temporary: friendly message, button stays', async ({ page }) => {
  await mockReader(page, { status: 429, body: { ok: false, error: { code: 'rate_limited', message: 'Too many requests' } } });
  await page.goto('./#/add');
  await page.getByLabel('Photo of the nutrition label').setInputFiles(photo);
  await expect(page.getByRole('alert')).toContainText('Too many label reads right now, try again in a minute.');
  await expect(page.getByRole('button', { name: 'Read the label with a photo' })).toBeVisible();
});

test('a photo with no readable numbers asks for a better photo', async ({ page }) => {
  await mockReader(page, { status: 200, body: { ok: true, data: { sugars_per_100: null, added_sugars_per_100: null, unit: null, serving_size: null, pack_size: null, product_name: null, confidence: 'low', notes: 'Blurry' }, meta: { ai_generated: true } } });
  await page.goto('./#/add');
  await page.getByLabel('Photo of the nutrition label').setInputFiles(photo);
  await expect(page.getByRole('alert')).toContainText("couldn't find the sugar numbers");
  await expect(page.getByRole('button', { name: 'Read the label with a photo' })).toBeVisible();
  await expect(page.getByLabel('I checked these numbers against the label')).toHaveCount(0);
});

test('own Groq key: saved on the phone and used when the app reader is down', async ({ page }) => {
  const TEST_KEY = 'gsk_' + 'TESTKEY0'.repeat(5);
  await mockReader(page, { status: 503, body: { ok: false, error: { code: 'unavailable', message: 'down' } } });
  const groqCalls: Array<{ auth: string; body: Record<string, unknown> }> = [];
  await page.route('https://api.groq.com/openai/v1/chat/completions', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
    }
    groqCalls.push({ auth: route.request().headers().authorization, body: route.request().postDataJSON() });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ choices: [{ message: { content: '{"sugars_per_100": 11, "unit": "ml", "pack_size": 250, "product_name": "TEST Lemon Drink", "confidence": "high", "notes": null}' } }] }),
    });
  });

  await page.goto('./#/about');
  const keyBox = page.getByLabel('Groq API key — kept on this phone only');
  await keyBox.fill('not-a-key');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText("That doesn't look like a Groq key.")).toBeVisible();
  await keyBox.fill(TEST_KEY);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Key saved', { exact: true })).toBeVisible();
  await expect(page.getByText(/kept on this phone only/).first()).toBeVisible();

  await page.goto('./#/add');
  await page.getByLabel('Photo of the nutrition label').setInputFiles(photo);
  await expect(page.getByLabel('Product name')).toHaveValue('TEST Lemon Drink');
  await expect(page.getByLabel('Sugar per 100 ml', { exact: true })).toHaveValue('11');
  await expect(page.getByLabel('Whole pack in ml (optional)')).toHaveValue('250');
  expect(groqCalls).toHaveLength(1);
  expect(groqCalls[0].auth).toBe(`Bearer ${TEST_KEY}`);
  expect(groqCalls[0].body.model).toBe('qwen/qwen3.8-27b');

  // Removing the key works
  await page.goto('./#/about');
  await page.getByRole('button', { name: 'Remove key' }).click();
  await expect(page.getByLabel('Groq API key — kept on this phone only')).toBeVisible();
});
