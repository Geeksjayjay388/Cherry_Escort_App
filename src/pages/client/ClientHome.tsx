import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  LocateFixed,
  MapPin,
  MessageCircle,
  Search,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  ASSET_IMAGES,
  KENYA_CITIES,
  NAIROBI_NEIGHBORHOODS,
  SERVICE_CATEGORIES,
} from '../../services/marketplaceData';
import { ProviderCard } from '../../components/ProviderCard';
import { NairobiMap } from '../../components/NairobiMap';
import { NearbySwipeDeck } from '../../components/NearbySwipeDeck';
import { SafeImage } from '../../components/SafeImage';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatTime12h,
  getPrimaryPhoto,
} from '../../utils/format';

export function ClientHome() {
  const {
    firebaseUser,
    userAccount,
    providers,
    bookings,
    currency,
    selectedLocation,
    setSelectedLocation,
    locationLabel,
    requestUserLocation,
    getProviderDistanceKm,
    navigateClient,
    toggleSaveProvider,
    viewProviderProfile,
    openBookingModal,
    startOrOpenConversation,
  } = useCherry();

  const [searchInput, setSearchInput] = useState('');

  const blockedIds = userAccount?.blockedIds ?? [];
  const savedIds = userAccount?.savedProviderIds ?? [];
  const recentlyViewedIds = userAccount?.recentlyViewedIds ?? [];

  const visibleProviders = useMemo(() => {
    return providers.filter((p) => {
      if (p.accountStatus !== 'active') return false;
      if (p.services.length === 0) return false;
      if (blockedIds.includes(p.id)) return false;
      if (selectedLocation !== 'All Nairobi' && selectedLocation !== 'All Kenya') {
        const selected = selectedLocation.toLowerCase();
        return (
          p.neighborhood.toLowerCase().includes(selected) ||
          p.city.toLowerCase().includes(selected) ||
          p.serviceAreas.some((area) => area.toLowerCase().includes(selected))
        );
      }
      return true;
    });
  }, [providers, selectedLocation, blockedIds]);

  const nearbySorted = useMemo(() => {
    return [...visibleProviders].sort(
      (a, b) => getProviderDistanceKm(a) - getProviderDistanceKm(b)
    );
  }, [visibleProviders, getProviderDistanceKm]);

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
      recentlyViewedIds
        .map((id) => providers.find((p) => p.id === id && p.accountStatus === 'active'))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, providers]
  );

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.clientId === firebaseUser?.uid &&
          ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
    [bookings, firebaseUser?.uid]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateClient('explore', { search: searchInput, category: 'All' });
  };

  const firstName = (userAccount?.displayName || 'Member').split(' ')[0];

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div data-cherry-client-home="" className="space-y-12 sm:space-y-16 lg:space-y-20">
      {/* Hero Banner & Search Bar */}
      <section data-cherry-home-hero="" className="relative min-h-[460px] sm:min-h-[500px] flex items-end sm:items-center overflow-hidden bg-[#25131F] text-white border border-[#EFE0E7] shadow-[0_22px_60px_rgba(53,25,35,0.2)]">
        <div className="absolute inset-0">
          <SafeImage
            src={ASSET_IMAGES.heroSunset}
            alt="Golden hour sunset terrace ambiance"
            className="w-full h-full object-cover"
            objectPosition="object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/96 via-[#25131F]/62 to-[#25131F]/12 sm:bg-gradient-to-r sm:from-[#25131F]/92 sm:via-[#25131F]/72 sm:to-[#25131F]/20" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_22%,rgba(255,178,194,0.22),transparent_38%)]" />
        </div>

        <div className="relative z-10 w-full p-6 pb-8 sm:p-10 lg:p-14 flex flex-col gap-6 sm:gap-7 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-white/90">
            <label className="inline-flex items-center gap-1.5 bg-white/12 px-3 py-2 rounded-full border border-white/20 backdrop-blur-xl shadow-sm">
              <MapPin className="w-3.5 h-3.5 text-[#FF8DB7]" />
              <span className="sr-only">Select a location in Kenya</span>
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer pr-1"
              >
                <option value="All Kenya" className="text-[#25131F] bg-white">All Kenya</option>
                <optgroup label="Nairobi">
                  {NAIROBI_NEIGHBORHOODS.map((n) => (
                  <option key={n} value={n} className="text-[#25131F] bg-white">
                    {n}
                  </option>
                  ))}
                </optgroup>
                <optgroup label="Across Kenya">
                  {KENYA_CITIES.map((city) => (
                    <option key={city} value={city} className="text-[#25131F] bg-white">
                      {city}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <button
              type="button"
              onClick={requestUserLocation}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white font-medium backdrop-blur-xl transition-colors"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#FF8DB7]" />
              <span>{locationLabel}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-2 text-white/90 backdrop-blur-xl border border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,.9)]" />
              {availableNow.length} available nearby
            </span>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#FFD1DE] font-semibold">
              {greeting}, {firstName}
            </p>
            <h1 className="font-display text-[2.65rem] sm:text-6xl lg:text-[4rem] font-semibold leading-[1.01] mt-3 text-balance tracking-[-0.06em]">
              Make tonight<br className="hidden sm:block" /> a little brighter.
            </h1>
            <p className="mt-4 max-w-lg text-sm sm:text-base leading-relaxed text-white/82">
              Meet interesting people for the moments worth making time for.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col sm:flex-row gap-2 bg-white/95 p-1.5 rounded-[20px] shadow-[0_14px_35px_rgba(0,0,0,0.22)] ring-1 ring-white/50 backdrop-blur-xl"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4.5 h-4.5 text-[#9F3154] absolute left-3.5" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Westlands, Kilimani, name, or occasion..."
                className="w-full h-11 pl-10 pr-3 text-sm text-[#25131F] placeholder:text-[#8A7280] bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 rounded-[15px] bg-[#C13F69] hover:bg-[#9F3154] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-[0_4px_12px_rgba(159,49,84,.28)]"
            >
              Explore
            </button>
          </form>
        </div>
      </section>

      {/* Quick access to active bookings (if any) */}
      {activeBookings.length > 0 && (
        <section className="bg-white border border-[#EEE6E9] rounded-[22px] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-[0_8px_28px_rgba(53,25,35,0.05)]">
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

      {/* Browse all providers in a scrollable, responsive directory */}
      <section className="space-y-7 sm:space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#9F3154]">A good place to start</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#351923] mt-1">
              Find your kind of company
            </h2>
          </div>
          <button
            type="button"
            onClick={requestUserLocation}
            className="text-xs font-semibold text-[#D91F55] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            Update my distance ({locationLabel})
          </button>
        </div>

        {nearbySorted.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {nearbySorted.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                isSaved={savedIds.includes(provider.id)}
                onToggleSave={(id) => void toggleSaveProvider(id)}
                onViewProfile={viewProviderProfile}
                onMessage={(id) => void startOrOpenConversation(id)}
                onBookNow={openBookingModal}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#EFE0E7] px-5 py-8 text-center text-sm text-[#6B5362]">
            Real profiles will appear here when companions add their services. Demo profiles are not shown.
          </div>
        )}
      </section>

      {/* Closest to you */}
      {nearbySorted.length > 0 && (
        <section className="space-y-7 sm:space-y-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#9F3154]">Around your neighborhood</p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#351923] mt-1">
                People near you
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigateClient('explore')}
              className="text-sm font-medium text-[#25131F] hover:text-[#D91F55] inline-flex items-center gap-1 whitespace-nowrap"
            >
              See all
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-1 px-1 snap-x">
            {nearbySorted.slice(0, 6).map((p) => {
              const distKm = getProviderDistanceKm(p);
              return (
                <div
                  key={p.id}
                  className="snap-start shrink-0 w-56 sm:w-64 bg-white border border-[#EFE0E7] hover:border-[#F42E85] rounded-2xl overflow-hidden text-left transition-all flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => viewProviderProfile(p.id)}
                    className="relative aspect-[4/4.3] w-full text-left"
                  >
                    <SafeImage
                      src={getPrimaryPhoto(p)}
                      alt={p.displayName}
                      fallbackName={p.displayName}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#25131F]/80 to-transparent" />
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-xs text-[11px] font-medium text-white tabular-nums">
                      ~{distKm} km away
                    </div>
                    <div className="absolute bottom-2.5 left-3 right-3 text-white">
                      <p className="font-display text-lg font-semibold leading-tight truncate">
                        {p.displayName}, {p.age}
                      </p>
                      <p className="text-[11px] text-white/85 truncate">{p.neighborhood}</p>
                    </div>
                  </button>
                  <div className="p-3.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#25131F] tabular-nums">
                      {formatCurrency(p.startingPriceKes, currency)}/hr
                    </span>
                    <button
                      type="button"
                      onClick={() => void startOrOpenConversation(p.id)}
                      className="h-8 px-2.5 rounded-lg bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Text
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Popular categories */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#351923]">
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
              className="h-11 px-5 rounded-full bg-white border border-[#EEE6E9] hover:border-[#C13F69] hover:text-[#9F3154] text-xs font-medium text-[#351923] shadow-[0_2px_8px_rgba(53,25,35,0.04)] transition-colors whitespace-nowrap shrink-0"
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Featured Companions */}
      <section className="space-y-7 sm:space-y-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#9F3154]">The Cherry edit</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#351923] mt-1">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-7">
            {featuredProviders.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                isSaved={savedIds.includes(provider.id)}
                onToggleSave={(id) => void toggleSaveProvider(id)}
                onViewProfile={viewProviderProfile}
                onMessage={(id) => void startOrOpenConversation(id)}
                onBookNow={openBookingModal}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-8 text-center">
            <p className="text-sm text-[#6B5362]">
              No featured companions currently serve {selectedLocation}.
            </p>
            <button
              type="button"
              onClick={() => setSelectedLocation('All Nairobi')}
              className="mt-3 h-10 px-4 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold"
            >
              Show all Nairobi
            </button>
          </div>
        )}
      </section>

      {/* Available Now & Recently Viewed Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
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
                      {p.neighborhood} · ~{getProviderDistanceKm(p)} km · {p.responseTime}
                    </p>
                    <p className="text-xs text-emerald-700 font-medium mt-0.5 tabular-nums">
                      {p.availabilityLabel} · From {formatCurrency(p.startingPriceKes, currency)}/hr
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void startOrOpenConversation(p.id)}
                    className="h-9 px-3 rounded-xl border border-[#EFE0E7] hover:border-[#F42E85] text-[#25131F] text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#F42E85]" />
                    Text
                  </button>
                  <button
                    type="button"
                    onClick={() => openBookingModal(p.id)}
                    className="h-9 px-3.5 rounded-xl bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Book
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#25131F]">
            Recently viewed
          </h2>
          {recentlyViewed.length === 0 ? (
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 text-xs text-[#6B5362]">
              Profiles you open while exploring Nairobi will appear here for quick access.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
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
          )}
        </div>
      </section>

      {/* Interactive Nairobi Map Preview */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F]">
              Nairobi live map
            </h2>
            <p className="text-sm text-[#6B5362] mt-0.5">
              Approximate neighborhood pins across Westlands, Kilimani, Riverside, Karen, and Gigiri.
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

        <NairobiMap
          providers={visibleProviders}
          onViewProfile={viewProviderProfile}
          onBookNow={openBookingModal}
          heightClass="h-[360px] sm:h-[420px]"
        />
      </section>
    </div>
  );
}
