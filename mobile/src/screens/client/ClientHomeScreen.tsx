import React, { useMemo } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Compass, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { KENYA_LOCATIONS, SERVICE_CATEGORIES } from '../../services/marketplaceData';
import { useCherry } from '../../context/useCherry';
import { ProviderCard } from '../../components/ProviderCard';

export function ClientHomeScreen() {
  const {
    userAccount,
    providers,
    selectedLocation,
    setSelectedLocation,
    navigateClient,
    requestUserLocation,
    getProviderDistanceKm,
  } = useCherry();

  const activeProviders = useMemo(
    () =>
      providers
        .filter((p) => p.accountStatus === 'active')
        .sort((a, b) => {
          if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
          if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
          return getProviderDistanceKm(a) - getProviderDistanceKm(b);
        }),
    [providers, getProviderDistanceKm]
  );

  const featured = useMemo(
    () => activeProviders.filter((p) => p.isFeatured || p.verificationStatus === 'verified').slice(0, 8),
    [activeProviders]
  );

  const nearby = useMemo(() => {
    const filtered =
      selectedLocation === 'All Kenya'
        ? activeProviders
        : activeProviders.filter(
            (p) =>
              p.neighborhood.toLowerCase().includes(selectedLocation.toLowerCase()) ||
              p.city.toLowerCase().includes(selectedLocation.toLowerCase())
          );
    return filtered.slice(0, 12);
  }, [activeProviders, selectedLocation]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <LinearGradient colors={[COLORS.ink, COLORS.cherryDeep, COLORS.cherryDark]} style={styles.hero}>
        <View style={styles.heroTop}>
          <View>
            <Text style={styles.heroKicker}>WELCOME BACK</Text>
            <Text style={styles.heroGreeting}>
              {userAccount?.displayName?.split(' ')[0] || 'Member'}, Nairobi & Kenya
            </Text>
          </View>
          <Pressable onPress={() => void requestUserLocation()} style={styles.locBtn}>
            <MapPin size={13} color={COLORS.white} />
            <Text style={styles.locBtnText}>{selectedLocation}</Text>
          </Pressable>
        </View>

        <Text style={styles.heroSub}>
          Discover verified companions nearby with discreet bookings and Cherry Escrow protection.
        </Text>

        <Pressable
          onPress={() => navigateClient('explore')}
          style={styles.searchTrigger}
        >
          <Search size={16} color={COLORS.muted} />
          <Text style={styles.searchTriggerText}>Search Westlands, Kilimani, Mombasa...</Text>
        </Pressable>
      </LinearGradient>

      {/* Location Filter Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillScroll}>
        {['All Kenya', ...KENYA_LOCATIONS.slice(0, 12)].map((loc) => {
          const active = selectedLocation === loc;
          return (
            <Pressable
              key={loc}
              onPress={() => setSelectedLocation(loc)}
              style={[styles.locChip, active && styles.locChipActive]}
            >
              <Text style={[styles.locChipText, active && { color: COLORS.white }]}>{loc}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Categories */}
      <View style={styles.sectionHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sparkles size={16} color={COLORS.cherry} />
          <Text style={styles.sectionTitle}>Occasions & Experiences</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillScroll}>
        {SERVICE_CATEGORIES.map((cat) => (
          <Pressable
            key={cat}
            onPress={() => navigateClient('explore', { category: cat })}
            style={styles.catCard}
          >
            <Text style={styles.catText}>{cat}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Featured Horizontal Carousel */}
      {featured.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={16} color="#1D4ED8" />
              <Text style={styles.sectionTitle}>Verified & Featured</Text>
            </View>
            <Pressable onPress={() => navigateClient('explore')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>

          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={featured}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
            renderItem={({ item }) => <ProviderCard provider={item} compact />}
          />
        </>
      )}

      {/* Nearby Companions */}
      <View style={styles.sectionHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Compass size={16} color={COLORS.cherry} />
          <Text style={styles.sectionTitle}>Companions in {selectedLocation}</Text>
        </View>
        <Pressable onPress={() => navigateClient('explore')}>
          <Text style={styles.seeAll}>Explore</Text>
        </Pressable>
      </View>

      <View style={styles.listCol}>
        {nearby.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No companions in {selectedLocation} right now</Text>
            <Pressable onPress={() => setSelectedLocation('All Kenya')} style={styles.resetBtn}>
              <Text style={styles.resetBtnText}>Show All Kenya</Text>
            </Pressable>
          </View>
        ) : (
          nearby.map((provider) => <ProviderCard key={provider.id} provider={provider} />)
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingBottom: 28, gap: 14 },
  hero: {
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: RADII.xl,
    padding: 18,
    gap: 10,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  heroKicker: { fontSize: 10, fontWeight: '800', color: '#FFC0D3', letterSpacing: 1.4 },
  heroGreeting: { fontSize: 20, fontWeight: '700', color: COLORS.white, marginTop: 2 },
  locBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  locBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.white },
  heroSub: { fontSize: 12, color: 'rgba(255,255,255,0.82)', lineHeight: 18 },
  searchTrigger: {
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    marginTop: 4,
  },
  searchTriggerText: { fontSize: 13, color: COLORS.muted },
  pillScroll: { paddingHorizontal: 16, gap: 8 },
  locChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADII.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  locChipActive: { backgroundColor: COLORS.cherry, borderColor: COLORS.cherry },
  locChipText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  seeAll: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  catCard: {
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  catText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  listCol: { paddingHorizontal: 16, gap: 14 },
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: { fontSize: 14, fontWeight: '600', color: COLORS.muted },
  resetBtn: {
    marginTop: 12,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.full,
  },
  resetBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
});
