import type { Page } from '@playwright/test';
import { SB } from './env';

const b64 = (o: unknown) => {
  const bytes = encodeURIComponent(JSON.stringify(o)).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  return btoa(bytes).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
};

/** A JWT-shaped token with an expiry. The app only reads the expiry; the server is mocked, so no real signature is needed. */
export function fakeJwt(extra: Record<string, unknown> = {}, expiresInSec = 3600) {
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: Math.floor(Date.now() / 1000) + expiresInSec, ...extra })}.sig`;
}

/** Makes the admin pages believe an admin is signed in. */
export async function seedAdmin(page: Page) {
  const token = fakeJwt({ role: 'authenticated' });
  await page.addInitScript(
    ([t, u]) => {
      // only once per tab: an init script runs on EVERY page load, which would put the token back right after a logout
      if (sessionStorage.getItem('__e2e_admin')) return;
      sessionStorage.setItem('__e2e_admin', '1');
      localStorage.setItem('adminToken', t);
      localStorage.setItem('adminUser', u);
    },
    [token, JSON.stringify({ id: 'admin-1', email: 'admin@example.com', role: 'admin' })],
  );
}

/** Makes the user pages believe a normal user is signed in (Supabase stores its session in localStorage). */
export async function seedUser(page: Page, opts: { fullName?: string; ageMinutes?: number } = {}) {
  if (!SB) throw new Error('Set SUPABASE_URL in .env (it must match your frontend VITE_SUPABASE_URL).');
  const ref = new URL(SB).hostname.split('.')[0];
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const session = {
    access_token: fakeJwt({ sub: 'user-1', role: 'authenticated' }),
    refresh_token: 'refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    user: {
      id: 'user-1',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'tester@example.com',
      created_at: new Date(Date.now() - (opts.ageMinutes ?? 60 * 24 * 10) * 60_000).toISOString(),
      app_metadata: {},
      user_metadata: { full_name: opts.fullName ?? 'Test User' },
    },
  };
  await page.addInitScript(([k, v]) => {
    if (sessionStorage.getItem('__e2e_user')) return; // once per tab, so logging out really logs out
    sessionStorage.setItem('__e2e_user', '1');
    localStorage.setItem(k, v);
  }, [`sb-${ref}-auth-token`, JSON.stringify(session)]);
}

/**
 * Swaps the heavy 3D scene for an empty stand-in. Tests that are not about the 3D hero run much faster and
 * do not need a graphics card. (A stub is used instead of blocking the file, which would crash the page.)
 */
export async function stubHero(page: Page) {
  await page.route(/HeroCanvas/, (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: 'export default function HeroCanvas(p){ setTimeout(function(){ if (p && p.onReady) p.onReady(); }, 0); return null; }' }),
  );
}
