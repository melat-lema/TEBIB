# Tebib end-to-end tests (Playwright) — step by step

Playwright opens a real Chrome browser and uses your app like a person would: it clicks, types, and checks what it sees.
If something breaks later, a test turns red and tells you where.

IMPORTANT: I wrote these from your code but could not run them (no internet where I work).
Expect a few tests to need a small fix on the first run. Section 5 shows exactly how.

## Two kinds of tests
- **Mocked tests** (`tests/ui`): the backend and Supabase are replaced by fake answers. Fast, free, safe: they never touch your database, never call Gemini, never spend money.
- **Real checks** (`tests/api`, `tests/live`): talk to your real running backend. `api` only reads. `live` is off unless you ask for it.

## 1. One-time setup (Windows PowerShell)
1. Check Node is installed:  `node -v`   (18 or newer)
2. Unzip this folder next to your project, then:
```
cd tebib-e2e
npm install
npx playwright install chromium
copy .env.example .env
```
3. Open `.env` and fill it in. `SUPABASE_URL` and `SUPABASE_ANON_KEY` must be the SAME values as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your frontend `.env`.

## 2. Start your app (leave both running)
Terminal 1 (backend):  `npm run start:dev`    -> http://localhost:3000
Terminal 2 (frontend): `npm run dev`          -> http://localhost:5173
Terminal 3 (tests):    `cd tebib-e2e`

## 3. Run the tests
Start small, then widen:
```
npm run test:api        # real backend, read-only: are the doors locked? do the basics answer?
npm run test:desktop    # all page tests in desktop Chrome (mocked)
npm run test:mobile     # phone-size checks
npm test                # everything except "live"
npm run test:ui         # friendly window: click a test to run it and watch it
npm run test:headed     # watch the browser while tests run
```
Optional real-account tests (fill ADMIN_* / TEST_USER_* in .env first; use a test account):
```
npm run test:live
```

## 4. Reading the result
- Green = passed, red = failed. The list tells you the test name and the line.
- Full report with screenshots:  `npm run report`
- Each failed test keeps a "trace": a recording you can step through (open it from the report).

## 5. When a test fails (it will, a few times)
First decide: is the APP wrong, or the TEST?
1. Run only that file, watching:  `npx playwright test tests/ui/landing.spec.ts --headed --debug`
2. "locator not found / strict mode violation" = the test looked for text the page does not have exactly (or finds twice). Fix the text in the test, or add `.first()`.
3. To find the right selector, record yourself:  `npm run codegen`  — click around your app and it prints the correct code.
4. "SUPABASE_URL" skips = the signed-in tests need that value in `.env`.
5. Everything fails with connection refused = the backend or frontend is not running.
6. If the 3D hero is slow on your PC, the landing test may need a longer timeout (change 6000 to 10000).
7. If a test shows a REAL bug (for example the sidebar moves, or a locked endpoint answers 200), do not change the test: fix the app.

## 6. What the tests cover
| File | What it checks |
|---|---|
| ui/landing | navbar, hero appears together, services row pauses on hover, sections, no sideways scroll, links |
| ui/mobile | phone menu, forms fit the screen |
| ui/auth | route guards, login errors, register checks, "already registered", Google switched off/on message |
| ui/admin-login | admin login success/failure/not-admin |
| ui/admin-layout | all 7 tabs, sidebar stays fixed, badge, expired session, live scraper bar, overview + chart bars |
| ui/admin-review | review list, news warning, similar facts + "replace", approve/reject/edit |
| ui/admin-data | sources, starter facts, test/run, import, logs pages, knowledge pages, system check, usage charts |
| ui/user-pages | dashboard, search, categories, language, usage card (free/plus/ending/expired), logout, chat (bold, bullets, errors, Amharic), service page |
| ui/premium | AI panel states, buying Plus, creating a pack, progress, not-ready services, expired pass, payment result, pack page |
| api/public-api | services, premium config, eligibility cap |
| api/security | every admin and premium endpoint refuses no/fake tokens, chat input limits, webhook safety |
| live/live | Google enabled, real admin + user login, System check clean, normal user blocked from admin, chat stream |

## 7. What a robot cannot check — do these by hand
- Real Chapa checkout with Chapa's test numbers, including Telebirr if it appears.
- Real "Continue with Google" with a real Google account (after you enable it).
- The email confirmation link, if confirmation is on in Supabase.
- Whether Amharic text is correct (ask a native speaker).
- Whether AI answers and packs are accurate: read 10 answers per service against the official source.
- Whether scraped facts are right: that is what the Review queue is for.
- Test a real pass expiry: in the Supabase SQL Editor run
  `update public.subscriptions set ends_at = now() - interval '1 day' where user_id = 'YOUR-USER-ID';`
  then refresh the dashboard: it must show Free + "ended" and block new packs.
  Undo: `... set ends_at = now() + interval '30 days' ...`
- Feel: does the hero load smoothly on a real phone and a slow connection?

## 8. Your first own test (copy this pattern)
```ts
import { test, expect } from '@playwright/test';
test('landing has a sign in link', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Sign In' }).first()).toBeVisible();
});
```

## 9. Safety rules
- Mocked tests cannot change your data. API tests only read. Live tests only read.
- Never put your real admin password in a file you share. `.env` is ignored by Git.
- Do not point write-type tests at production.
