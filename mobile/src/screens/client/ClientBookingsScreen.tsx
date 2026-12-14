import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Calendar, MapPin, MessageCircle, Star, XCircle } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { BOOKING_STATUS_META, formatCurrency, formatDate, formatTime12h } from '../../utils/format';
import { Avatar, PrimaryButton, StatusPill } from '../../components/CherryUI';

export function ClientBookingsScreen() {
  const {
    firebaseUser,
    bookings,
    currency,
    startOrOpenConversation,
    cancelBooking,
    toggleLocationConsent,
    submitReview,
    navigateClient,
  } = useCherry();

  const [filter, setFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const myBookings = useMemo(() => {
    const mine = bookings.filter((b) => b.clientId === firebaseUser?.uid);
    if (filter === 'upcoming') {
      return mine.filter((b) =>
        ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
      );
    }
    if (filter === 'past') {
      return mine.filter((b) => ['completed', 'rejected', 'cancelled'].includes(b.status));
    }
    return mine;
  }, [bookings, firebaseUser?.uid, filter]);

  const handleReviewSubmit = async () => {
    if (!reviewBookingId || !comment.trim()) return;
    await submitReview(reviewBookingId, rating, comment);
    setReviewBookingId(null);
    setComment('');
    setRating(5);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.tabRow}>
        {(['all', 'upcoming', 'past'] as const).map((t) => {
          const active = filter === t;
          return (
            <Pressable
              key={t}
              onPress={() => setFilter(t)}
              style={[styles.tabBtn, active && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {myBookings.length === 0 ? (
        <View style={styles.emptyBox}>
          <Calendar size={28} color={COLORS.cherry} />
          <Text style={styles.emptyTitle}>No bookings yet</Text>
          <Text style={styles.emptySub}>Browse companions across Kenya to request your first date.</Text>
          <Pressable onPress={() => navigateClient('explore')} style={styles.exploreBtn}>
            <Text style={styles.exploreBtnText}>Discover Companions</Text>
          </Pressable>
        </View>
      ) : (
        myBookings.map((bk) => {
          const meta = BOOKING_STATUS_META[bk.status];
          const isActive = ['pending', 'accepted', 'confirmed', 'in_progress'].includes(bk.status);
          return (
            <View key={bk.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Avatar uri={bk.providerPhoto} name={bk.providerName} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.refCode}>{bk.referenceCode}</Text>
                  <Text style={styles.name}>{bk.providerName}</Text>
                  <Text style={styles.service}>{bk.serviceTitle}</Text>
                </View>
                <StatusPill label={meta.label} color={meta.color} bg={meta.bg} />
              </View>

              <View style={styles.metaBox}>
                <Text style={styles.metaLine}>
                  📅 {formatDate(bk.date)} at {formatTime12h(bk.time)} ({bk.durationHours}h)
                </Text>
                <Text style={styles.metaLine}>📍 {bk.meetingArrangement} · {bk.venueNotes}</Text>
                <Text style={styles.totalLine}>
                  Total: {formatCurrency(bk.totalAmountKes, currency)} · Escrow:{' '}
                  {(bk.escrowStatus || 'unpaid').replace(/_/g, ' ')}
                </Text>
              </View>

              <View style={styles.actions}>
                <Pressable
                  onPress={() => void startOrOpenConversation(bk.providerId)}
                  style={styles.actionOutline}
                >
                  <MessageCircle size={14} color={COLORS.cherryDark} />
                  <Text style={styles.actionOutlineText}>Message</Text>
                </Pressable>

                {isActive && (
                  <Pressable
                    onPress={() => void toggleLocationConsent(bk.id, 'client')}
                    style={styles.actionOutline}
                  >
                    <MapPin size={14} color={COLORS.emerald} />
                    <Text style={[styles.actionOutlineText, { color: COLORS.emerald }]}>
                      Refresh Location
                    </Text>
                  </Pressable>
                )}

                {(bk.status === 'pending' || bk.status === 'confirmed') && (
                  <Pressable
                    onPress={() => void cancelBooking(bk.id, 'Cancelled by client.', 'client')}
                    style={styles.actionOutline}
                  >
                    <XCircle size={14} color={COLORS.rose} />
                    <Text style={[styles.actionOutlineText, { color: COLORS.rose }]}>Cancel</Text>
                  </Pressable>
                )}

                {bk.status === 'completed' && !bk.reviewSubmitted && (
                  <Pressable
                    onPress={() => setReviewBookingId(bk.id)}
                    style={styles.reviewBtn}
                  >
                    <Star size={14} color={COLORS.white} />
                    <Text style={styles.reviewBtnText}>Leave Review</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })
      )}

      <Modal visible={Boolean(reviewBookingId)} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Rate Your Experience</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)}>
                  <Star
                    size={28}
                    color="#F59E0B"
                    fill={n <= rating ? '#F59E0B' : 'transparent'}
                  />
                </Pressable>
              ))}
            </View>
            <TextInput
              value={comment}
              onChangeText={setComment}
              multiline
              placeholder="Share feedback for the community..."
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.textArea}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setReviewBookingId(null)} style={styles.cancelModalBtn}>
                <Text style={styles.cancelModalText}>Cancel</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="Publish Review" onPress={() => void handleReviewSubmit()} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.cherrySoft,
    padding: 4,
    borderRadius: RADII.md,
  },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabBtnActive: { backgroundColor: COLORS.white },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  tabTextActive: { color: COLORS.cherryDark, fontWeight: '700' },
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  emptySub: { fontSize: 13, color: COLORS.muted, textAlign: 'center' },
  exploreBtn: {
    marginTop: 6,
    backgroundColor: COLORS.cherry,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.full,
  },
  exploreBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  refCode: { fontSize: 10, fontWeight: '800', color: COLORS.cherry },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  service: { fontSize: 12, color: COLORS.muted },
  metaBox: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.md,
    padding: 10,
    gap: 4,
  },
  metaLine: { fontSize: 12, color: COLORS.ink },
  totalLine: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionOutlineText: { fontSize: 12, fontWeight: '600', color: COLORS.cherryDark },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
    backgroundColor: COLORS.cherry,
  },
  reviewBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.white },
  overlay: { flex: 1, backgroundColor: 'rgba(25,19,22,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: 20,
    gap: 14,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: COLORS.ink },
  starsRow: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  textArea: {
    height: 92,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
    color: COLORS.ink,
  },
  cancelModalBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  cancelModalText: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
});
