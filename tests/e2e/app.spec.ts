// Browser tests. Open Food Facts calls are answered with TEST DATA from ./fixtures.ts.
import { test, expect, type Page } from '@playwright/test';
import { CODES, mockOff } from './fixtures';

async function findByNumber(page: Page, code: string) {
  await page.getByLabel('Or type a name or barcode number').fill(code);
  await page.getByRole('button', { name: 'Find' }).click();
}

test.beforeEach(async ({ page }) => {
  await mockOff(page);
});

test('barcode lookup shows serving and pack spoons in plain words', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'How much sugar is in it?' })).toBeVisible();
  await findByNumber(page, CODES.biscuit);

  await expect(page.getByRole('heading', { level: 1, name: 'TEST Parle-G Biscuit' })).toBeVisible();
  const serving = page.locator('.amount', { hasText: 'One serving' });
  await expect(serving.locator('.amount-title')).toHaveText('One serving15 g');
  await expect(serving).toContainText('About 1 spoon');
  await expect(serving).toContainText('(3.8 g sugar)');
  const pack = page.locator('.amount', { hasText: 'Whole pack' });
  await expect(pack.locator('.amount-title')).toHaveText('Whole pack45 g');
  await expect(pack).toContainText('About 3 spoons');
  await expect(pack.locator('.spoon')).toHaveCount(3);
  await expect(page.getByText('1 spoon = 4 g of sugar').first()).toBeVisible();
  await expect(page.getByText(/Added sugar:.*about 3 spoons per pack/)).toBeVisible();
  await expect(page.getByText('Nutri-Score D')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Food Facts' }).first()).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`#/p/${CODES.biscuit}$`));

  // Drinks are shown per bottle in ml, with no serving size guessed
  await page.goto(`./#/p/${CODES.drink}`);
  await expect(page.locator('.amount', { hasText: 'Whole bottle' }).locator('.amount-title')).toHaveText('Whole bottle300 ml');
  await expect(page.locator('.amount', { hasText: 'Whole bottle' })).toContainText('About 10 spoons');
  await expect(page.locator('.amount', { hasText: 'One serving' })).toContainText('Serving size not given');
  await expect(page.getByText('Added sugar: unknown')).toBeVisible();

  // Product with no sugar figure
  await page.goto(`./#/p/${CODES.noSugar}`);
  await expect(page.getByRole('heading', { name: 'Sugar: unknown' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Type it from the label' })).toBeVisible();
});

test('search by name lists results', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Or type a name or barcode number').fill('mango');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByRole('button', { name: /TEST Parle-G Biscuit/ })).toContainText('Parle45gm');
  await page.getByRole('button', { name: /TEST Mango Drink/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'TEST Mango Drink' })).toBeVisible();
});

test('not found leads to typing from the label, saved with a badge', async ({ page }) => {
  await page.goto('./');
  await findByNumber(page, CODES.missing);
  await expect(page.getByRole('heading', { name: "We couldn't find this product" })).toBeVisible();
  await expect(page.getByRole('link', { name: /Add it to Open Food Facts/ })).toHaveAttribute('href', new RegExp(CODES.missing));
  await page.getByRole('link', { name: 'Type it from the label' }).click();

  await expect(page.getByLabel('Barcode number (optional)')).toHaveValue(CODES.missing);
  await page.getByRole('button', { name: 'Save and show spoons' }).click();
  await expect(page.getByText('Please type the product name.')).toBeVisible();
  await expect(page.getByText(/Please type the sugar for 100 g/)).toBeVisible();

  await page.getByLabel('Product name').fill('Home Test Laddoo');
  await page.getByLabel('Sugar per 100 g', { exact: true }).fill('30');
  await page.getByLabel('Added sugar per 100 g (optional)').fill('40');
  await page.getByLabel('Whole pack in g (optional)').fill('100');
  await page.getByRole('button', { name: 'Save and show spoons' }).click();
  await expect(page.getByText("Added sugar can't be more than total sugar.")).toBeVisible();
  await page.getByLabel('Added sugar per 100 g (optional)').fill('');
  await page.getByRole('button', { name: 'Save and show spoons' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Home Test Laddoo' })).toBeVisible();
  await expect(page.getByText('Typed by you, not checked')).toBeVisible();
  await expect(page.locator('.amount', { hasText: 'Whole pack' })).toContainText('About 7½ spoons');
  await expect(page.getByRole('button', { name: 'Share picture' })).toHaveCount(0);

  // Looking the barcode up again shows the user's own entry
  await page.goto('./');
  await findByNumber(page, CODES.missing);
  await expect(page.getByRole('heading', { level: 1, name: 'Home Test Laddoo' })).toBeVisible();
  await expect(page.getByText('Typed by you, not checked')).toBeVisible();
});

test('a typed number that is not a real barcode is explained', async ({ page }) => {
  await page.goto('./');
  await findByNumber(page, '8901719134846');
  await expect(page.getByRole('alert')).toContainText("doesn't look like a real barcode");
  await findByNumber(page, '12345');
  await expect(page.getByRole('alert')).toContainText('That has 5 digits');
  await expect(page).toHaveURL(/#?\/?$/);
});

test('offline: saved products still show, new ones explain why not', async ({ page, context }) => {
  await page.goto('./');
  await findByNumber(page, CODES.biscuit);
  await expect(page.getByRole('heading', { level: 1, name: 'TEST Parle-G Biscuit' })).toBeVisible();

  await context.setOffline(true);
  await page.goto('./#/');
  await expect(page.getByText('You’re offline. Saved products still work.')).toBeVisible();
  await page.getByRole('button', { name: /TEST Parle-G Biscuit/ }).click();
  await expect(page.locator('.amount', { hasText: 'Whole pack' })).toContainText('About 3 spoons');

  await page.goto(`./#/p/${CODES.uncached}`);
  await expect(page.getByRole('heading', { name: "Can't look it up right now" })).toBeVisible();
  await expect(page.getByText("You're offline.", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saved on this phone' })).toBeVisible();
  await context.setOffline(false);
});

test('compare two products', async ({ page }) => {
  await page.goto(`./#/compare?a=${CODES.biscuit}`);
  await expect(page.locator('.slot.filled')).toContainText('TEST Parle-G Biscuit');
  await page.getByLabel('Or search').fill('mango');
  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('button', { name: /TEST Mango Drink/ }).click();
  await expect(page.locator('.verdict')).toHaveText('TEST Parle-G Biscuit has about twice the sugar of TEST Mango Drink per 100 g or 100 ml.');
  await expect(page.getByText(/only a rough compare/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Whole pack/ })).toBeVisible();
});

test("today's log adds, totals and deletes", async ({ page }) => {
  await page.goto(`./#/p/${CODES.biscuit}`);
  await page.getByRole('button', { name: 'I had this' }).click();
  await page.getByRole('button', { name: '+ whole pack' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Added about 3 spoons to today' })).toBeVisible();
  await page.getByRole('button', { name: 'I had this' }).click();
  await page.getByRole('button', { name: '+ 1 serving' }).click();

  await page.goto('./#/');
  await expect(page.locator('.today-mini')).toContainText('About 4 spoons');
  await page.goto('./#/today');
  await expect(page.locator('.amount', { hasText: 'Total today' })).toContainText('About 4 spoons');
  await expect(page.getByText('WHO: ideally under 6 spoons of free sugars a day.')).toBeVisible();
  await expect(page.locator('.log-row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete TEST Parle-G Biscuit' }).first().click();
  await expect(page.locator('.log-row')).toHaveCount(1);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Clear today' }).click();
  await expect(page.getByText('Nothing logged today.')).toBeVisible();
});

test('guess first game asks before showing', async ({ page }) => {
  await page.goto('./#/about');
  await page.getByRole('switch', { name: 'Guess first game' }).click();
  await expect(page.getByRole('switch', { name: 'Guess first game' })).toHaveAttribute('aria-checked', 'true');
  await page.goto(`./#/p/${CODES.biscuit}`);
  await expect(page.getByRole('heading', { name: 'Guess first!' })).toBeVisible();
  await page.getByLabel(/How many spoons/).fill('2');
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.locator('.guess-result')).toContainText('You guessed 2, and it’s 3');
  await expect(page.locator('.amount', { hasText: 'Whole pack' })).toContainText('About 3 spoons');
});

test('share picture makes a PNG', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await page.goto(`./#/p/${CODES.biscuit}`);
  await page.getByRole('button', { name: 'Share picture' }).click();
  const link = page.getByRole('link', { name: 'Download picture' });
  await expect(link).toBeVisible();
  const href = await link.getAttribute('href');
  expect(href).toMatch(/^blob:/);
  await expect(link).toHaveAttribute('download', /\.png$/);
  // The page's CSP blocks fetch() of blob: URLs, so check the preview picture instead.
  const preview = page.getByRole('img', { name: 'Share picture preview' });
  await expect(preview).toHaveAttribute('src', href!);
  await expect.poll(() => preview.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(1080);
  const info = await preview.evaluate((i: HTMLImageElement) => ({ w: i.naturalWidth, h: i.naturalHeight }));
  expect([info.w, info.h]).toEqual([1080, 1350]);
});

test('small phone (320×568): no sideways scrolling on any screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  // Fill the cache and the log so every screen has content
  await page.goto(`./#/p/${CODES.biscuit}`);
  await expect(page.locator('.amount').first()).toBeVisible();
  await page.getByRole('button', { name: 'I had this' }).click();
  await page.getByRole('button', { name: '+ whole pack' }).click();

  const screens = [
    '#/', `#/p/${CODES.biscuit}`, `#/p/${CODES.drink}`, `#/p/${CODES.missing}`, `#/p/${CODES.noSugar}`,
    `#/compare?a=${CODES.biscuit}&b=${CODES.drink}`, '#/compare', '#/today', '#/add', '#/about',
  ];
  for (const s of screens) {
    await page.goto(`./${s}`);
    await expect(page.locator('main h1, main .hero-title').first()).toBeVisible();
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `sideways scroll on ${s}`).toBeLessThanOrEqual(0);
  }
});

test('scanner opens full screen and can be closed', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Scan a barcode' }).click();
  const dialog = page.getByRole('dialog', { name: 'Barcode scanner' });
  await expect(dialog).toBeVisible();
  // Headless browsers have no camera, so a friendly message shows.
  await expect(dialog.getByRole('status')).toContainText(/camera|Starting|Point at/i);
  await dialog.getByRole('link', { name: 'Type it instead' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel('Or type a name or barcode number')).toBeVisible();
});
