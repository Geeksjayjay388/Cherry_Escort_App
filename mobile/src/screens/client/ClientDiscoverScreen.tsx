import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Compass, Layers, Map, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { KENYA_LOCATIONS, SERVICE_CATEGORIES } from '../../services/marketplaceData';
import { useCherry } from '../../context/useCherry';
import { ProviderCard } from '../../components/ProviderCard';
import { NearbySwipeDeck } from '../../components/NearbySwipeDeck';
import { KenyaRadarMap } from '../../components/KenyaRadarMap';

export function ClientDiscoverScreen() {
  const {
    providers,
    exploreSearchQuery,
    setExploreSearchQuery,
    exploreCategoryFilter,
    setExploreCategoryFilter,
    selectedLocation,
    setSelectedLocation,
    getProviderDistanceKm,
  } = useCherry();

  const [viewMode, setViewMode] = useState<'grid' | 'swipe' | 'map'>('grid');
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = exploreSearchQuery.trim().toLowerCase();
    return providers
      .filter((p) => p.accountStatus === 'active')
      .filter((p) => {
        if (onlineOnly && !p.isOnline) return false;
        if (verifiedOnly && p.verificationStatus !== 'verified') return false;
        if (
          selectedLocation !== 'All Kenya' &&
          !p.neighborhood.toLowerCase().includes(selectedLocation.toLowerCase()) &&
          !p.city.toLowerCase().includes(selectedLocation.toLowerCase())
        ) {
          return false;
        }
        if (
          exploreCategoryFilter !== 'All' &&
          !p.categories.some((c) => c.toLowerCase() === exploreCategoryFilter.toLowerCase()) &&
          !p.services.some((s) => s.category.toLowerCase() === exploreCategoryFilter.toLowerCase())
        ) {
          return false;
        }
        if (q) {
          const hay = `${p.displayName} ${p.neighborhood} ${p.city} ${p.headline} ${p.shortBio}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getProviderDistanceKm(a) - getProviderDistanceKm(b));
  }, [
    providers,
    onlineOnly,
    verifiedOnly,
    selectedLocation,
    exploreCategoryFilter,
    exploreSearchQuery,
    getProviderDistanceKm,
  ]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Search Box */}
      <View style={styles.searchBar}>
        <Search size={16} color={COLORS.muted} />
        <TextInput
          value={exploreSearchQuery}
          onChangeText={setExploreSearchQuery}
          placeholder="Search name, neighborhood, or service..."
          placeholderTextColor={COLORS.mutedSoft}
          style={styles.searchInput}
        />
        {Boolean(exploreSearchQuery) && (
          <Pressable onPress={() => setExploreSearchQuery('')}>
            <X size={16} color={COLORS.muted} />
          </Pressable>
        )}
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeRow}>
        <Pressable
          onPress={() => setViewMode('grid')}
          style={[styles.modeBtn, viewMode === 'grid' && styles.modeBtnActive]}
        >
          <Compass size={14} color={viewMode === 'grid' ? COLORS.white : COLORS.ink} />
          <Text style={[styles.modeText, viewMode === 'grid' && { color: COLORS.white }]}>Browse</Text>
        </Pressable>
        <Pressable
          onPress={() => setViewMode('swipe')}
          style={[styles.modeBtn, viewMode === 'swipe' && styles.modeBtnActive]}
        >
          <Layers size={14} color={viewMode === 'swipe' ? COLORS.white : COLORS.ink} />
          <Text style={[styles.modeText, viewMode === 'swipe' && { color: COLORS.white }]}>Swipe</Text>
        </Pressable>
        <Pressable
          onPress={() => setViewMode('map')}
          style={[styles.modeBtn, viewMode === 'map' && styles.modeBtnActive]}
        >
          <Map size={14} color={viewMode === 'map' ? COLORS.white : COLORS.ink} />
          <Text style={[styles.modeText, viewMode === 'map' && { color: COLORS.white }]}>Nearby Map</Text>
        </Pressable>
      </View>

      {/* Quick Toggles */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        <Pressable
          onPress={() => setOnlineOnly((v) => !v)}
          style={[styles.filterChip, onlineOnly && styles.filterChipActive]}
        >
          <Text style={[styles.filterText, onlineOnly && { color: COLORS.white }]}>Online Now</Text>
        </Pressable>
        <Pressable
          onPress={() => setVerifiedOnly((v) => !v)}
          style={[styles.filterChip, verifiedOnly && styles.filterChipActive]}
        >
          <Text style={[styles.filterText, verifiedOnly && { color: COLORS.white }]}>Verified Only</Text>
        </Pressable>
        {['All', ...SERVICE_CATEGORIES].map((cat) => {
          const active = exploreCategoryFilter === cat;
          return (
            <Pressable
              key={cat}
              onPress={() => setExploreCategoryFilter(cat)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && { color: COLORS.white }]}>{cat}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        {['All Kenya', ...KENYA_LOCATIONS].map((loc) => {
          const active = selectedLocation === loc;
          return (
            <Pressable
              key={loc}
              onPress={() => setSelectedLocation(loc)}
              style={[styles.locChip, active && styles.locChipActive]}
            >
              <Text style={[styles.locText, active && { color: COLORS.cherryDark, fontWeight: '700' }]}>
                {loc}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ paddingHorizontal: 16 }}>
        <Text style={styles.countText}>
          {filtered.length} companion{filtered.length === 1 ? '' : 's'} matched
        </Text>
      </View>

      {viewMode === 'swipe' ? (
        <View style={{ paddingHorizontal: 16 }}>
          <NearbySwipeDeck providers={filtered} />
        </View>
      ) : viewMode === 'map' ? (
        <View style={{ paddingHorizontal: 16 }}>
          <KenyaRadarMap providers={filtered} />
        </View>
      ) : (
        <View style={styles.listCol}>
          {filtered.map((provider) => (
            <ProviderCard key={provider.id} provider={provider} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingTop: 10, paddingBottom: 30, gap: 12 },
  searchBar: {
    marginHorizontal: 16,
    height: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.ink },
  modeRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    height: 40,
    borderRadius: RADII.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeBtnActive: { backgroundColor: COLORS.cherry, borderColor: COLORS.cherry },
  modeText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  chipScroll: { paddingHorizontal: 16, gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  filterText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  locChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgSoft,
  },
  locChipActive: {
    backgroundColor: COLORS.cherrySoft,
    borderWidth: 1,
    borderColor: COLORS.cherry,
  },
  locText: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  countText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  listCol: { paddingHorizontal: 16, gap: 14 },
});
