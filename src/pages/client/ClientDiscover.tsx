import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  Flame,
  LayoutGrid,
  List,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { KENYA_CITIES, NAIROBI_NEIGHBORHOODS, SERVICE_CATEGORIES } from '../../services/marketplaceData';
import { ProviderCard } from '../../components/ProviderCard';
import { ProviderFeedSkeleton } from '../../components/CherrySkeletons';
import { NairobiMap } from '../../components/NairobiMap';
import { NearbySwipeDeck } from '../../components/NearbySwipeDeck';
import { formatCurrency, isProviderPubliclyVisible } from '../../utils/format';

const DISCOVER_FILTERS_KEY = 'cherry_discover_filters_v1';

interface PersistedDiscoverFilters {
  viewMode?: 'swipe' | 'grid' | 'list' | 'map';
  maxPriceKes?: number;
  onlyAvailable?: boolean;
  onlyVerified?: boolean;
  minRating?: number;
  sortBy?: 'distance' | 'featured' | 'price-asc' | 'price-desc' | 'rating';
  quickFilter?: 'all' | 'online' | 'nearby' | 'verified';
  category?: string;
  search?: string;
}

function readPersistedFilters(): PersistedDiscoverFilters {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DISCOVER_FILTERS_KEY);
    return raw ? (JSON.parse(raw) as PersistedDiscoverFilters) : {};
  } catch {
    return {};
  }
}

export function ClientDiscover() {
  const {
    providers,
    providersLoaded,
    userAccount,
    currency,
    selectedLocation,
    setSelectedLocation,
    getProviderDistanceKm,
    exploreSearchQuery,
    setExploreSearchQuery,
    exploreCategoryFilter,
    setExploreCategoryFilter,
    toggleSaveProvider,
    viewProviderProfile,
    openBookingModal,
    startOrOpenConversation,
  } = useCherry();

  const initialFilters = useMemo(() => readPersistedFilters(), []);
  const didHydrateSearchRef = useRef(false);

  const [viewMode, setViewMode] = useState<'swipe' | 'grid' | 'list' | 'map'>(
    initialFilters.viewMode ?? 'grid'
  );
  const [showFilters, setShowFilters] = useState(false);
  const [maxPriceKes, setMaxPriceKes] = useState<number>(initialFilters.maxPriceKes ?? 35000);
  const [onlyAvailable, setOnlyAvailable] = useState(Boolean(initialFilters.onlyAvailable));
  const [onlyVerified, setOnlyVerified] = useState(Boolean(initialFilters.onlyVerified));
  const [minRating, setMinRating] = useState<number>(initialFilters.minRating ?? 0);
  const [sortBy, setSortBy] = useState<'distance' | 'featured' | 'price-asc' | 'price-desc' | 'rating'>(
    initialFilters.sortBy ?? 'distance'
  );
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(null);
  const [quickFilter, setQuickFilter] = useState<'all' | 'online' | 'nearby' | 'verified'>(
    initialFilters.quickFilter ?? 'all'
  );

  useEffect(() => {
    if (didHydrateSearchRef.current) return;
    didHydrateSearchRef.current = true;
    if (!exploreSearchQuery && initialFilters.search) {
      setExploreSearchQuery(initialFilters.search);
    }
    if (exploreCategoryFilter === 'All' && initialFilters.category && initialFilters.category !== 'All') {
      setExploreCategoryFilter(initialFilters.category);
    }
  }, [exploreSearchQuery, exploreCategoryFilter, initialFilters, setExploreSearchQuery, setExploreCategoryFilter]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const payload: PersistedDiscoverFilters = {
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
      window.localStorage.setItem(DISCOVER_FILTERS_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [viewMode, maxPriceKes, onlyAvailable, onlyVerified, minRating, sortBy, quickFilter, exploreCategoryFilter, exploreSearchQuery]);

  const blockedIds = userAccount?.blockedIds ?? [];
  const savedIds = userAccount?.savedProviderIds ?? [];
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
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(DISCOVER_FILTERS_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Page heading & iOS view mode switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#9F3154]">
            {selectedLocation} · Live discovery
          </p>
          <h1 className="font-display text-[28px] sm:text-4xl font-semibold text-[#351923] tracking-[-0.035em] mt-0.5">
            Nearby
          </h1>
          <p className="text-sm text-[#7D6976] mt-0.5 tabular-nums">
            Showing {filteredProviders.length} of {listedProviders.length} curated adult profiles
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3EAEE] border border-[#E8DCE1] rounded-[16px] self-start sm:self-auto overflow-x-auto max-w-full shadow-2xs">
          {[
            { id: 'swipe' as const, label: 'Swipe', icon: Flame },
            { id: 'grid' as const, label: 'Grid', icon: LayoutGrid },
            { id: 'list' as const, label: 'List', icon: List },
            { id: 'map' as const, label: 'Map', icon: MapIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`relative h-9 px-3.5 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active ? 'text-white' : 'text-[#6B5362] hover:text-[#351923]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="discoverViewTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[12px] bg-[#351923] shadow-sm"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Primary Filter Toolbar */}
      <div className="bg-white/90 backdrop-blur-xl border border-[#EDE3E7] rounded-[22px] p-3.5 sm:p-4 space-y-3 sm:space-y-4 shadow-[0_8px_26px_-14px_rgba(53,25,35,0.1)]">
          <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1 min-w-0 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B5362] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={exploreSearchQuery}
                onChange={(e) => setExploreSearchQuery(e.target.value)}
                placeholder="Search name, Westlands, language, or occasion..."
                className="w-full h-11 pl-10 pr-4 rounded-2xl border border-[#EEE6E9] bg-white text-sm text-[#351923] placeholder:text-[#9A8B91] shadow-[0_2px_10px_rgba(53,25,35,0.04)] focus:border-[#C13F69] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
              {[
                { id: 'all' as const, label: 'All' },
                {
                  id: 'online' as const,
                  label: availableNowCount > 0 ? `Available now (${availableNowCount})` : 'Available now',
                  isOnlineChip: true,
                },
                { id: 'nearby' as const, label: 'Nearby' },
                { id: 'verified' as const, label: 'Verified' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => {
                    setQuickFilter(filter.id);
                    if (filter.id === 'nearby') setSortBy('distance');
                  }}
                  className={`h-9 px-4 rounded-full text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                    quickFilter === filter.id
                      ? filter.isOnlineChip
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-[#351923] text-white shadow-sm'
                      : filter.isOnlineChip
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-white sm:bg-[#F7E9ED]/70 text-[#5F4A52] hover:bg-[#F7E9ED]'
                  }`}
                >
                  {filter.isOnlineChip && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        quickFilter === filter.id ? 'bg-white animate-pulse' : 'bg-emerald-500 animate-pulse'
                      }`}
                    />
                  )}
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              aria-label="Filter by location in Kenya"
              className="h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none flex-1 sm:flex-none"
            >
              <option value="All Kenya">All Kenya</option>
              <optgroup label="Nairobi">
              {NAIROBI_NEIGHBORHOODS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
              </optgroup>
              <optgroup label="Across Kenya">
                {KENYA_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </optgroup>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort companions"
              className="h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none flex-1 sm:flex-none"
            >
              <option value="distance">Nearest first</option>
              <option value="featured">Sort: Featured</option>
              <option value="rating">Highest rated</option>
              <option value="price-asc">Rate: Low to high</option>
              <option value="price-desc">Rate: High to low</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`h-11 px-4 rounded-xl border text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                showFilters || activeFilterCount > 0
                  ? 'border-[#F42E85] bg-[#FCE7EF]/50 text-[#D91F55]'
                  : 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#FF8DB7]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>

        {/* Category horizontal tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {['All', ...SERVICE_CATEGORIES].map((cat) => {
            const active = exploreCategoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setExploreCategoryFilter(cat)}
                className={`h-9 px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#FCE7EF] text-[#D91F55] font-semibold'
                    : 'text-[#6B5362] hover:bg-[#FFF8FB] hover:text-[#25131F]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Expandable fine-grain filters */}
        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-4 border-t border-[#EFE0E7] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-end">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-medium text-[#25131F]">Max starting rate</span>
                    <span className="font-semibold text-[#D91F55] tabular-nums">
                      {formatCurrency(maxPriceKes, currency)}/hr
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8000}
                    max={35000}
                    step={500}
                    value={maxPriceKes}
                    onChange={(e) => setMaxPriceKes(Number(e.target.value))}
                    className="w-full accent-[#F42E85]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#25131F] mb-2">
                    Minimum rating
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[0, 4.8, 4.9, 4.95].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setMinRating(r)}
                        className={`flex-1 h-9 rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                          minRating === r
                            ? 'border-[#F42E85] bg-[#FCE7EF]/60 text-[#D91F55]'
                            : 'border-[#EFE0E7] text-[#6B5362] hover:text-[#25131F]'
                        }`}
                      >
                        {r === 0 ? 'Any' : `${r}+`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <label className="inline-flex items-center gap-2.5 text-sm text-[#25131F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyAvailable}
                      onChange={(e) => setOnlyAvailable(e.target.checked)}
                      className="h-4 w-4 accent-[#F42E85]"
                    />
                    <span>Available online today</span>
                  </label>
                  <label className="inline-flex items-center gap-2.5 text-sm text-[#25131F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyVerified}
                      onChange={(e) => setOnlyVerified(e.target.checked)}
                      className="h-4 w-4 accent-[#F42E85]"
                    />
                    <span>Verified companions only</span>
                  </label>
                </div>

                <div className="flex justify-start lg:justify-end">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="h-10 px-4 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#6B5362] hover:text-[#25131F] inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset filters
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Results View */}
      <AnimatePresence mode="wait">
        <motion.div
          key={!providersLoaded && listedProviders.length === 0 ? 'loading' : filteredProviders.length === 0 ? 'empty' : viewMode}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
        >
          {!providersLoaded && listedProviders.length === 0 ? (
            <ProviderFeedSkeleton
              layout={viewMode === 'list' ? 'list' : 'grid'}
              count={viewMode === 'list' ? 4 : 8}
            />
          ) : filteredProviders.length === 0 ? (
            <div className="bg-white border border-[#EFE0E7] rounded-[24px] p-12 text-center space-y-3">
              <p className="font-display text-2xl font-semibold text-[#25131F]">
                {listedProviders.length === 0 ? 'No profiles yet' : 'No matching profiles'}
              </p>
              <p className="text-sm text-[#6B5362] max-w-md mx-auto">
                {listedProviders.length === 0
                  ? 'Real profiles appear here after companions add their own services. Sample profiles are not shown.'
                  : 'Try another city, widening your rate range, or clearing your search query.'}
              </p>
              {listedProviders.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 h-11 px-5 rounded-full bg-[#C13F69] text-white text-sm font-semibold hover:bg-[#9F3154]"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : viewMode === 'swipe' ? (
            <NearbySwipeDeck
              providers={filteredProviders}
              onViewProfile={viewProviderProfile}
              onMessage={(id) => {
                void startOrOpenConversation(id);
              }}
              onBookNow={openBookingModal}
            />
          ) : viewMode === 'map' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-8">
                <NairobiMap
                  providers={filteredProviders}
                  selectedProviderId={mapSelectedId ?? filteredProviders[0]?.id}
                  onSelectProvider={(id) => setMapSelectedId(id || null)}
                  onViewProfile={viewProviderProfile}
                  onBookNow={openBookingModal}
                  heightClass="h-[460px] lg:h-[600px]"
                />
              </div>
              <div className="lg:col-span-4 space-y-3 lg:max-h-[600px] lg:overflow-y-auto pr-1">
                {filteredProviders.map((p) => {
                  const selected = (mapSelectedId ?? filteredProviders[0]?.id) === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setMapSelectedId(p.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all ${
                        selected
                          ? 'bg-[#FFF8FB] border-[#F42E85]'
                          : 'bg-white border-[#EFE0E7] hover:border-[#FF8DB7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-lg font-semibold text-[#25131F]">
                            {p.displayName}, {p.age}
                            {p.verificationStatus === 'verified' && <BadgeCheck className="ml-1 inline h-4 w-4 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}
                          </p>
                          <p className="text-xs text-[#6B5362]">
                            {p.neighborhood} · ~{getProviderDistanceKm(p)} km · {p.rating.toFixed(2)}★
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-[#25131F] tabular-nums">
                          {formatCurrency(p.startingPriceKes, currency)}/hr
                        </span>
                      </div>
                      <p className="text-xs text-[#6B5362] mt-2 line-clamp-2">{p.shortBio}</p>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        {p.isOnline ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Available now
                          </span>
                        ) : (
                          <span className="text-[#6B5362]">{p.availabilityLabel}</span>
                        )}
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            viewProviderProfile(p.id);
                          }}
                          className="font-semibold text-[#D91F55] hover:underline"
                        >
                          Open profile →
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-4">
              {filteredProviders.map((provider) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  layout="list"
                  isSaved={savedIds.includes(provider.id)}
                  onToggleSave={(id) => void toggleSaveProvider(id)}
                  onViewProfile={viewProviderProfile}
                  onMessage={(id) => void startOrOpenConversation(id)}
                  onBookNow={openBookingModal}
                />
              ))}
            </div>
          ) : (
            <div data-cherry-explore-grid="" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-4">
              {filteredProviders.map((provider) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  layout="grid"
                  isSaved={savedIds.includes(provider.id)}
                  onToggleSave={(id) => void toggleSaveProvider(id)}
                  onViewProfile={viewProviderProfile}
                  onMessage={(id) => void startOrOpenConversation(id)}
                  onBookNow={openBookingModal}
                />
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
