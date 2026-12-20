import React, { useMemo, useState } from 'react';
import {
  Modal,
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
  Check,
  Clock,
  MapPin,
  MessageCircle,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import {
  formatCurrency,
  formatDate,
  formatRelativeTime,
  formatTime12h,
} from '../utils/format';
import { C, triggerSelectionHaptic } from '../components/CherryUI';
import { BookingCardSkeleton } from '../components/CherrySkeletons';

const QUICK_DECLINE_REASONS = [
  'Unavailable for the requested date and time.',
  'Prefer a longer advance notice window for this engagement.',
  'Outside my listed service areas.',
  'Schedule already fully booked this week.',
];

export function ProviderRequestsScreen() {
  const {
    firebaseUser,
    activeProvider,
    bookings,
    bookingsLoaded,
    refreshAllFeeds,
    conversations,
    currency,
    acceptBookingRequest,
    rejectBookingRequest,
    navigateProvider,
  } = useCherry();

  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const uid = firebaseUser?.uid ?? '';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAllFeeds();
    } finally {
      setRefreshing(false);
    }
  };

  const pendingRequests = useMemo(
    () =>
      bookings.filter(
        (b) =>
          (b.providerOwnerUid === uid ||
            (activeProvider ? b.providerId === activeProvider.id : false)) &&
          b.status === 'pending'
      ),
    [bookings, uid, activeProvider]
  );

  const handleConfirmReject = async () => {
    if (!rejectModalId) return;
    await rejectBookingRequest(rejectModalId, rejectReason);
    setRejectModalId(null);
    setRejectReason('');
  };

  const openChatForClient = (clientId: string) => {
    const conv = conversations.find(
      (c) =>
        c.clientId === clientId &&
        (c.providerOwnerUid === uid ||
          (activeProvider ? c.providerId === activeProvider.id : false))
    );
    navigateProvider('messages', { conversationId: conv?.id });
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} tintColor={C.roseButton} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Incoming requests</Text>
        <Text style={styles.subtitle}>
          Reviewing requests for{' '}
          <Text style={{ fontWeight: '700', color: C.inkDark }}>
            {activeProvider?.displayName || 'Companion'}
          </Text>{' '}
          · Responses notify the client in real time.
        </Text>
        <Text style={styles.awaitingText}>{pendingRequests.length} awaiting review</Text>
      </View>

      {!bookingsLoaded && pendingRequests.length === 0 ? (
        <View style={{ gap: 12 }}>
          <BookingCardSkeleton />
          <BookingCardSkeleton />
          <BookingCardSkeleton />
        </View>
      ) : pendingRequests.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Queue is clear</Text>
          <Text style={styles.emptySub}>
            No pending requests right now. New inquiries appear here automatically as soon as they arrive.
          </Text>
          <View style={styles.emptyBtnRow}>
            <Pressable
              onPress={() => navigateProvider('bookings')}
              style={styles.emptyPrimaryBtn}
            >
              <Text style={styles.emptyPrimaryText}>View upcoming bookings</Text>
            </Pressable>
            <Pressable
              onPress={() => navigateProvider('profile')}
              style={styles.emptySecondaryBtn}
            >
              <Text style={styles.emptySecondaryText}>Edit availability</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {pendingRequests.map((req) => (
            <View key={req.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.initialsBox}>
                  <Text style={styles.initialsText}>{req.clientInitials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.statusLine}>
                    <Text style={{ color: '#B45309', fontWeight: '700' }}>Pending</Text> ·{' '}
                    {req.referenceCode} · Received {formatRelativeTime(req.createdAt)}
                  </Text>
                  <Text style={styles.clientName}>{req.clientName}</Text>
                  <Text style={styles.serviceTitle}>{req.serviceTitle}</Text>
                </View>
              </View>

              <View style={styles.payoutBox}>
                <View>
                  <Text style={styles.payoutLabel}>Expected net earnings</Text>
                  <Text style={styles.payoutAmount}>
                    {formatCurrency(req.providerPayoutKes, currency)}
                  </Text>
                </View>
                <Text style={styles.grossText}>
                  Gross {formatCurrency(req.subtotalKes, currency)}
                </Text>
              </View>

              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Calendar size={14} color={C.roseBright} />
                  <View>
                    <Text style={styles.metaKey}>Date</Text>
                    <Text style={styles.metaVal}>{formatDate(req.date)}</Text>
                  </View>
                </View>
                <View style={styles.metaItem}>
                  <Clock size={14} color={C.roseBright} />
                  <View>
                    <Text style={styles.metaKey}>Time &amp; duration</Text>
                    <Text style={styles.metaVal}>
                      {formatTime12h(req.time)} · {req.durationHours} hours
                    </Text>
                  </View>
                </View>
                <View style={styles.metaItem}>
                  <MapPin size={14} color={C.roseBright} />
                  <View>
                    <Text style={styles.metaKey}>Meeting arrangement</Text>
                    <Text style={styles.metaVal}>{req.meetingArrangement}</Text>
                  </View>
                </View>
              </View>

              <Text style={styles.venueText}>
                <Text style={{ fontWeight: '700', color: '#6B5362' }}>Proposed venue: </Text>
                {req.venueNotes}
              </Text>

              {req.clientNotes ? (
                <View style={styles.clientNoteBox}>
                  <Text style={styles.clientNoteText}>
                    <Text style={{ fontWeight: '700', color: C.inkDark }}>Client note: </Text>“
                    {req.clientNotes}”
                  </Text>
                </View>
              ) : null}

              <View style={styles.footerActions}>
                <Pressable
                  onPress={() => openChatForClient(req.clientId)}
                  style={styles.msgBtn}
                >
                  <MessageCircle size={15} color={C.roseDark} />
                  <Text style={styles.msgBtnText}>
                    Message {req.clientName.split(' ')[0]}
                  </Text>
                </Pressable>

                <View style={styles.decisionRow}>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setRejectModalId(req.id);
                    }}
                    style={styles.rejectBtn}
                  >
                    <X size={15} color={C.roseDark} />
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      void acceptBookingRequest(req.id);
                    }}
                    style={styles.acceptBtn}
                  >
                    <Check size={15} color="#FFFFFF" />
                    <Text style={styles.acceptBtnText}>Accept &amp; confirm</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Optional Rejection Reason Modal */}
      <Modal
        visible={Boolean(rejectModalId)}
        transparent
        animationType="slide"
        onRequestClose={() => setRejectModalId(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setRejectModalId(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Decline booking request</Text>
            <Text style={styles.sheetDesc}>
              Share an optional courteous note. The client will be notified immediately.
            </Text>
            <View style={styles.quickReasonsWrap}>
              {QUICK_DECLINE_REASONS.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setRejectReason(r)}
                  style={styles.reasonChip}
                >
                  <Text style={styles.reasonChipText}>{r}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={3}
              placeholder="Optional custom note..."
              placeholderTextColor="#8A7280"
              style={styles.textArea}
            />
            <View style={styles.modalBtns}>
              <Pressable onPress={() => setRejectModalId(null)} style={styles.modalSecBtn}>
                <Text style={styles.modalSecText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void handleConfirmReject()} style={styles.modalDangerBtn}>
                <Text style={styles.modalDangerText}>Confirm decline</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 16 },
  header: { gap: 4 },
  title: { fontSize: 28, fontWeight: '700', color: C.inkDark },
  subtitle: { fontSize: 13, color: '#6B5362', lineHeight: 19 },
  awaitingText: { fontSize: 12, fontWeight: '700', color: C.roseDark, marginTop: 4 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: C.inkDark },
  emptySub: { fontSize: 13, color: '#6B5362', textAlign: 'center', lineHeight: 19 },
  emptyBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 4 },
  emptyPrimaryBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 13,
    backgroundColor: C.roseBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  emptySecondaryBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySecondaryText: { color: C.inkDark, fontSize: 13, fontWeight: '600' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 13,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  initialsBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: C.inkDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  statusLine: { fontSize: 11.5, color: '#6B5362' },
  clientName: { fontSize: 21, fontWeight: '700', color: C.inkDark, marginTop: 2 },
  serviceTitle: { fontSize: 13.5, fontWeight: '600', color: C.ink2 },
  payoutBox: {
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  payoutLabel: { fontSize: 11, color: '#6B5362' },
  payoutAmount: { fontSize: 20, fontWeight: '700', color: C.inkDark },
  grossText: { fontSize: 11.5, color: '#6B5362' },
  metaGrid: {
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
  },
  metaItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  metaKey: { fontSize: 11, color: '#6B5362' },
  metaVal: { fontSize: 13.5, fontWeight: '600', color: C.inkDark },
  venueText: { fontSize: 13, color: C.ink2 },
  clientNoteBox: {
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 11,
  },
  clientNoteText: { fontSize: 12, color: C.ink2, lineHeight: 18 },
  footerActions: { gap: 10 },
  msgBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  msgBtnText: { fontSize: 13, fontWeight: '700', color: C.inkDark },
  decisionRow: { flexDirection: 'row', gap: 10 },
  rejectBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtnText: { fontSize: 13, fontWeight: '700', color: C.roseDark },
  acceptBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  acceptBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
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
    gap: 12,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.inkDark },
  sheetDesc: { fontSize: 12.5, color: '#6B5362' },
  quickReasonsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  reasonChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF8FB',
  },
  reasonChipText: { fontSize: 11.5, color: C.ink2 },
  textArea: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    padding: 12,
    minHeight: 82,
    textAlignVertical: 'top',
    fontSize: 13.5,
    color: C.inkDark,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalSecBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecText: { fontSize: 13, fontWeight: '600', color: C.inkDark },
  modalDangerBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: C.roseDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDangerText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
