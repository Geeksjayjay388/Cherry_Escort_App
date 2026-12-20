import React, { useMemo, useRef } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarCheck,
  Check,
  ChevronRight,
  Clock,
  Inbox,
  MapPin,
  MessageCircle,
  Power,
  ShieldCheck,
  Star,
  UserCog,
  Wallet,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { getKenyaCityLabel } from '../services/marketplaceData';
import {
  BOOKING_STATUS_META,
  calculateProfileCompletion,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  formatTime12h,
  getPrimaryPhoto,
} from '../utils/format';
import { C, CherryAvatar, CherryLoadingScreen, FadeInUp, VerifiedCheck, triggerSelectionHaptic } from '../components/CherryUI';

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function ProviderDashboardScreen({
  onScrollStateChange,
}: {
  onScrollStateChange?: (scrolled: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const lastScrolled = useRef(false);
  const {
    firebaseUser,
    activeProvider,
    payoutAccount,
    bookings,
    notifications,
    currency,
    toggleCurrency,
    unreadProviderMessages,
    toggleProviderOnline,
    navigateProvider,
    navigateProviderProfileSection,
    activateCompanionProfile,
    acceptBookingRequest,
    rejectBookingRequest,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';
  const greeting = getTimeGreeting();

  const completion = useMemo(
    () =>
      activeProvider
        ? calculateProfileCompletion(activeProvider, { payoutAccount })
        : calculateProfileCompletion(null),
    [activeProvider, payoutAccount]
  );

  const myBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.providerOwnerUid === uid ||
          (activeProvider ? b.providerId === activeProvider.id : false)
      ),
    [bookings, uid, activeProvider]
  );

  const pendingRequests = useMemo(
    () => myBookings.filter((b) => b.status === 'pending'),
    [myBookings]
  );

  const upcomingBookings = useMemo(
    () =>
      myBookings.filter((b) =>
        ['accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
    [myBookings]
  );

  const inProgressBookings = useMemo(
    () => myBookings.filter((b) => b.status === 'in_progress'),
    [myBookings]
  );

  const earnings = useMemo(() => {
    const completed = myBookings.filter((b) => b.status === 'completed');
    const pending = myBookings.filter((b) =>
      ['accepted', 'confirmed', 'in_progress'].includes(b.status)
    );
    const completedKes = completed.reduce((s, b) => s + b.providerPayoutKes, 0);
    const pendingKes = pending.reduce((s, b) => s + b.providerPayoutKes, 0);
    const todayKes = inProgressBookings.reduce((s, b) => s + b.providerPayoutKes, 0);
    return {
      todayKes,
      weeklyKes: completedKes,
      pendingKes,
    };
  }, [myBookings, inProgressBookings]);

  const recentActivity = useMemo(
    () => notifications.filter((n) => n.recipientId === uid).slice(0, 5),
    [notifications, uid]
  );

  if (!activeProvider) {
    return <CherryLoadingScreen message="Loading companion profile" />;
  }

  const firstName = activeProvider.displayName.split(' ')[0];
  const primaryPhoto = getPrimaryPhoto(activeProvider);
  const locationText =
    activeProvider.city && activeProvider.city !== activeProvider.neighborhood
      ? `${activeProvider.neighborhood}, ${activeProvider.city}`
      : getKenyaCityLabel(activeProvider.neighborhood);

  const quickActions = [
    {
      id: 'requests' as const,
      label: 'Requests',
      sublabel: pendingRequests.length > 0 ? `${pendingRequests.length} waiting` : 'All caught up',
      badge: pendingRequests.length,
      Icon: Inbox,
      tintBg: '#FDF0F5',
      tintColor: '#C13F69',
    },
    {
      id: 'bookings' as const,
      label: 'Schedule',
      sublabel: `${upcomingBookings.length} upcoming`,
      badge: 0,
      Icon: CalendarCheck,
      tintBg: '#ECFDF5',
      tintColor: '#047857',
    },
    {
      id: 'messages' as const,
      label: 'Messages',
      sublabel: unreadProviderMessages > 0 ? `${unreadProviderMessages} unread` : 'Client inbox',
      badge: unreadProviderMessages,
      Icon: MessageCircle,
      tintBg: '#FFF1F2',
      tintColor: '#D91F55',
    },
    {
      id: 'earnings' as const,
      label: 'Earnings',
      sublabel: formatCurrency(earnings.pendingKes, currency),
      badge: 0,
      Icon: Wallet,
      tintBg: '#FFFBEB',
      tintColor: '#B45309',
    },
    {
      id: 'profile' as const,
      label: 'Profile & Gallery',
      sublabel: `${completion.percent}% ready`,
      badge: 0,
      Icon: UserCog,
      tintBg: '#F6F0F3',
      tintColor: '#43303C',
    },
  ];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={(event) => {
        const scrolled = event.nativeEvent.contentOffset.y > 36;
        if (lastScrolled.current !== scrolled) {
          lastScrolled.current = scrolled;
          onScrollStateChange?.(scrolled);
        }
      }}
    >
      {/* Full-bleed Companion Studio Hero */}
      <FadeInUp>
      <View style={styles.heroCard}>
        <Image
          source={require('../../assets/hero-sunset.webp')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(24,9,17,0.28)', 'rgba(35,16,27,0.55)', 'rgba(22,10,16,0.82)']}
          locations={[0, 0.52, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View style={[styles.heroInner, { paddingTop: Math.max(insets.top, 8) + 68 }]}>
          {/* Identity & Online Switch */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroIdentity}>
              <CherryAvatar
                uri={primaryPhoto}
                initials={activeProvider.displayName.slice(0, 2)}
                size={46}
                borderColor="rgba(255,255,255,0.3)"
              />
              <View style={{ flex: 1 }}>
                <View style={styles.verifiedBadgeRow}>
                  {activeProvider.verificationStatus === 'verified' ? (
                    <VerifiedCheck size={14} />
                  ) : (
                    <ShieldCheck size={14} color="rgba(255,255,255,0.65)" />
                  )}
                  <Text style={styles.verifiedLabel} numberOfLines={1}>
                    {activeProvider.verificationStatus === 'verified'
                      ? 'Verified Companion'
                      : `Verification ${activeProvider.verificationStatus}`}
                  </Text>
                </View>
                <View style={styles.locRow}>
                  <MapPin size={11} color="#FF8DB7" />
                  <Text style={styles.locLabel} numberOfLines={1}>
                    {locationText}
                  </Text>
                </View>
              </View>
            </View>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                void toggleProviderOnline();
              }}
              style={[
                styles.onlineToggleBtn,
                activeProvider.isOnline ? styles.onlineBtnOn : styles.onlineBtnOff,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: activeProvider.isOnline ? '#34D399' : 'rgba(255,255,255,0.45)' },
                ]}
              />
              <Power size={13} color="#FFFFFF" />
              <Text style={styles.onlineToggleText}>
                {activeProvider.isOnline ? 'Online · Accepting' : 'Offline · Paused'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.heroGlassCard}>
            <Text style={styles.eyebrowLight}>{greeting.toUpperCase()} · COMPANION STUDIO</Text>
            <Text style={styles.heroTitle}>Welcome back, {firstName}.</Text>
            <Text style={styles.heroDesc}>
              {pendingRequests.length > 0
                ? `You have ${pendingRequests.length} incoming booking request${
                    pendingRequests.length > 1 ? 's' : ''
                  } awaiting review.`
                : upcomingBookings.length > 0
                ? `${upcomingBookings.length} scheduled appointment${
                    upcomingBookings.length > 1 ? 's' : ''
                  } lined up. Keep your availability and gallery fresh.`
                : 'All incoming requests are caught up. Update your schedule, rates, or gallery anytime.'}
            </Text>
          </View>

          <View style={styles.heroBtnsRow}>
            {pendingRequests.length > 0 ? (
              <Pressable
                onPress={() => navigateProvider('requests')}
                style={styles.heroPrimaryBtn}
              >
                <Text style={styles.heroPrimaryText}>
                  Review requests ({pendingRequests.length})
                </Text>
                <ArrowRight size={15} color="#FFFFFF" />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => navigateProvider('messages')}
                style={styles.heroPrimaryBtn}
              >
                <MessageCircle size={15} color="#FFFFFF" />
                <Text style={styles.heroPrimaryText}>
                  Open inbox{unreadProviderMessages > 0 ? ` (${unreadProviderMessages})` : ''}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => navigateProvider('profile')}
              style={styles.heroSecondaryBtn}
            >
              <Text style={styles.heroSecondaryText}>Edit profile &amp; rates</Text>
            </Pressable>
          </View>

          {/* 3-stat Frosted Glass Bar */}
          <View style={styles.glassBar}>
            <View style={styles.glassStat}>
              <Text style={styles.glassStatLabel}>SETTLED NET</Text>
              <Text style={styles.glassStatVal} numberOfLines={1}>
                {formatCurrency(earnings.weeklyKes, currency)}
              </Text>
            </View>
            <View style={styles.glassDivider} />
            <View style={styles.glassStat}>
              <Text style={styles.glassStatLabel}>UPCOMING</Text>
              <Text style={[styles.glassStatVal, { color: '#FFB3CA' }]} numberOfLines={1}>
                {formatCurrency(earnings.pendingKes, currency)}
              </Text>
            </View>
            <View style={styles.glassDivider} />
            <Pressable onPress={() => navigateProvider('profile')} style={styles.glassStat}>
              <Text style={styles.glassStatLabel}>RATING</Text>
              <View style={styles.glassRatingRow}>
                <Text style={styles.glassStatVal}>{activeProvider.rating.toFixed(1)}</Text>
                <Star size={13} color="#FF8DB7" fill="#FF8DB7" />
              </View>
            </Pressable>
          </View>
        </View>
      </View>
      </FadeInUp>

      <FadeInUp delay={100}>
      <View style={styles.belowHeroSections}>
      {/* Quick Studio Shortcuts */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.eyebrow}>QUICK STUDIO SHORTCUTS</Text>
          <Pressable onPress={toggleCurrency}>
            <Text style={styles.switchCurrencyLink}>Display: {currency} · Switch</Text>
          </Pressable>
        </View>

        <View style={styles.shortcutsGrid}>
          {quickActions.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                triggerSelectionHaptic();
                navigateProvider(item.id);
              }}
              style={styles.shortcutCard}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: item.tintBg }]}>
                <item.Icon size={18} color={item.tintColor} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.shortcutTitleRow}>
                  <Text style={styles.shortcutTitle} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <ArrowUpRight size={13} color="#A69BA0" />
                </View>
                <Text style={styles.shortcutSub} numberOfLines={1}>
                  {item.sublabel}
                </Text>
              </View>
              {item.badge > 0 && (
                <View style={styles.shortcutBadge}>
                  <Text style={styles.shortcutBadgeText}>{item.badge}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      </View>

      {/* 2x2 Performance Bento Grid */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionTopRow}>
          <View>
            <Text style={styles.eyebrow}>BUSINESS OVERVIEW</Text>
            <Text style={styles.sectionTitle}>Performance</Text>
          </View>
          <Pressable
            onPress={() => navigateProvider('earnings')}
            style={styles.linkWithArrow}
          >
            <Text style={styles.pinkLinkText}>Earnings breakdown</Text>
            <ArrowRight size={13} color={C.roseDark} />
          </Pressable>
        </View>

        <View style={styles.bentoGrid}>
          {/* Tile 1: Active Today */}
          <LinearGradient colors={['#FFFFFF', '#FFFAFC', '#FFF0F6']} style={[styles.bentoCard, { borderColor: '#F1DCE7' }]}>
            <View style={styles.bentoHeader}>
              <View style={[styles.bentoIcon, { backgroundColor: '#FCE2ED' }]}>
                <Calendar size={18} color="#C13F69" />
              </View>
              <Pressable
                onPress={() => navigateProvider('bookings')}
                style={[styles.bentoChevron, { backgroundColor: '#FCE2ED' }]}
              >
                <ChevronRight size={16} color="#C13F69" />
              </Pressable>
            </View>
            <Text style={styles.bentoTitle}>Active today</Text>
            <Text style={styles.bentoSub}>In-progress bookings</Text>
            <Text style={styles.bentoValue}>{formatCurrency(earnings.todayKes, currency)}</Text>
            <Svg viewBox="0 0 360 70" style={styles.sparklineSvg}>
              <Path
                d="M2 58 C34 38, 45 62, 76 48 S121 22, 146 37 S188 53, 216 31 S255 44, 281 26 S322 16, 350 5"
                fill="none"
                stroke="#F28BB6"
                strokeWidth={4}
                strokeLinecap="round"
                opacity={0.78}
              />
              <Circle cx={346} cy={7} r={7} fill="#D92F78" stroke="#FFFFFF" strokeWidth={3} />
            </Svg>
          </LinearGradient>

          {/* Tile 2: Completed Net */}
          <LinearGradient colors={['#FFFFFF', '#FBFFFD', '#ECF9F3']} style={[styles.bentoCard, { borderColor: '#D9EEE6' }]}>
            <View style={styles.bentoHeader}>
              <View style={[styles.bentoIcon, { backgroundColor: '#D8F5E8' }]}>
                <View style={styles.greenCheckCircle}>
                  <Check size={13} color="#FFFFFF" />
                </View>
              </View>
              <Pressable
                onPress={() => navigateProvider('earnings')}
                style={[styles.bentoChevron, { backgroundColor: '#D8F5E8' }]}
              >
                <ChevronRight size={16} color="#17664C" />
              </Pressable>
            </View>
            <Text style={styles.bentoTitle}>Completed net</Text>
            <Text style={styles.bentoSub}>Settled payouts</Text>
            <Text style={styles.bentoValue}>{formatCurrency(earnings.weeklyKes, currency)}</Text>
            <View style={styles.miniBarsRow}>
              {[16, 28, 42, 57, 72, 88, 100].map((h, i) => (
                <View
                  key={h}
                  style={[
                    styles.miniBar,
                    {
                      height: `${h}%`,
                      backgroundColor: i > 4 ? '#BDEBD7' : '#D4F2E5',
                    },
                  ]}
                />
              ))}
            </View>
          </LinearGradient>

          {/* Tile 3: Scheduled Value */}
          <LinearGradient colors={['#FFFFFF', '#FFFAFC', '#FFF0F6']} style={[styles.bentoCard, { borderColor: '#F1DCE7' }]}>
            <View style={styles.bentoHeader}>
              <View style={[styles.bentoIcon, { backgroundColor: '#FCE2ED' }]}>
                <CalendarCheck size={18} color="#C13F69" />
              </View>
              <Pressable
                onPress={() => navigateProvider('bookings')}
                style={[styles.bentoChevron, { backgroundColor: '#FCE2ED' }]}
              >
                <ChevronRight size={16} color="#C13F69" />
              </Pressable>
            </View>
            <Text style={styles.bentoTitle}>Scheduled value</Text>
            <Text style={styles.bentoSub}>Upcoming bookings</Text>
            <Text style={styles.bentoValue}>{formatCurrency(earnings.pendingKes, currency)}</Text>
            <View style={styles.bentoFooterRow}>
              <Clock size={12} color="#D92F78" />
              <Text style={styles.bentoFooterText}>{upcomingBookings.length} scheduled</Text>
            </View>
          </LinearGradient>

          {/* Tile 4: Views & Rating */}
          <LinearGradient colors={['#FFFFFF', '#FEFBFF', '#F7F0FC']} style={[styles.bentoCard, { borderColor: '#EADCF3' }]}>
            <View style={styles.bentoHeader}>
              <View style={[styles.bentoIcon, { backgroundColor: '#F0DDFB' }]}>
                <Star size={18} color="#754392" fill="#754392" />
              </View>
              <Pressable
                onPress={() => navigateProvider('profile')}
                style={[styles.bentoChevron, { backgroundColor: '#F0DDFB' }]}
              >
                <ChevronRight size={16} color="#754392" />
              </Pressable>
            </View>
            <Text style={styles.bentoTitle}>Views &amp; rating</Text>
            <Text style={styles.bentoSub}>Your profile performance</Text>
            <View style={styles.viewsRow}>
              <Text style={styles.bentoValue}>
                {activeProvider.profileViews.toLocaleString()}
              </Text>
              <View style={styles.viewsDivider} />
              <View style={styles.viewsStarRow}>
                <Star size={14} color="#E84D8A" fill="#E84D8A" />
                <Text style={styles.viewsRatingNum}>{activeProvider.rating.toFixed(1)}</Text>
              </View>
            </View>
            <View style={styles.bentoFooterRow}>
              <ShieldCheck size={12} color="#754392" />
              <Text style={styles.bentoFooterText}>
                {activeProvider.reviewCount} verified reviews
              </Text>
            </View>
          </LinearGradient>
        </View>
      </View>

      {/* Profile Completion & Visibility Gate Card */}
      <View style={styles.strengthCard}>
        <View style={styles.strengthTop}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text style={styles.strengthTitle}>Profile completion</Text>
              <View
                style={{
                  backgroundColor: completion.isComplete ? '#ECFDF5' : '#FFF1F6',
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: completion.isComplete ? '#A7F3D0' : '#FBCFE8',
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: completion.isComplete ? '#047857' : '#9F3154',
                  }}
                >
                  {completion.percent}% Complete
                </Text>
              </View>
            </View>
            <Text style={styles.strengthSub}>
              {completion.isComplete
                ? 'Your profile is 100% complete and eligible to be visible to clients across Kenya.'
                : 'Your profile must reach 100% completion before becoming visible to clients.'}
            </Text>
          </View>
        </View>

        {/* Missing requirements chips */}
        {!completion.isComplete && completion.missingChecks.length > 0 && (
          <View style={{ marginTop: 10, gap: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#9F3154' }}>
              Outstanding information ({completion.missingChecks.length} remaining):
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {completion.missingChecks.map((chk) => (
                <Pressable
                  key={chk.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    navigateProviderProfileSection(chk.section);
                  }}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#F3C2D5',
                    borderWidth: 1,
                    borderRadius: 8,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '600', color: '#9F3154' }}>
                    {chk.label}
                  </Text>
                  <ChevronRight size={12} color="#9F3154" />
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={styles.progressTrack}>
          <LinearGradient
            colors={completion.isComplete ? ['#059669', '#10B981'] : ['#9F3154', '#F42E85']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressFill, { width: `${completion.percent}%` }]}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          {!completion.isComplete ? (
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                if (completion.firstIncompleteSection) {
                  navigateProviderProfileSection(completion.firstIncompleteSection);
                } else {
                  navigateProvider('profile');
                }
              }}
              style={[styles.strengthBtn, { flex: 1 }]}
            >
              <Text style={styles.strengthBtnText}>Complete Profile</Text>
            </Pressable>
          ) : (
            <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
              {!activeProvider.isOnline && (
                <Pressable
                  onPress={() => {
                    triggerSelectionHaptic();
                    void activateCompanionProfile();
                  }}
                  style={[styles.strengthBtn, { flex: 1, backgroundColor: '#059669' }]}
                >
                  <Text style={styles.strengthBtnText}>Activate Profile</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  triggerSelectionHaptic();
                  navigateProvider('profile');
                }}
                style={[
                  styles.strengthBtn,
                  {
                    flex: 1,
                    backgroundColor: '#FAF5F7',
                    borderWidth: 1,
                    borderColor: '#EFE0E7',
                  },
                ]}
              >
                <Text style={[styles.strengthBtnText, { color: '#43303C' }]}>
                  Edit Profile
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>

      {/* Incoming Requests Preview */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.sectionTitle}>Incoming requests ({pendingRequests.length})</Text>
          <Pressable onPress={() => navigateProvider('requests')} style={styles.linkWithArrow}>
            <Text style={styles.pinkLinkText}>View queue</Text>
            <ArrowRight size={13} color={C.roseDark} />
          </Pressable>
        </View>

        {pendingRequests.length === 0 ? (
          <View style={styles.emptyInboxCard}>
            <View style={styles.emptyInboxIcon}>
              <Inbox size={20} color={C.roseButton} />
            </View>
            <Text style={styles.emptyInboxTitle}>No pending booking requests</Text>
            <Text style={styles.emptyInboxSub}>
              New booking inquiries appear here in real time. Keep your status online and your gallery updated.
            </Text>
            <Pressable onPress={() => navigateProvider('profile')} style={styles.emptyInboxBtn}>
              <Text style={styles.emptyInboxBtnText}>Update availability</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {pendingRequests.slice(0, 3).map((req) => (
              <View key={req.id} style={styles.reqCard}>
                <View style={styles.reqTop}>
                  <View style={styles.clientBadge}>
                    <Text style={styles.clientInitials}>{req.clientInitials}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reqName} numberOfLines={1}>
                      {req.clientName} <Text style={styles.reqRef}>· {req.referenceCode}</Text>
                    </Text>
                    <Text style={styles.reqService} numberOfLines={1}>
                      {req.serviceTitle}
                    </Text>
                    <Text style={styles.reqSchedule}>
                      {formatDate(req.date)} · {formatTime12h(req.time)} ({req.durationHours} hrs)
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.reqPayout}>
                      {formatCurrency(req.providerPayoutKes, currency)}
                    </Text>
                    <Text style={styles.reqPayoutSub}>Est. net</Text>
                  </View>
                </View>

                <View style={styles.reqVenueBox}>
                  <Text style={styles.reqVenueText}>
                    <Text style={{ fontWeight: '700', color: C.inkDark }}>
                      {req.meetingArrangement}:{' '}
                    </Text>
                    {req.venueNotes || 'Details to be confirmed in chat'}
                  </Text>
                </View>

                <View style={styles.reqActions}>
                  <Pressable
                    onPress={() => void acceptBookingRequest(req.id)}
                    style={styles.acceptBtn}
                  >
                    <Check size={15} color="#FFFFFF" />
                    <Text style={styles.acceptBtnText}>Accept request</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void rejectBookingRequest(req.id)}
                    style={styles.declineBtn}
                  >
                    <X size={15} color="#6B5362" />
                    <Text style={styles.declineBtnText}>Decline</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Upcoming Bookings Preview */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.sectionTitle}>Upcoming bookings ({upcomingBookings.length})</Text>
          <Pressable onPress={() => navigateProvider('bookings')}>
            <Text style={styles.pinkLinkText}>Manage all</Text>
          </Pressable>
        </View>
        {upcomingBookings.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyInboxSub}>No upcoming confirmed bookings yet.</Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {upcomingBookings.map((bk, idx) => (
              <Pressable
                key={bk.id}
                onPress={() => navigateProvider('bookings')}
                style={[styles.listRow, idx > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.listRowTitle} numberOfLines={1}>
                    {bk.clientName} · {bk.serviceTitle}
                  </Text>
                  <Text style={styles.listRowSub}>
                    {formatDate(bk.date)} · {formatTime12h(bk.time)} · {bk.durationHours} hrs ·{' '}
                    <Text style={{ color: BOOKING_STATUS_META[bk.status].color, fontWeight: '700' }}>
                      {BOOKING_STATUS_META[bk.status].label}
                    </Text>
                  </Text>
                </View>
                <Text style={styles.listRowVal}>
                  {formatCurrency(bk.providerPayoutKes, currency)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Recent Activity Feed */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.sectionTitle}>Recent activity</Text>
          <Pressable onPress={() => navigateProvider('notifications')}>
            <Text style={styles.pinkLinkText}>All alerts</Text>
          </Pressable>
        </View>
        <View style={styles.listCard}>
          {recentActivity.length === 0 ? (
            <Text style={[styles.emptyInboxSub, { padding: 18 }]}>No recent notifications.</Text>
          ) : (
            recentActivity.map((item, idx) => (
              <Pressable
                key={item.id}
                onPress={() => navigateProvider('notifications')}
                style={[styles.activityRow, idx > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}
              >
                <View style={styles.activityHeader}>
                  <View style={styles.activityTitleWrap}>
                    {!item.read && <View style={styles.unreadRedDot} />}
                    <Text style={styles.activityTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </View>
                  <Text style={styles.activityTime}>{formatRelativeTime(item.timestamp)}</Text>
                </View>
                <Text style={styles.activityBody} numberOfLines={2}>
                  {item.body}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      </View>
      </View>
      </FadeInUp>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { paddingBottom: 112, gap: 0 },
  belowHeroSections: {
    backgroundColor: '#FFF9FA',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -22,
    paddingTop: 44,
    paddingHorizontal: 14,
    gap: 20,
  },
  loadingCard: {
    margin: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  loadingTitle: { fontSize: 19, fontWeight: '700', color: C.inkDark, textAlign: 'center' },
  loadingSub: { fontSize: 13, color: '#6B5362', textAlign: 'center' },
  heroCard: {
    width: '100%',
    borderRadius: 0,
    overflow: 'hidden',
    backgroundColor: '#1D0E16',
    borderWidth: 0,
    shadowColor: '#25131F',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  heroInner: { padding: 16, paddingBottom: 22, gap: 16 },
  heroTopRow: { gap: 12 },
  heroIdentity: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  verifiedBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  verifiedLabel: { fontSize: 12.5, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  locLabel: { fontSize: 11.5, color: 'rgba(255,255,255,0.72)' },
  onlineToggleBtn: {
    alignSelf: 'flex-start',
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  onlineBtnOn: {
    backgroundColor: 'rgba(16,185,129,0.22)',
    borderColor: 'rgba(110,231,183,0.45)',
  },
  onlineBtnOff: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  onlineToggleText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  heroGlassCard: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  eyebrowLight: { fontSize: 10.5, letterSpacing: 1.9, color: '#FFD1DE', fontWeight: '700' },
  heroTitle: { fontSize: 29, lineHeight: 33, fontWeight: '700', color: '#FFFFFF', letterSpacing: -0.6 },
  heroDesc: { fontSize: 13.5, lineHeight: 19, color: 'rgba(255,255,255,0.82)' },
  heroBtnsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  heroPrimaryBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 15,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  heroPrimaryText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  heroSecondaryBtn: {
    height: 44,
    paddingHorizontal: 15,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSecondaryText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' },
  glassBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingVertical: 11,
  },
  glassStat: { flex: 1, paddingHorizontal: 10 },
  glassStatLabel: { fontSize: 9.5, letterSpacing: 1, color: 'rgba(255,255,255,0.65)', fontWeight: '600' },
  glassStatVal: { fontSize: 14, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  glassDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.15)' },
  glassRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  sectionBlock: { gap: 11 },
  sectionTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontSize: 10.5, letterSpacing: 1.7, fontWeight: '700', color: '#9F3154' },
  sectionTitle: { fontSize: 21, fontWeight: '700', color: C.inkDark, marginTop: 2 },
  switchCurrencyLink: { fontSize: 12, fontWeight: '600', color: '#6B5362' },
  linkWithArrow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pinkLinkText: { fontSize: 12.5, fontWeight: '700', color: C.roseDark },
  shortcutsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  shortcutCard: {
    width: '48.6%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    position: 'relative',
  },
  shortcutIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shortcutTitle: { fontSize: 12.5, fontWeight: '700', color: C.inkDark, flex: 1 },
  shortcutSub: { fontSize: 11, color: '#6B5362', marginTop: 1 },
  shortcutBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  bentoCard: {
    width: '48.6%',
    minHeight: 168,
    borderRadius: 22,
    borderWidth: 1,
    padding: 13,
    overflow: 'hidden',
    position: 'relative',
  },
  bentoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  bentoIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#17664C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoChevron: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTitle: { fontSize: 13, fontWeight: '700', color: C.inkDark },
  bentoSub: { fontSize: 10.5, color: '#756576', marginTop: 1 },
  bentoValue: { fontSize: 20, fontWeight: '800', color: '#17141A', marginTop: 10 },
  sparklineSvg: { position: 'absolute', left: 12, right: 12, bottom: 10, height: 36 },
  miniBarsRow: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    height: 44,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  miniBar: { width: 7, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  bentoFooterRow: {
    position: 'absolute',
    left: 13,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bentoFooterText: { fontSize: 10.5, fontWeight: '600', color: '#756576' },
  viewsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  viewsDivider: { width: 1, height: 22, backgroundColor: '#DDC7E8' },
  viewsStarRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  viewsRatingNum: { fontSize: 14, fontWeight: '700', color: '#17141A' },
  strengthCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 11,
  },
  strengthTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  strengthTitle: { fontSize: 14.5, fontWeight: '700', color: C.inkDark },
  strengthSub: { fontSize: 12, color: '#6B5362', marginTop: 2 },
  strengthPct: { fontSize: 15, fontWeight: '800', color: C.roseDark },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#F2E8EC', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  strengthBtn: {
    alignSelf: 'flex-start',
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#FCE7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  strengthBtnText: { fontSize: 12.5, fontWeight: '700', color: C.roseDark },
  emptyInboxCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyInboxIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FDF0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInboxTitle: { fontSize: 14.5, fontWeight: '700', color: C.inkDark },
  emptyInboxSub: { fontSize: 12.5, color: '#6B5362', textAlign: 'center', lineHeight: 18 },
  emptyInboxBtn: {
    marginTop: 4,
    height: 38,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: '#FDF0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInboxBtnText: { fontSize: 12, fontWeight: '700', color: '#9F3154' },
  reqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 15,
    gap: 11,
  },
  reqTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  clientBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.inkDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientInitials: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  reqName: { fontSize: 14.5, fontWeight: '700', color: C.inkDark },
  reqRef: { fontSize: 11.5, fontWeight: '500', color: '#6B5362' },
  reqService: { fontSize: 13.5, color: C.ink2, marginTop: 1 },
  reqSchedule: { fontSize: 11.5, color: '#6B5362', marginTop: 3 },
  reqPayout: { fontSize: 15, fontWeight: '700', color: C.inkDark },
  reqPayoutSub: { fontSize: 10.5, color: '#6B5362' },
  reqVenueBox: {
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#F1E6EB',
    borderRadius: 12,
    padding: 10,
  },
  reqVenueText: { fontSize: 12, color: '#6B5362' },
  reqActions: { flexDirection: 'row', gap: 10 },
  acceptBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  acceptBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  declineBtn: {
    height: 42,
    paddingHorizontal: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  declineBtnText: { color: '#6B5362', fontSize: 12.5, fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  listRow: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  listRowTitle: { fontSize: 14, fontWeight: '700', color: C.inkDark },
  listRowSub: { fontSize: 12, color: '#6B5362', marginTop: 2 },
  listRowVal: { fontSize: 14, fontWeight: '700', color: C.inkDark },
  activityRow: { padding: 14, gap: 4 },
  activityHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  activityTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  unreadRedDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#DC2626' },
  activityTitle: { fontSize: 12.5, fontWeight: '700', color: C.inkDark, flex: 1 },
  activityTime: { fontSize: 11, color: '#6B5362' },
  activityBody: { fontSize: 12, color: '#6B5362', lineHeight: 17 },
});
