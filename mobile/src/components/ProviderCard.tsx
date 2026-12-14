import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Heart, MapPin, ShieldCheck, Star } from 'lucide-react-native';
import { ProviderProfile } from '../types';
import { COLORS, RADII } from '../theme/tokens';
import { useCherry } from '../context/useCherry';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';

export function ProviderCard({
  provider,
  compact = false,
}: {
  provider: ProviderProfile;
  compact?: boolean;
}) {
  const {
    currency,
    userAccount,
    toggleSaveProvider,
    viewProviderProfile,
    getProviderDistanceKm,
  } = useCherry();

  const photo = getPrimaryPhoto(provider);
  const saved = userAccount?.savedProviderIds.includes(provider.id) ?? false;
  const distKm = getProviderDistanceKm(provider);

  return (
    <Pressable
      onPress={() => viewProviderProfile(provider.id)}
      style={[styles.card, compact && { width: 210 }]}
    >
      <View style={[styles.photoWrap, compact && { height: 185 }]}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText}>
              {provider.displayName.slice(0, 2).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={styles.topOverlay}>
          {provider.isOnline ? (
            <View style={styles.onlinePill}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Online</Text>
            </View>
          ) : (
            <View />
          )}

          <Pressable
            onPress={() => void toggleSaveProvider(provider.id)}
            hitSlop={8}
            style={styles.heartBtn}
          >
            <Heart
              size={16}
              color={saved ? COLORS.rose : COLORS.white}
              fill={saved ? COLORS.rose : 'transparent'}
            />
          </Pressable>
        </View>

        {provider.verificationStatus === 'verified' && (
          <View style={styles.verifiedTag}>
            <ShieldCheck size={12} color="#1D4ED8" />
            <Text style={styles.verifiedTagText}>Verified</Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {provider.displayName}, {provider.age}
          </Text>
          {provider.reviewCount > 0 && (
            <View style={styles.ratingRow}>
              <Star size={12} color="#F59E0B" fill="#F59E0B" />
              <Text style={styles.ratingText}>{provider.rating.toFixed(1)}</Text>
            </View>
          )}
        </View>

        <View style={styles.locRow}>
          <MapPin size={12} color={COLORS.muted} />
          <Text style={styles.locText} numberOfLines={1}>
            {provider.neighborhood} · {distKm} km
          </Text>
        </View>

        <Text style={styles.headline} numberOfLines={1}>
          {provider.headline || provider.shortBio || 'Verified Kenya companion'}
        </Text>

        <View style={styles.priceRow}>
          <Text style={styles.priceText}>
            {provider.startingPriceKes > 0
              ? `${formatCurrency(provider.startingPriceKes, currency)} / hr`
              : 'Custom rates'}
          </Text>
          {provider.isFeatured && (
            <Text style={styles.featuredBadge}>Featured</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    shadowColor: COLORS.ink,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  photoWrap: { height: 220, backgroundColor: COLORS.cherrySoft, position: 'relative' },
  photo: { width: '100%', height: '100%' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderText: { fontSize: 32, fontWeight: '700', color: COLORS.cherryDark },
  topOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(17,24,39,0.72)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#10B981' },
  onlineText: { color: COLORS.white, fontSize: 10, fontWeight: '700' },
  heartBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(17,24,39,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedTag: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  verifiedTagText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8' },
  body: { padding: 12, gap: 4 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.ink, flex: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 11, color: COLORS.muted, fontWeight: '500' },
  headline: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  priceText: { fontSize: 13, fontWeight: '800', color: COLORS.cherryDark },
  featuredBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.cherryDark,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.full,
  },
});
