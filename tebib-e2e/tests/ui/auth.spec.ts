import { test, expect } from '@playwright/test';
import { SB } from '../helpers/env';
import { mockUserWorld, fakeSession } from '../helpers/mockUser';
import { premium } from '../helpers/data';

const needSB = () => test.skip(!SB, 'Set SUPABASE_URL in .env to run this test');

test.describe('Route guards (signed out)', () => {
  for (const path of ['/dashboard', '/services/svc-passport', '/premium/pack-1', '/payment/result?tx_ref=x']) {
    test(`${path} sends you to the login page`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    });
  }
  test('/admin/dashboard sends you to the admin login page', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
  test('unknown pages go to the landing page', async ({ page }) => {
    await page.goto('/this-page-does-not-exist');
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('Login page', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/login'); });

  test('has the form, a way home and a way to register', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
    await expect(page.getByLabel('Email Address')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('link', { name: /Back to home/ })).toHaveAttribute('href', '/');
    await expect(page.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/register');
  });

  test('language switch changes the text to Amharic', async ({ page }) => {
    await page.getByRole('button', { name: /AM/ }).click();
    await expect(page.getByRole('heading', { name: 'እንኳን ደህና መጡ' })).toBeVisible();
  });

  test('wrong password shows a clear error', async ({ page }) => {
    needSB();
    await page.route(`${SB}/auth/v1/token**`, (r) => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials' }) }));
    await page.getByLabel('Email Address').fill('nobody@example.com');
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Invalid email or password. Please try again.').first()).toBeVisible();
  });

  test('a correct login reaches the dashboard', async ({ page }) => {
    needSB();
    await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible });
    await page.route(`${SB}/auth/v1/token**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fakeSession()) }));
    await page.getByLabel('Email Address').fill('tester@example.com');
    await page.getByLabel('Password').fill('correct-password');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10_000 });
  });
});

test.describe('Register page', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/register'); });

  test('has the form and a way home', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Join Tebib Today' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Back to home/ })).toHaveAttribute('href', '/');
  });

  test('different passwords are caught before anything is sent', async ({ page }) => {
    await page.getByLabel('Full Name').fill('Abebe Kebede');
    await page.getByLabel('Email Address').fill('abebe@example.com');
    await page.getByLabel('Password', { exact: true }).fill('secret123');
    await page.getByLabel('Confirm Password').fill('different123');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.getByText('Passwords do not match').first()).toBeVisible();
  });

  test('an email that already exists says so', async ({ page }) => {
    needSB();
    // Supabase hides whether an email exists: it answers with a user that has no identities
    await page.route(`${SB}/auth/v1/signup**`, (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'u1', aud: 'authenticated', email: 'abebe@example.com', identities: [], user_metadata: {}, app_metadata: {}, created_at: new Date().toISOString() }) }),
    );
    await page.getByLabel('Full Name').fill('Abebe Kebede');
    await page.getByLabel('Email Address').fill('abebe@example.com');
    await page.getByLabel('Password', { exact: true }).fill('secret123');
    await page.getByLabel('Confirm Password').fill('secret123');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.getByText('This email is already registered. Please sign in instead.').first()).toBeVisible();
  });
});

test.describe('Continue with Google', () => {
  for (const path of ['/login', '/register']) {
    test(`${path}: explains clearly when Google is switched off in Supabase`, async ({ page }) => {
      needSB();
      await page.route(`${SB}/auth/v1/settings`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ external: { google: false } }) }));
      await page.goto(path);
      await page.getByRole('button', { name: 'Continue with Google' }).click();
      await expect(page.getByText(/Google sign-in is not turned on yet/)).toBeVisible();
    });

    test(`${path}: when Google is on, it starts the Google sign-in`, async ({ page }) => {
      needSB();
      await page.route(`${SB}/auth/v1/settings`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ external: { google: true } }) }));
      await page.route(`${SB}/auth/v1/authorize**`, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>fake google</h1>' }));
      await page.goto(path);
      const authorize = page.waitForRequest((r) => r.url().includes('/auth/v1/authorize') && r.url().includes('provider=google'));
      await page.getByRole('button', { name: 'Continue with Google' }).click();
      await authorize;
    });
  }
});
