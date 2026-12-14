import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowLeft, CheckCircle2, Shield, Sparkles, UserPlus } from 'lucide-react-native';
import { AdminAccount, AdminRoute } from '../../types';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { formatCurrency, formatRelativeTime } from '../../utils/format';
import { PrimaryButton, StatusPill } from '../../components/CherryUI';

const ADMIN_TABS: Array<{ id: AdminRoute; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'providers', label: 'Companions' },
  { id: 'users', label: 'Clients' },
  { id: 'bookings', label: 'Bookings' },
  { id: 'revenue', label: 'Escrow' },
  { id: 'reports', label: 'Reports' },
  { id: 'appeals', label: 'Appeals' },
  { id: 'admins', label: 'Admins' },
];

export function AdminDashboardScreen() {
  const {
    adminRoute,
    navigateAdmin,
    setAdminMode,
    providers,
    allUsers,
    bookings,
    paymentRequests,
    reports,
    suspensionAppeals,
    currency,
    adminSetProviderVerification,
    adminToggleProviderFeatured,
    adminSetAccountStatus,
    adminListAccounts,
    adminAddUserAsAdmin,
    adminUpdateReport,
    adminUpdateSuspensionAppeal,
    releaseEscrowPayment,
  } = useCherry();

  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [appealResponseMap, setAppealResponseMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (adminRoute === 'admins') {
      void adminListAccounts().then(setAdmins);
    }
  }, [adminRoute, adminListAccounts]);

  const handleAddAdmin = async () => {
    if (!newAdminEmail.trim()) return;
    const ok = await adminAddUserAsAdmin(newAdminEmail);
    if (ok) {
      setNewAdminEmail('');
      const refreshed = await adminListAccounts();
      setAdmins(refreshed);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Shield size={18} color={COLORS.cherry} />
          <Text style={styles.headerTitle}>Trust & Safety Console</Text>
        </View>
        <Pressable onPress={() => setAdminMode(false)} style={styles.exitBtn}>
          <ArrowLeft size={14} color={COLORS.ink} />
          <Text style={styles.exitText}>Exit Admin</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
        {ADMIN_TABS.map((t) => {
          const active = adminRoute === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => navigateAdmin(t.id)}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, active && { color: COLORS.white }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content}>
        {adminRoute === 'overview' && (
          <View style={styles.grid}>
            <View style={styles.kpi}>
              <Text style={styles.kpiVal}>{providers.length}</Text>
              <Text style={styles.kpiLabel}>Companions</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiVal}>{allUsers.length}</Text>
              <Text style={styles.kpiLabel}>Accounts</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiVal}>
                {providers.filter((p) => p.verificationStatus === 'pending').length}
              </Text>
              <Text style={styles.kpiLabel}>Pending Verify</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiVal}>
                {reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length}
              </Text>
              <Text style={styles.kpiLabel}>Open Reports</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiVal}>{bookings.length}</Text>
              <Text style={styles.kpiLabel}>Bookings</Text>
            </View>
            <View style={styles.kpi}>
              <Text style={styles.kpiVal}>
                {suspensionAppeals.filter((a) => a.status === 'submitted' || a.status === 'reviewing').length}
              </Text>
              <Text style={styles.kpiLabel}>Open Appeals</Text>
            </View>
          </View>
        )}

        {adminRoute === 'providers' &&
          providers.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>
                  {p.displayName} ({p.neighborhood})
                </Text>
                <StatusPill label={p.verificationStatus} />
              </View>
              <Text style={styles.sub}>
                Status: {p.accountStatus} · Featured: {p.isFeatured ? 'Yes' : 'No'}
              </Text>
              <View style={styles.btnWrap}>
                <Pressable
                  onPress={() => void adminSetProviderVerification(p.id, 'verified')}
                  style={styles.goodBtn}
                >
                  <Text style={styles.goodText}>Verify</Text>
                </Pressable>
                <Pressable
                  onPress={() => void adminSetProviderVerification(p.id, 'rejected')}
                  style={styles.badBtn}
                >
                  <Text style={styles.badText}>Reject</Text>
                </Pressable>
                <Pressable onPress={() => void adminToggleProviderFeatured(p.id)} style={styles.neuBtn}>
                  <Sparkles size={12} color={COLORS.ink} />
                  <Text style={styles.neuText}>{p.isFeatured ? 'Unfeature' : 'Feature'}</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    void adminSetAccountStatus(
                      'provider',
                      p.id,
                      p.accountStatus === 'suspended' ? 'active' : 'suspended'
                    )
                  }
                  style={styles.badBtn}
                >
                  <Text style={styles.badText}>
                    {p.accountStatus === 'suspended' ? 'Restore' : 'Suspend'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}

        {adminRoute === 'users' &&
          allUsers.map((u) => (
            <View key={u.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{u.displayName}</Text>
                  <Text style={styles.sub}>
                    {u.email} · Role: {u.role}
                  </Text>
                </View>
                <StatusPill
                  label={u.accountStatus}
                  bg={u.accountStatus === 'suspended' ? COLORS.roseSoft : COLORS.emeraldSoft}
                  color={u.accountStatus === 'suspended' ? COLORS.rose : COLORS.emerald}
                />
              </View>
              <Pressable
                onPress={() =>
                  void adminSetAccountStatus(
                    'client',
                    u.id,
                    u.accountStatus === 'suspended' ? 'active' : 'suspended'
                  )
                }
                style={styles.badBtn}
              >
                <Text style={styles.badText}>
                  {u.accountStatus === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}
                </Text>
              </Pressable>
            </View>
          ))}

        {adminRoute === 'bookings' &&
          bookings.map((b) => (
            <View key={b.id} style={styles.card}>
              <Text style={styles.cardTitle}>
                {b.referenceCode} · {b.clientName} → {b.providerName}
              </Text>
              <Text style={styles.sub}>
                {b.date} · {formatCurrency(b.totalAmountKes, currency)} · {b.status}
              </Text>
            </View>
          ))}

        {adminRoute === 'revenue' &&
          paymentRequests.map((pr) => (
            <View key={pr.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{formatCurrency(pr.amountKes, currency)}</Text>
                <StatusPill label={pr.status.replace(/_/g, ' ')} />
              </View>
              <Text style={styles.sub}>
                {pr.clientName} → {pr.providerName} · {pr.description}
              </Text>
              {pr.status === 'held_in_escrow' && (
                <Pressable
                  onPress={() => void releaseEscrowPayment(pr.id)}
                  style={styles.goodBtn}
                >
                  <CheckCircle2 size={13} color={COLORS.emerald} />
                  <Text style={styles.goodText}>Admin Release Escrow</Text>
                </Pressable>
              )}
            </View>
          ))}

        {adminRoute === 'reports' &&
          reports.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>
                  {r.targetType}: {r.targetName}
                </Text>
                <StatusPill label={r.status} />
              </View>
              <Text style={styles.sub}>
                Reason: {r.reason} · By {r.reporterName}
              </Text>
              {!!r.details && <Text style={styles.body}>{r.details}</Text>}
              <View style={styles.btnWrap}>
                <Pressable
                  onPress={() => void adminUpdateReport(r.id, 'resolved', 'Reviewed by Trust & Safety')}
                  style={styles.goodBtn}
                >
                  <Text style={styles.goodText}>Resolve</Text>
                </Pressable>
                <Pressable
                  onPress={() => void adminUpdateReport(r.id, 'dismissed')}
                  style={styles.neuBtn}
                >
                  <Text style={styles.neuText}>Dismiss</Text>
                </Pressable>
              </View>
            </View>
          ))}

        {adminRoute === 'appeals' &&
          suspensionAppeals.map((a) => (
            <View key={a.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>
                  {a.displayName} ({a.role})
                </Text>
                <StatusPill label={a.status} />
              </View>
              <Text style={styles.sub}>
                {a.email} · {formatRelativeTime(a.createdAt)}
              </Text>
              <Text style={styles.body}>{a.message}</Text>
              <TextInput
                value={appealResponseMap[a.id] ?? a.adminResponse}
                onChangeText={(txt) => setAppealResponseMap((p) => ({ ...p, [a.id]: txt }))}
                placeholder="Write admin decision note..."
                placeholderTextColor={COLORS.mutedSoft}
                style={styles.input}
              />
              <View style={styles.btnWrap}>
                <Pressable
                  onPress={() =>
                    void adminUpdateSuspensionAppeal(
                      a.id,
                      'resolved',
                      appealResponseMap[a.id] ?? 'Appeal approved.'
                    )
                  }
                  style={styles.goodBtn}
                >
                  <Text style={styles.goodText}>Mark Resolved</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    void adminUpdateSuspensionAppeal(
                      a.id,
                      'dismissed',
                      appealResponseMap[a.id] ?? 'Appeal dismissed.'
                    )
                  }
                  style={styles.badBtn}
                >
                  <Text style={styles.badText}>Dismiss</Text>
                </Pressable>
              </View>
            </View>
          ))}

        {adminRoute === 'admins' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Elevate Account to Administrator</Text>
            <TextInput
              value={newAdminEmail}
              onChangeText={setNewAdminEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="member@example.com"
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.input}
            />
            <PrimaryButton
              title="Grant Admin Access"
              onPress={() => void handleAddAdmin()}
              icon={<UserPlus size={15} color={COLORS.white} />}
            />

            <Text style={[styles.cardTitle, { marginTop: 12 }]}>Current Administrators</Text>
            {admins.map((ad) => (
              <View key={ad.userId} style={styles.adminRow}>
                <Text style={styles.sub}>{ad.email}</Text>
                <StatusPill label={ad.role} />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  exitText: { fontSize: 11, fontWeight: '700', color: COLORS.cherryDark },
  tabScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    height: 34,
  },
  tabPillActive: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpi: {
    width: '48%',
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  kpiVal: { fontSize: 22, fontWeight: '800', color: COLORS.ink },
  kpiLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.muted },
  body: { fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  btnWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
  },
  goodText: { fontSize: 12, fontWeight: '700', color: COLORS.emerald },
  badBtn: {
    backgroundColor: COLORS.roseSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
    alignSelf: 'flex-start',
  },
  badText: { fontSize: 12, fontWeight: '700', color: COLORS.rose },
  neuBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.bgSoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
  },
  neuText: { fontSize: 12, fontWeight: '700', color: COLORS.ink },
  input: {
    height: 42,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.ink,
  },
  adminRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
});
