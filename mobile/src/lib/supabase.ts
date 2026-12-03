import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { createClient, SupportedStorage } from '@supabase/supabase-js';

function normalizeSupabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  const dashboardMatch = trimmed.match(/^https?:\/\/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i);
  if (dashboardMatch?.[1]) {
    return `https://${dashboardMatch[1]}.supabase.co`;
  }
  return trimmed;
}

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  apiUrl?: string;
};

const rawSupabaseUrl =
  extra.supabaseUrl ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  '';

const supabaseAnonKey =
  extra.supabaseAnonKey ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  '';

export const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);
export const apiUrl = (
  extra.apiUrl ||
  process.env.EXPO_PUBLIC_API_URL ||
  process.env.API_URL ||
  'http://127.0.0.1:8000'
)
  .trim()
  .replace(/\/+$/, '');

const sessionFile = new File(Paths.document, 'pulsemusic-supabase-storage.json');

let memoryStore: Record<string, string> | null = null;

async function readStore(): Promise<Record<string, string>> {
  if (memoryStore !== null) return memoryStore;
  try {
    if (sessionFile.exists) {
      const raw = await sessionFile.text();
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memoryStore = parsed as Record<string, string>;
        return memoryStore;
      }
    }
  } catch {
    // Fall back to empty store if file is unreadable or corrupt
  }
  memoryStore = {};
  return memoryStore;
}

async function writeStore(store: Record<string, string>): Promise<void> {
  try {
    if (!sessionFile.exists) {
      sessionFile.create({ intermediates: true, overwrite: true });
    }
    await sessionFile.write(JSON.stringify(store));
  } catch {
    // Best-effort persistence
  }
}

const persistentStorage: SupportedStorage = {
  async getItem(key: string): Promise<string | null> {
    const store = await readStore();
    return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
  },
  async setItem(key: string, value: string): Promise<void> {
    const store = await readStore();
    store[key] = value;
    await writeStore(store);
  },
  async removeItem(key: string): Promise<void> {
    const store = await readStore();
    delete store[key];
    await writeStore(store);
  },
};

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      storage: persistentStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
