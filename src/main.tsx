import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { CHERRY_AUTH_CHANNEL, extractHashParams, type CherryOAuthMessage } from './lib/supabase.ts';
import './index.css';

if (typeof window !== 'undefined') {
  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    origConsoleError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      void registration?.update();
    },
    onNeedRefresh() {},
    onNeedReload() {},
  });
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => {
      void reg.unregister();
    });
  });
}

// Check if this window was opened as an OAuth popup callback
const hash = typeof window !== 'undefined' ? window.location.hash || '' : '';
const search = typeof window !== 'undefined' ? window.location.search || '' : '';
const isOAuthPopup =
  typeof window !== 'undefined' &&
  Boolean(window.opener && window.opener !== window) &&
  (hash.includes('access_token=') || search.includes('code=') || hash.includes('error='));

if (isOAuthPopup) {
  const hashParams = extractHashParams(hash);
  const accessToken = hashParams.access_token;
  const refreshToken = hashParams.refresh_token;

  const payload: CherryOAuthMessage = {
    type: 'cherry-supabase-oauth-complete',
    accessToken,
    refreshToken,
  };

  // 1. Post to opener window
  try {
    window.opener?.postMessage(payload, '*');
  } catch {}

  // 2. Broadcast across all tabs/windows on this origin
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHERRY_AUTH_CHANNEL);
      bc.postMessage(payload);
      bc.close();
    }
  } catch {}

  // 3. Close the popup cleanly
  try {
    window.close();
  } catch {}

  // Render a brief completion status in case Brave/browser prevents script-close
  const rootEl = document.getElementById('root');
  if (rootEl) {
    rootEl.innerHTML = `
      <div style="min-height:100vh;background:#FFF9FA;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:24px;text-align:center;">
        <div style="width:52px;height:52px;border-radius:26px;background:#C13F69;display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px;margin-bottom:16px;">🍒</div>
        <h2 style="font-size:18px;font-weight:600;color:#351923;margin:0 0 8px;">Authenticated with Google</h2>
        <p style="font-size:13px;color:#8D8187;max-width:320px;margin:0 0 16px;">Connected to Cherry. You can close this window and return to your main tab.</p>
        <button onclick="window.close()" style="background:#C13F69;color:#fff;border:none;border-radius:12px;padding:10px 22px;font-weight:600;font-size:14px;cursor:pointer;">Close Window</button>
      </div>
    `;
  }
} else {
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

