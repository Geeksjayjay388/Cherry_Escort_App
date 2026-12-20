import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  Flag,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import {
  formatCurrency,
  formatCurrencyDual,
  formatTime12h,
  getPrimaryPhoto,
  isProviderPubliclyVisible,
} from '../utils/format';
import { C, CherryAvatar, VerifiedCheck, triggerSelectionHaptic } from '../components/CherryUI';
import { KenyaRadarMap } from '../components/KenyaRadarMap';

export function ProviderDetailScreen() {
  const insets = useSafeAreaInsets();
  const detailScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const {
    firebaseUser,
    providers,
    bookings,
    providerReviews,
    userAccount,
    currency,
    selectedProviderId,
    getProviderDistanceKm,
    goBack,
    toggleSaveProvider,
    openBookingModal,
    startOrOpenConversation,
    openReportModal,
    submitReview,
  } = useCherry();

  const rawProvider = providers.find((p) => p.id === selectedProviderId);
  const provider = rawProvider && isProviderPubliclyVisible(rawProvider) ? rawProvider : null;
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const completedUnreviewedBooking = useMemo(() => {
    if (!provider || !firebaseUser?.uid) return null;
    return (
      bookings.find(
        (b) =>
          b.clientId === firebaseUser.uid &&
          b.providerId === provider.id &&
          (b.status === 'completed' || b.escrowStatus === 'released') &&
          !b.reviewSubmitted
      ) ?? null
    );
  }, [bookings, firebaseUser?.uid, provider]);

  const handlePublishReview = async () => {
    if (!completedUnreviewedBooking || !reviewComment.trim() || submittingReview) return;
    setSubmittingReview(true);
    try {
      await submitReview(completedUnreviewedBooking.id, reviewRating, reviewComment);
      setReviewComment('');
      setReviewRating(5);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!provider) {
    return (
      <View style={styles.notFoundWrap}>
        <Text style={styles.notFoundTitle}>Companion profile not available</Text>
        <Text style={{ fontSize: 13, color: '#6B5362', textAlign: 'center', marginTop: 4, marginBottom: 12 }}>
          This companion profile is currently inactive, incomplete, or undergoing onboarding setup.
        </Text>
        <Pressable onPress={() => goBack('explore')} style={styles.notFoundBtn}>
          <Text style={styles.notFoundBtnText}>Back to explore</Text>
        </Pressable>
      </View>
    );
  }

  const isSaved = (userAccount?.savedProviderIds ?? []).includes(provider.id);
  const photos = provider.photos;
  const activePhoto = photos[activePhotoIndex] ?? photos[0];
  const distanceKm = getProviderDistanceKm(provider);
  const firstName = provider.displayName.split(' ')[0];

  const reviewsForProvider = providerReviews.filter((r) => r.providerId === provider.id);

  return (
    <KeyboardAvoidingView
      style={styles.scroll}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 56 : 0}
    >
      <ScrollView
        ref={detailScrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
      {/* Top Bar */}
      <View style={styles.topActions}>
        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            goBack('explore');
          }}
          style={styles.backBtn}
        >
          <ArrowLeft size={17} color="#6B5362" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.rightTopActions}>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              void toggleSaveProvider(provider.id);
            }}
            style={[styles.savePill, isSaved && styles.savePillActive]}
          >
            <Bookmark
              size={15}
              color={isSaved ? C.roseDark : C.inkDark}
              fill={isSaved ? C.roseBright : 'transparent'}
            />
            <Text style={[styles.savePillText, isSaved && { color: C.roseDark }]}>
              {isSaved ? 'Saved' : 'Save profile'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              openReportModal({
                targetType: 'provider',
                targetId: provider.id,
                targetName: provider.displayName,
              })
            }
            style={styles.reportPill}
          >
            <Flag size={14} color="#6B5362" />
          </Pressable>
        </View>
      </View>

      {/* Gallery Hero */}
      <Pressable
        onPress={() => activePhoto && setLightboxOpen(true)}
        style={styles.heroGalleryCard}
      >
        {activePhoto?.url ? (
          <Image source={{ uri: activePhoto.url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <LinearGradient colors={['#2A111D', '#522038']} style={styles.discreetFallback}>
            <Text style={styles.discreetInitials}>{provider.displayName.slice(0, 2)}</Text>
            <Text style={styles.discreetSub}>
              {provider.isDiscreetPortfolio
                ? 'Discreet private atelier · Request verified photo access in chat'
                : 'No public photos uploaded yet'}
            </Text>
          </LinearGradient>
        )}
        <LinearGradient
          colors={['transparent', 'rgba(31,14,24,0.85)']}
          locations={[0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroOverlayBottom}>
          <View style={styles.heroBadgeRow}>
            <View style={styles.ratingGlassPill}>
              <Star size={12} color="#FF8DB7" fill="#FF8DB7" />
              <Text style={styles.ratingGlassText}>
                {provider.rating.toFixed(2)} ({provider.reviewCount} reviews)
              </Text>
            </View>
            {provider.startingPriceKes > 0 && (
              <View style={styles.pricePinkPill}>
                <Text style={styles.pricePinkText}>
                  {formatCurrency(provider.startingPriceKes, currency)} / hr
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.heroCaption} numberOfLines={1}>
            {activePhoto?.caption || `${provider.displayName} in ${provider.neighborhood}, Kenya`}
          </Text>
        </View>
      </Pressable>

      {/* Thumbnail Strip */}
      {photos.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbRow}>
          {photos.map((ph, idx) => (
            <Pressable
              key={ph.id}
              onPress={() => setActivePhotoIndex(idx)}
              style={[styles.thumbBox, idx === activePhotoIndex && styles.thumbBoxActive]}
            >
              <Image source={{ uri: ph.url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Discreet Portfolio Callout */}
      {provider.isDiscreetPortfolio && photos.length === 0 && (
        <View style={styles.discreetCard}>
          <View style={styles.discreetCardRow}>
            <Lock size={18} color={C.roseDark} />
            <View style={{ flex: 1 }}>
              <Text style={styles.discreetCardTitle}>Discreet portfolio enabled</Text>
              <Text style={styles.discreetCardSub}>
                {provider.displayName} shares private editorial portraits selectively after a respectful introduction.
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() =>
              void startOrOpenConversation(
                provider.id,
                `Hello ${firstName}, I would love to connect and request access to your private portfolio.`
              )
            }
            style={styles.requestAccessBtn}
          >
            <Text style={styles.requestAccessText}>Request access</Text>
          </Pressable>
        </View>
      )}

      {/* Luxury Dark Booking Panel (First on Mobile, mirroring ProviderDetailPage order-first) */}
      <LinearGradient
        colors={['#281721', '#3A1C2C', '#64223F']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.luxuryPanel}
      >
        <View style={styles.luxTopRow}>
          <View>
            <Text style={styles.luxNeighborhood}>
              {provider.neighborhood.toUpperCase()}, {provider.city.toUpperCase()}
            </Text>
            <Text style={styles.luxName}>{firstName}</Text>
          </View>
          <CherryAvatar
            uri={getPrimaryPhoto(provider)}
            initials={provider.displayName.slice(0, 2)}
            size={48}
            borderColor="rgba(255,255,255,0.3)"
          />
        </View>

        <View style={styles.luxRateCard}>
          <View style={styles.luxRateRow}>
            <View>
              <Text style={styles.luxRateMain}>
                {formatCurrency(provider.startingPriceKes, currency)}
                <Text style={styles.luxRatePer}> / hour</Text>
              </Text>
              <Text style={styles.luxRateAlt}>
                {formatCurrency(provider.startingPriceKes, currency === 'KES' ? 'USD' : 'KES')} equivalent
              </Text>
            </View>
            <View style={styles.luxStatusRow}>
              <View style={styles.luxGreenDot} />
              <Text style={styles.luxStatusText}>{provider.availabilityLabel}</Text>
            </View>
          </View>

          <View style={styles.luxMetaList}>
            <View style={styles.luxMetaRow}>
              <Text style={styles.luxMetaKey}>Response time</Text>
              <Text style={styles.luxMetaVal}>{provider.responseTime}</Text>
            </View>
            <View style={styles.luxMetaRow}>
              <Text style={styles.luxMetaKey}>Distance</Text>
              <Text style={styles.luxMetaVal}>~{distanceKm} km away</Text>
            </View>
            <View style={styles.luxMetaRow}>
              <Text style={styles.luxMetaKey}>Escrow protection</Text>
              <Text style={[styles.luxMetaVal, { color: '#FFB3CA' }]}>100% Protected</Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => {
            triggerSelectionHaptic();
            openBookingModal(provider.id);
          }}
          style={styles.luxPrimaryBtn}
        >
          <Calendar size={17} color="#FFFFFF" />
          <Text style={styles.luxPrimaryText}>Request booking &amp; live map</Text>
          <ArrowRight size={17} color="#FFFFFF" />
        </Pressable>

        <Pressable
          onPress={() =>
            void startOrOpenConversation(
              provider.id,
              `Hello ${firstName}, I saw your profile on Cherry and would love to connect.`
            )
          }
          style={styles.luxSecondaryBtn}
        >
          <MessageCircle size={17} color="#FF8DB7" />
          <Text style={styles.luxSecondaryText}>Direct secure chat</Text>
        </Pressable>

        <Text style={styles.luxFootnote}>
          Funds are held securely by Cherry in escrow and released only after service completion.
        </Text>
      </LinearGradient>

      {/* Identity & Biography Card */}
      <View style={styles.card}>
        <View style={styles.metaTopRow}>
          <Text style={[styles.availStatus, provider.isOnline && { color: '#047857' }]}>
            {provider.availabilityLabel}
          </Text>
          <Text style={styles.dotSep}>·</Text>
          <View style={styles.verifiedRow}>
            {provider.verificationStatus === 'verified' && <VerifiedCheck size={14} />}
            <Text style={styles.verifiedText}>
              {provider.verificationStatus === 'verified'
                ? 'Verified Companion'
                : provider.verificationStatus}
            </Text>
          </View>
          <Text style={styles.dotSep}>·</Text>
          <Text style={styles.availStatus}>Member since {provider.joinedDate}</Text>
        </View>

        <View style={styles.identityRow}>
          {provider.verificationStatus === 'verified' && <VerifiedCheck size={22} />}
          <Text style={styles.identityTitle}>
            {provider.displayName}
            {provider.age ? `, ${provider.age}` : ''}
          </Text>
        </View>

        {provider.headline ? <Text style={styles.headline}>{provider.headline}</Text> : null}

        <View style={styles.factsWrap}>
          <View style={styles.factItem}>
            <MapPin size={14} color={C.roseDark} />
            <Text style={styles.factBold}>
              {provider.neighborhood}, {provider.city} (~{distanceKm} km away)
            </Text>
          </View>
          <View style={styles.factItem}>
            <Star size={14} color={C.roseBright} fill={C.roseBright} />
            <Text style={styles.factBold}>
              {provider.rating.toFixed(2)} ({provider.reviewCount} verified reviews)
            </Text>
          </View>
          <View style={styles.factItem}>
            <Globe size={14} color="#6B5362" />
            <Text style={styles.factMuted}>{provider.languages.join(', ')}</Text>
          </View>
        </View>

        <View style={styles.aboutSection}>
          <View style={styles.aboutHeader}>
            <Text style={styles.aboutTitle}>About {firstName}</Text>
            {provider.verificationStatus === 'verified' && <VerifiedCheck size={15} />}
          </View>
          <Text style={styles.aboutText}>
            {provider.fullBio || provider.shortBio || 'Available for curated engagements across Kenya.'}
          </Text>
        </View>
      </View>

      {/* Services & Rates */}
      <View style={styles.sectionBlock}>
        <Text style={styles.eyebrow}>CURATED ENGAGEMENTS</Text>
        <Text style={styles.sectionTitle}>Services &amp; rates</Text>
        <Text style={styles.sectionSub}>
          Standard durations: {provider.durations.map((d) => `${d}h`).join(' · ')} · Shown in {currency}
        </Text>

        <View style={styles.servicesCard}>
          {provider.services.length === 0 ? (
            <View style={styles.serviceRow}>
              <Text style={styles.serviceTitle}>Companion session</Text>
              <Text style={styles.serviceMeta}>Hourly rate · Booking details agreed in chat</Text>
              <Text style={styles.serviceDesc}>
                Book using the companion’s starting rate, then confirm the plan together in chat.
              </Text>
              <View style={styles.serviceFooter}>
                <Text style={styles.servicePrice}>
                  {formatCurrency(provider.startingPriceKes, currency)} / hr
                </Text>
                <Pressable
                  disabled={provider.startingPriceKes <= 0}
                  onPress={() => openBookingModal(provider.id)}
                  style={[styles.selectServiceBtn, provider.startingPriceKes <= 0 && { opacity: 0.5 }]}
                >
                  <Text style={styles.selectServiceText}>Book session</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            provider.services.map((srv, idx) => (
              <View
                key={srv.id}
                style={[styles.serviceRow, idx > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}
              >
                <Text style={styles.serviceTitle}>{srv.title}</Text>
                <Text style={styles.serviceMeta}>
                  {srv.category} · Minimum {srv.minHours} hours
                </Text>
                {srv.description ? <Text style={styles.serviceDesc}>{srv.description}</Text> : null}
                <View style={styles.serviceFooter}>
                  <View>
                    <Text style={styles.servicePrice}>
                      {formatCurrency(srv.hourlyRateKes, currency)} / hr
                    </Text>
                    <Text style={styles.serviceDual}>
                      {formatCurrencyDual(srv.hourlyRateKes, currency)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => openBookingModal(provider.id)}
                    style={styles.selectServiceBtn}
                  >
                    <Text style={styles.selectServiceText}>Select service</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      </View>

      {/* Typical Availability */}
      <View style={styles.sectionBlock}>
        <View style={styles.rowTitle}>
          <Calendar size={18} color={C.roseBright} />
          <Text style={styles.sectionTitle}>Typical availability</Text>
        </View>
        <View style={styles.availGrid}>
          {provider.availability.map((day) => (
            <View
              key={day.day}
              style={[styles.availDayCard, !day.enabled && styles.availDayDisabled]}
            >
              <Text style={styles.availDayName}>{day.day}</Text>
              {day.enabled && day.slots.length > 0 ? (
                <View style={{ marginTop: 6, gap: 2 }}>
                  {day.slots.slice(0, 3).map((s) => (
                    <Text key={s} style={styles.availSlotText}>
                      {formatTime12h(s)}
                    </Text>
                  ))}
                  {day.slots.length > 3 && (
                    <Text style={styles.availMore}>+{day.slots.length - 3} more</Text>
                  )}
                </View>
              ) : (
                <Text style={styles.availOff}>Unavailable</Text>
              )}
            </View>
          ))}
        </View>
      </View>

      {/* Boundaries & Expectations */}
      <View style={styles.card}>
        <View style={styles.rowTitle}>
          <ShieldCheck size={18} color={C.roseBright} />
          <Text style={styles.aboutTitle}>Boundaries &amp; expectations</Text>
        </View>
        <View style={{ gap: 8 }}>
          {provider.boundaries.map((b, i) => (
            <View key={i} style={styles.boundaryRow}>
              <Text style={styles.boundaryNum}>0{i + 1}.</Text>
              <Text style={styles.boundaryText}>{b}</Text>
            </View>
          ))}
        </View>
        <View style={styles.cancelPolicyBox}>
          <Text style={styles.cancelPolicyText}>
            <Text style={{ fontWeight: '700', color: C.inkDark }}>Cancellation policy: </Text>
            {provider.cancellationPolicy}
          </Text>
        </View>
      </View>

      {/* Service Area Map */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>Service areas across Kenya</Text>
        <Text style={styles.sectionSub}>
          Serves {provider.serviceAreas.join(' · ')}. Exact meeting point is shared securely after booking confirmation.
        </Text>
        <KenyaRadarMap providers={[provider]} singleAreaMode />
      </View>

      {/* Verified Reviews & Client Rating */}
      <View style={styles.sectionBlock}>
        <View style={styles.reviewsHeader}>
          <Text style={styles.sectionTitle}>Client reviews ({reviewsForProvider.length})</Text>
          <View style={styles.factItem}>
            <Star size={14} color={C.roseBright} fill={C.roseBright} />
            <Text style={styles.factBold}>{provider.rating.toFixed(2)} avg</Text>
          </View>
        </View>

        {completedUnreviewedBooking && (
          <View style={styles.rateComposerCard}>
            <Text style={styles.rateComposerTitle}>Rate &amp; review {firstName}</Text>
            <Text style={styles.sectionSub}>
              For your completed {completedUnreviewedBooking.serviceTitle} ({completedUnreviewedBooking.referenceCode})
            </Text>
            <View style={styles.starsPickerRow}>
              {[1, 2, 3, 4, 5].map((starNum) => (
                <Pressable
                  key={starNum}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setReviewRating(starNum);
                  }}
                  hitSlop={6}
                  style={styles.starTapBtn}
                >
                  <Star
                    size={26}
                    color={starNum <= reviewRating ? '#F59E0B' : '#DECED5'}
                    fill={starNum <= reviewRating ? '#F59E0B' : 'transparent'}
                  />
                </Pressable>
              ))}
              <Text style={styles.starScoreLabel}>{reviewRating}.0 / 5</Text>
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              multiline
              maxLength={800}
              onFocus={() => {
                setTimeout(() => detailScrollRef.current?.scrollToEnd({ animated: true }), 140);
              }}
              placeholder={`Share polite feedback about ${firstName}...`}
              placeholderTextColor="#8A7280"
              style={styles.reviewInput}
            />
            <Pressable
              disabled={!reviewComment.trim() || submittingReview}
              onPress={() => void handlePublishReview()}
              style={[
                styles.publishReviewBtn,
                (!reviewComment.trim() || submittingReview) && { opacity: 0.5 },
              ]}
            >
              <Text style={styles.publishReviewText}>
                {submittingReview ? 'Publishing…' : 'Publish rating & review'}
              </Text>
            </Pressable>
          </View>
        )}

        {reviewsForProvider.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionSub}>
              {completedUnreviewedBooking
                ? `Be the first verified client to publish a rating for ${firstName} above.`
                : 'No published reviews yet. Verified clients may rate and leave feedback after completing a booking.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {reviewsForProvider.map((rev) => (
              <View key={rev.id} style={styles.card}>
                <View style={styles.reviewsHeader}>
                  <Text style={styles.reviewAuthor}>
                    {rev.clientName}{' '}
                    <Text style={styles.reviewMeta}>
                      · {rev.date} · {rev.serviceTitle}
                    </Text>
                  </Text>
                  <View style={styles.factItem}>
                    <Star size={13} color={C.roseBright} fill={C.roseBright} />
                    <Text style={styles.factBold}>{rev.rating}.0</Text>
                  </View>
                </View>
                <Text style={styles.aboutText}>{rev.comment}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Fullscreen Photo Lightbox */}
      <Modal
        visible={lightboxOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxOpen(false)}
      >
        <View style={styles.lightboxBackdrop}>
          <Pressable onPress={() => setLightboxOpen(false)} style={styles.lightboxClose}>
            <X size={22} color="#FFFFFF" />
          </Pressable>
          {activePhoto?.url ? (
            <Image source={{ uri: activePhoto.url }} style={styles.lightboxImg} resizeMode="contain" />
          ) : null}
          {activePhoto?.caption ? (
            <Text style={styles.lightboxCaption}>{activePhoto.caption}</Text>
          ) : null}
        </View>
      </Modal>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 18 },
  notFoundWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  notFoundTitle: { fontSize: 20, fontWeight: '700', color: C.inkDark },
  notFoundBtn: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14, backgroundColor: C.roseBright },
  notFoundBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  topActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  backText: { fontSize: 14, fontWeight: '600', color: '#6B5362' },
  rightTopActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savePill: {
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  savePillActive: { borderColor: C.roseBright, backgroundColor: '#FCE7EF' },
  savePillText: { fontSize: 12.5, fontWeight: '700', color: C.inkDark },
  reportPill: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroGalleryCard: {
    width: '100%',
    aspectRatio: 4 / 3.4,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#1A0C14',
    borderWidth: 1,
    borderColor: C.border,
    justifyContent: 'flex-end',
  },
  discreetFallback: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  discreetInitials: { fontSize: 46, fontWeight: '700', color: '#FF8DB7' },
  discreetSub: { fontSize: 12, color: 'rgba(255,255,255,0.72)', textAlign: 'center' },
  heroOverlayBottom: { padding: 16, gap: 6 },
  heroBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ratingGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,0,0,0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  ratingGlassText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  pricePinkPill: {
    backgroundColor: C.roseBright,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  pricePinkText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  heroCaption: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  thumbRow: { gap: 10 },
  thumbBox: {
    width: 78,
    height: 66,
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    opacity: 0.72,
  },
  thumbBoxActive: { borderColor: C.roseBright, opacity: 1 },
  discreetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    gap: 10,
  },
  discreetCardRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  discreetCardTitle: { fontSize: 14, fontWeight: '700', color: C.inkDark },
  discreetCardSub: { fontSize: 12, color: '#6B5362', marginTop: 2, lineHeight: 17 },
  requestAccessBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FCE7EF',
  },
  requestAccessText: { fontSize: 12, fontWeight: '700', color: C.roseDark },
  luxuryPanel: {
    borderRadius: 28,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    shadowColor: '#351923',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  luxTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  luxNeighborhood: { fontSize: 10.5, letterSpacing: 1.8, fontWeight: '700', color: '#FFB3CA' },
  luxName: { fontSize: 25, fontWeight: '700', color: '#FFFFFF', marginTop: 2 },
  luxRateCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    padding: 14,
    gap: 12,
  },
  luxRateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  luxRateMain: { fontSize: 23, fontWeight: '700', color: '#FFFFFF' },
  luxRatePer: { fontSize: 12, fontWeight: '400', color: 'rgba(255,255,255,0.72)' },
  luxRateAlt: { fontSize: 11, color: 'rgba(255,255,255,0.62)', marginTop: 2 },
  luxStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  luxGreenDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#34D399' },
  luxStatusText: { fontSize: 11.5, fontWeight: '600', color: '#6EE7B7' },
  luxMetaList: {
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  luxMetaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  luxMetaKey: { fontSize: 12, color: 'rgba(255,255,255,0.72)' },
  luxMetaVal: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  luxPrimaryBtn: {
    height: 48,
    borderRadius: 16,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  luxPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  luxSecondaryBtn: {
    height: 44,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  luxSecondaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  luxFootnote: { fontSize: 11, color: 'rgba(255,255,255,0.64)', textAlign: 'center', lineHeight: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
    gap: 12,
  },
  metaTopRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  availStatus: { fontSize: 12, color: '#6B5362', fontWeight: '500' },
  dotSep: { fontSize: 12, color: '#9F8A96' },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verifiedText: { fontSize: 12, fontWeight: '600', color: C.inkDark },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  identityTitle: { fontSize: 26, fontWeight: '700', color: C.inkDark },
  headline: { fontSize: 15, fontWeight: '600', color: '#9F3154' },
  factsWrap: {
    gap: 7,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  factItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  factBold: { fontSize: 13, fontWeight: '600', color: C.inkDark },
  factMuted: { fontSize: 13, color: '#6B5362' },
  aboutSection: { gap: 6, paddingTop: 4 },
  aboutHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  aboutTitle: { fontSize: 17, fontWeight: '700', color: C.inkDark },
  aboutText: { fontSize: 14, color: C.ink2, lineHeight: 21 },
  sectionBlock: { gap: 8 },
  eyebrow: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.6, color: '#9F3154' },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: C.inkDark },
  sectionSub: { fontSize: 12.5, color: '#6B5362', lineHeight: 18 },
  servicesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  serviceRow: { padding: 16, gap: 6 },
  serviceTitle: { fontSize: 16, fontWeight: '700', color: C.inkDark },
  serviceMeta: { fontSize: 12, color: '#6B5362' },
  serviceDesc: { fontSize: 13.5, color: C.ink2, lineHeight: 19 },
  serviceFooter: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  servicePrice: { fontSize: 16, fontWeight: '700', color: C.inkDark },
  serviceDual: { fontSize: 11, color: '#8A7280' },
  selectServiceBtn: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FCE7EF',
  },
  selectServiceText: { fontSize: 12.5, fontWeight: '700', color: C.roseDark },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  availGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  availDayCard: {
    width: '31%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    padding: 11,
    alignItems: 'center',
  },
  availDayDisabled: { backgroundColor: '#F6EFF3', opacity: 0.65 },
  availDayName: { fontSize: 12, fontWeight: '700', color: C.inkDark },
  availSlotText: { fontSize: 11, color: '#6B5362', textAlign: 'center' },
  availMore: { fontSize: 10, color: C.roseDark, fontWeight: '700', textAlign: 'center' },
  availOff: { fontSize: 11, color: '#8A7280', marginTop: 8 },
  boundaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  boundaryNum: { fontSize: 12, fontWeight: '700', color: C.roseDark, marginTop: 2 },
  boundaryText: { flex: 1, fontSize: 13.5, color: C.ink2, lineHeight: 20 },
  cancelPolicyBox: { paddingTop: 10, borderTopWidth: 1, borderTopColor: C.border },
  cancelPolicyText: { fontSize: 12, color: '#6B5362', lineHeight: 18 },
  reviewsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rateComposerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#F3C8D7',
    padding: 16,
    gap: 10,
  },
  rateComposerTitle: { fontSize: 16, fontWeight: '700', color: C.inkDark },
  starsPickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  starTapBtn: { paddingVertical: 4, paddingHorizontal: 2 },
  starScoreLabel: { marginLeft: 6, fontSize: 13, fontWeight: '700', color: C.inkDark },
  reviewInput: {
    minHeight: 84,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF9FB',
    padding: 12,
    fontSize: 14,
    color: C.inkDark,
    textAlignVertical: 'top',
  },
  publishReviewBtn: {
    height: 44,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishReviewText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  reviewAuthor: { fontSize: 13.5, fontWeight: '700', color: C.inkDark, flex: 1 },
  reviewMeta: { fontSize: 11.5, fontWeight: '400', color: '#6B5362' },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,6,11,0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  lightboxClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  lightboxImg: { width: '100%', height: '75%' },
  lightboxCaption: { color: '#FFFFFF', fontSize: 13, marginTop: 14, textAlign: 'center' },
});
