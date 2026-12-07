import { test, expect } from '@playwright/test';

test.describe('Admin endpoints are locked', () => {
  const adminGets = ['/admin/stats', '/admin/pending', '/admin/knowledge', '/admin/sources', '/admin/scraper-logs', '/admin/scraper/status', '/admin/diagnostics', '/admin/analytics', '/admin/pending/x/similar'];
  const adminPosts = ['/admin/approve/x', '/admin/reject/x', '/admin/bulk', '/admin/starter-facts', '/admin/import', '/admin/scraper/run', '/admin/sources/test', '/admin/knowledge'];

  for (const path of adminGets) {
    test(`GET ${path} needs a token`, async ({ request }) => {
      expect((await request.get(path)).status()).toBe(401);
    });
    test(`GET ${path} rejects a fake token (the old check accepted any text)`, async ({ request }) => {
      expect((await request.get(path, { headers: { Authorization: 'Bearer not-a-real-token' } })).status()).toBe(401);
    });
  }
  for (const path of adminPosts) {
    test(`POST ${path} needs a token`, async ({ request }) => {
      expect((await request.post(path, { data: {} })).status()).toBe(401);
    });
  }

  test('admin login: missing fields are a 400, wrong credentials are a 401', async ({ request }) => {
    expect((await request.post('/admin/login', { data: {} })).status()).toBe(400);
    expect((await request.post('/admin/login', { data: { email: 'nobody@example.com', password: 'wrong-password' } })).status()).toBe(401);
  });
});

test.describe('Premium endpoints are locked to signed-in users', () => {
  test('personal endpoints need a token', async ({ request }) => {
    expect((await request.get('/premium/me')).status()).toBe(401);
    expect((await request.post('/premium/checkout', { data: {} })).status()).toBe(401);
    expect((await request.post('/premium/packs', { data: {} })).status()).toBe(401);
    expect((await request.get('/premium/packs')).status()).toBe(401);
    expect((await request.get('/premium/packs/x')).status()).toBe(401);
    expect((await request.get('/premium/verify/x')).status()).toBe(401);
  });

  test('a fake token does not work either', async ({ request }) => {
    expect((await request.get('/premium/me', { headers: { Authorization: 'Bearer fake' } })).status()).toBe(401);
  });

  test('the payment webhook and callback accept garbage without crashing or granting anything', async ({ request }) => {
    const hook = await request.post('/premium/webhook', { data: { tx_ref: 'garbage' } });
    expect([200, 201]).toContain(hook.status()); // Nest answers POST with 201 by default
    expect((await request.get('/premium/callback?tx_ref=garbage')).status()).toBe(200);
  });
});

test.describe('Chat endpoint input checks', () => {
  test('an empty message is refused', async ({ request }) => {
    const res = await request.post('/chat/stream', { data: { message: '   ', language: 'en' } });
    expect(res.status()).toBe(400);
  });
  test('a very long message is refused', async ({ request }) => {
    const res = await request.post('/chat/stream', { data: { message: 'a'.repeat(1001), language: 'en' } });
    expect(res.status()).toBe(400);
  });
});
