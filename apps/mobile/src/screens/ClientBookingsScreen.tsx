import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Calendar,
  Clock,
  Flag,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { Booking } from '../types';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatTime12h,
} from '../utils/format';
import { C, CherryAvatar, VerifiedCheck, triggerSelectionHaptic } from '../components/CherryUI';
import { BookingCardSkeleton } from '../components/CherrySkeletons';

type BookingTab = 'upcoming' | 'pending' | 'completed' | 'cancelled';

export function ClientBookingsScreen() {
  const {
    firebaseUser,
    bookings,
    bookingsLoaded,
    refreshAllFeeds,
    providers,
    currency,
    navigateClient,
    viewProviderProfile,
    startOrOpenConversation,
    cancelBooking,
    toggleLocationConsent,
    submitReview,
    openReportModal,
  } = useCherry();

  const [tab, setTab] = useState<BookingTab>('upcoming');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAllFeeds();
    } finally {
      setRefreshing(false);
    }
  };

  const clientBookings = useMemo(
    () => bookings.filter((b) => b.clientId === firebaseUser?.uid),
    [bookings, firebaseUser?.uid]
  );

  const grouped = useMemo(
    () => ({
      upcoming: clientBookings.filter((b) =>
        ['accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
      pending: clientBookings.filter((b) => b.status === 'pending'),
      completed: clientBookings.filter((b) => b.status === 'completed'),
      cancelled: clientBookings.filter((b) => ['cancelled', 'rejected'].includes(b.status)),
    }),
    [clientBookings]
  );

  const activeList = grouped[tab];
  const detailBooking = clientBookings.find((b) => b.id === selectedBookingId) ?? null;

  const handleConfirmCancel = async () => {
    if (!cancelTargetId) return;
    await cancelBooking(cancelTargetId, cancelReason, 'client');
    setCancelTargetId(null);
    setCancelReason('');
  };

  const handleReviewSubmit = async () => {
    if (!reviewTarget || !reviewComment.trim()) return;
    await submitReview(reviewTarget.id, reviewRating, reviewComment);
    setReviewTarget(null);
    setReviewComment('');
    setReviewRating(5);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handleRefresh()}
          tintColor={C.roseButton}
        />
      }
    >
      <View style={styles.headerBlock}>
        <Text style={styles.eyebrow}>YOUR PLANS</Text>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>My bookings</Text>
            <Text style={styles.subtitle}>
              Your upcoming plans and past engagements, all in one place.
            </Text>
          </View>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              navigateClient('explore');
            }}
            style={styles.newBookingBtn}
          >
            <Text style={styles.newBookingText}>New booking</Text>
          </Pressable>
        </View>
      </View>

      {/* Segmented Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsTrack}
      >
        {[
          { id: 'upcoming' as const, label: 'Upcoming', count: grouped.upcoming.length },
          { id: 'pending' as const, label: 'Pending', count: grouped.pending.length },
          { id: 'completed' as const, label: 'Completed', count: grouped.completed.length },
          { id: 'cancelled' as const, label: 'Cancelled & declined', count: grouped.cancelled.length },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                triggerSelectionHaptic();
                setTab(item.id);
              }}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {item.label} ({item.count})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {!bookingsLoaded && clientBookings.length === 0 ? (
        <BookingCardSkeleton count={3} />
      ) : activeList.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No {tab} bookings</Text>
          <Text style={styles.emptySub}>
            {tab === 'pending'
              ? 'Submitted booking requests awaiting companion confirmation appear here.'
              : 'Explore companions across Kenya to schedule your next evening.'}
          </Text>
          <Pressable onPress={() => navigateClient('explore')} style={styles.discoverBtn}>
            <Text style={styles.discoverBtnText}>Discover companions</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {activeList.map((bk) => {
            const meta = BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.pending;
            const canCancel = ['pending', 'accepted', 'confirmed'].includes(bk.status);
            const verified = providers.some(
              (p) => p.id === bk.providerId && p.verificationStatus === 'verified'
            );

            return (
              <View key={bk.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Pressable onPress={() => viewProviderProfile(bk.providerId)}>
                    <CherryAvatar
                      uri={bk.providerPhoto}
                      initials={bk.providerName.slice(0, 2)}
                      size={60}
                      borderColor="#EFE0E7"
                    />
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.refLine}>
                      <Text style={{ color: meta.color, fontWeight: '700' }}>{meta.label}</Text>
                      {' · '}
                      {bk.referenceCode}
                    </Text>
                    <View style={styles.nameRow}>
                      <Text style={styles.providerName} numberOfLines={1}>
                        {bk.providerName}
                      </Text>
                      {verified && <VerifiedCheck size={14} />}
                    </View>
                    <Text style={styles.serviceTitle} numberOfLines={1}>
                      {bk.serviceTitle}
                    </Text>
                    <View style={styles.metaList}>
                      <View style={styles.metaItem}>
                        <Calendar size={12} color="#6B5362" />
                        <Text style={styles.metaText}>{formatDate(bk.date)}</Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Clock size={12} color="#6B5362" />
                        <Text style={styles.metaText}>
                          {formatTime12h(bk.time)} ({bk.durationHours} hrs)
                        </Text>
                      </View>
                      <View style={styles.metaItem}>
                        <MapPin size={12} color="#6B5362" />
                        <Text style={styles.metaText}>
                          {bk.meetingArrangement} · {bk.providerNeighborhood}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.priceBox}>
                  <View>
                    <Text style={styles.priceValue}>
                      {formatCurrency(bk.totalAmountKes, currency)}
                    </Text>
                    <Text style={styles.priceSub}>Total ({currency})</Text>
                  </View>
                  {bk.escrowStatus && bk.escrowStatus !== 'unpaid' && (
                    <View
                      style={[
                        styles.escrowPill,
                        bk.escrowStatus === 'released'
                          ? { backgroundColor: '#ECFDF5' }
                          : { backgroundColor: '#FFFBEB' },
                      ]}
                    >
                      <ShieldCheck
                        size={12}
                        color={bk.escrowStatus === 'released' ? '#047857' : '#B45309'}
                      />
                      <Text
                        style={[
                          styles.escrowText,
                          { color: bk.escrowStatus === 'released' ? '#047857' : '#B45309' },
                        ]}
                      >
                        {bk.escrowStatus === 'held_in_escrow'
                          ? 'Held in Escrow'
                          : bk.escrowStatus === 'released'
                          ? 'Escrow Released'
                          : 'Refunded'}
                      </Text>
                    </View>
                  )}
                </View>

                {bk.rejectionReason ? (
                  <View style={styles.rejBox}>
                    <Text style={styles.rejText}>
                      <Text style={{ fontWeight: '700' }}>Companion note: </Text>
                      {bk.rejectionReason}
                    </Text>
                  </View>
                ) : null}

                {bk.cancellationReason ? (
                  <View style={styles.noteBox}>
                    <Text style={styles.noteText}>
                      <Text style={{ fontWeight: '700' }}>
                        Cancellation note ({bk.cancelledBy}):{' '}
                      </Text>
                      {bk.cancellationReason}
                    </Text>
                  </View>
                ) : null}

                {['pending', 'accepted', 'confirmed', 'in_progress'].includes(bk.status) && (
                  <View style={styles.liveLocationBox}>
                    <View style={styles.liveLocLeft}>
                      <Navigation size={15} color="#047857" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.liveLocTitle}>
                          Live location active (Required after booking)
                        </Text>
                        <Text style={styles.liveLocSub}>
                          {bk.locationSharing.clientLat && bk.locationSharing.clientLng
                            ? `Shared coordinates: ${bk.locationSharing.clientLat.toFixed(4)}, ${bk.locationSharing.clientLng.toFixed(4)} · ${bk.providerNeighborhood}`
                            : `Active for ${bk.providerNeighborhood} · Remains ON until booking ends`}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      onPress={() => void toggleLocationConsent(bk.id, 'client')}
                      style={styles.refreshGpsBtn}
                    >
                      <RefreshCw size={12} color="#065F46" />
                      <Text style={styles.refreshGpsText}>Refresh GPS</Text>
                    </Pressable>
                  </View>
                )}

                <View style={styles.actionsFooter}>
                  <Pressable onPress={() => setSelectedBookingId(bk.id)} style={styles.actionOutline}>
                    <Text style={styles.actionOutlineText}>View details</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void startOrOpenConversation(bk.providerId)}
                    style={styles.actionOutline}
                  >
                    <MessageCircle size={13} color={C.roseDark} />
                    <Text style={styles.actionOutlineText}>Message</Text>
                  </Pressable>
                  {(bk.status === 'completed' || bk.escrowStatus === 'released') && !bk.reviewSubmitted && (
                    <Pressable onPress={() => setReviewTarget(bk)} style={styles.reviewBtn}>
                      <Star size={13} color="#FFFFFF" />
                      <Text style={styles.reviewBtnText}>Leave review</Text>
                    </Pressable>
                  )}
                  {(bk.status === 'completed' || bk.escrowStatus === 'released') && bk.reviewSubmitted && (
                    <Text style={styles.reviewedLabel}>Review submitted</Text>
                  )}
                  {canCancel && (
                    <Pressable onPress={() => setCancelTargetId(bk.id)} style={styles.cancelLink}>
                      <Text style={styles.cancelLinkText}>Cancel request</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() =>
                      openReportModal({
                        targetType: 'booking',
                        targetId: bk.id,
                        targetName: `Booking ${bk.referenceCode} (${bk.providerName})`,
                      })
                    }
                    style={styles.disputeBtn}
                  >
                    <Flag size={13} color="#6B5362" />
                    <Text style={styles.disputeText}>Dispute</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Detail Modal */}
      <Modal
        visible={Boolean(detailBooking)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedBookingId(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSelectedBookingId(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            {detailBooking && (
              <>
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetTitle}>Booking {detailBooking.referenceCode}</Text>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: (BOOKING_STATUS_META[detailBooking.status] ?? BOOKING_STATUS_META.pending).color,
                      }}
                    >
                      {(BOOKING_STATUS_META[detailBooking.status] ?? BOOKING_STATUS_META.pending).label} —{' '}
                      {(BOOKING_STATUS_META[detailBooking.status] ?? BOOKING_STATUS_META.pending).description}
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedBookingId(null)} style={styles.closeBtn}>
                    <X size={18} color={C.ink} />
                  </Pressable>
                </View>

                <View style={styles.detailRows}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Companion</Text>
                    <Text style={styles.detailVal}>{detailBooking.providerName}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Service</Text>
                    <Text style={styles.detailVal}>{detailBooking.serviceTitle}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Date &amp; time (EAT)</Text>
                    <Text style={styles.detailVal}>
                      {formatDate(detailBooking.date)} · {formatTime12h(detailBooking.time)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Duration</Text>
                    <Text style={styles.detailVal}>{detailBooking.durationHours} hours</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Setting</Text>
                    <Text style={styles.detailVal}>{detailBooking.meetingArrangement}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Venue notes</Text>
                    <Text style={styles.detailVal}>{detailBooking.venueNotes}</Text>
                  </View>
                  {detailBooking.clientNotes ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailKey}>Your note</Text>
                      <Text style={styles.detailVal}>{detailBooking.clientNotes}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.detailTotals}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>
                      {formatCurrency(detailBooking.hourlyRateKes, currency)} × {detailBooking.durationHours} hrs
                    </Text>
                    <Text style={styles.detailVal}>
                      {formatCurrency(detailBooking.subtotalKes, currency)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Service fee</Text>
                    <Text style={styles.detailVal}>
                      {formatCurrency(detailBooking.platformFeeKes, currency)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailTotalLabel}>Total ({currency})</Text>
                    <Text style={styles.detailTotalLabel}>
                      {formatCurrency(detailBooking.totalAmountKes, currency)}
                    </Text>
                  </View>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        visible={Boolean(cancelTargetId)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setCancelTargetId(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setCancelTargetId(null)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Cancel booking request</Text>
            <Text style={styles.modalDesc}>
              The companion will be notified immediately. Cancellations made more than 24 hours ahead carry no cancellation hold.
            </Text>
            <TextInput
              value={cancelReason}
              onChangeText={setCancelReason}
              multiline
              numberOfLines={3}
              placeholder="Optional note (e.g. flight rescheduled)..."
              placeholderTextColor="#8A7280"
              style={styles.textArea}
            />
            <View style={styles.modalBtnRow}>
              <Pressable onPress={() => setCancelTargetId(null)} style={styles.modalSecondaryBtn}>
                <Text style={styles.modalSecondaryText}>Keep booking</Text>
              </Pressable>
              <Pressable onPress={() => void handleConfirmCancel()} style={styles.modalDangerBtn}>
                <Text style={styles.modalPrimaryText}>Confirm cancel</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Review Modal */}
      <Modal
        visible={Boolean(reviewTarget)}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setReviewTarget(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setReviewTarget(null)} />
          <View style={styles.sheet}>
            {reviewTarget && (
              <>
                <Text style={styles.sheetTitle}>Review {reviewTarget.providerName}</Text>
                <Text style={styles.modalDesc}>
                  {reviewTarget.serviceTitle} · {formatDate(reviewTarget.date)}
                </Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable key={n} onPress={() => setReviewRating(n)} style={{ padding: 4 }}>
                      <Star
                        size={28}
                        color={n <= reviewRating ? C.roseBright : '#DFC9D4'}
                        fill={n <= reviewRating ? C.roseBright : 'transparent'}
                      />
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={reviewComment}
                  onChangeText={setReviewComment}
                  multiline
                  numberOfLines={4}
                  placeholder="Share polite, discreet feedback about your evening..."
                  placeholderTextColor="#8A7280"
                  style={styles.textArea}
                />
                <View style={styles.modalBtnRow}>
                  <Pressable onPress={() => setReviewTarget(null)} style={styles.modalSecondaryBtn}>
                    <Text style={styles.modalSecondaryText}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={() => void handleReviewSubmit()} style={styles.modalPrimaryBtn}>
                    <Text style={styles.modalPrimaryText}>Publish review</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 16 },
  headerBlock: { gap: 4 },
  eyebrow: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.6, color: '#9F3154' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 28, fontWeight: '700', color: C.ink },
  subtitle: { fontSize: 13, color: '#7D7177', marginTop: 2 },
  newBookingBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 99,
    backgroundColor: C.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBookingText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  tabsTrack: {
    backgroundColor: '#F1EDEF',
    borderWidth: 1,
    borderColor: '#EAE4E7',
    borderRadius: 16,
    padding: 5,
    gap: 5,
  },
  tabPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: { backgroundColor: '#FFFFFF' },
  tabLabel: { fontSize: 12, fontWeight: '600', color: '#776A70' },
  tabLabelActive: { color: C.ink, fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EEE6E9',
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: C.inkDark },
  emptySub: { fontSize: 13, color: '#6B5362', textAlign: 'center', lineHeight: 19 },
  discoverBtn: {
    marginTop: 6,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#FCE7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discoverBtnText: { fontSize: 12.5, fontWeight: '700', color: C.roseDark },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#EBE5E8',
    padding: 16,
    gap: 12,
  },
  cardTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  refLine: { fontSize: 11, color: '#81767B' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  providerName: { fontSize: 18, fontWeight: '700', color: C.ink, flexShrink: 1 },
  serviceTitle: { fontSize: 13.5, color: C.ink2, marginTop: 1 },
  metaList: { marginTop: 6, gap: 3 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, color: '#6B5362' },
  priceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FBF7F8',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  priceValue: { fontSize: 17, fontWeight: '700', color: C.ink },
  priceSub: { fontSize: 11, color: '#6B5362' },
  escrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  escrowText: { fontSize: 10.5, fontWeight: '700' },
  rejBox: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 12,
    padding: 10,
  },
  rejText: { fontSize: 12, color: '#BE123C' },
  noteBox: {
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 10,
  },
  noteText: { fontSize: 12, color: '#6B5362' },
  liveLocationBox: {
    backgroundColor: 'rgba(236,253,245,0.75)',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  liveLocLeft: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  liveLocTitle: { fontSize: 12.5, fontWeight: '700', color: C.inkDark },
  liveLocSub: { fontSize: 11.5, color: C.ink2, marginTop: 2 },
  refreshGpsBtn: {
    alignSelf: 'flex-start',
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  refreshGpsText: { fontSize: 11.5, fontWeight: '700', color: '#065F46' },
  actionsFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0EAED',
    alignItems: 'center',
  },
  actionOutline: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  actionOutlineText: { fontSize: 12, fontWeight: '600', color: C.inkDark },
  reviewBtn: {
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reviewBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  reviewedLabel: { fontSize: 12, fontWeight: '600', color: '#047857', paddingHorizontal: 6 },
  cancelLink: { height: 36, paddingHorizontal: 10, justifyContent: 'center' },
  cancelLinkText: { fontSize: 12, fontWeight: '600', color: C.roseDark },
  disputeBtn: {
    height: 36,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  disputeText: { fontSize: 12, color: '#6B5362' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(37,19,31,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 30,
    gap: 14,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.inkDark },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRows: { gap: 9 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 14 },
  detailKey: { fontSize: 13, color: '#6B5362' },
  detailVal: { fontSize: 13, fontWeight: '600', color: C.inkDark, flex: 1, textAlign: 'right' },
  detailTotals: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 7,
  },
  detailTotalLabel: { fontSize: 15, fontWeight: '700', color: C.inkDark },
  modalDesc: { fontSize: 12.5, color: '#6B5362', lineHeight: 18 },
  textArea: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontSize: 13.5,
    color: C.inkDark,
  },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalSecondaryBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryText: { fontSize: 13, fontWeight: '600', color: C.inkDark },
  modalDangerBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: C.roseDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryBtn: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: C.roseBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPrimaryText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
