import type { Page, Route } from '@playwright/test';
import { API, SB } from './env';
import * as d from './data';
import { fakeJwt } from './auth';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

export interface World {
  me: any;
  eligibility: any;
  config?: any;
  googleEnabled?: boolean;
  chatBody?: string;
  packCreateDelayMs?: number;
  verify?: any;
  checkoutUrl?: string;
}

export const SSE = (...events: unknown[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('');

/** Fakes Supabase (database + auth settings) and the Tebib backend for the signed-in user pages. */
export async function mockUserWorld(page: Page, w: World) {
  const calls: Array<{ method: string; path: string; body: any }> = [];
  const json = (route: Route, data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(data) });

  if (SB) {
    await page.route(`${SB}/auth/v1/settings`, (r) => json(r, { external: { google: w.googleEnabled ?? true, email: true } }));
    await page.route(`${SB}/auth/v1/user`, (r) => json(r, { id: 'user-1', email: 'tester@example.com', aud: 'authenticated', user_metadata: { full_name: 'Test User' }, app_metadata: {}, created_at: d.iso(-10) }));
    await page.route(`${SB}/rest/v1/**`, async (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const url = new URL(req.url());
      const table = url.pathname.split('/').pop();
      let rows: any[] = table === 'services' ? d.services : table === 'knowledge_base' ? d.facts : table === 'chat_history' ? d.chats : [];
      const eq = (col: string) => { const v = url.searchParams.get(col); return v?.startsWith('eq.') ? v.slice(3) : null; };
      if (eq('id')) rows = rows.filter((r) => r.id === eq('id'));
      if (eq('service_id')) rows = rows.filter((r) => r.service_id === eq('service_id'));
      if ((req.headers()['accept'] ?? '').includes('vnd.pgrst.object')) return rows[0] ? json(route, rows[0]) : json(route, { code: 'PGRST116', message: 'not found' }, 406);
      return json(route, rows);
    });
  }

  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    let body: any = null;
    try { body = req.postDataJSON(); } catch { /* none */ }
    calls.push({ method, path: path + url.search, body });

    if (path === '/services') return json(route, d.services);
    if (path === '/premium/config') return json(route, w.config ?? d.premium.config);
    if (path === '/premium/me') return json(route, w.me);
    if (path.startsWith('/premium/eligibility/')) return json(route, w.eligibility);
    if (path === '/premium/checkout') return json(route, { checkoutUrl: w.checkoutUrl ?? 'https://checkout.chapa.co/test-checkout', txRef: 'tebib-11111111-1111-1111-1111-111111111111' });
    if (path === '/premium/packs' && method === 'POST') {
      if (w.packCreateDelayMs) await new Promise((r) => setTimeout(r, w.packCreateDelayMs));
      return json(route, { packId: 'pack-1' });
    }
    if (path === '/premium/packs') return json(route, [{ id: 'pack-1', title: 'Urgent Passport Renewal Pack', createdAt: d.iso(0), service: { name_en: 'Passport Services' } }]);
    if (path.startsWith('/premium/packs/')) return json(route, d.premium.pack);
    if (path.startsWith('/premium/verify/')) return json(route, w.verify ?? { status: 'completed', endsAt: d.iso(30) });
    if (path === '/chat/stream') {
      return route.fulfill({
        status: 200, headers: { ...cors, 'content-type': 'text/event-stream' },
        body: w.chatBody ?? SSE({ type: 'meta', decision: 'rag' }, { type: 'token', text: 'You can contact ICS:\n\n* **Phone:** 8133 (free call line)\n* **Email:** info@ics.gov.et' }, { type: 'done', sources: [{ text: 'ICS contact', source: 'ICS', url: null, verifiedAt: null }], sessionId: 's1' }),
      });
    }
    return json(route, { message: `unmocked ${method} ${path}` }, 404);
  });
  return { calls };
}

/** A fake successful Supabase password login response. */
export const fakeSession = () => ({
  access_token: fakeJwt({ sub: 'user-1', role: 'authenticated' }), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r',
  user: { id: 'user-1', aud: 'authenticated', role: 'authenticated', email: 'tester@example.com', created_at: d.iso(-10), app_metadata: {}, user_metadata: { full_name: 'Test User' } },
});
