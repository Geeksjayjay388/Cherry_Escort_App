import React, { useState } from 'react';
import {
  BadgeCheck,
  LocateFixed,
  Lock,
  Minus,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { ProviderProfile } from '../types';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { SafeImage } from './SafeImage';

interface MiamiMapProps {
  providers: ProviderProfile[];
  selectedProviderId?: string | null;
  onSelectProvider?: (providerId: string) => void;
  onViewProfile: (providerId: string) => void;
  onBookNow?: (providerId: string) => void;
  heightClass?: string;
  compact?: boolean;
  singleAreaMode?: boolean;
}

export function MiamiMap({
  providers,
  selectedProviderId,
  onSelectProvider,
  onViewProfile,
  onBookNow,
  heightClass = 'h-[460px]',
  compact = false,
  singleAreaMode = false,
}: MiamiMapProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(
    selectedProviderId ?? providers[0]?.id ?? null
  );
  const [zoom, setZoom] = useState(1);

  const activeId = selectedProviderId !== undefined ? selectedProviderId : internalSelected;
  const activeProvider = providers.find((p) => p.id === activeId) ?? null;

  const handleMarkerClick = (id: string) => {
    setInternalSelected(id);
    onSelectProvider?.(id);
  };

  const hasMapsApiKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#EFE0E7] bg-[#EBF4F6] select-none`}
    >
      {/* Interactive stylized Miami vector geography */}
      <div
        className="w-full h-full transition-transform duration-300 ease-out origin-center"
        style={{ transform: `scale(${zoom})` }}
      >
        <svg
          viewBox="0 0 1000 620"
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          aria-label="Approximate Miami neighborhoods map"
        >
          <defs>
            <linearGradient id="oceanGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#D7EEF2" />
              <stop offset="55%" stopColor="#CBE8EE" />
              <stop offset="100%" stopColor="#E9DCE7" />
            </linearGradient>
            <linearGradient id="landGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF9FB" />
              <stop offset="100%" stopColor="#F6ECF0" />
            </linearGradient>
          </defs>

          {/* Atlantic Ocean & Biscayne Bay */}
          <rect width="1000" height="620" fill="url(#oceanGrad)" />

          {/* Subtle nautical bathymetry rings */}
          <path
            d="M840 0 C820 190 860 360 800 620"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M910 0 C895 210 930 390 875 620"
            stroke="#FFFFFF"
            strokeOpacity="0.3"
            strokeWidth="1.5"
            fill="none"
          />

          {/* Mainland Miami coastline */}
          <path
            d="M0 0 L540 0 C535 75 560 115 538 175 C518 228 508 265 495 315 C488 355 512 375 490 415 C462 465 405 510 355 560 L300 620 L0 620 Z"
            fill="url(#landGrad)"
            stroke="#DFC9D4"
            strokeWidth="2"
          />

          {/* Coral Gables / Coconut Grove greenery accents */}
          <ellipse cx="220" cy="465" rx="78" ry="48" fill="#E8EFEA" opacity="0.7" />
          <ellipse cx="365" cy="430" rx="52" ry="30" fill="#E8EFEA" opacity="0.6" />
          <ellipse cx="455" cy="180" rx="40" ry="26" fill="#FCE7EF" opacity="0.55" />

          {/* Miami River */}
          <path
            d="M0 325 C120 335 260 355 375 370 C435 378 468 380 495 372"
            stroke="#CBE8EE"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
          />

          {/* Barrier islands: Bal Harbour, Mid-Beach, South Beach */}
          <path
            d="M782 0 L824 0 C818 110 808 215 804 295 C802 342 798 388 770 402 C740 408 725 385 726 355 C728 310 742 260 755 180 C768 100 772 52 782 0 Z"
            fill="url(#landGrad)"
            stroke="#DFC9D4"
            strokeWidth="2"
          />

          {/* Star / Palm / Venetian Islands */}
          <ellipse cx="645" cy="312" rx="34" ry="12" fill="#FFF9FB" stroke="#DFC9D4" strokeWidth="1.5" />
          <ellipse cx="692" cy="336" rx="22" ry="10" fill="#FFF9FB" stroke="#DFC9D4" strokeWidth="1.5" />
          <ellipse cx="605" cy="296" rx="22" ry="9" fill="#FFF9FB" stroke="#DFC9D4" strokeWidth="1.5" />
          <ellipse cx="658" cy="368" rx="18" ry="11" fill="#FFF9FB" stroke="#DFC9D4" strokeWidth="1.5" />

          {/* Fisher Island */}
          <ellipse cx="735" cy="426" rx="24" ry="13" fill="#FFF9FB" stroke="#DFC9D4" strokeWidth="1.5" />

          {/* Key Biscayne */}
          <path
            d="M618 470 C648 456 680 468 686 508 C692 548 676 588 648 602 C624 606 608 584 606 544 C604 510 605 480 618 470 Z"
            fill="url(#landGrad)"
            stroke="#DFC9D4"
            strokeWidth="2"
          />
          <ellipse cx="648" cy="548" rx="20" ry="30" fill="#E8EFEA" opacity="0.65" />

          {/* Causeways */}
          <g stroke="#E4CED9" strokeWidth="3.5" fill="none">
            {/* Julia Tuttle */}
            <path d="M512 205 L758 212" />
            {/* Venetian */}
            <path d="M498 292 L605 296 L645 312 L692 336 L732 342" />
            {/* MacArthur */}
            <path d="M496 348 L735 385" />
            {/* Rickenbacker */}
            <path d="M465 442 C535 456 585 466 620 482" />
            {/* Bal Harbour Haulover link */}
            <path d="M542 108 L770 112" />
          </g>

          {/* Subtle arterial street grid on mainland */}
          <g stroke="#EADCE3" strokeWidth="1.2" opacity="0.85">
            <line x1="120" y1="0" x2="120" y2="620" />
            <line x1="240" y1="0" x2="240" y2="620" />
            <line x1="360" y1="0" x2="360" y2="540" />
            <line x1="440" y1="0" x2="440" y2="465" />
            <line x1="0" y1="120" x2="540" y2="120" />
            <line x1="0" y1="220" x2="510" y2="220" />
            <line x1="0" y1="300" x2="495" y2="300" />
            <line x1="0" y1="420" x2="470" y2="420" />
            <line x1="0" y1="510" x2="395" y2="510" />
            {/* I-95 spine */}
            <path d="M398 0 C395 160 408 295 390 420 C360 500 280 560 190 620" stroke="#DEC5D2" strokeWidth="3.5" fill="none" />
          </g>

          {/* Neighborhood labels */}
          <g fill="#7A6070" fontSize="11" fontWeight="600" letterSpacing="0.06em" fontFamily="Plus Jakarta Sans, sans-serif">
            <text x="415" y="156">DESIGN DISTRICT</text>
            <text x="342" y="242">WYNWOOD</text>
            <text x="392" y="388">BRICKELL</text>
            <text x="155" y="476">CORAL GABLES</text>
            <text x="292" y="504">COCONUT GROVE</text>
            <text x="720" y="96">BAL HARBOUR</text>
            <text x="726" y="330">SOUTH BEACH</text>
            <text x="586" y="544">KEY BISCAYNE</text>
          </g>
          <text x="565" y="258" fill="#5A8E99" fontSize="12" fontStyle="italic" fontFamily="Playfair Display, serif">
            Biscayne Bay
          </text>
          <text x="862" y="290" fill="#5A8E99" fontSize="12" fontStyle="italic" fontFamily="Playfair Display, serif">
            Atlantic Ocean
          </text>
        </svg>

        {/* Approximate Privacy Zones & Interactive Provider Markers */}
        {providers.map((provider) => {
          const isSelected = activeId === provider.id;
          return (
            <div
              key={provider.id}
              style={{
                left: `${provider.approxCoords.x}%`,
                top: `${provider.approxCoords.y}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              {/* Soft approximate neighborhood privacy radius ring */}
              <div
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none transition-all duration-300 ${
                  singleAreaMode
                    ? 'w-32 h-32 bg-[#F42E85]/16 border border-[#F42E85]/45'
                    : isSelected
                    ? 'w-24 h-24 bg-[#F42E85]/18 border border-[#F42E85]/45'
                    : 'w-14 h-14 bg-[#F42E85]/8 border border-[#F42E85]/20'
                }`}
              />

              {singleAreaMode ? (
                <div className="relative z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25131F] text-white text-xs font-semibold shadow-lg whitespace-nowrap">
                  <Lock className="w-3 h-3 text-[#FF8DB7]" />
                  <span>{provider.neighborhood} (~1.5 mi)</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleMarkerClick(provider.id)}
                  className={`relative z-10 flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border shadow-md transition-all whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#25131F] text-white border-[#25131F] scale-110 z-20 shadow-lg shadow-[#25131F]/25'
                      : 'bg-white text-[#25131F] border-[#EFE0E7] hover:border-[#F42E85]'
                  }`}
                  aria-label={`Select ${provider.displayName} in ${provider.neighborhood}`}
                >
                  <SafeImage
                    src={getPrimaryPhoto(provider)}
                    alt={provider.displayName}
                    fallbackName={provider.displayName}
                    className="w-6 h-6 rounded-full shrink-0"
                  />
                  <span className="text-xs font-semibold tabular-nums">
                    {formatCurrency(provider.startingPrice)}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Top-left privacy notice */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2 bg-white/92 backdrop-blur-sm border border-[#EFE0E7] rounded-xl px-3 py-1.5 text-[11px] text-[#25131F] shadow-xs max-w-[calc(100%-90px)]">
        <Lock className="w-3.5 h-3.5 text-[#D91F55] shrink-0" />
        <span className="truncate">
          {singleAreaMode
            ? 'Approximate service area only · Exact venue shared after confirmation'
            : hasMapsApiKey
            ? 'Approximate zones · Maps API active'
            : 'Approximate neighborhood zones · Discreet map mode'}
        </span>
      </div>

      {/* Top-right zoom controls */}
      {!compact && (
        <div className="absolute top-3 right-3 z-20 flex flex-col bg-white/95 backdrop-blur-sm border border-[#EFE0E7] rounded-xl overflow-hidden shadow-xs">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
            className="w-9 h-9 flex items-center justify-center text-[#25131F] hover:bg-[#FCE7EF]/60 border-b border-[#EFE0E7]"
            aria-label="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.15).toFixed(2))))}
            className="w-9 h-9 flex items-center justify-center text-[#25131F] hover:bg-[#FCE7EF]/60 border-b border-[#EFE0E7]"
            aria-label="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="w-9 h-9 flex items-center justify-center text-[#25131F] hover:bg-[#FCE7EF]/60"
            aria-label="Reset map view"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selected provider floating preview card */}
      {!singleAreaMode && activeProvider && (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[360px] z-20 bg-white border border-[#EFE0E7] rounded-2xl p-3 shadow-xl shadow-[#25131F]/12 flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onViewProfile(activeProvider.id)}
            className="w-20 h-24 rounded-xl overflow-hidden shrink-0"
          >
            <SafeImage
              src={getPrimaryPhoto(activeProvider)}
              alt={activeProvider.displayName}
              fallbackName={activeProvider.displayName}
              isDiscreet={activeProvider.isDiscreetPortfolio}
              subtleLabel="Private"
              className="w-full h-full"
            />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onViewProfile(activeProvider.id)}
                className="text-left min-w-0"
              >
                <p className="font-display text-base font-semibold text-[#25131F] truncate inline-flex items-center gap-1">
                  {activeProvider.displayName}
                  {activeProvider.verificationStatus === 'verified' && (
                    <BadgeCheck className="w-4 h-4 text-[#F42E85] shrink-0" />
                  )}
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInternalSelected(null);
                  onSelectProvider?.('');
                }}
                className="p-1 -mr-1 -mt-1 text-[#6B5362] hover:text-[#25131F]"
                aria-label="Dismiss preview"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs text-[#6B5362] mt-0.5 truncate">
              {activeProvider.neighborhood} · ~{activeProvider.distanceMiles} mi ·{' '}
              <span className="inline-flex items-center gap-0.5 text-[#25131F] font-medium tabular-nums">
                <Star className="w-3 h-3 fill-[#F42E85] text-[#F42E85]" />
                {activeProvider.rating.toFixed(2)}
              </span>
            </p>

            <p className="text-xs text-[#25131F] mt-1 tabular-nums">
              <span className="font-semibold">{formatCurrency(activeProvider.startingPrice)}</span>
              <span className="text-[#6B5362]"> / hr · {activeProvider.availabilityLabel}</span>
            </p>

            <div className="flex items-center gap-2 mt-2.5">
              <button
                type="button"
                onClick={() => onViewProfile(activeProvider.id)}
                className="h-8 px-3 rounded-lg border border-[#EFE0E7] text-xs font-medium text-[#25131F] hover:bg-[#FFF8FB] transition-colors whitespace-nowrap"
              >
                View profile
              </button>
              {onBookNow && (
                <button
                  type="button"
                  onClick={() => onBookNow(activeProvider.id)}
                  className="h-8 px-3 rounded-lg bg-[#F42E85] text-white text-xs font-medium hover:bg-[#D91F55] transition-colors whitespace-nowrap"
                >
                  Book now
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
