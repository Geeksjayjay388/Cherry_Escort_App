import React, { useEffect, useState } from 'react';
import { CherryProvider, useCherry } from './context/CherryContext';
import { AuthExperience } from './pages/auth/AuthExperience';
import { AppShell } from './layouts/AppShell';
import { ClientHome } from './pages/client/ClientHome';
import { ClientDiscover } from './pages/client/ClientDiscover';
import { ProviderDetailPage } from './pages/client/ProviderDetailPage';
import { ClientBookings } from './pages/client/ClientBookings';
import { ClientProfile } from './pages/client/ClientProfile';
import { ProviderDashboard } from './pages/provider/ProviderDashboard';
import { ProviderRequests } from './pages/provider/ProviderRequests';
import { ProviderBookings } from './pages/provider/ProviderBookings';
import { ProviderProfileEditor } from './pages/provider/ProviderProfileEditor';
import { ProviderEarnings } from './pages/provider/ProviderEarnings';
import { MessagesPage } from './pages/shared/MessagesPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { BookingWizardModal } from './components/BookingWizardModal';
import { EmergencyModal, ReportModal } from './components/SafetyModals';
import { ToastContainer } from './components/ToastContainer';
import { CherryLogo } from './components/CherryLogo';
import { AgeGateModal, AgeGateStatus } from './components/AgeGateModal';
import { FloatingCherryInstall } from './components/FloatingCherryInstall';
import { GetAppPage } from './pages/shared/GetAppPage';
import { auth } from './lib/firebase';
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
    clientRoute,
    providerRoute,
    logout,
  } = useCherry();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [ageStatus, setAgeStatus] = useState<AgeGateStatus>(readInitialAgeStatus);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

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
    if (firebaseUser || auth.currentUser) {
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

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="sticky top-0 z-[100] bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
      <span>
        Google Maps demo quota exceeded. Add your own Maps API key to continue interactive map tiles.
      </span>
      <div className="flex items-center gap-3">
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline text-amber-900 hover:text-amber-700"
        >
          Resolve quota limit
        </a>
        <button
          type="button"
          onClick={() => setMapsQuotaExceeded(false)}
          className="text-amber-800 hover:text-amber-950 font-medium"
        >
          Dismiss
        </button>
      </div>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FFF9FA] flex flex-col items-center justify-center gap-4 px-4">
        <CherryLogo size="lg" variant="dark" />
        <div className="w-7 h-7 rounded-full border-2 border-[#FCE7EF] border-t-[#F42E85] animate-spin" />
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
        {quotaBanner}
        <AuthExperience />
        <FloatingCherryInstall />
        <ToastContainer />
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
      {quotaBanner}
      <AppShell>{renderScreen()}</AppShell>
      <BookingWizardModal />
      <ReportModal />
      <EmergencyModal />
      <FloatingCherryInstall />
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <CherryProvider>
      <CherryRouter />
    </CherryProvider>
  );
}
