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
};

const runtime = globalThis as MobileRuntime;

// Keep one client and one lifecycle listener during Expo Fast Refresh. Creating
// new Supabase clients on every refresh can leave old auth timers reading storage
// after the previous runtime has been replaced.
if (runtime.__cherrySupabase === undefined) {
  runtime.__cherrySupabase = isSupabaseConfigured
    ? createClient(url, anonKey, {
      auth: {
        storage: globalThis.localStorage,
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
    const refresh = state === 'active'
      ? authClient.auth.startAutoRefresh()
      : authClient.auth.stopAutoRefresh();
    void refresh.catch((error: unknown) => {
      console.warn('Could not update Supabase auth refresh state.', error);
    });
  });
  void authClient.auth.startAutoRefresh().catch((error: unknown) => {
    console.warn('Could not start Supabase auth refresh.', error);
  });
}
