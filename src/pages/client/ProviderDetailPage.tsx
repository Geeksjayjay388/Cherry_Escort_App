import React, { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  Calendar,
  Clock,
  Flag,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { useBackOverlay } from '../../hooks/useBackOverlay';
import { SafeImage } from '../../components/SafeImage';
import { NairobiMap } from '../../components/NairobiMap';
import { formatCurrency, formatCurrencyDual, formatTime12h } from '../../utils/format';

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

  const provider =
    providers.find((p) => p.id === selectedProviderId) ?? providers[0];

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  useBackOverlay(lightboxOpen, () => setLightboxOpen(false));

  if (!provider) {
    return (
      <div className="bg-white border border-[#EFE0E7] rounded-2xl p-10 text-center space-y-3">
        <p className="font-display text-2xl font-semibold text-[#25131F]">
          Companion profile not found
        </p>
        <button
          type="button"
          onClick={() => goBack('explore')}
          className="h-10 px-5 rounded-xl bg-[#F42E85] text-white text-xs font-semibold"
        >
          Back
        </button>
      </div>
    );
  }

  const isSaved = (userAccount?.savedProviderIds ?? []).includes(provider.id);
  const photos = provider.photos;
  const activePhoto = photos[activePhotoIndex] ?? photos[0];
  const distanceKm = getProviderDistanceKm(provider);

  return (
    <div className="space-y-8">
      {/* Top back bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => goBack('explore')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6B5362] hover:text-[#25131F] min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleSaveProvider(provider.id)}
            className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              isSaved
                ? 'border-[#F42E85] bg-[#FCE7EF] text-[#D91F55]'
                : 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#FF8DB7]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#F42E85]' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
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
            className="h-10 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-xs font-medium text-[#6B5362] hover:text-[#D91F55] hover:border-rose-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <Flag className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Report profile</span>
          </button>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Portrait Gallery & Full Profile Content */}
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => activePhoto && setLightboxOpen(true)}
              className="relative w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-[16/11] rounded-3xl overflow-hidden border border-[#EFE0E7] bg-[#25131F] block text-left"
            >
              <SafeImage
                src={activePhoto?.url}
                alt={activePhoto?.caption ?? provider.displayName}
                fallbackName={provider.displayName}
                isDiscreet={provider.isDiscreetPortfolio && !activePhoto}
                subtleLabel="Discreet private atelier · Message to request verified photo access"
                className="w-full h-full"
                objectPosition="object-[center_20%]"
                fit="contain"
              />
              {activePhoto?.caption && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#25131F]/75 to-transparent p-5">
                  <p className="text-xs text-white/90">{activePhoto.caption}</p>
                </div>
              )}
            </button>

            {photos.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
                {photos.map((ph, idx) => (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-24 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      idx === activePhotoIndex
                        ? 'border-[#F42E85]'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={ph.url}
                      alt={ph.caption}
                      fallbackName={provider.displayName}
                      className="w-full h-full"
                    />
                  </button>
                ))}
              </div>
            )}

            {provider.isDiscreetPortfolio && photos.length === 0 && (
              <div className="rounded-2xl bg-white border border-[#EFE0E7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Lock className="w-4.5 h-4.5 text-[#D91F55] shrink-0 mt-0.5" />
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
                  className="h-9 px-4 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Request access
                </button>
              </div>
            )}
          </div>

          {/* Identity & Intro */}
          <section className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B5362] mb-1.5">
                <span className={provider.isOnline ? 'text-emerald-700 font-semibold' : 'text-[#6B5362]'}>
                  {provider.availabilityLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {provider.verificationStatus === 'verified' ? (
                    <>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#F42E85]" />
                      <span className="text-[#25131F] font-medium">Identity verified</span>
                    </>
                  ) : (
                    <span>Verification {provider.verificationStatus}</span>
                  )}
                </span>
                <span aria-hidden="true">·</span>
                <span>Member since {provider.joinedDate}</span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F]">
                {provider.displayName}, {provider.age}
              </h1>
              <p className="text-base text-[#6B5362] mt-1">{provider.headline}</p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#6B5362] mt-3">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#D91F55]" />
                  {provider.neighborhood}, {provider.city} (~{distanceKm} km)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#25131F] font-medium tabular-nums">
                  <Star className="w-4 h-4 fill-[#F42E85] text-[#F42E85]" />
                  {provider.rating.toFixed(2)} ({provider.reviewCount} verified reviews)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-[#6B5362]" />
                  {provider.languages.join(', ')}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[#EFE0E7]">
              <h2 className="font-display text-xl font-semibold text-[#25131F] mb-2">
                About {provider.displayName.split(' ')[0]}
              </h2>
              <p className="text-[15px] text-[#43303C] leading-relaxed max-w-3xl">
                {provider.fullBio}
              </p>
            </div>
          </section>

          {/* Services & Pricing */}
          <section className="space-y-4 pt-6 border-t border-[#EFE0E7]">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#25131F]">
                Services &amp; rates
              </h2>
              <p className="text-xs text-[#6B5362] mt-0.5">
                Standard durations: {provider.durations.map((d) => `${d}h`).join(' · ')} · Shown in {currency}
              </p>
            </div>

            <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
              {provider.services.map((srv) => (
                <div
                  key={srv.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-base font-semibold text-[#25131F]">{srv.title}</p>
                    <p className="text-xs text-[#6B5362]">
                      {srv.category} · Minimum {srv.minHours} hours
                    </p>
                    <p className="text-sm text-[#6B5362] leading-relaxed pt-1 max-w-xl">
                      {srv.description}
                    </p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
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
                      className="h-9 px-3.5 rounded-xl bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Weekly Availability Calendar */}
          <section className="space-y-4 pt-6 border-t border-[#EFE0E7]">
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
                  className={`p-3 rounded-xl border text-center ${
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

          {/* Service Boundaries */}
          <section className="space-y-3 pt-6 border-t border-[#EFE0E7]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#F42E85]" />
              <h2 className="font-display text-2xl font-semibold text-[#25131F]">
                Boundaries &amp; expectations
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[#43303C]">
              {provider.boundaries.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="text-[#D91F55] font-semibold mt-0.5 tabular-nums text-xs">
                    0{i + 1}.
                  </span>
                  <span className="leading-relaxed">{b}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#6B5362] pt-2">
              <strong className="text-[#25131F]">Cancellation policy:</strong>{' '}
              {provider.cancellationPolicy}
            </p>
          </section>

          {/* Approximate Service Area Map */}
          <section className="space-y-3 pt-6 border-t border-[#EFE0E7]">
            <h2 className="font-display text-2xl font-semibold text-[#25131F]">
              Service areas across Kenya
            </h2>
            <p className="text-sm text-[#6B5362]">
              Serves {provider.serviceAreas.join(' · ')}. Exact meeting point is shared only after booking confirmation.
            </p>
            <NairobiMap
              providers={[provider]}
              selectedProviderId={provider.id}
              onViewProfile={() => {}}
              heightClass="h-[280px]"
              compact
              singleAreaMode
            />
          </section>

          {/* Verified Reviews */}
          <section className="space-y-4 pt-6 border-t border-[#EFE0E7]">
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
                    className="bg-white border border-[#EFE0E7] rounded-2xl p-5 space-y-2"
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

        {/* Right Sticky Booking Summary Panel */}
        <aside className="order-first lg:order-last lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-2xl font-semibold text-[#25131F] tabular-nums">
                  {formatCurrency(provider.startingPriceKes, currency)}
                  <span className="text-sm font-normal text-[#6B5362]"> / hour</span>
                </p>
                <p className="text-[11px] text-[#8A7280] mt-0.5 tabular-nums">
                  {formatCurrency(provider.startingPriceKes, currency === 'KES' ? 'USD' : 'KES')} equiv.
                </p>
              </div>
              <span className="text-xs text-[#6B5362]">~{distanceKm} km away</span>
            </div>

            <div className="space-y-2.5 py-4 border-y border-[#EFE0E7] text-xs text-[#6B5362]">
              <div className="flex items-center justify-between">
                <span>Response time</span>
                <span className="font-medium text-[#25131F]">{provider.responseTime}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Availability</span>
                <span className={provider.isOnline ? 'font-medium text-emerald-700' : 'font-medium text-[#25131F]'}>
                  {provider.availabilityLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Identity check</span>
                <span className="font-medium text-[#25131F] capitalize">
                  {provider.verificationStatus}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Primary area</span>
                <span className="font-medium text-[#25131F]">{provider.neighborhood}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void startOrOpenConversation(provider.id)}
                className="w-full h-12 rounded-xl bg-[#25131F] hover:bg-[#3a1f31] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#FF8DB7]" />
                Text {provider.displayName.split(' ')[0]} directly
              </button>
              <button
                type="button"
                onClick={() => openBookingModal(provider.id)}
                className="w-full h-12 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
              >
                Book now
              </button>
            </div>

            <p className="text-[11px] text-[#6B5362] leading-relaxed text-center">
              <Clock className="w-3 h-3 inline mr-1 -mt-0.5" />
              Chat directly anytime. Live location sharing enables automatically once a booking is made.
            </p>
          </div>
        </aside>
      </div>

      {/* Lightbox modal */}
      {lightboxOpen && activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#25131F]/92 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
            aria-label="Close photo viewer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-3xl max-h-[85vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <SafeImage
              src={activePhoto.url}
              alt={activePhoto.caption}
              fallbackName={provider.displayName}
              className="max-h-[78vh] w-auto rounded-2xl object-contain"
              objectPosition="object-center"
            />
            {activePhoto.caption && (
              <p className="text-sm text-white/85 mt-3">{activePhoto.caption}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
