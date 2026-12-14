import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ArrowLeft,
  Calendar,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
} from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { formatCurrency } from '../../utils/format';
import { PrimaryButton, StatusPill, VerifiedBadge } from '../../components/CherryUI';

export function ProviderDetailScreen() {
  const {
    providers,
    selectedProviderId,
    providerReviews,
    userAccount,
    currency,
    goBack,
    toggleSaveProvider,
    startOrOpenConversation,
    openBookingModal,
    openReportModal,
    getProviderDistanceKm,
  } = useCherry();

  const provider = providers.find((p) => p.id === selectedProviderId) ?? null;
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  if (!provider) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>Companion profile unavailable</Text>
        <Pressable onPress={() => goBack('home')} style={styles.backPill}>
          <Text style={styles.backPillText}>Back to Home</Text>
        </Pressable>
      </View>
    );
  }

  const saved = userAccount?.savedProviderIds.includes(provider.id) ?? false;
  const photos = provider.photos;
  const activePhoto = photos[activePhotoIndex]?.url ?? photos[0]?.url;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Top Gallery */}
        <View style={styles.galleryBox}>
          {activePhoto ? (
            <Image source={{ uri: activePhoto }} style={styles.mainPhoto} resizeMode="cover" />
          ) : (
            <View style={styles.placeholder}>
              <Text style={styles.placeholderText}>
                {provider.displayName.slice(0, 2).toUpperCase()}
              </Text>
            </View>
          )}

          <View style={styles.galleryTopBar}>
            <Pressable onPress={() => goBack('home')} style={styles.circleBtn}>
              <ArrowLeft size={18} color={COLORS.ink} />
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                onPress={() =>
                  openReportModal({
                    targetType: 'provider',
                    targetId: provider.id,
                    targetName: provider.displayName,
                  })
                }
                style={styles.circleBtn}
              >
                <Flag size={16} color={COLORS.rose} />
              </Pressable>
              <Pressable
                onPress={() => void toggleSaveProvider(provider.id)}
                style={styles.circleBtn}
              >
                <Heart
                  size={17}
                  color={saved ? COLORS.rose : COLORS.ink}
                  fill={saved ? COLORS.rose : 'transparent'}
                />
              </Pressable>
            </View>
          </View>
        </View>

        {photos.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbRow}>
            {photos.map((ph, idx) => (
              <Pressable
                key={ph.id}
                onPress={() => setActivePhotoIndex(idx)}
                style={[styles.thumbWrap, activePhotoIndex === idx && styles.thumbActive]}
              >
                <Image source={{ uri: ph.url }} style={styles.thumbImg} resizeMode="cover" />
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={styles.section}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>
              {provider.displayName}, {provider.age}
            </Text>
            {provider.verificationStatus === 'verified' && <VerifiedBadge />}
          </View>

          <View style={styles.metaRow}>
            <MapPin size={14} color={COLORS.cherry} />
            <Text style={styles.metaText}>
              {provider.neighborhood}, {provider.city} · {getProviderDistanceKm(provider)} km away
            </Text>
          </View>

          <View style={styles.badgeRow}>
            <StatusPill
              label={provider.isOnline ? 'Available now' : provider.availabilityLabel || 'Offline'}
              bg={provider.isOnline ? COLORS.emeraldSoft : COLORS.bgSoft}
              color={provider.isOnline ? COLORS.emerald : COLORS.muted}
            />
            {provider.reviewCount > 0 && (
              <StatusPill
                label={`★ ${provider.rating.toFixed(1)} (${provider.reviewCount} reviews)`}
                bg="#FFFBEB"
                color="#B45309"
              />
            )}
          </View>

          {!!provider.headline && <Text style={styles.headline}>{provider.headline}</Text>}
          {!!(provider.fullBio || provider.shortBio) && (
            <Text style={styles.bio}>{provider.fullBio || provider.shortBio}</Text>
          )}
        </View>

        {/* Languages & Boundaries */}
        {(provider.languages.length > 0 || provider.boundaries.length > 0) && (
          <View style={styles.card}>
            {provider.languages.length > 0 && (
              <>
                <Text style={styles.cardTitle}>Languages</Text>
                <View style={styles.chipWrap}>
                  {provider.languages.map((lang) => (
                    <StatusPill key={lang} label={lang} />
                  ))}
                </View>
              </>
            )}

            {provider.boundaries.length > 0 && (
              <>
                <Text style={[styles.cardTitle, provider.languages.length > 0 && { marginTop: 14 }]}>
                  Boundaries & Standards
                </Text>
                <View style={styles.chipWrap}>
                  {provider.boundaries.map((b) => (
                    <StatusPill key={b} label={b} bg={COLORS.bgSoft} color={COLORS.ink} />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {/* Services & Rates */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Services & Rates</Text>
          {provider.services.length > 0 ? (
            <View style={{ gap: 10, marginTop: 10 }}>
              {provider.services.map((srv) => (
                <View key={srv.id} style={styles.serviceBox}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.serviceTitle}>{srv.title}</Text>
                    <Text style={styles.serviceDesc}>{srv.description || srv.category}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.serviceRate}>
                      {formatCurrency(srv.hourlyRateKes, currency)}
                    </Text>
                    <Text style={styles.serviceHour}>per hr · min {srv.minHours}h</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.serviceDesc}>
              {provider.startingPriceKes > 0
                ? `Companion session from ${formatCurrency(provider.startingPriceKes, currency)} / hr.`
                : 'Message to discuss availability and rates.'}
            </Text>
          )}
        </View>

        {/* Reviews */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Verified Client Reviews ({providerReviews.length})</Text>
          {providerReviews.length === 0 ? (
            <Text style={[styles.serviceDesc, { marginTop: 6 }]}>No verified reviews yet.</Text>
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {providerReviews.map((rev) => (
                <View key={rev.id} style={styles.reviewBox}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewAuthor}>{rev.clientName}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Star size={12} color="#F59E0B" fill="#F59E0B" />
                      <Text style={styles.reviewRating}>{rev.rating}.0</Text>
                    </View>
                  </View>
                  <Text style={styles.reviewComment}>{rev.comment}</Text>
                  <Text style={styles.reviewMeta}>
                    {rev.serviceTitle} · {rev.date}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Sticky Actions */}
      <View style={styles.footerBar}>
        <Pressable
          onPress={() => void startOrOpenConversation(provider.id)}
          style={styles.chatBtn}
        >
          <MessageCircle size={18} color={COLORS.cherryDark} />
          <Text style={styles.chatBtnText}>Message</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            title="Request Booking"
            onPress={() => openBookingModal(provider.id)}
            icon={<Calendar size={16} color={COLORS.white} />}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingBottom: 100, gap: 12 },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  backPill: {
    marginTop: 12,
    backgroundColor: COLORS.cherry,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.full,
  },
  backPillText: { color: COLORS.white, fontWeight: '700' },
  galleryBox: { height: 320, backgroundColor: COLORS.cherrySoft, position: 'relative' },
  mainPhoto: { width: '100%', height: '100%' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderText: { fontSize: 48, fontWeight: '800', color: COLORS.cherryDark },
  galleryTopBar: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRow: { paddingHorizontal: 16, gap: 8 },
  thumbWrap: {
    width: 60,
    height: 60,
    borderRadius: RADII.sm,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbActive: { borderColor: COLORS.cherry },
  thumbImg: { width: '100%', height: '100%' },
  section: { paddingHorizontal: 16, gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 24, fontWeight: '800', color: COLORS.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 13, color: COLORS.muted, fontWeight: '500' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  headline: { fontSize: 15, fontWeight: '700', color: COLORS.ink, marginTop: 4 },
  bio: { fontSize: 14, color: COLORS.muted, lineHeight: 21 },
  card: {
    marginHorizontal: 16,
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  serviceBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.bgSoft,
    padding: 12,
    borderRadius: RADII.md,
  },
  serviceTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  serviceDesc: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  serviceRate: { fontSize: 14, fontWeight: '800', color: COLORS.cherryDark },
  serviceHour: { fontSize: 10, color: COLORS.muted },
  reviewBox: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  reviewAuthor: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  reviewRating: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  reviewComment: { fontSize: 13, color: COLORS.ink, marginTop: 4, lineHeight: 18 },
  reviewMeta: { fontSize: 11, color: COLORS.muted, marginTop: 4 },
  footerBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  chatBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cherrySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chatBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.cherryDark },
});
