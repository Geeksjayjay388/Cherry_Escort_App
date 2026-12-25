import React, { Suspense, lazy, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { CherryProvider, useCherry } from './context/CherryContext';
import { AppShell } from './layouts/AppShell';
import { ToastContainer } from './components/ToastContainer';
import { SuspendedAccountPage } from './pages/shared/SuspendedAccountPage';
import { LegalInfoPage } from './pages/shared/LegalInfoPage';
import { AgeGateModal, AgeGateStatus } from './components/AgeGateModal';
import { CherryLoading } from './components/CherryLoading';
import { SignOutConfirmModal } from './components/SignOutConfirmModal';

const AuthExperience = lazy(() => import('./pages/auth/AuthExperience').then((m) => ({ default: m.AuthExperience })));
const ClientHome = lazy(() => import('./pages/client/ClientHome').then((m) => ({ default: m.ClientHome })));
const ClientDiscover = lazy(() => import('./pages/client/ClientDiscover').then((m) => ({ default: m.ClientDiscover })));
const ProviderDetailPage = lazy(() => import('./pages/client/ProviderDetailPage').then((m) => ({ default: m.ProviderDetailPage })));
const ClientBookings = lazy(() => import('./pages/client/ClientBookings').then((m) => ({ default: m.ClientBookings })));
const ClientProfile = lazy(() => import('./pages/client/ClientProfile').then((m) => ({ default: m.ClientProfile })));
const ProviderDashboard = lazy(() => import('./pages/provider/ProviderDashboard').then((m) => ({ default: m.ProviderDashboard })));
const ProviderRequests = lazy(() => import('./pages/provider/ProviderRequests').then((m) => ({ default: m.ProviderRequests })));
const ProviderBookings = lazy(() => import('./pages/provider/ProviderBookings').then((m) => ({ default: m.ProviderBookings })));
const ProviderProfileEditor = lazy(() => import('./pages/provider/ProviderProfileEditor').then((m) => ({ default: m.ProviderProfileEditor })));
const ProviderEarnings = lazy(() => import('./pages/provider/ProviderEarnings').then((m) => ({ default: m.ProviderEarnings })));
const MessagesPage = lazy(() => import('./pages/shared/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const NotificationsPage = lazy(() => import('./pages/shared/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const BookingWizardModal = lazy(() => import('./components/BookingWizardModal').then((m) => ({ default: m.BookingWizardModal })));
const ReportModal = lazy(() => import('./components/SafetyModals').then((m) => ({ default: m.ReportModal })));
const EmergencyModal = lazy(() => import('./components/SafetyModals').then((m) => ({ default: m.EmergencyModal })));
const GlobalIncomingCallSheet = lazy(() =>
  import('./components/GlobalIncomingCallSheet').then((m) => ({ default: m.GlobalIncomingCallSheet }))
);
const FloatingCherryInstall = lazy(() => import('./components/FloatingCherryInstall').then((m) => ({ default: m.FloatingCherryInstall })));
const GetAppPage = lazy(() => import('./pages/shared/GetAppPage').then((m) => ({ default: m.GetAppPage })));

const AGE_VERIFIED_SESSION_KEY = 'cherry_age_verified_v1';

function readInitialAgeStatus(): AgeGateStatus {
  try {
    return sessionStorage.getItem(AGE_VERIFIED_SESSION_KEY) === 'true' ? 'verified' : 'pending';
  } catch {
    return 'pending';
  }
}

function CherryRouter() {
  const {
    authReady,
    firebaseUser,
    needsOnboarding,
    activeRole,
    userAccount,
    activeProvider,
    clientRoute,
    providerRoute,
    logout,
  } = useCherry();
  const accountIsSuspended =
    userAccount?.accountStatus === 'suspended' ||
    (userAccount?.role === 'provider' && activeProvider?.accountStatus === 'suspended');
  const [ageStatus, setAgeStatus] = useState<AgeGateStatus>(readInitialAgeStatus);
  const [showRecoveryNotice, setShowRecoveryNotice] = useState(false);

  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid || !authReady) return;
    // A companion is considered loaded only after their own provider row arrives.
    if (userAccount?.role === 'provider' && !activeProvider) return;
    const key = `cherry-account-recovery:${uid}`;
    try {
      if (accountIsSuspended) {
        localStorage.setItem(key, 'suspended');
        setShowRecoveryNotice(false);
        return;
      }
      const state = localStorage.getItem(key);
      if (state === 'suspended') localStorage.setItem(key, 'recovered');
      setShowRecoveryNotice(state === 'suspended' || state === 'recovered');
    } catch {
      setShowRecoveryNotice(false);
    }
  }, [firebaseUser?.uid, authReady, accountIsSuspended, userAccount?.role, activeProvider]);

  const dismissRecoveryNotice = () => {
    if (firebaseUser?.uid) {
      try {
        localStorage.removeItem(`cherry-account-recovery:${firebaseUser.uid}`);
      } catch {
        // Keep the in-memory confirmation working when storage is unavailable.
      }
    }
    setShowRecoveryNotice(false);
  };

  if (window.location.pathname === '/terms') {
    return <LegalInfoPage initialTab="terms" />;
  }
  if (window.location.pathname === '/guidelines') {
    return <LegalInfoPage initialTab="guidelines" />;
  }

  const handleConfirmAdult = () => {
    try {
      sessionStorage.setItem(AGE_VERIFIED_SESSION_KEY, 'true');
    } catch {
      // Ignore storage errors in private contexts
    }
    setAgeStatus('verified');
  };

  const handleDenyUnder18 = async () => {
    try {
      sessionStorage.removeItem(AGE_VERIFIED_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    if (firebaseUser) {
      await logout();
    }
    setAgeStatus('denied');
    try {
      if (window.top === window.self) {
        window.location.replace('https://www.google.com');
      }
    } catch {
      // Embedded iframe view: locked Access Restricted screen remains active
    }
  };

  const handleResetAgeGate = () => {
    try {
      sessionStorage.removeItem(AGE_VERIFIED_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setAgeStatus('pending');
  };



  if (!authReady) {
    return <CherryLoading fullScreen message="Loading account information" />;
  }

  if (!firebaseUser && ageStatus !== 'verified') {
    return (
      <div className="min-h-screen cherry-dotted-bg relative">
        <AgeGateModal
          status={ageStatus}
          onConfirmAdult={handleConfirmAdult}
          onDenyUnder18={handleDenyUnder18}
          onResetGate={handleResetAgeGate}
        />
        <ToastContainer />
      </div>
    );
  }

  if (window.location.pathname === '/get-app') {
    return <GetAppPage />;
  }

  if (!firebaseUser || needsOnboarding) {
    return (
      <>
        <AuthExperience />
        <FloatingCherryInstall />
        <ToastContainer />
        <SignOutConfirmModal />
      </>
    );
  }

  if (accountIsSuspended) {
    return (
      <>
        <SuspendedAccountPage />
        <SignOutConfirmModal />
      </>
    );
  }

  const renderScreen = () => {
    if (activeRole === 'client') {
      switch (clientRoute) {
        case 'home':
          return <ClientHome />;
        case 'explore':
          return <ClientDiscover />;
        case 'provider-detail':
          return <ProviderDetailPage />;
        case 'bookings':
          return <ClientBookings />;
        case 'messages':
          return <MessagesPage />;
        case 'notifications':
          return <NotificationsPage />;
        case 'profile':
          return <ClientProfile />;
        default:
          return <ClientHome />;
      }
    }

    if (activeRole === 'provider') {
      switch (providerRoute) {
        case 'dashboard':
          return <ProviderDashboard />;
        case 'requests':
          return <ProviderRequests />;
        case 'bookings':
          return <ProviderBookings />;
        case 'earnings':
          return <ProviderEarnings />;
        case 'profile':
          return <ProviderProfileEditor />;
        case 'messages':
          return <MessagesPage />;
        case 'notifications':
          return <NotificationsPage />;
        default:
          return <ProviderDashboard />;
      }
    }

    return <AdminDashboard />;
  };

  return (
    <>
      <AppShell>{renderScreen()}</AppShell>
      <BookingWizardModal />
      <ReportModal />
      <EmergencyModal />
      <GlobalIncomingCallSheet />
      <FloatingCherryInstall />
      <ToastContainer />
      <SignOutConfirmModal />
      {showRecoveryNotice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#25131F]/40 px-5 py-8 backdrop-blur-sm" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="account-recovered-title" className="cherry-sheet-enter relative w-full max-w-sm rounded-2xl border border-[#EEE6E9] bg-white p-7 text-center shadow-[0_20px_60px_rgba(37,19,31,0.18)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8D8187]">Welcome back</p>
            <h2 id="account-recovered-title" className="mt-1 font-display text-xl font-semibold tracking-tight text-[#351923]">
              Account restored
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6E6268]">Your account is active again. You can continue using Cherry.</p>
            <button type="button" onClick={dismissRecoveryNotice} className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#C13F69] hover:bg-[#9F3154] px-5 text-sm font-semibold text-white transition-colors">
              Continue to Cherry
            </button>
          </section>
        </div>
      )}
    </>
  );
}

class CherryWebErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('Cherry web runtime error caught by boundary:', error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9FA] flex items-center justify-center px-6">
          <div className="w-full max-w-sm rounded-2xl border border-[#EEE6E9] bg-white p-7 text-center shadow-[0_20px_60px_rgba(37,19,31,0.08)]">
            <h1 className="font-display text-xl font-semibold text-[#351923]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#6E6268]">
              Cherry hit an unexpected error. Reload the page to continue where you left off.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#C13F69] hover:bg-[#9F3154] px-5 text-sm font-semibold text-white transition-colors"
            >
              Reload Cherry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  return (
    <CherryWebErrorBoundary>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Suspense fallback={<CherryLoading fullScreen message="Refreshing your feed" />}>
        <MotionConfig reducedMotion="user">
          <CherryProvider>
            <CherryRouter />
          </CherryProvider>
        </MotionConfig>
      </Suspense>
    </CherryWebErrorBoundary>
  );
}
