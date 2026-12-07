import React from 'react';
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
import {
  EmergencyModal,
  ReportModal,
  RoleSwitcherModal,
} from './components/SafetyModals';
import { ToastContainer } from './components/ToastContainer';

function CherryRouter() {
  const { state, clientRoute, providerRoute } = useCherry();

  if (!state.isAuthenticated) {
    return (
      <>
        <AuthExperience />
        <ToastContainer />
      </>
    );
  }

  const renderScreen = () => {
    if (state.activeRole === 'client') {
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

    if (state.activeRole === 'provider') {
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
      <RoleSwitcherModal />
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
