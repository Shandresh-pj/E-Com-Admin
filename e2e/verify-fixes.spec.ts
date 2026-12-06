import { test, expect, Page } from '@playwright/test';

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
        name: 'Admin Tester',
        email: 'admin@test.com',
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
        { module: '/branch', canCreate: true, canRead: true, canUpdate: true, canDelete: true },
      ])
    );
    localStorage.setItem('session_menus', JSON.stringify([]));
  }, { t: token });
}

test.describe('Error Handling, Product Add Validation & Guided Required Focus', () => {
  test('Login form empty submit focuses first invalid input and Enter advances one-by-one', async ({ page }) => {
    await page.route('**/api/**', async route => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.goto('/authentication/login', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('button[type="submit"]')).toBeEnabled({ timeout: 20000 });

    // Submit empty form
    await page.locator('button[type="submit"]').click();

    // Should NOT pop a modal alert stealing focus; mat-error should appear
    await expect(page.locator('.swal2-container')).toHaveCount(0);
    await expect(page.locator('mat-error').first()).toBeVisible();

    // Focus should be on email input
    const emailInput = page.locator('input[formControlName="email"]');
    await expect(emailInput).toBeFocused();

    // Fill email and press Enter -> should move focus to password input
    await emailInput.fill('admin@example.com');
    await emailInput.press('Enter');

    const passwordInput = page.locator('input[formControlName="password"]');
    await expect(passwordInput).toBeFocused();
  });

  test('Product page: clean expiry notification (ignores 1899-11-30), dark/light mat-error visibility, guided focus, friendly 500 error', async ({ page }) => {
    await seedAdminSession(page);

    await page.route('**/api/**', async route => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/products') && method === 'POST') {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'ER_DUP_ENTRY: Duplicate entry for key barcode' }),
        });
        return;
      }

      if (url.includes('/products') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: [
              {
                id: 101,
                name: 'Sentinel Date Product',
                expiry_date: '1899-11-30',
                is_deleted: false,
                status: 'Active',
                stock: 10,
                price: 50,
              },
              {
                id: 102,
                name: 'Real Expired Item <tag>',
                expiry_date: '01-01-2020',
                is_deleted: false,
                status: 'Active',
                stock: 5,
                price: 25,
              },
            ],
          }),
        });
        return;
      }

      if (url.includes('/companies') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'Test Corp' }] }),
        });
        return;
      }

      if (url.includes('/categories') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'General', status: 'Active' }] }),
        });
        return;
      }

      if (url.includes('/units') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'Piece', short_name: 'pcs', status: 'Active' }] }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    await page.goto('/product', { waitUntil: 'domcontentloaded' });

    // Verify clean expiry modal for 2020 item, and NO sentinel 1899-11-30 / 46392-day item
    const swal = page.locator('.swal2-popup');
    await expect(swal).toBeVisible({ timeout: 20000 });
    const titleText = await page.locator('.swal2-title').innerText();
    const htmlText = await page.locator('.swal2-html-container').innerText();

    expect(titleText).toContain('1 Expired Product Detected!');
    expect(titleText).not.toMatch(/ðŸ|â|Ã/);
    expect(htmlText).toContain('Real Expired Item <tag>');
    expect(htmlText).not.toContain('Sentinel Date Product');
    expect(htmlText).not.toContain('46392');
    expect(htmlText).not.toMatch(/ðŸ|â€|âŒ|Ã/);

    // Dismiss alert
    await page.locator('.swal2-cancel, .swal2-confirm').last().click();
    await expect(swal).toBeHidden();

    // Open Add Product form
    await page.getByRole('button', { name: /add product/i }).click();
    const form = page.locator('form');
    await expect(form).toBeVisible({ timeout: 15000 });

    // Submit empty form
    await form.locator('button[type="submit"]').click();

    // Verify barcode and other required mat-errors are displayed
    await expect(page.locator('mat-error', { hasText: /barcode is required/i })).toBeVisible();
    await expect(page.locator('mat-error', { hasText: /product name is required|name is required/i }).first()).toBeVisible();

    // First invalid required control (name) should receive focus
    const nameInput = form.locator('input[formControlName="name"]');
    await expect(nameInput).toBeFocused({ timeout: 3000 });

    // Fill name & press Enter -> guided focus moves forward to next empty required control
    await nameInput.fill('QA Verified Widget');
    await nameInput.press('Enter');
    const priceInput = form.locator('input[formControlName="price"]');
    await expect(priceInput).toBeFocused({ timeout: 3000 });

    // Verify mat-error and invalid outline border are visibly red in dark mode too
    await page.evaluate(() => {
      document.documentElement.classList.add('dark', 'dark-theme');
      document.body.classList.add('dark', 'dark-theme');
    });
    const darkErrorRgb = await page.locator('mat-error', { hasText: /barcode is required/i }).evaluate(el => {
      return getComputedStyle(el).color;
    });
    const rgbMatch = darkErrorRgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    expect(rgbMatch).not.toBeNull();
    if (rgbMatch) {
      const r = Number(rgbMatch[1]);
      const g = Number(rgbMatch[2]);
      expect(r).toBeGreaterThan(180);
      expect(r).toBeGreaterThan(g + 50);
    }
    const outlineDiag = await form.locator('mat-form-field.mat-form-field-invalid').first().evaluate(async ff => {
      await new Promise(r => setTimeout(r, 450));
      const el = ff.querySelector('.mdc-notched-outline__leading') as HTMLElement;
      const cs = getComputedStyle(el);
      const tf = ff.querySelector('.mdc-text-field') as HTMLElement | null;
      const matched: string[] = [];
      const scanRules = (rules: CSSRuleList | undefined, prefix = '') => {
        if (!rules) return;
        for (const rule of Array.from(rules)) {
          try {
            const anyRule = rule as any;
            if (anyRule.styleSheet?.cssRules) {
              scanRules(anyRule.styleSheet.cssRules, `${prefix}import > `);
            }
            if (anyRule.cssRules) {
              scanRules(anyRule.cssRules, `${prefix}${anyRule.name || anyRule.conditionText || 'group'} > `);
            }
            const sr = rule as CSSStyleRule;
            if (sr.selectorText && sr.style && (sr.style.borderColor || sr.style.borderTopColor || sr.style.border || sr.style.cssText.includes('0.12'))) {
              if (el.matches(sr.selectorText)) {
                matched.push(`${prefix}${sr.selectorText} => ${sr.style.borderColor || sr.style.borderTopColor || sr.style.border} (${sr.style.getPropertyPriority('border-color')})`);
              }
            }
          } catch {}
        }
      };
      for (const sheet of [...Array.from(document.styleSheets), ...Array.from(document.adoptedStyleSheets || [])]) {
        try { scanRules(sheet.cssRules); } catch {}
      }
      return {
        ffClass: ff.className,
        tfClass: tf?.className || '',
        anims: el.getAnimations().map(a => a.playState),
        csBottom: cs.borderBottomColor,
        csLeft: cs.borderLeftColor,
        borderTopColor: cs.borderTopColor,
        matched,
      };
    });
    console.log('DIAG_OUTLINE:', JSON.stringify(outlineDiag));
    const darkOutlineRgb = outlineDiag.borderTopColor || outlineDiag.csLeft || outlineDiag.csBottom;
    expect(darkOutlineRgb).toMatch(/rgba?\(\s*2\d\d|f87171/i);
    const outMatch = darkOutlineRgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    expect(outMatch).not.toBeNull();
    if (outMatch) {
      expect(Number(outMatch[1])).toBeGreaterThan(180);
      expect(Number(outMatch[1])).toBeGreaterThan(Number(outMatch[2]) + 50);
    }
    await page.evaluate(() => {
      document.documentElement.classList.remove('dark', 'dark-theme');
      document.body.classList.remove('dark', 'dark-theme');
    });

    // Fill remaining required fields on Product form one-by-one and verify guided progression
    await priceInput.fill('100');
    await priceInput.press('Enter');

    const stockInput = form.locator('input[formControlName="stock_in_hand"]');
    await expect(stockInput).toBeFocused({ timeout: 3000 });
    await stockInput.fill('10');
    await stockInput.press('Enter');

    const barcodeInput = form.locator('input[formControlName="barcode"]');
    await expect(barcodeInput).toBeFocused({ timeout: 3000 });
    await barcodeInput.fill('123456789');
    await barcodeInput.press('Enter');

    // Manufacture Date should now be focused -> pick day 1 via calendar -> Expiry Date auto-focuses
    const mfgInput = form.locator('input[formControlName="manufacture_date"]');
    await expect(mfgInput).toBeFocused({ timeout: 3000 });
    await form.locator('input[formControlName="manufacture_date"] ~ mat-datepicker-toggle button, mat-form-field:has(input[formControlName="manufacture_date"]) button[aria-label="Open calendar"]').first().click();
    await page.locator('.mat-calendar-body-cell:not(.mat-calendar-body-disabled)').filter({ hasText: /^1$/ }).first().click();

    const expInput = form.locator('input[formControlName="expiry_date"]');
    await expect(expInput).toBeFocused({ timeout: 3000 });
    await form.locator('mat-form-field:has(input[formControlName="expiry_date"]) button[aria-label="Open calendar"]').first().click();
    await page.locator('.mat-calendar-body-cell:not(.mat-calendar-body-disabled)').filter({ hasText: /^28$/ }).first().click();

    await form.locator('button[type="submit"]').click();

    // Verify user-friendly duplicate message (not Internal Error / ER_DUP_ENTRY)
    const errSwal = page.locator('.swal2-popup');
    await expect(errSwal).toBeVisible({ timeout: 10000 });
    const errBody = await page.locator('.swal2-html-container').innerText();
    expect(errBody.toLowerCase()).toContain('already exists');
    expect(errBody).not.toContain('ER_DUP_ENTRY');
    expect(errBody).not.toContain('Internal Error');
  });

  test('Branch form: empty submit focuses first invalid field and selecting option advances focus one-by-one', async ({ page }) => {
    await seedAdminSession(page);

    await page.route('**/api/**', async route => {
      const url = route.request().url();
      if (url.includes('/companies')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'Acme HQ' }] }),
        });
        return;
      }
      if (url.includes('/branches')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [] }),
        });
        return;
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.goto('/branch', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /add/i }).first().click({ timeout: 20000 });

    const submitBtn = page.locator('form button[type="submit"]');
    await submitBtn.click();

    await expect(page.locator('mat-error').first()).toBeVisible();

    // First required control in BranchForm is company_id mat-select
    const companySelect = page.locator('mat-select[formControlName="company_id"]');
    await expect(companySelect).toBeFocused();

    // Select an option -> guided focus should move to branch name input
    await companySelect.click();
    await page.getByRole('option', { name: 'Acme HQ' }).click();

    const nameInput = page.locator('input[formControlName="name"]');
    await expect(nameInput).toBeFocused({ timeout: 3000 });

    // Fill name and press Enter -> guided focus should move to mobile phone input
    await nameInput.fill('Downtown Branch');
    await nameInput.press('Enter');

    const phoneInput = page.locator('input[formControlName="phone"]');
    await expect(phoneInput).toBeFocused({ timeout: 3000 });
  });

  test('Product page full backend API integration (filters, status, restore, approve, scan, export, import, edit)', async ({ page }) => {
    test.setTimeout(90000);
    await seedAdminSession(page);

    const calls: { method: string; url: string; body?: any; contentType?: string; auth?: string }[] = [];

    const activeProducts = [
      {
        id: 201,
        name: 'Wireless Mouse Pro',
        price: 799,
        stock: 25,
        stock_in_hand: 25,
        barcode: '8901234567890',
        category: 'Electronics',
        base_unit: 'Piece',
        product_type: 'single',
        sale_channel: 'both',
        status: 'active',
        approval_status: 'Approved',
        manufacture_date: '2026-01-01',
        expiry_date: '2028-12-31',
        is_deleted: false,
        purchase_cost: 400,
        retail_price: 899,
        unitConversions: [
          { id: 11, unit_name: 'Box', unit_symbol: 'box', category: 'COUNT', conversion_to_base: 10, is_sale_unit: true, is_purchase_unit: true },
        ],
      },
      {
        id: 203,
        name: 'Mechanical Keyboard',
        price: 2499,
        stock: 12,
        stock_in_hand: 12,
        barcode: '8909876543210',
        category: 'Electronics',
        base_unit: 'Piece',
        product_type: 'single',
        sale_channel: 'online',
        status: 'Draft',
        approval_status: 'Pending Approval',
        manufacture_date: '2026-01-01',
        expiry_date: '2028-12-31',
        is_deleted: false,
      },
    ];

    const trashProducts = [
      {
        id: 202,
        name: 'Deleted USB Hub',
        price: 499,
        stock: 4,
        stock_in_hand: 4,
        barcode: '8905556667778',
        category: 'Electronics',
        base_unit: 'Piece',
        product_type: 'single',
        sale_channel: 'both',
        status: 'inactive',
        approval_status: 'Draft',
        is_deleted: true,
      },
    ];

    await page.route('**/api/**', async route => {
      const req = route.request();
      const url = req.url();
      const method = req.method();
      const parsedUrl = new URL(url);
      const path = parsedUrl.pathname;
      const contentType = req.headers()['content-type'] || '';
      const auth = req.headers()['authorization'] || '';

      calls.push({
        method,
        url: path + parsedUrl.search,
        contentType,
        auth,
        body: req.postData() || undefined,
      });

      if (path.endsWith('/products/scan') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, verified: true, message: 'Barcode verified successfully', data: activeProducts[0] }),
        });
        return;
      }

      if (path.endsWith('/products/export') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'text/csv',
          body: 'ID,Name,Barcode,Price\n201,"Wireless Mouse Pro",8901234567890,799\n',
        });
        return;
      }

      if (path.endsWith('/products/import') && method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: '1 product imported successfully', data: { imported: 1, failed: 0, errors: [] } }),
        });
        return;
      }

      if (path.match(/\/products\/\d+\/status$/) && method === 'PUT') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Product marked as inactive', data: { ...activeProducts[0], status: 'inactive' } }),
        });
        return;
      }

      if (path.match(/\/products\/\d+\/approve$/) && method === 'PUT') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Product action completed', data: { ...activeProducts[1], approval_status: 'Approved' } }),
        });
        return;
      }

      if (path.match(/\/products\/\d+\/restore$/) && method === 'PUT') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Product restored successfully', data: { ...trashProducts[0], is_deleted: false } }),
        });
        return;
      }

      if (path.match(/\/products\/\d+$/) && method === 'GET') {
        const idNum = Number(path.split('/').pop());
        const found = [...activeProducts, ...trashProducts].find(p => p.id === idNum) || activeProducts[0];
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: found }),
        });
        return;
      }

      if (path.match(/\/products\/\d+$/) && method === 'PUT') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Product Updated Successfully', data: activeProducts[0] }),
        });
        return;
      }

      if (path.match(/\/products\/\d+$/) && method === 'DELETE') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, message: 'Deleted successfully' }),
        });
        return;
      }

      if (path.endsWith('/products') && method === 'GET') {
        const isDeleted = parsedUrl.searchParams.get('is_deleted') === 'true';
        const rows = isDeleted ? trashProducts : activeProducts;
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: rows,
            pagination: { totalRecords: rows.length, totalPages: 1, currentPage: 1, limit: 1000, hasNextPage: false, hasPreviousPage: false },
          }),
        });
        return;
      }

      if (path.endsWith('/categories') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: [{ id: 1, name: 'Electronics', status: true }] }),
        });
        return;
      }

      if (path.endsWith('/product-attributes') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { totalItems: 1, data: [{ Id: 1, Name: 'Color' }] } }),
        });
        return;
      }

      if (path.endsWith('/unit-options') && method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: [
              { id: 1, name: 'Piece', symbol: 'pc', category: 'COUNT', status: true },
              { id: 2, name: 'Box', symbol: 'box', category: 'COUNT', status: true },
            ],
          }),
        });
        return;
      }

      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
    });

    await page.goto('/product', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Wireless Mouse Pro')).toBeVisible({ timeout: 20000 });

    // Verify initial products fetch passes limit=1000 and attributes pass limit=500
    expect(calls.some(c => c.method === 'GET' && c.url.includes('/products') && c.url.includes('limit=1000') && c.url.includes('is_deleted=false'))).toBe(true);
    expect(calls.some(c => c.method === 'GET' && c.url.includes('/product-attributes') && c.url.includes('limit=500'))).toBe(true);

    // 1. Server filters: Status -> Product Type -> Category -> Server Search -> Reset
    await page.locator('.psh-filter__chips button', { hasText: /^Active$/ }).click();
    await expect.poll(() => calls.some(c => c.method === 'GET' && c.url.includes('status=active'))).toBe(true);

    await page.locator('.type-filter-group button', { hasText: /^Single$/ }).click();
    await expect.poll(() => calls.some(c => c.method === 'GET' && c.url.includes('product_type=single'))).toBe(true);

    await page.locator('.compact-category-select mat-select').click();
    await page.getByRole('option', { name: 'Electronics' }).click();
    await expect.poll(() => calls.some(c => c.method === 'GET' && c.url.includes('category=Electronics'))).toBe(true);

    await page.locator('.server-search-box input').fill('Mouse');
    await expect.poll(() => calls.some(c => c.method === 'GET' && c.url.includes('search=Mouse'))).toBe(true);

    await page.getByRole('button', { name: /reset/i }).click();
    await expect(page.getByText('Mechanical Keyboard')).toBeVisible();

    // 2. Quick Status Toggle -> PUT /products/201/status
    await page.locator('tr', { hasText: 'Wireless Mouse Pro' }).locator('.status-toggle-pill').click();
    await page.locator('.swal2-confirm').click();
    await expect.poll(() => calls.some(c => c.method === 'PUT' && c.url.includes('/products/201/status'))).toBe(true);
    await page.locator('.swal2-confirm').click().catch(() => {});

    // 3. Approve Pending Product -> PUT /products/203/approve
    await page.locator('tr', { hasText: 'Mechanical Keyboard' }).locator('button.approve').click();
    await page.locator('.swal2-confirm').click();
    await expect.poll(() => calls.some(c => c.method === 'PUT' && c.url.includes('/products/203/approve') && (c.body || '').includes('APPROVE'))).toBe(true);
    await page.locator('.swal2-confirm').click().catch(() => {});

    // 4. Trash Tab -> Restore & Permanent Delete
    await page.locator('.psh-filter__chips button', { hasText: /^Trash$/ }).click();
    await expect(page.getByText('Deleted USB Hub')).toBeVisible();
    await page.locator('tr', { hasText: 'Deleted USB Hub' }).locator('button.restore').click();
    await page.locator('.swal2-confirm').click();
    await expect.poll(() => calls.some(c => c.method === 'PUT' && c.url.includes('/products/202/restore'))).toBe(true);
    await page.locator('.swal2-confirm').click().catch(() => {});

    // Permanent delete from Trash
    await page.locator('tr', { hasText: 'Deleted USB Hub' }).locator('button.delete').click();
    await page.locator('.swal2-confirm').click();
    await expect.poll(() => calls.some(c => c.method === 'DELETE' && c.url.includes('/products/202?permanent=true'))).toBe(true);
    await page.locator('.swal2-confirm').click().catch(() => {});

    // Return to All products
    await page.locator('.psh-filter__chips button', { hasText: /^All$/ }).click();
    await expect(page.getByText('Wireless Mouse Pro')).toBeVisible();

    // 5. Barcode Lookup Scan -> GET /products/scan?barcode=8901234567890
    await page.getByRole('button', { name: /scan barcode/i }).click();
    await page.locator('input[name="scannedCode"]').fill('8901234567890');
    await page.getByRole('button', { name: /find product/i }).click();
    await expect.poll(() => calls.some(c => c.method === 'GET' && c.url.includes('/products/scan') && c.url.includes('8901234567890'))).toBe(true);
    await expect(page.getByText(/Wireless Mouse Pro/i).first()).toBeVisible();
    await page.getByRole('button', { name: /^close$/i }).click();
    // Dismiss post-view Publish Product modal triggered by dialogRef.afterClosed()
    const postViewCancel = page.locator('.swal2-cancel');
    await expect(postViewCancel).toBeVisible({ timeout: 5000 });
    await postViewCancel.click();
    await expect(page.locator('.swal2-popup')).toBeHidden({ timeout: 5000 });

    // 6. Export CSV -> GET /products/export?format=csv with Authorization header
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.getByRole('button', { name: /export csv/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('products-export.csv');
    const exportCall = calls.find(c => c.method === 'GET' && c.url.includes('/products/export'));
    expect(exportCall?.auth).toMatch(/^Bearer\s+/);

    // 7. Import CSV -> multipart/form-data to POST /products/import
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: /^import$/i }).click(),
    ]);
    await fileChooser.setFiles({
      name: 'products.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('name,price,stock\n"Imported Item, With Comma",150,20\n', 'utf8'),
    });
    await expect.poll(() => calls.some(c => c.method === 'POST' && c.url.includes('/products/import') && (c.contentType || '').includes('multipart/form-data'))).toBe(true);
    await page.locator('.swal2-confirm').click().catch(() => {});

    // 8. Edit Product -> clears purchase_cost, sends unit_conversions with category & existing_images on PUT /products/201
    await page.locator('tr', { hasText: 'Wireless Mouse Pro' }).locator('button.edit').click();
    const editForm = page.locator('form');
    await expect(editForm.locator('input[formControlName="name"]')).toHaveValue('Wireless Mouse Pro');
    await editForm.locator('input[formControlName="purchase_cost"]').fill('');
    await editForm.locator('button[type="submit"]').click();

    await expect.poll(() => calls.some(c => c.method === 'PUT' && c.url.includes('/products/201'))).toBe(true);
    const putCall = [...calls].reverse().find(c => c.method === 'PUT' && c.url.includes('/products/201'));
    expect(putCall?.body || '').toContain('name="existing_images"');
    expect(putCall?.body || '').toContain('"category":"COUNT"');
    expect(putCall?.body || '').toContain('name="purchase_cost"');
  });
});
