import { maybeScreenshot } from './screenshots.js';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

async function loginAs(page, email, password, expectedUrl = /\/events/) {
  await page.goto('/login');
  await page.getByLabel(/email address/i).fill(email);
  await page.getByLabel(/^password$/i).fill(password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(expectedUrl);
}

async function seedEventsForUiAudit(page) {
  await loginAs(page, 'e2e-admin@example.com', 'E2EAdminPassword!2026', /\/admin/);
  await expect(page.getByText(/loading events/i)).toHaveCount(0);

  const alreadySeeded = await page.getByText('UI-AUDIT-1').count();
  if (alreadySeeded === 0) {
    await page.getByRole('button', { name: /create event/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/event code/i).fill('UI-AUDIT-1');
    await dialog.getByLabel(/event name/i).fill('Symphony Glass Gala');
    await dialog.getByLabel(/venue/i).fill('Harbor Conservatory');
    await dialog.getByLabel(/category/i).fill('Music');
    await dialog.getByLabel(/date and time/i).fill('2027-10-18T19:00');
    await dialog.getByLabel(/ticket price/i).fill('65.00');
    await dialog.getByLabel(/available seats/i).fill('25');
    await dialog.getByRole('button', { name: /save event/i }).click();
    await expect(page.getByText('Symphony Glass Gala')).toBeVisible();
  }

  await page.getByRole('button', { name: /log out/i }).click();
  await expect(page).toHaveURL(/\/login/);

  // Ensure a regular user has a booking for /bookings screenshots and audits (idempotent on worker retry)
  await page.getByRole('link', { name: /create account/i }).click();
  await page.getByLabel(/email address/i).fill('ui-audit-user@example.com');
  await page.getByLabel(/^password$/i).fill('UiAuditPass!2026');
  await page.getByRole('button', { name: /create account/i }).click();
  await page.getByRole('link', { name: /^sign in$/i }).click();
  await loginAs(page, 'ui-audit-user@example.com', 'UiAuditPass!2026');

  if (alreadySeeded === 0) {
    const card = page.locator('article', { hasText: 'Symphony Glass Gala' }).first();
    await card.getByRole('button', { name: /book ticket/i }).click();
    const bookDlg = page.getByRole('dialog');
    await bookDlg.getByRole('button', { name: /confirm booking/i }).click();
    await expect(page.getByRole('status')).toBeVisible();
  }

  await page.getByRole('button', { name: /log out/i }).click();
}

test.describe('Phase 23 RED: UI/UX, Responsive Design, Accessibility & Visual Audit', () => {
  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await seedEventsForUiAudit(page);
    } finally {
      await context.close();
    }
  });

  test('captures viewport screenshots across public, attendee, and admin flows', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in to eventhub/i })).toBeVisible();
    await maybeScreenshot(page, 'login-desktop.png');

    await page.setViewportSize({ width: 390, height: 844 });
    await maybeScreenshot(page, 'login-mobile.png');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('link', { name: /create account/i }).click();
    await expect(page.getByRole('heading', { name: /create account/i })).toBeVisible();
    await maybeScreenshot(page, 'register-desktop.png');

    await page.getByRole('link', { name: /^sign in$/i }).click();
    await loginAs(page, 'ui-audit-user@example.com', 'UiAuditPass!2026');
    await expect(page.getByText('Symphony Glass Gala').first()).toBeVisible();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await maybeScreenshot(page, `events-${vp.name}.png`);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('article', { hasText: 'Symphony Glass Gala' }).first().getByRole('button', { name: /book ticket/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await maybeScreenshot(page, 'booking-dialog-desktop.png');
    await page.keyboard.press('Escape');

    await page.getByRole('link', { name: /my bookings/i }).click();
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /cancel booking/i }).first()).toBeVisible();
    await maybeScreenshot(page, 'bookings-desktop.png');

    await page.getByRole('button', { name: /cancel booking/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await maybeScreenshot(page, 'cancel-dialog-desktop.png');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /log out/i }).click();
    await loginAs(page, 'e2e-admin@example.com', 'E2EAdminPassword!2026', /\/admin/);
    await expect(page.getByText('Symphony Glass Gala')).toBeVisible();

    await maybeScreenshot(page, 'admin-desktop.png');
    await page.setViewportSize({ width: 390, height: 844 });
    await maybeScreenshot(page, 'admin-mobile.png');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /create event/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await maybeScreenshot(page, 'admin-event-dialog-desktop.png');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /edit symphony glass gala/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await maybeScreenshot(page, 'admin-edit-desktop.png');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /add seats to symphony glass gala/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await maybeScreenshot(page, 'admin-seats-dialog-desktop.png');
  });

  test('mobile filters preserve input and support searching and clearing at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await loginAs(page, 'ui-audit-user@example.com', 'UiAuditPass!2026');
    const toggle = page.getByRole('button', { name: /event filters/i });
    const venue = page.getByLabel('Venue', { exact: true });
    await expect(venue).toBeHidden();
    await toggle.click();
    await venue.fill('Harbor');
    await toggle.click();
    await expect(venue).toBeHidden();
    await toggle.click();
    await expect(venue).toHaveValue('Harbor');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.locator('article')).toHaveCount(1);
    await expect(page.locator('article')).toContainText('Symphony Glass Gala');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(venue).toHaveValue('');
  });

  test('passes WCAG 2.1 AA axe-core audits across all pages and provides a skip link', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');

    const loginAxe = await new AxeBuilder({ page }).analyze();
    expect(loginAxe.violations, JSON.stringify(loginAxe.violations, null, 2)).toEqual([]);

    await loginAs(page, 'ui-audit-user@example.com', 'UiAuditPass!2026');
    await expect(page.getByText('Symphony Glass Gala').first()).toBeVisible();

    const eventsAxe = await new AxeBuilder({ page }).analyze();
    expect(eventsAxe.violations, JSON.stringify(eventsAxe.violations, null, 2)).toEqual([]);

    await page.locator('article', { hasText: 'Symphony Glass Gala' }).first().getByRole('button', { name: /book ticket/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const bookDlgAxe = await new AxeBuilder({ page }).analyze();
    expect(bookDlgAxe.violations, JSON.stringify(bookDlgAxe.violations, null, 2)).toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByRole('link', { name: /my bookings/i }).click();
    await expect(page.getByRole('button', { name: /cancel booking/i }).first()).toBeVisible();
    const bookingsAxe = await new AxeBuilder({ page }).analyze();
    expect(bookingsAxe.violations, JSON.stringify(bookingsAxe.violations, null, 2)).toEqual([]);

    await page.getByRole('button', { name: /log out/i }).click();
    await loginAs(page, 'e2e-admin@example.com', 'E2EAdminPassword!2026', /\/admin/);
    await expect(page.getByText('Symphony Glass Gala')).toBeVisible();
    const adminAxe = await new AxeBuilder({ page }).analyze();
    expect(adminAxe.violations, JSON.stringify(adminAxe.violations, null, 2)).toEqual([]);

    const skipLink = page.getByRole('link', { name: /skip to main content/i });
    await expect(skipLink).toHaveAttribute('href', '#main-content');
  });

  test('traps Tab and Shift+Tab keyboard focus inside open modal dialogs', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAs(page, 'ui-audit-user@example.com', 'UiAuditPass!2026');
    await page.locator('article', { hasText: 'Symphony Glass Gala' }).first().getByRole('button', { name: /book ticket/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    for (let i = 0; i < 8; i += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        return Boolean(dlg && dlg.contains(document.activeElement));
      });
      expect(inside, `Tab step ${i + 1} escaped modal dialog`).toBe(true);
    }

    await page.keyboard.press('Shift+Tab');
    const stillInside = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      return Boolean(dlg && dlg.contains(document.activeElement));
    });
    expect(stillInside).toBe(true);
  });

  test('avoids horizontal overflow and provides >=44px mobile touch targets across viewports', async ({ page }) => {
    await loginAs(page, 'e2e-admin@example.com', 'E2EAdminPassword!2026', /\/admin/);
    await expect(page.getByText('Symphony Glass Gala')).toBeVisible();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const overflow = await page.evaluate(() => ({
        docOverflow: document.documentElement.scrollWidth > window.innerWidth,
        docScroll: document.documentElement.scrollWidth,
        winWidth: window.innerWidth,
      }));
      expect(overflow.docOverflow, `${vp.name} viewport overflowed horizontally (${overflow.docScroll} > ${overflow.winWidth})`).toBe(false);
    }

    // Mobile admin table wrapper must not force horizontal scrolling across stacked mobile rows
    await page.setViewportSize({ width: 390, height: 844 });
    const tableScrollOverflow = await page.evaluate(() => {
      const table = document.querySelector('table');
      if (!table || !table.parentElement) return true;
      return table.parentElement.scrollWidth > table.parentElement.clientWidth + 1;
    });
    expect(tableScrollOverflow, 'Mobile admin events table still requires horizontal scrolling').toBe(false);

    // Touch-friendly 44x44 controls inside BookingDialog
    await page.getByRole('link', { name: /^events$/i }).click();
    await page.locator('article', { hasText: 'Symphony Glass Gala' }).first().getByRole('button', { name: /book ticket/i }).click();
    const increaseBox = await page.getByRole('button', { name: /increase count/i }).boundingBox();
    const dismissBox = await page.getByRole('button', { name: /dismiss/i }).boundingBox();
    expect(increaseBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(increaseBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(dismissBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(dismissBox?.width ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('honors prefers-reduced-motion media query with near-zero transition duration', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    try {
      await page.goto('/login');
      const transitionDuration = await page.getByRole('button', { name: /^sign in$/i }).evaluate((el) => {
        return window.getComputedStyle(el).transitionDuration;
      });
      expect(parseFloat(transitionDuration)).toBeLessThanOrEqual(0.01);
    } finally {
      await context.close();
    }
  });
});
