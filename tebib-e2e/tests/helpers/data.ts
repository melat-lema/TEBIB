export const iso = (days = 0) => new Date(Date.now() + days * 86_400_000).toISOString();
const dayList = (fn: (i: number) => number, key: string) =>
  Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10), [key]: fn(i) }));

export const services = [
  { id: 'svc-passport', name_en: 'Passport Services', name_am: 'የፓስፖርት አገልግሎቶች', description_en: 'Apply for a new Ethiopian passport or renew your existing one.', description_am: 'አዲስ የኢትዮጵያ ፓስፖርት ያመልክቱ ወይም ያድሱ።', category: 'Immigration', is_featured: true, official_link: 'https://ics.gov.et', created_at: iso(-30) },
  { id: 'svc-kebele', name_en: 'Kebele ID & Vital Events', name_am: 'የቀበሌ መታወቂያ', description_en: 'Apply for or replace your Kebele ID card.', description_am: 'የቀበሌ መታወቂያ ያመልክቱ።', category: 'Civil Registration', is_featured: false, official_link: null, created_at: iso(-29) },
  { id: 'svc-business', name_en: 'Business License Registration', name_am: 'የንግድ ፈቃድ', description_en: 'Register and license your business.', description_am: 'ንግድዎን ያስመዝግቡ።', category: 'Business & Trade', is_featured: false, official_link: 'https://etrade.gov.et', created_at: iso(-28) },
  { id: 'svc-driving', name_en: 'Driving License', name_am: 'የመንጃ ፈቃድ', description_en: 'Get or renew a driving license.', description_am: 'የመንጃ ፈቃድ ያግኙ።', category: 'Transport', is_featured: false, official_link: null, created_at: iso(-27) },
  { id: 'svc-birth', name_en: 'Birth Certificate', name_am: 'የልደት ምስክር ወረቀት', description_en: 'Register a birth and get a certificate.', description_am: 'ልደት ያስመዝግቡ።', category: 'Civil Registration', is_featured: false, official_link: null, created_at: iso(-26) },
];

export const facts = [
  { id: 'f1', service_id: 'svc-passport', chunk_text: 'A new or renewed passport costs 5,000 ETB.', chunk_text_am: 'አዲስ ወይም የታደሰ ፓስፖርት 5,000 ብር ነው።', category: 'fee', status: 'approved', source_type: 'website', source_details: 'ICS Information Center', source_url: 'https://ics.gov.et/information/', trust_level: 'official', supersedes_id: null, last_verified_at: iso(-2), created_at: iso(-2) },
  { id: 'f2', service_id: 'svc-passport', chunk_text: 'Bring your birth certificate and your Fayda ID to the application.', chunk_text_am: null, category: 'requirement', status: 'approved', source_type: 'website', source_details: 'ICS Information Center', source_url: null, trust_level: 'official', supersedes_id: null, last_verified_at: iso(-3), created_at: iso(-3) },
  { id: 'f3', service_id: 'svc-passport', chunk_text: 'Apply online at immigration.gov.et, then visit the office.', chunk_text_am: null, category: 'step', status: 'approved', source_type: 'manual', source_details: 'Tebib Admin Seed | UNVERIFIED (old seed)', source_url: null, trust_level: 'manual', supersedes_id: null, last_verified_at: iso(-9), created_at: iso(-9) },
];

export const stats = {
  knowledge: { approved: 15, pending: 3, rejected: 2, archived: 0, updatesPending: 1 },
  oldestPending: iso(-4),
  scraper: { runs: 8, successRate: 88, lastRun: iso(0), factsPerDay: dayList((i) => (i % 3 === 0 ? 4 : 0), 'facts'), sources: { total: 16, active: 3, failing: 1 } },
  coverage: [
    { id: 'svc-passport', name: 'Passport Services', facts: 8, lastVerified: iso(-2) },
    { id: 'svc-kebele', name: 'Kebele ID & Vital Events', facts: 1, lastVerified: iso(-27) },
    { id: 'svc-birth', name: 'Birth Certificate', facts: 0, lastVerified: null },
  ],
};

export const pending = [
  { id: 'p1', service_id: 'svc-passport', service_name: 'Passport Services', chunk_text: 'Urgent e-passport service takes two days.', chunk_text_am: 'አስቸኳይ ኢ-ፓስፖርት ሁለት ቀን ይወስዳል።', category: 'fee', source_type: 'website', source_details: 'ICS Information Center', source_url: 'https://ics.gov.et/information/', source_published_at: null, trust_level: 'official', supersedes_id: null, supersedes: null, metadata: { evidence: 'two-day and five-day urgent e-passport services' }, created_at: iso(-1) },
  { id: 'p2', service_id: 'svc-business', service_name: 'Business License Registration', chunk_text: 'Business licenses are renewed online at etrade.gov.et.', chunk_text_am: null, category: 'step', source_type: 'telegram', source_details: 'e-Trade official Telegram', source_url: 'https://t.me/etrade_gov_et', source_published_at: null, trust_level: 'secondary', supersedes_id: 'f9', supersedes: { id: 'f9', chunk_text: 'Business licenses are renewed at the trade office.', chunk_text_am: null, last_verified_at: iso(-60) }, metadata: { evidence: 'renew online', note: 'From posts in early 2025.' }, created_at: iso(-2) },
  { id: 'p3', service_id: 'svc-driving', service_name: 'Driving License', chunk_text: 'DVLCA toll-free line is 7766.', chunk_text_am: null, category: 'contact', source_type: 'website', source_details: 'Addis Ababa DVLCA', source_url: 'https://dvlca.gov.et', source_published_at: null, trust_level: 'official', supersedes_id: null, supersedes: null, metadata: { evidence: '7766' }, created_at: iso(-3) },
];

export const similar = [
  { id: 'f1', status: 'approved', chunk_text: 'A new or renewed passport costs 5,000 ETB.', similarity: 0.94, trust_level: 'official', source_details: 'ICS Information Center', last_verified_at: iso(-2), created_at: iso(-2) },
  { id: 'p9', status: 'pending', chunk_text: 'Urgent e-passport is available in two days.', similarity: 0.88, trust_level: 'official', source_details: 'ICS Information Center', last_verified_at: null, created_at: iso(-1) },
];

export const sources = [
  { id: 's1', name: 'ICS Information Center', url: 'https://ics.gov.et/information/', source_type: 'website', fetch_method: 'html_index', is_active: true, trust_level: 'official', service_name: 'Passport Services', service_id: 'svc-passport', last_checked_at: iso(0), last_changed_at: iso(-1), last_error: null, notes: 'Index crawl', lastRun: { status: 'success', ranAt: iso(0), items: 12, saved: 0, unchanged: 12, notRelevant: 0, rejected: 0, duplicates: 0, error: null } },
  { id: 's2', name: 'UNICEF profile', url: 'https://data.unicef.org/crvs/ethiopia/', source_type: 'website', fetch_method: 'html', is_active: true, trust_level: 'secondary', service_name: 'Birth Certificate', service_id: 'svc-birth', last_checked_at: iso(0), last_changed_at: null, last_error: 'Blocked by robots.txt', notes: null, lastRun: { status: 'failed', ranAt: iso(0), items: 0, saved: 0, unchanged: 0, notRelevant: 0, rejected: 0, duplicates: 0, error: 'Blocked by robots.txt' } },
  { id: 's3', name: 'e-Trade Telegram', url: 'https://t.me/s/etrade_gov_et', source_type: 'telegram', fetch_method: 'telegram_preview', is_active: false, trust_level: 'official', service_name: 'Business License Registration', service_id: 'svc-business', last_checked_at: null, last_changed_at: null, last_error: null, notes: 'Stale posts', lastRun: null },
];

export const analytics = {
  users: 2, chatsTotal: 10, chatsLast30: 7, amharicShare: 0,
  chatsPerDay: dayList((i) => (i % 4 === 0 ? 3 : 0), 'chats'),
  topQuestions: [{ question: 'how much is passport fee?', count: 2 }, { question: 'how to get kebele id?', count: 1 }],
  unanswered: [{ question: 'how do i get a trade license?', count: 2 }],
  revenue: { payments: 1, totalEtb: 99, last30Etb: 99, activeSubscribers: 1, subscriptionsSold: 1, packsThisMonth: 0 },
};

export const checks = [
  { id: 'gemini', label: 'GEMINI_API_KEY', status: 'ok', detail: 'Set' },
  { id: 'google', label: 'Google sign-in (Supabase)', status: 'fail', detail: 'The Google provider is switched OFF in Supabase', fix: 'Supabase > Authentication > Providers > Google: turn it on.' },
  { id: 'chapa', label: 'CHAPA_SECRET_KEY', status: 'warn', detail: 'Not set: premium payments are off', fix: 'Add CHAPA_SECRET_KEY.' },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `ok${i}`, label: `Check number ${i + 1}`, status: 'ok', detail: 'Present' })),
];

export const chats = [{ id: 'c1', user_message: 'how much is a passport?', created_at: iso(-1) }];

export const premium = {
  config: { monthlyEtb: 99, packsPerMonth: 10, passDays: 30, currency: 'ETB', enabled: true },
  free: { plan: 'free', endsAt: null, daysLeft: 0, packsUsed: 0, packsLimit: 10, expiredAt: null, usage: { questionsThisMonth: 2, questionsAllTime: 5, packsTotal: 0 } },
  plus: { plan: 'plus', endsAt: iso(28), daysLeft: 28, packsUsed: 1, packsLimit: 10, expiredAt: null, usage: { questionsThisMonth: 6, questionsAllTime: 10, packsTotal: 1 } },
  expired: { plan: 'free', endsAt: null, daysLeft: 0, packsUsed: 0, packsLimit: 10, expiredAt: iso(-3), usage: { questionsThisMonth: 1, questionsAllTime: 10, packsTotal: 1 } },
  eligible: { facts: 8, minFacts: 3, eligible: true, available: [] },
  notEligible: { facts: 1, minFacts: 3, eligible: false, available: [{ id: 'svc-passport', name_en: 'Passport Services', name_am: 'የፓስፖርት አገልግሎቶች', facts: 8 }] },
  pack: {
    id: 'pack-1', language: 'en', created_at: iso(0), answers: { situation: 'renewal', urgency: 'urgent', notes: '' }, services: { name_en: 'Passport Services', name_am: 'የፓስፖርት አገልግሎቶች' },
    content: {
      title: 'Urgent Passport Renewal Pack', summary: 'This pack explains how to renew your passport urgently.',
      checklist: [{ item: 'Old passport', note: 'Bring the original' }, { item: 'Fayda ID', note: null }],
      fees: [{ label: 'Urgent renewal (2 days)', amount: '25,000 ETB', note: null }], total_estimate: '25,000 ETB',
      steps: [{ title: 'Apply online', detail: 'Register at immigration.gov.et.' }, { title: 'Visit the office', detail: 'Bring the printout.' }],
      tips: ['Arrive early.'], missing: ['Confirm the exact opening hours with the office.'],
      letter: { subject: 'Request for urgent passport renewal', body: 'Dear Sir/Madam,\n\nI, [Your full name], request an urgent renewal.\n\n[Date]' },
      sources: [{ text: 'Urgent issuance costs 25,000 ETB within 2 days.', source: 'ICS', url: null, verifiedAt: iso(-2) }],
    },
  },
};
