import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  MessageCircle,
  Navigation,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatTime12h,
} from '../utils/format';
import { C, triggerSelectionHaptic } from '../components/CherryUI';
import { BookingCardSkeleton } from '../components/CherrySkeletons';

type ManageTab = 'pending' | 'upcoming' | 'active' | 'completed' | 'cancelled';

export function ProviderBookingsScreen() {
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
    updateBookingStatus,
    cancelBooking,
    toggleLocationConsent,
    navigateProvider,
    openReportModal,
  } = useCherry();

  const [tab, setTab] = useState<ManageTab>('upcoming');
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

  const myBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.providerOwnerUid === uid ||
          (activeProvider ? b.providerId === activeProvider.id : false)
      ),
    [bookings, uid, activeProvider]
  );

  const grouped = useMemo(
    () => ({
      pending: myBookings.filter((b) => b.status === 'pending'),
      upcoming: myBookings.filter((b) => ['accepted', 'confirmed'].includes(b.status)),
      active: myBookings.filter((b) => b.status === 'in_progress'),
      completed: myBookings.filter((b) => b.status === 'completed'),
      cancelled: myBookings.filter((b) => ['cancelled', 'rejected'].includes(b.status)),
    }),
    [myBookings]
  );

  const activeList = grouped[tab];

  const openChat = (clientId: string) => {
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
        <Text style={styles.eyebrow}>SCHEDULE</Text>
        <Text style={styles.title}>Booking management</Text>
        <Text style={styles.subtitle}>
          Manage requests and engagements for {activeProvider?.displayName || 'your profile'}.
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsTrack}
      >
        {[
          { id: 'pending' as const, label: 'Pending', count: grouped.pending.length },
          { id: 'upcoming' as const, label: 'Upcoming', count: grouped.upcoming.length },
          { id: 'active' as const, label: 'In progress', count: grouped.active.length },
          { id: 'completed' as const, label: 'Completed', count: grouped.completed.length },
          { id: 'cancelled' as const, label: 'Cancelled', count: grouped.cancelled.length },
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

      {!bookingsLoaded && activeList.length === 0 ? (
        <View style={{ gap: 12 }}>
          <BookingCardSkeleton />
          <BookingCardSkeleton />
          <BookingCardSkeleton />
        </View>
      ) : activeList.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No {tab} bookings</Text>
          <Text style={styles.emptySub}>
            Bookings in this stage will appear here automatically as statuses change.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {activeList.map((bk) => {
            const meta = BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.pending;
            return (
              <View key={bk.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.clientAvatar}>
                    <Text style={styles.clientInitials}>{bk.clientInitials}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.refLine}>
                      <Text style={{ color: meta.color, fontWeight: '700' }}>{meta.label}</Text>
                      {' · '}
                      {bk.referenceCode}
                    </Text>
                    <Text style={styles.clientName}>{bk.clientName}</Text>
                    <Text style={styles.serviceTitle}>{bk.serviceTitle}</Text>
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
                          {bk.meetingArrangement} — {bk.venueNotes}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.payoutBar}>
                  <View>
                    <Text style={styles.payoutAmt}>
                      {formatCurrency(bk.providerPayoutKes, currency)}
                    </Text>
                    <Text style={styles.payoutSub}>Net payout ({currency})</Text>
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

                {['pending', 'accepted', 'confirmed', 'in_progress'].includes(bk.status) && (
                  <View style={styles.liveLocBox}>
                    <View style={styles.liveLocLeft}>
                      <Navigation size={15} color="#047857" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.liveLocTitle}>
                          Live location active (Force-enabled on booking)
                        </Text>
                        <Text style={styles.liveLocSub}>
                          {bk.locationSharing.clientLat && bk.locationSharing.clientLng
                            ? `Client GPS: ${bk.locationSharing.clientLat.toFixed(4)}, ${bk.locationSharing.clientLng.toFixed(4)} · ${bk.providerNeighborhood}`
                            : `Active for ${bk.providerNeighborhood} · Required until booking completes`}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      onPress={() => void toggleLocationConsent(bk.id, 'provider')}
                      style={styles.refreshGpsBtn}
                    >
                      <RefreshCw size={12} color="#065F46" />
                      <Text style={styles.refreshGpsText}>Refresh GPS</Text>
                    </Pressable>
                  </View>
                )}

                <View style={styles.footer}>
                  {bk.status === 'pending' && (
                    <>
                      <Pressable
                        onPress={() => void acceptBookingRequest(bk.id)}
                        style={styles.primaryAction}
                      >
                        <Text style={styles.primaryActionText}>Accept &amp; confirm</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void rejectBookingRequest(bk.id)}
                        style={styles.declineOutline}
                      >
                        <Text style={styles.declineText}>Decline</Text>
                      </Pressable>
                    </>
                  )}
                  {bk.status === 'accepted' && (
                    <Pressable
                      onPress={() => void updateBookingStatus(bk.id, 'confirmed')}
                      style={styles.primaryAction}
                    >
                      <Text style={styles.primaryActionText}>Mark confirmed</Text>
                    </Pressable>
                  )}
                  {bk.status === 'confirmed' && (
                    <Pressable
                      onPress={() => void updateBookingStatus(bk.id, 'in_progress')}
                      style={styles.primaryAction}
                    >
                      <Play size={13} color="#FFFFFF" />
                      <Text style={styles.primaryActionText}>Start booking</Text>
                    </Pressable>
                  )}
                  {bk.status === 'in_progress' && (
                    <Pressable
                      onPress={() => void updateBookingStatus(bk.id, 'completed')}
                      style={styles.emeraldAction}
                    >
                      <CheckCircle2 size={14} color="#FFFFFF" />
                      <Text style={styles.primaryActionText}>Mark completed</Text>
                    </Pressable>
                  )}

                  <Pressable onPress={() => openChat(bk.clientId)} style={styles.msgBtn}>
                    <MessageCircle size={13} color={C.roseDark} />
                    <Text style={styles.msgBtnText}>Message</Text>
                  </Pressable>

                  {['accepted', 'confirmed'].includes(bk.status) && (
                    <Pressable
                      onPress={() =>
                        void cancelBooking(bk.id, 'Cancelled by companion.', 'provider')
                      }
                      style={styles.cancelBtn}
                    >
                      <Text style={styles.cancelText}>Cancel</Text>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() =>
                      openReportModal({
                        targetType: 'booking',
                        targetId: bk.id,
                        targetName: `Booking ${bk.referenceCode} (${bk.clientName})`,
                      })
                    }
                    style={styles.reportBtn}
                  >
                    <Flag size={13} color="#6B5362" />
                    <Text style={styles.reportText}>Report</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 16 },
  header: { gap: 3 },
  eyebrow: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.7, color: '#9F3154' },
  title: { fontSize: 28, fontWeight: '700', color: C.ink },
  subtitle: { fontSize: 13, color: '#7D7177' },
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
    borderColor: C.border,
    padding: 30,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: C.inkDark },
  emptySub: { fontSize: 13, color: '#6B5362', textAlign: 'center', lineHeight: 19 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#EBE5E8',
    padding: 16,
    gap: 12,
  },
  cardTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  clientAvatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: '#F1EDEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientInitials: { fontSize: 15, fontWeight: '700', color: '#51464B' },
  refLine: { fontSize: 11, color: '#81767B' },
  clientName: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 2 },
  serviceTitle: { fontSize: 13.5, color: C.ink2 },
  metaList: { marginTop: 6, gap: 3 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 12, color: '#6B5362', flexShrink: 1 },
  payoutBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FBF7F8',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  payoutAmt: { fontSize: 17, fontWeight: '700', color: C.ink },
  payoutSub: { fontSize: 11, color: '#6B5362' },
  escrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  escrowText: { fontSize: 10.5, fontWeight: '700' },
  liveLocBox: {
    backgroundColor: 'rgba(236,253,245,0.75)',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 12,
    gap: 9,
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
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.border,
    alignItems: 'center',
  },
  primaryAction: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  emeraldAction: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  primaryActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  declineOutline: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: { color: C.roseDark, fontSize: 12, fontWeight: '700' },
  msgBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  msgBtnText: { fontSize: 12, fontWeight: '600', color: C.inkDark },
  cancelBtn: { height: 36, paddingHorizontal: 10, justifyContent: 'center' },
  cancelText: { fontSize: 12, fontWeight: '600', color: C.roseDark },
  reportBtn: {
    height: 36,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reportText: { fontSize: 12, color: '#6B5362' },
});
