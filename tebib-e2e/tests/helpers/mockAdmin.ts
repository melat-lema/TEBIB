import type { Page, Route } from '@playwright/test';
import { API } from './env';
import * as d from './data';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

export interface Call { method: string; path: string; body: any }

/**
 * Replaces the whole backend (everything under API_URL) with fake answers, so admin tests are fast,
 * repeatable, and can never change your real data. `calls` records what the page asked for.
 */
export async function mockAdminApi(page: Page, o: { status?: number; scraperStatus?: any; stats?: any; logsTotal?: number } = {}) {
  const calls: Call[] = [];
  await page.route(`${API}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    let body: any = null;
    try { body = req.postDataJSON(); } catch { /* no body */ }
    calls.push({ method, path: path + url.search, body });

    const json = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(data) });
    if (o.status && path.startsWith('/admin/')) return json({ message: 'Unauthorized' }, o.status);

    if (path === '/services') return json(d.services);
    if (path === '/admin/stats') return json(o.stats ?? d.stats);
    if (path === '/admin/scraper/status') return json(o.scraperStatus ?? { running: false, startedAt: 0, sourceName: '', sourcesDone: 0, sourcesTotal: 0, itemsDone: 0, itemsTotal: 0, savedTotal: 0, elapsedSec: 0, lastFinished: null });
    if (path === '/admin/pending') return json(d.pending);
    if (/^\/admin\/pending\/[^/]+\/similar$/.test(path)) return json(d.similar);
    if (/^\/admin\/(approve|reject)\//.test(path) && method === 'POST') return json({ ok: true });
    if (path === '/admin/bulk') return json({ done: 1, failed: [] });
    if (path === '/admin/knowledge' && method === 'GET') {
      const size = Number(url.searchParams.get('pageSize') ?? 25);
      const page_ = Number(url.searchParams.get('page') ?? 1);
      const total = 60;
      const rows = Array.from({ length: Math.min(size, total - (page_ - 1) * size) }, (_, i) => ({
        id: `k${page_}-${i}`, service_id: 'svc-passport', service_name: 'Passport Services', chunk_text: `Knowledge fact number ${(page_ - 1) * size + i + 1}.`, chunk_text_am: null,
        category: 'fee', status: 'approved', source_type: 'website', source_details: 'ICS', source_url: null, trust_level: 'official', last_verified_at: d.iso(-1), created_at: d.iso(-1),
      }));
      return json({ rows, total, page: page_, pageSize: size });
    }
    if (path === '/admin/knowledge') return json({ id: 'new' });
    if (path === '/admin/sources' && method === 'GET') return json(d.sources);
    if (path === '/admin/sources/test') return json({ ok: true, itemCount: 2, items: [{ title: 'Passport guide', url: 'https://ics.gov.et/a', chars: 900, words: 150, relevant: true, preview: 'x' }, { title: 'News', url: 'https://ics.gov.et/b', chars: 300, words: 50, relevant: false, preview: 'y' }], sample: 'Extracted text sample', hints: [] });
    if (path === '/admin/starter-facts') return json({ added: 23, skipped: 0, missingServices: [] });
    if (path === '/admin/import') return json({ outcome: 'saved', found: 3, saved: 2, updates: 0, duplicates: 1, rejected: 0, rejectedSamples: [], failed: false });
    if (path === '/admin/scraper/run') return json({ started: true });
    if (path === '/admin/scraper-logs') {
      const size = Number(url.searchParams.get('pageSize') ?? 20);
      const page_ = Number(url.searchParams.get('page') ?? 1);
      const total = o.logsTotal ?? 45;
      const rows = Array.from({ length: Math.min(size, total - (page_ - 1) * size) }, (_, i) => ({
        id: `l${page_}-${i}`, source_name: `Source run ${(page_ - 1) * size + i + 1}`, status: i % 7 === 0 ? 'failed' : 'success', messages_fetched: 10, updates_made: 0, duration_ms: 3000,
        ran_at: d.iso(-(page_ * 0.1 + i * 0.01)), error_message: i % 7 === 0 ? 'Blocked by robots.txt' : null, items_failed: 0, details: { unchanged: 10, not_relevant: 0, rejected: 0, duplicates: 0, rejected_samples: [], trace: [] },
      }));
      return json({ rows, total, page: page_, pageSize: size });
    }
    if (path === '/admin/analytics') return json(d.analytics);
    if (path === '/admin/diagnostics') return json({ ranAt: d.iso(0), checks: d.checks });
    return json({ message: `unmocked ${method} ${path}` }, 404);
  });
  return { calls };
}
