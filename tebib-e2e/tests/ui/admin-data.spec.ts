import { test, expect } from '@playwright/test';
import { seedAdmin } from '../helpers/auth';
import { mockAdminApi } from '../helpers/mockAdmin';

test.describe('Admin: sources', () => {
  test.beforeEach(async ({ page }) => { await seedAdmin(page); });

  test('shows each source with what its last run did', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=sources');
    await expect(page.getByRole('heading', { name: 'Sources', exact: true })).toBeVisible();
    await expect(page.getByText('ICS Information Center')).toBeVisible();
    await expect(page.getByText(/Last run/).first()).toBeVisible();
    await expect(page.getByText(/12 unchanged since the last run/)).toBeVisible();
    await expect(page.getByText(/Blocked by robots.txt/).first()).toBeVisible();
  });

  test('"Load starter facts" calls the server and reports the result', async ({ page }) => {
    const { calls } = await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=sources');
    await page.getByRole('button', { name: 'Load starter facts' }).click();
    await expect(page.getByText(/23 added to the Review queue/)).toBeVisible();
    expect(calls.some((c) => c.method === 'POST' && c.path === '/admin/starter-facts')).toBeTruthy();
  });

  test('"Test" shows what the scraper can read from a source', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=sources');
    await page.getByRole('button', { name: 'Test' }).first().click();
    await expect(page.getByText('2 item(s) found')).toBeVisible();
    await expect(page.getByText('Passport guide')).toBeVisible();
  });

  test('"Run" starts one source', async ({ page }) => {
    const { calls } = await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=sources');
    await page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await expect.poll(() => calls.some((c) => c.path === '/admin/scraper/run' && c.body?.sourceId === 's1')).toBeTruthy();
  });

  test('"Import from text" needs enough text and then sends it', async ({ page }) => {
    const { calls } = await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=sources');
    const extract = page.getByRole('button', { name: 'Extract facts' });
    await expect(extract).toBeDisabled();
    await page.getByPlaceholder('Paste the text here…').fill('A new passport costs 5,000 ETB. Bring your birth certificate and Fayda ID to the office.');
    await expect(extract).toBeEnabled();
    await extract.click();
    await expect(page.getByText(/saved for review/)).toBeVisible();
    expect(calls.some((c) => c.path === '/admin/import')).toBeTruthy();
  });
});

test.describe('Admin: logs, knowledge base, system check, usage', () => {
  test.beforeEach(async ({ page }) => { await seedAdmin(page); });

  test('scraper logs are paginated', async ({ page }) => {
    const { calls } = await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=logs');
    await expect(page.getByText('Showing 1–20 of 45')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Showing 21–40 of 45')).toBeVisible();
    expect(calls.some((c) => c.path.includes('page=2'))).toBeTruthy();
    await page.getByRole('button', { name: '3', exact: true }).click();
    await expect(page.getByText('Showing 41–45 of 45')).toBeVisible();
  });

  test('a log row opens to show details', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=logs');
    await page.getByText('Source run 1', { exact: true }).click();
    await expect(page.getByText(/Unchanged since last run/)).toBeVisible();
  });

  test('knowledge base: numbered pages and a page-size choice', async ({ page }) => {
    const { calls } = await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=knowledge');
    await expect(page.getByText('Showing 1–25 of 60')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Showing 26–50 of 60')).toBeVisible();
    await page.getByLabel('Per page').selectOption('50');
    await expect(page.getByText('Showing 1–50 of 60')).toBeVisible();
    expect(calls.some((c) => c.path.includes('pageSize=50'))).toBeTruthy();
  });

  test('knowledge base: the "Add fact" form opens and needs English text', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=knowledge');
    await page.getByRole('button', { name: 'Add fact' }).click();
    await expect(page.getByRole('heading', { name: 'Add fact' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add and publish' })).toBeDisabled();
  });

  test('system check lists problems first and can filter to problems only', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=diagnostics');
    await expect(page.getByText(/problem\(s\) need fixing/)).toBeVisible();
    await expect(page.getByText('Google sign-in (Supabase)')).toBeVisible();
    await expect(page.getByText(/Fix:/).first()).toBeVisible();
    await page.getByRole('button', { name: /Problems only/ }).click();
    await expect(page.getByText('Check number 1', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: /^All/ }).click();
    await expect(page.getByText(/Showing 1–10 of 15/)).toBeVisible();
  });

  test('usage page: charts have visible bars, unanswered questions are listed, and revenue shows', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=analytics');
    await expect(page.locator('[title$=" questions"]')).toHaveCount(14);
    const bar = await page.locator('[title$=" questions"]').first().locator('div').boundingBox();
    expect(bar!.height).toBeGreaterThan(5);
    await expect(page.getByText('Questions Tebib could not answer')).toBeVisible();
    await expect(page.getByText('how do i get a trade license?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add answer' })).toBeVisible();
    await expect(page.getByText('Tebib Plus (monthly pass)')).toBeVisible();
    await expect(page.getByText('active subscribers')).toBeVisible();
  });
});
