import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import {
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Mail,
  MessageSquare,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { AdminAccount, AdminRoute, SuspensionAppealStatus } from '../types';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  getPrimaryPhoto,
  KES_PER_USD,
} from '../utils/format';
import { C, CherryAvatar, triggerImpactHaptic } from '../components/CherryUI';

const PIE_COLORS = ['#C13F69', '#351923', '#9F3154', '#E6A4B8', '#8D8187'];

interface InspectedChatState {
  open: boolean;
  loading: boolean;
  error?: string;
  participants?: string;
  messages: Array<{
    id: string;
    senderLabel: string;
    senderRole: string;
    text: string;
    timestamp: string;
  }>;
}

export function AdminDashboardScreen() {
  const insets = useSafeAreaInsets();
  const {
    allUsers,
    providers,
    bookings,
    paymentRequests,
    reports,
    suspensionAppeals,
    currency,
    adminRoute,
    navigateAdmin,
    adminSetProviderVerification,
    adminToggleProviderFeatured,
    adminSetAccountStatus,
    adminListAccounts,
    adminAddUserAsAdmin,
    adminUpdateReport,
    adminDeleteReport,
    adminUpdateSuspensionAppeal,
    inspectConversationMessages,
    cancelBooking,
    releaseEscrowPayment,
  } = useCherry();

  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [providerFilter, setProviderFilter] = useState<'all' | 'pending' | 'verified' | 'suspended'>('all');
  const [providerSearch, setProviderSearch] = useState('');
  const [clientFilter, setClientFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [clientSearch, setClientSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'held_in_escrow' | 'released' | 'requested'>('all');
  const [verificationBusyId, setVerificationBusyId] = useState<string | null>(null);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [appealDrafts, setAppealDrafts] = useState<
    Record<string, { status: SuspensionAppealStatus; response: string }>
  >({});
  const [inspectedChats, setInspectedChats] = useState<Record<string, InspectedChatState>>({});

  useEffect(() => {
    if (adminRoute !== 'admins') return;
    let mounted = true;
    setAdminsLoading(true);
    void adminListAccounts()
      .then((rows) => {
        if (mounted) setAdminAccounts(rows);
      })
      .finally(() => {
        if (mounted) setAdminsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [adminRoute, adminListAccounts]);

  const handleAddAdmin = async () => {
    if (!adminEmail.trim() || adminSaving) return;
    setAdminSaving(true);
    triggerImpactHaptic();
    try {
      const added = await adminAddUserAsAdmin(adminEmail);
      if (added) {
        setAdminEmail('');
        setAdminAccounts(await adminListAccounts());
      }
    } finally {
      setAdminSaving(false);
    }
  };

  const toggleInspectChat = async (reportId: string, conversationId: string) => {
    const existing = inspectedChats[reportId];
    if (existing && (existing.open || existing.loading)) {
      setInspectedChats((prev) => ({
        ...prev,
        [reportId]: { ...existing, open: !existing.open },
      }));
      return;
    }

    if (existing && existing.messages.length > 0 && !existing.error) {
      setInspectedChats((prev) => ({
        ...prev,
        [reportId]: { ...existing, open: true },
      }));
      return;
    }

    setInspectedChats((prev) => ({
      ...prev,
      [reportId]: { open: true, loading: true, messages: [] },
    }));

    try {
      const result = await inspectConversationMessages(conversationId);
      setInspectedChats((prev) => ({
        ...prev,
        [reportId]: {
          open: true,
          loading: false,
          participants: result.participants,
          messages: result.messages,
        },
      }));
    } catch {
      setInspectedChats((prev) => ({
        ...prev,
        [reportId]: {
          open: true,
          loading: false,
          error: 'Could not load chat transcript.',
          messages: [],
        },
      }));
    }
  };

  const clientsList = useMemo(() => allUsers.filter((u) => u.role === 'client'), [allUsers]);

  const metrics = useMemo(() => {
    const totalClients = clientsList.length;
    const totalProviders = providers.length;
    const pendingVerifications = providers.filter(
      (p) => p.verificationStatus === 'pending'
    ).length;
    const totalBookings = bookings.length;
    const activeBookings = bookings.filter((b) =>
      ['pending', 'accepted', 'confirmed', 'in_progress'].includes(b.status)
    ).length;

    const validBookings = bookings.filter((b) => !['cancelled', 'rejected'].includes(b.status));
    const standalonePayments = paymentRequests.filter(
      (pr) => !pr.bookingId && ['held_in_escrow', 'released'].includes(pr.status)
    );

    const grossVolumeKes =
      validBookings.reduce((acc, b) => acc + b.totalAmountKes, 0) +
      standalonePayments.reduce((acc, pr) => acc + pr.amountKes, 0);

    const feeRevenueKes =
      validBookings.reduce(
        (acc, b) => acc + b.platformFeeKes + Math.max(0, b.subtotalKes - b.providerPayoutKes),
        0
      ) + standalonePayments.reduce((acc, pr) => acc + pr.platformFeeKes, 0);

    const openReports = reports.filter(
      (r) => r.status === 'open' || r.status === 'reviewing'
    ).length;
    return {
      totalClients,
      totalProviders,
      pendingVerifications,
      totalBookings,
      activeBookings,
      grossVolumeKes,
      feeRevenueKes,
      openReports,
    };
  }, [clientsList, providers, bookings, paymentRequests, reports]);

  const revenueMetrics = useMemo(() => {
    const grossVolumeKes = paymentRequests
      .filter((p) => ['held_in_escrow', 'released'].includes(p.status))
      .reduce((acc, p) => acc + p.amountKes, 0);
    const platformFeeKes = paymentRequests
      .filter((p) => ['held_in_escrow', 'released'].includes(p.status))
      .reduce((acc, p) => acc + p.platformFeeKes, 0);
    const heldInEscrowKes = paymentRequests
      .filter((p) => p.status === 'held_in_escrow')
      .reduce((acc, p) => acc + p.amountKes, 0);
    const releasedKes = paymentRequests
      .filter((p) => p.status === 'released')
      .reduce((acc, p) => acc + p.amountKes, 0);
    return {
      grossVolumeKes,
      platformFeeKes,
      heldInEscrowKes,
      releasedKes,
    };
  }, [paymentRequests]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    providers
      .filter((p) => p.accountStatus === 'active')
      .forEach((p) => {
        const uniqueCategories = Array.from(
          new Set([
            ...p.services.map((s) => s.category?.trim()).filter(Boolean),
            ...p.categories.map((c) => c?.trim()).filter(Boolean),
          ])
        );
        uniqueCategories.forEach((cat) => counts.set(cat, (counts.get(cat) ?? 0) + 1));
      });
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [providers]);

  const revenueChartSeries = useMemo(() => {
    const now = new Date();
    const buckets: Array<{ key: string; month: string; grossKes: number; feeKes: number }> = [];
    const monthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];

    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({ key, month: monthNames[d.getMonth()], grossKes: 0, feeKes: 0 });
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    const addToMonth = (isoOrDate: string, grossKes: number, feeKes: number) => {
      const parsed = new Date(isoOrDate);
      if (Number.isNaN(parsed.getTime())) return;
      const key = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.grossKes += grossKes;
        bucket.feeKes += feeKes;
      }
    };

    bookings
      .filter((b) => !['cancelled', 'rejected'].includes(b.status))
      .forEach((b) => {
        const fee = b.platformFeeKes + Math.max(0, b.subtotalKes - b.providerPayoutKes);
        addToMonth(b.createdAt || b.date, b.totalAmountKes, fee);
      });

    paymentRequests
      .filter((pr) => !pr.bookingId && ['held_in_escrow', 'released'].includes(pr.status))
      .forEach((pr) => {
        addToMonth(pr.paidAt || pr.createdAt, pr.amountKes, pr.platformFeeKes);
      });

    return buckets.map((row) => ({
      month: row.month,
      gross: currency === 'USD' ? Math.round(row.grossKes / KES_PER_USD) : row.grossKes,
      fee: currency === 'USD' ? Math.round(row.feeKes / KES_PER_USD) : row.feeKes,
    }));
  }, [bookings, paymentRequests, currency]);

  const maxChartVal = Math.max(
    1,
    ...revenueChartSeries.map((r) => Math.max(r.gross, r.fee))
  );

  const filteredBookings = useMemo(() => {
    if (bookingStatusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === bookingStatusFilter);
  }, [bookings, bookingStatusFilter]);

  const filteredProviders = useMemo(() => {
    const q = providerSearch.trim().toLowerCase();
    return providers.filter((p) => {
      if (providerFilter === 'pending' && p.verificationStatus !== 'pending') return false;
      if (providerFilter === 'verified' && p.verificationStatus !== 'verified') return false;
      if (providerFilter === 'suspended' && p.accountStatus !== 'suspended') return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.neighborhood.toLowerCase().includes(q) ||
        (p.headline || '').toLowerCase().includes(q)
      );
    });
  }, [providers, providerFilter, providerSearch]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return clientsList.filter((c) => {
      if (clientFilter === 'active' && c.accountStatus !== 'active') return false;
      if (clientFilter === 'suspended' && c.accountStatus !== 'suspended') return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.neighborhood.toLowerCase().includes(q)
      );
    });
  }, [clientsList, clientFilter, clientSearch]);

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'all') return paymentRequests;
    return paymentRequests.filter((pr) => pr.status === ledgerFilter);
  }, [paymentRequests, ledgerFilter]);

  const pendingAppealsCount = useMemo(
    () => suspensionAppeals.filter((a) => a.status === 'submitted' || a.status === 'reviewing').length,
    [suspensionAppeals]
  );

  const navTabs: Array<{ id: AdminRoute; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'providers', label: 'Companions', count: metrics.pendingVerifications || undefined },
    { id: 'users', label: 'Clients' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'revenue', label: 'Escrow' },
    { id: 'reports', label: 'Reports', count: metrics.openReports || undefined },
    { id: 'appeals', label: 'Appeals', count: pendingAppealsCount || undefined },
    { id: 'admins', label: 'Admins' },
  ];

  const pageTitle =
    adminRoute === 'overview'
      ? 'Platform overview'
      : adminRoute === 'providers'
      ? 'Companions & verification'
      : adminRoute === 'users'
      ? 'Client directory'
      : adminRoute === 'bookings'
      ? 'Booking operations'
      : adminRoute === 'revenue'
      ? 'Revenue & escrow ledger'
      : adminRoute === 'reports'
      ? 'Safety reports'
      : adminRoute === 'appeals'
      ? 'Suspension appeals'
      : 'Administrator access';

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: Math.max(insets.bottom, 20) + 92 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerBlock}>
        <Text style={styles.eyebrow}>Admin console · Kenya operations</Text>
        <Text style={styles.pageTitle}>{pageTitle}</Text>
      </View>

      {/* Section Navigation */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.adminNavRow}
      >
        {navTabs.map((tab) => {
          const active = adminRoute === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => {
                triggerImpactHaptic();
                navigateAdmin(tab.id);
              }}
              style={[styles.adminNavTab, active && styles.adminNavTabActive]}
            >
              <Text style={[styles.adminNavTabText, active && styles.adminNavTabTextActive]}>
                {tab.label}
              </Text>
              {tab.count ? (
                <View style={[styles.navBadge, active && styles.navBadgeActive]}>
                  <Text style={[styles.navBadgeText, active && styles.navBadgeTextActive]}>
                    {tab.count}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* OVERVIEW TAB */}
      {adminRoute === 'overview' && (
        <View style={styles.sectionStack}>
          {/* 6 KPI Grid */}
          <View style={styles.kpiGrid}>
            {[
              { label: 'Total clients', value: String(metrics.totalClients), action: () => navigateAdmin('users') },
              { label: 'Companions', value: String(metrics.totalProviders), action: () => navigateAdmin('providers') },
              {
                label: 'Pending checks',
                value: String(metrics.pendingVerifications),
                accent: metrics.pendingVerifications > 0,
                action: () => navigateAdmin('providers'),
              },
              { label: 'Total bookings', value: String(metrics.totalBookings), action: () => navigateAdmin('bookings') },
              { label: 'Active bookings', value: String(metrics.activeBookings), action: () => navigateAdmin('bookings') },
              {
                label: `Gross volume (${currency})`,
                value: formatCurrency(metrics.grossVolumeKes, currency),
                sub: `${formatCurrency(metrics.feeRevenueKes, currency)} fees`,
                action: () => navigateAdmin('revenue'),
              },
            ].map((kpi) => (
              <Pressable key={kpi.label} onPress={kpi.action} style={styles.kpiCard}>
                <Text numberOfLines={1} style={styles.kpiLabel}>
                  {kpi.label}
                </Text>
                <Text style={[styles.kpiValue, kpi.accent && { color: C.roseDark }]}>
                  {kpi.value}
                </Text>
                {kpi.sub ? <Text style={styles.kpiSub}>{kpi.sub}</Text> : null}
              </Pressable>
            ))}
          </View>

          {/* 6-Month Bar Chart */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Marketplace volume ({currency})</Text>
            <Text style={styles.cardSub}>
              Gross booking &amp; escrow volume vs. platform fees over the last 6 months
            </Text>

            {revenueChartSeries.every((row) => row.gross === 0 && row.fee === 0) ? (
              <View style={styles.emptyChartBox}>
                <Text style={styles.emptyChartText}>
                  No completed or active booking/escrow transactions recorded in the last 6 months.
                </Text>
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <Svg width="100%" height={175} viewBox="0 0 320 175">
                  {revenueChartSeries.map((row, idx) => {
                    const xBase = 16 + idx * 50;
                    const grossH = Math.max(4, Math.round((row.gross / maxChartVal) * 124));
                    const feeH = Math.max(3, Math.round((row.fee / maxChartVal) * 124));
                    return (
                      <G key={row.month}>
                        <Rect
                          x={xBase}
                          y={140 - grossH}
                          width={14}
                          height={grossH}
                          rx={4}
                          fill="#351923"
                        />
                        <Rect
                          x={xBase + 16}
                          y={140 - feeH}
                          width={14}
                          height={feeH}
                          rx={4}
                          fill="#C13F69"
                        />
                        <SvgText
                          x={xBase + 15}
                          y={162}
                          fontSize={10}
                          fill="#75686F"
                          textAnchor="middle"
                        >
                          {row.month}
                        </SvgText>
                      </G>
                    );
                  })}
                </Svg>
                <View style={styles.chartLegendRow}>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#351923' }]} />
                    <Text style={styles.legendText}>Gross volume</Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#C13F69' }]} />
                    <Text style={styles.legendText}>Platform fee</Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* Category Supply Mix */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Category supply mix</Text>
            <Text style={styles.cardSub}>Active companion offerings by occasion</Text>
            {categoryBreakdown.length === 0 ? (
              <View style={styles.emptyChartBox}>
                <Text style={styles.emptyChartText}>
                  No active companion category offerings published yet.
                </Text>
              </View>
            ) : (
              <View style={{ marginTop: 14, gap: 10 }}>
                {categoryBreakdown.map((item, idx) => {
                  const maxCat = Math.max(1, categoryBreakdown[0]?.value ?? 1);
                  const pct = Math.round((item.value / maxCat) * 100);
                  const color = PIE_COLORS[idx % PIE_COLORS.length];
                  return (
                    <View key={item.name} style={{ gap: 4 }}>
                      <View style={styles.mixRow}>
                        <View style={styles.mixNameWrap}>
                          <View style={[styles.mixSwatch, { backgroundColor: color }]} />
                          <Text style={styles.mixName}>{item.name}</Text>
                        </View>
                        <Text style={styles.mixCount}>{item.value}</Text>
                      </View>
                      <View style={styles.mixTrack}>
                        <View
                          style={[styles.mixFill, { width: `${pct}%`, backgroundColor: color }]}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Pending Verifications */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                Pending verifications ({metrics.pendingVerifications})
              </Text>
              <Pressable onPress={() => navigateAdmin('providers')}>
                <Text style={styles.linkText}>Manage all</Text>
              </Pressable>
            </View>
            {providers.filter((p) => p.verificationStatus === 'pending').length === 0 ? (
              <Text style={styles.emptySectionText}>
                All companion applications have been reviewed.
              </Text>
            ) : (
              providers
                .filter((p) => p.verificationStatus === 'pending')
                .map((p) => (
                  <View key={p.id} style={styles.pendingRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingName}>
                        {p.displayName}, {p.age}
                      </Text>
                      <Text style={styles.pendingSub}>
                        {p.neighborhood} · Joined {p.joinedDate}
                      </Text>
                    </View>
                    <View style={styles.pendingBtns}>
                      <Pressable
                        disabled={verificationBusyId === p.id}
                        onPress={async () => {
                          setVerificationBusyId(p.id);
                          try {
                            await adminSetProviderVerification(p.id, 'verified');
                          } finally {
                            setVerificationBusyId(null);
                          }
                        }}
                        style={styles.approveBtn}
                      >
                        <Text style={styles.approveBtnText}>
                          {verificationBusyId === p.id ? 'Saving…' : 'Approve'}
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={verificationBusyId === p.id}
                        onPress={async () => {
                          setVerificationBusyId(p.id);
                          try {
                            await adminSetProviderVerification(p.id, 'rejected');
                          } finally {
                            setVerificationBusyId(null);
                          }
                        }}
                        style={styles.rejectBtn}
                      >
                        <Text style={styles.rejectBtnText}>Reject</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
            )}
          </View>

          {/* Open Safety Reports */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                Open safety reports ({metrics.openReports})
              </Text>
              <Pressable onPress={() => navigateAdmin('reports')}>
                <Text style={styles.linkText}>Review queue</Text>
              </Pressable>
            </View>
            {reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length === 0 ? (
              <Text style={styles.emptySectionText}>No open reports or disputes.</Text>
            ) : (
              reports
                .filter((r) => r.status === 'open' || r.status === 'reviewing')
                .slice(0, 3)
                .map((r) => (
                  <View key={r.id} style={styles.pendingRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingName}>
                        {r.targetName} — {r.reason}
                      </Text>
                      <Text numberOfLines={1} style={styles.pendingSub}>
                        {r.details}
                      </Text>
                    </View>
                    <Text style={styles.reportOpenStatus}>{r.status}</Text>
                  </View>
                ))
            )}
          </View>
        </View>
      )}

      {/* COMPANIONS MANAGEMENT TAB */}
      {adminRoute === 'providers' && (
        <View style={styles.sectionStack}>
          <View style={styles.searchBar}>
            <Search size={15} color={C.muted} />
            <TextInput
              value={providerSearch}
              onChangeText={setProviderSearch}
              placeholder="Search companions or neighborhood..."
              placeholderTextColor="#9A8991"
              style={styles.searchInput}
            />
            {providerSearch ? (
              <Pressable onPress={() => setProviderSearch('')} hitSlop={8}>
                <X size={14} color={C.muted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
            {(
              [
                { id: 'all', label: `All (${providers.length})` },
                {
                  id: 'pending',
                  label: `Pending (${providers.filter((p) => p.verificationStatus === 'pending').length})`,
                },
                {
                  id: 'verified',
                  label: `Verified (${providers.filter((p) => p.verificationStatus === 'verified').length})`,
                },
                {
                  id: 'suspended',
                  label: `Suspended (${providers.filter((p) => p.accountStatus === 'suspended').length})`,
                },
              ] as const
            ).map((f) => {
              const active = providerFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setProviderFilter(f.id)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filteredProviders.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptySectionText}>No companions match this view.</Text>
            </View>
          ) : (
            filteredProviders.map((p) => (
              <View key={p.id} style={styles.entityCard}>
                <View style={styles.entityTopRow}>
                  <CherryAvatar
                    uri={getPrimaryPhoto(p)}
                    initials={p.displayName.slice(0, 2)}
                    size={46}
                  />
                  <View style={{ flex: 1 }}>
                    <View style={styles.entityNameLine}>
                      <Text style={styles.entityName}>{p.displayName}</Text>
                      {p.verificationStatus === 'verified' && <BadgeCheck size={16} color={C.verifiedBlue} />}
                    </View>
                    <Text numberOfLines={1} style={styles.entitySub}>
                      {p.headline || p.neighborhood}
                    </Text>
                  </View>
                </View>

                <View style={styles.entityMetricsRow}>
                  <Text style={styles.entityMetric}>
                    {p.neighborhood} · {formatCurrency(p.startingPriceKes, currency)}/hr
                  </Text>
                  <Text style={styles.entityMetric}>
                    ★ {p.rating.toFixed(2)} ({p.reviewCount})
                  </Text>
                </View>

                <View style={styles.entityStatusRow}>
                  <Text style={styles.statusLabel}>
                    Verification:{' '}
                    <Text
                      style={{
                        fontWeight: '700',
                        color:
                          p.verificationStatus === 'verified'
                            ? '#047857'
                            : p.verificationStatus === 'pending'
                            ? '#B45309'
                            : C.roseDark,
                      }}
                    >
                      {p.verificationStatus}
                    </Text>
                  </Text>
                  <Text style={styles.statusLabel}>
                    Account:{' '}
                    <Text
                      style={{
                        fontWeight: '700',
                        color: p.accountStatus === 'active' ? C.inkDark : C.roseDark,
                      }}
                    >
                      {p.accountStatus}
                    </Text>
                  </Text>
                </View>

                <View style={styles.entityActions}>
                  {p.verificationStatus !== 'verified' ? (
                    <Pressable
                      disabled={verificationBusyId === p.id}
                      onPress={async () => {
                        setVerificationBusyId(p.id);
                        try {
                          await adminSetProviderVerification(p.id, 'verified');
                        } finally {
                          setVerificationBusyId(null);
                        }
                      }}
                      style={styles.approveBtn}
                    >
                      <Check size={14} color="#FFFFFF" />
                      <Text style={styles.approveBtnText}>
                        {verificationBusyId === p.id ? 'Saving…' : 'Approve'}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={() => void adminToggleProviderFeatured(p.id)}
                      style={[
                        styles.featureBtn,
                        p.isFeatured && styles.featureBtnActive,
                      ]}
                    >
                      <Star
                        size={13}
                        color={p.isFeatured ? C.roseButton : C.muted}
                        fill={p.isFeatured ? C.roseButton : 'transparent'}
                      />
                      <Text
                        style={[
                          styles.featureBtnText,
                          p.isFeatured && { color: C.roseDark },
                        ]}
                      >
                        {p.isFeatured ? 'Featured' : 'Feature'}
                      </Text>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() =>
                      void adminSetAccountStatus(
                        'provider',
                        p.id,
                        p.accountStatus === 'active' ? 'suspended' : 'active'
                      )
                    }
                    style={styles.moderateBtn}
                  >
                    <Text style={styles.moderateBtnText}>
                      {p.accountStatus === 'active' ? 'Suspend' : 'Reinstate'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      {/* CLIENTS MANAGEMENT TAB */}
      {adminRoute === 'users' && (
        <View style={styles.sectionStack}>
          <View style={styles.searchBar}>
            <Search size={15} color={C.muted} />
            <TextInput
              value={clientSearch}
              onChangeText={setClientSearch}
              placeholder="Search client name, email, or area..."
              placeholderTextColor="#9A8991"
              style={styles.searchInput}
            />
            {clientSearch ? (
              <Pressable onPress={() => setClientSearch('')} hitSlop={8}>
                <X size={14} color={C.muted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
            {(
              [
                { id: 'all', label: `All (${clientsList.length})` },
                { id: 'active', label: `Active (${clientsList.filter((c) => c.accountStatus === 'active').length})` },
                { id: 'suspended', label: `Suspended (${clientsList.filter((c) => c.accountStatus === 'suspended').length})` },
              ] as const
            ).map((f) => {
              const active = clientFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setClientFilter(f.id)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filteredClients.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptySectionText}>No client accounts match this view.</Text>
            </View>
          ) : (
            filteredClients.map((c) => {
              const bkCount = bookings.filter((b) => b.clientId === c.id).length;
              return (
                <View key={c.id} style={styles.entityCard}>
                  <View style={styles.entityTopRow}>
                    <View style={styles.clientInitialsCircle}>
                      <Text style={styles.clientInitialsText}>{c.initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.entityName}>{c.displayName}</Text>
                      <Text numberOfLines={1} style={styles.entitySub}>
                        {c.email}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() =>
                        void adminSetAccountStatus(
                          'client',
                          c.id,
                          c.accountStatus === 'active' ? 'suspended' : 'active'
                        )
                      }
                      style={styles.moderateBtn}
                    >
                      <Text style={styles.moderateBtnText}>
                        {c.accountStatus === 'active' ? 'Suspend' : 'Reinstate'}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={styles.entityMetricsRow}>
                    <Text style={styles.entityMetric}>
                      {c.neighborhood} · Joined {c.memberSince}
                    </Text>
                    <Text style={styles.entityMetric}>{bkCount} bookings</Text>
                  </View>
                  <View style={styles.entityStatusRow}>
                    <Text style={styles.statusLabel}>Instant member access</Text>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: c.accountStatus === 'active' ? '#047857' : C.roseDark,
                        textTransform: 'capitalize',
                      }}
                    >
                      {c.accountStatus}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* BOOKINGS OPERATIONS TAB */}
      {adminRoute === 'bookings' && (
        <View style={styles.sectionStack}>
          <Text style={styles.sectionTitle}>
            Master bookings ledger ({filteredBookings.length})
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
            {[
              { id: 'all', label: 'All statuses' },
              { id: 'pending', label: 'Pending' },
              { id: 'confirmed', label: 'Confirmed' },
              { id: 'in_progress', label: 'In progress' },
              { id: 'completed', label: 'Completed' },
              { id: 'cancelled', label: 'Cancelled' },
              { id: 'rejected', label: 'Declined' },
            ].map((f) => {
              const active = bookingStatusFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setBookingStatusFilter(f.id)}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                >
                  <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {filteredBookings.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptySectionText}>No bookings match this filter yet.</Text>
            </View>
          ) : (
            filteredBookings.map((bk) => {
              const meta = BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.pending;
              return (
                <View key={bk.id} style={styles.entityCard}>
                  <View style={styles.entityTopRow}>
                    <Text style={styles.refCode}>{bk.referenceCode}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.statusBadgeText, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.entityName}>
                    {bk.clientName} → {bk.providerName}
                  </Text>
                  <View style={styles.entityMetricsRow}>
                    <Text style={styles.entityMetric}>
                      {formatDate(bk.date)} · {bk.durationHours}h
                    </Text>
                    <Text style={styles.ledgerTotal}>
                      {formatCurrency(bk.totalAmountKes, currency)}
                    </Text>
                  </View>
                  {['pending', 'accepted', 'confirmed'].includes(bk.status) && (
                    <Pressable
                      onPress={() =>
                        void cancelBooking(bk.id, 'Cancelled by Trust & Safety admin.', 'admin')
                      }
                      style={styles.cancelModBtn}
                    >
                      <Text style={styles.cancelModText}>Cancel booking</Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </View>
      )}

      {/* REVENUE & ESCROW LEDGER TAB */}
      {adminRoute === 'revenue' && (
        <View style={styles.sectionStack}>
          <View style={styles.kpiGrid}>
            {[
              {
                label: `Gross volume (${currency})`,
                value: formatCurrency(revenueMetrics.grossVolumeKes, currency),
              },
              {
                label: `Platform fees earned (${currency})`,
                value: formatCurrency(revenueMetrics.platformFeeKes, currency),
                accent: true,
              },
              {
                label: `Held in escrow (${currency})`,
                value: formatCurrency(revenueMetrics.heldInEscrowKes, currency),
              },
              {
                label: `Released payouts (${currency})`,
                value: formatCurrency(revenueMetrics.releasedKes, currency),
              },
            ].map((card) => (
              <View key={card.label} style={styles.kpiCard}>
                <Text numberOfLines={1} style={styles.kpiLabel}>
                  {card.label}
                </Text>
                <Text style={[styles.kpiValue, card.accent && { color: C.roseDark }]}>
                  {card.value}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>
                  Payment requests &amp; escrow ledger ({paymentRequests.length})
                </Text>
                <Text style={styles.cardSub}>
                  Track payments, escrow holds, and release funds when clients forget or refuse.
                </Text>
              </View>
              <View style={styles.liveEscrowTag}>
                <Coins size={13} color={C.roseDark} />
                <Text style={styles.liveEscrowText}>Live Escrow</Text>
              </View>
            </View>

            {paymentRequests.length === 0 ? (
              <Text style={styles.emptySectionText}>No payment requests recorded yet.</Text>
            ) : (
              <View style={{ gap: 10, marginTop: 12 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
                  {(
                    [
                      { id: 'all', label: `All (${paymentRequests.length})` },
                      {
                        id: 'held_in_escrow',
                        label: `Held (${paymentRequests.filter((p) => p.status === 'held_in_escrow').length})`,
                      },
                      {
                        id: 'released',
                        label: `Released (${paymentRequests.filter((p) => p.status === 'released').length})`,
                      },
                      {
                        id: 'requested',
                        label: `Pending (${paymentRequests.filter((p) => p.status === 'requested').length})`,
                      },
                    ] as const
                  ).map((f) => {
                    const active = ledgerFilter === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => setLedgerFilter(f.id)}
                        style={[styles.filterPill, active && styles.filterPillActive]}
                      >
                        <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {filteredLedger.length === 0 ? (
                  <Text style={styles.emptySectionText}>No escrow entries match this filter.</Text>
                ) : (
                  filteredLedger.map((pr) => {
                    const isHeld = pr.status === 'held_in_escrow';
                    const isReleased = pr.status === 'released';
                    return (
                      <View key={pr.id} style={styles.ledgerRowCard}>
                        <View style={styles.entityTopRow}>
                          <Text style={styles.entityName}>{pr.description}</Text>
                          <Text style={styles.ledgerTotal}>
                            {formatCurrency(pr.amountKes, currency)}
                          </Text>
                        </View>
                        <Text style={styles.entitySub}>
                          {pr.clientName} → {pr.providerName} · Fee:{' '}
                          {formatCurrency(pr.platformFeeKes, currency)}
                        </Text>
                        <View style={styles.entityTopRow}>
                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor: isReleased
                                  ? '#ECFDF5'
                                  : isHeld
                                  ? '#FFFBEB'
                                  : '#FBF1F4',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusBadgeText,
                                {
                                  color: isReleased
                                    ? '#047857'
                                    : isHeld
                                    ? '#B45309'
                                    : C.roseDark,
                                },
                              ]}
                            >
                              {isReleased ? 'Paid & Released' : isHeld ? 'Held in Escrow' : pr.status}
                            </Text>
                          </View>
                          {isHeld && (
                            <Pressable
                              onPress={() => void releaseEscrowPayment(pr.id)}
                              style={styles.approveBtn}
                            >
                              <Check size={13} color="#FFFFFF" />
                              <Text style={styles.approveBtnText}>Release Funds</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </View>
        </View>
      )}

      {/* REPORTS & DISPUTES TAB */}
      {adminRoute === 'reports' && (
        <View style={styles.sectionStack}>
          {reports.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptySectionText}>No reports or disputes logged.</Text>
            </View>
          ) : (
            reports.map((rpt) => {
              const isOpen = rpt.status === 'open' || rpt.status === 'reviewing';
              const inspected = inspectedChats[rpt.id];
              return (
                <View key={rpt.id} style={styles.entityCard}>
                  <View style={styles.reportHeader}>
                    <ShieldAlert
                      size={18}
                      color={isOpen ? C.roseDark : C.muted}
                      style={{ marginTop: 2 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reportMeta}>
                        <Text
                          style={{
                            fontWeight: '700',
                            color:
                              rpt.status === 'resolved'
                                ? '#047857'
                                : rpt.status === 'dismissed'
                                ? C.muted
                                : C.roseDark,
                          }}
                        >
                          {rpt.status}
                        </Text>{' '}
                        · {rpt.targetType} · Submitted by {rpt.reporterName} ({rpt.reporterRole}) ·{' '}
                        {formatRelativeTime(rpt.createdAt)}
                      </Text>
                      <Text style={styles.reportTitle}>
                        {rpt.targetName} — {rpt.reason}
                      </Text>
                      <Text style={styles.reportDetails}>{rpt.details}</Text>
                      {rpt.resolutionNote ? (
                        <View style={styles.resolutionBox}>
                          <Text style={styles.resolutionText}>
                            <Text style={{ fontWeight: '700' }}>Resolution: </Text>
                            {rpt.resolutionNote}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.reportActionsRow}>
                    {rpt.targetType === 'message' && Boolean(rpt.targetId) && (
                      <Pressable
                        onPress={() => void toggleInspectChat(rpt.id, rpt.targetId)}
                        style={styles.inspectBtn}
                      >
                        <MessageSquare size={14} color={C.roseButton} />
                        <Text style={styles.inspectBtnText}>Inspect chat</Text>
                        {inspected?.open ? (
                          <ChevronUp size={14} color={C.muted} />
                        ) : (
                          <ChevronDown size={14} color={C.muted} />
                        )}
                      </Pressable>
                    )}
                    <Pressable
                      onPress={() => void adminDeleteReport(rpt.id)}
                      style={styles.deleteReportBtn}
                    >
                      <Trash2 size={14} color={C.muted} />
                      <Text style={styles.deleteReportText}>Delete</Text>
                    </Pressable>
                  </View>

                  {inspected?.open && (
                    <View style={styles.transcriptBox}>
                      <Text style={styles.transcriptHeader}>
                        Chat transcript{inspected.participants ? ` · ${inspected.participants}` : ''}
                      </Text>
                      {inspected.loading ? (
                        <ActivityIndicator size="small" color={C.roseButton} />
                      ) : inspected.error ? (
                        <Text style={styles.transcriptError}>{inspected.error}</Text>
                      ) : inspected.messages.length === 0 ? (
                        <Text style={styles.emptySectionText}>
                          No messages found in this conversation.
                        </Text>
                      ) : (
                        <View style={{ gap: 6 }}>
                          {inspected.messages.map((m) => (
                            <View key={m.id} style={styles.transcriptMsg}>
                              <View style={styles.entityTopRow}>
                                <Text style={styles.transcriptSender}>
                                  {m.senderLabel} ({m.senderRole})
                                </Text>
                                <Text style={styles.transcriptTime}>
                                  {formatRelativeTime(m.timestamp)}
                                </Text>
                              </View>
                              <Text style={styles.transcriptBody}>{m.text}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  )}

                  {isOpen && (
                    <View style={styles.resolveFooter}>
                      <TextInput
                        value={resolutionDrafts[rpt.id] ?? ''}
                        onChangeText={(txt) =>
                          setResolutionDrafts((prev) => ({ ...prev, [rpt.id]: txt }))
                        }
                        placeholder="Add internal resolution note..."
                        placeholderTextColor="#8A7280"
                        style={styles.resolutionInput}
                      />
                      <View style={styles.resolveBtnsRow}>
                        <Pressable
                          onPress={() =>
                            void adminUpdateReport(
                              rpt.id,
                              'resolved',
                              resolutionDrafts[rpt.id]?.trim() ||
                                'Reviewed and resolved by Trust & Safety.'
                            )
                          }
                          style={styles.approveBtn}
                        >
                          <Check size={14} color="#FFFFFF" />
                          <Text style={styles.approveBtnText}>Resolve</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            void adminUpdateReport(
                              rpt.id,
                              'dismissed',
                              resolutionDrafts[rpt.id]?.trim() || 'Dismissed after review.'
                            )
                          }
                          style={styles.moderateBtn}
                        >
                          <X size={14} color={C.muted} />
                          <Text style={styles.moderateBtnText}>Dismiss</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      )}

      {/* SUSPENSION APPEALS TAB */}
      {adminRoute === 'appeals' && (
        <View style={styles.sectionStack}>
          <View style={styles.appealsBanner}>
            <View style={styles.appealsIcon}>
              <Mail size={19} color={C.roseButton} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Account suspension appeals</Text>
              <Text style={styles.cardSub}>
                Review messages from suspended members and record your decision or response.
              </Text>
            </View>
          </View>

          {suspensionAppeals.length === 0 ? (
            <View style={styles.emptyBox}>
              <Mail size={28} color="rgba(193,63,105,0.6)" />
              <Text style={styles.emptySectionText}>No appeals have been submitted.</Text>
            </View>
          ) : (
            suspensionAppeals.map((appeal) => {
              const draft = appealDrafts[appeal.id] ?? {
                status: appeal.status,
                response: appeal.adminResponse,
              };
              return (
                <View key={appeal.id} style={styles.entityCard}>
                  <View style={styles.entityTopRow}>
                    <Text style={styles.entityName}>{appeal.displayName}</Text>
                    <View style={styles.appealRoleBadge}>
                      <Text style={styles.appealRoleText}>{appeal.role}</Text>
                    </View>
                  </View>
                  <Text style={styles.entitySub}>
                    {appeal.email}
                    {appeal.contactInfo ? ` · Alternate contact: ${appeal.contactInfo}` : ''} ·{' '}
                    {formatRelativeTime(appeal.createdAt)}
                  </Text>

                  <View style={styles.appealMsgBox}>
                    <Text style={styles.appealMsgText}>{appeal.message}</Text>
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
                    {(['submitted', 'reviewing', 'resolved', 'dismissed'] as SuspensionAppealStatus[]).map(
                      (st) => {
                        const active = draft.status === st;
                        return (
                          <Pressable
                            key={st}
                            onPress={() =>
                              setAppealDrafts((prev) => ({
                                ...prev,
                                [appeal.id]: { ...draft, status: st },
                              }))
                            }
                            style={[styles.filterPill, active && styles.filterPillActive]}
                          >
                            <Text
                              style={[
                                styles.filterPillText,
                                active && styles.filterPillTextActive,
                                { textTransform: 'capitalize' },
                              ]}
                            >
                              {st}
                            </Text>
                          </Pressable>
                        );
                      }
                    )}
                  </ScrollView>

                  <TextInput
                    value={draft.response}
                    onChangeText={(txt) =>
                      setAppealDrafts((prev) => ({
                        ...prev,
                        [appeal.id]: { ...draft, response: txt },
                      }))
                    }
                    placeholder="Optional response to the member…"
                    placeholderTextColor="#A3949A"
                    multiline
                    maxLength={2000}
                    style={styles.appealResponseInput}
                  />

                  <Pressable
                    onPress={() =>
                      void adminUpdateSuspensionAppeal(appeal.id, draft.status, draft.response)
                    }
                    style={styles.saveReviewBtn}
                  >
                    <Text style={styles.saveReviewText}>Save review</Text>
                  </Pressable>
                </View>
              );
            })
          )}
        </View>
      )}

      {/* ADMINISTRATORS ACCESS TAB */}
      {adminRoute === 'admins' && (
        <View style={styles.sectionStack}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Current administrators</Text>
            <Text style={styles.cardSub}>
              These accounts can access the moderation and platform settings area.
            </Text>

            {adminsLoading ? (
              <View style={{ paddingVertical: 16 }}>
                <ActivityIndicator size="small" color={C.roseButton} />
              </View>
            ) : adminAccounts.length === 0 ? (
              <Text style={styles.emptySectionText}>No administrator accounts were returned.</Text>
            ) : (
              <View style={{ marginTop: 10 }}>
                {adminAccounts.map((acc) => (
                  <View key={acc.userId} style={styles.adminRow}>
                    <Text numberOfLines={1} style={styles.adminEmail}>
                      {acc.email}
                    </Text>
                    <View style={styles.adminRoleBadge}>
                      <Text style={styles.adminRoleText}>{acc.role}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.card}>
            <View style={styles.addAdminIcon}>
              <ShieldCheck size={20} color={C.roseButton} />
            </View>
            <Text style={styles.cardTitle}>Add an administrator</Text>
            <Text style={styles.cardSub}>
              Enter the email address on their Cherry account. They must sign in and finish account setup first. Admin access is available on their next sign-in.
            </Text>

            <Text style={styles.adminInputLabel}>Cherry account email</Text>
            <TextInput
              value={adminEmail}
              onChangeText={setAdminEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="name@example.com"
              placeholderTextColor="#9A8991"
              style={styles.adminInput}
            />

            <Pressable
              disabled={adminSaving || !adminEmail.trim()}
              onPress={() => void handleAddAdmin()}
              style={[
                styles.grantAdminBtn,
                (adminSaving || !adminEmail.trim()) && { opacity: 0.6 },
              ]}
            >
              <UserPlus size={16} color="#FFFFFF" />
              <Text style={styles.grantAdminText}>
                {adminSaving ? 'Adding…' : 'Grant admin access'}
              </Text>
            </Pressable>

            <Text style={styles.adminFootnote}>
              Only existing administrators can grant this access. Clients and companions continue using their regular accounts unless explicitly added here.
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  headerBlock: {
    gap: 3,
  },
  eyebrow: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.roseDark,
    letterSpacing: 0.2,
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: C.inkDark,
    letterSpacing: -0.5,
  },
  adminNavRow: {
    gap: 8,
    paddingVertical: 2,
  },
  adminNavTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5DCE0',
  },
  adminNavTabActive: {
    backgroundColor: '#351923',
    borderColor: '#351923',
  },
  adminNavTabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#6E6268',
  },
  adminNavTabTextActive: {
    color: '#FFFFFF',
  },
  navBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  navBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#9F3154',
  },
  navBadgeTextActive: {
    color: '#FFFFFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5DCE0',
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: C.inkDark,
  },
  sectionStack: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: C.inkDark,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EAE2E6',
    padding: 14,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#75686F',
  },
  kpiValue: {
    fontSize: 21,
    fontWeight: '700',
    color: '#351923',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    fontSize: 10.5,
    color: '#75686F',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EAE2E6',
    padding: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: C.inkDark,
  },
  cardSub: {
    fontSize: 12,
    color: C.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: C.roseDark,
  },
  emptyChartBox: {
    marginTop: 12,
    height: 140,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.border,
    backgroundColor: 'rgba(255,248,251,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  emptyChartText: {
    fontSize: 12.5,
    color: C.muted,
    textAlign: 'center',
  },
  chartLegendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11.5,
    color: C.muted,
  },
  mixRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mixNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  mixSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  mixName: {
    fontSize: 12.5,
    color: C.ink2,
    fontWeight: '600',
  },
  mixCount: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.inkDark,
  },
  mixTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F5ECF0',
    overflow: 'hidden',
  },
  mixFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptySectionText: {
    fontSize: 13,
    color: C.muted,
    marginTop: 8,
    textAlign: 'center',
  },
  pendingRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pendingName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.inkDark,
  },
  pendingSub: {
    fontSize: 11.5,
    color: C.muted,
    marginTop: 2,
  },
  pendingBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  approveBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  rejectBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnText: {
    color: C.roseDark,
    fontSize: 11.5,
    fontWeight: '700',
  },
  reportOpenStatus: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#B45309',
    textTransform: 'capitalize',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  entityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#EAE2E6',
    padding: 15,
    gap: 10,
  },
  entityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  entityNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  entityName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: C.inkDark,
    flexShrink: 1,
  },
  entitySub: {
    fontSize: 12,
    color: C.muted,
    marginTop: 2,
  },
  entityMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entityMetric: {
    fontSize: 12,
    color: C.ink2,
    fontVariant: ['tabular-nums'],
  },
  entityStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 12,
    color: C.muted,
    textTransform: 'capitalize',
  },
  entityActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#F2ECEF',
  },
  featureBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  featureBtnActive: {
    borderColor: C.roseButton,
    backgroundColor: '#FBF1F4',
  },
  featureBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.muted,
  },
  moderateBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  moderateBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: C.muted,
  },
  clientInitialsCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.inkDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientInitialsText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterPillsRow: {
    gap: 7,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
  },
  filterPillActive: {
    backgroundColor: C.inkDark,
    borderColor: C.inkDark,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.muted,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  refCode: {
    fontSize: 12,
    fontWeight: '700',
    color: C.muted,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  ledgerTotal: {
    fontSize: 14,
    fontWeight: '800',
    color: C.inkDark,
  },
  cancelModBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#FFF1F2',
  },
  cancelModText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.roseDark,
  },
  liveEscrowTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  liveEscrowText: {
    fontSize: 11,
    fontWeight: '700',
    color: C.roseDark,
  },
  ledgerRowCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFDFD',
    gap: 6,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  reportMeta: {
    fontSize: 11.5,
    color: C.muted,
  },
  reportTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: C.inkDark,
    marginTop: 2,
  },
  reportDetails: {
    fontSize: 13,
    color: C.ink2,
    lineHeight: 19,
    marginTop: 4,
  },
  resolutionBox: {
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 9,
  },
  resolutionText: {
    fontSize: 12,
    color: '#065F46',
  },
  reportActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  inspectBtn: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inspectBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.inkDark,
  },
  deleteReportBtn: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  deleteReportText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.muted,
  },
  transcriptBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF8FB',
    padding: 12,
    gap: 8,
  },
  transcriptHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: C.inkDark,
  },
  transcriptError: {
    fontSize: 12,
    color: C.roseDark,
  },
  transcriptMsg: {
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    padding: 9,
    gap: 3,
  },
  transcriptSender: {
    fontSize: 11,
    fontWeight: '700',
    color: C.inkDark,
  },
  transcriptTime: {
    fontSize: 10.5,
    color: C.muted,
  },
  transcriptBody: {
    fontSize: 12,
    color: C.ink2,
  },
  resolveFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 8,
  },
  resolutionInput: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    fontSize: 12.5,
    color: C.inkDark,
  },
  resolveBtnsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  appealsBanner: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F0DEE5',
    backgroundColor: '#FFF5F8',
    padding: 15,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  appealsIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.roseTrack,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appealRoleBadge: {
    backgroundColor: C.roseTrack,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  appealRoleText: {
    fontSize: 10,
    fontWeight: '700',
    color: C.roseText,
    textTransform: 'uppercase',
  },
  appealMsgBox: {
    borderRadius: 12,
    backgroundColor: '#FFF8FA',
    padding: 12,
  },
  appealMsgText: {
    fontSize: 13.5,
    color: '#49343E',
    lineHeight: 20,
  },
  appealResponseInput: {
    minHeight: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E9D9E0',
    backgroundColor: '#FFFFFF',
    padding: 11,
    fontSize: 13,
    color: '#49343E',
    textAlignVertical: 'top',
  },
  saveReviewBtn: {
    height: 40,
    borderRadius: 12,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveReviewText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  adminEmail: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: C.inkDark,
  },
  adminRoleBadge: {
    borderRadius: 99,
    backgroundColor: '#F7E9ED',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  adminRoleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9F3154',
    textTransform: 'capitalize',
  },
  addAdminIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  adminInputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: C.ink2,
    marginTop: 14,
    marginBottom: 6,
  },
  adminInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: C.inkDark,
  },
  grantAdminBtn: {
    marginTop: 12,
    height: 46,
    borderRadius: 12,
    backgroundColor: C.inkDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  grantAdminText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  adminFootnote: {
    marginTop: 10,
    fontSize: 11.5,
    color: '#8A7280',
    lineHeight: 16,
  },
});
