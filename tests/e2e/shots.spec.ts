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
