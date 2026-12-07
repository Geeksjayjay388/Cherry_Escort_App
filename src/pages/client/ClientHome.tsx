import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  ASSET_IMAGES,
  MIAMI_NEIGHBORHOODS,
  SERVICE_CATEGORIES,
} from '../../services/seedData';
import { ProviderCard } from '../../components/ProviderCard';
import { MiamiMap } from '../../components/MiamiMap';
import { SafeImage } from '../../components/SafeImage';
import {
  BOOKING_STATUS_META,
  formatDate,
  formatTime12h,
  getPrimaryPhoto,
} from '../../utils/format';

export function ClientHome() {
  const {
    state,
    activeClient,
    setSelectedLocation,
    navigateClient,
    toggleSaveProvider,
    viewProviderProfile,
    openBookingModal,
  } = useCherry();

  const [searchInput, setSearchInput] = useState('');

  const visibleProviders = useMemo(() => {
    return state.providers.filter((p) => {
      if (p.accountStatus !== 'active') return false;
      if (activeClient.blockedIds.includes(p.id)) return false;
      if (state.selectedLocation !== 'All Miami') {
        return (
          p.neighborhood === state.selectedLocation ||
          p.serviceAreas.includes(state.selectedLocation)
        );
      }
      return true;
    });
  }, [state.providers, state.selectedLocation, activeClient.blockedIds]);

  const featuredProviders = useMemo(
    () => visibleProviders.filter((p) => p.isFeatured),
    [visibleProviders]
  );

  const availableNow = useMemo(
    () => visibleProviders.filter((p) => p.isOnline),
    [visibleProviders]
  );

  const recentlyViewed = useMemo(
    () =>
      activeClient.recentlyViewedIds
        .map((id) => state.providers.find((p) => p.id === id && p.accountStatus === 'active'))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [activeClient.recentlyViewedIds, state.providers]
  );

  const activeBookings = useMemo(
    () =>
      state.bookings.filter(
        (b) =>
          b.clientId === activeClient.id &&
          ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
    [state.bookings, activeClient.id]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateClient('explore', { search: searchInput, category: 'All' });
  };

  const firstName = activeClient.displayName.split(' ')[0];

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div className="space-y-10">
      {/* Hero Banner & Search Bar */}
      <section className="relative rounded-3xl overflow-hidden bg-[#25131F] text-white border border-[#EFE0E7]">
        <div className="absolute inset-0">
          <SafeImage
            src={ASSET_IMAGES.heroMiami}
            alt="Miami sunset waterfront skyline"
            className="w-full h-full object-cover"
            objectPosition="object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#25131F]/92 via-[#25131F]/74 to-[#25131F]/40" />
        </div>

        <div className="relative z-10 p-6 sm:p-8 lg:p-11 flex flex-col gap-6 max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-white/80">
            <label className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#FF8DB7]" />
              <span className="sr-only">Select Miami neighborhood</span>
              <select
                value={state.selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer pr-1"
              >
                {MIAMI_NEIGHBORHOODS.map((n) => (
                  <option key={n} value={n} className="text-[#25131F] bg-white">
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <span aria-hidden="true">·</span>
            <span>{availableNow.length} companions available today</span>
          </div>

          <div>
            <p className="text-sm text-[#FF8DB7] font-medium">
              {greeting}, {firstName}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.12] mt-1 text-balance">
              Discreet, curated companionship across Miami.
            </h1>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col sm:flex-row gap-2.5 bg-white p-1.5 rounded-2xl shadow-lg shadow-black/20"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4.5 h-4.5 text-[#6B5362] absolute left-3.5" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, neighborhood, language, or occasion..."
                className="w-full h-11 pl-10 pr-3 text-sm text-[#25131F] placeholder:text-[#8A7280] bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Explore
            </button>
          </form>
        </div>
      </section>

      {/* Quick access to active bookings (if any) */}
      {activeBookings.length > 0 && (
        <section className="bg-white border border-[#EFE0E7] rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#FCE7EF] text-[#D91F55] flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#25131F] truncate">
                Next engagement: {activeBookings[0].providerName} — {activeBookings[0].serviceTitle}
              </p>
              <p className="text-xs text-[#6B5362] mt-0.5 tabular-nums truncate">
                {formatDate(activeBookings[0].date)} · {formatTime12h(activeBookings[0].time)} ·{' '}
                <span className={`font-medium ${BOOKING_STATUS_META[activeBookings[0].status].textClass}`}>
                  {BOOKING_STATUS_META[activeBookings[0].status].label}
                </span>
                {activeBookings.length > 1 && ` · +${activeBookings.length - 1} more active`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateClient('bookings')}
            className="h-10 px-4 rounded-xl border border-[#EFE0E7] hover:border-[#F42E85] text-xs font-semibold text-[#25131F] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            Manage bookings
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Popular categories interactive selector */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#25131F]">
            Popular occasions
          </h2>
          <button
            type="button"
            onClick={() => navigateClient('explore', { category: 'All', search: '' })}
            className="text-xs font-semibold text-[#D91F55] hover:underline whitespace-nowrap"
          >
            View all
          </button>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => navigateClient('explore', { category: cat, search: '' })}
              className="h-10 px-4 rounded-xl bg-white border border-[#EFE0E7] hover:border-[#F42E85] hover:text-[#D91F55] text-xs font-medium text-[#25131F] transition-colors whitespace-nowrap shrink-0"
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Featured Providers */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#D91F55] inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Editorial selection
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F] mt-0.5">
              Featured companions
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateClient('explore')}
            className="text-sm font-medium text-[#25131F] hover:text-[#D91F55] inline-flex items-center gap-1 whitespace-nowrap"
          >
            Discover all
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {featuredProviders.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProviders.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                isSaved={activeClient.savedProviderIds.includes(provider.id)}
                onToggleSave={toggleSaveProvider}
                onViewProfile={viewProviderProfile}
                onBookNow={openBookingModal}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-8 text-center">
            <p className="text-sm text-[#6B5362]">
              No featured companions currently serve {state.selectedLocation}.
            </p>
            <button
              type="button"
              onClick={() => setSelectedLocation('All Miami')}
              className="mt-3 h-10 px-4 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold"
            >
              Show all Miami
            </button>
          </div>
        )}
      </section>

      {/* Available Now & Recently Viewed Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Available today */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#25131F]">
              Available today
            </h2>
            <span className="text-xs text-[#6B5362] tabular-nums">
              {availableNow.length} online
            </span>
          </div>
          <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
            {availableNow.map((p) => (
              <div
                key={p.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-[#FFF8FB] transition-colors first:rounded-t-2xl last:rounded-b-2xl"
              >
                <button
                  type="button"
                  onClick={() => viewProviderProfile(p.id)}
                  className="flex items-center gap-3.5 min-w-0 text-left flex-1"
                >
                  <SafeImage
                    src={getPrimaryPhoto(p)}
                    alt={p.displayName}
                    fallbackName={p.displayName}
                    className="w-13 h-13 rounded-xl shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#25131F] truncate">
                      {p.displayName}, {p.age}
                    </p>
                    <p className="text-xs text-[#6B5362] truncate mt-0.5">
                      {p.neighborhood} · {p.responseTime}
                    </p>
                    <p className="text-xs text-emerald-700 font-medium mt-0.5 tabular-nums">
                      {p.availabilityLabel} · From ${p.startingPrice}/hr
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => openBookingModal(p.id)}
                  className="h-9 px-3.5 rounded-xl bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Book
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recently viewed */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#25131F]">
            Recently viewed
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {recentlyViewed.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => viewProviderProfile(p.id)}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-[#EFE0E7] text-left"
              >
                <SafeImage
                  src={getPrimaryPhoto(p)}
                  alt={p.displayName}
                  fallbackName={p.displayName}
                  isDiscreet={p.isDiscreetPortfolio}
                  subtleLabel="Private"
                  className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/80 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="font-display text-base font-semibold leading-tight truncate">
                    {p.displayName}
                  </p>
                  <p className="text-[11px] text-white/80 truncate">{p.neighborhood}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Miami Map Preview */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F]">
              Miami neighborhood map
            </h2>
            <p className="text-sm text-[#6B5362] mt-0.5">
              Approximate privacy zones only — exact meeting locations remain protected until confirmation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateClient('explore')}
            className="text-sm font-medium text-[#D91F55] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            Open full explorer
          </button>
        </div>

        <MiamiMap
          providers={visibleProviders}
          onViewProfile={viewProviderProfile}
          onBookNow={openBookingModal}
          heightClass="h-[380px] sm:h-[420px]"
        />
      </section>
    </div>
  );
}
