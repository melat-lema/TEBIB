# Tebib (ጠቢብ): Ethiopian Government Services Assistant

Tebib helps people in Ethiopia find accurate, up-to-date information about government services (passport, Kebele ID and Fayda, business license, driving license, birth certificate) in **Amharic and English**.

The idea that shapes everything: **users only ever see facts that a person has reviewed.** Facts come from official sources (scraped or typed in), land in a review queue, and are published only when an admin approves them. The chatbot answers only from published facts and says so when it does not know.

---

## Features

**For users**
- Landing page with a 3D hero (WebGL, with a loader and a no-JavaScript fallback)
- Sign up and sign in with email, or Google
- Dashboard: services, verified-fact counts, recently verified updates, quick questions, personal usage
- Service pages: facts grouped by category (fees, documents, steps, contacts), with source, date and "not yet confirmed" badges
- AI chat: streamed answers, sources shown, Amharic and English, rate limited
- **Tebib Plus** (paid 30-day pass via Chapa) with **Application Packs**: a personal checklist, fees, steps and a letter, built only from verified facts, printable as PDF

**For admins** (`/admin/login`)
- Overview, review queue, knowledge base, sources, scraper logs, usage and revenue, system check
- Review queue: edit before approving, see similar or duplicate facts, "approve and replace" an older fact
- Scraper: reads official pages, checks every extracted fact against its source text, flags changes to published facts
- Import from text: paste an official notice and turn it into reviewable facts
- Live scraper progress bar and a System check page that tells you what is misconfigured

---

## Architecture

```
 Browser (React + Vite)
   │  Supabase JS (login, public reads of approved facts)
   │  REST + SSE
   ▼
 Backend (NestJS) ──► Supabase (Postgres + pgvector + Auth)
   │   ├─ Chat: rule-based router → retrieval (pgvector) → Gemini (streamed)
   │   ├─ Scraper: fetch → extract (Gemini) → validate → pending facts
   │   ├─ Admin API (token verified server-side, role = admin)
   │   └─ Premium: Chapa checkout → server-side verify → 30-day pass → packs
   └──► Gemini API, Chapa API
```

| Layer | Tech |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS, Framer Motion, three.js (`@react-three/fiber`) |
| Backend | NestJS, LangGraph, RAG,  cheerio + axios (scraper) |
| Data and auth | Supabase (Postgres, pgvector, Auth, Row Level Security) |
| AI | Google Gemini (answers and extraction) and `gemini-embedding-2` (768-dim embeddings) |
| Payments | Chapa |
| Tests | Playwright |

---

## Repository layout

```
backend/        NestJS API
  src/modules/
    ai/         chat graph, router, streaming controller, Gemini service
    knowledge/  embeddings, search, fact editing
    scraper/    fetchers, validation, scheduling, import-from-text
    admin/      admin API, guard, diagnostics, starter facts
    premium/    Chapa checkout, passes, Application Packs
    services/ seed/ chat-history/
frontend/       React app (pages, components, admin screens)
tebib-e2e/      Playwright tests (UI with mocks, API checks, optional live tests)
sql/            database migrations (see "Database setup")
```

---

## Getting started

### 1. Requirements
- Node.js 18 or newer
- A Supabase project
- A Google AI (Gemini) API key
- Optional: a Chapa account (test mode is enough to start)

### 2. Database setup
Open the Supabase **SQL Editor** and run, in this order:

1. Your base tables must already exist: `services`, `knowledge_base` (with `embedding vector(768)`), `chat_history`, `payments`, `scraper_logs`, `scrape_sources`, `scraped_items`, `profiles`, and the `match_documents` function (pgvector enabled).
2. `sql/ALL_IN_ONE.sql`. It is safe to run more than once and adds: profile creation for new users (email and Google), the `answered` tracking column, passes and packs tables, the scraper index-crawl method, and the starting sources. Check the small result table it prints at the end.
3. `sql/08_approved_only_search.sql`. Makes chat search read **approved facts only**. Run System check afterwards to confirm.
4. `sql/09_secondary_sources.sql` (optional extra sources for Birth Certificate and Business License).

Then seed the five services (`GET /seed/all` once, or insert them yourself).

**Create your admin account**
1. Supabase → Authentication → Users → Add user (tick *Auto Confirm User*).
2. Run:
```sql
insert into public.profiles (id, email, role)
select id, email, 'admin' from auth.users where email = 'you@example.com'
on conflict (id) do update set role = 'admin';
```

### 3. Environment variables

**`backend/.env`**
| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Your project URL |
| `SUPABASE_KEY` | The **secret / service_role** key. Server only, never in the frontend or in Git |
| `SUPABASE_ANON_KEY` | The publishable (anon) key, used for admin sign-in |
| `GEMINI_API_KEY` | Gemini key |
| `FRONTEND_URL` | Public address of the site (payment return page). Default `http://localhost:5173` |
| `CHAPA_SECRET_KEY` | Chapa secret key (`CHASECK_TEST-…` while testing). Payments are off if empty |
| `PREMIUM_MONTHLY_ETB` | Price of a 30-day pass (default 99) |
| `PREMIUM_PACKS_PER_MONTH` | Packs included per pass (default 10) |
| `PREMIUM_MIN_FACTS` | Verified facts a service needs before packs are offered (kept between 1 and 5) |
| `SCRAPER_CRON_ENABLED` | `true` to run the schedule (websites daily 06:00, Telegram every 6 h, Addis Ababa time) |
| `SCRAPER_RESPECT_ROBOTS` | Default `true`. Keep it on |
| `SCRAPER_MAX_AGE_DAYS` | News older than this is skipped (default 400) |
| `SCRAPER_INDEX_MAX` | Max pages read per index crawl (default 40) |
| `CHAT_RATE_PER_MIN`, `CHAT_RATE_PER_DAY` | Chat limits (defaults: visitors 8/min and 60/day, signed-in 20/min and 300/day) |
| `GEMINI_CHAT_MODEL`, `GEMINI_FALLBACK_MODEL`, `GEMINI_THINKING_LEVEL` | Optional model tuning (a lower thinking level is faster) |
| `RAG_MIN_SCORE` | Retrieval confidence threshold (default 0.65) |
| `SCRAPER_ADMIN_KEY` | Key for the legacy `POST /scraper/run-pipeline` endpoint |

**`frontend/.env`**
```
VITE_API_URL=http://localhost:3000
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
```
`VITE_` values are fixed at build time: rebuild after changing them.

### 4. Run locally
```bash
# terminal 1
cd backend && npm install && npm run start:dev      # http://localhost:3000

# terminal 2
cd frontend && npm install && npm run dev           # http://localhost:5173
```

### 5. First content (so the app has something to say)
1. Sign in at `/admin/login` → **System check** → fix anything red.
2. **Sources** → *Load starter facts*, then open **Review queue** and approve what is correct (each links to its source).
3. Turn on sources you trust, press *Test*, then *Run*. Watch the progress bar and the **Scraper logs**.
4. For anything the scraper cannot read, copy the official text into **Sources → Import from text**.
5. Check **Usage → Questions Tebib could not answer** weekly. It is your to-do list.

---

## Google sign-in
Google must be enabled in Supabase or the button shows a clear message instead of working.
1. Google Cloud Console → Credentials → *OAuth client ID* → type **Web application**. Add the redirect URI shown in Supabase (`https://YOUR-PROJECT.supabase.co/auth/v1/callback`).
2. Supabase → Authentication → Providers → **Google** → enable, paste Client ID and Secret, **Save**.
3. Authentication → URL Configuration: set your Site URL and add it to Redirect URLs.
4. Admin → System check should show "Google sign-in" green.

## Payments (Chapa)
- **Tebib Plus** is a **30-day pass**, not an automatic recurring charge (mobile-money payments cannot be reliably auto-debited). Renewing adds 30 days on top.
- The browser never sets the price. After Chapa redirects back, the **server asks Chapa** whether the payment succeeded before activating anything. The result page and the dashboard both recover a payment that finished while the tab was closed.
- Packs are only offered for services with enough verified facts, and any fee that is not in the verified facts is removed from a pack.
- Live mode needs Chapa's approval. Set the webhook to `https://YOUR-BACKEND/premium/webhook` (optional: it only triggers the same server-side check).

## Key endpoints
| Area | Endpoints |
|---|---|
| Public | `GET /services`, `GET /premium/config`, `GET /premium/eligibility/:serviceId`, `POST /chat/stream` (SSE) |
| Signed-in user | `GET /premium/me`, `POST /premium/checkout`, `GET /premium/verify/:txRef`, `POST/GET /premium/packs`, `GET /premium/packs/:id` |
| Admin (Bearer token, role `admin`) | `/admin/stats`, `/pending`, `/approve/:id`, `/reject/:id`, `/knowledge`, `/sources`, `/import`, `/starter-facts`, `/scraper/run`, `/scraper/status`, `/scraper-logs`, `/analytics`, `/diagnostics` |

---

## Testing
```bash
cd tebib-e2e
npm install
npx playwright install chromium
cp .env.example .env
npm run test:api       # real backend, read-only: are the endpoints locked and answering?
npm run test:desktop   # page tests with the backend and Supabase mocked (nothing real is touched)
npm run test:ui        # interactive runner
npm run test:live      # optional: real admin/user logins (use test accounts)
```
Tip: test the built app (`npm run build && npm run preview`, then `FRONTEND_URL=http://localhost:4173`): it is much faster than the dev server. See `tebib-e2e/README.md` for the full guide and the manual checklist (real Chapa checkout, real Google login, Amharic review).

---

## Deploying for free
| Part | Host | Notes |
|---|---|---|
| Frontend | **Cloudflare Pages** or Netlify | Both allow commercial use on the free plan. Vercel's free Hobby plan is non-commercial only. Add `public/_redirects`: `/* /index.html 200` |
| Backend | **Render** free web service | Sleeps after 15 idle minutes (about 1 minute to wake), may restart at any time, 750 free hours per month. Run **one** copy only |
| Database/Auth | Supabase free | Check its current limits and pause rules |

Backend settings: root `backend`, build `npm install && npm run build`, start `npm run start:prod`, listen on `process.env.PORT`, and call `app.set('trust proxy', 1)` so rate limits see real visitor addresses. Use a free uptime monitor on the backend's `/` address to keep it awake and alert you.

**Before real users:** rotate any key that was ever shared, restrict CORS to your domain, configure your own SMTP in Supabase (the built-in email is heavily limited), finish Chapa live approval, add privacy and terms pages, and move the backend to a paid always-on plan once people are paying.

---

## Security notes
- The `SUPABASE_KEY` secret bypasses all row-level security. It lives only in the backend environment.
- Admin routes verify the Supabase token on the server and require `profiles.role = 'admin'`. Normal users are refused.
- Chat input is length-limited and rate limited. The scraper respects `robots.txt` and refuses private network addresses.
- Users can read only approved facts through the browser. Pending, rejected and archived facts are never returned by search (check with System check).

## Known limitations
- **Content is the product.** Coverage is only as good as the facts you approve. Some services have few verified facts; packs stay locked for those on purpose.
- Amharic text produced by AI needs a native speaker's review before approval.
- Kebele ID and Fayda are different systems. Both are covered and labelled; confirm local rules with the issuing office.
- Chat memory, rate limits and the scraper schedule live in one process: run a single backend instance.
- The Ethiopia outline in the 3D hero is stylised, not survey-accurate.

## Troubleshooting
| Symptom | Fix |
|---|---|
| "Google sign-in is not turned on yet" | Enable and **Save** the Google provider in Supabase (see above) |
| Review badge number but empty list | Run `sql/ALL_IN_ONE.sql`, then Admin → System check |
| "Payment received but the pass could not be activated" | The passes table is missing: run `sql/ALL_IN_ONE.sql`, then open the dashboard (it repairs itself) |
| Premium says "N verified facts needed" | `PREMIUM_MIN_FACTS` is too high (kept at most 5) or the service needs more approved facts |
| Scraper shows "failed" | Open the log row: usually `robots.txt` blocked, a timeout, or a JavaScript-only page. Use *Test* on the source |
| Chat answers "busy" (503) | Gemini is overloaded; it retries with a lighter model. Check quota in Google AI Studio |
| Raw `**stars**` in answers | Update `ChatWidget.tsx` and `SimpleMarkdown.tsx` |

---

