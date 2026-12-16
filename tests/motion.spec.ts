import { expect, test } from '@playwright/test';

// Run against an existing Vite server with SITE_URL or the default preview port.
const site = process.env.SITE_URL || 'http://127.0.0.1:4173/';
test.use({ launchOptions: { executablePath: process.env.PW_CHROME } });

test('Lenis, chapter rail, project navigation and history restoration', async ({ page }) => {
  await page.goto(site);
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.site-nav a[href="/#ai"]').click();
  await expect.poll(() => page.locator('#ai').evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1);
  const third = page.locator('.film__rail button').nth(2);
  await third.click();
  await expect(third).toHaveAttribute('aria-current', 'step');
  await page.locator('.site-nav a[href="/#work"]').click();
  await expect.poll(() => page.locator('#work').evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1);
  await page.getByRole('button', { name: 'Next project' }).click();
  const card = page.locator('.carousel-v2__slide.is-active a');
  await card.scrollIntoViewIfNeeded();
  const title = await card.locator('h3').innerText();
  // Playwright can scroll the link again during click actionability checks.
  const clickedAt = page.evaluate(() => new Promise<number>(resolve => {
    document.addEventListener('pointerdown', () => resolve(window.scrollY), { once: true });
  }));
  await card.click();
  const y = await clickedAt;
  await expect(page.locator('h1')).toHaveText(title);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(card.locator('h3')).toHaveText(title);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
});

test('phone, reduced motion and direct links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('html')).not.toHaveClass(/lenis/);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.hero__art')).toBeVisible();
  await expect(page.locator('.hero__canvas')).toBeHidden();
  await expect(page.locator('.hero__actions')).toBeInViewport({ ratio: 1 });
  await page.locator('.site-menu-button').click();
  await page.locator('.site-menu a[href="/#contact"]').click();
  await expect(page.locator('.site-menu-button')).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect.poll(() => page.locator('#contact').evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1);
});
