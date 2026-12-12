import { expect, test } from '@playwright/test';

test.describe('Phase 22 RED: real-browser EventHub E2E with live FastAPI + isolated SQLite', () => {
  test('admin creates/updates/adds seats and user registers, searches, books, cancels, and sees persistence across reload', async ({
    page,
  }) => {
    // 1. Admin logs in against live FastAPI backend
    await page.goto('/login');
    await page.getByLabel(/email address/i).fill('e2e-admin@example.com');
    await page.getByLabel(/^password$/i).fill('E2EAdminPassword!2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();

    await expect(page).toHaveURL(/\/events/);
    await page.getByRole('link', { name: /^admin$/i }).click();
    await expect(page).toHaveURL(/\/admin/);

    // 2. Admin creates two events: one for booking/cancellation, one unbooked to delete
    await page.getByRole('button', { name: /create event/i }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByLabel(/event code/i).fill('LIVE-E2E-1');
    await dialog.getByLabel(/event name/i).fill('Live E2E Concert');
    await dialog.getByLabel(/venue/i).fill('Symphony Hall');
    await dialog.getByLabel(/category/i).fill('Music');
    await dialog.getByLabel(/date and time/i).fill('2027-11-20T19:30');
    await dialog.getByLabel(/ticket price/i).fill('45.00');
    await dialog.getByLabel(/available seats/i).fill('10');
    await dialog.getByRole('button', { name: /save event/i }).click();
    await expect(page.getByText('Live E2E Concert')).toBeVisible();

    await page.getByRole('button', { name: /create event/i }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel(/event code/i).fill('LIVE-E2E-DEL');
    await dialog.getByLabel(/event name/i).fill('Removable Workshop');
    await dialog.getByLabel(/venue/i).fill('Studio 2');
    await dialog.getByLabel(/category/i).fill('Workshop');
    await dialog.getByLabel(/date and time/i).fill('2027-12-01T14:00');
    await dialog.getByLabel(/ticket price/i).fill('20.00');
    await dialog.getByLabel(/available seats/i).fill('5');
    await dialog.getByRole('button', { name: /save event/i }).click();
    await expect(page.getByText('Removable Workshop')).toBeVisible();

    // Admin adds 5 seats to Live E2E Concert (10 -> 15) and deletes Removable Workshop
    await page.getByRole('button', { name: /add seats to live e2e concert/i }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel(/additional seats/i).fill('5');
    await dialog.getByRole('button', { name: /add seats/i }).click();
    await expect(page.getByRole('status')).toContainText('Added 5 seats');

    await page.getByRole('button', { name: /delete removable workshop/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /delete event/i }).click();
    await expect(page.getByText('Removable Workshop')).toHaveCount(0);

    // Reload browser to prove real SQLite persistence
    await page.reload();
    await expect(page.getByText('Live E2E Concert')).toBeVisible();
    await page.getByRole('button', { name: /log out/i }).click();

    // 3. Regular user registers, logs in, searches, books 3 tickets, reloads, then cancels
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

    await page.getByRole('button', { name: /book ticket/i }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel(/ticket quantity/i).fill('3');
    await expect(dialog).toContainText('$135.00');
    await dialog.getByRole('button', { name: /confirm booking/i }).click();
    await expect(page.getByText(/12 seats available/i)).toBeVisible();

    await page.getByRole('link', { name: /my bookings/i }).click();
    await expect(page.getByText('$135.00')).toBeVisible();
    await page.reload();
    await expect(page.getByText('$135.00')).toBeVisible();

    await page.getByRole('button', { name: /cancel booking/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /confirm cancellation/i }).click();
    await expect(page.getByRole('status')).toContainText(/cancelled/i);

    await page.getByRole('link', { name: /^events$/i }).click();
    await expect(page.getByText(/15 seats available/i)).toBeVisible();

    // 4. Admin logs back in and attempts deleting booked event -> expects clean 409 error dialog without crash
    await page.getByRole('button', { name: /log out/i }).click();
    await page.getByLabel(/email address/i).fill('e2e-admin@example.com');
    await page.getByLabel(/^password$/i).fill('E2EAdminPassword!2026');
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.getByRole('link', { name: /^admin$/i }).click();

    await page.getByRole('button', { name: /delete live e2e concert/i }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /delete event/i }).click();
    await expect(dialog.getByRole('alert')).toContainText(/booking/i);
  });
});
