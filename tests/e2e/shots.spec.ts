// Design screenshots for review. Only runs when SHOTS_DIR is set; uses TEST DATA.
import { test, expect } from '@playwright/test';
import { CODES, mockOff } from './fixtures';

const dir = process.env.SHOTS_DIR;
test.skip(!dir, 'Set SHOTS_DIR to take design screenshots');

for (const scheme of ['light', 'dark'] as const) {
  test(`screens (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 812 });
    await mockOff(page);
    await page.goto(`./#/p/${CODES.biscuit}`);
    await expect(page.locator('.amount').first()).toBeVisible();
    await page.getByRole('button', { name: 'I had this' }).click();
    await page.getByRole('button', { name: '+ whole pack' }).click();
    await page.goto(`./#/p/${CODES.drink}`);
    await expect(page.locator('.amount').first()).toBeVisible();
    await page.getByRole('button', { name: 'I had this' }).click();
    await page.getByRole('button', { name: '+ whole bottle' }).click();
    const shots: Array<[string, string]> = [
      ['home', '#/'],
      ['result', `#/p/${CODES.biscuit}`],
      ['drink', `#/p/${CODES.drink}`],
      ['compare', `#/compare?a=${CODES.biscuit}&b=${CODES.drink}`],
      ['today', '#/today'],
      ['notfound', `#/p/${CODES.missing}`],
      ['add', '#/add'],
    ];
    for (const [name, hash] of shots) {
      await page.goto(`./${hash}`);
      await expect(page.locator('main h1, main .hero-title').first()).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${dir}/${name}-${scheme}.png`, fullPage: true });
    }
    await page.goto('./#/scan');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/scan-${scheme}.png` });
  });
}

test('spoon detail and a frame of the pour', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 3, serviceWorkers: 'block' });
  const page = await context.newPage();
  await mockOff(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`./#/p/${CODES.biscuit}`);
  const pack = page.locator('.amount', { hasText: 'Whole pack' }).locator('.tray');
  await expect(pack).toBeVisible();
  await page.waitForTimeout(300);
  await pack.screenshot({ path: `${dir}/detail-tray.png` });
  // A frame in the middle of the pour (motion allowed)
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`./#/p/${CODES.drink}`);
  const bottle = page.locator('.amount', { hasText: 'Whole bottle' }).locator('.tray');
  await expect(bottle).toBeVisible();
  await page.waitForTimeout(650);
  await bottle.screenshot({ path: `${dir}/detail-pour.png` });
  // The share picture, as people will send it
  await context.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }));
  const sharePage = await context.newPage();
  await mockOff(sharePage);
  await sharePage.goto(`./#/p/${CODES.biscuit}`);
  await sharePage.getByRole('button', { name: 'Share picture' }).click();
  const img = sharePage.getByRole('img', { name: 'Share picture preview' });
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(1080);
  const href = await img.getAttribute('src');
  const b64 = await sharePage.evaluate(async (u) => {
    const im = new Image();
    im.src = u!;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    c.getContext('2d')!.drawImage(im, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  }, href);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(`${dir}/share-card.png`, Buffer.from(b64, 'base64'));
  await context.close();
});
