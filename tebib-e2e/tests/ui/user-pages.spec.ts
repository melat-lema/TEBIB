import { test, expect } from '@playwright/test';
import { SB } from '../helpers/env';
import { seedUser } from '../helpers/auth';
import { mockUserWorld, SSE } from '../helpers/mockUser';
import { premium } from '../helpers/data';

test.skip(!SB, 'Set SUPABASE_URL in .env (same value as the frontend VITE_SUPABASE_URL) to run the signed-in tests');

async function signedIn(page: import('@playwright/test').Page, me = premium.free, eligibility = premium.eligible, extra = {}) {
  await seedUser(page);
  return mockUserWorld(page, { me, eligibility, ...extra });
}

test.describe('User dashboard', () => {
  test('greets the user, shows stats, the five services and the side panels', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome back, Test User');
    for (const label of ['Services', 'Verified facts', 'Last updated']) await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    for (const name of ['Passport Services', 'Kebele ID & Vital Events', 'Business License Registration', 'Driving License', 'Birth Certificate']) {
      await expect(page.getByRole('heading', { name })).toBeVisible();
    }
    await expect(page.getByText('Recently verified')).toBeVisible();
    await expect(page.getByText('Your recent questions')).toBeVisible();
    await expect(page.getByText('Need a letter or application?')).toBeVisible();
    await expect(page.getByText('Your usage')).toBeVisible();
  });

  test('search and category chips narrow the list', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await page.getByPlaceholder('Search for passports, IDs, licenses...').fill('passport');
    await expect(page.getByRole('heading', { name: 'Driving License' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Passport Services' })).toBeVisible();
    await page.getByPlaceholder('Search for passports, IDs, licenses...').fill('');
    await page.getByRole('button', { name: 'Transport' }).click();
    await expect(page.getByRole('heading', { name: 'Driving License' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Passport Services' })).toHaveCount(0);
  });

  test('language switch and opening a service', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: /AM/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('እንኳን ደህና መጡ');
    await page.getByRole('button', { name: /EN/ }).click();
    await page.getByRole('heading', { name: 'Passport Services' }).click();
    await expect(page).toHaveURL(/\/services\/svc-passport$/);
  });

  test('"Your usage" for a free user offers Plus; for a Plus user it shows the days left', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await expect(page.getByText('Plan: Free')).toBeVisible();
    await expect(page.getByRole('button', { name: /Get Plus · 99 ETB \/ 30 days/ })).toBeVisible();

    const page2 = await page.context().newPage();
    await seedUser(page2);
    await mockUserWorld(page2, { me: premium.plus, eligibility: premium.eligible });
    await page2.goto('/dashboard');
    await expect(page2.getByText('Plan: Tebib Plus')).toBeVisible();
    await expect(page2.getByText('28 days left')).toBeVisible();
    await expect(page2.getByText('1 / 10')).toBeVisible();
    await expect(page2.getByRole('button', { name: 'Add 30 days' })).toBeVisible();
  });

  test('after the pass ends, the card says so and offers renewal', async ({ page }) => {
    await signedIn(page, premium.expired as any);
    await page.goto('/dashboard');
    await expect(page.getByText(/Your Plus pass ended on/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Renew Plus' })).toBeVisible();
    await expect(page.getByText('Packs this pass')).toHaveCount(0);
  });

  test('a pass ending soon shows a warning', async ({ page }) => {
    await signedIn(page, { ...premium.plus, daysLeft: 3 } as any);
    await page.goto('/dashboard');
    await expect(page.getByText(/Your pass ends in 3 days/)).toBeVisible();
  });

  test('logging out returns to the login page', async ({ page }) => {
    await signedIn(page);
    await page.route(`${SB}/auth/v1/logout**`, (r) => r.fulfill({ status: 204 }));
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Logout' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('Chat assistant', () => {
  test('answers appear with bold text and bullets, never raw asterisks, plus sources', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Toggle chat' }).click();
    await expect(page.getByText(/Hello! I am your Tebib AI assistant/)).toBeVisible();
    await page.getByPlaceholder('Ask about passports, IDs, fees...').fill('how can i contact ICS?');
    await page.keyboard.press('Enter');
    await expect(page.locator('strong', { hasText: 'Phone:' })).toBeVisible();
    await expect(page.locator('li', { hasText: '8133' })).toBeVisible();
    await expect(page.getByText('**')).toHaveCount(0);
    await expect(page.getByText('Sources')).toBeVisible();
  });

  test('a quick question on the dashboard opens the chat and sends it', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'How much does a new passport cost?' }).click();
    await expect(page.getByText('How much does a new passport cost?').last()).toBeVisible();
    await expect(page.locator('strong', { hasText: 'Phone:' })).toBeVisible();
  });

  test('a server error shows a friendly message, and "New chat" clears the conversation', async ({ page }) => {
    await signedIn(page, premium.free, premium.eligible, { chatBody: SSE({ type: 'error', message: 'Sorry, something went wrong. Please try again.' }) });
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Toggle chat' }).click();
    await page.getByPlaceholder('Ask about passports, IDs, fees...').fill('hello there');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Sorry, something went wrong. Please try again.')).toBeVisible();
    await page.getByRole('button', { name: 'New chat' }).click();
    await expect(page.getByText('hello there')).toHaveCount(0);
  });

  test('the chat greets in Amharic after switching language', async ({ page }) => {
    await signedIn(page);
    await page.goto('/dashboard');
    await page.getByRole('button', { name: /AM/ }).click();
    await page.getByRole('button', { name: 'Toggle chat' }).click();
    await expect(page.getByText(/ሰላም! እኔ የጠቢብ AI ረዳት ነኝ/)).toBeVisible();
  });
});

test.describe('Service page', () => {
  test('groups facts by category and flags unconfirmed ones', async ({ page }) => {
    await signedIn(page);
    await page.goto('/services/svc-passport');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Passport Services');
    await expect(page.getByRole('heading', { name: 'Fees' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Required documents' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How to apply' })).toBeVisible();
    await expect(page.getByText('A new or renewed passport costs 5,000 ETB.')).toBeVisible();
    await expect(page.getByText('Not yet confirmed with the office')).toBeVisible();
    await expect(page.getByText(/Last verified:/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Visit official website/ })).toHaveAttribute('href', 'https://ics.gov.et');
  });

  test('Amharic view shows the Amharic fact, and a fact without Amharic is marked English only', async ({ page }) => {
    await signedIn(page);
    await page.goto('/services/svc-passport');
    await page.getByRole('button', { name: /AM/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('የፓስፖርት አገልግሎቶች');
    await expect(page.getByText('አዲስ ወይም የታደሰ ፓስፖርት 5,000 ብር ነው።')).toBeVisible();
    await expect(page.getByText('በእንግሊዝኛ ብቻ').first()).toBeVisible();
  });

  test('an unknown service shows "not found"', async ({ page }) => {
    await signedIn(page);
    await page.goto('/services/does-not-exist');
    await expect(page.getByText('Service not found.')).toBeVisible();
  });
});
