import { test, expect } from '@playwright/test';
import { seedAdmin } from '../helpers/auth';
import { mockAdminApi } from '../helpers/mockAdmin';

test.describe('Review queue', () => {
  test.beforeEach(async ({ page }) => { await seedAdmin(page); });

  test('lists the waiting facts and shows details of the first one', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=review');
    await expect(page.getByRole('button', { name: /All \(3\)/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Changes to published facts \(1\)/ })).toBeVisible();
    await expect(page.locator('textarea').first()).toHaveValue('Urgent e-passport service takes two days.');
    await expect(page.getByText('Quote from the source')).toBeVisible();
  });

  test('news-source facts carry a warning', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=review');
    await page.getByText('Business licenses are renewed online at etrade.gov.et.').first().click();
    await expect(page.getByText(/This came from a news source/)).toBeVisible();
    await expect(page.getByText(/Approving replaces this published fact/)).toBeVisible();
  });

  test('similar facts are shown, and "replace" sends the id of the old fact', async ({ page }) => {
    const { calls } = await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=review');
    await expect(page.getByText(/Similar facts already exist \(2\)/)).toBeVisible();
    await expect(page.getByText('94% similar')).toBeVisible();
    await expect(page.getByText('also waiting')).toBeVisible();

    const approve = page.waitForRequest((r) => r.url().includes('/admin/approve/p1') && r.method() === 'POST');
    await page.getByRole('button', { name: /replace that published fact/ }).click();
    const req = await approve;
    expect(req.postDataJSON()).toMatchObject({ replaceId: 'f1' });
    expect(calls.some((c) => c.path.includes('/admin/approve/p1'))).toBeTruthy();
  });

  test('a plain approve sends no replacement, and the item leaves the list', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=review');
    const approve = page.waitForRequest((r) => r.url().includes('/admin/approve/p1'));
    await page.getByRole('button', { name: 'Approve', exact: true }).click();
    expect((await approve).postDataJSON()).not.toHaveProperty('replaceId');
    await expect(page.getByRole('button', { name: /All \(2\)/ })).toBeVisible();
  });

  test('reject works, and an edited English text is sent with the approval', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=review');
    const reject = page.waitForRequest((r) => r.url().includes('/admin/reject/p1'));
    await page.getByRole('button', { name: 'Reject', exact: true }).click();
    await reject;

    await page.locator('textarea').first().fill('Urgent e-passport service takes two working days.');
    const approve = page.waitForRequest((r) => /\/admin\/approve\//.test(r.url()));
    await page.getByRole('button', { name: /^Approve( and replace)?$/ }).click();
    expect((await approve).postDataJSON().edits.chunk_text).toBe('Urgent e-passport service takes two working days.');
  });

  test('an empty queue says so', async ({ page }) => {
    await mockAdminApi(page);
    // registered after the general mock, so this one wins for this single path
    await page.route('**/admin/pending', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }));
    await page.goto('/admin/dashboard?tab=review');
    await expect(page.getByText('Nothing to review')).toBeVisible();
  });

  test('a failing request shows the real error instead of a blank list', async ({ page }) => {
    await mockAdminApi(page);
    await page.route('**/admin/pending', (r) => r.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'column does not exist' }) }));
    await page.goto('/admin/dashboard?tab=review');
    await expect(page.getByText(/The review queue could not be loaded/)).toBeVisible();
    await expect(page.getByText(/column does not exist/)).toBeVisible();
  });
});
