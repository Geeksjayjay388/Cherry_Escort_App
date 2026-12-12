import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Info,
  Mail,
  MessageSquare,
  ShieldAlert,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useCherry } from '../../hooks/useCherry';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  getPrimaryPhoto,
  KES_PER_USD,
} from '../../utils/format';
import { SafeImage } from '../../components/SafeImage';
import { AdminAccount, SuspensionAppealStatus } from '../../types';

const PIE_COLORS = ['#F42E85', '#25131F', '#FF8DB7', '#D91F55', '#9C6B84'];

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

export function AdminDashboard() {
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
    cancelBooking,
    releaseEscrowPayment,
  } = useCherry();

  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [verificationBusyId, setVerificationBusyId] = useState<string | null>(null);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [appealDrafts, setAppealDrafts] = useState<Record<string, { status: SuspensionAppealStatus; response: string }>>({});
  const [inspectedChats, setInspectedChats] = useState<Record<string, InspectedChatState>>({});

  useEffect(() => {
    if (adminRoute !== 'admins') return;
    let mounted = true;
    setAdminsLoading(true);
    void adminListAccounts().then((rows) => {
      if (mounted) setAdminAccounts(rows);
    }).finally(() => {
      if (mounted) setAdminsLoading(false);
    });
    return () => { mounted = false; };
  }, [adminRoute, adminListAccounts]);

  const handleAddAdmin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAdminSaving(true);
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
      if (isSupabaseConfigured && supabase) {
        const { data: convData, error: convErr } = await supabase
          .from('conversations')
          .select('id, client_name, provider_name')
          .eq('id', conversationId)
          .maybeSingle();

        if (convErr || !convData) {
          setInspectedChats((prev) => ({
            ...prev,
            [reportId]: {
              open: true,
              loading: false,
              error: 'Conversation no longer exists in database.',
              messages: [],
            },
          }));
          return;
        }

        const clientName = String(convData.client_name || 'Client');
        const providerName = String(convData.provider_name || 'Companion');

        const { data: msgRows } = await supabase
          .from('messages')
          .select('id, sender_role, text, created_at')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: false })
          .limit(30);

        const messages = (msgRows || [])
          .map((row) => {
            const role = String(row.sender_role || 'system');
            const senderLabel =
              role === 'client' ? clientName : role === 'provider' ? providerName : 'System';
            return {
              id: String(row.id),
              senderLabel,
              senderRole: role,
              text: String(row.text || ''),
              timestamp: String(row.created_at || new Date().toISOString()),
            };
          })
          .reverse();

        setInspectedChats((prev) => ({
          ...prev,
          [reportId]: {
            open: true,
            loading: false,
            participants: `${clientName} ↔ ${providerName}`,
            messages,
          },
        }));
        return;
      }

      const convSnap = await getDoc(doc(db, 'conversations', conversationId));
      if (!convSnap.exists()) {
        setInspectedChats((prev) => ({
          ...prev,
          [reportId]: {
            open: true,
            loading: false,
            error: 'Conversation no longer exists in Firestore.',
            messages: [],
          },
        }));
        return;
      }

      const convData = convSnap.data();
      const clientName = String(convData.clientName || 'Client');
      const providerName = String(convData.providerName || 'Companion');

      const msgSnap = await getDocs(
        query(
          collection(db, 'conversations', conversationId, 'messages'),
          orderBy('createdAt', 'desc'),
          limit(30)
        )
      );

      const messages = msgSnap.docs
        .map((d) => {
          const data = d.data();
          const role = String(data.senderRole || 'system');
          const senderLabel =
            role === 'client' ? clientName : role === 'provider' ? providerName : 'System';
          const created = data.createdAt;
          const iso =
            created && typeof created.toDate === 'function'
              ? created.toDate().toISOString()
              : typeof created === 'string'
              ? created
              : new Date().toISOString();
          return {
            id: d.id,
            senderLabel,
            senderRole: role,
            text: String(data.text || ''),
            timestamp: iso,
          };
        })
        .reverse();

      setInspectedChats((prev) => ({
        ...prev,
        [reportId]: {
          open: true,
          loading: false,
          participants: `${clientName} ↔ ${providerName}`,
          messages,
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

  const clientsList = useMemo(
    () => allUsers.filter((u) => u.role === 'client'),
    [allUsers]
  );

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
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

  const filteredBookings = useMemo(() => {
    if (bookingStatusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === bookingStatusFilter);
  }, [bookings, bookingStatusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#D91F55]">
            Administrative console · Nairobi operations
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F] mt-0.5">
            {adminRoute === 'overview' && 'Platform overview'}
            {adminRoute === 'providers' && 'Companion management & verification'}
            {adminRoute === 'users' && 'Member management'}
            {adminRoute === 'bookings' && 'Booking operations'}
            {adminRoute === 'revenue' && 'Revenue & escrow ledger'}
            {adminRoute === 'reports' && 'Reports & disputes'}
            {adminRoute === 'appeals' && 'Suspension appeals'}
            {adminRoute === 'admins' && 'Administrator access'}
          </h1>
        </div>
      </div>

      <div className="bg-white border border-[#EFE0E7] rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#6B5362]">
        <Info className="w-4 h-4 text-[#F42E85] shrink-0" />
        <span>
          Companion verification and moderation changes save to Supabase and appear across the app once confirmed.
        </span>
      </div>

      {/* OVERVIEW TAB */}
      {adminRoute === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total clients', value: metrics.totalClients, action: () => navigateAdmin('users') },
              { label: 'Companions', value: metrics.totalProviders, action: () => navigateAdmin('providers') },
              {
                label: 'Pending checks',
                value: metrics.pendingVerifications,
                accent: metrics.pendingVerifications > 0,
                action: () => navigateAdmin('providers'),
              },
              { label: 'Total bookings', value: metrics.totalBookings, action: () => navigateAdmin('bookings') },
              { label: 'Active bookings', value: metrics.activeBookings, action: () => navigateAdmin('bookings') },
              {
                label: `Gross volume (${currency})`,
                value: formatCurrency(metrics.grossVolumeKes, currency),
                sub: `${formatCurrency(metrics.feeRevenueKes, currency)} fees`,
                action: () => navigateAdmin('revenue'),
              },
            ].map((kpi) => (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.action}
                className="text-left bg-white border border-[#EFE0E7] hover:border-[#F42E85] rounded-2xl p-4 transition-colors"
              >
                <p className="text-[11px] text-[#6B5362] truncate">{kpi.label}</p>
                <p
                  className={`font-mono text-xl sm:text-2xl font-semibold tabular-nums mt-2 ${
                    kpi.accent ? 'text-[#D91F55]' : 'text-[#25131F]'
                  }`}
                >
                  {kpi.value}
                </p>
                {kpi.sub && <p className="text-[10px] text-[#6B5362] mt-0.5 tabular-nums">{kpi.sub}</p>}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#25131F]">
                  Nairobi marketplace volume ({currency})
                </h2>
                <p className="text-xs text-[#6B5362]">
                  Live gross booking &amp; escrow volume vs. platform fees over the last 6 months
                </p>
              </div>
              {revenueChartSeries.every((row) => row.gross === 0 && row.fee === 0) ? (
                <div className="h-[280px] w-full flex items-center justify-center rounded-xl border border-dashed border-[#EFE0E7] bg-[#FFF8FB]/60 text-sm text-[#6B5362]">
                  No completed or active booking/escrow transactions recorded in the last 6 months.
                </div>
              ) : (
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFE0E7" vertical={false} />
                      <XAxis dataKey="month" tick={{ fill: '#6B5362', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fill: '#6B5362', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) =>
                          currency === 'USD'
                            ? `$${Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : Number(v)}`
                            : `${Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : Number(v)}`
                        }
                      />
                      <Tooltip
                        formatter={(val, name) => [
                          currency === 'USD'
                            ? `$${Number(val).toLocaleString()}`
                            : `KSh ${Number(val).toLocaleString()}`,
                          name === 'gross' ? 'Gross volume' : 'Platform fee',
                        ]}
                        contentStyle={{ borderRadius: 12, border: '1px solid #EFE0E7', fontSize: 12 }}
                      />
                      <Bar dataKey="gross" fill="#25131F" radius={[6, 6, 0, 0]} maxBarSize={32} />
                      <Bar dataKey="fee" fill="#F42E85" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#25131F]">
                  Category supply mix
                </h2>
                <p className="text-xs text-[#6B5362]">Active companion offerings by occasion</p>
              </div>
              {categoryBreakdown.length === 0 ? (
                <div className="h-[240px] w-full flex items-center justify-center rounded-xl border border-dashed border-[#EFE0E7] bg-[#FFF8FB]/60 text-sm text-[#6B5362] text-center px-4">
                  No active companion category offerings published yet.
                </div>
              ) : (
                <>
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryBreakdown}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={2}
                        >
                          {categoryBreakdown.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {categoryBreakdown.map((item, i) => (
                      <li key={item.name} className="flex items-center justify-between text-[#43303C]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                          />
                          {item.name}
                        </span>
                        <span className="font-mono tabular-nums text-[#25131F]">{item.value}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#25131F]">
                  Pending verifications ({metrics.pendingVerifications})
                </h2>
                <button
                  type="button"
                  onClick={() => navigateAdmin('providers')}
                  className="text-xs font-semibold text-[#D91F55] hover:underline"
                >
                  Manage all
                </button>
              </div>
              {providers.filter((p) => p.verificationStatus === 'pending').length === 0 ? (
                <p className="text-sm text-[#6B5362]">All companion applications have been reviewed.</p>
              ) : (
                providers
                  .filter((p) => p.verificationStatus === 'pending')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-3 border-t border-[#EFE0E7]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#25131F] truncate inline-flex items-center gap-1.5">
                          <span>{p.displayName}, {p.age}</span>
                        </p>
                        <p className="text-xs text-[#6B5362]">
                          {p.neighborhood} · Joined {p.joinedDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={verificationBusyId === p.id}
                          onClick={async () => {
                            setVerificationBusyId(p.id);
                            try { await adminSetProviderVerification(p.id, 'verified'); }
                            finally { setVerificationBusyId(null); }
                          }}
                          className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {verificationBusyId === p.id ? 'Saving…' : 'Approve companion'}
                        </button>
                        <button
                          type="button"
                          disabled={verificationBusyId === p.id}
                          onClick={async () => {
                            setVerificationBusyId(p.id);
                            try { await adminSetProviderVerification(p.id, 'rejected'); }
                            finally { setVerificationBusyId(null); }
                          }}
                          className="h-8 px-3 rounded-lg border border-[#EFE0E7] text-xs font-semibold text-[#D91F55] disabled:opacity-60"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>

            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#25131F]">
                  Open safety reports ({metrics.openReports})
                </h2>
                <button
                  type="button"
                  onClick={() => navigateAdmin('reports')}
                  className="text-xs font-semibold text-[#D91F55] hover:underline"
                >
                  Review queue
                </button>
              </div>
              {reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length === 0 ? (
                <p className="text-sm text-[#6B5362]">No open reports or disputes.</p>
              ) : (
                reports
                  .filter((r) => r.status === 'open' || r.status === 'reviewing')
                  .slice(0, 3)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="py-3 border-t border-[#EFE0E7] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#25131F] truncate">
                          {r.targetName} — {r.reason}
                        </p>
                        <p className="text-xs text-[#6B5362] mt-0.5 line-clamp-1">{r.details}</p>
                      </div>
                      <span className="text-xs font-semibold text-amber-700 capitalize shrink-0">
                        {r.status}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PROVIDERS MANAGEMENT TAB */}
      {adminRoute === 'providers' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE0E7] bg-[#FFF8FB] text-xs text-[#6B5362]">
                  <th className="py-3.5 px-5 font-medium">Companion</th>
                  <th className="py-3.5 px-4 font-medium">Neighborhood</th>
                  <th className="py-3.5 px-4 font-medium text-right">Rate</th>
                  <th className="py-3.5 px-4 font-medium text-right">Rating</th>
                  <th className="py-3.5 px-4 font-medium">Verification</th>
                  <th className="py-3.5 px-4 font-medium">Account</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE0E7] text-sm">
                {providers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#6B5362]">
                      No companion accounts registered yet.
                    </td>
                  </tr>
                ) : (
                  providers.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FFF8FB]/70">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={getPrimaryPhoto(p)}
                            alt={p.displayName}
                            fallbackName={p.displayName}
                            className="w-10 h-10 rounded-full shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-[#25131F] inline-flex items-center gap-1.5">
                              {p.verificationStatus === 'verified' && (
                                <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#1D9BF0] text-white text-[11px] font-bold" title="Verified companion" aria-label="Verified companion">✓</span>
                              )}
                              <span>{p.displayName}</span>
                              {p.verificationStatus === 'verified' && (
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">Verified</span>
                              )}
                            </p>
                            <p className="text-xs text-[#6B5362]">{p.headline}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#43303C] whitespace-nowrap">
                        {p.neighborhood}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatCurrency(p.startingPriceKes, currency)}/hr
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {p.rating.toFixed(2)} ({p.reviewCount})
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold capitalize whitespace-nowrap">
                        <span
                          className={
                            p.verificationStatus === 'verified'
                              ? 'text-emerald-700'
                              : p.verificationStatus === 'pending'
                              ? 'text-amber-700'
                              : 'text-[#D91F55]'
                          }
                        >
                          {p.verificationStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold capitalize whitespace-nowrap">
                        <span
                          className={
                            p.accountStatus === 'active' ? 'text-[#25131F]' : 'text-[#D91F55]'
                          }
                        >
                          {p.accountStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {p.verificationStatus !== 'verified' ? (
                            <button
                              type="button"
                              disabled={verificationBusyId === p.id}
                              onClick={async () => {
                                setVerificationBusyId(p.id);
                                try { await adminSetProviderVerification(p.id, 'verified'); }
                                finally { setVerificationBusyId(null); }
                              }}
                              className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                            >
                              <Check className="w-3.5 h-3.5" /> {verificationBusyId === p.id ? 'Saving…' : 'Approve'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void adminToggleProviderFeatured(p.id)}
                              className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
                                p.isFeatured
                                  ? 'border-[#F42E85] bg-[#FCE7EF] text-[#D91F55]'
                                  : 'border-[#EFE0E7] text-[#6B5362]'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${p.isFeatured ? 'fill-[#F42E85]' : ''}`} />
                              {p.isFeatured ? 'Featured' : 'Feature'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void adminSetAccountStatus(
                                'provider',
                                p.id,
                                p.accountStatus === 'active' ? 'suspended' : 'active'
                              )
                            }
                            className="h-8 px-2.5 rounded-lg border border-[#EFE0E7] hover:border-[#D91F55] text-xs font-medium text-[#6B5362] hover:text-[#D91F55]"
                          >
                            {p.accountStatus === 'active' ? 'Suspend' : 'Reinstate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CLIENTS MANAGEMENT TAB */}
      {adminRoute === 'users' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE0E7] bg-[#FFF8FB] text-xs text-[#6B5362]">
                  <th className="py-3.5 px-5 font-medium">Client</th>
                  <th className="py-3.5 px-4 font-medium">Neighborhood</th>
                  <th className="py-3.5 px-4 font-medium">Joined</th>
                  <th className="py-3.5 px-4 font-medium text-right">Bookings</th>
                  <th className="py-3.5 px-4 font-medium">Approval</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE0E7] text-sm">
                {clientsList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#6B5362]">
                      No registered client accounts yet.
                    </td>
                  </tr>
                ) : (
                  clientsList.map((c) => {
                    const bkCount = bookings.filter((b) => b.clientId === c.id).length;
                    return (
                      <tr key={c.id} className="hover:bg-[#FFF8FB]/70">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                              {c.initials}
                            </div>
                            <div>
                              <p className="font-semibold text-[#25131F] inline-flex items-center gap-1.5">
                                <span>{c.displayName}</span>
                              </p>
                              <p className="text-xs text-[#6B5362]">{c.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#43303C]">{c.neighborhood}</td>
                        <td className="py-3.5 px-4 text-xs text-[#6B5362]">{c.memberSince}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                          {bkCount}
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          <span className="text-[#6B5362] font-medium">No approval required</span>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold capitalize">
                          <span
                            className={
                              c.accountStatus === 'active' ? 'text-[#25131F]' : 'text-[#D91F55]'
                            }
                          >
                            {c.accountStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void adminSetAccountStatus(
                                  'client',
                                  c.id,
                                  c.accountStatus === 'active' ? 'suspended' : 'active'
                                )
                              }
                              className="h-8 px-2.5 rounded-lg border border-[#EFE0E7] hover:border-[#D91F55] text-xs font-medium text-[#6B5362] hover:text-[#D91F55]"
                            >
                              {c.accountStatus === 'active' ? 'Suspend' : 'Reinstate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BOOKINGS OPERATIONS TAB */}
      {adminRoute === 'bookings' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFE0E7] flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#25131F]">
              Master bookings ledger ({filteredBookings.length})
            </h2>
            <select
              value={bookingStatusFilter}
              onChange={(e) => setBookingStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#EFE0E7] text-xs bg-white"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="in_progress">In progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="rejected">Declined</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFE0E7] bg-[#FFF8FB] text-xs text-[#6B5362]">
                  <th className="py-3 px-5 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium">Client</th>
                  <th className="py-3 px-4 font-medium">Companion</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Total ({currency})</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE0E7] text-sm">
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-[#6B5362]">
                      No bookings match this filter yet.
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((bk) => (
                    <tr key={bk.id} className="hover:bg-[#FFF8FB]/70">
                      <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap">
                        {bk.referenceCode}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#25131F] whitespace-nowrap">
                        {bk.clientName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#43303C] whitespace-nowrap">
                        {bk.providerName}{providers.some((provider) => provider.id === bk.providerId && provider.verificationStatus === 'verified') && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6B5362] tabular-nums whitespace-nowrap">
                        {formatDate(bk.date)} · {bk.durationHours}h
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(bk.totalAmountKes, currency)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        <span className={BOOKING_STATUS_META[bk.status].textClass}>
                          {BOOKING_STATUS_META[bk.status].label}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {['pending', 'accepted', 'confirmed'].includes(bk.status) ? (
                          <button
                            type="button"
                            onClick={() =>
                              void cancelBooking(bk.id, 'Cancelled by Trust & Safety admin.', 'admin')
                            }
                            className="h-8 px-2.5 rounded-lg text-xs text-[#D91F55] hover:bg-rose-50 font-medium"
                          >
                            Cancel booking
                          </button>
                        ) : (
                          <span className="text-xs text-[#8A7280]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REVENUE & ESCROW LEDGER TAB */}
      {adminRoute === 'revenue' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: `Gross volume (${currency})`, value: formatCurrency(revenueMetrics.grossVolumeKes, currency) },
              { label: `Platform fees earned (${currency})`, value: formatCurrency(revenueMetrics.platformFeeKes, currency), accent: true },
              { label: `Held in escrow (${currency})`, value: formatCurrency(revenueMetrics.heldInEscrowKes, currency) },
              { label: `Released payouts (${currency})`, value: formatCurrency(revenueMetrics.releasedKes, currency) },
            ].map((card) => (
              <div key={card.label} className="bg-white border border-[#EFE0E7] rounded-2xl p-4">
                <p className="text-[11px] text-[#6B5362] truncate">{card.label}</p>
                <p className={`font-mono text-xl sm:text-2xl font-semibold tabular-nums mt-2 ${card.accent ? 'text-[#D91F55]' : 'text-[#25131F]'}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#EFE0E7] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE0E7] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#25131F]">
                  Payment requests &amp; escrow ledger ({paymentRequests.length})
                </h2>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  Track payments, escrow holds, and release funds when clients forget or refuse.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-[#D91F55] font-semibold bg-[#FFF8FB] px-3 py-1.5 rounded-xl border border-[#EFE0E7]">
                <Coins className="w-4 h-4" /> Live Escrow Active
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE0E7] bg-[#FFF8FB] text-xs text-[#6B5362]">
                    <th className="py-3.5 px-5 font-medium">Description</th>
                    <th className="py-3.5 px-4 font-medium">Client</th>
                    <th className="py-3.5 px-4 font-medium">Companion</th>
                    <th className="py-3.5 px-4 font-medium text-right">Amount ({currency})</th>
                    <th className="py-3.5 px-4 font-medium">Status Tag</th>
                    <th className="py-3.5 px-5 font-medium text-right">Admin Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE0E7] text-sm">
                  {paymentRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-[#6B5362]">
                        No payment requests recorded yet.
                      </td>
                    </tr>
                  ) : (
                    paymentRequests.map((pr) => {
                      const isHeld = pr.status === 'held_in_escrow';
                      const isReleased = pr.status === 'released';
                      return (
                        <tr key={pr.id} className="hover:bg-[#FFF8FB]/70">
                          <td className="py-3.5 px-5 font-medium text-[#25131F]">
                            {pr.description}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#43303C] whitespace-nowrap">
                            {pr.clientName}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#43303C] whitespace-nowrap">
                            {pr.providerName}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                            {formatCurrency(pr.amountKes, currency)}
                            <span className="block text-[10px] text-[#6B5362] font-normal">
                              Fee: {formatCurrency(pr.platformFeeKes, currency)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                                isReleased
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : isHeld
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {isReleased ? 'Paid & Released' : isHeld ? 'Held in Escrow' : pr.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {isHeld ? (
                              <button
                                type="button"
                                onClick={() => void releaseEscrowPayment(pr.id)}
                                className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 shadow-xs"
                              >
                                <Check className="w-3.5 h-3.5" /> Release Funds
                              </button>
                            ) : (
                              <span className="text-xs text-[#8A7280]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORTS & DISPUTES TAB */}
      {adminRoute === 'reports' && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center">
              <p className="text-sm text-[#6B5362]">No reports or disputes logged.</p>
            </div>
          ) : (
            reports.map((rpt) => {
              const isOpen = rpt.status === 'open' || rpt.status === 'reviewing';
              const inspected = inspectedChats[rpt.id];
              return (
                <article
                  key={rpt.id}
                  className="bg-white border border-[#EFE0E7] rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <ShieldAlert
                        className={`w-5 h-5 mt-0.5 shrink-0 ${
                          isOpen ? 'text-[#D91F55]' : 'text-[#6B5362]'
                        }`}
                      />
                      <div>
                        <p className="text-xs text-[#6B5362] tabular-nums">
                          <span
                            className={`font-semibold capitalize ${
                              rpt.status === 'resolved'
                                ? 'text-emerald-700'
                                : rpt.status === 'dismissed'
                                ? 'text-[#6B5362]'
                                : 'text-[#D91F55]'
                            }`}
                          >
                            {rpt.status}
                          </span>
                          {' · '}
                          {rpt.targetType} · Submitted by {rpt.reporterName} ({rpt.reporterRole}) ·{' '}
                          {formatRelativeTime(rpt.createdAt)}
                        </p>
                        <h3 className="text-base font-semibold text-[#25131F] mt-0.5">
                          {rpt.targetName} — {rpt.reason}
                        </h3>
                        <p className="text-sm text-[#43303C] mt-1 leading-relaxed">{rpt.details}</p>
                        {rpt.resolutionNote && (
                          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mt-2">
                            <strong>Resolution:</strong> {rpt.resolutionNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start">
                      {rpt.targetType === 'message' && rpt.targetId && (
                        <button
                          type="button"
                          onClick={() => void toggleInspectChat(rpt.id, rpt.targetId)}
                          className="h-8 px-3 rounded-lg border border-[#EFE0E7] hover:border-[#F42E85] text-xs font-medium text-[#25131F] inline-flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#F42E85]" />
                          Inspect chat
                          {inspected?.open ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#6B5362]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#6B5362]" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void adminDeleteReport(rpt.id)}
                        className="h-8 px-3 rounded-lg border border-[#EFE0E7] hover:border-[#D91F55] hover:bg-rose-50 text-xs font-medium text-[#6B5362] hover:text-[#D91F55] inline-flex items-center gap-1"
                        title="Delete misleading or false report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {inspected?.open && (
                    <div className="rounded-xl border border-[#EFE0E7] bg-[#FFF8FB] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-[#6B5362]">
                        <span className="font-semibold text-[#25131F]">
                          Live Firestore transcript
                          {inspected.participants ? ` · ${inspected.participants}` : ''}
                        </span>
                        <span className="font-mono text-[11px]">{rpt.targetId}</span>
                      </div>
                      {inspected.loading ? (
                        <p className="text-xs text-[#6B5362]">Loading messages from Firestore...</p>
                      ) : inspected.error ? (
                        <p className="text-xs text-[#D91F55]">{inspected.error}</p>
                      ) : inspected.messages.length === 0 ? (
                        <p className="text-xs text-[#6B5362]">No messages found in this conversation.</p>
                      ) : (
                        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                          {inspected.messages.map((msg) => (
                            <div
                              key={msg.id}
                              className="rounded-lg bg-white border border-[#EFE0E7] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B5362]">
                                <span className="font-semibold text-[#25131F]">
                                  {msg.senderLabel}{' '}
                                  <span className="font-normal capitalize">({msg.senderRole})</span>
                                </span>
                                <span className="tabular-nums">{formatRelativeTime(msg.timestamp)}</span>
                              </div>
                              <p className="text-[#43303C] mt-1 whitespace-pre-wrap break-words">
                                {msg.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {isOpen && (
                    <div className="pt-3 border-t border-[#EFE0E7] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={resolutionDrafts[rpt.id] ?? ''}
                        onChange={(e) =>
                          setResolutionDrafts((prev) => ({ ...prev, [rpt.id]: e.target.value }))
                        }
                        placeholder="Add internal resolution note..."
                        className="flex-1 h-9 px-3 rounded-lg border border-[#EFE0E7] text-xs focus:border-[#F42E85] focus:outline-none"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void adminUpdateReport(
                              rpt.id,
                              'resolved',
                              resolutionDrafts[rpt.id]?.trim() || 'Reviewed and resolved by Trust & Safety.'
                            )
                          }
                          className="h-9 px-3.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void adminUpdateReport(
                              rpt.id,
                              'dismissed',
                              resolutionDrafts[rpt.id]?.trim() || 'Dismissed after review.'
                            )
                          }
                          className="h-9 px-3 rounded-lg border border-[#EFE0E7] text-xs font-medium text-[#6B5362] inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Dismiss
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {adminRoute === 'appeals' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-[#F0DEE5] bg-gradient-to-r from-[#FFF5F8] via-white to-[#FFF9FA] p-4 sm:p-5 flex items-start gap-3">
            <div className="h-10 w-10 rounded-[14px] bg-[#F7E9ED] text-[#C13F69] flex items-center justify-center shrink-0">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#351923]">Account suspension appeals</h2>
              <p className="mt-0.5 text-sm text-[#7D6976]">Review messages from suspended members and record your decision or response.</p>
            </div>
          </div>
          {suspensionAppeals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6D4DC] bg-white/80 p-10 text-center">
              <Mail className="mx-auto h-8 w-8 text-[#C13F69]/60" />
              <p className="mt-3 text-sm font-medium text-[#6B5362]">No appeals have been submitted.</p>
            </div>
          ) : suspensionAppeals.map((appeal) => {
            const draft = appealDrafts[appeal.id] ?? { status: appeal.status, response: appeal.adminResponse };
            return (
              <article key={appeal.id} className="rounded-2xl border border-[#EFE0E7] bg-white p-4 sm:p-5 shadow-[0_8px_24px_-18px_rgba(53,25,35,0.25)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#351923]">{appeal.displayName}</h3>
                      <span className="rounded-full bg-[#F7E9ED] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#8F294E]">{appeal.role}</span>
                      <span className="rounded-full bg-[#FFF5E8] px-2.5 py-1 text-[10px] font-semibold capitalize text-[#8D5A20]">{appeal.status}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#7D6976]">{appeal.email}{appeal.contactInfo ? ` · Alternate contact: ${appeal.contactInfo}` : ''} · {formatRelativeTime(appeal.createdAt)}</p>
                  </div>
                  <select
                    value={draft.status}
                    onChange={(event) => setAppealDrafts((prev) => ({ ...prev, [appeal.id]: { ...draft, status: event.target.value as SuspensionAppealStatus } }))}
                    aria-label={`Appeal status for ${appeal.displayName}`}
                    className="h-9 rounded-xl border border-[#E9D9E0] bg-white px-3 text-xs font-medium text-[#49343E]"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="reviewing">Reviewing</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </select>
                </div>
                <div className="rounded-xl bg-[#FFF8FA] px-4 py-3 text-sm leading-relaxed text-[#49343E] whitespace-pre-wrap">{appeal.message}</div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    value={draft.response}
                    onChange={(event) => setAppealDrafts((prev) => ({ ...prev, [appeal.id]: { ...draft, response: event.target.value } }))}
                    placeholder="Optional response to the member…"
                    maxLength={2000}
                    rows={2}
                    className="min-h-[72px] flex-1 rounded-xl border border-[#E9D9E0] bg-white px-3 py-2.5 text-sm text-[#49343E] placeholder:text-[#A3949A]"
                  />
                  <button
                    type="button"
                    onClick={() => void adminUpdateSuspensionAppeal(appeal.id, draft.status, draft.response)}
                    className="h-10 self-end rounded-xl bg-[#C13F69] px-4 text-xs font-semibold text-white hover:bg-[#9F3154]"
                  >
                    Save review
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {adminRoute === 'admins' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
          <section className="rounded-2xl border border-[#EFE0E7] bg-white p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#25131F]">Current administrators</h2>
              <p className="mt-1 text-sm text-[#6B5362]">These accounts can access the moderation and platform settings area.</p>
            </div>
            {adminsLoading ? (
              <p className="py-5 text-sm text-[#6B5362]">Loading administrator accounts…</p>
            ) : adminAccounts.length === 0 ? (
              <p className="py-5 text-sm text-[#6B5362]">No administrator accounts were returned.</p>
            ) : (
              <ul className="divide-y divide-[#EFE0E7]">
                {adminAccounts.map((account) => (
                  <li key={account.userId} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0 truncate text-sm font-medium text-[#25131F]">{account.email}</span>
                    <span className="shrink-0 rounded-full bg-[#EEF7FF] px-2.5 py-1 text-[11px] font-semibold capitalize text-[#1769AA]">{account.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[#EFE0E7] bg-white p-5 sm:p-6">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF7FF] text-[#1685D1]">
              <UserPlus className="h-5 w-5" />
            </div>
            <h2 className="font-display text-xl font-semibold text-[#25131F]">Add an administrator</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#6B5362]">
              Enter the email address on their Cherry account. They must sign in and finish account setup first. Admin access is available on their next sign-in.
            </p>
            <form onSubmit={(event) => void handleAddAdmin(event)} className="mt-5 space-y-3">
              <label htmlFor="new-admin-email" className="block text-xs font-semibold text-[#43303C]">Cherry account email</label>
              <input
                id="new-admin-email"
                type="email"
                required
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                className="h-11 w-full rounded-xl border border-[#EFE0E7] px-3.5 text-sm outline-none transition focus:border-[#1D9BF0] focus:ring-2 focus:ring-[#1D9BF0]/15"
              />
              <button
                type="submit"
                disabled={adminSaving}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25131F] px-4 text-sm font-semibold text-white transition hover:bg-[#49283B] disabled:cursor-wait disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {adminSaving ? 'Adding…' : 'Grant admin access'}
              </button>
            </form>
            <p className="mt-3 text-[11px] leading-relaxed text-[#8A7280]">
              Only existing administrators can grant this access. Clients and companions continue using their regular accounts unless explicitly added here.
            </p>
          </section>
        </div>
      )}

    </div>
  );
}
