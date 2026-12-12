import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL ||
  ''
).trim();
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_PROJECT_REF') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE_ANON_KEY')
);

const supabaseFetch: typeof fetch = (input, init) => {
  const requestUrl = typeof input === 'string' ? input : input instanceof Request ? input.url : input.toString();
  const body = init?.body;

  if (
    import.meta.env.DEV &&
    requestUrl.includes('/rest/v1/users') &&
    init?.method?.toUpperCase() === 'POST'
  ) {
    const bodyText = typeof body === 'string' ? body : null;
    let validJson = false;
    if (bodyText !== null) {
      try {
        JSON.parse(bodyText);
        validJson = true;
      } catch {
        // Report validity only; never log the payload or personal data.
      }
    }
    console.info('Supabase users request diagnostic:', {
      bodyPresent: body !== undefined && body !== null,
      bodyType: body === null ? 'null' : typeof body,
      bodyBytes: bodyText === null ? null : new TextEncoder().encode(bodyText).length,
      validJson,
    });
  }

  return fetch(input, init);
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
      global: { fetch: supabaseFetch },
    })
  : null;

export const CHERRY_AUTH_CHANNEL = 'cherry_supabase_auth_sync';

export interface CherryOAuthMessage {
  type: 'cherry-supabase-oauth-complete';
  accessToken?: string;
  refreshToken?: string;
}

// Extract OAuth parameters from URL hash (#access_token=...&refresh_token=...)
export function extractHashParams(hashStr: string): Record<string, string> {
  const clean = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
  const params: Record<string, string> = {};
  if (!clean) return params;
  for (const part of clean.split('&')) {
    const [k, v] = part.split('=');
    if (k && v) {
      try {
        params[decodeURIComponent(k)] = decodeURIComponent(v);
      } catch {
        params[k] = v;
      }
    }
  }
  return params;
}

// Handle OAuth callback (hash tokens or code params) without leaving a stuck blank screen
if (typeof window !== 'undefined') {
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  const hasAuthTokens = hash.includes('access_token=') || search.includes('code=');

  if (hasAuthTokens) {
    const hashParams = extractHashParams(hash);
    const accessToken = hashParams.access_token;
    const refreshToken = hashParams.refresh_token;

    // 1. Broadcast tokens across tabs/windows (works even when opener is null or blocked by Brave)
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(CHERRY_AUTH_CHANNEL);
        bc.postMessage({
          type: 'cherry-supabase-oauth-complete',
          accessToken,
          refreshToken,
        } satisfies CherryOAuthMessage);
        bc.close();
      }
    } catch {
      // BroadcastChannel unavailable or restricted
    }

    // 2. Notify window.opener if accessible
    try {
      if (window.opener && window.opener !== window) {
        window.opener.postMessage(
          {
            type: 'cherry-supabase-oauth-complete',
            accessToken,
            refreshToken,
          } satisfies CherryOAuthMessage,
          '*'
        );
      }
    } catch {
      // Cross-origin opener blocked
    }

    // 3. Clean up the URL hash so tokens aren't exposed in the address bar
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // Ignore history state errors
    }

    // 4. If opened as a popup callback window:
    const isPopup = Boolean(window.opener && window.opener !== window);
    if (isPopup) {
      // Attempt to close popup cleanly
      try {
        window.close();
      } catch {
        // Handled below if browser blocks script-close
      }

      // If Brave or browser shields block window.close(), display an informative message and auto-navigate to '/'
      window.setTimeout(() => {
        const root = document.getElementById('root');
        if (root && (!root.firstElementChild || root.innerHTML.trim() === '')) {
          root.innerHTML = `
            <div style="min-height:100vh;background:#FFF9FA;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:24px;text-align:center;">
              <div style="width:48px;height:48px;border-radius:24px;background:#C13F69;display:flex;align-items:center;justify-content:center;color:#fff;font-size:24px;margin-bottom:16px;">🍒</div>
              <h2 style="font-size:18px;font-weight:600;color:#351923;margin:0 0 8px;">Authenticated with Google</h2>
              <p style="font-size:13px;color:#8D8187;max-width:320px;margin:0 0 16px;">You can return to your main Cherry tab, or continue here.</p>
              <button onclick="window.location.replace('/')" style="background:#C13F69;color:#fff;border:none;border-radius:12px;padding:10px 20px;font-weight:600;font-size:14px;cursor:pointer;">Continue to Cherry</button>
            </div>
          `;
        }
      }, 500);
    }
  }
}

