import { test, expect } from '@playwright/test';
import { stubHero } from '../helpers/auth';

test.describe('Landing page', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (!testInfo.title.includes('3D scene')) await stubHero(page); // only the hero test needs the real 3D
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('the navbar is there from the first moment and has the main links', async ({ page }) => {
    const nav = page.locator('nav').first();
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Sign In' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Get Started for Free' })).toBeVisible();
  });

  test('hero text and the 3D scene arrive together', async ({ page }) => {
    test.setTimeout(120_000); // software 3D rendering is slow on some machines
    const hero = page.locator('section.hero-stage');
    await expect(hero).toHaveAttribute('data-ready', 'true', { timeout: 6000 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Navigate Ethiopian');
    // either the WebGL canvas, or the friendly fallback if the machine has no WebGL
    await expect(hero.locator('canvas').or(page.getByText(/3D view could not start/))).toBeVisible();
    // once ready, both sides are fully shown
    const opacities = await page.evaluate(() => ({
      left: getComputedStyle(document.querySelector('.hero-item')!).opacity,
      right: getComputedStyle(document.querySelector('.hero-right')!).opacity,
    }));
    expect(opacities.left).toBe('1');
    expect(opacities.right).toBe('1');
  });

  test('hero stats and buttons are present', async ({ page }) => {
    for (const label of ['Core services', 'AI assistant', 'Languages']) await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Ask the AI/ })).toHaveAttribute('href', '/register');
  });

  test('"Explore Services" scrolls to the services section', async ({ page }) => {
    await page.getByRole('button', { name: 'Explore Services' }).click();
    await expect(page.locator('#services')).toBeInViewport();
  });

  test('services row: five services, and it pauses on hover', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Five services, answered properly.' })).toBeVisible();
    for (const name of ['Passport', 'Kebele ID', 'Business License', 'Driving License', 'Birth Certificate']) {
      await expect(page.locator('.tb-marquee').getByText(name, { exact: true }).first()).toBeAttached();
    }
    const wrap = page.locator('.tb-marquee-wrap');
    await wrap.scrollIntoViewIfNeeded();
    await wrap.hover();
    await expect.poll(() => page.locator('.tb-marquee').evaluate((el) => getComputedStyle(el).animationPlayState)).toBe('paused');
    await page.mouse.move(2, 2);
    await expect.poll(() => page.locator('.tb-marquee').evaluate((el) => getComputedStyle(el).animationPlayState)).toBe('running');
  });

  test('"why", "how it works" and the call to action are all there', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Built so you can trust the number you read.' })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'From question to a prepared visit in three steps.' })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Stop guessing what the office will ask for.' })).toBeAttached();
    await expect(page.getByRole('link', { name: /Create a free account/ })).toHaveAttribute('href', '/register');
  });

  test('scrolling through the whole page never creates a sideways scrollbar', async ({ page }) => {
    const height = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y <= height; y += 500) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(60);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('Features menu lists the section links', async ({ page }) => {
    await page.getByRole('button', { name: 'Features' }).hover();
    await expect(page.getByRole('link', { name: 'Why Tebib' })).toHaveAttribute('href', '#why');
    await expect(page.getByRole('link', { name: 'How it works' })).toHaveAttribute('href', '#how');
  });

  test('sign in and get started lead to the right pages', async ({ page }) => {
    await page.locator('nav').getByRole('link', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goBack();
    await page.locator('nav').getByRole('link', { name: 'Get Started for Free' }).click();
    await expect(page).toHaveURL(/\/register$/);
  });
});
