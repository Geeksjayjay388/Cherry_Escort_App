import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ExternalLink, Layers, LocateFixed, MapPin, MessageCircle, Minus, Plus } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { ProviderProfile } from '../types';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { C, VerifiedCheck } from './CherryUI';

const HUBS = [
  { label: 'All Kenya', lat: -0.45, lng: 37.2, zoom: 6 },
  { label: 'Nairobi', lat: -1.2864, lng: 36.8172, zoom: 12 },
  { label: 'Westlands', lat: -1.2676, lng: 36.8108, zoom: 13 },
  { label: 'Kilimani', lat: -1.2898, lng: 36.7832, zoom: 13 },
  { label: 'Karen', lat: -1.3197, lng: 36.7062, zoom: 13 },
  { label: 'Mombasa', lat: -4.0435, lng: 39.6682, zoom: 12 },
  { label: 'Kisumu', lat: -0.0917, lng: 34.768, zoom: 12 },
  { label: 'Nakuru', lat: -0.3031, lng: 36.08, zoom: 12 },
  { label: 'Eldoret', lat: 0.5143, lng: 35.2698, zoom: 12 },
] as const;

const RADAR_HUBS = HUBS.filter((h) => h.label !== 'All Kenya' && h.label !== 'Westlands' && h.label !== 'Kilimani' && h.label !== 'Karen');

function getGoogleMapsApiKey(): string {
  const key = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
  if (!key || key === 'YOUR_GOOGLE_MAPS_API_KEY') return '';
  return key;
}

// Normalize Kenya bounding box [lat -4.7..1.4, lng 34.0..40.8] -> [0..100] for offline/unkeyed radar
function toRadarPct(lat: number, lng: number) {
  const x = Math.max(8, Math.min(92, ((lng - 34.0) / (40.8 - 34.0)) * 100));
  const y = Math.max(10, Math.min(90, ((1.4 - lat) / (1.4 - -4.7)) * 100));
  return { x, y };
}

// Web Mercator world coordinates (256px tile base at zoom) matching Google Maps Static API projection
function projectToWorld(lat: number, lng: number, zoom: number) {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const sinY = Math.sin((clampedLat * Math.PI) / 180);
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinY) / (1 - sinY)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export function KenyaRadarMap({
  providers,
  singleAreaMode = false,
}: {
  providers: ProviderProfile[];
  singleAreaMode?: boolean;
}) {
  const {
    currency,
    userCoords,
    getProviderDistanceKm,
    viewProviderProfile,
    startOrOpenConversation,
    requestUserLocation,
    locationLabel,
  } = useCherry();

  const mapsApiKey = getGoogleMapsApiKey();
  const [selectedId, setSelectedId] = useState<string | null>(providers[0]?.id ?? null);
  const [activeHub, setActiveHub] = useState<string>(singleAreaMode ? 'Area' : 'Nairobi');
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [mapTileError, setMapTileError] = useState(false);
  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: 360,
    height: 300,
  });

  const [viewport, setViewport] = useState<{ center: { lat: number; lng: number }; zoom: number }>(() => {
    if (singleAreaMode && providers[0]) {
      return {
        center: { lat: providers[0].lat, lng: providers[0].lng },
        zoom: 13,
      };
    }
    if (userCoords) {
      return { center: userCoords, zoom: 12 };
    }
    return { center: { lat: -1.2864, lng: 36.8172 }, zoom: 12 };
  });

  useEffect(() => {
    setMapTileError(false);
  }, [viewport.center.lat, viewport.center.lng, viewport.zoom, mapType, mapsApiKey]);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedId) ?? providers[0] ?? null,
    [providers, selectedId]
  );

  const staticMapSize = useMemo(() => {
    const w = Math.max(280, Math.min(640, Math.round(canvasSize.width || 360)));
    const h = Math.max(220, Math.min(640, Math.round(canvasSize.height || 300)));
    return { w, h };
  }, [canvasSize.width, canvasSize.height]);

  const staticMapUrl = useMemo(() => {
    if (!mapsApiKey || mapTileError) return '';
    const params = new URLSearchParams({
      center: `${viewport.center.lat.toFixed(6)},${viewport.center.lng.toFixed(6)}`,
      zoom: String(viewport.zoom),
      size: `${staticMapSize.w}x${staticMapSize.h}`,
      scale: '2',
      maptype: mapType,
      language: 'en',
      region: 'KE',
      key: mapsApiKey,
      solution_id: 'gmp_mcp_codeassist_v1_aistudio',
    });
    return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
  }, [mapsApiKey, mapTileError, viewport.center.lat, viewport.center.lng, viewport.zoom, staticMapSize.w, staticMapSize.h, mapType]);

  const handleSelectHub = useCallback((hub: (typeof HUBS)[number]) => {
    setActiveHub(hub.label);
    setViewport({
      center: { lat: hub.lat, lng: hub.lng },
      zoom: hub.zoom,
    });
  }, []);

  const handleLocateMe = useCallback(() => {
    void requestUserLocation();
    if (userCoords) {
      setActiveHub('Near me');
      setViewport({ center: userCoords, zoom: 13 });
    }
  }, [requestUserLocation, userCoords]);

  const handleZoom = useCallback((delta: number) => {
    setViewport((prev) => ({
      ...prev,
      zoom: Math.max(5, Math.min(16, prev.zoom + delta)),
    }));
  }, []);

  const centerWorld = useMemo(
    () => projectToWorld(viewport.center.lat, viewport.center.lng, viewport.zoom),
    [viewport.center.lat, viewport.center.lng, viewport.zoom]
  );

  const projectPin = useCallback(
    (lat: number, lng: number): { left: number; top: number; visible: boolean } => {
      if (!mapsApiKey || mapTileError) {
        const pt = toRadarPct(lat, lng);
        return {
          left: (pt.x / 100) * canvasSize.width,
          top: (pt.y / 100) * canvasSize.height,
          visible: true,
        };
      }
      const worldPt = projectToWorld(lat, lng, viewport.zoom);
      const scaleX = canvasSize.width / staticMapSize.w;
      const scaleY = canvasSize.height / staticMapSize.h;
      const px = canvasSize.width / 2 + (worldPt.x - centerWorld.x) * scaleX;
      const py = canvasSize.height / 2 + (worldPt.y - centerWorld.y) * scaleY;
      const visible = px >= -18 && px <= canvasSize.width + 18 && py >= -18 && py <= canvasSize.height + 18;
      return { left: px, top: py, visible };
    },
    [mapsApiKey, mapTileError, canvasSize.width, canvasSize.height, viewport.zoom, staticMapSize.w, staticMapSize.h, centerWorld]
  );

  const userPinPos = useMemo(
    () => (userCoords ? projectPin(userCoords.lat, userCoords.lng) : null),
    [userCoords, projectPin]
  );

  const openExternalGoogleMaps = useCallback(() => {
    const lat = selectedProvider?.lat ?? viewport.center.lat;
    const lng = selectedProvider?.lng ?? viewport.center.lng;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
    void Linking.openURL(url).catch(() => {});
  }, [selectedProvider, viewport.center]);

  return (
    <View style={styles.container}>
      <View style={styles.mapHeader}>
        <View style={styles.locPill}>
          <LocateFixed size={13} color={C.roseButton} />
          <Text style={styles.locLabel} numberOfLines={1}>
            {mapsApiKey && !mapTileError ? `Google Maps · ${activeHub}` : `Kenya · ${locationLabel}`}
          </Text>
        </View>
        {!singleAreaMode && (
          <View style={styles.headerActions}>
            {Boolean(mapsApiKey) && (
              <Pressable
                onPress={() => setMapType((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))}
                style={styles.layerBtn}
                accessibilityLabel="Toggle map style"
              >
                <Layers size={13} color={C.ink} />
              </Pressable>
            )}
            <Pressable onPress={handleLocateMe} style={styles.gpsBtn}>
              <Text style={styles.gpsBtnText}>Near me</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Interactive Kenya Map Canvas */}
      <View
        style={styles.canvas}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) {
            setCanvasSize({ width: Math.round(width), height: Math.round(height) });
          }
        }}
      >
        {staticMapUrl ? (
          <Image
            source={{ uri: staticMapUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setMapTileError(true)}
          />
        ) : (
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Rect x="0" y="0" width="100" height="100" fill="#FFF7FA" />
            {[20, 40, 60, 80].map((v) => (
              <React.Fragment key={v}>
                <Line x1={v} y1="0" x2={v} y2="100" stroke="#F1DFE7" strokeWidth="0.4" />
                <Line x1="0" y1={v} x2="100" y2={v} stroke="#F1DFE7" strokeWidth="0.4" />
              </React.Fragment>
            ))}
            <Circle cx="41" cy="44" r="24" stroke="#F42E85" strokeOpacity="0.18" strokeWidth="0.6" fill="rgba(244,46,133,0.03)" />
            <Circle cx="41" cy="44" r="12" stroke="#F42E85" strokeOpacity="0.28" strokeWidth="0.6" fill="rgba(244,46,133,0.06)" />
            {RADAR_HUBS.map((hub) => {
              const pt = toRadarPct(hub.lat, hub.lng);
              return (
                <React.Fragment key={hub.label}>
                  <Circle cx={pt.x} cy={pt.y} r="1.4" fill="#9F3154" fillOpacity="0.4" />
                  <SvgText
                    x={pt.x}
                    y={pt.y + 4.2}
                    fontSize="3"
                    fontWeight="600"
                    fill="#8A7280"
                    textAnchor="middle"
                  >
                    {hub.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        )}

        {/* User current location pulse */}
        {userPinPos && userPinPos.visible && (
          <View
            pointerEvents="none"
            style={[
              styles.userDotWrap,
              { left: userPinPos.left - 8, top: userPinPos.top - 8 },
            ]}
          >
            <View style={styles.userDot} />
          </View>
        )}

        {/* Companion Pins */}
        {providers.slice(0, 24).map((p) => {
          const pos = projectPin(p.lat, p.lng);
          if (!pos.visible) return null;
          const active = selectedProvider?.id === p.id;
          const photo = getPrimaryPhoto(p);
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                setSelectedId(p.id);
                if (mapsApiKey && !mapTileError && !singleAreaMode) {
                  setViewport((prev) => ({
                    center: { lat: p.lat, lng: p.lng },
                    zoom: Math.max(prev.zoom, 12),
                  }));
                }
              }}
              style={[
                styles.pin,
                {
                  left: pos.left,
                  top: pos.top,
                },
                active && styles.pinActive,
              ]}
            >
              {photo ? (
                <Image source={{ uri: photo }} style={styles.pinImg} />
              ) : (
                <Text style={styles.pinInitials}>{p.displayName.slice(0, 2)}</Text>
              )}
              {p.isOnline && <View style={styles.pinOnlineDot} />}
            </Pressable>
          );
        })}

        {/* Zoom Controls when Google Maps Static API is active */}
        {mapsApiKey && !mapTileError && (
          <View style={styles.zoomControls}>
            <Pressable
              onPress={() => handleZoom(1)}
              style={styles.zoomBtn}
              accessibilityLabel="Zoom in"
            >
              <Plus size={14} color={C.inkDark} />
            </Pressable>
            <View style={styles.zoomDivider} />
            <Pressable
              onPress={() => handleZoom(-1)}
              style={styles.zoomBtn}
              accessibilityLabel="Zoom out"
            >
              <Minus size={14} color={C.inkDark} />
            </Pressable>
          </View>
        )}

        {(!mapsApiKey || mapTileError) && (
          <View style={styles.configBanner}>
            <Text style={styles.configBannerText}>
              {mapTileError
                ? 'Live Google Maps tiles unavailable — check network or API key.'
                : 'Add EXPO_PUBLIC_GOOGLE_MAPS_API_KEY to enable live Google Maps across Kenya.'}
            </Text>
          </View>
        )}
      </View>

      {/* Hub Quick-Focus Pills */}
      {!singleAreaMode && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.hubRow}
        >
          {HUBS.map((hub) => {
            const active = activeHub === hub.label;
            return (
              <Pressable
                key={hub.label}
                onPress={() => handleSelectHub(hub)}
                style={[styles.hubChip, active && styles.hubChipActive]}
              >
                <Text style={[styles.hubChipText, active && styles.hubChipTextActive]}>
                  {hub.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Selected Companion Preview Card */}
      {selectedProvider ? (
        <Pressable
          onPress={() => viewProviderProfile(selectedProvider.id)}
          style={styles.previewCard}
        >
          <View style={styles.previewImgBox}>
            {getPrimaryPhoto(selectedProvider) ? (
              <Image
                source={{ uri: getPrimaryPhoto(selectedProvider)! }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.previewFallback}>{selectedProvider.displayName.slice(0, 2)}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.previewNameRow}>
              <Text style={styles.previewName} numberOfLines={1}>
                {selectedProvider.displayName}
              </Text>
              {selectedProvider.verificationStatus === 'verified' && <VerifiedCheck size={14} />}
            </View>
            <View style={styles.previewLocRow}>
              <MapPin size={11} color={C.roseButton} />
              <Text style={styles.previewLoc} numberOfLines={1}>
                {selectedProvider.neighborhood || 'Nairobi'} · {getProviderDistanceKm(selectedProvider)}km
              </Text>
            </View>
            {selectedProvider.startingPriceKes > 0 && (
              <Text style={styles.previewPrice}>
                {formatCurrency(selectedProvider.startingPriceKes, currency)} / hr
              </Text>
            )}
          </View>
          {!singleAreaMode && (
            <Pressable
              onPress={openExternalGoogleMaps}
              style={styles.previewExtBtn}
              accessibilityLabel="Open area in Google Maps"
            >
              <ExternalLink size={15} color={C.ink} />
            </Pressable>
          )}
          <Pressable
            onPress={() => void startOrOpenConversation(selectedProvider.id)}
            style={styles.previewChatBtn}
          >
            <MessageCircle size={17} color="#FFFFFF" />
          </Pressable>
        </Pressable>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No companions match the current area filter.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    paddingBottom: 20,
  },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    maxWidth: '64%',
  },
  locLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: C.ink,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  layerBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FCE7EF',
  },
  gpsBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.roseDark,
  },
  canvas: {
    width: '100%',
    height: 310,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#FFF7FA',
  },
  userDotWrap: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(193,63,105,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  userDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: C.roseButton,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  pin: {
    position: 'absolute',
    width: 34,
    height: 34,
    marginLeft: -17,
    marginTop: -17,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#351923',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  pinActive: {
    width: 42,
    height: 42,
    marginLeft: -21,
    marginTop: -21,
    borderRadius: 21,
    borderColor: '#F42E85',
    borderWidth: 2.5,
    zIndex: 10,
  },
  pinImg: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  pinInitials: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  pinOnlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  zoomControls: {
    position: 'absolute',
    right: 10,
    top: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    zIndex: 15,
  },
  zoomBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomDivider: {
    height: 1,
    backgroundColor: C.border,
  },
  configBanner: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  configBannerText: {
    fontSize: 10.5,
    color: C.muted,
    textAlign: 'center',
  },
  hubRow: {
    gap: 6,
    paddingVertical: 2,
  },
  hubChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
  },
  hubChipActive: {
    backgroundColor: '#25131F',
    borderColor: '#25131F',
  },
  hubChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.ink,
  },
  hubChipTextActive: {
    color: '#FFFFFF',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
  },
  previewImgBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FCE7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewFallback: {
    fontSize: 18,
    fontWeight: '700',
    color: C.roseButton,
  },
  previewNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  previewName: {
    fontSize: 15,
    fontWeight: '700',
    color: C.inkDark,
  },
  previewLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  previewLoc: {
    fontSize: 11.5,
    color: C.muted,
  },
  previewPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: C.roseDark,
    marginTop: 4,
  },
  previewExtBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAF7F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewChatBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    color: C.muted,
  },
});
