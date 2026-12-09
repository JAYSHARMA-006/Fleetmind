import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const ADMIN_EMAIL = 'jay2182006@gmail.com';
export const CEO_PROFILE_LABEL = 'CEO – FleetMind';

function isValidHttpUrl(value: string): boolean {
  if (!value || value.includes('your-project-ref') || value.startsWith('MY_')) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

let client: SupabaseClient | null = null;

if (
  isValidHttpUrl(supabaseUrl) &&
  supabaseAnonKey &&
  !supabaseAnonKey.includes('your-supabase-anon-key') &&
  !supabaseAnonKey.startsWith('MY_')
) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        storageKey: 'fleetmind-supabase-auth',
      },
    });
  } catch {
    client = null;
  }
}

export const isSupabaseConfigured = Boolean(client);

export const supabase = client;

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment variables.'
    );
  }
  return supabase;
}
