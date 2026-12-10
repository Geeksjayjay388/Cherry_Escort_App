import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  LocateFixed,
  MapPin,
  Search,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  ASSET_IMAGES,
  KENYA_CITIES,
  NAIROBI_NEIGHBORHOODS,
} from '../../services/marketplaceData';
import { SafeImage } from '../../components/SafeImage';
import { ProviderCard } from '../../components/ProviderCard';
import {
  BOOKING_STATUS_META,
  formatDate,
  formatTime12h,
} from '../../utils/format';

export function ClientHome() {
  const {
    firebaseUser,
    userAccount,
    providers,
    bookings,
    selectedLocation,
    setSelectedLocation,
    locationLabel,
    requestUserLocation,
    getProviderDistanceKm,
    navigateClient,
    toggleSaveProvider,
    viewProviderProfile,
    startOrOpenConversation,
    openBookingModal,
  } = useCherry();

  const [searchInput, setSearchInput] = useState('');
  const blockedIds = userAccount?.blockedIds ?? [];
  const nearbyProviders = useMemo(() => {
    const selected = selectedLocation.toLowerCase();
    return providers
      .filter((provider) => {
        if (provider.accountStatus !== 'active' || provider.services.length === 0 || blockedIds.includes(provider.id)) {
          return false;
        }
        if (selectedLocation === 'All Kenya') return true;
        if (selectedLocation === 'All Nairobi') {
          return provider.city.toLowerCase().includes('nairobi') || provider.neighborhood.toLowerCase().includes('nairobi');
        }
        return provider.neighborhood.toLowerCase().includes(selected) ||
          provider.city.toLowerCase().includes(selected) ||
          provider.serviceAreas.some((area) => area.toLowerCase().includes(selected));
      })
      .sort((a, b) => getProviderDistanceKm(a) - getProviderDistanceKm(b))
      .slice(0, 6);
  }, [providers, blockedIds, selectedLocation, getProviderDistanceKm]);
  const availableCount = nearbyProviders.filter((provider) => provider.isOnline).length;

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
      <section data-cherry-home-hero="" className="relative min-h-[370px] sm:min-h-[420px] flex items-end sm:items-center overflow-hidden bg-[#25131F] text-white border border-[#EFE0E7] shadow-[0_22px_60px_rgba(53,25,35,0.2)]">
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

        <div className="relative z-10 w-full p-5 pb-6 sm:p-8 lg:p-14 flex flex-col gap-4 sm:gap-6 max-w-4xl">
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
              {availableCount} available nearby
            </span>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#FFD1DE] font-semibold">
              {greeting}, {firstName}
            </p>
            <h1 className="font-display text-[2.25rem] sm:text-6xl lg:text-[4rem] font-semibold leading-[1.01] mt-2 text-balance tracking-[-0.06em]">
              Make tonight<br className="hidden sm:block" /> a little brighter.
            </h1>
            <p className="mt-2.5 max-w-lg text-sm sm:text-base leading-relaxed text-white/82">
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

      <section className="space-y-5 sm:space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#9F3154]">Real profiles · Updated live</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#351923] mt-1">
              Companions near you
            </h2>
            <p className="text-sm text-[#81767B] mt-1">Browse profiles serving {selectedLocation}.</p>
          </div>
          <button
            type="button"
            onClick={() => navigateClient('explore')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8F294E] hover:text-[#C13F69] whitespace-nowrap"
          >
            See all <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {nearbyProviders.length > 0 ? (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
            {nearbyProviders.map((provider) => (
              <ProviderCard
                key={provider.id}
                provider={provider}
                isSaved={(userAccount?.savedProviderIds ?? []).includes(provider.id)}
                onToggleSave={(id) => void toggleSaveProvider(id)}
                onViewProfile={viewProviderProfile}
                onMessage={(id) => void startOrOpenConversation(id)}
                onBookNow={openBookingModal}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[22px] border border-dashed border-[#DCCBD2] bg-white/70 px-5 py-9 text-center">
            <p className="font-display text-lg font-semibold text-[#493B41]">No profiles serving this area yet</p>
            <p className="mt-1 text-sm text-[#81767B]">Try another location or explore all of Kenya.</p>
            <button
              type="button"
              onClick={() => navigateClient('explore')}
              className="mt-4 h-10 rounded-full bg-[#351923] px-5 text-sm font-semibold text-white hover:bg-[#5B2E40]"
            >
              Explore profiles
            </button>
          </div>
        )}
      </section>

    </div>
  );
}
