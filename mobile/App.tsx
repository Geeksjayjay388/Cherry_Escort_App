import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  Bell,
  Calendar,
  Compass,
  DollarSign,
  Home,
  Inbox,
  LayoutDashboard,
  MessageCircle,
  ShieldAlert,
  User,
} from 'lucide-react-native';
import { COLORS } from './src/theme/tokens';
import { MobileCherryProvider } from './src/context/MobileCherryContext';
import { useCherry } from './src/context/useCherry';
import {
  CherryBrandMark,
  LiveBannerOverlay,
  ToastOverlay,
} from './src/components/CherryUI';
import { AgeGateScreen } from './src/screens/AgeGateScreen';
import { AuthExperienceScreen } from './src/screens/AuthExperienceScreen';
import { SuspendedAccountScreen } from './src/screens/SuspendedAccountScreen';
import { LegalInfoModal } from './src/screens/LegalInfoModal';
import { ClientHomeScreen } from './src/screens/client/ClientHomeScreen';
import { ClientDiscoverScreen } from './src/screens/client/ClientDiscoverScreen';
import { ProviderDetailScreen } from './src/screens/client/ProviderDetailScreen';
import { ClientBookingsScreen } from './src/screens/client/ClientBookingsScreen';
import { ClientProfileScreen } from './src/screens/client/ClientProfileScreen';
import { ProviderDashboardScreen } from './src/screens/provider/ProviderDashboardScreen';
import {
  ProviderBookingsScreen,
  ProviderEarningsScreen,
  ProviderRequestsScreen,
} from './src/screens/provider/ProviderBookingsScreens';
import { ProviderProfileEditorScreen } from './src/screens/provider/ProviderProfileEditorScreen';
import { MessagesScreen } from './src/screens/shared/MessagesScreen';
import { NotificationsScreen } from './src/screens/shared/NotificationsScreen';
import { AdminDashboardScreen } from './src/screens/admin/AdminDashboardScreen';
import { BookingWizardModal } from './src/components/BookingWizardModal';
import { SafetyModals } from './src/components/SafetyModals';

const AGE_KEY = 'cherry_age_confirmed_v1';

function CherryAppRoot() {
  const {
    authReady,
    firebaseUser,
    needsOnboarding,
    userAccount,
    activeProvider,
    activeRole,
    clientRoute,
    providerRoute,
    navigateClient,
    navigateProvider,
    unreadClientMessages,
    unreadProviderMessages,
    unreadClientNotifications,
    unreadProviderNotifications,
    pendingProviderRequestsCount,
    currency,
    toggleCurrency,
    setEmergencyModalOpen,
  } = useCherry();

  const [ageVerified, setAgeVerified] = useState<boolean | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(AGE_KEY).then((val) => {
      setAgeVerified(val === 'true');
    });
  }, []);

  const handleAcceptAge = () => {
    setAgeVerified(true);
    void AsyncStorage.setItem(AGE_KEY, 'true');
  };

  if (ageVerified === null || !authReady) {
    return (
      <View style={styles.bootWrap}>
        <CherryBrandMark size="lg" showTagline />
        <ActivityIndicator size="small" color={COLORS.cherry} style={{ marginTop: 18 }} />
      </View>
    );
  }

  if (!ageVerified) {
    return (
      <>
        <AgeGateScreen onAccept={handleAcceptAge} />
        <LegalInfoModal />
        <ToastOverlay />
      </>
    );
  }

  if (!firebaseUser || needsOnboarding) {
    return (
      <>
        <AuthExperienceScreen />
        <LegalInfoModal />
        <ToastOverlay />
      </>
    );
  }

  const isSuspended =
    userAccount?.accountStatus === 'suspended' ||
    (userAccount?.role === 'provider' && activeProvider?.accountStatus === 'suspended');

  if (isSuspended) {
    return (
      <>
        <SuspendedAccountScreen />
        <LegalInfoModal />
        <ToastOverlay />
      </>
    );
  }

  if (activeRole === 'admin') {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <AdminDashboardScreen />
        <SafetyModals />
        <LegalInfoModal />
        <ToastOverlay />
      </SafeAreaView>
    );
  }

  const unreadNotifs =
    activeRole === 'provider' ? unreadProviderNotifications : unreadClientNotifications;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topHeader}>
        <CherryBrandMark size="sm" />
        <View style={styles.headerRight}>
          <Pressable onPress={toggleCurrency} style={styles.currencyPill}>
            <Text style={styles.currencyText}>{currency}</Text>
          </Pressable>
          <Pressable
            onPress={() => setEmergencyModalOpen(true)}
            style={styles.headerIconBtn}
            hitSlop={6}
          >
            <ShieldAlert size={18} color={COLORS.rose} />
          </Pressable>
          <Pressable
            onPress={() =>
              activeRole === 'provider'
                ? navigateProvider('notifications')
                : navigateClient('notifications')
            }
            style={styles.headerIconBtn}
            hitSlop={6}
          >
            <Bell size={18} color={COLORS.ink} />
            {unreadNotifs > 0 && <View style={styles.dotBadge} />}
          </Pressable>
        </View>
      </View>

      {/* Main Content */}
      <View style={{ flex: 1 }}>
        {activeRole === 'provider' ? (
          <>
            {providerRoute === 'dashboard' && <ProviderDashboardScreen />}
            {providerRoute === 'requests' && <ProviderRequestsScreen />}
            {providerRoute === 'bookings' && <ProviderBookingsScreen />}
            {providerRoute === 'earnings' && <ProviderEarningsScreen />}
            {providerRoute === 'messages' && <MessagesScreen />}
            {providerRoute === 'notifications' && <NotificationsScreen />}
            {providerRoute === 'profile' && <ProviderProfileEditorScreen />}
          </>
        ) : (
          <>
            {clientRoute === 'home' && <ClientHomeScreen />}
            {clientRoute === 'explore' && <ClientDiscoverScreen />}
            {clientRoute === 'provider-detail' && <ProviderDetailScreen />}
            {clientRoute === 'bookings' && <ClientBookingsScreen />}
            {clientRoute === 'messages' && <MessagesScreen />}
            {clientRoute === 'notifications' && <NotificationsScreen />}
            {clientRoute === 'profile' && <ClientProfileScreen />}
          </>
        )}
      </View>

      {/* Bottom Tab Bar */}
      {activeRole === 'provider' ? (
        <View style={styles.tabBar}>
          {[
            { id: 'dashboard' as const, label: 'Home', Icon: LayoutDashboard },
            {
              id: 'requests' as const,
              label: 'Requests',
              Icon: Inbox,
              badge: pendingProviderRequestsCount,
            },
            { id: 'bookings' as const, label: 'Bookings', Icon: Calendar },
            {
              id: 'messages' as const,
              label: 'Messages',
              Icon: MessageCircle,
              badge: unreadProviderMessages,
            },
            { id: 'earnings' as const, label: 'Escrow', Icon: DollarSign },
            { id: 'profile' as const, label: 'Profile', Icon: User },
          ].map(({ id, label, Icon, badge }) => {
            const active = providerRoute === id;
            return (
              <Pressable key={id} onPress={() => navigateProvider(id)} style={styles.tabItem}>
                <View>
                  <Icon size={20} color={active ? COLORS.cherry : COLORS.muted} />
                  {!!badge && badge > 0 && (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>{badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.tabBar}>
          {[
            { id: 'home' as const, label: 'Home', Icon: Home },
            { id: 'explore' as const, label: 'Discover', Icon: Compass },
            { id: 'bookings' as const, label: 'Bookings', Icon: Calendar },
            {
              id: 'messages' as const,
              label: 'Messages',
              Icon: MessageCircle,
              badge: unreadClientMessages,
            },
            { id: 'profile' as const, label: 'Profile', Icon: User },
          ].map(({ id, label, Icon, badge }) => {
            const active = clientRoute === id;
            return (
              <Pressable key={id} onPress={() => navigateClient(id)} style={styles.tabItem}>
                <View>
                  <Icon size={20} color={active ? COLORS.cherry : COLORS.muted} />
                  {!!badge && badge > 0 && (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>{badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <BookingWizardModal />
      <SafetyModals />
      <LegalInfoModal />
      <LiveBannerOverlay />
      <ToastOverlay />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileCherryProvider>
        <StatusBar style="dark" />
        <CherryAppRoot />
      </MobileCherryProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  bootWrap: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currencyPill: {
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  currencyText: { fontSize: 11, fontWeight: '800', color: COLORS.cherryDark },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dotBadge: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.cherry,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 10, fontWeight: '600', color: COLORS.muted },
  tabLabelActive: { color: COLORS.cherry, fontWeight: '700' },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.cherry,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: { fontSize: 9, fontWeight: '800', color: COLORS.white },
});
