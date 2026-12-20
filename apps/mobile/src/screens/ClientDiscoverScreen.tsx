import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Check,
  ChevronDown,
  Flame,
  LayoutGrid,
  List,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import {
  KENYA_CITIES,
  NAIROBI_NEIGHBORHOODS,
  SERVICE_CATEGORIES,
} from '../services/marketplaceData';
import { formatCurrency, isProviderPubliclyVisible } from '../utils/format';
import { C, IosSwitch, triggerSelectionHaptic } from '../components/CherryUI';
import { ProviderFeedSkeleton } from '../components/CherrySkeletons';
import { ProviderCard } from '../components/ProviderCard';
import { NearbySwipeDeck } from '../components/NearbySwipeDeck';
import { KenyaRadarMap } from '../components/KenyaRadarMap';

type ViewMode = 'swipe' | 'grid' | 'list' | 'map';
type SortKey = 'distance' | 'featured' | 'price-asc' | 'price-desc' | 'rating';

const MOBILE_DISCOVER_FILTERS_KEY = 'cherry_mobile_discover_filters_v1';

interface PersistedMobileFilters {
  viewMode?: ViewMode;
  maxPriceKes?: number;
  onlyAvailable?: boolean;
  onlyVerified?: boolean;
  minRating?: number;
  sortBy?: SortKey;
  quickFilter?: 'all' | 'online' | 'nearby' | 'verified';
  category?: string;
  search?: string;
}

function readPersistedMobileFilters(): PersistedMobileFilters {
  try {
    const raw = globalThis.localStorage?.getItem(MOBILE_DISCOVER_FILTERS_KEY);
    return raw ? (JSON.parse(raw) as PersistedMobileFilters) : {};
  } catch {
    return {};
  }
}

const SORT_LABELS: Record<SortKey, string> = {
  distance: 'Nearest first',
  featured: 'Sort: Featured',
  rating: 'Highest rated',
  'price-asc': 'Rate: Low to high',
  'price-desc': 'Rate: High to low',
};

export function ClientDiscoverScreen() {
  const {
    providers,
    providersLoaded,
    refreshAllFeeds,
    userAccount,
    currency,
    selectedLocation,
    setSelectedLocation,
    getProviderDistanceKm,
    exploreSearchQuery,
    setExploreSearchQuery,
    exploreCategoryFilter,
    setExploreCategoryFilter,
  } = useCherry();

  const initialFilters = useMemo(() => readPersistedMobileFilters(), []);
  const didHydrateRef = useRef(false);

  const [viewMode, setViewMode] = useState<ViewMode>(initialFilters.viewMode ?? 'grid');
  const [showFilters, setShowFilters] = useState(false);
  const [maxPriceKes, setMaxPriceKes] = useState<number>(initialFilters.maxPriceKes ?? 35000);
  const [onlyAvailable, setOnlyAvailable] = useState(Boolean(initialFilters.onlyAvailable));
  const [onlyVerified, setOnlyVerified] = useState(Boolean(initialFilters.onlyVerified));
  const [minRating, setMinRating] = useState<number>(initialFilters.minRating ?? 0);
  const [sortBy, setSortBy] = useState<SortKey>(initialFilters.sortBy ?? 'distance');
  const [quickFilter, setQuickFilter] = useState<'all' | 'online' | 'nearby' | 'verified'>(
    initialFilters.quickFilter ?? 'all'
  );
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [sortModalOpen, setSortModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (didHydrateRef.current) return;
    didHydrateRef.current = true;
    if (!exploreSearchQuery && initialFilters.search) {
      setExploreSearchQuery(initialFilters.search);
    }
    if (exploreCategoryFilter === 'All' && initialFilters.category && initialFilters.category !== 'All') {
      setExploreCategoryFilter(initialFilters.category);
    }
  }, [exploreSearchQuery, exploreCategoryFilter, initialFilters, setExploreSearchQuery, setExploreCategoryFilter]);

  useEffect(() => {
    try {
      const payload: PersistedMobileFilters = {
        viewMode,
        maxPriceKes,
        onlyAvailable,
        onlyVerified,
        minRating,
        sortBy,
        quickFilter,
        category: exploreCategoryFilter,
        search: exploreSearchQuery,
      };
      globalThis.localStorage?.setItem(MOBILE_DISCOVER_FILTERS_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [viewMode, maxPriceKes, onlyAvailable, onlyVerified, minRating, sortBy, quickFilter, exploreCategoryFilter, exploreSearchQuery]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAllFeeds();
    } finally {
      setRefreshing(false);
    }
  };

  const blockedIds = userAccount?.blockedIds ?? [];
  const listedProviders = useMemo(
    () => providers.filter((provider) => isProviderPubliclyVisible(provider)),
    [providers]
  );

  const filteredProviders = useMemo(() => {
    const q = exploreSearchQuery.trim().toLowerCase();
    const list = listedProviders.filter((p) => {
      if (blockedIds.includes(p.id)) return false;
      if (selectedLocation !== 'All Nairobi' && selectedLocation !== 'All Kenya') {
        const selected = selectedLocation.toLowerCase();
        if (
          !p.neighborhood.toLowerCase().includes(selected) &&
          !p.city.toLowerCase().includes(selected) &&
          !p.serviceAreas.some((area) => area.toLowerCase().includes(selected))
        ) {
          return false;
        }
      }
      if (exploreCategoryFilter !== 'All' && !p.categories.includes(exploreCategoryFilter)) {
        return false;
      }
      if (p.startingPriceKes > maxPriceKes) return false;
      if (onlyAvailable && !p.isOnline) return false;
      if (onlyVerified && p.verificationStatus !== 'verified') return false;
      if (quickFilter === 'online' && !p.isOnline) return false;
      if (quickFilter === 'verified' && p.verificationStatus !== 'verified') return false;
      if (quickFilter === 'nearby' && getProviderDistanceKm(p) > 25) return false;
      if (p.rating < minRating) return false;
      if (q) {
        const haystack = [
          p.displayName,
          p.neighborhood,
          p.city,
          p.headline,
          p.shortBio,
          ...p.languages,
          ...p.categories,
          ...p.services.map((s) => s.title),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.startingPriceKes - b.startingPriceKes;
      if (sortBy === 'price-desc') return b.startingPriceKes - a.startingPriceKes;
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'distance') return getProviderDistanceKm(a) - getProviderDistanceKm(b);
      return Number(b.isFeatured) - Number(a.isFeatured) || b.rating - a.rating;
    });
  }, [
    listedProviders,
    selectedLocation,
    blockedIds,
    exploreSearchQuery,
    exploreCategoryFilter,
    maxPriceKes,
    onlyAvailable,
    onlyVerified,
    quickFilter,
    minRating,
    sortBy,
    getProviderDistanceKm,
  ]);

  const activeFilterCount =
    (selectedLocation !== 'All Nairobi' && selectedLocation !== 'All Kenya' ? 1 : 0) +
    (exploreCategoryFilter !== 'All' ? 1 : 0) +
    (maxPriceKes < 35000 ? 1 : 0) +
    (onlyAvailable ? 1 : 0) +
    (onlyVerified ? 1 : 0) +
    (minRating > 0 ? 1 : 0);

  const availableNowCount = useMemo(
    () => listedProviders.filter((p) => p.isOnline && !blockedIds.includes(p.id)).length,
    [listedProviders, blockedIds]
  );

  const resetFilters = () => {
    setExploreSearchQuery('');
    setExploreCategoryFilter('All');
    setSelectedLocation('All Kenya');
    setMaxPriceKes(35000);
    setOnlyAvailable(false);
    setOnlyVerified(false);
    setMinRating(0);
    setSortBy('distance');
    setQuickFilter('all');
    try {
      globalThis.localStorage?.removeItem(MOBILE_DISCOVER_FILTERS_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handleRefresh()}
          tintColor={C.roseButton}
        />
      }
    >
      {/* Page Heading & iOS Segmented View Switcher */}
      <View style={styles.headerBlock}>
        <Text style={styles.eyebrow}>{selectedLocation.toUpperCase()} · LIVE DISCOVERY</Text>
        <Text style={styles.title}>Nearby</Text>
        <Text style={styles.subtitle}>
          Showing {filteredProviders.length} of {listedProviders.length} curated adult profiles
        </Text>

        <View style={styles.segmentedTrack}>
          {[
            { id: 'swipe' as const, label: 'Swipe', Icon: Flame },
            { id: 'grid' as const, label: 'Grid', Icon: LayoutGrid },
            { id: 'list' as const, label: 'List', Icon: List },
            { id: 'map' as const, label: 'Map', Icon: MapIcon },
          ].map((tab) => {
            const active = viewMode === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  setViewMode(tab.id);
                }}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              >
                <tab.Icon size={14} color={active ? '#FFFFFF' : '#6B5362'} />
                <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Search & Primary Filter Card */}
      <View style={styles.toolbarCard}>
        <View style={styles.searchBar}>
          <Search size={16} color="#6B5362" />
          <TextInput
            value={exploreSearchQuery}
            onChangeText={setExploreSearchQuery}
            placeholder="Search name, Westlands, language, or occasion..."
            placeholderTextColor="#9A8B91"
            style={styles.searchInput}
          />
          {exploreSearchQuery.length > 0 && (
            <Pressable onPress={() => setExploreSearchQuery('')} hitSlop={8}>
              <X size={15} color={C.muted} />
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {[
            { id: 'all' as const, label: 'All' },
            {
              id: 'online' as const,
              label: availableNowCount > 0 ? `Available now (${availableNowCount})` : 'Available now',
              isOnlineChip: true,
            },
            { id: 'nearby' as const, label: 'Nearby' },
            { id: 'verified' as const, label: 'Verified' },
          ].map((f) => {
            const active = quickFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  triggerSelectionHaptic();
                  setQuickFilter(f.id);
                  if (f.id === 'nearby') setSortBy('distance');
                }}
                style={[
                  styles.quickChip,
                  f.isOnlineChip && !active && styles.quickChipOnlineIdle,
                  active && (f.isOnlineChip ? styles.quickChipOnlineActive : styles.quickChipActive),
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {f.isOnlineChip && (
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: active ? '#FFFFFF' : '#10B981',
                      }}
                    />
                  )}
                  <Text
                    style={[
                      styles.quickChipText,
                      f.isOnlineChip && !active && { color: '#065F46' },
                      active && styles.quickChipTextActive,
                    ]}
                  >
                    {f.label}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.dropdownRow}>
          <Pressable onPress={() => setLocModalOpen(true)} style={styles.selectPill}>
            <Text style={styles.selectPillText} numberOfLines={1}>
              {selectedLocation}
            </Text>
            <ChevronDown size={14} color={C.muted} />
          </Pressable>

          <Pressable onPress={() => setSortModalOpen(true)} style={styles.selectPill}>
            <Text style={styles.selectPillText} numberOfLines={1}>
              {SORT_LABELS[sortBy]}
            </Text>
            <ChevronDown size={14} color={C.muted} />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setShowFilters((v) => !v);
            }}
            style={[
              styles.filterToggleBtn,
              (showFilters || activeFilterCount > 0) && styles.filterToggleBtnActive,
            ]}
          >
            <SlidersHorizontal
              size={14}
              color={showFilters || activeFilterCount > 0 ? C.roseDark : C.inkDark}
            />
            <Text
              style={[
                styles.filterToggleText,
                (showFilters || activeFilterCount > 0) && { color: C.roseDark },
              ]}
            >
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Text>
          </Pressable>
        </View>

        {/* Category horizontal tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {['All', ...SERVICE_CATEGORIES].map((cat) => {
            const active = exploreCategoryFilter === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => {
                  triggerSelectionHaptic();
                  setExploreCategoryFilter(cat);
                }}
                style={[styles.catTab, active && styles.catTabActive]}
              >
                <Text style={[styles.catTabText, active && styles.catTabTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {showFilters && (
          <View style={styles.expandedFilters}>
            <View>
              <View style={styles.filterHeaderRow}>
                <Text style={styles.filterLabel}>Max starting rate</Text>
                <Text style={styles.filterRateValue}>{formatCurrency(maxPriceKes, currency)}/hr</Text>
              </View>
              <View style={styles.rateChipsRow}>
                {[10000, 15000, 20000, 28000, 35000].map((v) => {
                  const active = maxPriceKes === v;
                  return (
                    <Pressable
                      key={v}
                      onPress={() => setMaxPriceKes(v)}
                      style={[styles.rateChip, active && styles.rateChipActive]}
                    >
                      <Text style={[styles.rateChipText, active && styles.rateChipTextActive]}>
                        {v === 35000 ? 'Any' : formatCurrency(v, currency)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View>
              <Text style={[styles.filterLabel, { marginBottom: 6 }]}>Minimum rating</Text>
              <View style={styles.rateChipsRow}>
                {[0, 4.8, 4.9, 4.95].map((r) => {
                  const active = minRating === r;
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setMinRating(r)}
                      style={[styles.rateChip, active && styles.rateChipActive]}
                    >
                      <Text style={[styles.rateChipText, active && styles.rateChipTextActive]}>
                        {r === 0 ? 'Any' : `${r}+`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Available online today</Text>
              <IosSwitch value={onlyAvailable} onValueChange={setOnlyAvailable} activeColor="#F42E85" />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Verified companions only</Text>
              <IosSwitch value={onlyVerified} onValueChange={setOnlyVerified} activeColor="#F42E85" />
            </View>

            <Pressable onPress={resetFilters} style={styles.resetFilterBtn}>
              <RotateCcw size={13} color={C.muted} />
              <Text style={styles.resetFilterText}>Reset filters</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Main Results */}
      {!providersLoaded && listedProviders.length === 0 ? (
        <ProviderFeedSkeleton
          layout={viewMode === 'list' ? 'list' : 'grid'}
          count={viewMode === 'list' ? 3 : 4}
        />
      ) : filteredProviders.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>
            {listedProviders.length === 0 ? 'No profiles yet' : 'No matching profiles'}
          </Text>
          <Text style={styles.emptySub}>
            {listedProviders.length === 0
              ? 'Real profiles appear here after companions add their own services.'
              : 'Try another city, widening your rate range, or clearing your search query.'}
          </Text>
          {listedProviders.length > 0 && (
            <Pressable onPress={resetFilters} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>Clear all filters</Text>
            </Pressable>
          )}
        </View>
      ) : viewMode === 'swipe' ? (
        <NearbySwipeDeck candidates={filteredProviders} />
      ) : viewMode === 'map' ? (
        <KenyaRadarMap providers={filteredProviders} />
      ) : viewMode === 'list' ? (
        <View style={{ gap: 14 }}>
          {filteredProviders.map((provider) => (
            <ProviderCard key={provider.id} provider={provider} />
          ))}
        </View>
      ) : (
        <View style={styles.gridTwoCol}>
          {filteredProviders.map((provider) => (
            <View key={provider.id} style={styles.gridItem}>
              <ProviderCard provider={provider} compact />
            </View>
          ))}
        </View>
      )}

      {/* Location Picker Modal */}
      <Modal
        visible={locModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLocModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setLocModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Filter by Location</Text>
              <Pressable onPress={() => setLocModalOpen(false)} style={styles.closeBtn}>
                <X size={18} color={C.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false}>
              <Pressable
                onPress={() => {
                  setSelectedLocation('All Kenya');
                  setLocModalOpen(false);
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
              <Text style={styles.groupTitle}>NAIROBI</Text>
              {NAIROBI_NEIGHBORHOODS.map((n) => (
                <Pressable
                  key={n}
                  onPress={() => {
                    setSelectedLocation(n);
                    setLocModalOpen(false);
                  }}
                  style={[styles.locOption, selectedLocation === n && styles.locOptionActive]}
                >
                  <Text style={[styles.locOptionText, selectedLocation === n && styles.locOptionTextActive]}>
                    {n}
                  </Text>
                  {selectedLocation === n && <Check size={16} color={C.roseButton} />}
                </Pressable>
              ))}
              <Text style={styles.groupTitle}>ACROSS KENYA</Text>
              {KENYA_CITIES.map((city) => (
                <Pressable
                  key={city}
                  onPress={() => {
                    setSelectedLocation(city);
                    setLocModalOpen(false);
                  }}
                  style={[styles.locOption, selectedLocation === city && styles.locOptionActive]}
                >
                  <Text style={[styles.locOptionText, selectedLocation === city && styles.locOptionTextActive]}>
                    {city}
                  </Text>
                  {selectedLocation === city && <Check size={16} color={C.roseButton} />}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Sort Picker Modal */}
      <Modal
        visible={sortModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSortModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSortModalOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Sort Companions</Text>
              <Pressable onPress={() => setSortModalOpen(false)} style={styles.closeBtn}>
                <X size={18} color={C.ink} />
              </Pressable>
            </View>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => {
              const active = sortBy === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    setSortBy(key);
                    setSortModalOpen(false);
                  }}
                  style={[styles.locOption, active && styles.locOptionActive]}
                >
                  <Text style={[styles.locOptionText, active && styles.locOptionTextActive]}>
                    {SORT_LABELS[key]}
                  </Text>
                  {active && <Check size={16} color={C.roseButton} />}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 14 },
  headerBlock: { gap: 4 },
  eyebrow: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.8, color: '#9F3154' },
  title: { fontSize: 28, fontWeight: '700', color: C.ink, letterSpacing: -0.6 },
  subtitle: { fontSize: 13, color: C.muted },
  segmentedTrack: {
    marginTop: 8,
    flexDirection: 'row',
    backgroundColor: '#F3EAEE',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  segmentBtnActive: {
    backgroundColor: C.ink,
  },
  segmentLabel: { fontSize: 12, fontWeight: '600', color: '#6B5362' },
  segmentLabelActive: { color: '#FFFFFF' },
  toolbarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#EDE3E7',
    padding: 13,
    gap: 11,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEE6E9',
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
  },
  searchInput: { flex: 1, fontSize: 13.5, color: C.ink },
  chipRow: { gap: 7, paddingVertical: 2 },
  quickChip: {
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 99,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipActive: { backgroundColor: C.ink },
  quickChipOnlineIdle: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  quickChipOnlineActive: { backgroundColor: '#059669' },
  quickChipText: { fontSize: 12, fontWeight: '600', color: '#5F4A52' },
  quickChipTextActive: { color: '#FFFFFF' },
  dropdownRow: { flexDirection: 'row', gap: 7 },
  selectPill: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    backgroundColor: '#FFFFFF',
  },
  selectPillText: { fontSize: 12, fontWeight: '600', color: C.inkDark, flexShrink: 1 },
  filterToggleBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
  },
  filterToggleBtnActive: {
    borderColor: C.roseBright,
    backgroundColor: '#FCE7EF',
  },
  filterToggleText: { fontSize: 12, fontWeight: '600', color: C.inkDark },
  catTab: {
    height: 33,
    paddingHorizontal: 12,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTabActive: { backgroundColor: '#FCE7EF' },
  catTabText: { fontSize: 12, fontWeight: '500', color: '#6B5362' },
  catTabTextActive: { color: C.roseDark, fontWeight: '700' },
  expandedFilters: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 12,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  filterLabel: { fontSize: 12, fontWeight: '600', color: C.inkDark },
  filterRateValue: { fontSize: 12, fontWeight: '700', color: C.roseDark },
  rateChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rateChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
  },
  rateChipActive: { borderColor: C.roseBright, backgroundColor: '#FCE7EF' },
  rateChipText: { fontSize: 11.5, fontWeight: '600', color: '#6B5362' },
  rateChipTextActive: { color: C.roseDark },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: { fontSize: 13.5, color: C.inkDark, fontWeight: '500' },
  resetFilterBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  resetFilterText: { fontSize: 12, fontWeight: '600', color: '#6B5362' },
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  gridItem: { width: '48.4%' },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: C.inkDark },
  emptySub: { fontSize: 13, color: '#6B5362', textAlign: 'center', lineHeight: 19 },
  clearBtn: {
    marginTop: 6,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 99,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(37,19,31,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    paddingBottom: 28,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.inkDark },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#9F3154',
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  locOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  locOptionActive: { backgroundColor: '#FCE7EF' },
  locOptionText: { fontSize: 14.5, fontWeight: '500', color: C.inkDark },
  locOptionTextActive: { color: C.roseDark, fontWeight: '700' },
});
