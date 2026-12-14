import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { MapPin, MessageCircle, Navigation } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { ProviderProfile } from '../types';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { C, VerifiedCheck } from './CherryUI';

const HUBS = [
  { label: 'Eldoret', lat: 0.5143, lng: 35.2698 },
  { label: 'Kisumu', lat: -0.0917, lng: 34.768 },
  { label: 'Nakuru', lat: -0.3031, lng: 36.08 },
  { label: 'Nairobi', lat: -1.2864, lng: 36.8172 },
  { label: 'Mombasa', lat: -4.0435, lng: 39.6682 },
];

// Normalize Kenya bounding box [lat -4.7..1.4, lng 34.2..40.8] -> [0..100]
function toMapPct(lat: number, lng: number) {
  const x = Math.max(8, Math.min(92, ((lng - 34.0) / (40.8 - 34.0)) * 100));
  const y = Math.max(10, Math.min(90, ((1.4 - lat) / (1.4 - -4.7)) * 100));
  return { x, y };
}

export function KenyaRadarMap({ providers }: { providers: ProviderProfile[] }) {
  const {
    currency,
    getProviderDistanceKm,
    viewProviderProfile,
    startOrOpenConversation,
    requestUserLocation,
    locationLabel,
  } = useCherry();

  const [selectedId, setSelectedId] = useState<string | null>(providers[0]?.id ?? null);

  const selectedProvider = useMemo(
    () => providers.find((p) => p.id === selectedId) ?? providers[0] ?? null,
    [providers, selectedId]
  );

  return (
    <View style={styles.container}>
      <View style={styles.mapHeader}>
        <View style={styles.locPill}>
          <Navigation size={13} color={C.roseButton} />
          <Text style={styles.locLabel}>Radar: {locationLabel}</Text>
        </View>
        <Pressable onPress={() => void requestUserLocation()} style={styles.gpsBtn}>
          <Text style={styles.gpsBtnText}>Update GPS</Text>
        </Pressable>
      </View>

      {/* Interactive Kenya SVG Map Radar */}
      <View style={styles.canvas}>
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
          {HUBS.map((hub) => {
            const pt = toMapPct(hub.lat, hub.lng);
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

        {/* Companion Pins */}
        {providers.slice(0, 24).map((p) => {
          const pt = toMapPct(p.lat, p.lng);
          const active = selectedProvider?.id === p.id;
          const photo = getPrimaryPhoto(p);
          return (
            <Pressable
              key={p.id}
              onPress={() => setSelectedId(p.id)}
              style={[
                styles.pin,
                {
                  left: `${pt.x}%`,
                  top: `${pt.y}%`,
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
      </View>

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
    gap: 12,
    paddingBottom: 20,
  },
  mapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  },
  locLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: C.ink,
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
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
  },
  previewImgBox: {
    width: 62,
    height: 62,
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
