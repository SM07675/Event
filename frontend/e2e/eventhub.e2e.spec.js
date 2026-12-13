import { maybeScreenshot } from './screenshots.js';
import { expect, test } from '@playwright/test';

async function fillEventForm(dialog, { code, name, venue, category, dateTime, price, seats }) {
  await dialog.getByLabel(/event code/i).fill(code);
  await dialog.getByLabel(/event name/i).fill(name);
  await dialog.getByLabel(/venue/i).fill(venue);
  await dialog.getByLabel(/category/i).fill(category);
  await dialog.getByLabel(/date and time/i).fill(dateTime);
  await dialog.getByLabel(/ticket price/i).fill(price);
  await dialog.getByLabel(/available seats/i).fill(seats);
}

test.describe('Phase 22 E2E: real-browser EventHub with live FastAPI + isolated SQLite', () => {
  test('admin creates/adds seats/deletes and user registers, searches, books, cancels, and sees persistence across reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('e2e-admin@example.com');
    await page.getByLabel(/^password$/i).fill('E2EAdminPassword!2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByRole('heading', { name: /admin console/i })).toBeVisible();

    await page.getByRole('button', { name: /create event/i }).click();
    await fillEventForm(page.getByRole('dialog'), {
      code: 'LIVE-E2E-1',
      name: 'Live E2E Concert',
      venue: 'Symphony Hall',
      category: 'Music',
      dateTime: '2027-11-20T19:30',
      price: '45.00',
      seats: '10',
    });
    await page.getByRole('dialog').getByRole('button', { name: /save event/i }).click();
    await expect(page.getByText('Live E2E Concert')).toBeVisible();

    await page.getByRole('button', { name: /create event/i }).click();
    await fillEventForm(page.getByRole('dialog'), {
      code: 'LIVE-E2E-DEL',
      name: 'Removable Workshop',
      venue: 'Studio 2',
      category: 'Workshop',
      dateTime: '2027-12-01T14:00',
      price: '20.00',
      seats: '5',
    });
    await page.getByRole('dialog').getByRole('button', { name: /save event/i }).click();
    await expect(page.getByText('Removable Workshop')).toBeVisible();

    await page.getByRole('button', { name: /add seats to live e2e concert/i }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByLabel(/additional seats/i).fill('5');
    await dialog.getByRole('button', { name: /add seats/i }).click();
    await expect(page.getByRole('status')).toContainText('Added 5 seats');

    await page.getByRole('button', { name: /delete removable workshop/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /delete event/i }).click();
    await expect(page.getByText('Removable Workshop')).toHaveCount(0);

    await page.reload();
    await expect(page.getByText('Live E2E Concert')).toBeVisible();
    await page.getByRole('button', { name: /log out/i }).click();

    await page.getByRole('link', { name: /create account/i }).click();
    await page.getByLabel(/email address/i).fill('e2e-buyer@example.com');
    await page.getByLabel(/^password$/i).fill('BuyerPassword!2026');
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page.getByRole('status')).toContainText(/account created/i);

    await page.getByRole('link', { name: /^sign in$/i }).click();
    await page.getByLabel(/email address/i).fill('e2e-buyer@example.com');
    await page.getByLabel(/^password$/i).fill('BuyerPassword!2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page.getByText('Live E2E Concert')).toBeVisible();
    await page.getByLabel(/event name/i).fill('Live E2E');
    await page.getByRole('button', { name: /apply filters/i }).click();
    await expect(page.getByText(/15 seats available/i)).toBeVisible();

    await maybeScreenshot(page, 'filtered-desktop.png');
    await page.getByRole('button', { name: /book ticket/i }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel(/ticket quantity/i).fill('3');
    await expect(dialog).toContainText('₹135.00');
    await dialog.getByRole('button', { name: /confirm booking/i }).click();
    await expect(page.getByText(/12 seats available/i)).toBeVisible();
    await maybeScreenshot(page, 'confirmed-desktop.png');

    await page.getByRole('link', { name: /my bookings/i }).click();
    await expect(page.getByText('₹135.00')).toBeVisible();
    await page.reload();
    await expect(page.getByText('₹135.00')).toBeVisible();

    await page.getByRole('button', { name: /cancel booking/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /confirm cancellation/i }).click();
    await expect(page.getByRole('status')).toContainText(/cancelled/i);
    await maybeScreenshot(page, 'cancelled-desktop.png');

    await page.getByRole('link', { name: /^events$/i }).click();
    await expect(page.getByText(/15 seats available/i)).toBeVisible();

    await page.getByRole('button', { name: /log out/i }).click();
    await page.getByLabel(/email address/i).fill('e2e-admin@example.com');
    await page.getByLabel(/^password$/i).fill('E2EAdminPassword!2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/admin/);

    await page.getByRole('button', { name: /delete live e2e concert/i }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /delete event/i }).click();
    await expect(dialog.getByRole('alert')).toContainText(/booking/i);
  });
});
