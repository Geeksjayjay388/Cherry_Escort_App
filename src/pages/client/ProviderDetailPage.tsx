import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Flag,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { useBackOverlay } from '../../hooks/useBackOverlay';
import { SafeImage } from '../../components/SafeImage';
import { NairobiMap } from '../../components/NairobiMap';
import { formatCurrency, formatCurrencyDual, formatTime12h, getPrimaryPhoto, isProviderPubliclyVisible } from '../../utils/format';

export function ProviderDetailPage() {
  const {
    providers,
    providerReviews,
    userAccount,
    currency,
    selectedProviderId,
    getProviderDistanceKm,
    goBack,
    toggleSaveProvider,
    openBookingModal,
    startOrOpenConversation,
    openReportModal,
  } = useCherry();

  const rawProvider = providers.find((p) => p.id === selectedProviderId);
  const provider = rawProvider && isProviderPubliclyVisible(rawProvider) ? rawProvider : null;

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  useBackOverlay(lightboxOpen, () => setLightboxOpen(false));

  if (!provider) {
    return (
      <div className="bg-white border border-[#EFE0E7] rounded-3xl p-10 text-center space-y-3">
        <p className="font-display text-2xl font-semibold text-[#25131F]">
          Companion profile not available
        </p>
        <p className="text-xs text-[#6B5362] max-w-md mx-auto">
          This companion profile is currently inactive, incomplete, or undergoing onboarding setup.
        </p>
        <button
          type="button"
          onClick={() => goBack('explore')}
          className="h-11 px-6 rounded-xl bg-[#F42E85] text-white text-xs font-semibold"
        >
          Back to explore
        </button>
      </div>
    );
  }

  const isSaved = (userAccount?.savedProviderIds ?? []).includes(provider.id);
  const photos = provider.photos;
  const activePhoto = photos[activePhotoIndex] ?? photos[0];
  const distanceKm = getProviderDistanceKm(provider);

  return (
    <div className="space-y-8 sm:space-y-12 pb-16">
      {/* Top Navigation & Actions Bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => goBack('explore')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6B5362] hover:text-[#25131F] min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleSaveProvider(provider.id)}
            className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              isSaved
                ? 'border-[#F42E85] bg-[#FCE7EF] text-[#D91F55]'
                : 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#FF8DB7]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#F42E85]' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save profile'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openReportModal({
                targetType: 'provider',
                targetId: provider.id,
                targetName: provider.displayName,
              })
            }
            className="min-h-[40px] px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-xs font-medium text-[#6B5362] hover:text-[#D91F55] hover:border-rose-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Flag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Report</span>
          </button>
        </div>
      </div>

      {/* PICTURES FIRST (Immersive Gallery Hero) */}
      <section className="space-y-3.5">
        <button
          type="button"
          onClick={() => activePhoto && setLightboxOpen(true)}
          className="relative w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-[21/10] rounded-[28px] overflow-hidden border border-[#EFE0E7] bg-[#1A0C14] block text-left shadow-[0_20px_50px_rgba(37,19,31,0.22)] group"
        >
          <SafeImage
            src={activePhoto?.url}
            alt={activePhoto?.caption ?? provider.displayName}
            fallbackName={provider.displayName}
            isDiscreet={provider.isDiscreetPortfolio && !activePhoto}
            subtleLabel="Discreet private atelier · Request verified photo access in chat"
            className="w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.02]"
            objectPosition="object-[center_20%]"
            fit="contain"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F0E18]/85 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 flex items-end justify-between gap-4 text-white">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/45 backdrop-blur-md px-3 py-1 text-xs font-semibold border border-white/20 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#FF8DB7] text-[#FF8DB7]" />
                  {provider.rating.toFixed(2)} ({provider.reviewCount} reviews)
                </span>
                <span className="rounded-full bg-[#F42E85] text-white px-3 py-1 text-xs font-semibold tabular-nums shadow-sm">
                  {formatCurrency(provider.startingPriceKes, currency)} / hr
                </span>
              </div>
              <p className="text-sm sm:text-lg font-semibold text-white/95">
                {activePhoto?.caption || `${provider.displayName} in ${provider.neighborhood}, Nairobi`}
              </p>
            </div>
          </div>
        </button>

        {photos.length > 1 && (
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
            {photos.map((ph, idx) => (
              <button
                key={ph.id}
                type="button"
                onClick={() => setActivePhotoIndex(idx)}
                className={`w-24 h-20 sm:w-28 sm:h-24 rounded-2xl overflow-hidden border-2 shrink-0 transition-all shadow-xs ${
                  idx === activePhotoIndex
                    ? 'border-[#F42E85] ring-2 ring-[#F42E85]/30'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                <SafeImage
                  src={ph.url}
                  alt={ph.caption}
                  fallbackName={provider.displayName}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {provider.isDiscreetPortfolio && photos.length === 0 && (
          <div className="rounded-2xl bg-white border border-[#EFE0E7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[#D91F55] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#25131F]">Discreet portfolio enabled</p>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  {provider.displayName} shares private editorial portraits selectively after a respectful introduction.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void startOrOpenConversation(
                  provider.id,
                  `Hello ${provider.displayName.split(' ')[0]}, I would love to connect and request access to your private portfolio.`
                )
              }
              className="min-h-[40px] px-4 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Request access
            </button>
          </div>
        )}
      </section>

      {/* Main 2-column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: DETAILED DESCRIPTION A LOT & Profile Sections */}
        <div className="lg:col-span-8 space-y-10">
          {/* Identity Header & Headline */}
          <section className="space-y-4 bg-white border border-[#EFE0E7] rounded-[26px] p-6 sm:p-8 shadow-[0_6px_24px_rgba(37,19,31,0.035)]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B5362]">
              <span className={provider.isOnline ? 'text-emerald-700 font-semibold' : 'text-[#6B5362]'}>
                {provider.availabilityLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#25131F]">
                {provider.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-4 h-4 text-[#1D9BF0]" aria-label="Verified companion" />
                )}
                {provider.verificationStatus === 'verified' ? 'Verified Companion' : provider.verificationStatus}
              </span>
              <span aria-hidden="true">·</span>
              <span>Member since {provider.joinedDate}</span>
            </div>

            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F] tracking-tight inline-flex items-center gap-2">
                {provider.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-8 h-8 text-[#1D9BF0] shrink-0" aria-label="Verified companion" />
                )}
                <span>{provider.displayName}, {provider.age}</span>
              </h1>
              <p className="text-base sm:text-lg text-[#9F3154] font-medium mt-1">
                {provider.headline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm text-[#6B5362] pt-2 border-t border-[#EFE0E7]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#25131F]">
                <MapPin className="w-4 h-4 text-[#D91F55]" />
                {provider.neighborhood}, {provider.city} (~{distanceKm} km away)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#25131F] font-semibold tabular-nums">
                <Star className="w-4 h-4 fill-[#F42E85] text-[#F42E85]" />
                {provider.rating.toFixed(2)} ({provider.reviewCount} verified reviews)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#6B5362]" />
                {provider.languages.join(', ')}
              </span>
            </div>

            <div className="pt-2">
              <h2 className="font-display text-lg font-semibold text-[#25131F] mb-2">
                About {provider.displayName.split(' ')[0]}{provider.verificationStatus === 'verified' && <BadgeCheck className="ml-1 inline h-4 w-4 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}
              </h2>
              <p className="text-base text-[#43303C] leading-relaxed">
                {provider.fullBio}
              </p>
            </div>
          </section>

          {/* Services & Detailed Pricing */}
          <section className="space-y-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F3154] font-semibold">
                Curated engagements
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F] mt-0.5">
                Services &amp; rates
              </h2>
              <p className="text-xs text-[#6B5362] mt-1">
                Standard durations: {provider.durations.map((d) => `${d}h`).join(' · ')} · Shown in {currency}
              </p>
            </div>

            <div className="bg-white border border-[#EFE0E7] rounded-[24px] divide-y divide-[#EFE0E7] overflow-hidden shadow-[0_6px_24px_rgba(37,19,31,0.035)]">
              {provider.services.length === 0 ? (
                <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-base font-semibold text-[#25131F]">Companion session</p>
                    <p className="text-xs text-[#6B5362]">Hourly rate · Booking details agreed in chat</p>
                    <p className="text-sm leading-relaxed text-[#43303C]">Book using the companion’s starting rate, then confirm the plan together in chat.</p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p className="text-lg font-semibold tabular-nums text-[#25131F]">
                      {formatCurrency(provider.startingPriceKes, currency)}<span className="text-xs font-normal text-[#6B5362]"> / hr</span>
                    </p>
                    <button
                      type="button"
                      disabled={provider.startingPriceKes <= 0}
                      onClick={() => openBookingModal(provider.id)}
                      className="min-h-[40px] rounded-xl bg-[#FCE7EF] px-4 text-xs font-semibold text-[#D91F55] transition-colors hover:bg-[#F42E85] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Book session
                    </button>
                  </div>
                </div>
              ) : provider.services.map((srv) => (
                <div
                  key={srv.id}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-base font-semibold text-[#25131F]">{srv.title}</p>
                    <p className="text-xs text-[#6B5362]">
                      {srv.category} · Minimum {srv.minHours} hours
                    </p>
                    <p className="text-sm text-[#43303C] leading-relaxed max-w-xl">
                      {srv.description}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0">
                    <div className="sm:text-right">
                      <p className="text-lg font-semibold text-[#25131F] tabular-nums">
                        {formatCurrency(srv.hourlyRateKes, currency)}
                        <span className="text-xs font-normal text-[#6B5362]"> / hr</span>
                      </p>
                      <p className="text-[11px] text-[#8A7280] tabular-nums">
                        {formatCurrencyDual(srv.hourlyRateKes, currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBookingModal(provider.id)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Select service
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Weekly Availability Calendar */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#F42E85]" />
              <h2 className="font-display text-2xl font-semibold text-[#25131F]">
                Typical availability
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {provider.availability.map((day) => (
                <div
                  key={day.day}
                  className={`p-3.5 rounded-2xl border text-center ${
                    day.enabled
                      ? 'bg-white border-[#EFE0E7]'
                      : 'bg-[#F6EFF3] border-[#EFE0E7] opacity-65'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#25131F]">{day.day}</p>
                  {day.enabled && day.slots.length > 0 ? (
                    <div className="mt-2 space-y-1">
                      {day.slots.slice(0, 3).map((s) => (
                        <p key={s} className="text-[11px] text-[#6B5362] tabular-nums">
                          {formatTime12h(s)}
                        </p>
                      ))}
                      {day.slots.length > 3 && (
                        <p className="text-[10px] text-[#D91F55] font-medium">
                          +{day.slots.length - 3} more
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#8A7280] mt-3">Unavailable</p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Boundaries & Expectations */}
          <section className="space-y-3 bg-white border border-[#EFE0E7] rounded-[24px] p-6 sm:p-7 shadow-[0_6px_24px_rgba(37,19,31,0.035)]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#F42E85]" />
              <h2 className="font-display text-xl font-semibold text-[#25131F]">
                Boundaries &amp; expectations
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[#43303C] pt-1">
              {provider.boundaries.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="text-[#D91F55] font-semibold mt-0.5 tabular-nums text-xs">
                    0{i + 1}.
                  </span>
                  <span className="leading-relaxed">{b}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#6B5362] pt-3 border-t border-[#EFE0E7]">
              <strong className="text-[#25131F]">Cancellation policy:</strong>{' '}
              {provider.cancellationPolicy}
            </p>
          </section>

          {/* Service Area Map */}
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-semibold text-[#25131F]">
              Service areas across Kenya
            </h2>
            <p className="text-sm text-[#6B5362]">
              Serves {provider.serviceAreas.join(' · ')}. Exact meeting point is shared securely after booking confirmation.
            </p>
            <NairobiMap
              providers={[provider]}
              selectedProviderId={provider.id}
              onViewProfile={() => {}}
              heightClass="h-[300px]"
              compact
              singleAreaMode
            />
          </section>

          {/* Verified Reviews */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#25131F]">
                Client reviews ({providerReviews.length})
              </h2>
              <span className="text-sm font-semibold text-[#25131F] inline-flex items-center gap-1 tabular-nums">
                <Star className="w-4 h-4 fill-[#F42E85] text-[#F42E85]" />
                {provider.rating.toFixed(2)} average
              </span>
            </div>

            {providerReviews.length === 0 ? (
              <p className="text-sm text-[#6B5362] bg-white border border-[#EFE0E7] rounded-2xl p-6">
                No published reviews yet. Verified clients may leave feedback after completing a booking.
              </p>
            ) : (
              <div className="space-y-4">
                {providerReviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="bg-white border border-[#EFE0E7] rounded-2xl p-5 space-y-2 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#25131F]">
                        {rev.clientName}
                        <span className="text-xs font-normal text-[#6B5362]">
                          {' '}
                          · {rev.date} · {rev.serviceTitle}
                        </span>
                      </p>
                      <span className="text-xs font-semibold text-[#25131F] inline-flex items-center gap-1 tabular-nums shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#F42E85] text-[#F42E85]" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-sm text-[#43303C] leading-relaxed">{rev.comment}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Booking Panel — STYLED SIMILAR TO COMPANION HOME (Escort Home iOS luxury card aesthetic) */}
        <aside className="order-first lg:order-last lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#281721] via-[#3A1C2C] to-[#64223F] border border-white/15 rounded-[28px] p-6 sm:p-7 text-white shadow-[0_20px_60px_rgba(53,25,35,0.3)]">
            <div className="pointer-events-none absolute -right-12 -top-12 w-60 h-60 rounded-full bg-[#E05285]/20 blur-3xl" />
            <div className="pointer-events-none absolute right-12 -bottom-20 w-48 h-48 rounded-full bg-[#F1B7CB]/10 blur-3xl" />

            <div className="relative z-10 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#FFB3CA] font-semibold">
                    {provider.neighborhood}, Nairobi
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-white mt-0.5">
                    {provider.displayName.split(' ')[0]}
                  </h3>
                </div>
                <div className="w-12 h-12 rounded-2xl overflow-hidden ring-2 ring-white/25 bg-[#351923] shrink-0 shadow-md">
                  <SafeImage
                    src={getPrimaryPhoto(provider)}
                    alt={provider.displayName}
                    fallbackName={provider.displayName}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-black/30 backdrop-blur-xl border border-white/15 p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                      {formatCurrency(provider.startingPriceKes, currency)}
                      <span className="text-xs font-normal text-white/70"> / hour</span>
                    </p>
                    <p className="text-[11px] text-white/60 mt-0.5 tabular-nums">
                      {formatCurrency(provider.startingPriceKes, currency === 'KES' ? 'USD' : 'KES')} equivalent
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {provider.availabilityLabel}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-white/80 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <span>Response time</span>
                    <span className="font-medium text-white">{provider.responseTime}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Distance</span>
                    <span className="font-medium text-white tabular-nums">~{distanceKm} km away</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Escrow protection</span>
                    <span className="font-medium text-[#FFB3CA]">100% Protected</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openBookingModal(provider.id)}
                  className="w-full min-h-[48px] rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-[0_12px_30px_rgba(244,46,133,0.4)] transition-all active:scale-[0.98]"
                >
                  <Calendar className="w-4.5 h-4.5" />
                  <span>Request booking &amp; live map</span>
                  <ArrowRight className="w-4.5 h-4.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void startOrOpenConversation(
                      provider.id,
                      `Hello ${provider.displayName.split(' ')[0]}, I saw your profile on Cherry and would love to connect.`
                    )
                  }
                  className="w-full min-h-[44px] rounded-2xl border border-white/25 bg-white/10 hover:bg-white/18 text-white text-sm font-medium inline-flex items-center justify-center gap-2 backdrop-blur-xl transition-all active:scale-[0.98]"
                >
                  <MessageCircle className="w-4.5 h-4.5 text-[#FF8DB7]" />
                  <span>Direct secure chat</span>
                </button>
              </div>

              <p className="text-[11px] text-center text-white/60 leading-relaxed pt-1">
                Funds are held securely by Cherry in escrow and released only after service completion.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
