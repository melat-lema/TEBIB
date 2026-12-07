import { test, expect } from '@playwright/test';
import { seedAdmin } from '../helpers/auth';
import { mockAdminApi } from '../helpers/mockAdmin';
import { stats } from '../helpers/data';

test.describe('Admin layout', () => {
  test.beforeEach(async ({ page }) => {
    await seedAdmin(page);
  });

  test('all seven sections are in the sidebar and each one opens', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard');
    const tabs: Array<[string, string]> = [
      ['Overview', 'Overview'], ['Review queue', 'Review queue'], ['Knowledge base', 'Knowledge base'], ['Sources', 'Sources'],
      ['Scraper logs', 'Scraper logs'], ['Usage & revenue', 'Usage'], ['System check', 'System check'],
    ];
    for (const [button, heading] of tabs) {
      await page.getByRole('button', { name: new RegExp(`^${button.replace(/[&]/g, '\\$&')}`) }).click();
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    }
  });

  test('the sidebar stays put and only the page area scrolls', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard?tab=knowledge');
    await expect(page.getByText('Knowledge fact number 1.')).toBeVisible();

    const logout = page.getByRole('button', { name: 'Log out' });
    const before = await logout.boundingBox();
    expect(before).not.toBeNull();

    await page.locator('main').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.waitForTimeout(150);

    const after = await logout.boundingBox();
    expect(after!.y).toBeCloseTo(before!.y, 0);                       // did not move
    expect(after!.y + after!.height).toBeLessThanOrEqual(768);         // still on screen
    expect(await page.evaluate(() => window.scrollY)).toBe(0);         // the window itself never scrolled
  });

  test('the sidebar badge shows the real number of facts waiting', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard');
    await expect(page.getByRole('button', { name: /Review queue/ })).toContainText('3');
  });

  test('an expired admin session sends you back to the login page', async ({ page }) => {
    await mockAdminApi(page, { status: 401 });
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/admin\/login$/, { timeout: 8000 });
  });

  test('a running scraper shows a progress bar with the source name', async ({ page }) => {
    await mockAdminApi(page, { scraperStatus: { running: true, startedAt: Date.now(), sourceName: 'ICS Information Center', sourcesDone: 0, sourcesTotal: 3, itemsDone: 12, itemsTotal: 40, savedTotal: 0, elapsedSec: 75, lastFinished: null } });
    await page.goto('/admin/dashboard');
    await expect(page.getByText(/Scraper running · ICS Information Center/)).toBeVisible();
    await expect(page.getByText(/page 12\/40/)).toBeVisible();
  });

  test('overview shows the real numbers and the facts-per-day chart has visible bars', async ({ page }) => {
    await mockAdminApi(page);
    await page.goto('/admin/dashboard');
    await expect(page.getByRole('button', { name: /Awaiting review/ })).toContainText(String(stats.knowledge.pending));
    await expect(page.getByRole('button', { name: /Published facts/ })).toContainText(String(stats.knowledge.approved));
    await expect(page.getByText('Active sources')).toBeVisible();
    const bars = page.locator('[title$=" facts"]');
    await expect(bars).toHaveCount(14);
    const tall = await bars.first().locator('div').boundingBox(); // day 0 has 4 facts in the fixture
    expect(tall!.height).toBeGreaterThan(5);
    await expect(page.getByText('Needs attention')).toBeVisible();
    await expect(page.getByText('Coverage by service')).toBeVisible();
  });
});
