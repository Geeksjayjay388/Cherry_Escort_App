import React from 'react';
import { BadgeCheck, Bookmark, Heart, MapPin, MessageCircle, Star } from 'lucide-react';
import { ProviderProfile } from '../types';
import { useCherry } from '../hooks/useCherry';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProviderCardProps {
  provider: ProviderProfile;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onViewProfile: (id: string) => void;
  onMessage?: (id: string) => void;
  onBookNow?: (id: string) => void;
  layout?: 'grid' | 'list';
}

export function ProviderCard({
  provider,
  isSaved,
  onToggleSave,
  onViewProfile,
  onMessage,
  onBookNow,
  layout = 'grid',
}: ProviderCardProps) {
  const { currency, getProviderDistanceKm } = useCherry();
  const primaryPhoto = getPrimaryPhoto(provider);
  const distanceKm = getProviderDistanceKm(provider);

  if (layout === 'list') {
    return (
      <article className="group bg-white border border-[#EFE0E7] hover:border-[#FF8DB7] rounded-2xl overflow-hidden transition-colors flex flex-col sm:flex-row">
        <button
          type="button"
          onClick={() => onViewProfile(provider.id)}
          className="relative sm:w-52 aspect-[4/3] sm:aspect-auto shrink-0 overflow-hidden text-left"
        >
          <SafeImage
            src={primaryPhoto}
            alt={`${provider.displayName} in ${provider.neighborhood}`}
            fallbackName={provider.displayName}
            isDiscreet={provider.isDiscreetPortfolio}
            className="w-full h-full transition-transform duration-500 group-hover:scale-103"
          />
        </button>

        <div className="flex-1 p-5 flex flex-col justify-between gap-4 min-w-0">
          <div>
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => onViewProfile(provider.id)}
                className="text-left min-w-0"
              >
                <h3 className="font-display text-xl font-semibold text-[#25131F] group-hover:text-[#D91F55] transition-colors inline-flex items-center gap-1.5">
                  <span className="truncate">
                    {provider.displayName}, {provider.age}
                  </span>
                  {provider.verificationStatus === 'verified' && (
                    <BadgeCheck className="w-4.5 h-4.5 text-[#F42E85] shrink-0" aria-label="Verified identity" />
                  )}
                </h3>
              </button>
              <button
                type="button"
                onClick={() => onToggleSave(provider.id)}
                className={`min-w-[40px] min-h-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-lg transition-colors ${
                  isSaved ? 'text-[#F42E85]' : 'text-[#6B5362] hover:text-[#25131F]'
                }`}
                aria-label={isSaved ? 'Remove from saved' : 'Save profile'}
              >
                <Bookmark className={`w-4.5 h-4.5 ${isSaved ? 'fill-[#F42E85]' : ''}`} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B5362] mt-1">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {provider.neighborhood} · ~{distanceKm} km
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#25131F] font-medium tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#F42E85] text-[#F42E85]" />
                {provider.rating.toFixed(2)} ({provider.reviewCount})
              </span>
              <span aria-hidden="true">·</span>
              <span className={provider.isOnline ? 'text-emerald-700 font-medium' : 'text-[#6B5362]'}>
                {provider.availabilityLabel}
              </span>
            </div>

            <p className="text-sm text-[#6B5362] mt-3 leading-relaxed line-clamp-2">
              {provider.shortBio}
            </p>

            <p className="text-xs text-[#6B5362] mt-2.5">
              {provider.categories.join(' · ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE0E7]">
            <p className="text-sm text-[#25131F] tabular-nums">
              <span className="font-semibold text-base">
                {formatCurrency(provider.startingPriceKes, currency)}
              </span>
              <span className="text-[#6B5362] text-xs"> / hr starting</span>
            </p>
            <div className="flex items-center gap-2">
              {onMessage && (
                <button
                  type="button"
                  onClick={() => onMessage(provider.id)}
                  className="h-10 px-3.5 rounded-xl border border-[#EFE0E7] hover:border-[#F42E85] text-xs font-semibold text-[#25131F] hover:bg-[#FFF8FB] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#F42E85]" />
                  Message
                </button>
              )}
              <button
                type="button"
                onClick={() => onViewProfile(provider.id)}
                className="h-10 px-4 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#25131F] hover:bg-[#FFF8FB] transition-colors whitespace-nowrap"
              >
                View profile
              </button>
              {onBookNow && (
                <button
                  type="button"
                  onClick={() => onBookNow(provider.id)}
                  className="h-10 px-4 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Book now
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group bg-white border border-[#EEE6E9] hover:border-[#D9A4B5] rounded-[20px] overflow-hidden transition-all shadow-[0_5px_18px_rgba(53,25,35,0.07)] hover:shadow-[0_10px_28px_rgba(53,25,35,0.12)] flex flex-col">
      <div className="relative aspect-[1/1.04] sm:aspect-[4/4.7] overflow-hidden bg-[#FCE7EF]">
        <button
          type="button"
          onClick={() => onViewProfile(provider.id)}
          className="w-full h-full block text-left"
        >
          <SafeImage
            src={primaryPhoto}
            alt={`${provider.displayName} — ${provider.neighborhood}`}
            fallbackName={provider.displayName}
            isDiscreet={provider.isDiscreetPortfolio}
            className="w-full h-full transition-transform duration-500 group-hover:scale-104"
          />
        </button>

        {provider.isOnline && (
          <span
            className="absolute top-3 left-3 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white shadow"
            aria-label="Available now"
            title="Available now"
          />
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(provider.id);
          }}
          className="absolute top-2.5 right-2.5 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#9F3154] backdrop-blur-md flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,.12)] transition-colors"
          aria-label={isSaved ? 'Remove from saved' : 'Save companion'}
        >
            <Heart
            className={`w-4.5 h-4.5 ${isSaved ? 'fill-[#C13F69] text-[#C13F69]' : 'text-[#351923]'}`}
          />
        </button>
      </div>

      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between gap-2 sm:gap-3">
        <div>
          <button
            type="button"
            onClick={() => onViewProfile(provider.id)}
            className="w-full text-left text-[13px] sm:text-base font-semibold leading-tight text-[#25131F] truncate inline-flex items-center gap-1"
          >
            <span className="truncate">{provider.displayName}, {provider.age}</span>
            {provider.verificationStatus === 'verified' && (
              <BadgeCheck className="w-4 h-4 text-[#F42E85] shrink-0" aria-label="Verified" />
            )}
          </button>
          <p className="text-[10px] sm:text-xs text-[#6B5362] mt-1 truncate">
            {provider.neighborhood} · {distanceKm} km
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] sm:text-xs">
            <span className="inline-flex items-center gap-1 text-[#25131F] font-medium tabular-nums">
              <Star className="w-3 h-3 fill-[#F42E85] text-[#F42E85]" />
              {provider.rating.toFixed(1)}
            </span>
            <span className={provider.isOnline ? 'text-emerald-700 font-medium' : 'text-[#6B5362]'}>
              {provider.isOnline ? 'Available' : provider.availabilityLabel}
            </span>
          </div>
          <p className="text-[10px] sm:text-xs text-[#6B5362] mt-2 leading-relaxed line-clamp-2">
            {provider.shortBio}
          </p>
          <p className="text-[10px] sm:text-xs text-[#6B5362] mt-1.5 truncate">
            {formatCurrency(provider.startingPriceKes, currency)}/hr · {provider.categories[0] ?? 'Companionship'}
          </p>
        </div>

        <div className="flex items-center justify-between gap-1.5 pt-1.5 sm:pt-2.5 border-t border-[#EFE0E7] text-xs">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 w-full">
            {onMessage && (
              <button
                type="button"
                onClick={() => onMessage(provider.id)}
                className="h-8 px-2 sm:px-2.5 rounded-full bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap flex-1"
              >
                <MessageCircle className="w-3.5 h-3.5" /> <span>Message</span>
              </button>
            )}
            {onBookNow ? (
              <button
                type="button"
                onClick={() => onBookNow(provider.id)}
                className="h-8 px-2 sm:px-2.5 rounded-full border border-[#E7D8DE] bg-white text-[#49323D] font-semibold hover:border-[#C13F69] hover:bg-[#FBF6F8] whitespace-nowrap flex-1"
              >
                Book
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onViewProfile(provider.id)}
                className="h-8 px-2 sm:px-2.5 rounded-full border border-[#F2DFE8] text-[#25131F] font-semibold hover:bg-[#FFF8FB] whitespace-nowrap flex-1"
              >
                View
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
