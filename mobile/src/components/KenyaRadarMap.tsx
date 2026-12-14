import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { Crosshair, MapPin, Navigation } from 'lucide-react-native';
import { ProviderProfile } from '../types';
import { COLORS, RADII } from '../theme/tokens';
import { NAIROBI_CENTER, NAIROBI_HUB_COORDS } from '../services/marketplaceData';
import { useCherry } from '../context/useCherry';
import { Avatar } from './CherryUI';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';

export function KenyaRadarMap({ providers }: { providers: ProviderProfile[] }) {
  const {
    userCoords,
    locationLabel,
    selectedLocation,
    requestUserLocation,
    getProviderDistanceKm,
    viewProviderProfile,
    currency,
  } = useCherry();
  const [focusedId, setFocusedId] = useState<string | null>(providers[0]?.id ?? null);

  const origin =
    userCoords ??
    NAIROBI_HUB_COORDS[selectedLocation] ??
    NAIROBI_CENTER;

  const plotted = useMemo(() => {
    const lats = [origin.lat, ...providers.map((p) => p.lat)];
    const lngs = [origin.lng, ...providers.map((p) => p.lng)];
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latSpan = Math.max(0.06, maxLat - minLat);
    const lngSpan = Math.max(0.06, maxLng - minLng);

    return providers.slice(0, 20).map((p) => {
      const xPct = 14 + ((p.lng - minLng) / lngSpan) * 72;
      const yPct = 84 - ((p.lat - minLat) / latSpan) * 68;
      return { provider: p, xPct, yPct };
    });
  }, [providers, origin.lat, origin.lng]);

  const focused = providers.find((p) => p.id === focusedId) ?? providers[0] ?? null;

  return (
    <View style={styles.wrap}>
      <View style={styles.topBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Navigation size={15} color={COLORS.cherry} />
          <Text style={styles.topText}>Origin: {locationLabel}</Text>
        </View>
        <Pressable onPress={() => void requestUserLocation()} style={styles.gpsBtn}>
          <Crosshair size={13} color={COLORS.cherryDark} />
          <Text style={styles.gpsBtnText}>Use Live GPS</Text>
        </Pressable>
      </View>

      <View style={styles.radarBox}>
        <Svg width="100%" height="100%" viewBox="0 0 300 220" style={StyleSheet.absoluteFill}>
          <Rect x="0" y="0" width="300" height="220" fill="#2A121D" />
          <Circle cx="150" cy="110" r="35" stroke="rgba(255,192,211,0.16)" strokeWidth="1" fill="none" />
          <Circle cx="150" cy="110" r="70" stroke="rgba(255,192,211,0.12)" strokeWidth="1" fill="none" />
          <Circle cx="150" cy="110" r="105" stroke="rgba(255,192,211,0.08)" strokeWidth="1" fill="none" />
          <Line x1="150" y1="0" x2="150" y2="220" stroke="rgba(255,192,211,0.08)" strokeWidth="1" />
          <Line x1="0" y1="110" x2="300" y2="110" stroke="rgba(255,192,211,0.08)" strokeWidth="1" />
        </Svg>

        {plotted.map(({ provider, xPct, yPct }) => {
          const isFocused = focused?.id === provider.id;
          return (
            <Pressable
              key={provider.id}
              onPress={() => setFocusedId(provider.id)}
              style={[
                styles.pin,
                {
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                  backgroundColor: isFocused ? COLORS.white : COLORS.cherry,
                  borderColor: isFocused ? COLORS.cherry : COLORS.white,
                },
              ]}
            >
              <MapPin size={12} color={isFocused ? COLORS.cherry : COLORS.white} />
            </Pressable>
          );
        })}

        <View style={styles.originBadge}>
          <Text style={styles.originBadgeText}>
            {providers.length} companion{providers.length === 1 ? '' : 's'} nearby
          </Text>
        </View>
      </View>

      {focused && (
        <Pressable onPress={() => viewProviderProfile(focused.id)} style={styles.previewCard}>
          <Avatar uri={getPrimaryPhoto(focused)} name={focused.displayName} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={styles.previewName}>
              {focused.displayName}, {focused.age}
            </Text>
            <Text style={styles.previewMeta}>
              {focused.neighborhood} · {getProviderDistanceKm(focused)} km away
            </Text>
            <Text style={styles.previewPrice}>
              {focused.startingPriceKes > 0
                ? `${formatCurrency(focused.startingPriceKes, currency)} / hr`
                : 'View services'}
            </Text>
          </View>
          <View style={styles.openPill}>
            <Text style={styles.openPillText}>View</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  gpsBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.cherryDark },
  radarBox: {
    height: 240,
    borderRadius: RADII.xl,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  pin: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    marginLeft: -14,
    marginTop: -14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    elevation: 4,
  },
  originBadge: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    backgroundColor: 'rgba(25,19,22,0.75)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  originBadgeText: { fontSize: 11, fontWeight: '600', color: COLORS.white },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  previewName: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  previewMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  previewPrice: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark, marginTop: 2 },
  openPill: {
    backgroundColor: COLORS.cherry,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  openPillText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
});
