import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

registerSW({ immediate: true });

// Distinguish Google Maps Platform errors vs Firestore quota errors
const notifyGmpQuota = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const notifyFirestoreQuota = () => {
  window.dispatchEvent(new CustomEvent('firestore-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args
    .map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : ''))
    .join(' ');
  const isFirestoreMsg = /Firestore Error:|free tier database|@firebase\/firestore/i.test(msg);
  if (isFirestoreMsg) {
    if (/Quota exceeded|resource-exhausted/i.test(msg)) {
      notifyFirestoreQuota();
    }
    return;
  }
  if (
    /OverQuotaMapError|BillingNotEnabledMapError|ApiNotActivatedMapError|InvalidKeyMapError|Google Maps JavaScript API/i.test(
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
