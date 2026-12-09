import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

registerSW({ immediate: true });

// Google Maps Platform demo key quota & auth failure listener
const notifyGmpQuota = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args
    .map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : ''))
    .join(' ');
  if (
    /OverQuotaMapError|Quota exceeded|BillingNotEnabledMapError|ApiNotActivatedMapError|InvalidKeyMapError/i.test(
      msg
    )
  ) {
    notifyGmpQuota();
  }
};

(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = notifyGmpQuota;

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
