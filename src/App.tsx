import React, { Suspense, lazy, useEffect, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { CherryProvider, useCherry } from './context/CherryContext';
import { AppShell } from './layouts/AppShell';
import { ToastContainer } from './components/ToastContainer';
import { SuspendedAccountPage } from './pages/shared/SuspendedAccountPage';
import { LegalInfoPage } from './pages/shared/LegalInfoPage';
import { AgeGateModal, AgeGateStatus } from './components/AgeGateModal';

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
import { ASSET_IMAGES } from './services/marketplaceData';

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
    return (
      <div className="min-h-screen bg-[#FFF9FA] flex flex-col items-center justify-center gap-4 px-4">
        <div className="relative flex h-32 w-32 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-[3px] border-[#FCE7EF]/45 border-t-[#F42E85] animate-spin" />
          <img src="/cherry.png" alt="Cherry" className="h-20 w-20 object-contain" />
        </div>
        <p className="text-xs text-[#6B5362]">Loading Kenya-wide marketplace...</p>
      </div>
    );
  }

  if (!firebaseUser && ageStatus !== 'verified') {
    return (
      <div className="min-h-screen bg-[#25131F] relative overflow-hidden">
        {ageStatus === 'pending' && (
          <img
            src={ASSET_IMAGES.heroSunset}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105 blur-xs pointer-events-none select-none"
          />
        )}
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
      </>
    );
  }

  if (accountIsSuspended) {
    return <SuspendedAccountPage />;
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
      {showRecoveryNotice && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#25131F]/50 px-5 py-8 backdrop-blur-md" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="account-recovered-title" className="relative w-full max-w-md overflow-hidden rounded-[30px] border border-white/80 bg-gradient-to-b from-white to-[#FFF5F8] p-7 text-center shadow-[0_28px_90px_rgba(37,19,31,.32)] sm:p-9">
            <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-[#F7E9ED]/70" />
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-emerald-100 to-[#D9F5E5] text-emerald-700 shadow-inner">
              <CheckCircle2 className="h-9 w-9" />
              <Sparkles className="absolute -right-2 -top-2 h-5 w-5 text-[#C13F69]" />
            </div>
            <p className="relative mt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C13F69]">Welcome back to Cherry</p>
            <h2 id="account-recovered-title" className="relative mt-1 font-display text-2xl font-semibold tracking-tight text-[#351923] sm:text-3xl">
              Account successfully recovered
            </h2>
            <p className="relative mt-2 text-sm leading-relaxed text-[#7D6976]">Your account is active again. You can continue using Cherry.</p>
            <button type="button" onClick={dismissRecoveryNotice} className="relative mt-6 inline-flex h-11 w-full items-center justify-center rounded-[15px] bg-gradient-to-r from-[#C13F69] to-[#9F3154] px-5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(159,49,84,.22)] transition hover:brightness-105">
              Continue to Cherry
            </button>
          </section>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF9FA] flex items-center justify-center">
          <div className="relative flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-[3px] border-[#FCE7EF]/45 border-t-[#F42E85] animate-spin" />
            <img src="/cherry.png" alt="Cherry" className="h-14 w-14 object-contain" />
          </div>
        </div>
      }
    >
      <CherryProvider>
        <CherryRouter />
      </CherryProvider>
    </Suspense>
  );
}
