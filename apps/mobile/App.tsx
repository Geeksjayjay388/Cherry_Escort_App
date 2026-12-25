import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Image,
  PanResponder,
  Pressable,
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
  triggerSelectionHaptic,
  useReducedMotion,
} from './src/components/CherryUI';
import type { ClientRoute, ProviderRoute } from './src/types';
import { AgeGateModal, UnderageBlockedScreen } from './src/components/AgeGateModal';
import { GoogleAuthDropUpModal } from './src/components/GoogleAuthDropUpModal';
import { LegalInfoModal } from './src/components/LegalInfoModal';
import { EmergencyModal, ReportModal } from './src/components/SafetyModals';
import { BookingWizardModal } from './src/components/BookingWizardModal';
import { ActiveCallOverlay, GlobalIncomingCallSheet } from './src/components/CallOverlays';
import { SignOutConfirmModal } from './src/components/SignOutConfirmModal';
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

const CLIENT_SWIPE_TABS: ClientRoute[] = ['home', 'explore', 'bookings', 'messages', 'profile'];
const PROVIDER_SWIPE_TABS: ProviderRoute[] = [
  'dashboard',
  'requests',
  'bookings',
  'earnings',
  'profile',
];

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
    navigateClient,
    navigateProvider,
    goBack,
    logout,
  } = useCherry();

  const [ageStatus, setAgeStatus] = useState<AgeStatus>('pending');
  const [homeScrolled, setHomeScrolled] = useState(false);
  const reducedMotion = useReducedMotion();

  const stageTranslateX = useRef(new Animated.Value(0)).current;
  const stageOpacity = useRef(new Animated.Value(1)).current;
  const prevTabKeyRef = useRef<string>('');
  const swipeDirRef = useRef<number>(0);

  const navStateRef = useRef({
    activeRole,
    clientRoute,
    providerRoute,
    mobileChatOpen,
    modalOpen: false,
    reducedMotion,
    navigateClient,
    navigateProvider,
  });
  navStateRef.current = {
    activeRole,
    clientRoute,
    providerRoute,
    mobileChatOpen,
    modalOpen: Boolean(
      bookingModalProviderId || reportTarget || emergencyModalOpen || legalModalTab
    ),
    reducedMotion,
    navigateClient,
    navigateProvider,
  };

  const tabSwipeResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) => {
        const s = navStateRef.current;
        if (s.activeRole === 'admin' || s.modalOpen) return false;
        if (
          s.mobileChatOpen &&
          ((s.activeRole === 'client' && s.clientRoute === 'messages') ||
            (s.activeRole === 'provider' && s.providerRoute === 'messages'))
        ) {
          return false;
        }
        if (s.activeRole === 'client' && !CLIENT_SWIPE_TABS.includes(s.clientRoute)) return false;
        if (s.activeRole === 'provider' && !PROVIDER_SWIPE_TABS.includes(s.providerRoute)) {
          return false;
        }
        // Only claim clearly horizontal drags; child ScrollViews and NearbySwipeDeck win first
        return Math.abs(gesture.dx) > 26 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.8;
      },
      onPanResponderTerminationRequest: () => true,
      onPanResponderMove: (_evt, gesture) => {
        const s = navStateRef.current;
        if (s.reducedMotion) return;
        const clamped = Math.max(-42, Math.min(42, gesture.dx * 0.28));
        stageTranslateX.setValue(clamped);
      },
      onPanResponderRelease: (_evt, gesture) => {
        const s = navStateRef.current;
        const isSwipeLeft = gesture.dx < -58 || (gesture.dx < -32 && gesture.vx < -0.35);
        const isSwipeRight = gesture.dx > 58 || (gesture.dx > 32 && gesture.vx > 0.35);

        if (isSwipeLeft || isSwipeRight) {
          const delta = isSwipeLeft ? 1 : -1;
          if (s.activeRole === 'client') {
            const idx = CLIENT_SWIPE_TABS.indexOf(s.clientRoute);
            const nextIdx = idx + delta;
            if (idx >= 0 && nextIdx >= 0 && nextIdx < CLIENT_SWIPE_TABS.length) {
              swipeDirRef.current = delta;
              triggerSelectionHaptic();
              s.navigateClient(CLIENT_SWIPE_TABS[nextIdx]);
              return;
            }
          } else if (s.activeRole === 'provider') {
            const idx = PROVIDER_SWIPE_TABS.indexOf(s.providerRoute);
            const nextIdx = idx + delta;
            if (idx >= 0 && nextIdx >= 0 && nextIdx < PROVIDER_SWIPE_TABS.length) {
              swipeDirRef.current = delta;
              triggerSelectionHaptic();
              s.navigateProvider(PROVIDER_SWIPE_TABS[nextIdx]);
              return;
            }
          }
        }

        Animated.spring(stageTranslateX, {
          toValue: 0,
          friction: 8,
          tension: 110,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(stageTranslateX, {
          toValue: 0,
          friction: 8,
          tension: 110,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  const currentTabKey =
    activeRole === 'provider'
      ? `provider:${providerRoute}`
      : activeRole === 'client'
      ? `client:${clientRoute}`
      : `admin`;

  useEffect(() => {
    const prevKey = prevTabKeyRef.current;
    prevTabKeyRef.current = currentTabKey;
    if (!prevKey || prevKey === currentTabKey) return;

    if (reducedMotion) {
      stageTranslateX.setValue(0);
      stageOpacity.setValue(1);
      swipeDirRef.current = 0;
      return;
    }

    let dir = swipeDirRef.current;
    swipeDirRef.current = 0;
    if (dir === 0) {
      const [prevRole, prevRoute] = prevKey.split(':');
      const [nextRole, nextRoute] = currentTabKey.split(':');
      if (prevRole === nextRole && nextRole === 'client') {
        const a = CLIENT_SWIPE_TABS.indexOf(prevRoute as ClientRoute);
        const b = CLIENT_SWIPE_TABS.indexOf(nextRoute as ClientRoute);
        if (a >= 0 && b >= 0 && a !== b) dir = b > a ? 1 : -1;
      } else if (prevRole === nextRole && nextRole === 'provider') {
        const a = PROVIDER_SWIPE_TABS.indexOf(prevRoute as ProviderRoute);
        const b = PROVIDER_SWIPE_TABS.indexOf(nextRoute as ProviderRoute);
        if (a >= 0 && b >= 0 && a !== b) dir = b > a ? 1 : -1;
      }
    }

    stageTranslateX.setValue(dir === 0 ? 0 : dir * 22);
    stageOpacity.setValue(0.86);
    Animated.parallel([
      Animated.timing(stageTranslateX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(stageOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [currentTabKey, reducedMotion, stageOpacity, stageTranslateX]);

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
    return <CherryLoadingScreen message="Loading account information" />;
  }

  if (!firebaseUser && ageStatus !== 'verified') {
    if (ageStatus === 'denied') {
      return (
        <View style={styles.ageBackdrop}>
          <StatusBar barStyle="dark-content" />
          <UnderageBlockedScreen onReturn={() => setAgeStatus('pending')} />
          <ToastContainer />
        </View>
      );
    }
    return (
      <View style={styles.ageBackdrop}>
        <StatusBar barStyle="dark-content" />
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
        <SignOutConfirmModal />
      </View>
    );
  }

  if (userAccount?.accountStatus === 'suspended') {
    return (
      <View style={styles.flexOne}>
        <StatusBar barStyle="dark-content" />
        <SuspendedAccountScreen />
        <ToastContainer />
        <SignOutConfirmModal />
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
      <Animated.View
        style={[
          styles.mainStage,
          {
            opacity: stageOpacity,
            transform: [{ translateX: stageTranslateX }],
          },
        ]}
        {...tabSwipeResponder.panHandlers}
      >
        {renderScreen()}
      </Animated.View>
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
      <SignOutConfirmModal />
    </View>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CherryErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error ? error.message : 'An unexpected error occurred.';
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('Cherry mobile runtime error caught by boundary:', error, info?.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.configScreen}>
          <StatusBar barStyle="dark-content" />
          <Image
            source={require('./assets/cherry.png')}
            style={styles.configLogo}
            resizeMode="contain"
          />
          <Text style={styles.configTitle}>Something went wrong</Text>
          <Text style={styles.configDesc}>
            Cherry ran into an unexpected hiccup. Tap below to recover without losing your account session.
          </Text>
          <Pressable onPress={this.handleRetry} style={styles.errorRetryBtn}>
            <Text style={styles.errorRetryText}>Try Again</Text>
          </Pressable>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <CherryErrorBoundary>
        <MobileCherryProvider>
          <CherryRootRouter />
        </MobileCherryProvider>
      </CherryErrorBoundary>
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
    backgroundColor: '#FAF9FA',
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
  errorRetryBtn: {
    marginTop: 8,
    height: 44,
    paddingHorizontal: 28,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorRetryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
