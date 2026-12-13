import { expect, test } from '@playwright/test';

test('discovery carousel stays steady on desktop and narrow screens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const height = await page.locator('#hero').evaluate(node => node.offsetHeight);
    for (let slide = 0; slide < 4; slide++) {
      await page.getByRole('button', { name: 'Next event' }).click();
      expect(await page.locator('#hero').evaluate(node => node.offsetHeight)).toBe(height);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await expect(page.locator('#stage')).toHaveJSProperty('complete', true);
      expect(await page.locator('#stage').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    }
  }
});

test('saved tickets survive reload and keep the booking handoff', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search events').fill('Habitat');
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Save Laugh Out Loud' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Saved 1' }).click();
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Book Laugh Out Loud' }).click();
  await page.getByRole('link', { name: 'Check availability' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('eventhub.selection')).name)).toBe('Laugh Out Loud');
});

test('ticket search supports budget, sorting, categories and clearing on mobile', async ({ page }) => {
  await page.setViewportSize({width:320,height:800});
  await page.goto('/');
  const search = page.getByLabel('Search events');
  expect((await search.boundingBox()).width).toBeGreaterThan(190);
  await page.getByRole('button',{name:'Filters'}).click();
  await page.getByLabel('Budget').selectOption('800');
  await page.getByLabel('Sort by').selectOption({label:'Highest price'});
  await expect(page.locator('article h3')).toHaveText(['Sky Festival','Laugh Out Loud']);
  await page.getByRole('button',{name:'Comedy',exact:true}).click();
  await expect(page.locator('article h3')).toHaveText(['Laugh Out Loud']);
  await page.getByRole('button',{name:'Clear all'}).click();
  await expect(page.locator('article')).toHaveCount(3);
  await expect(page.getByLabel('Budget')).toHaveValue('');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test('home account action follows session changes and keeps a visible ticket focus ring', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('eventhub_access_token', 'test-session'));
  await page.reload();
  await expect(page.getByRole('link', { name: 'Account' })).toBeVisible({timeout:2000});
  await page.locator('#book').focus();
  expect(await page.locator('#book').evaluate(node => parseFloat(getComputedStyle(node).outlineOffset))).toBeLessThan(0);
});

test('admin navigation holds its layout across breakpoints', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('eventhub_access_token', 'test-session'));
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { id: 1, role: 'admin', email: 'long.admin.address@example.com' },
  }));
  await page.route('**/api/events**', route => route.fulfill({ json: [] }));
  await page.goto('/admin');
  const logout = page.getByRole('button', { name: 'Log out' });
  await expect(logout).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1024, 721, 640, 320, 768, 1140]) {
    await page.setViewportSize({ width, height: 840 });
    const brand = await page.locator('header h1').boundingBox();
    const action = await logout.boundingBox();
    expect(Math.abs(brand.y + brand.height / 2 - action.y - action.height / 2)).toBeLessThan(3);
    const bookings = page.getByRole('link', { name: 'My Bookings' });
    expect((await bookings.boundingBox()).height).toBeLessThanOrEqual(44);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
  }
});
