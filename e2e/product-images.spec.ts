import { test, expect, Page } from '@playwright/test';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

function createFakeJwt(): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ id: 1, sub: '1', userType: 'Super_Admin', exp: Math.floor(Date.now() / 1000) + 3600 })
  ).toString('base64url');
  return `${header}.${payload}.sig`;
}

async function seedAdminSession(page: Page): Promise<void> {
  const token = createFakeJwt();
  await page.addInitScript(({ t }) => {
    sessionStorage.setItem('token', t);
    localStorage.setItem(
      'session_user',
      JSON.stringify({
        id: 1,
        name: 'Super Admin',
        email: 'pjshandresh@gmail.com',
        userType: 'Super_Admin',
        role: 'Super_Admin',
        isSuperAdmin: true,
        company_id: 1,
      })
    );
    localStorage.setItem('session_roles', JSON.stringify([{ id: 1, name: 'Super Admin' }]));
    localStorage.setItem(
      'session_permissions',
      JSON.stringify([
        { module: '/product', canCreate: true, canRead: true, canUpdate: true, canDelete: true },
        { module: '/approvals', canCreate: true, canRead: true, canUpdate: true, canDelete: true, canApprove: true },
      ])
    );
    localStorage.setItem('session_menus', JSON.stringify([]));
  }, { t: token });
}

test.describe('Product Uploaded Image Rendering & View Dialog', () => {
  test('Product list, View Details dialog, and Edit form render /uploads/images/* even when CORP same-origin blocks direct <img>', async ({ page }) => {
    test.setTimeout(90000);
    await seedAdminSession(page);

    const chickenProduct = {
      id: 1,
      name: 'ChiCken',
      description: null,
      price: '200.00',
      purchase_cost: '100.00',
      retail_price: '200.00',
      wholesale_price: '160.00',
      dealer_price: '180.00',
      barcode: '90909080908070',
      image: '/uploads/images/1796567245784-a2805e4bb17d08ce5337e6e438fdc4fa.jpg',
      images: [
        '/uploads/images/1796567245784-a2805e4bb17d08ce5337e6e438fdc4fa.jpg',
        '/uploads/images/1796567245805-2d98a9b8455369a78efc70fe5469807d.jpg',
        '/uploads/images/1796567245864-95e76069ce921e21526e6234d4df4d3e.jpg',
      ],
      video: null,
      registration_id: 1,
      stock: 20,
      base_unit: 'Kg',
      category: 'Meat',
      product_type: 'variant',
      sale_channel: 'both',
      stock_in_hand: 20,
      status: 'active',
      approval_status: 'Published',
      low_stock_threshold: 5,
      critical_stock_threshold: 2,
      is_deleted: false,
      deleted_at: null,
      manufacture_date: '2026-12-07',
      expiry_date: '2026-12-31',
      created_at: '2026-12-06T08:57:26.010Z',
      updated_at: '2026-12-06T23:15:37.007Z',
      creator: {
        id: 1,
        name: 'Super Admin',
        email: 'pjshandresh@gmail.com',
        userType: 'Super_Admin',
      },
      variants: [
        {
          Id: 1,
          ProductId: 1,
          Barcode: '90999999888888',
          Price: '200.00',
          Stock: 20,
          ProductAttributeId: 2,
          ProductAttribute: { Id: 2, Name: 'Chicken 1' },
          ProductAttributeValueId: 2,
          ProductAttributeValue: { Id: 2, Name: 'Boneless 1' },
        },
      ],
      unitConversions: [
        { id: 4, product_id: 1, category: 'COUNT', unit_name: 'Kg', unit_symbol: 'kg', conversion_to_base: '1.000000', is_sale_unit: true, is_purchase_unit: true },
      ],
      Attributes: [
        { Id: 4, ProductId: 1, ProductAttributeId: 2, ProductAttributeValueId: 2, AttributeName: 'Chicken 1', AttributeValue: 'Boneless 1' },
      ],
    };

    const productsDb: any[] = [];

    // Mock cross-origin uploaded images from localhost:3000 with Helmet-style CORP: same-origin + CORS ACAO
    await page.route('http://localhost:3000/uploads/**', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Cross-Origin-Resource-Policy': 'same-origin',
        },
        body: TINY_PNG,
      });
    });

    await page.route('**/api/**', async route => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();

      if (path.endsWith('/products/add') && method === 'POST') {
        productsDb.push(chickenProduct);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Product Created Successfully', data: chickenProduct }),
        });
        return;
      }

      if (path.match(/\/products\/\d+$/) && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([chickenProduct]),
        });
        return;
      }

      if (path.endsWith('/products') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(productsDb),
        });
        return;
      }

      if (path.endsWith('/categories') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'Meat', status: true }] }),
        });
        return;
      }

      if (path.endsWith('/unit-options') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'Kg', symbol: 'kg', category: 'WEIGHT', status: true }] }),
        });
        return;
      }

      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.goto('/product', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /add product/i }).click();

    const form = page.locator('form');
    await expect(form).toBeVisible({ timeout: 20000 });
    await form.locator('input[formControlName="name"]').fill('ChiCken');
    await form.locator('input[formControlName="price"]').fill('200');
    await form.locator('input[formControlName="stock_in_hand"]').fill('20');
    await form.locator('input[formControlName="barcode"]').fill('90909080908070');

    await form.locator('mat-form-field:has(input[formControlName="manufacture_date"]) mat-datepicker-toggle button').first().click();
    await page.locator('button.mat-calendar-body-cell:not(.mat-calendar-body-disabled)').filter({ has: page.locator('.mat-calendar-body-cell-content', { hasText: /^\s*1\s*$/ }) }).first().click();

    await form.locator('mat-form-field:has(input[formControlName="expiry_date"]) mat-datepicker-toggle button').first().click();
    await page.locator('button.mat-calendar-body-cell:not(.mat-calendar-body-disabled)').filter({ has: page.locator('.mat-calendar-body-cell-content', { hasText: /^\s*28\s*$/ }) }).first().click();

    // Upload primary + gallery files
    await form.locator('input[type="file"]').nth(0).setInputFiles({
      name: 'primary.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    });
    await form.locator('input[type="file"]').nth(1).setInputFiles([
      { name: 'gal1.png', mimeType: 'image/png', buffer: TINY_PNG },
      { name: 'gal2.png', mimeType: 'image/png', buffer: TINY_PNG },
    ]);

    await expect(form.locator('.media-image-frame img')).toBeVisible();
    await form.locator('button[type="submit"]').click();

    // Wait for success modal or table row
    await page.locator('.swal2-confirm').click().catch(() => {});
    const chickenRow = page.locator('tr', { hasText: 'ChiCken' });
    await expect(chickenRow).toBeVisible({ timeout: 15000 });

    // 1. Table thumbnail must recover from CORP same-origin and display properly
    const thumbImg = chickenRow.locator('img.product-thumb');
    await expect(thumbImg).toBeVisible({ timeout: 10000 });
    await expect.poll(async () => {
      return await thumbImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
    }, { timeout: 10000 }).toBe(true);

    // 2. View Details dialog must open with premium-dialog-extended, scroll, and display primary + 3 gallery images
    await chickenRow.locator('button.view').click();
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.cdk-overlay-pane.premium-dialog-extended')).toBeVisible();

    const singleImg = dialog.locator('img.vdd-image-single');
    await singleImg.scrollIntoViewIfNeeded();
    await expect(singleImg).toBeVisible({ timeout: 10000 });
    await expect.poll(async () => {
      return await singleImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
    }, { timeout: 10000 }).toBe(true);

    const galleryImgs = dialog.locator('img.vdd-image-thumb');
    await expect(galleryImgs).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const img = galleryImgs.nth(i);
      await expect.poll(async () => {
        return await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
      }, { timeout: 10000 }).toBe(true);
    }

    await dialog.getByRole('button', { name: /^close$/i }).click();
    await expect(dialog).toBeHidden();

    // 3. Edit form must also render saved primary + 3 saved gallery images
    await chickenRow.locator('button.edit').click();
    const editForm = page.locator('form');
    await expect(editForm.locator('.media-image-frame img')).toBeVisible({ timeout: 10000 });
    await expect.poll(async () => {
      return await editForm.locator('.media-image-frame img').evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
    }, { timeout: 10000 }).toBe(true);
    await expect(editForm.locator('.gallery-thumb-card img')).toHaveCount(3);
  });

  test('Missing server images (404) show clean fallbacks and deduplicate retries across edit refresh', async ({ page }) => {
    test.setTimeout(90000);
    await seedAdminSession(page);

    const chickenProduct = {
      id: 1,
      name: 'ChiCken',
      price: '200.00',
      barcode: '90909080908070',
      image: '/uploads/images/1796567245784-a2805e4bb17d08ce5337e6e438fdc4fa.jpg',
      images: [
        '/uploads/images/1796567245784-a2805e4bb17d08ce5337e6e438fdc4fa.jpg',
        '/uploads/images/1796567245805-2d98a9b8455369a78efc70fe5469807d.jpg',
        '/uploads/images/1796567245864-95e76069ce921e21526e6234d4df4d3e.jpg',
      ],
      stock_in_hand: 20,
      base_unit: 'Kg',
      category: 'Meat',
      product_type: 'single',
      sale_channel: 'both',
      status: 'active',
      approval_status: 'Published',
      is_deleted: false,
    };

    const uploadRequestCounts = new Map<string, number>();
    await page.route('http://localhost:3000/uploads/**', async route => {
      const url = route.request().url();
      uploadRequestCounts.set(url, (uploadRequestCounts.get(url) || 0) + 1);
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, statusCode: 404, message: `Route GET ${new URL(url).pathname} not found` }),
      });
    });
    await page.route('http://localhost:3000/api/uploads/**', async route => {
      const url = route.request().url();
      uploadRequestCounts.set(url, (uploadRequestCounts.get(url) || 0) + 1);
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, statusCode: 404, message: `Route GET ${new URL(url).pathname} not found` }),
      });
    });

    await page.route('**/api/**', async route => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      const method = req.method();

      if (path.match(/\/products\/\d+$/) && method === 'GET') {
        await new Promise(r => setTimeout(r, 400));
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: chickenProduct }),
        });
        return;
      }

      if (path.endsWith('/products') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([chickenProduct]),
        });
        return;
      }

      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.goto('/product', { waitUntil: 'domcontentloaded' });
    const chickenRow = page.locator('tr', { hasText: 'ChiCken' });
    await expect(chickenRow).toBeVisible({ timeout: 15000 });
    await expect(chickenRow.locator('.product-thumb--placeholder')).toBeVisible({ timeout: 10000 });

    await chickenRow.locator('button.edit').click();
    const editForm = page.locator('form');
    await expect(editForm.locator('.media-image-fallback')).toBeVisible({ timeout: 10000 });
    await expect(editForm.locator('.gallery-thumb-fallback')).toHaveCount(3);
    await expect(editForm.locator('.media-meta--warn')).toContainText('404');

    // Wait past the delayed GET /products/1 response to confirm no second 404 storm occurs
    await page.waitForTimeout(800);
    await expect(editForm.locator('.media-image-fallback')).toBeVisible();
    for (const [, count] of uploadRequestCounts) {
      expect(count).toBeLessThanOrEqual(3);
    }
  });
});
