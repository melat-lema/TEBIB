import { test, expect, type Page } from '@playwright/test';
import { API, SB } from '../helpers/env';
import { seedUser } from '../helpers/auth';
import { mockUserWorld, type World } from '../helpers/mockUser';
import { premium } from '../helpers/data';

test.skip(!SB, 'Set SUPABASE_URL in .env (same value as the frontend VITE_SUPABASE_URL) to run the signed-in tests');

async function openPanel(page: Page, world: Partial<World> = {}) {
  await seedUser(page);
  const mock = await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible, ...world });
  await page.goto('/services/svc-passport');
  await page.getByRole('button', { name: /Ask AI Assistant/ }).click();
  await expect(page.getByRole('heading', { name: 'Tebib Plus' })).toBeVisible();
  return mock;
}

test.describe('Premium panel (AI button on a service page)', () => {
  test('free user: free chat is offered, and Plus costs 99 ETB for 30 days', async ({ page }) => {
    await openPanel(page);
    await expect(page.getByRole('heading', { name: 'Ask a question' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open the chat' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Get Plus · 99 ETB \/ 30 days/ })).toBeVisible();
    await expect(page.getByText(/not an automatic charge/)).toBeVisible();
    await expect(page.getByText('No packs yet.')).toHaveCount(0); // the fixture has one pack
    await expect(page.getByText('Urgent Passport Renewal Pack')).toBeVisible();
  });

  test('"Open the chat" closes the panel and sends the question', async ({ page }) => {
    await openPanel(page);
    await page.getByRole('button', { name: 'Open the chat' }).click();
    await expect(page.getByText('Tell me what I need for: Passport Services').first()).toBeVisible();
  });

  test('buying Plus asks the server to start a payment and goes to the Chapa page', async ({ page }) => {
    await page.route('https://checkout.chapa.co/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Chapa test checkout</h1>' }));
    const { calls } = await openPanel(page);
    await page.getByRole('button', { name: /Get Plus · 99 ETB/ }).click();
    await page.waitForURL('https://checkout.chapa.co/**');
    const checkout = calls.find((c) => c.path === '/premium/checkout');
    expect(checkout).toBeTruthy();
    expect(checkout!.body).toEqual({});                 // the browser never sends a price
  });

  test('payments switched off: says so instead of showing a broken button', async ({ page }) => {
    await openPanel(page, { config: { ...premium.config, enabled: false } });
    await expect(page.getByText('Payments are being set up. Please check back soon.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Get Plus/ })).toHaveCount(0);
  });

  test('Plus user: shows days left, packs used, and the pack form', async ({ page }) => {
    await openPanel(page, { me: premium.plus });
    await expect(page.getByText('Plus is active · 28 days left')).toBeVisible();
    await expect(page.getByText('1 of 10 packs used')).toBeVisible();
    for (const b of ['First time', 'Renewal', 'Lost or damaged', 'Something else', 'Normal', 'Urgent']) await expect(page.getByRole('button', { name: b })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create my pack' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add 30 days · 99 ETB' })).toBeVisible();
  });

  test('creating a pack sends the chosen answers, shows progress, then opens the pack', async ({ page }) => {
    const { calls } = await openPanel(page, { me: premium.plus, packCreateDelayMs: 1500 });
    await page.getByRole('button', { name: 'Renewal' }).click();
    await page.getByRole('button', { name: 'Urgent' }).click();
    await page.getByRole('button', { name: 'Create my pack' }).click();
    await expect(page.getByText('Reading the verified facts…')).toBeVisible();
    await expect(page.getByText(/20 to 40 seconds/)).toBeVisible();
    await expect(page).toHaveURL(/\/premium\/pack-1$/, { timeout: 10_000 });
    const create = calls.find((c) => c.method === 'POST' && c.path === '/premium/packs');
    expect(create!.body).toMatchObject({ serviceId: 'svc-passport', language: 'en', answers: { situation: 'renewal', urgency: 'urgent' } });
    await expect(page.getByRole('heading', { name: 'Urgent Passport Renewal Pack' }).first()).toBeVisible();
  });

  test('a Plus user on a service without enough facts is told so and pointed to services that are ready', async ({ page }) => {
    await openPanel(page, { me: premium.plus, eligibility: premium.notEligible });
    await expect(page.getByText(/Packs are not available for this service yet/)).toBeVisible();
    await expect(page.getByText('Available now for:')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create my pack' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Passport Services' }).click();
    await expect(page).toHaveURL(/\/services\/svc-passport$/);
  });

  test('after the pass ends: no pack form, a clear "ended" notice, renewal offered, old packs still listed', async ({ page }) => {
    await openPanel(page, { me: premium.expired });
    await expect(page.getByText(/Your Plus pass ended on/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Get Plus/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create my pack' })).toHaveCount(0);
    await expect(page.getByText('Urgent Passport Renewal Pack')).toBeVisible();
  });

  test('the panel is available in Amharic', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible });
    await page.goto('/services/svc-passport');
    await page.getByRole('button', { name: /AM/ }).click();
    await page.getByRole('button', { name: /የAI ረዳትን ይጠይቁ/ }).click();
    await expect(page.getByRole('heading', { name: 'ጠቢብ ፕላስ' })).toBeVisible();
  });

  test('the panel closes with the X button', async ({ page }) => {
    await openPanel(page);
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('heading', { name: 'Tebib Plus' })).toHaveCount(0);
  });
});

test.describe('Payment result page', () => {
  const REF = 'tebib-11111111-1111-1111-1111-111111111111';

  test('a confirmed payment says Plus is active', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.plus, eligibility: premium.eligible });
    await page.goto(`/payment/result?tx_ref=${REF}`);
    await expect(page.getByRole('heading', { name: 'Tebib Plus is active' })).toBeVisible();
    await expect(page.getByText(/Your pass is valid until/)).toBeVisible();
  });

  test('a failed payment says you were not charged', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible, verify: { status: 'failed' } });
    await page.goto(`/payment/result?tx_ref=${REF}`);
    await expect(page.getByRole('heading', { name: 'The payment did not go through' })).toBeVisible();
    await expect(page.getByText(/You were not charged/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to dashboard' })).toBeVisible();
  });

  test('a payment still processing keeps checking', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible, verify: { status: 'pending' } });
    await page.goto(`/payment/result?tx_ref=${REF}`);
    await expect(page.getByRole('heading', { name: 'Confirming your payment…' })).toBeVisible();
  });

  test('a server error shows the reference and a "Try again" button', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible });
    await page.route(`${API}/premium/verify/**`, (r) => r.fulfill({ status: 502, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ message: 'Payment received but the pass could not be activated. Please contact support with your reference.' }) }));
    await page.goto(`/payment/result?tx_ref=${REF}`);
    await expect(page.getByRole('heading', { name: 'We could not finish this yet' })).toBeVisible();
    await expect(page.getByText(`Reference: ${REF}`)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('a link without a reference is explained', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.free, eligibility: premium.eligible });
    await page.goto('/payment/result');
    await expect(page.getByText('This payment link is missing its reference.')).toBeVisible();
  });
});

test.describe('Pack page', () => {
  test('shows every section of a pack and offers printing', async ({ page }) => {
    await seedUser(page);
    await mockUserWorld(page, { me: premium.plus, eligibility: premium.eligible });
    await page.addInitScript(() => { (window as any).__printed = false; window.print = () => { (window as any).__printed = true; }; });
    await page.goto('/premium/pack-1');
    await expect(page.getByRole('heading', { name: 'Urgent Passport Renewal Pack' })).toBeVisible();
    for (const h of ['Summary', 'What to bring', 'Fees', 'Your steps', 'Tips', 'Confirm with the office', 'Application letter', 'Based on these verified facts']) {
      await expect(page.getByRole('heading', { name: h })).toBeVisible();
    }
    await expect(page.getByText('Urgent renewal (2 days)')).toBeVisible();
    await expect(page.getByText('Estimated total')).toBeVisible();
    await expect(page.getByText('25,000 ETB').first()).toBeVisible();
    await expect(page.getByText(/Dear Sir\/Madam/)).toBeVisible();
    await page.getByRole('button', { name: 'Copy letter' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    await page.getByRole('button', { name: 'Print or save as PDF' }).click();
    expect(await page.evaluate(() => (window as any).__printed)).toBe(true);
  });
});
