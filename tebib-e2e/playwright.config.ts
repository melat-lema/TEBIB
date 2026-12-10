import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';
import { SB } from './tests/helpers/env';

if (!SB) {
  console.warn('\n  WARNING: SUPABASE_URL was not found, so the signed-in tests (premium, user pages, login) will be SKIPPED.\n  Fix: put SUPABASE_URL=... in tebib-e2e/.env (same value as VITE_SUPABASE_URL in your frontend), or set FRONTEND_DIR.\n');
} else {
  console.log(`\n  Supabase URL found: ${SB}\n`);
}

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // Several Chrome windows at once, each drawing a 3D scene in software, starve a normal laptop. 3 is a safe default.
  workers: process.env.CI ? 1 : 3,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    navigationTimeout: 60_000,
    actionTimeout: 15_000,
    trace: 'retain-on-failure', // a full recording you can replay when a test fails
    screenshot: 'only-on-failure',
    // lets the 3D scene run in headless Chrome (software rendering)
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  projects: [
    { name: 'desktop', testMatch: /ui\/.*\.spec\.ts/, testIgnore: /ui\/mobile\.spec\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'mobile', testMatch: /ui\/mobile\.spec\.ts/, use: { ...devices['Pixel 5'] } },
    { name: 'api', testMatch: /api\/.*\.spec\.ts/, use: { baseURL: process.env.API_URL ?? 'http://localhost:3000' } },
    { name: 'live', testMatch: /live\/.*\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
});
