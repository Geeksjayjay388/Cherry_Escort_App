import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { MobileCherryProvider, useCherry } from './src/context/MobileCherryContext';
import {
  C,
  CherryLoadingScreen,
  FloatingBottomTabBar,
  LiveNotificationBannerOverlay,
  ToastContainer,
  TopHeader,
} from './src/components/CherryUI';
import { AgeGateModal, UnderageBlockedScreen } from './src/components/AgeGateModal';
import { GoogleAuthDropUpModal } from './src/components/GoogleAuthDropUpModal';
import { LegalInfoModal } from './src/components/LegalInfoModal';
import { EmergencyModal, ReportModal } from './src/components/SafetyModals';
import { BookingWizardModal } from './src/components/BookingWizardModal';
import { ActiveCallOverlay, GlobalIncomingCallSheet } from './src/components/CallOverlays';
import { AuthExperienceScreen } from './src/screens/AuthExperienceScreen';
import { SuspendedAccountScreen } from './src/screens/SuspendedAccountScreen';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { MessagesScreen } from './src/screens/MessagesScreen';
import { ClientHomeScreen } from './src/screens/ClientHomeScreen';
import { ClientDiscoverScreen } from './src/screens/ClientDiscoverScreen';
import { ProviderDetailScreen } from './src/screens/ProviderDetailScreen';
import { ClientBookingsScreen } from './src/screens/ClientBookingsScreen';
import { ClientProfileScreen } from './src/screens/ClientProfileScreen';
import { ProviderDashboardScreen } from './src/screens/ProviderDashboardScreen';
import { ProviderRequestsScreen } from './src/screens/ProviderRequestsScreen';
import { ProviderBookingsScreen } from './src/screens/ProviderBookingsScreen';
import { ProviderEarningsScreen } from './src/screens/ProviderEarningsScreen';
import { ProviderProfileEditorScreen } from './src/screens/ProviderProfileEditorScreen';
import { AdminDashboardScreen } from './src/screens/AdminDashboardScreen';

WebBrowser.maybeCompleteAuthSession();

type AgeStatus = 'pending' | 'verified' | 'denied';

function CherryRootRouter() {
  const {
    authReady,
    supabaseConfigured,
    firebaseUser,
    needsOnboarding,
    userAccount,
    activeRole,
    clientRoute,
    providerRoute,
    mobileChatOpen,
    bookingModalProviderId,
    reportTarget,
    emergencyModalOpen,
    legalModalTab,
    closeBookingModal,
    closeReportModal,
    setEmergencyModalOpen,
    closeLegalModal,
    closeMobileChat,
    goBack,
    logout,
  } = useCherry();

  const [ageStatus, setAgeStatus] = useState<AgeStatus>('pending');
  const [homeScrolled, setHomeScrolled] = useState(false);

  // Android hardware back button handling matching browser back behavior
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (legalModalTab) {
        closeLegalModal();
        return true;
      }
      if (emergencyModalOpen) {
        setEmergencyModalOpen(false);
        return true;
      }
      if (reportTarget) {
        closeReportModal();
        return true;
      }
      if (bookingModalProviderId) {
        closeBookingModal();
        return true;
      }
      if (
        mobileChatOpen &&
        ((activeRole === 'client' && clientRoute === 'messages') ||
          (activeRole === 'provider' && providerRoute === 'messages'))
      ) {
        closeMobileChat();
        return true;
      }
      if (activeRole === 'client' && clientRoute !== 'home') {
        goBack('home');
        return true;
      }
      if (activeRole === 'provider' && providerRoute !== 'dashboard') {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    legalModalTab,
    emergencyModalOpen,
    reportTarget,
    bookingModalProviderId,
    mobileChatOpen,
    activeRole,
    clientRoute,
    providerRoute,
    closeLegalModal,
    setEmergencyModalOpen,
    closeReportModal,
    closeBookingModal,
    closeMobileChat,
    goBack,
  ]);

  useEffect(() => {
    setHomeScrolled(false);
  }, [activeRole, clientRoute, providerRoute]);

  if (!supabaseConfigured) {
    return (
      <SafeAreaView style={styles.configScreen}>
        <Image
          source={require('./assets/cherry.png')}
          style={styles.configLogo}
          resizeMode="contain"
        />
        <Text style={styles.configTitle}>Connect Cherry to Supabase</Text>
        <Text style={styles.configDesc}>
          Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env.local, then restart Expo.
        </Text>
      </SafeAreaView>
    );
  }

  if (!authReady) {
    return <CherryLoadingScreen message="Loading Kenya-wide marketplace..." />;
  }

  if (!firebaseUser && ageStatus !== 'verified') {
    if (ageStatus === 'denied') {
      return (
        <View style={styles.ageBackdrop}>
          <UnderageBlockedScreen onReturn={() => setAgeStatus('pending')} />
          <ToastContainer />
        </View>
      );
    }
    return (
      <View style={styles.ageBackdrop}>
        <Image
          source={require('./assets/hero-sunset.webp')}
          style={styles.ageBgImage}
          resizeMode="cover"
          blurRadius={8}
        />
        <AgeGateModal
          onConfirm={() => setAgeStatus('verified')}
          onDecline={() => {
            if (firebaseUser) void logout();
            setAgeStatus('denied');
          }}
        />
        <ToastContainer />
      </View>
    );
  }

  if (!firebaseUser || needsOnboarding) {
    return (
      <View style={styles.flexOne}>
        <StatusBar barStyle="light-content" />
        <AuthExperienceScreen />
        <GoogleAuthDropUpModal />
        <LegalInfoModal />
        <ToastContainer />
      </View>
    );
  }

  if (userAccount?.accountStatus === 'suspended') {
    return (
      <View style={styles.flexOne}>
        <StatusBar barStyle="dark-content" />
        <SuspendedAccountScreen />
        <ToastContainer />
      </View>
    );
  }

  const renderScreen = () => {
    if (activeRole === 'admin') {
      return <AdminDashboardScreen />;
    }

    if (activeRole === 'provider') {
      switch (providerRoute) {
        case 'dashboard':
        return <ProviderDashboardScreen onScrollStateChange={setHomeScrolled} />;
        case 'requests':
          return <ProviderRequestsScreen />;
        case 'bookings':
          return <ProviderBookingsScreen />;
        case 'earnings':
          return <ProviderEarningsScreen />;
        case 'profile':
          return <ProviderProfileEditorScreen />;
        case 'messages':
          return <MessagesScreen />;
        case 'notifications':
          return <NotificationsScreen />;
        default:
          return <ProviderDashboardScreen onScrollStateChange={setHomeScrolled} />;
      }
    }

    switch (clientRoute) {
      case 'home':
        return <ClientHomeScreen onScrollStateChange={setHomeScrolled} />;
      case 'explore':
        return <ClientDiscoverScreen />;
      case 'provider-detail':
        return <ProviderDetailScreen />;
      case 'bookings':
        return <ClientBookingsScreen />;
      case 'messages':
        return <MessagesScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'profile':
        return <ClientProfileScreen />;
      default:
        return <ClientHomeScreen onScrollStateChange={setHomeScrolled} />;
    }
  };

  const isHeroHomeScreen =
    (activeRole === 'client' && clientRoute === 'home') ||
    (activeRole === 'provider' && providerRoute === 'dashboard');



  return (
    <View style={styles.shell}>
      <StatusBar barStyle={isHeroHomeScreen ? 'light-content' : 'dark-content'} />
      <TopHeader transparentOverlay={isHeroHomeScreen} scrolled={homeScrolled} />
      <View style={styles.mainStage}>{renderScreen()}</View>
      <FloatingBottomTabBar />

      {/* Global Interactive Overlays & Modals */}
      <BookingWizardModal />
      <ReportModal />
      <EmergencyModal />
      <LegalInfoModal />
      <GlobalIncomingCallSheet />
      <ActiveCallOverlay />
      <LiveNotificationBannerOverlay />
      <ToastContainer />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileCherryProvider>
        <CherryRootRouter />
      </MobileCherryProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
    backgroundColor: C.bg,
  },
  shell: {
    flex: 1,
    backgroundColor: C.bg,
  },
  mainStage: {
    flex: 1,
    minHeight: 0,
  },
  ageBackdrop: {
    flex: 1,
    backgroundColor: '#25131F',
  },
  ageBgImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.35,
  },
  configScreen: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
  },
  configLogo: {
    width: 80,
    height: 80,
    marginBottom: 4,
  },
  configTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: C.inkDark,
    textAlign: 'center',
  },
  configDesc: {
    fontSize: 13.5,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
