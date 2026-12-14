import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Calendar, DollarSign, Eye, ShieldCheck, Sparkles, Star } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { calculateProfileCompletion, formatCurrency } from '../../utils/format';
import { StatusPill } from '../../components/CherryUI';

export function ProviderDashboardScreen() {
  const {
    activeProvider,
    bookings,
    paymentRequests,
    currency,
    toggleProviderOnline,
    navigateProvider,
    pendingProviderRequestsCount,
  } = useCherry();

  if (!activeProvider) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>Setting up your companion listing...</Text>
      </View>
    );
  }

  const completion = calculateProfileCompletion(activeProvider);
  const myBookings = bookings.filter((b) => b.providerOwnerUid === activeProvider.ownerUid);
  const completedCount = myBookings.filter((b) => b.status === 'completed').length;
  const releasedKes = paymentRequests
    .filter((p) => p.providerOwnerUid === activeProvider.ownerUid && p.status === 'released')
    .reduce((acc, p) => acc + p.providerPayoutKes, 0);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Image
          source={require('../../../assets/companion-hero.jpg')}
          style={styles.heroImg}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(25,19,22,0.2)', 'rgba(53,25,35,0.92)']}
          style={styles.heroOverlay}
        >
          <View style={styles.heroTopRow}>
            <StatusPill
              label={
                activeProvider.verificationStatus === 'verified'
                  ? 'Verified Companion'
                  : `Verification: ${activeProvider.verificationStatus}`
              }
              bg={activeProvider.verificationStatus === 'verified' ? '#DBEAFE' : '#FFFBEB'}
              color={activeProvider.verificationStatus === 'verified' ? '#1D4ED8' : COLORS.amber}
            />
            <View style={styles.onlineToggleRow}>
              <Text style={styles.onlineLabel}>
                {activeProvider.isOnline ? 'Online' : 'Offline'}
              </Text>
              <Switch
                value={activeProvider.isOnline}
                onValueChange={() => void toggleProviderOnline()}
                trackColor={{ true: COLORS.emerald }}
              />
            </View>
          </View>
          <Text style={styles.heroName}>{activeProvider.displayName}</Text>
          <Text style={styles.heroMeta}>
            {activeProvider.neighborhood} · {activeProvider.city}
          </Text>
        </LinearGradient>
      </View>

      {/* Profile Completion */}
      {completion.percent < 100 && (
        <Pressable onPress={() => navigateProvider('profile')} style={styles.completionCard}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Sparkles size={16} color={COLORS.cherry} />
              <Text style={styles.completionTitle}>Profile Completion: {completion.percent}%</Text>
            </View>
            <Text style={styles.completionAction}>Finish →</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${completion.percent}%` }]} />
          </View>
          <Text style={styles.completionMissing}>Missing: {completion.missing.join(', ')}</Text>
        </Pressable>
      )}

      {/* KPI Grid */}
      <View style={styles.kpiGrid}>
        <Pressable onPress={() => navigateProvider('requests')} style={styles.kpiCard}>
          <Calendar size={18} color={COLORS.cherry} />
          <Text style={styles.kpiVal}>{pendingProviderRequestsCount}</Text>
          <Text style={styles.kpiLabel}>Pending Requests</Text>
        </Pressable>

        <Pressable onPress={() => navigateProvider('earnings')} style={styles.kpiCard}>
          <DollarSign size={18} color={COLORS.emerald} />
          <Text style={styles.kpiVal}>{formatCurrency(releasedKes, currency)}</Text>
          <Text style={styles.kpiLabel}>Released Escrow</Text>
        </Pressable>

        <View style={styles.kpiCard}>
          <Eye size={18} color="#2563EB" />
          <Text style={styles.kpiVal}>{activeProvider.profileViews}</Text>
          <Text style={styles.kpiLabel}>Profile Views</Text>
        </View>

        <View style={styles.kpiCard}>
          <Star size={18} color="#F59E0B" />
          <Text style={styles.kpiVal}>
            {activeProvider.reviewCount > 0
              ? `${activeProvider.rating.toFixed(1)} (${completedCount})`
              : `${completedCount} done`}
          </Text>
          <Text style={styles.kpiLabel}>Rating / Completed</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Companion Workspace</Text>
        <View style={styles.quickCol}>
          <Pressable onPress={() => navigateProvider('requests')} style={styles.quickBtn}>
            <Text style={styles.quickTitle}>Incoming Booking Requests</Text>
            <Text style={styles.quickBadge}>{pendingProviderRequestsCount} pending</Text>
          </Pressable>
          <Pressable onPress={() => navigateProvider('bookings')} style={styles.quickBtn}>
            <Text style={styles.quickTitle}>Manage Schedule & Bookings</Text>
            <Text style={styles.quickBadge}>{myBookings.length} total</Text>
          </Pressable>
          <Pressable onPress={() => navigateProvider('profile')} style={styles.quickBtn}>
            <Text style={styles.quickTitle}>Edit Photos, Services & Rates</Text>
            <Text style={styles.quickBadge}>{activeProvider.photos.length}/5 photos</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 30 },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 15, color: COLORS.muted, fontWeight: '600' },
  heroCard: { height: 195, borderRadius: RADII.xl, overflow: 'hidden' },
  heroImg: { width: '100%', height: '100%' },
  heroOverlay: { ...StyleSheet.absoluteFillObject, padding: 18, justifyContent: 'space-between' },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  onlineToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  onlineLabel: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  heroName: { fontSize: 24, fontWeight: '800', color: COLORS.white },
  heroMeta: { fontSize: 13, color: '#FFC0D3', marginTop: 2 },
  completionCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  completionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  completionAction: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: COLORS.cherrySoft, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.cherry },
  completionMissing: { fontSize: 11, color: COLORS.muted },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 4,
  },
  kpiVal: { fontSize: 18, fontWeight: '800', color: COLORS.ink, marginTop: 4 },
  kpiLabel: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  quickCol: { gap: 8 },
  quickBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgSoft,
    padding: 13,
    borderRadius: RADII.md,
  },
  quickTitle: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  quickBadge: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
});
