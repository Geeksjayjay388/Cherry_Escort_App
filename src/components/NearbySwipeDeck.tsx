import React, { useMemo, useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import {
  BadgeCheck,
  CalendarPlus,
  Heart,
  Info,
  MapPin,
  MessageCircle,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import { ProviderProfile } from '../types';
import { useCherry } from '../hooks/useCherry';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { SafeImage } from './SafeImage';

interface NearbySwipeDeckProps {
  providers: ProviderProfile[];
  onViewProfile: (providerId: string) => void;
  onMessage: (providerId: string) => void;
  onBookNow: (providerId: string) => void;
}

function SwipeableCard({
  provider,
  distanceKm,
  isTop,
  onSwipe,
  onViewProfile,
  onMessage,
  currency,
}: {
  provider: ProviderProfile;
  distanceKm: number;
  isTop: boolean;
  onSwipe: (direction: 'left' | 'right') => void;
  onViewProfile: (id: string) => void;
  onMessage: (id: string) => void;
  currency: 'KES' | 'USD';
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const likeOpacity = useTransform(x, [30, 120], [0, 1]);
  const passOpacity = useTransform(x, [-120, -30], [1, 0]);

  return (
    <motion.div
      style={isTop ? { x, rotate } : undefined}
      drag={isTop ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, info) => {
        if (!isTop) return;
        if (info.offset.x > 105 || info.velocity.x > 500) {
          onSwipe('right');
        } else if (info.offset.x < -105 || info.velocity.x < -500) {
          onSwipe('left');
        }
      }}
      initial={{ scale: isTop ? 1 : 0.96, y: isTop ? 0 : 10, opacity: isTop ? 1 : 0.7 }}
      animate={{ scale: isTop ? 1 : 0.96, y: isTop ? 0 : 10, opacity: isTop ? 1 : 0.75 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className={`absolute inset-0 rounded-3xl overflow-hidden border border-[#EFE0E7] bg-[#25131F] shadow-xl select-none ${
        isTop ? 'z-20 cursor-grab active:cursor-grabbing' : 'z-10 pointer-events-none'
      }`}
    >
      <SafeImage
        src={getPrimaryPhoto(provider)}
        alt={`${provider.displayName} in ${provider.neighborhood}`}
        fallbackName={provider.displayName}
        isDiscreet={provider.isDiscreetPortfolio}
        className="w-full h-full object-cover"
      />

      {/* Gradient readability overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#25131F] via-[#25131F]/35 to-transparent pointer-events-none" />

      {/* Swipe Stamp Indicators */}
      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeOpacity }}
            className="absolute top-6 left-6 px-4 py-1.5 rounded-xl border-2 border-emerald-400 bg-emerald-500/20 backdrop-blur-xs text-emerald-200 font-bold tracking-wider text-sm -rotate-12 pointer-events-none"
          >
            CONNECT
          </motion.div>
          <motion.div
            style={{ opacity: passOpacity }}
            className="absolute top-6 right-6 px-4 py-1.5 rounded-xl border-2 border-rose-400 bg-rose-500/20 backdrop-blur-xs text-rose-200 font-bold tracking-wider text-sm rotate-12 pointer-events-none"
          >
            PASS
          </motion.div>
        </>
      )}

      {/* Top row: proximity + rate */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#25131F]/75 backdrop-blur-md text-white text-xs font-medium border border-white/15">
          <MapPin className="w-3.5 h-3.5 text-[#FF8DB7]" />
          {provider.neighborhood} · ~{distanceKm} km
        </span>
        <span className="px-3 py-1 rounded-xl bg-white/95 text-[#25131F] text-xs font-semibold tabular-nums shadow-sm">
          {formatCurrency(provider.startingPriceKes, currency)}/hr
        </span>
      </div>

      {/* Bottom companion summary & quick chat trigger */}
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white space-y-2.5">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-2xl sm:text-3xl font-semibold leading-tight inline-flex items-center gap-1.5">
              <span className="truncate">
                {provider.displayName}, {provider.age}
              </span>
              {provider.verificationStatus === 'verified' && (
                <BadgeCheck className="w-5 h-5 text-[#FF8DB7] shrink-0" />
              )}
            </h3>
            <p className="text-xs text-[#FF8DB7] font-medium mt-0.5 truncate">
              {provider.headline}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold bg-white/15 backdrop-blur-xs px-2.5 py-1 rounded-lg tabular-nums shrink-0">
            <Star className="w-3.5 h-3.5 fill-[#FF8DB7] text-[#FF8DB7]" />
            {provider.rating.toFixed(2)}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-white/85 leading-relaxed line-clamp-2">
          {provider.shortBio}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-white/75 truncate">
            {provider.availabilityLabel} · {provider.languages.slice(0, 2).join(', ')}
          </span>
          <div
            className="flex items-center gap-1.5 shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMessage(provider.id);
              }}
              className="h-8 px-3 rounded-xl bg-white/18 hover:bg-white/28 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5 border border-white/20 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#FF8DB7]" />
              Text now
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onViewProfile(provider.id);
              }}
              className="h-8 px-3 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <Info className="w-3.5 h-3.5" />
              Profile
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function NearbySwipeDeck({
  providers,
  onViewProfile,
  onMessage,
  onBookNow,
}: NearbySwipeDeckProps) {
  const { currency, getProviderDistanceKm, recordSwipe, swipes } = useCherry();
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [recentMatch, setRecentMatch] = useState<ProviderProfile | null>(null);

  // Sort closest first, skipping profiles passed/liked in current session
  const deck = useMemo(() => {
    const swipedThisSession = new Set(dismissedIds);
    const ordered = [...providers].sort(
      (a, b) => getProviderDistanceKm(a) - getProviderDistanceKm(b)
    );
    const remaining = ordered.filter((p) => !swipedThisSession.has(p.id));
    // Prioritize unswiped profiles from Firestore first
    const seenMap: Record<string, boolean> = {};
    for (const s of swipes) seenMap[s.providerId] = true;
    return [
      ...remaining.filter((p) => !seenMap[p.id]),
      ...remaining.filter((p) => seenMap[p.id]),
    ];
  }, [providers, dismissedIds, getProviderDistanceKm, swipes]);

  const topProvider = deck[0] ?? null;
  const nextProvider = deck[1] ?? null;

  const handleSwipe = (direction: 'left' | 'right') => {
    if (!topProvider) return;
    const swiped = topProvider;
    setDismissedIds((prev) => [...prev, swiped.id]);
    void recordSwipe(swiped.id, direction);
    if (direction === 'right') {
      setRecentMatch(swiped);
    }
  };

  if (providers.length === 0) return null;

  return (
    <div className="space-y-4">
      {/* Match quick-action strip when user swipes right */}
      {recentMatch && (
        <div className="rounded-2xl bg-[#25131F] text-white p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={getPrimaryPhoto(recentMatch)}
              alt={recentMatch.displayName}
              fallbackName={recentMatch.displayName}
              className="w-10 h-10 rounded-full shrink-0 border border-[#FF8DB7]/50"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#FF8DB7]">Saved to favorites</p>
              <p className="text-sm font-medium truncate">
                Say hello to {recentMatch.displayName} in {recentMatch.neighborhood}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onMessage(recentMatch.id)}
              className="h-9 px-3.5 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Text now
            </button>
            <button
              type="button"
              onClick={() => setRecentMatch(null)}
              className="p-1.5 text-white/65 hover:text-white"
              aria-label="Close match banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {!topProvider ? (
        <div className="max-w-md mx-auto bg-white border border-[#EFE0E7] rounded-3xl p-8 text-center space-y-4">
          <p className="font-display text-2xl font-semibold text-[#25131F]">
            You’ve browsed everyone nearby
          </p>
          <p className="text-xs text-[#6B5362] leading-relaxed">
            Revisit all Nairobi companions across Westlands, Kilimani, Riverside, Lavington, and Karen anytime.
          </p>
          <button
            type="button"
            onClick={() => setDismissedIds([])}
            className="h-11 px-5 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Browse deck again
          </button>
        </div>
      ) : (
        <div className="max-w-md mx-auto space-y-4">
          <div className="relative w-full aspect-[3/4] max-h-[500px]">
            {nextProvider && (
              <SwipeableCard
                key={nextProvider.id}
                provider={nextProvider}
                distanceKm={getProviderDistanceKm(nextProvider)}
                isTop={false}
                onSwipe={() => {}}
                onViewProfile={onViewProfile}
                onMessage={onMessage}
                currency={currency}
              />
            )}
            <SwipeableCard
              key={topProvider.id}
              provider={topProvider}
              distanceKm={getProviderDistanceKm(topProvider)}
              isTop
              onSwipe={handleSwipe}
              onViewProfile={onViewProfile}
              onMessage={onMessage}
              currency={currency}
            />
          </div>

          {/* Tactile Tinder-style action controls */}
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => handleSwipe('left')}
              className="w-14 h-14 rounded-full bg-white border border-[#EFE0E7] hover:border-rose-300 text-[#6B5362] hover:text-[#D91F55] shadow-md flex items-center justify-center transition-transform active:scale-95"
              aria-label="Pass"
              title="Swipe left (Pass)"
            >
              <X className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => onMessage(topProvider.id)}
              className="w-12 h-12 rounded-full bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-[#25131F] shadow-sm flex items-center justify-center transition-transform active:scale-95"
              aria-label={`Message ${topProvider.displayName}`}
              title="Send message"
            >
              <MessageCircle className="w-5 h-5 text-[#F42E85]" />
            </button>

            <button
              type="button"
              onClick={() => onBookNow(topProvider.id)}
              className="w-12 h-12 rounded-full bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-[#25131F] shadow-sm flex items-center justify-center transition-transform active:scale-95"
              aria-label={`Book ${topProvider.displayName}`}
              title="Request booking"
            >
              <CalendarPlus className="w-5 h-5 text-[#25131F]" />
            </button>

            <button
              type="button"
              onClick={() => handleSwipe('right')}
              className="w-14 h-14 rounded-full bg-[#F42E85] hover:bg-[#D91F55] text-white shadow-lg shadow-[#F42E85]/30 flex items-center justify-center transition-transform active:scale-95"
              aria-label="Save and connect"
              title="Swipe right (Save & Connect)"
            >
              <Heart className="w-6 h-6 fill-white" />
            </button>
          </div>

          <p className="text-center text-[11px] text-[#6B5362]">
            Drag card left to pass or right to save &amp; chat · {deck.length} nearby in Nairobi
          </p>
        </div>
      )}
    </div>
  );
}
