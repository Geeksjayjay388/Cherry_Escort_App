import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { BadgeCheck, LocateFixed, Lock, MapPin, MessageCircle, Star } from 'lucide-react';
import { ProviderProfile } from '../types';
import { useCherry } from '../hooks/useCherry';
import { NAIROBI_CENTER, NAIROBI_HUB_COORDS } from '../services/marketplaceData';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { SafeImage } from './SafeImage';

interface NairobiMapProps {
  providers: ProviderProfile[];
  selectedProviderId?: string | null;
  onSelectProvider?: (providerId: string) => void;
  onViewProfile: (providerId: string) => void;
  onBookNow?: (providerId: string) => void;
  onMessage?: (providerId: string) => void;
  heightClass?: string;
  compact?: boolean;
  singleAreaMode?: boolean;
}

const HUB_KEYS = [
  'All Kenya',
  'All Nairobi',
  'Westlands',
  'Kilimani',
  'Karen',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Eldoret',
  'Nyeri',
  'Meru',
  'Garissa',
] as const;

function MapViewportController({
  focusCenter,
  focusZoom,
}: {
  focusCenter: { lat: number; lng: number };
  focusZoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo(focusCenter);
    map.setZoom(focusZoom);
  }, [map, focusCenter.lat, focusCenter.lng, focusZoom]);

  return null;
}

function MapStatusMonitor() {
  const status = useApiLoadingStatus();
  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [status]);
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="pointer-events-auto absolute inset-x-4 bottom-16 z-20 rounded-xl border border-amber-200 bg-amber-50/95 px-3.5 py-2.5 text-xs text-amber-900 shadow-sm">
        Unable to load the live map right now. Please check your connection or Maps key configuration.
      </div>
    );
  }
  return null;
}

function ProviderMapPin({
  provider,
  isSelected,
  priceLabel,
  distanceKm,
  singleAreaMode,
  onSelect,
  onViewProfile,
  onBookNow,
  onMessage,
  onCloseInfo,
}: {
  provider: ProviderProfile;
  isSelected: boolean;
  priceLabel: string;
  distanceKm: number;
  singleAreaMode: boolean;
  onSelect: () => void;
  onViewProfile: (id: string) => void;
  onBookNow?: (id: string) => void;
  onMessage?: (id: string) => void;
  onCloseInfo: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: provider.lat, lng: provider.lng }}
        onClick={onSelect}
        title={`${provider.displayName} · ${provider.neighborhood}`}
        zIndex={isSelected ? 40 : 10}
      >
        {singleAreaMode ? (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#351923] text-white text-xs font-semibold shadow-md border border-white/20 whitespace-nowrap">
            <Lock className="w-3 h-3 text-[#E6A4B8]" />
            <span>{provider.neighborhood}</span>
          </div>
        ) : (
          <div
            className={`flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border shadow-md transition-transform whitespace-nowrap cursor-pointer ${
              isSelected
                ? 'bg-[#351923] text-white border-[#C13F69] scale-110 shadow-lg shadow-[#351923]/25'
                : 'bg-white text-[#351923] border-[#EEE6E9] hover:border-[#C13F69]'
            }`}
          >
            <SafeImage
              src={getPrimaryPhoto(provider)}
              alt={provider.displayName}
              fallbackName={provider.displayName}
              className="w-6 h-6 rounded-full shrink-0"
            />
            <span className="text-xs font-semibold tabular-nums">{priceLabel}</span>
          </div>
        )}
      </AdvancedMarker>

      {!singleAreaMode && isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={290} onCloseClick={onCloseInfo}>
          <div className="p-1 min-w-[230px] text-[#351923] font-sans">
            <div className="flex items-center gap-3">
              <SafeImage
                src={getPrimaryPhoto(provider)}
                alt={provider.displayName}
                fallbackName={provider.displayName}
                isDiscreet={provider.isDiscreetPortfolio}
                className="w-14 h-16 rounded-xl shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-semibold truncate inline-flex items-center gap-1">
                  {provider.displayName}, {provider.age}
                  {provider.verificationStatus === 'verified' && (
                    <BadgeCheck className="w-3.5 h-3.5 text-[#1D9BF0] shrink-0" aria-label="Verified companion" />
                  )}
                </p>
                <p className="text-[11px] text-[#6B5362] truncate mt-0.5">
                  {provider.neighborhood} · ~{distanceKm} km away
                </p>
                <p className="text-[11px] text-[#351923] font-medium mt-0.5 inline-flex items-center gap-1 tabular-nums">
                  <Star className="w-3 h-3 fill-[#C13F69] text-[#C13F69]" />
                  {provider.rating.toFixed(2)} · {priceLabel}/hr
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-[#EEE6E9]">
              <button
                type="button"
                onClick={() => onViewProfile(provider.id)}
                className="flex-1 h-8 px-2.5 rounded-lg border border-[#EEE6E9] text-[11px] font-semibold text-[#351923] hover:bg-[#FFF9FA]"
              >
                Profile
              </button>
              {onMessage && (
                <button
                  type="button"
                  onClick={() => onMessage(provider.id)}
                  className="h-8 px-2.5 rounded-lg border border-[#EEE6E9] text-[11px] font-semibold text-[#9F3154] hover:bg-[#F7E9ED] inline-flex items-center gap-1"
                >
                  <MessageCircle className="w-3 h-3" />
                  Chat
                </button>
              )}
              {onBookNow && (
                <button
                  type="button"
                  onClick={() => onBookNow(provider.id)}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#C13F69] hover:bg-[#9F3154] text-white text-[11px] font-semibold"
                >
                  Book
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function NairobiMap({
  providers,
  selectedProviderId,
  onSelectProvider,
  onViewProfile,
  onBookNow,
  onMessage,
  heightClass = 'h-[420px]',
  compact = false,
  singleAreaMode = false,
}: NairobiMapProps) {
  const { currency, userCoords, requestUserLocation, getProviderDistanceKm } = useCherry();
  const [internalSelected, setInternalSelected] = useState<string | null>(
    selectedProviderId ?? null
  );
  const [activeHub, setActiveHub] = useState<string>('All Nairobi');
  const [focusState, setFocusState] = useState<{
    center: { lat: number; lng: number };
    zoom: number;
  }>(() => ({
    center:
      singleAreaMode && providers[0]
        ? { lat: providers[0].lat, lng: providers[0].lng }
        : userCoords ?? NAIROBI_CENTER,
    zoom: singleAreaMode ? 13.5 : 12.2,
  }));

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const activeId = selectedProviderId !== undefined ? selectedProviderId : internalSelected;

  const handleHubFocus = (hub: string) => {
    setActiveHub(hub);
    const coords = NAIROBI_HUB_COORDS[hub] ?? NAIROBI_CENTER;
    setFocusState({
      center: coords,
      zoom: hub === 'All Kenya' ? 6.2 : hub === 'All Nairobi' ? 11.6 : 13.2,
    });
  };

  const handleLocateUser = () => {
    requestUserLocation();
    if (userCoords) {
      setFocusState({ center: userCoords, zoom: 13.6 });
    }
  };

  useEffect(() => {
    if (userCoords && !singleAreaMode) {
      setFocusState({ center: userCoords, zoom: 13.2 });
    }
  }, [userCoords, singleAreaMode]);

  useEffect(() => {
    if (selectedProviderId) {
      const target = providers.find((p) => p.id === selectedProviderId);
      if (target) {
        setFocusState({ center: { lat: target.lat, lng: target.lng }, zoom: 14 });
      }
    }
  }, [selectedProviderId, providers]);

  if (!apiKey) {
    return (
      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#EFE0E7] bg-gradient-to-br from-[#FFF8FB] via-[#FCE7EF]/60 to-[#F3E1EA] p-6 flex flex-col justify-between`}
      >
        <div className="flex items-center gap-2 text-xs text-[#6B5362]">
          <MapPin className="w-4 h-4 text-[#D91F55]" />
          <span>Kenya · Approximate zones</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 my-auto">
          {providers.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onViewProfile(p.id)}
              className="flex items-center gap-3 p-3 rounded-xl bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-left transition-colors"
            >
              <SafeImage
                src={getPrimaryPhoto(p)}
                alt={p.displayName}
                fallbackName={p.displayName}
                className="w-11 h-11 rounded-full shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#25131F] truncate inline-flex items-center gap-1">{p.displayName}{p.verificationStatus === 'verified' && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#1D9BF0]" aria-label="Verified companion" />}</p>
                <p className="text-[11px] text-[#6B5362] truncate">
                  {p.neighborhood} · ~{getProviderDistanceKm(p)} km
                </p>
                <p className="text-[11px] font-semibold text-[#D91F55] tabular-nums">
                  {formatCurrency(p.startingPriceKes, currency)}/hr
                </p>
              </div>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#6B5362]">
          Configure <code className="font-mono">VITE_GOOGLE_MAPS_API_KEY</code> to display the live interactive map across Kenya.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#EFE0E7] bg-[#FCE7EF]/30`}
    >
      <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="KE">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={focusState.center}
          defaultZoom={focusState.zoom}
          gestureHandling="greedy"
          disableDefaultUI={compact}
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={false}
          className="w-full h-full"
        >
          <MapViewportController focusCenter={focusState.center} focusZoom={focusState.zoom} />
          <MapStatusMonitor />

          {userCoords && (
            <AdvancedMarker position={userCoords} title="Your current location" zIndex={50}>
              <div className="relative flex items-center justify-center">
                <span className="w-7 h-7 rounded-full bg-[#C13F69]/25 animate-ping absolute" />
                <span className="w-3.5 h-3.5 rounded-full bg-[#C13F69] border-2 border-white shadow-md relative" />
              </div>
            </AdvancedMarker>
          )}

          {providers.map((provider) => (
            <ProviderMapPin
              key={provider.id}
              provider={provider}
              isSelected={activeId === provider.id}
              priceLabel={formatCurrency(provider.startingPriceKes, currency)}
              distanceKm={getProviderDistanceKm(provider)}
              singleAreaMode={singleAreaMode}
              onSelect={() => {
                setInternalSelected(provider.id);
                onSelectProvider?.(provider.id);
              }}
              onViewProfile={onViewProfile}
              onBookNow={onBookNow}
              onMessage={onMessage}
              onCloseInfo={() => {
                setInternalSelected(null);
                onSelectProvider?.('');
              }}
            />
          ))}
        </GoogleMap>
      </APIProvider>

      {/* Top privacy badge + Locate Me button */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2 bg-white/95 backdrop-blur-sm border border-[#EFE0E7] rounded-xl px-3 py-1.5 text-[11px] text-[#25131F] shadow-xs max-w-[calc(100%-120px)]">
          <Lock className="w-3.5 h-3.5 text-[#D91F55] shrink-0" />
          <span className="truncate">
            {singleAreaMode
              ? `${providers[0]?.city || providers[0]?.neighborhood || 'Kenya'} approximate area · Exact venue shared on confirmation`
                : 'Kenya · Approximate zones only'}
          </span>
        </div>

        {!singleAreaMode && (
          <button
            type="button"
            onClick={handleLocateUser}
            className="pointer-events-auto h-8 px-3 rounded-xl bg-white/95 hover:bg-white border border-[#EFE0E7] hover:border-[#F42E85] text-[11px] font-semibold text-[#25131F] inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#F42E85]" />
            <span>Near me</span>
          </button>
        )}
      </div>

      {/* Bottom Nairobi neighborhood quick-focus bar */}
      {!compact && !singleAreaMode && (
        <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center gap-1.5 overflow-x-auto no-scrollbar pointer-events-auto">
          {HUB_KEYS.map((hub) => {
            const active = activeHub === hub;
            return (
              <button
                key={hub}
                type="button"
                onClick={() => handleHubFocus(hub)}
                className={`h-8 px-3 rounded-lg text-[11px] font-semibold shadow-sm border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#25131F] text-white border-[#25131F]'
                    : 'bg-white/95 text-[#25131F] border-[#EFE0E7] hover:border-[#F42E85]'
                }`}
              >
                {hub}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
