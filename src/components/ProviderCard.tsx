import React from 'react';
import { motion } from 'motion/react';
import {
  BadgeCheck,
  Bookmark,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Star,
} from 'lucide-react';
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

const IOS_SPRING = { type: 'spring', stiffness: 360, damping: 28 } as const;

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

  const highlightCopy =
    provider.headline?.trim() ||
    provider.services[0]?.title ||
    'Thoughtful company & private evenings';
  const bioCopy =
    provider.shortBio?.trim() ||
    provider.fullBio?.trim() ||
    `Available in ${provider.neighborhood} for curated dining, events, and relaxed conversation.`;
  const languageSummary =
    provider.languages.length > 0 ? provider.languages.slice(0, 2).join(' & ') : 'English';
  const categorySummary =
    provider.categories.length > 0
      ? provider.categories.slice(0, 2).join(' · ')
      : 'Companionship';

  if (layout === 'list') {
    return (
      <motion.article
        whileHover={{ y: -2 }}
        transition={IOS_SPRING}
        className="group bg-white border border-[#EDE3E7] hover:border-[#D9A4B5] rounded-[24px] overflow-hidden shadow-[0_10px_28px_-12px_rgba(53,25,35,0.1)] hover:shadow-[0_18px_38px_-12px_rgba(143,41,78,0.16)] flex flex-col sm:flex-row"
      >
        <button
          type="button"
          onClick={() => onViewProfile(provider.id)}
          className="relative sm:w-60 aspect-[4/3.2] sm:aspect-auto shrink-0 overflow-hidden text-left bg-[#25131F]"
        >
          <SafeImage
            src={primaryPhoto}
            alt={`${provider.displayName} in ${provider.neighborhood}`}
            fallbackName={provider.displayName}
            isDiscreet={provider.isDiscreetPortfolio}
            className="w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F0E18]/80 via-transparent to-transparent pointer-events-none" />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/35 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold border border-white/15 tabular-nums">
              <Star className="w-3 h-3 fill-[#FFB5CD] text-[#FFB5CD]" />
              {provider.rating.toFixed(2)}
            </span>
            <span className="rounded-full bg-white/95 text-[#351923] px-2.5 py-1 text-[11px] font-semibold tabular-nums shadow-xs">
              {formatCurrency(provider.startingPriceKes, currency)}/hr
            </span>
          </div>
        </button>

        <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => onViewProfile(provider.id)}
                className="text-left min-w-0"
              >
                <h3 className="font-display text-xl sm:text-[22px] font-semibold text-[#351923] group-hover:text-[#9F3154] transition-colors inline-flex items-center gap-1.5 tracking-[-0.025em]">
                  {provider.verificationStatus === 'verified' && (
                    <BadgeCheck className="w-5 h-5 text-[#1D9BF0] shrink-0" aria-label="Verified identity" />
                  )}
                  <span className="truncate">
                    {provider.displayName}, {provider.age}
                  </span>
                </h3>
                <p className="text-sm font-semibold text-[#9F3154] mt-0.5 line-clamp-1">
                  {highlightCopy}
                </p>
              </button>
              <button
                type="button"
                onClick={() => onToggleSave(provider.id)}
                className={`min-w-[40px] min-h-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-full transition-colors ${
                  isSaved ? 'text-[#C13F69] bg-[#F7E9ED]' : 'text-[#8D8187] hover:text-[#351923] hover:bg-[#FAF4F6]'
                }`}
                aria-label={isSaved ? 'Remove from saved' : 'Save profile'}
              >
                <Bookmark className={`w-4.5 h-4.5 ${isSaved ? 'fill-[#C13F69]' : ''}`} />
              </button>
            </div>

            <p className="text-[13.5px] text-[#53424B] leading-relaxed line-clamp-2">
              {bioCopy}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7D6976] pt-0.5">
              <span className="inline-flex items-center gap-1 font-medium text-[#351923]">
                <MapPin className="w-3.5 h-3.5 text-[#C13F69]" />
                {provider.neighborhood} · ~{distanceKm} km
              </span>
              <span aria-hidden="true">·</span>
              {provider.isOnline ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Available now
                </span>
              ) : (
                <span className="text-[#7D6976]">{provider.availabilityLabel}</span>
              )}
              <span aria-hidden="true">·</span>
              <span className="truncate">{categorySummary}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-[#F2EAEF]">
            <p className="text-xs text-[#7D6976] inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#9F3154]" />
              <span>{provider.responseTime || 'Replies fast'} · Speaks {languageSummary}</span>
            </p>
            <div className="flex items-center gap-2">
              {onMessage && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onMessage(provider.id)}
                  className="h-10 px-4 rounded-[13px] bg-[#F7E9ED] hover:bg-[#C13F69] text-[#8F294E] hover:text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Message
                </motion.button>
              )}
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => onViewProfile(provider.id)}
                className="h-10 px-4 rounded-[13px] border border-[#E8DCE1] bg-white text-xs font-semibold text-[#351923] hover:border-[#C13F69] transition-colors whitespace-nowrap"
              >
                Profile
              </motion.button>
              {onBookNow && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => onBookNow(provider.id)}
                  className="h-10 px-4 rounded-[13px] bg-[#351923] hover:bg-[#9F3154] text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-xs"
                >
                  Book now
                </motion.button>
              )}
            </div>
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={IOS_SPRING}
      className="group bg-white border border-[#EDE3E7] hover:border-[#D9A4B5] rounded-[24px] overflow-hidden shadow-[0_10px_28px_-12px_rgba(53,25,35,0.12)] hover:shadow-[0_20px_42px_-12px_rgba(143,41,78,0.2)] flex flex-col"
    >
      {/* Editorial Portrait Stage */}
      <div className="relative aspect-[4/4.6] overflow-hidden bg-[#25131F]">
        <button
          type="button"
          onClick={() => onViewProfile(provider.id)}
          className="w-full h-full block text-left focus:outline-none"
          aria-label={`View ${provider.displayName}'s profile`}
        >
          <SafeImage
            src={primaryPhoto}
            alt={`${provider.displayName} — ${provider.neighborhood}`}
            fallbackName={provider.displayName}
            isDiscreet={provider.isDiscreetPortfolio}
            className="w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.045]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1D0B15]/92 via-[#1D0B15]/28 to-transparent pointer-events-none" />
        </button>

        {/* Top frosted HUD */}
        <div className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 right-2.5 sm:right-3 flex items-center justify-between gap-2 pointer-events-none">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full backdrop-blur-xl px-2.5 py-1 text-[10px] sm:text-[11px] font-medium text-white shadow-xs border ${
              provider.isOnline
                ? 'bg-emerald-950/55 border-emerald-300/45'
                : 'bg-black/32 border-white/20'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                provider.isOnline
                  ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                  : 'bg-white/60'
              }`}
            />
            <span>{provider.isOnline ? 'Available now' : provider.availabilityLabel}</span>
          </div>

          <motion.button
            whileTap={{ scale: 0.86 }}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(provider.id);
            }}
            className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/28 hover:bg-white text-white hover:text-[#C13F69] backdrop-blur-xl border border-white/25 flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.2)] transition-colors"
            aria-label={isSaved ? 'Remove from saved' : 'Save companion'}
          >
            <Heart
              className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${
                isSaved ? 'fill-[#FF4D88] text-[#FF4D88]' : 'text-current'
              }`}
            />
          </motion.button>
        </div>

        {/* Bottom portrait identity + rate */}
        <button
          type="button"
          onClick={() => onViewProfile(provider.id)}
          className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-left text-white focus:outline-none"
        >
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-[17px] sm:text-[21px] font-semibold leading-tight tracking-[-0.025em] flex items-center gap-1.5">
                {provider.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#1D9BF0] shrink-0" aria-label="Verified" />
                )}
                <span className="truncate">
                  {provider.displayName}, {provider.age}
                </span>
              </h3>
              <p className="text-[11px] sm:text-xs text-white/85 mt-0.5 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-[#FFB3CA] shrink-0" />
                <span className="truncate">
                  {provider.neighborhood} · {distanceKm} km
                </span>
              </p>
            </div>

            <div className="text-right shrink-0">
              <p className="text-[11px] sm:text-xs font-semibold text-white tabular-nums inline-flex items-center gap-1 justify-end">
                <Star className="w-3 h-3 fill-[#FFB3CA] text-[#FFB3CA]" />
                {provider.rating.toFixed(1)}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#FFD5E2] tabular-nums">
                {formatCurrency(provider.startingPriceKes, currency)}/hr
              </p>
            </div>
          </div>
        </button>
      </div>

      {/* Editorial Body */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onViewProfile(provider.id)}
            className="w-full text-left focus:outline-none"
          >
            <p className="text-[13px] sm:text-[14.5px] font-semibold text-[#351923] group-hover:text-[#9F3154] transition-colors leading-snug line-clamp-1">
              {highlightCopy}
            </p>
          </button>

          <p className="text-[11.5px] sm:text-[13px] text-[#5F4B55] leading-[1.45] line-clamp-2">
            {bioCopy}
          </p>

          <p className="text-[10.5px] sm:text-[11.5px] font-medium text-[#8F294E] pt-0.5 truncate">
            {categorySummary} · {languageSummary}
          </p>
        </div>

        {/* Tactile iOS Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 pt-2.5 border-t border-[#F3EBEE]">
          {onMessage && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => onMessage(provider.id)}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-[13px] bg-[#F7E9ED] hover:bg-[#C13F69] text-[#8F294E] hover:text-white text-[12px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap flex-1"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Message</span>
            </motion.button>
          )}
          {onBookNow ? (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => onBookNow(provider.id)}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-[13px] bg-[#351923] hover:bg-[#9F3154] text-white text-[12px] sm:text-xs font-semibold transition-colors whitespace-nowrap flex-1 shadow-xs"
            >
              Book
            </motion.button>
          ) : (
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => onViewProfile(provider.id)}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-[13px] border border-[#E7D8DE] bg-white hover:border-[#C13F69] text-[#351923] text-[12px] sm:text-xs font-semibold transition-colors whitespace-nowrap flex-1"
            >
              Profile
            </motion.button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
