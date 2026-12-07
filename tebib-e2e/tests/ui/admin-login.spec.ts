import { test, expect } from '@playwright/test';
import { API } from '../helpers/env';
import { fakeJwt } from '../helpers/auth';
import { mockAdminApi } from '../helpers/mockAdmin';

test.describe('Admin login', () => {
  test('shows the form', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.getByRole('heading', { name: 'Admin Portal' })).toBeVisible();
    await expect(page.getByLabel('Admin Email Address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Access Dashboard' })).toBeVisible();
  });

  test('wrong credentials show an error and stay on the page', async ({ page }) => {
    await page.route(`${API}/admin/login`, (r) => r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'Invalid credentials' }) }));
    await page.goto('/admin/login');
    await page.getByLabel('Admin Email Address').fill('admin@example.com');
    await page.getByLabel('Password').fill('nope');
    await page.getByRole('button', { name: 'Access Dashboard' }).click();
    await expect(page.getByText('Invalid email or password. Please try again.').first()).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test('a normal user who is not an admin is refused with a clear message', async ({ page }) => {
    await page.route(`${API}/admin/login`, (r) => r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'User is not an admin' }) }));
    await page.goto('/admin/login');
    await page.getByLabel('Admin Email Address').fill('user@example.com');
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Access Dashboard' }).click();
    await expect(page.getByText('Access denied: Admin privileges required.').first()).toBeVisible();
  });

  test('a correct login opens the dashboard', async ({ page }) => {
    await mockAdminApi(page);
    await page.route(`${API}/admin/login`, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ token: fakeJwt(), user: { id: 'a1', email: 'admin@example.com', role: 'admin' } }) }));
    // the mock above is registered last, so it wins over the general one for this path
    await page.goto('/admin/login');
    await page.getByLabel('Admin Email Address').fill('admin@example.com');
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Access Dashboard' }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 8000 });
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  });
});
