import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseStorageStatus {
  backend: 'supabase' | 'local';
  supabaseConfigured: boolean;
  supabaseReady: boolean;
  message: string;
}

function normalizeSupabaseUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  // Strip trailing /rest/v1 or /rest/v1/ if user provided the REST endpoint URL
  return trimmed.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseConfig(): {
  url: string | null;
  key: string | null;
  usingServiceRole: boolean;
} {
  const url = normalizeSupabaseUrl(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  );
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    null;
  const anonKey =
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    null;
  const key = serviceKey || anonKey;
  return {
    url,
    key,
    usingServiceRole: Boolean(serviceKey),
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  const configKey = `${url}::${key.slice(0, 12)}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = configKey;
  }
  return cachedClient;
}
