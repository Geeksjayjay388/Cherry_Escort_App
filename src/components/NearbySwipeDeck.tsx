import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react';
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

const IOS_SPRING = { type: 'spring', stiffness: 320, damping: 27 } as const;

const SWIPE_CARD_VARIANTS = {
  exit: (dir: number) => ({
    x: (dir || 1) * 380,
    rotate: (dir || 1) * 18,
    opacity: 0,
    scale: 0.94,
    transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] as const },
  }),
};

function SwipeableCard({
  provider,
  distanceKm,
  stackIndex,
  onSwipe,
  onViewProfile,
  onMessage,
  currency,
}: {
  provider: ProviderProfile;
  distanceKm: number;
  stackIndex: number;
  onSwipe: (direction: 'left' | 'right') => void;
  onViewProfile: (id: string) => void;
  onMessage: (id: string) => void;
  currency: 'KES' | 'USD';
}) {
  const isTop = stackIndex === 0;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-14, 14]);
  const likeOpacity = useTransform(x, [25, 115], [0, 1]);
  const passOpacity = useTransform(x, [-115, -25], [1, 0]);

  const highlightCopy =
    provider.headline?.trim() ||
    provider.services[0]?.title ||
    'Curated company & private evenings';
  const bioCopy =
    provider.shortBio?.trim() ||
    provider.fullBio?.trim() ||
    `Available around ${provider.neighborhood} for dining, events, and relaxed conversation.`;

  const targetScale = 1 - stackIndex * 0.045;
  const targetY = stackIndex * 14;
  const targetOpacity = 1 - stackIndex * 0.16;

  return (
    <motion.div
      variants={SWIPE_CARD_VARIANTS}
      style={isTop ? { x, rotate, zIndex: 30 - stackIndex } : { zIndex: 30 - stackIndex }}
      drag={isTop ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.88}
      onDragEnd={(_, info) => {
        if (!isTop) return;
        if (info.offset.x > 100 || info.velocity.x > 480) {
          onSwipe('right');
        } else if (info.offset.x < -100 || info.velocity.x < -480) {
          onSwipe('left');
        }
      }}
      initial={{
        scale: Math.max(0.86, targetScale - 0.03),
        y: targetY + 12,
        opacity: 0,
      }}
      animate={{
        scale: targetScale,
        y: targetY,
        opacity: targetOpacity,
      }}
      exit="exit"
      transition={IOS_SPRING}
      className={`absolute inset-0 rounded-[30px] overflow-hidden border border-white/25 bg-[#25131F] shadow-[0_24px_54px_-16px_rgba(37,19,31,0.45)] select-none ${
        isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
    >
      <SafeImage
        src={getPrimaryPhoto(provider)}
        alt={`${provider.displayName} in ${provider.neighborhood}`}
        fallbackName={provider.displayName}
        isDiscreet={provider.isDiscreetPortfolio}
        className="w-full h-full object-cover"
      />

      {/* Rich iOS plum readability scrim */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#1B0A14]/96 via-[#25131F]/42 to-black/18 pointer-events-none" />

      {/* Swipe Stamp Indicators */}
      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeOpacity }}
            className="absolute top-7 left-6 px-4 py-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-500/25 backdrop-blur-md text-emerald-100 font-bold tracking-wider text-sm -rotate-12 pointer-events-none shadow-lg"
          >
            CONNECT
          </motion.div>
          <motion.div
            style={{ opacity: passOpacity }}
            className="absolute top-7 right-6 px-4 py-1.5 rounded-2xl border-2 border-rose-300 bg-rose-500/25 backdrop-blur-md text-rose-100 font-bold tracking-wider text-sm rotate-12 pointer-events-none shadow-lg"
          >
            PASS
          </motion.div>
        </>
      )}

      {/* Top row: proximity + rate */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-xl text-white text-xs font-medium border border-white/20 shadow-xs">
          <MapPin className="w-3.5 h-3.5 text-[#FFB3CA]" />
          {provider.neighborhood} · ~{distanceKm} km
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-[#351923] text-xs font-semibold tabular-nums shadow-sm">
          {provider.isOnline && (
            <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
          {formatCurrency(provider.startingPriceKes, currency)}/hr
        </span>
      </div>

      {/* Bottom editorial iOS sheet */}
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
        <div className="rounded-[22px] bg-[#24101B]/68 backdrop-blur-xl border border-white/15 p-4 sm:p-4.5 space-y-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-display text-2xl sm:text-[28px] font-semibold leading-tight tracking-[-0.03em] inline-flex items-center gap-1.5">
                <span className="truncate">
                  {provider.displayName}, {provider.age}
                </span>
                {provider.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-5 h-5 text-[#1D9BF0] shrink-0" aria-label="Verified companion" />
                )}
              </h3>
              <p className="text-[13px] text-[#FFB3CA] font-semibold mt-0.5 line-clamp-1">
                {highlightCopy}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold bg-white/15 backdrop-blur-md border border-white/15 px-2.5 py-1 rounded-full tabular-nums shrink-0">
              <Star className="w-3.5 h-3.5 fill-[#FFB3CA] text-[#FFB3CA]" />
              {provider.rating.toFixed(2)}
            </span>
          </div>

          <p className="text-[13px] text-white/90 leading-[1.45] line-clamp-2 sm:line-clamp-3">
            {bioCopy}
          </p>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/12">
            <span className="text-[11px] text-white/75 truncate">
              {provider.availabilityLabel}
              {provider.languages.length > 0
                ? ` · ${provider.languages.slice(0, 2).join(', ')}`
                : ''}
            </span>
            <div
              className="flex items-center gap-1.5 shrink-0"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMessage(provider.id);
                }}
                className="h-9 px-3 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-md text-white text-xs font-semibold inline-flex items-center gap-1.5 border border-white/20 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#FFB3CA]" />
                Text now
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewProfile(provider.id);
                }}
                className="h-9 px-3.5 rounded-full bg-[#C13F69] hover:bg-[#9F3154] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors shadow-sm"
              >
                <Info className="w-3.5 h-3.5" />
                Profile
              </motion.button>
            </div>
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
  const [exitDirection, setExitDirection] = useState<-1 | 1>(1);

  const deck = useMemo(() => {
    const swipedThisSession = new Set(dismissedIds);
    const ordered = [...providers].sort(
      (a, b) => getProviderDistanceKm(a) - getProviderDistanceKm(b)
    );
    const remaining = ordered.filter((p) => !swipedThisSession.has(p.id));
    const seenMap: Record<string, boolean> = {};
    for (const s of swipes) seenMap[s.providerId] = true;
    return [
      ...remaining.filter((p) => !seenMap[p.id]),
      ...remaining.filter((p) => seenMap[p.id]),
    ];
  }, [providers, dismissedIds, getProviderDistanceKm, swipes]);

  const visibleStack = deck.slice(0, 3);
  const topProvider = visibleStack[0] ?? null;

  const handleSwipe = (direction: 'left' | 'right') => {
    if (!topProvider) return;
    const swiped = topProvider;
    setExitDirection(direction === 'right' ? 1 : -1);
    setDismissedIds((prev) => [...prev, swiped.id]);
    void recordSwipe(swiped.id, direction);
    if (direction === 'right') {
      setRecentMatch(swiped);
    }
  };

  if (providers.length === 0) return null;

  return (
    <div className="space-y-4">
      <AnimatePresence>
        {recentMatch && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={IOS_SPRING}
            className="max-w-md mx-auto rounded-[22px] bg-[#25131F]/95 backdrop-blur-xl text-white p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_14px_34px_rgba(37,19,31,0.28)] border border-white/10"
          >
            <div className="flex items-center gap-3 min-w-0">
              <SafeImage
                src={getPrimaryPhoto(recentMatch)}
                alt={recentMatch.displayName}
                fallbackName={recentMatch.displayName}
                className="w-10 h-10 rounded-full shrink-0 border border-[#FFB3CA]/60"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FFB3CA]">
                  Saved to favorites
                </p>
                <p className="text-sm font-medium truncate">
                  Say hello to {recentMatch.displayName}{recentMatch.verificationStatus === 'verified' && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />} in {recentMatch.neighborhood}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => onMessage(recentMatch.id)}
                className="h-9 px-3.5 rounded-full bg-[#C13F69] hover:bg-[#9F3154] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Text now
              </motion.button>
              <button
                type="button"
                onClick={() => setRecentMatch(null)}
                className="p-1.5 text-white/65 hover:text-white rounded-full"
                aria-label="Close match banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!topProvider ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={IOS_SPRING}
          className="max-w-md mx-auto bg-white border border-[#EDE3E7] rounded-[28px] p-9 text-center space-y-4 shadow-[0_14px_38px_-14px_rgba(53,25,35,0.12)]"
        >
          <p className="font-display text-2xl font-semibold text-[#351923]">
            You’ve browsed everyone nearby
          </p>
          <p className="text-sm text-[#7D6976] leading-relaxed">
            Revisit companions from across Kenya anytime or refine your filters above.
          </p>
          <motion.button
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => setDismissedIds([])}
            className="h-11 px-6 rounded-full bg-[#C13F69] hover:bg-[#9F3154] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm"
          >
            <RotateCcw className="w-4 h-4" />
            Browse deck again
          </motion.button>
        </motion.div>
      ) : (
        <div className="max-w-[430px] mx-auto space-y-5 pt-1">
          <div className="relative w-full aspect-[3/4.15] max-h-[530px]">
            <AnimatePresence mode="popLayout" custom={exitDirection}>
              {[...visibleStack].reverse().map((provider) => {
                const stackIndex = visibleStack.findIndex((item) => item.id === provider.id);
                return (
                  <SwipeableCard
                    key={provider.id}
                    provider={provider}
                    distanceKm={getProviderDistanceKm(provider)}
                    stackIndex={stackIndex}
                    onSwipe={handleSwipe}
                    onViewProfile={onViewProfile}
                    onMessage={onMessage}
                    currency={currency}
                  />
                );
              })}
            </AnimatePresence>
          </div>

          {/* Tactile iOS Spring Control Bar */}
          <div className="flex items-center justify-center gap-4 pt-1">
            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              type="button"
              onClick={() => handleSwipe('left')}
              className="w-14 h-14 rounded-full bg-white border border-[#EDE3E7] hover:border-rose-300 text-[#6B5362] hover:text-[#9F3154] shadow-[0_8px_22px_rgba(53,25,35,0.1)] flex items-center justify-center"
              aria-label="Pass"
              title="Swipe left (Pass)"
            >
              <X className="w-6 h-6" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              type="button"
              onClick={() => onMessage(topProvider.id)}
              className="w-12 h-12 rounded-full bg-white border border-[#EDE3E7] hover:border-[#C13F69] text-[#351923] shadow-[0_6px_18px_rgba(53,25,35,0.08)] flex items-center justify-center"
              aria-label={`Message ${topProvider.displayName}`}
              title="Send message"
            >
              <MessageCircle className="w-5 h-5 text-[#C13F69]" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              type="button"
              onClick={() => onBookNow(topProvider.id)}
              className="w-12 h-12 rounded-full bg-white border border-[#EDE3E7] hover:border-[#C13F69] text-[#351923] shadow-[0_6px_18px_rgba(53,25,35,0.08)] flex items-center justify-center"
              aria-label={`Book ${topProvider.displayName}`}
              title="Request booking"
            >
              <CalendarPlus className="w-5 h-5 text-[#351923]" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              type="button"
              onClick={() => handleSwipe('right')}
              className="w-14 h-14 rounded-full bg-gradient-to-br from-[#D14B78] to-[#9F3154] text-white shadow-[0_12px_28px_rgba(159,49,84,0.38)] flex items-center justify-center"
              aria-label="Save and connect"
              title="Swipe right (Save & Connect)"
            >
              <Heart className="w-6 h-6 fill-white" />
            </motion.button>
          </div>

          <p className="text-center text-xs text-[#7D6976] tabular-nums">
            Drag card left to pass or right to save &amp; chat · {deck.length} nearby
          </p>
        </div>
      )}
    </div>
  );
}
