import 'dotenv/config';

export const API = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const SB = (process.env.SUPABASE_URL ?? '').replace(/\/$/, '');
export const SB_ANON = process.env.SUPABASE_ANON_KEY ?? '';
export const LIVE = process.env.RUN_LIVE === '1';
