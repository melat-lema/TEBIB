import { test, expect } from '@playwright/test';

// These run against your REAL backend (API_URL). They only read: nothing is created or changed.

test.describe('Public endpoints', () => {
  test('GET /services lists the services', async ({ request }) => {
    const res = await request.get('/services');
    expect(res.status()).toBe(200);
    const list = await res.json();
    expect(Array.isArray(list)).toBe(true);
    expect(list.length).toBeGreaterThanOrEqual(1);
    for (const s of list) {
      expect(s).toHaveProperty('id');
      expect(s).toHaveProperty('name_en');
      expect(s).toHaveProperty('name_am');
      expect(s).toHaveProperty('category');
    }
  });

  test('GET /services/:id returns one service', async ({ request }) => {
    const list = await (await request.get('/services')).json();
    const res = await request.get(`/services/${list[0].id}`);
    expect(res.status()).toBe(200);
    expect((await res.json()).id).toBe(list[0].id);
  });

  test('GET /premium/config has the price and the switch', async ({ request }) => {
    const res = await request.get('/premium/config');
    expect(res.status()).toBe(200);
    const c = await res.json();
    expect(typeof c.monthlyEtb).toBe('number');
    expect(c.monthlyEtb).toBeGreaterThan(0);
    expect(c.currency).toBe('ETB');
    expect(c.passDays).toBe(30);
    expect(typeof c.enabled).toBe('boolean');
  });

  test('eligibility rejects a bad id and answers for a real service', async ({ request }) => {
    expect((await request.get('/premium/eligibility/not-a-uuid')).status()).toBe(400);
    const list = await (await request.get('/services')).json();
    const res = await request.get(`/premium/eligibility/${list[0].id}`);
    expect(res.status()).toBe(200);
    const e = await res.json();
    expect(typeof e.eligible).toBe('boolean');
    expect(typeof e.facts).toBe('number');
    expect(e.minFacts).toBeGreaterThanOrEqual(1);
    expect(e.minFacts).toBeLessThanOrEqual(5); // the safety cap: a typo like 50 in .env must not lock everything
  });
});
