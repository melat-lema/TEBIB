import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * If SUPABASE_URL is not in tebib-e2e/.env, read it from your frontend's .env (VITE_SUPABASE_URL),
 * so the signed-in tests do not silently skip. Set FRONTEND_DIR in .env if your frontend folder has another name.
 */
function fromFrontendEnv(key: string): string {
  const roots = [process.env.FRONTEND_DIR, '../frontend', '../client', '../web', '../app'].filter(Boolean) as string[];
  for (const root of roots) {
    for (const file of ['.env.local', '.env.development', '.env']) {
      try {
        const text = fs.readFileSync(path.resolve(process.cwd(), root, file), 'utf8');
        const m = text.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*)$`, 'm'));
        if (m) return m[1].trim().replace(/^['"]|['"]$/g, '');
      } catch {
        /* file not there: try the next one */
      }
    }
  }
  return '';
}

export const API = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const SB = (process.env.SUPABASE_URL || fromFrontendEnv('VITE_SUPABASE_URL')).replace(/\/$/, '');
export const SB_ANON = process.env.SUPABASE_ANON_KEY || fromFrontendEnv('VITE_SUPABASE_ANON_KEY');
export const LIVE = process.env.RUN_LIVE === '1';
