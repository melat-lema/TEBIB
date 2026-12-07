import { test, expect } from '@playwright/test';
import { API, SB, SB_ANON, LIVE } from '../helpers/env';

// These touch the REAL services. They only read. Run them on purpose with:  npm run test:live
test.skip(!LIVE, 'Live tests are off. Run "npm run test:live" to turn them on.');

const ADMIN = { email: process.env.ADMIN_EMAIL ?? '', password: process.env.ADMIN_PASSWORD ?? '' };
const USER = { email: process.env.TEST_USER_EMAIL ?? '', password: process.env.TEST_USER_PASSWORD ?? '' };

test('Google sign-in is switched on in Supabase', async ({ request }) => {
  test.skip(!SB, 'Set SUPABASE_URL');
  const res = await request.get(`${SB}/auth/v1/settings`, { headers: { apikey: SB_ANON } });
  expect(res.status()).toBe(200);
  expect((await res.json()).external.google, 'Supabase > Authentication > Providers > Google must be enabled and saved').toBe(true);
});

test.describe('Admin (real login)', () => {
  test.skip(!ADMIN.email, 'Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');

  test('API login works and the stats have the right shape', async ({ request }) => {
    const login = await request.post(`${API}/admin/login`, { data: ADMIN });
    expect([200, 201]).toContain(login.status());
    const { token } = await login.json();
    const stats = await request.get(`${API}/admin/stats`, { headers: { Authorization: `Bearer ${token}` } });
    expect(stats.status()).toBe(200);
    const s = await stats.json();
    for (const k of ['approved', 'pending', 'rejected', 'archived']) expect(typeof s.knowledge[k]).toBe('number');
  });

  test('System check reports no failures', async ({ request }) => {
    const { token } = await (await request.post(`${API}/admin/login`, { data: ADMIN })).json();
    const res = await request.get(`${API}/admin/diagnostics`, { headers: { Authorization: `Bearer ${token}` }, timeout: 60_000 });
    expect(res.status()).toBe(200);
    const fails = (await res.json()).checks.filter((c: any) => c.status === 'fail').map((c: any) => `${c.label}: ${c.detail}`);
    expect(fails, 'Fix these in Admin > System check').toEqual([]);
  });

  test('the review badge and the review list agree', async ({ request }) => {
    const { token } = await (await request.post(`${API}/admin/login`, { data: ADMIN })).json();
    const h = { Authorization: `Bearer ${token}` };
    const stats = await (await request.get(`${API}/admin/stats`, { headers: h })).json();
    const list = await (await request.get(`${API}/admin/pending`, { headers: h })).json();
    expect(list.length).toBe(Math.min(stats.knowledge.pending, 300));
  });

  test('signing in through the page opens the dashboard', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel('Admin Email Address').fill(ADMIN.email);
    await page.getByLabel('Password').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Access Dashboard' }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  });
});

test.describe('Normal user (real login)', () => {
  test.skip(!USER.email, 'Set TEST_USER_EMAIL and TEST_USER_PASSWORD in .env');

  async function userToken(request: import('@playwright/test').APIRequestContext) {
    const res = await request.post(`${SB}/auth/v1/token?grant_type=password`, { headers: { apikey: SB_ANON }, data: USER });
    expect(res.status()).toBe(200);
    return (await res.json()).access_token as string;
  }

  test('a normal user cannot use admin endpoints', async ({ request }) => {
    const token = await userToken(request);
    for (const path of ['/admin/stats', '/admin/pending', '/admin/diagnostics']) {
      const res = await request.get(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
      expect([401, 403]).toContain(res.status());
    }
  });

  test('premium status has the expected shape', async ({ request }) => {
    const token = await userToken(request);
    const res = await request.get(`${API}/premium/me`, { headers: { Authorization: `Bearer ${token}` } });
    expect(res.status()).toBe(200);
    const me = await res.json();
    expect(['free', 'plus']).toContain(me.plan);
    expect(typeof me.usage.questionsThisMonth).toBe('number');
  });

  test('logging in through the page reaches the dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email Address').fill(USER.email);
    await page.getByLabel('Password').fill(USER.password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome back');
  });

  test('the chat endpoint streams an answer (uses a little Gemini quota)', async ({ request }) => {
    const res = await request.post(`${API}/chat/stream`, { data: { message: 'How much is a passport?', language: 'en' }, timeout: 60_000 });
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain('"type":"done"');
    expect(text).not.toContain('"type":"error"');
  });
});
