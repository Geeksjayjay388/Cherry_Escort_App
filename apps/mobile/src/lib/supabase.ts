import './crypto-polyfill';
import 'expo-sqlite/localStorage/install';
import { AppState, Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(url && anonKey && !url.includes('YOUR_PROJECT_REF'));

type MobileRuntime = typeof globalThis & {
  __cherrySupabase?: ReturnType<typeof createClient<any>> | null;
  __cherryAuthAppStateSubscription?: { remove: () => void };
  __cherryAuthSyncSubscription?: { unsubscribe: () => void };
};

const runtime = globalThis as MobileRuntime;

export function isInvalidRefreshTokenError(error: unknown): boolean {
  if (!error) return false;
  const msg =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? error.message
      : typeof (error as { message?: unknown }).message === 'string'
      ? String((error as { message: string }).message)
      : String(error);
  const lower = msg.toLowerCase();
  return lower.includes('invalid refresh token') || lower.includes('refresh token not found');
}

export async function clearCorruptSupabaseSession(
  client: ReturnType<typeof createClient<any>> | null = runtime.__cherrySupabase ?? null
): Promise<void> {
  if (client) {
    await client.auth.stopAutoRefresh().catch(() => {});
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
  }
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith('sb-') && key.includes('auth-token')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => storage.removeItem(key));
  } catch {
    // Ignore storage cleanup errors
  }
}

const memoryFallbackStorage = new Map<string, string>();

const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      const storage = globalThis.localStorage;
      if (storage && typeof storage.getItem === 'function') {
        const value = storage.getItem(key);
        if (value !== null) memoryFallbackStorage.set(key, value);
        return value;
      }
    } catch (err) {
      console.warn('Supabase storage getItem failed; using fallback.', err);
    }
    return memoryFallbackStorage.get(key) ?? null;
  },
  setItem: (key: string, value: string): void => {
    memoryFallbackStorage.set(key, value);
    try {
      const storage = globalThis.localStorage;
      if (storage && typeof storage.setItem === 'function') {
        storage.setItem(key, value);
      }
    } catch (err) {
      console.warn('Supabase storage setItem failed; keeping in memory.', err);
    }
  },
  removeItem: (key: string): void => {
    memoryFallbackStorage.delete(key);
    try {
      const storage = globalThis.localStorage;
      if (storage && typeof storage.removeItem === 'function') {
        storage.removeItem(key);
      }
    } catch (err) {
      console.warn('Supabase storage removeItem failed.', err);
    }
  },
};

let refreshSyncPromise: Promise<void> | null = null;
let pendingActiveState: boolean | null = null;

async function syncNativeAutoRefresh(authClient: ReturnType<typeof createClient<any>>, active: boolean) {
  pendingActiveState = active;
  if (refreshSyncPromise) {
    return refreshSyncPromise;
  }

  refreshSyncPromise = (async () => {
    while (pendingActiveState !== null) {
      const targetActive = pendingActiveState;
      pendingActiveState = null;

      if (!targetActive) {
        try {
          await authClient.auth.stopAutoRefresh();
        } catch {
          // Ignore teardown errors when app enters background
        }
        continue;
      }

      try {
        const { data, error } = await authClient.auth.getSession();
        if (error || (data.session && !data.session.refresh_token)) {
          if (isInvalidRefreshTokenError(error) || (data.session && !data.session.refresh_token)) {
            await clearCorruptSupabaseSession(authClient);
          }
          continue;
        }
        if (data.session?.refresh_token) {
          await authClient.auth.startAutoRefresh();
        } else {
          await authClient.auth.stopAutoRefresh().catch(() => {});
        }
      } catch (err) {
        if (isInvalidRefreshTokenError(err)) {
          await clearCorruptSupabaseSession(authClient);
        }
      }
    }
  })().finally(() => {
    refreshSyncPromise = null;
  });

  return refreshSyncPromise;
}

// Keep one client and one lifecycle listener during Expo Fast Refresh. Creating
// new Supabase clients on every refresh can leave old auth timers reading storage
// after the previous runtime has been replaced.
if (runtime.__cherrySupabase === undefined) {
  runtime.__cherrySupabase = isSupabaseConfigured
    ? createClient(url, anonKey, {
      auth: {
        storage: safeStorage,
        // Browsers manage tab visibility themselves. Native refresh is managed
        // below from AppState so there is only one active ticker.
        autoRefreshToken: Platform.OS === 'web',
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
        flowType: 'pkce',
      },
    })
  : null;
}

export const supabase = runtime.__cherrySupabase ?? null;

if (supabase && Platform.OS !== 'web' && !runtime.__cherryAuthAppStateSubscription) {
  const authClient = supabase;
  runtime.__cherryAuthAppStateSubscription = AppState.addEventListener('change', (state) => {
    void syncNativeAutoRefresh(authClient, state === 'active');
  });

  if (!runtime.__cherryAuthSyncSubscription) {
    const { data: sub } = authClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.refresh_token) {
        void authClient.auth.stopAutoRefresh().catch(() => {});
      } else if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        AppState.currentState === 'active'
      ) {
        void authClient.auth.startAutoRefresh().catch(() => {});
      }
    });
    runtime.__cherryAuthSyncSubscription = sub.subscription;
  }

  void syncNativeAutoRefresh(authClient, AppState.currentState === 'active');
}
