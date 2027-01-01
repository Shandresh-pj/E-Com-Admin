import { test, expect } from '@playwright/test';

const LOGIN_EMAIL = process.env.DTH_TEST_EMAIL || 'pjshandresh@gmail.com';
const LOGIN_PASSWORD = process.env.DTH_TEST_PASSWORD || '123456';

test.describe('DTH Hub Management - Full API & UI Integration', () => {
  test('Logs in and verifies all DTH Hub tabs and APIs without errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedApiRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.url().includes('/api/dth') && res.status() >= 400) {
        failedApiRequests.push(`${res.status()} ${res.request().method()} ${res.url()}`);
      }
    });

    // 1. Login
    await page.goto('/authentication/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[formControlName="email"], input[type="email"]').first().fill(LOGIN_EMAIL);
    await page.locator('input[formControlName="password"], input[type="password"]').first().fill(LOGIN_PASSWORD);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => !url.pathname.includes('/authentication/login'), { timeout: 20000 });

    // 2. Open DTH Hub
    await page.goto('/dth-hub', { waitUntil: 'networkidle' });
    await expect(page.locator('.hub-title')).toContainText('DTH Hub Management');

    // 3. Dealers
    await page.locator('.hub-tabs .tab-btn', { hasText: 'Dealers' }).click();
    await expect(page.getByRole('button', { name: /New Dealer/i })).toBeVisible();

    // 4. Connections
    await page.locator('.hub-tabs .tab-btn', { hasText: 'Connections' }).click();
    await expect(page.getByRole('button', { name: /New Connection/i })).toBeVisible();

    // 5. Transactions & Gateway Payments
    await page.locator('.hub-tabs .tab-btn', { hasText: 'Transactions' }).click();
    await page.locator('.sub-switch button', { hasText: 'Gateway Payments' }).click();
    await expect(page.locator('mat-label', { hasText: 'Payment Status' })).toBeVisible();

    // 6. Tickets
    await page.locator('.hub-tabs .tab-btn', { hasText: 'Tickets' }).click();
    await expect(page.getByRole('button', { name: /New Ticket/i })).toBeVisible();

    // 7. Packs & Channels
    await page.locator('.hub-tabs .tab-btn', { hasText: 'Packs & Channels' }).click();
    await expect(page.locator('.catalog-row').first()).toBeVisible({ timeout: 10000 });
    await page.locator('.sub-switch button', { hasText: 'A-la-Carte Channels' }).click();
    await expect(page.locator('.catalog-row').first()).toBeVisible({ timeout: 10000 });

    // 8. Real-Time Lookup & Status (all universal APIs)
    await page.locator('.hub-tabs .tab-btn', { hasText: 'Lookup & Status' }).click();
    await expect(page.getByText('Supported Operators & Provider Capabilities')).toBeVisible({ timeout: 10000 });

    await page.locator('input[placeholder="e.g. 1048293741"]').fill('1048293741');
    await page.locator('mat-select').first().click();
    await page.locator('mat-option', { hasText: 'Tata Play' }).click();

    await page.getByRole('button', { name: 'Universal Lookup', exact: true }).click();
    await expect(page.getByText('Lookup Result: 1048293741')).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Packages', exact: true }).click();
    await expect(page.getByText(/Available Packages/)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Channels', exact: true }).click();
    await expect(page.getByText(/^Channels \(/)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: 'Last 5 Tx', exact: true }).click();
    await expect(page.getByText(/Last 5 transactions in this application/)).toBeVisible({ timeout: 10000 });

    // Assert zero errors
    expect(failedApiRequests, `Failed DTH APIs: ${failedApiRequests.join(', ')}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  });
});
