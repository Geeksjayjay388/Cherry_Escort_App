import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, CheckCircle2, DollarSign, MessageCircle, Play, X } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { BOOKING_STATUS_META, formatCurrency, formatDate, formatTime12h } from '../../utils/format';
import { Avatar, StatusPill } from '../../components/CherryUI';

export function ProviderRequestsScreen() {
  const {
    firebaseUser,
    bookings,
    currency,
    acceptBookingRequest,
    rejectBookingRequest,
  } = useCherry();

  const pending = useMemo(
    () =>
      bookings.filter(
        (b) => b.providerOwnerUid === firebaseUser?.uid && b.status === 'pending'
      ),
    [bookings, firebaseUser?.uid]
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Incoming Requests ({pending.length})</Text>
      {pending.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No pending booking requests right now.</Text>
        </View>
      ) : (
        pending.map((bk) => (
          <View key={bk.id} style={styles.card}>
            <View style={styles.topRow}>
              <Avatar name={bk.clientName} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.ref}>{bk.referenceCode}</Text>
                <Text style={styles.title}>{bk.clientName}</Text>
                <Text style={styles.sub}>{bk.serviceTitle}</Text>
              </View>
              <Text style={styles.payout}>{formatCurrency(bk.providerPayoutKes, currency)}</Text>
            </View>
            <Text style={styles.metaLine}>
              📅 {formatDate(bk.date)} at {formatTime12h(bk.time)} ({bk.durationHours}h)
            </Text>
            <Text style={styles.metaLine}>📍 {bk.meetingArrangement} · {bk.venueNotes}</Text>
            {!!bk.clientNotes && <Text style={styles.note}>“{bk.clientNotes}”</Text>}

            <View style={styles.btnRow}>
              <Pressable
                onPress={() => void rejectBookingRequest(bk.id)}
                style={styles.declineBtn}
              >
                <X size={15} color={COLORS.rose} />
                <Text style={styles.declineText}>Decline</Text>
              </Pressable>
              <Pressable
                onPress={() => void acceptBookingRequest(bk.id)}
                style={styles.acceptBtn}
              >
                <Check size={15} color={COLORS.white} />
                <Text style={styles.acceptText}>Accept Booking</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

export function ProviderBookingsScreen() {
  const {
    firebaseUser,
    bookings,
    currency,
    updateBookingStatus,
    cancelBooking,
    navigateProvider,
    conversations,
  } = useCherry();

  const mine = useMemo(
    () =>
      bookings.filter(
        (b) => b.providerOwnerUid === firebaseUser?.uid && b.status !== 'pending'
      ),
    [bookings, firebaseUser?.uid]
  );

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Your Bookings ({mine.length})</Text>
      {mine.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Accepted and completed bookings appear here.</Text>
        </View>
      ) : (
        mine.map((bk) => {
          const meta = BOOKING_STATUS_META[bk.status];
          const conv = conversations.find((c) => c.clientId === bk.clientId && c.providerId === bk.providerId);
          return (
            <View key={bk.id} style={styles.card}>
              <View style={styles.topRow}>
                <Avatar name={bk.clientName} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.ref}>{bk.referenceCode}</Text>
                  <Text style={styles.title}>{bk.clientName}</Text>
                  <Text style={styles.sub}>{bk.serviceTitle}</Text>
                </View>
                <StatusPill label={meta.label} color={meta.color} bg={meta.bg} />
              </View>

              <Text style={styles.metaLine}>
                📅 {formatDate(bk.date)} at {formatTime12h(bk.time)} · Payout:{' '}
                {formatCurrency(bk.providerPayoutKes, currency)}
              </Text>

              <View style={styles.btnRow}>
                {conv && (
                  <Pressable
                    onPress={() => navigateProvider('messages', { conversationId: conv.id })}
                    style={styles.outlineBtn}
                  >
                    <MessageCircle size={14} color={COLORS.cherryDark} />
                    <Text style={styles.outlineText}>Open Chat</Text>
                  </Pressable>
                )}

                {bk.status === 'confirmed' && (
                  <Pressable
                    onPress={() => void updateBookingStatus(bk.id, 'in_progress')}
                    style={styles.acceptBtn}
                  >
                    <Play size={14} color={COLORS.white} />
                    <Text style={styles.acceptText}>Start</Text>
                  </Pressable>
                )}

                {(bk.status === 'confirmed' || bk.status === 'in_progress') && (
                  <Pressable
                    onPress={() => void updateBookingStatus(bk.id, 'completed')}
                    style={[styles.acceptBtn, { backgroundColor: COLORS.emerald }]}
                  >
                    <CheckCircle2 size={14} color={COLORS.white} />
                    <Text style={styles.acceptText}>Complete</Text>
                  </Pressable>
                )}

                {bk.status === 'confirmed' && (
                  <Pressable
                    onPress={() => void cancelBooking(bk.id, 'Cancelled by companion.', 'provider')}
                    style={styles.declineBtn}
                  >
                    <Text style={styles.declineText}>Cancel</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

export function ProviderEarningsScreen() {
  const { firebaseUser, paymentRequests, currency } = useCherry();

  const mine = useMemo(
    () => paymentRequests.filter((p) => p.providerOwnerUid === firebaseUser?.uid),
    [paymentRequests, firebaseUser?.uid]
  );

  const held = mine
    .filter((p) => p.status === 'held_in_escrow')
    .reduce((acc, p) => acc + p.providerPayoutKes, 0);
  const released = mine
    .filter((p) => p.status === 'released')
    .reduce((acc, p) => acc + p.providerPayoutKes, 0);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Cherry Escrow & Payouts</Text>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={[styles.kpi, { backgroundColor: COLORS.emeraldSoft }]}>
          <Text style={styles.kpiLabel}>Released Net</Text>
          <Text style={[styles.kpiVal, { color: COLORS.emerald }]}>
            {formatCurrency(released, currency)}
          </Text>
        </View>
        <View style={[styles.kpi, { backgroundColor: COLORS.amberSoft }]}>
          <Text style={styles.kpiLabel}>Held in Escrow</Text>
          <Text style={[styles.kpiVal, { color: COLORS.amber }]}>
            {formatCurrency(held, currency)}
          </Text>
        </View>
      </View>

      {mine.length === 0 ? (
        <View style={styles.emptyBox}>
          <DollarSign size={24} color={COLORS.cherry} />
          <Text style={styles.emptyText}>
            Send an escrow payment request inside any client chat to track earnings here.
          </Text>
        </View>
      ) : (
        mine.map((pr) => (
          <View key={pr.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{pr.clientName}</Text>
                <Text style={styles.sub}>{pr.description}</Text>
              </View>
              <StatusPill label={pr.status.replace(/_/g, ' ')} />
            </View>
            <Text style={styles.metaLine}>
              Gross: {formatCurrency(pr.amountKes, currency)} · Net Payout:{' '}
              {formatCurrency(pr.providerPayoutKes, currency)}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  emptyText: { fontSize: 13, color: COLORS.muted, textAlign: 'center' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 8,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ref: { fontSize: 10, fontWeight: '800', color: COLORS.cherry },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.muted },
  payout: { fontSize: 14, fontWeight: '800', color: COLORS.emerald },
  metaLine: { fontSize: 12, color: COLORS.ink },
  note: { fontSize: 12, fontStyle: 'italic', color: COLORS.muted },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  declineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.roseSoft,
  },
  declineText: { fontSize: 12, fontWeight: '700', color: COLORS.rose },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cherry,
  },
  acceptText: { fontSize: 12, fontWeight: '700', color: COLORS.white },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  outlineText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  kpi: { flex: 1, borderRadius: RADII.lg, padding: 14, gap: 4 },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: COLORS.ink },
  kpiVal: { fontSize: 18, fontWeight: '800' },
});
