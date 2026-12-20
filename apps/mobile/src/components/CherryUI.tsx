import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  Calendar,
  Check,
  Compass,
  Crown,
  DollarSign,
  Home,
  LayoutDashboard,
  Mail,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { AdminRoute, ClientRoute, ProviderRoute } from '../types';

export const C = {
  bg: '#FFF9FA',
  paper: '#FFF8FB',
  card: '#FFFFFF',
  ink: '#351923',
  inkDark: '#25131F',
  ink2: '#43303C',
  muted: '#7D6976',
  mutedSoft: '#8A7280',
  border: '#EFE0E7',
  borderSoft: '#ECE7E9',
  roseTrack: '#F7E9ED',
  roseSoft: '#FCE7EF',
  roseButton: '#C13F69',
  roseButtonHover: '#9F3154',
  roseBright: '#F42E85',
  roseDark: '#D91F55',
  roseText: '#8F294E',
  verifiedBlue: '#1D9BF0',
  emerald: '#059669',
  emeraldBg: '#ECFDF5',
  amber: '#D97706',
  amberBg: '#FFFBEB',
  white: '#FFFFFF',
};

export function triggerSelectionHaptic() {
  void Haptics.selectionAsync().catch(() => {});
}

export function triggerImpactHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function GoogleGIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </Svg>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(Boolean(value));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value) => {
      setReduced(Boolean(value));
    });
    return () => {
      active = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

export function PaymentSuccessCheck({
  title = 'Payment confirmed',
  subtitle = 'Funds are secured in Cherry escrow.',
  amountLabel,
}: {
  title?: string;
  subtitle?: string;
  amountLabel?: string;
}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(reduced ? 1 : 0.82)).current;
  const opacity = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const circleOffset = useRef(new Animated.Value(reduced ? 0 : 145)).current;
  const pathOffset = useRef(new Animated.Value(reduced ? 0 : 34)).current;

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      opacity.setValue(1);
      circleOffset.setValue(0);
      pathOffset.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(circleOffset, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.delay(240),
        Animated.timing(pathOffset, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  }, [circleOffset, opacity, pathOffset, reduced, scale]);

  return (
    <View style={styles.checkContainer}>
      <Animated.View style={[styles.checkCircleBg, { opacity, transform: [{ scale }] }]}>
        <Svg width={52} height={52} viewBox="0 0 52 52" fill="none">
          <AnimatedCircle
            cx={26}
            cy={26}
            r={23}
            stroke={C.emerald}
            strokeWidth={2.8}
            strokeDasharray="145"
            strokeDashoffset={circleOffset}
          />
          <AnimatedPath
            d="M15.5 26.8L22.6 33.9L36.8 19.2"
            stroke={C.emerald}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="34"
            strokeDashoffset={pathOffset}
          />
        </Svg>
      </Animated.View>
      <Text style={styles.checkTitle}>{title}</Text>
      {amountLabel ? <Text style={styles.checkAmount}>{amountLabel}</Text> : null}
      <Text style={styles.checkSubtitle}>{subtitle}</Text>
    </View>
  );
}

export function CherryLoadingScreen({
  message = 'Refreshing your feed',
}: {
  message?: string;
}) {
  const reduced = useReducedMotion();
  const breatheAnim = useRef(new Animated.Value(reduced ? 1 : 0.78)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      breatheAnim.setValue(1);
      barAnim.setValue(0.5);
      return;
    }
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breatheAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(breatheAnim, {
          toValue: 0.72,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    const barLoop = Animated.loop(
      Animated.timing(barAnim, {
        toValue: 1,
        duration: 1250,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      })
    );
    breatheLoop.start();
    barLoop.start();
    return () => {
      breatheLoop.stop();
      barLoop.stop();
    };
  }, [barAnim, breatheAnim, reduced]);

  const barTranslate = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-78, 164],
  });

  return (
    <View style={styles.loaderScreen}>
      <Animated.View style={{ opacity: breatheAnim, alignItems: 'center' }}>
        <Image
          source={require('../../assets/Cherry-Brand-Dark-Aligned.png')}
          style={styles.loaderWordmark}
          resizeMode="contain"
        />
      </Animated.View>
      <View style={styles.loaderTrack}>
        <Animated.View
          style={[styles.loaderBar, { transform: [{ translateX: barTranslate }] }]}
        />
      </View>
      <Text style={styles.loaderCaption}>{message}</Text>
    </View>
  );
}

export function FadeInUp({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 480,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, progress]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function CherryAvatar({
  uri,
  initials,
  size = 36,
  borderColor = '#FFFFFF',
  borderWidth = 1.5,
  borderRadius,
}: {
  uri?: string | null;
  initials: string;
  size?: number;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
}) {
  const radius = borderRadius ?? size / 2;
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth,
          borderColor: borderWidth > 0 ? borderColor : 'transparent',
          backgroundColor: '#FCE7EF',
        }}
        resizeMode="cover"
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: '#F7D8E5',
        borderWidth,
        borderColor: borderWidth > 0 ? borderColor : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: '#A12755',
          fontWeight: '700',
          fontSize: Math.max(11, Math.round(size * 0.36)),
        }}
      >
        {initials.slice(0, 2).toUpperCase()}
      </Text>
    </View>
  );
}

export function VerifiedCheck({ size = 16 }: { size?: number }) {
  return <BadgeCheck size={size} color={C.verifiedBlue} fill="#E0F2FE" />;
}

export function IosSwitch({
  value,
  onValueChange,
  activeColor = '#10B981',
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  activeColor?: string;
}) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [value, anim]);

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [2, 22],
  });

  return (
    <Pressable
      onPress={() => {
        triggerSelectionHaptic();
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={[
        styles.switchTrack,
        { backgroundColor: value ? activeColor : '#DED4D9' },
      ]}
    >
      <Animated.View style={[styles.switchThumb, { transform: [{ translateX }] }]} />
    </Pressable>
  );
}

export function TopHeader({
  transparentOverlay = false,
  scrolled = false,
}: {
  transparentOverlay?: boolean;
  scrolled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const glassProgress = useRef(new Animated.Value(scrolled ? 1 : 0)).current;
  const {
    activeRole,
    userAccount,
    isSystemAdmin,
    unreadClientMessages,
    unreadProviderMessages,
    unreadClientNotifications,
    unreadProviderNotifications,
    setAdminMode,
    navigateClient,
    navigateProvider,
    navigateAdmin,
  } = useCherry();

  const msgBadge = activeRole === 'provider' ? unreadProviderMessages : unreadClientMessages;
  const notifBadge = activeRole === 'provider' ? unreadProviderNotifications : unreadClientNotifications;
  const firstName = userAccount?.displayName?.split(' ')[0] || 'Member';

  useEffect(() => {
    Animated.timing(glassProgress, {
      toValue: scrolled ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [glassProgress, scrolled]);

  const handleBrandPress = () => {
    triggerSelectionHaptic();
    if (activeRole === 'admin') navigateAdmin('overview');
    else if (activeRole === 'provider') navigateProvider('dashboard');
    else navigateClient('home');
  };

  return (
    <View
      style={[
        transparentOverlay ? styles.topHeaderOverlay : styles.topHeader,
        { paddingTop: Math.max(insets.top, 8) },
      ]}
    >
      {transparentOverlay && (
        <>
          <LinearGradient
            colors={['rgba(24, 9, 17, 0.56)', 'rgba(24, 9, 17, 0.22)', 'rgba(24, 9, 17, 0)']}
            locations={[0, 0.65, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <Animated.View
            pointerEvents="none"
            style={[styles.scrolledGlassHeader, { opacity: glassProgress }]}
          />
        </>
      )}

      <View style={styles.topHeaderInner}>
        <View style={styles.topHeaderLeft}>
          <Pressable onPress={handleBrandPress} hitSlop={8}>
            <Image
              source={
                transparentOverlay
                  ? require('../../assets/Cherry-Brand-Aligned.png')
                  : require('../../assets/Cherry-Brand-Dark.png')
              }
              style={styles.topWordmark}
              resizeMode="contain"
            />
          </Pressable>
          {activeRole === 'admin' && (
            <View style={styles.adminChip}>
              <Text style={styles.adminChipText}>ADMIN</Text>
            </View>
          )}
        </View>

        <View style={styles.topHeaderRight}>
          {isSystemAdmin && (
            <Pressable
              onPress={() => {
                triggerImpactHaptic();
                setAdminMode(activeRole !== 'admin');
              }}
              style={[
                styles.crownBtn,
                transparentOverlay && styles.crownBtnOverlay,
                activeRole === 'admin' && styles.crownBtnActive,
              ]}
            >
              <Crown size={14} color={transparentOverlay ? '#FCD34D' : '#D97706'} />
              {activeRole === 'admin' && <Text style={styles.crownExitText}>Exit</Text>}
            </Pressable>
          )}

          {activeRole !== 'admin' && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                if (activeRole === 'provider') navigateProvider('messages');
                else navigateClient('messages');
              }}
              style={[styles.iconActionBtn, transparentOverlay && styles.iconActionBtnOverlay]}
              accessibilityLabel="Messages"
            >
              <MessageCircle
                size={19}
                color={transparentOverlay ? '#FFFFFF' : C.ink2}
                strokeWidth={2.1}
              />
              {msgBadge > 0 && (
                <View style={styles.msgBadge}>
                  <Text style={styles.badgeText}>{msgBadge > 9 ? '9+' : msgBadge}</Text>
                </View>
              )}
            </Pressable>
          )}

          {activeRole !== 'admin' && (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                if (activeRole === 'provider') navigateProvider('notifications');
                else navigateClient('notifications');
              }}
              style={[styles.iconActionBtn, transparentOverlay && styles.iconActionBtnOverlay]}
              accessibilityLabel="Notifications"
            >
              <Bell size={19} color={transparentOverlay ? '#FFFFFF' : C.ink2} strokeWidth={2.1} />
              {notifBadge > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.badgeText}>{notifBadge > 9 ? '9+' : notifBadge}</Text>
                </View>
              )}
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              if (activeRole === 'admin') navigateAdmin('overview');
              else if (activeRole === 'provider') navigateProvider('profile');
              else navigateClient('profile');
            }}
            style={[styles.avatarPill, transparentOverlay && styles.avatarPillOverlay]}
            accessibilityLabel="Open profile"
          >
            <CherryAvatar
              uri={userAccount?.avatarUrl}
              initials={userAccount?.initials || 'CH'}
              size={30}
              borderColor={transparentOverlay ? 'rgba(255,255,255,0.45)' : '#EFE0E7'}
            />
            <Text
              style={[styles.avatarPillName, transparentOverlay && styles.avatarPillNameOverlay]}
              numberOfLines={1}
            >
              {firstName}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function SlidingTabRow({
  tabs,
  activeIndex,
  onSelect,
}: {
  tabs: Array<{
    id: string;
    label: string;
    icon: (color: string) => React.ReactNode;
    badge?: number;
  }>;
  activeIndex: number;
  onSelect: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const [rowWidth, setRowWidth] = React.useState(0);
  const indicatorX = useRef(new Animated.Value(0)).current;
  const tabWidth = tabs.length > 0 && rowWidth > 0 ? rowWidth / tabs.length : 0;

  useEffect(() => {
    if (tabWidth <= 0 || activeIndex < 0) return;
    const target = activeIndex * tabWidth;
    if (reduced) {
      indicatorX.setValue(target);
      return;
    }
    Animated.spring(indicatorX, {
      toValue: target,
      friction: 9,
      tension: 130,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, indicatorX, reduced, tabWidth]);

  return (
    <View
      style={styles.tabRow}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (Math.abs(w - rowWidth) > 0.5) {
          setRowWidth(w);
          if (activeIndex >= 0 && tabs.length > 0) {
            indicatorX.setValue((w / tabs.length) * activeIndex);
          }
        }
      }}
    >
      {tabWidth > 0 && activeIndex >= 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.slidingTabIndicator,
            {
              width: tabWidth,
              transform: [{ translateX: indicatorX }],
            },
          ]}
        />
      ) : null}
      {tabs.map((tab, idx) => {
        const active = idx === activeIndex;
        const col = active ? C.roseButton : C.muted;
        return (
          <Pressable
            key={tab.id}
            onPress={() => {
              triggerSelectionHaptic();
              onSelect(tab.id);
            }}
            style={({ pressed }) => [styles.tabItem, pressed && styles.tabItemPressed]}
          >
            <View style={styles.tabIconWrap}>
              {tab.icon(col)}
              {Boolean(tab.badge && tab.badge > 0) && (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{tab.badge! > 9 ? '9+' : tab.badge}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FloatingBottomTabBar() {
  const insets = useSafeAreaInsets();
  const {
    activeRole,
    clientRoute,
    providerRoute,
    adminRoute,
    mobileChatOpen,
    unreadClientMessages,
    pendingProviderRequestsCount,
    pendingAdminVerificationsCount,
    openAdminReportsCount,
    suspensionAppeals,
    navigateClient,
    navigateProvider,
    navigateAdmin,
  } = useCherry();

  // Mirror website mobile: hide bottom tab bar inside an open chat room so keyboard + composer get full room
  if (
    mobileChatOpen &&
    ((activeRole === 'client' && clientRoute === 'messages') ||
      (activeRole === 'provider' && providerRoute === 'messages'))
  ) {
    return null;
  }

  const bottomOffset = Math.max(insets.bottom, 10);

  if (activeRole === 'admin') {
    const pendingAppealsCount = suspensionAppeals.filter(
      (a) => a.status === 'submitted' || a.status === 'reviewing'
    ).length;

    const adminTabs: Array<{
      id: AdminRoute;
      label: string;
      icon: (color: string) => React.ReactNode;
      badge?: number;
    }> = [
      { id: 'overview', label: 'Overview', icon: (col) => <LayoutDashboard size={17} color={col} /> },
      {
        id: 'providers',
        label: 'Companions',
        icon: (col) => <UserCheck size={17} color={col} />,
        badge: pendingAdminVerificationsCount,
      },
      { id: 'users', label: 'Clients', icon: (col) => <Users size={17} color={col} /> },
      { id: 'bookings', label: 'Bookings', icon: (col) => <Calendar size={17} color={col} /> },
      { id: 'revenue', label: 'Revenue', icon: (col) => <DollarSign size={17} color={col} /> },
      {
        id: 'reports',
        label: 'Reports',
        icon: (col) => <ShieldAlert size={17} color={col} />,
        badge: openAdminReportsCount,
      },
      {
        id: 'appeals',
        label: 'Appeals',
        icon: (col) => <Mail size={17} color={col} />,
        badge: pendingAppealsCount,
      },
      { id: 'admins', label: 'Admins', icon: (col) => <Crown size={17} color={col} /> },
    ];

    return (
      <View style={[styles.floatingDockWrapper, { bottom: bottomOffset }]} pointerEvents="box-none">
        <View style={styles.floatingPill}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.adminScrollContent}
          >
            {adminTabs.map((tab) => {
              const active = adminRoute === tab.id;
              const col = active ? C.roseButton : C.muted;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    navigateAdmin(tab.id);
                  }}
                  style={[styles.adminTabItem, active && styles.tabItemActive]}
                >
                  <View style={styles.tabIconWrap}>
                    {tab.icon(col)}
                    {Boolean(tab.badge && tab.badge > 0) && (
                      <View style={styles.tabBadge}>
                        <Text style={styles.tabBadgeText}>{tab.badge! > 9 ? '9+' : tab.badge}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    );
  }

  if (activeRole === 'provider') {
    const provTabs: Array<{
      id: ProviderRoute;
      label: string;
      icon: (col: string) => React.ReactNode;
      badge?: number;
    }> = [
      { id: 'dashboard', label: 'Home', icon: (col) => <LayoutDashboard size={19} color={col} /> },
      {
        id: 'requests',
        label: 'Requests',
        icon: (col) => <Bell size={19} color={col} />,
        badge: pendingProviderRequestsCount,
      },
      { id: 'bookings', label: 'Bookings', icon: (col) => <Calendar size={19} color={col} /> },
      { id: 'earnings', label: 'Earnings', icon: (col) => <Wallet size={19} color={col} /> },
      { id: 'profile', label: 'Profile', icon: (col) => <User size={19} color={col} /> },
    ];

    const provActiveIdx = provTabs.findIndex((t) => t.id === providerRoute);
    return (
      <View style={[styles.floatingDockWrapper, { bottom: bottomOffset }]} pointerEvents="box-none">
        <View style={styles.floatingPill}>
          <SlidingTabRow
            tabs={provTabs}
            activeIndex={provActiveIdx}
            onSelect={(id) => navigateProvider(id as ProviderRoute)}
          />
        </View>
      </View>
    );
  }

  const clientTabs: Array<{
    id: ClientRoute;
    label: string;
    icon: (col: string) => React.ReactNode;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: (col) => <Home size={19} color={col} /> },
    {
      id: 'explore',
      label: 'Explore',
      icon: (col) => <Compass size={19} color={col} />,
    },
    { id: 'bookings', label: 'Bookings', icon: (col) => <Calendar size={19} color={col} /> },
    {
      id: 'messages',
      label: 'Messages',
      icon: (col) => <MessageCircle size={19} color={col} />,
      badge: unreadClientMessages,
    },
    { id: 'profile', label: 'Profile', icon: (col) => <User size={19} color={col} /> },
  ];

  const clientActiveIdx = clientTabs.findIndex(
    (t) => clientRoute === t.id || (t.id === 'explore' && clientRoute === 'provider-detail')
  );

  return (
    <View style={[styles.floatingDockWrapper, { bottom: bottomOffset }]} pointerEvents="box-none">
      <View style={styles.floatingPill}>
        <SlidingTabRow
          tabs={clientTabs}
          activeIndex={clientActiveIdx}
          onSelect={(id) => navigateClient(id as ClientRoute)}
        />
      </View>
    </View>
  );
}

export function LiveNotificationBannerOverlay() {
  const insets = useSafeAreaInsets();
  const {
    liveNotificationBanner,
    dismissLiveNotificationBanner,
    markNotificationRead,
    navigateClient,
    navigateProvider,
    activeRole,
  } = useCherry();

  if (!liveNotificationBanner) return null;

  const handleOpen = () => {
    void markNotificationRead(liveNotificationBanner.id);
    if (liveNotificationBanner.relatedConversationId) {
      if (activeRole === 'provider') {
        navigateProvider('messages', { conversationId: liveNotificationBanner.relatedConversationId });
      } else {
        navigateClient('messages', { conversationId: liveNotificationBanner.relatedConversationId });
      }
    } else if (liveNotificationBanner.relatedBookingId) {
      if (activeRole === 'provider') navigateProvider('bookings');
      else navigateClient('bookings');
    } else {
      if (activeRole === 'provider') navigateProvider('notifications');
      else navigateClient('notifications');
    }
    dismissLiveNotificationBanner();
  };

  return (
    <View style={[styles.bannerOverlay, { top: Math.max(insets.top, 10) + 6 }]} pointerEvents="box-none">
      <Pressable onPress={handleOpen} style={styles.bannerCard}>
        <View style={styles.bannerIconCircle}>
          <Bell size={16} color={C.roseButton} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle} numberOfLines={1}>
            {liveNotificationBanner.title}
          </Text>
          <Text style={styles.bannerBody} numberOfLines={2}>
            {liveNotificationBanner.body}
          </Text>
        </View>
        <Pressable onPress={dismissLiveNotificationBanner} hitSlop={10}>
          <X size={16} color={C.muted} />
        </Pressable>
      </Pressable>
    </View>
  );
}

export function ToastContainer() {
  const insets = useSafeAreaInsets();
  const { toasts, dismissToast } = useCherry();

  if (toasts.length === 0) return null;

  return (
    <View style={[styles.toastStack, { bottom: Math.max(insets.bottom, 16) + 74 }]} pointerEvents="box-none">
      {toasts.map((t) => {
        const bg =
          t.variant === 'error'
            ? '#7F1D1D'
            : t.variant === 'warning'
            ? '#78350F'
            : t.variant === 'success'
            ? '#25131F'
            : '#351923';
        return (
          <Pressable key={t.id} onPress={() => dismissToast(t.id)} style={[styles.toastItem, { backgroundColor: bg }]}>
            <View style={styles.toastIcon}>
              {t.variant === 'success' ? (
                <Check size={14} color="#34D399" />
              ) : t.variant === 'warning' || t.variant === 'error' ? (
                <AlertTriangle size={14} color="#FBBF24" />
              ) : (
                <ShieldCheck size={14} color="#FF9FBE" />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.toastTitle}>{t.title}</Text>
              {t.description ? <Text style={styles.toastDesc}>{t.description}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  loaderScreen: {
    flex: 1,
    backgroundColor: '#FFF9FA',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 22,
  },
  loaderWordmark: {
    width: 230,
    height: 64,
  },
  loaderTrack: {
    width: 164,
    height: 3.5,
    borderRadius: 99,
    backgroundColor: '#ECE3E7',
    overflow: 'hidden',
  },
  loaderBar: {
    width: 78,
    height: 3.5,
    borderRadius: 99,
    backgroundColor: '#C13F69',
  },
  loaderCaption: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#75686F',
    letterSpacing: -0.1,
    textAlign: 'center',
  },
  checkContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 22,
    paddingHorizontal: 16,
    gap: 8,
  },
  checkCircleBg: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  checkTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: C.ink,
    letterSpacing: -0.3,
  },
  checkAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: C.emerald,
  },
  checkSubtitle: {
    fontSize: 13,
    color: '#75686F',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 260,
  },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  topHeader: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderBottomWidth: 1,
    borderBottomColor: '#EFE0E7',
  },
  topHeaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    backgroundColor: 'transparent',
  },
  scrolledGlassHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(48,20,34,0.78)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.24)',
  },
  topHeaderInner: {
    height: 58,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  topWordmark: {
    width: 120,
    height: 44,
  },
  adminChip: {
    backgroundColor: '#FFF3E0',
    borderColor: '#FDE68A',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  adminChipText: {
    color: '#B45309',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  topHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  crownBtn: {
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FFFBEB',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  crownBtnOverlay: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.26)',
  },
  crownBtnActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  crownExitText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconActionBtnOverlay: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  msgBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#C13F69',
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F42E85',
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  avatarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: '#FAF5F7',
    borderWidth: 1,
    borderColor: '#EFE0E7',
    maxWidth: 108,
  },
  avatarPillOverlay: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.28)',
  },
  avatarPillName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#351923',
    maxWidth: 56,
  },
  avatarPillNameOverlay: {
    color: '#FFFFFF',
  },
  floatingDockWrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 40,
  },
  floatingPill: {
    width: '100%',
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.95)',
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(53,25,35,0.10)',
    paddingHorizontal: 6,
    paddingVertical: 6,
    shadowColor: '#25131F',
    shadowOpacity: 0.10,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  tabRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slidingTabIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 18,
    backgroundColor: 'rgba(193,63,105,0.10)',
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
  },
  tabItemPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  adminScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 2,
  },
  adminTabItem: {
    minWidth: 74,
    minHeight: 46,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 8,
  },
  tabItemActive: {
    backgroundColor: 'rgba(193,63,105,0.10)',
  },
  tabIconWrap: {
    position: 'relative',
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -9,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#DC2626',
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: '#75686F',
    letterSpacing: -0.1,
  },
  tabLabelActive: {
    color: '#B1325C',
    fontWeight: '600',
  },
  bannerOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 80,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EFE0E7',
    padding: 12,
    shadowColor: '#25131F',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 9,
  },
  bannerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FCE7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#351923',
  },
  bannerBody: {
    fontSize: 11.5,
    color: '#6B5362',
    marginTop: 1,
  },
  toastStack: {
    position: 'absolute',
    left: 16,
    right: 16,
    gap: 8,
    zIndex: 90,
  },
  toastItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  toastDesc: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    marginTop: 1,
  },
});
