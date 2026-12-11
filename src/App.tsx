import React, { Suspense, lazy, useEffect, useState } from 'react';
import { CherryProvider, useCherry } from './context/CherryContext';
import { AppShell } from './layouts/AppShell';
import { ToastContainer } from './components/ToastContainer';
import { CherryLogo } from './components/CherryLogo';
import { AgeGateModal, AgeGateStatus } from './components/AgeGateModal';
import { auth } from './lib/firebase';
import firebaseConfig from '../firebase-applet-config.json';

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
    clientRoute,
    providerRoute,
    logout,
  } = useCherry();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [firestoreQuotaExceeded, setFirestoreQuotaExceeded] = useState(false);
  const [ageStatus, setAgeStatus] = useState<AgeGateStatus>(readInitialAgeStatus);

  useEffect(() => {
    const onMapsQuotaExceeded = () => setMapsQuotaExceeded(true);
    const onFirestoreQuotaExceeded = () => setFirestoreQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onMapsQuotaExceeded);
    window.addEventListener('firestore-quota-exceeded', onFirestoreQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onMapsQuotaExceeded);
      window.removeEventListener('firestore-quota-exceeded', onFirestoreQuotaExceeded);
    };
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

  const firestoreConsoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

  const quotaBanner = (
    <>
      {firestoreQuotaExceeded && (
        <div className="sticky top-0 z-[100] bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-950 flex flex-wrap items-center justify-between gap-2">
          <span>
            Firestore daily free-tier write/read quota reached (resets daily at midnight Pacific). Upgrade your Firebase plan to restore writes immediately.
          </span>
          <div className="flex items-center gap-3">
            <a
              href={firestoreConsoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline text-rose-900 hover:text-rose-700"
            >
              Open Firebase Console
            </a>
            <button
              type="button"
              onClick={() => setFirestoreQuotaExceeded(false)}
              className="text-rose-800 hover:text-rose-950 font-medium"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {mapsQuotaExceeded && (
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
      )}
    </>
  );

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
      <GlobalIncomingCallSheet />
      <FloatingCherryInstall />
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF9FA] flex items-center justify-center">
          <div className="w-7 h-7 rounded-full border-2 border-[#FCE7EF] border-t-[#F42E85] animate-spin" />
        </div>
      }
    >
      <CherryProvider>
        <CherryRouter />
      </CherryProvider>
    </Suspense>
  );
}
