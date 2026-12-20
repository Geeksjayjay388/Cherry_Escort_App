import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, MapPin, MessageCircle, Star } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { ProviderProfile } from '../types';
import { formatCurrency, getPrimaryPhoto } from '../utils/format';
import { C, VerifiedCheck, triggerSelectionHaptic } from './CherryUI';

interface ProviderCardProps {
  provider: ProviderProfile;
  compact?: boolean;
}

export function ProviderCard({ provider, compact = false }: ProviderCardProps) {
  const {
    currency,
    userAccount,
    toggleSaveProvider,
    viewProviderProfile,
    openBookingModal,
    startOrOpenConversation,
    getProviderDistanceKm,
  } = useCherry();

  const isSaved = userAccount?.savedProviderIds.includes(provider.id) ?? false;
  const distanceKm = getProviderDistanceKm(provider);
  const primaryPhoto = getPrimaryPhoto(provider);
  const initials = provider.displayName.slice(0, 2).toUpperCase();
  const hasPublicPrice = provider.startingPriceKes > 0;
  const hasReviews = provider.reviewCount > 0;
  const briefSummary =
    provider.shortBio.trim() ||
    provider.headline.trim() ||
    [
      provider.categories.slice(0, 2).join(' · '),
      provider.languages.slice(0, 2).join(', '),
    ]
      .filter(Boolean)
      .join(' · ') ||
    `${provider.availabilityLabel} in ${provider.neighborhood || provider.city}`;
  const briefTags = [
    provider.age ? `${provider.age} yrs` : '',
    provider.languages[0] || '',
    provider.categories[0] || '',
  ]
    .filter(Boolean)
    .slice(0, 2)
    .join(' · ');

  if (compact) {
    return (
      <View style={[styles.card, styles.cardCompact]}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            viewProviderProfile(provider.id);
          }}
          style={styles.portraitWrapCompact}
        >
          {primaryPhoto ? (
            <Image source={{ uri: primaryPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : (
            <LinearGradient colors={['#2E1624', '#4B2138']} style={styles.noPhotoFill}>
              <Text style={styles.noPhotoInitials}>{initials}</Text>
            </LinearGradient>
          )}

          <LinearGradient
            colors={['rgba(0,0,0,0.06)', 'rgba(0,0,0,0.32)', 'rgba(0,0,0,0.88)']}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />

          {/* Top badges */}
          <View style={styles.topOverlay}>
            {provider.isOnline ? (
              <View style={styles.onlinePill}>
                <View style={styles.onlineDot} />
                <Text style={styles.onlineText}>Available now</Text>
              </View>
            ) : (
              <View />
            )}

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                void toggleSaveProvider(provider.id);
              }}
              style={styles.heartBtn}
              hitSlop={6}
              accessibilityLabel={isSaved ? 'Remove favorite' : 'Save favorite'}
            >
              <Heart
                size={14}
                color={isSaved ? '#F42E85' : '#FFFFFF'}
                fill={isSaved ? '#F42E85' : 'transparent'}
              />
            </Pressable>
          </View>

          {/* Bottom Identity Scrim */}
          <View style={styles.bottomOverlayCompact}>
            <View style={styles.nameRow}>
              <Text style={styles.nameTextCompact} numberOfLines={1}>
                {provider.displayName}
                {provider.age ? `, ${provider.age}` : ''}
              </Text>
              {provider.verificationStatus === 'verified' && <VerifiedCheck size={14} />}
            </View>

            <View style={styles.locRow}>
              <MapPin size={11} color="#FF7DA8" />
              <Text style={styles.locTextCompact} numberOfLines={1}>
                {provider.neighborhood || 'Nairobi'} · {distanceKm}km
              </Text>
            </View>
          </View>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      {/* Portrait Area */}
      <Pressable
        onPress={() => {
          triggerSelectionHaptic();
          viewProviderProfile(provider.id);
        }}
        style={styles.portraitWrap}
      >
        {primaryPhoto ? (
          <Image source={{ uri: primaryPhoto }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <LinearGradient colors={['#2E1624', '#4B2138']} style={styles.noPhotoFill}>
            <Text style={styles.noPhotoInitials}>{initials}</Text>
          </LinearGradient>
        )}

        <LinearGradient
          colors={['rgba(18,9,15,0.08)', 'rgba(18,9,15,0.12)', 'rgba(20,9,16,0.90)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Top badges */}
        <View style={styles.topOverlay}>
          {provider.isOnline ? (
            <View style={styles.onlinePill}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>Available now</Text>
            </View>
          ) : (
            <View />
          )}

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              void toggleSaveProvider(provider.id);
            }}
            style={styles.heartBtn}
            hitSlop={6}
            accessibilityLabel={isSaved ? 'Remove favorite' : 'Save favorite'}
          >
            <Heart
              size={14}
              color={isSaved ? '#F42E85' : '#FFFFFF'}
              fill={isSaved ? '#F42E85' : 'transparent'}
            />
          </Pressable>
        </View>

        {/* Bottom Identity Scrim */}
        <View style={styles.bottomOverlay}>
          <View style={styles.nameRow}>
            <Text style={styles.nameText} numberOfLines={1}>
              {provider.displayName}
              {provider.age ? `, ${provider.age}` : ''}
            </Text>
            {provider.verificationStatus === 'verified' && <VerifiedCheck size={14} />}
          </View>

          <View style={styles.locRow}>
            <MapPin size={10} color="#FF9FBE" />
            <Text style={styles.locText} numberOfLines={1}>
              {provider.neighborhood || 'Nairobi'} · {distanceKm}km
            </Text>
          </View>

          {(hasReviews || hasPublicPrice) && (
            <View style={styles.metaBar}>
              {hasReviews ? (
                <View style={styles.ratingRow}>
                  <Star size={11} color="#FBBF24" fill="#FBBF24" />
                  <Text style={styles.ratingNum}>{provider.rating.toFixed(1)}</Text>
                </View>
              ) : (
                <View />
              )}
              {hasPublicPrice ? (
                <Text style={styles.rateText}>
                  {formatCurrency(provider.startingPriceKes, currency)}/hr
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </Pressable>

      {/* Bottom Body, Brief Companion Info & Quick Actions */}
      <View style={[styles.body, compact && { padding: 10, gap: 7 }]}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            viewProviderProfile(provider.id);
          }}
          style={{ gap: 2 }}
        >
          {!compact && provider.headline ? (
            <Text style={styles.headline} numberOfLines={1}>
              {provider.headline}
            </Text>
          ) : null}
          <Text style={[styles.bio, compact && styles.bioCompact]} numberOfLines={2}>
            {briefSummary}
          </Text>
          {briefTags ? (
            <Text style={styles.briefMetaText} numberOfLines={1}>
              {briefTags}
            </Text>
          ) : null}
        </Pressable>

        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              void startOrOpenConversation(provider.id);
            }}
            style={styles.msgBtn}
            accessibilityLabel={`Message ${provider.displayName}`}
          >
            <MessageCircle size={15} color={C.ink} />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              openBookingModal(provider.id);
            }}
            style={styles.bookBtn}
          >
            <Text style={styles.bookBtnText}>Book</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.borderSoft,
    overflow: 'hidden',
    shadowColor: '#25131F',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardCompact: {
    borderRadius: 22,
    borderWidth: 0,
    elevation: 4,
    shadowColor: '#1A0814',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  portraitWrapCompact: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#2E1624',
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'space-between',
  },
  bottomOverlayCompact: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 3,
  },
  nameTextCompact: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  locTextCompact: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.9)',
    flexShrink: 1,
    fontWeight: '500',
  },
  portraitWrap: {
    width: '100%',
    aspectRatio: 4 / 4.7,
    backgroundColor: '#FCE7EF',
    position: 'relative',
    justifyContent: 'space-between',
  },
  noPhotoFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noPhotoInitials: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FF9FBE',
  },
  topOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 9,
  },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(16, 185, 129, 0.92)',
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  onlineText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
  heartBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(20, 9, 16, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomOverlay: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  nameText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    flexShrink: 1,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  locText: {
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.84)',
    flexShrink: 1,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingNum: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  rateText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FF9FBE',
    fontVariant: ['tabular-nums'],
  },
  body: {
    padding: 12,
    gap: 10,
  },
  headline: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.ink,
  },
  bio: {
    fontSize: 11.5,
    color: C.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  bioCompact: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 0,
  },
  briefMetaText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#8F294E',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  msgBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF9FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookBtn: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
