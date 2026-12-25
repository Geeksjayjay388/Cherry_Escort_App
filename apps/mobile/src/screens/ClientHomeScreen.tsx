import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronDown,
  LocateFixed,
  MapPin,
  Search,
  Shield,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { KENYA_CITIES, NAIROBI_NEIGHBORHOODS } from '../services/marketplaceData';
import { BOOKING_STATUS_META, formatDate, formatTime12h, isProviderPubliclyVisible } from '../utils/format';
import { C, FadeInUp, VerifiedCheck, triggerSelectionHaptic } from '../components/CherryUI';
import { ProviderFeedSkeleton } from '../components/CherrySkeletons';
import { ProviderCard } from '../components/ProviderCard';

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function ClientHomeScreen({
  onScrollStateChange,
}: {
  onScrollStateChange?: (scrolled: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const lastScrolled = useRef(false);
  const {
    firebaseUser,
    userAccount,
    providers,
    providersLoaded,
    bookings,
    refreshAllFeeds,
    selectedLocation,
    setSelectedLocation,
    locationLabel,
    requestUserLocation,
    getProviderDistanceKm,
    navigateClient,
    setEmergencyModalOpen,
  } = useCherry();

  const [searchInput, setSearchInput] = useState('');
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAllFeeds();
    } finally {
      setRefreshing(false);
    }
  };

  const blockedIds = userAccount?.blockedIds ?? [];

  const nearbyProviders = useMemo(() => {
    const selected = selectedLocation.toLowerCase();
    return providers
      .filter((provider) => {
        if (!isProviderPubliclyVisible(provider) || blockedIds.includes(provider.id)) {
          return false;
        }
        if (selectedLocation === 'All Kenya') return true;
        if (selectedLocation === 'All Nairobi') {
          return (
            provider.city.toLowerCase().includes('nairobi') ||
            provider.neighborhood.toLowerCase().includes('nairobi')
          );
        }
        return (
          provider.neighborhood.toLowerCase().includes(selected) ||
          provider.city.toLowerCase().includes(selected) ||
          provider.serviceAreas.some((area) => area.toLowerCase().includes(selected))
        );
      })
      .sort((a, b) => getProviderDistanceKm(a) - getProviderDistanceKm(b))
      .slice(0, 6);
  }, [providers, blockedIds, selectedLocation, getProviderDistanceKm]);

  const availableCount = nearbyProviders.filter((p) => p.isOnline).length;

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.clientId === firebaseUser?.uid &&
          ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
    [bookings, firebaseUser?.uid]
  );

  const firstName = (userAccount?.displayName || 'Member').split(' ')[0];
  const greeting = getTimeGreeting();

  const handleSearchSubmit = () => {
    triggerSelectionHaptic();
    navigateClient('explore', { search: searchInput.trim(), category: 'All' });
  };

  const nextBooking = activeBookings[0];
  const nextBookingVerified = nextBooking
    ? providers.some((p) => p.id === nextBooking.providerId && p.verificationStatus === 'verified')
    : false;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handleRefresh()}
          tintColor={C.roseButton}
        />
      }
      onScroll={(event) => {
        const scrolled = event.nativeEvent.contentOffset.y > 36;
        if (lastScrolled.current !== scrolled) {
          lastScrolled.current = scrolled;
          onScrollStateChange?.(scrolled);
        }
      }}
    >
      {/* Hero Banner & Search Capsule */}
      <FadeInUp>
      <View style={styles.heroCard}>
        <Image
          source={require('../../assets/hero-sunset.webp')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(24,9,17,0.34)', 'rgba(37,19,31,0.68)', 'rgba(37,19,31,0.96)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        <View style={[styles.heroInner, { paddingTop: Math.max(insets.top, 8) + 68 }]}>
          {/* Location & Live availability frosted pills */}
          <View style={styles.heroTopPills}>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setLocationModalOpen(true);
              }}
              style={styles.frostedPill}
            >
              <MapPin size={13} color="#FF8DB7" />
              <Text style={styles.frostedPillText} numberOfLines={1}>
                {selectedLocation}
              </Text>
              <ChevronDown size={13} color="rgba(255,255,255,0.8)" />
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                void requestUserLocation();
              }}
              style={styles.frostedPill}
            >
              <LocateFixed size={13} color="#FF8DB7" />
              <Text style={styles.frostedPillText} numberOfLines={1}>
                {locationLabel}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                try {
                  const raw = globalThis.localStorage?.getItem('cherry_mobile_discover_filters_v1');
                  const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
                  globalThis.localStorage?.setItem(
                    'cherry_mobile_discover_filters_v1',
                    JSON.stringify({ ...parsed, quickFilter: 'online' })
                  );
                } catch {
                  // Ignore storage errors
                }
                navigateClient('explore');
              }}
              style={styles.availPill}
            >
              <View style={styles.greenDot} />
              <Text style={styles.availText}>{availableCount} available nearby</Text>
            </Pressable>
          </View>

          <View style={styles.heroGlassCard}>
            <Text style={styles.greetingLabel}>
              {greeting.toUpperCase()}, {firstName.toUpperCase()}
            </Text>
            <Text style={styles.heroTitle}>Make tonight a little brighter.</Text>
            <Text style={styles.heroSub}>
              Meet interesting people for the moments worth making time for.
            </Text>
          </View>

          {/* Search Capsule */}
          <View style={styles.searchCapsule}>
            <View style={styles.searchField}>
              <Search size={17} color="#9F3154" />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder="Search Westlands, Kilimani, name, or occasion..."
                placeholderTextColor="#8A7280"
                returnKeyType="search"
                onSubmitEditing={handleSearchSubmit}
                style={styles.searchInput}
              />
            </View>
            <Pressable onPress={handleSearchSubmit} style={styles.exploreSubmitBtn} accessibilityLabel="Search">
              <ArrowRight size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>
      </FadeInUp>

      <FadeInUp delay={100}>
      <View style={styles.belowHeroSections}>
      {/* Active Booking Quick Card */}
      {nextBooking && (
        <View style={styles.bookingAlertCard}>
          <View style={styles.bookingAlertTop}>
            <View style={styles.bookingAlertIcon}>
              <CalendarCheck size={20} color="#9F3154" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.bookingAlertTitleRow}>
                <Text style={styles.bookingAlertTitle} numberOfLines={1}>
                  Next engagement: {nextBooking.providerName}
                </Text>
                {nextBookingVerified && <VerifiedCheck size={14} />}
              </View>
              <Text style={styles.bookingAlertService} numberOfLines={1}>
                {nextBooking.serviceTitle}
              </Text>
              <Text style={styles.bookingAlertMeta} numberOfLines={1}>
                {formatDate(nextBooking.date)} · {formatTime12h(nextBooking.time)} ·{' '}
                <Text
                  style={{
                    color: (BOOKING_STATUS_META[nextBooking.status] ?? BOOKING_STATUS_META.pending).color,
                    fontWeight: '700',
                  }}
                >
                  {(BOOKING_STATUS_META[nextBooking.status] ?? BOOKING_STATUS_META.pending).label}
                </Text>
                {activeBookings.length > 1 ? ` · +${activeBookings.length - 1} more` : ''}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              navigateClient('bookings');
            }}
            style={styles.manageBookingsBtn}
          >
            <Text style={styles.manageBookingsText}>Manage bookings</Text>
            <ArrowRight size={14} color={C.ink} />
          </Pressable>
        </View>
      )}

      {/* Companions Near You Section */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>HANDPICKED · LIVE ACROSS KENYA</Text>
            <Text style={styles.sectionTitle}>Companions near you</Text>
            <Text style={styles.sectionSub}>
              Curated profiles around {selectedLocation} with direct chat and escrow-protected bookings.
            </Text>
          </View>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              navigateClient('explore');
            }}
            style={styles.exploreNearbyPill}
          >
            <Text style={styles.exploreNearbyText}>Explore Nearby</Text>
            <ArrowRight size={14} color="#8F294E" />
          </Pressable>
        </View>

        {!providersLoaded && nearbyProviders.length === 0 ? (
          <ProviderFeedSkeleton layout="grid" count={4} />
        ) : nearbyProviders.length > 0 ? (
          <View style={styles.gridTwoCol}>
            {nearbyProviders.map((provider) => (
              <View key={provider.id} style={styles.gridItem}>
                <ProviderCard provider={provider} compact />
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No profiles serving this area yet</Text>
            <Text style={styles.emptySub}>Try another location or explore all of Kenya.</Text>
            <Pressable
              onPress={() => {
                setSelectedLocation('All Kenya');
                navigateClient('explore');
              }}
              style={styles.emptyBtn}
            >
              <Text style={styles.emptyBtnText}>Explore profiles</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Quick Safety SOS Card */}
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          setEmergencyModalOpen(true);
        }}
        style={styles.safetyQuickCard}
      >
        <View style={styles.safetyQuickIcon}>
          <Shield size={18} color="#9F3154" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.safetyQuickTitle}>Kenya Safety &amp; SOS Panel</Text>
          <Text style={styles.safetyQuickSub}>
            Trusted contact check-in, 999 / 112 lines &amp; live 60-min date timer
          </Text>
        </View>
        <ArrowRight size={16} color={C.muted} />
      </Pressable>
      </View>
      </FadeInUp>

      {/* Kenya Location Selector Modal */}
      <Modal
        visible={locationModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLocationModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setLocationModalOpen(false)}>
          <Pressable style={styles.locationSheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select Kenya Location</Text>
              <Pressable onPress={() => setLocationModalOpen(false)} style={styles.closeBtn}>
                <X size={18} color={C.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => {
                  setSelectedLocation('All Kenya');
                  setLocationModalOpen(false);
                }}
                style={[styles.locOption, selectedLocation === 'All Kenya' && styles.locOptionActive]}
              >
                <Text
                  style={[
                    styles.locOptionText,
                    selectedLocation === 'All Kenya' && styles.locOptionTextActive,
                  ]}
                >
                  All Kenya
                </Text>
                {selectedLocation === 'All Kenya' && <Check size={16} color={C.roseButton} />}
              </Pressable>

              <Text style={styles.groupHeader}>NAIROBI</Text>
              {NAIROBI_NEIGHBORHOODS.map((n) => {
                const active = selectedLocation === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => {
                      setSelectedLocation(n);
                      setLocationModalOpen(false);
                    }}
                    style={[styles.locOption, active && styles.locOptionActive]}
                  >
                    <Text style={[styles.locOptionText, active && styles.locOptionTextActive]}>
                      {n}
                    </Text>
                    {active && <Check size={16} color={C.roseButton} />}
                  </Pressable>
                );
              })}

              <Text style={styles.groupHeader}>ACROSS KENYA</Text>
              {KENYA_CITIES.map((city) => {
                const active = selectedLocation === city;
                return (
                  <Pressable
                    key={city}
                    onPress={() => {
                      setSelectedLocation(city);
                      setLocationModalOpen(false);
                    }}
                    style={[styles.locOption, active && styles.locOptionActive]}
                  >
                    <Text style={[styles.locOptionText, active && styles.locOptionTextActive]}>
                      {city}
                    </Text>
                    {active && <Check size={16} color={C.roseButton} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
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
    paddingTop: 24,
    paddingHorizontal: 14,
    gap: 20,
  },
  heroCard: {
    width: '100%',
    borderRadius: 0,
    overflow: 'hidden',
    minHeight: 420,
    backgroundColor: '#25131F',
    borderWidth: 0,
    justifyContent: 'flex-end',
    shadowColor: '#351923',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  heroInner: {
    padding: 16,
    paddingBottom: 38,
    gap: 16,
  },
  heroTopPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  frostedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
    maxWidth: 180,
  },
  frostedPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  availPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 99,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#6EE7B7',
  },
  availText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 11.5,
    fontWeight: '600',
  },
  heroGlassCard: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  greetingLabel: {
    fontSize: 11,
    letterSpacing: 2,
    color: '#FFD1DE',
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.8,
  },
  heroSub: {
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.88)',
  },
  searchCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 99,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#25131F',
  },
  exploreSubmitBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#9F3154',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingAlertCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EDE3E7',
    padding: 16,
    gap: 12,
    shadowColor: '#351923',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  bookingAlertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bookingAlertIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingAlertTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bookingAlertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.ink,
    flexShrink: 1,
  },
  bookingAlertService: {
    fontSize: 12.5,
    color: C.ink2,
    marginTop: 1,
  },
  bookingAlertMeta: {
    fontSize: 11.5,
    color: '#6B5362',
    marginTop: 2,
  },
  manageBookingsBtn: {
    height: 40,
    borderRadius: 13,
    backgroundColor: '#FAF4F6',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  manageBookingsText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.ink,
  },
  sectionBlock: {
    gap: 14,
  },
  sectionHeader: {
    gap: 10,
  },
  eyebrow: {
    fontSize: 10.5,
    letterSpacing: 1.8,
    fontWeight: '700',
    color: '#9F3154',
  },
  sectionTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: C.ink,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  sectionSub: {
    fontSize: 13,
    color: C.muted,
    marginTop: 2,
    lineHeight: 18,
  },
  exploreNearbyPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F7E9ED',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 99,
  },
  exploreNearbyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#8F294E',
  },
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  gridItem: {
    width: '48.4%',
  },
  emptyBox: {
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DCCBD2',
    backgroundColor: 'rgba(255,255,255,0.85)',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: C.ink,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: C.muted,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: 6,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 99,
    backgroundColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  safetyQuickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EDE3E7',
    padding: 14,
  },
  safetyQuickIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyQuickTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.ink,
  },
  safetyQuickSub: {
    fontSize: 11.5,
    color: C.muted,
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(37,19,31,0.55)',
    justifyContent: 'flex-end',
  },
  locationSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    paddingBottom: 28,
    borderTopWidth: 1,
    borderColor: C.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: C.inkDark,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#9F3154',
    marginTop: 14,
    marginBottom: 6,
    paddingHorizontal: 6,
  },
  locOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  locOptionActive: {
    backgroundColor: '#FCE7EF',
  },
  locOptionText: {
    fontSize: 14.5,
    fontWeight: '500',
    color: C.inkDark,
  },
  locOptionTextActive: {
    color: C.roseDark,
    fontWeight: '700',
  },
});
