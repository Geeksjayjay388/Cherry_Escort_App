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
  ArrowUpRight,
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
import { AdminAccount, AdminRoute, SuspensionAppealStatus } from '../../types';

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

const SECTION_META: Record<AdminRoute, { label: string; subtitle: string }> = {
  overview: {
    label: 'Platform overview',
    subtitle: 'Marketplace volume, verification queue, and safety summary',
  },
  providers: {
    label: 'Companions',
    subtitle: 'Review companion applications, verification, and featured placement',
  },
  users: {
    label: 'Clients',
    subtitle: 'Manage registered member accounts and moderation state',
  },
  bookings: {
    label: 'Bookings',
    subtitle: 'Inspect active reservations, schedules, and cancellations',
  },
  revenue: {
    label: 'Revenue & escrow',
    subtitle: 'Monitor escrow holds, platform fees, and manual fund releases',
  },
  reports: {
    label: 'Reports & disputes',
    subtitle: 'Review safety reports and inspect flagged chat transcripts',
  },
  appeals: {
    label: 'Suspension appeals',
    subtitle: 'Respond to account suspension reviews from members',
  },
  admins: {
    label: 'Administrators',
    subtitle: 'Control which Cherry accounts hold console access',
  },
};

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

  const [providerFilter, setProviderFilter] = useState<'all' | 'pending' | 'verified' | 'suspended'>('all');
  const [providerSearch, setProviderSearch] = useState('');
  const [clientFilter, setClientFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [clientSearch, setClientSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [escrowFilter, setEscrowFilter] = useState<'all' | 'held_in_escrow' | 'released' | 'requested'>('all');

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
            error: 'Conversation no longer exists.',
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
    const openAppeals = suspensionAppeals.filter(
      (a) => a.status === 'submitted' || a.status === 'reviewing'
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
      openAppeals,
    };
  }, [clientsList, providers, bookings, paymentRequests, reports, suspensionAppeals]);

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

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (!q) return true;
      return (
        b.referenceCode.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.providerName.toLowerCase().includes(q)
      );
    });
  }, [bookings, bookingStatusFilter, bookingSearch]);

  const filteredPayments = useMemo(() => {
    if (escrowFilter === 'all') return paymentRequests;
    return paymentRequests.filter((pr) => pr.status === escrowFilter);
  }, [paymentRequests, escrowFilter]);

  const section = SECTION_META[adminRoute] || SECTION_META.overview;

  const quickTabs: Array<{ id: AdminRoute; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'providers', label: 'Companions', count: metrics.pendingVerifications },
    { id: 'users', label: 'Clients' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'revenue', label: 'Revenue' },
    { id: 'reports', label: 'Reports', count: metrics.openReports },
    { id: 'appeals', label: 'Appeals', count: metrics.openAppeals },
    { id: 'admins', label: 'Admins' },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header & Segmented Navigation */}
      <header className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#8D8187]">
              Admin Console <span aria-hidden="true">/</span>{' '}
              <span className="text-[#C13F69]">{section.label}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#351923] mt-1 tracking-tight">
              {section.label}
            </h1>
            <p className="text-sm text-[#75686F] mt-1">{section.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {adminRoute !== 'providers' && metrics.pendingVerifications > 0 && (
              <button
                type="button"
                onClick={() => navigateAdmin('providers')}
                className="h-9 px-3.5 rounded-lg bg-[#C13F69] hover:bg-[#9F3154] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Review {metrics.pendingVerifications} pending</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
            {adminRoute !== 'revenue' && (
              <button
                type="button"
                onClick={() => navigateAdmin('revenue')}
                className="h-9 px-3.5 rounded-lg border border-[#E6DCE0] bg-white hover:border-[#C13F69] text-xs font-semibold text-[#351923] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Coins className="w-3.5 h-3.5 text-[#C13F69]" />
                <span>Escrow ledger</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean segmented route switcher */}
        <nav
          aria-label="Admin sections"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#ECE4E7] bg-white/90 p-1 shadow-[0_2px_10px_rgba(53,25,35,0.03)]"
        >
          {quickTabs.map((tab) => {
            const active = adminRoute === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateAdmin(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#351923] text-white'
                    : 'text-[#6B5F66] hover:text-[#351923] hover:bg-[#FAF6F8]'
                }`}
              >
                <span>{tab.label}</span>
                {Boolean(tab.count && tab.count > 0) && (
                  <span
                    className={`px-1.5 py-0.2 rounded-md text-[10px] font-semibold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F7E9ED] text-[#9F3154]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* OVERVIEW TAB */}
      {adminRoute === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => navigateAdmin('revenue')}
              className="text-left bg-white border border-[#EEE6E9] hover:border-[#C13F69] rounded-2xl p-5 transition-colors"
            >
              <p className="text-xs font-medium text-[#75686F]">Gross volume ({currency})</p>
              <p className="font-mono text-2xl font-semibold text-[#351923] tabular-nums mt-2">
                {formatCurrency(metrics.grossVolumeKes, currency)}
              </p>
              <p className="text-xs text-[#8D8187] mt-1 tabular-nums">
                {formatCurrency(metrics.feeRevenueKes, currency)} platform fees
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigateAdmin('bookings')}
              className="text-left bg-white border border-[#EEE6E9] hover:border-[#C13F69] rounded-2xl p-5 transition-colors"
            >
              <p className="text-xs font-medium text-[#75686F]">Bookings</p>
              <p className="font-mono text-2xl font-semibold text-[#351923] tabular-nums mt-2">
                {metrics.totalBookings}
              </p>
              <p className="text-xs text-[#8D8187] mt-1 tabular-nums">
                {metrics.activeBookings} active right now
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigateAdmin('providers')}
              className="text-left bg-white border border-[#EEE6E9] hover:border-[#C13F69] rounded-2xl p-5 transition-colors"
            >
              <p className="text-xs font-medium text-[#75686F]">Companions</p>
              <p
                className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${
                  metrics.pendingVerifications > 0 ? 'text-[#C13F69]' : 'text-[#351923]'
                }`}
              >
                {metrics.totalProviders}
              </p>
              <p className="text-xs text-[#8D8187] mt-1 tabular-nums">
                {metrics.pendingVerifications} pending verification
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigateAdmin('users')}
              className="text-left bg-white border border-[#EEE6E9] hover:border-[#C13F69] rounded-2xl p-5 transition-colors"
            >
              <p className="text-xs font-medium text-[#75686F]">Clients &amp; safety</p>
              <p className="font-mono text-2xl font-semibold text-[#351923] tabular-nums mt-2">
                {metrics.totalClients}
              </p>
              <p className="text-xs text-[#8D8187] mt-1 tabular-nums">
                {metrics.openReports} open reports · {metrics.openAppeals} appeals
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-[#EEE6E9] rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#351923]">
                    Marketplace volume ({currency})
                  </h2>
                  <p className="text-xs text-[#75686F] mt-0.5">
                    Gross booking &amp; escrow volume vs. platform fees over the last 6 months
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#6B5F66]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#351923]" />
                    Gross
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#C13F69]" />
                    Fees
                  </span>
                </div>
              </div>

              {revenueChartSeries.every((row) => row.gross === 0 && row.fee === 0) ? (
                <div className="h-[260px] w-full flex items-center justify-center rounded-xl border border-dashed border-[#E6DCE0] bg-[#FAF7F8] text-sm text-[#75686F]">
                  No completed or active booking/escrow transactions recorded in the last 6 months.
                </div>
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChartSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1EAED" vertical={false} />
                      <XAxis dataKey="month" tick={{ fill: '#75686F', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fill: '#75686F', fontSize: 11 }}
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
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid #EEE6E9',
                          boxShadow: '0 8px 24px rgba(53,25,35,0.08)',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="gross" fill="#351923" radius={[6, 6, 0, 0]} maxBarSize={30} />
                      <Bar dataKey="fee" fill="#C13F69" radius={[6, 6, 0, 0]} maxBarSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white border border-[#EEE6E9] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#351923]">
                  Category supply mix
                </h2>
                <p className="text-xs text-[#75686F] mt-0.5">Active companion offerings by occasion</p>
              </div>
              {categoryBreakdown.length === 0 ? (
                <div className="h-[220px] w-full flex items-center justify-center rounded-xl border border-dashed border-[#E6DCE0] bg-[#FAF7F8] text-sm text-[#75686F] text-center px-4">
                  No active companion category offerings published yet.
                </div>
              ) : (
                <>
                  <div className="h-[180px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryBreakdown}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={2}
                        >
                          {categoryBreakdown.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #EEE6E9', fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-2 text-xs pt-1 border-t border-[#F1EAED]">
                    {categoryBreakdown.map((item, i) => (
                      <li key={item.name} className="flex items-center justify-between text-[#4A3B42]">
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                          />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#351923] font-semibold">
                          {item.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#EEE6E9] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#351923]">
                  Pending verifications ({metrics.pendingVerifications})
                </h2>
                <button
                  type="button"
                  onClick={() => navigateAdmin('providers')}
                  className="text-xs font-semibold text-[#C13F69] hover:text-[#9F3154]"
                >
                  Manage all
                </button>
              </div>
              {providers.filter((p) => p.verificationStatus === 'pending').length === 0 ? (
                <p className="text-sm text-[#75686F]">All companion applications have been reviewed.</p>
              ) : (
                <div className="divide-y divide-[#F1EAED]">
                  {providers
                    .filter((p) => p.verificationStatus === 'pending')
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <SafeImage
                            src={getPrimaryPhoto(p)}
                            alt={p.displayName}
                            fallbackName={p.displayName}
                            className="w-10 h-10 rounded-full shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#351923] truncate">
                              {p.displayName}, {p.age}
                            </p>
                            <p className="text-xs text-[#75686F] truncate">
                              {p.neighborhood} · Joined {p.joinedDate}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={verificationBusyId === p.id}
                            onClick={async () => {
                              setVerificationBusyId(p.id);
                              try {
                                await adminSetProviderVerification(p.id, 'verified');
                              } finally {
                                setVerificationBusyId(null);
                              }
                            }}
                            className="h-8 px-3 rounded-lg bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-60 whitespace-nowrap"
                          >
                            {verificationBusyId === p.id ? 'Saving…' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            disabled={verificationBusyId === p.id}
                            onClick={async () => {
                              setVerificationBusyId(p.id);
                              try {
                                await adminSetProviderVerification(p.id, 'rejected');
                              } finally {
                                setVerificationBusyId(null);
                              }
                            }}
                            className="h-8 px-3 rounded-lg border border-[#E6DCE0] text-xs font-semibold text-[#9F3154] hover:bg-[#F7E9ED] disabled:opacity-60"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#EEE6E9] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#351923]">
                  Open safety reports ({metrics.openReports})
                </h2>
                <button
                  type="button"
                  onClick={() => navigateAdmin('reports')}
                  className="text-xs font-semibold text-[#C13F69] hover:text-[#9F3154]"
                >
                  Review queue
                </button>
              </div>
              {reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length === 0 ? (
                <p className="text-sm text-[#75686F]">No open reports or disputes.</p>
              ) : (
                <div className="divide-y divide-[#F1EAED]">
                  {reports
                    .filter((r) => r.status === 'open' || r.status === 'reviewing')
                    .slice(0, 4)
                    .map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => navigateAdmin('reports')}
                        className="w-full text-left py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 hover:opacity-80 transition-opacity"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#351923] truncate">
                            {r.targetName} — {r.reason}
                          </p>
                          <p className="text-xs text-[#75686F] mt-0.5 line-clamp-1">{r.details}</p>
                        </div>
                        <span className="text-xs font-semibold text-amber-700 capitalize shrink-0">
                          {r.status}
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PROVIDERS MANAGEMENT TAB */}
      {adminRoute === 'providers' && (
        <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#8D8187] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={providerSearch}
                onChange={(e) => setProviderSearch(e.target.value)}
                placeholder="Search companions or neighborhoods…"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E6DCE0] bg-[#FAF9FA] text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9] self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: `All (${providers.length})` },
                  { id: 'pending', label: `Pending (${metrics.pendingVerifications})` },
                  { id: 'verified', label: 'Verified' },
                  { id: 'suspended', label: 'Suspended' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProviderFilter(tab.id)}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    providerFilter === tab.id
                      ? 'bg-white text-[#351923] shadow-xs'
                      : 'text-[#75686F] hover:text-[#351923]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEE6E9] bg-[#FAF7F8] text-xs text-[#75686F]">
                  <th className="py-3 px-5 font-medium">Companion</th>
                  <th className="py-3 px-4 font-medium">Area</th>
                  <th className="py-3 px-4 font-medium text-right">Rate</th>
                  <th className="py-3 px-4 font-medium text-right">Rating</th>
                  <th className="py-3 px-4 font-medium">Verification</th>
                  <th className="py-3 px-4 font-medium">Account</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAED] text-sm">
                {filteredProviders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-[#75686F]">
                      No companions match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredProviders.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF7F8]/80">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <SafeImage
                            src={getPrimaryPhoto(p)}
                            alt={p.displayName}
                            fallbackName={p.displayName}
                            className="w-10 h-10 rounded-full shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#351923] inline-flex items-center gap-1.5">
                              <span>{p.displayName}</span>
                              {p.verificationStatus === 'verified' && (
                                <BadgeCheck className="h-4 w-4 text-[#1D9BF0] shrink-0" aria-label="Verified companion" />
                              )}
                            </p>
                            <p className="text-xs text-[#75686F] truncate max-w-[240px]">
                              {p.headline || p.city}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4A3B42] whitespace-nowrap">
                        {p.neighborhood}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap text-[#351923]">
                        {formatCurrency(p.startingPriceKes, currency)}/hr
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap text-[#4A3B42]">
                        {p.rating.toFixed(2)} ({p.reviewCount})
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold capitalize whitespace-nowrap">
                        <span
                          className={
                            p.verificationStatus === 'verified'
                              ? 'text-[#047857]'
                              : p.verificationStatus === 'pending'
                              ? 'text-[#B45309]'
                              : 'text-[#9F3154]'
                          }
                        >
                          {p.verificationStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold capitalize whitespace-nowrap">
                        <span className={p.accountStatus === 'active' ? 'text-[#351923]' : 'text-[#9F3154]'}>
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
                                try {
                                  await adminSetProviderVerification(p.id, 'verified');
                                } finally {
                                  setVerificationBusyId(null);
                                }
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {verificationBusyId === p.id ? 'Saving…' : 'Approve'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void adminToggleProviderFeatured(p.id)}
                              className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                                p.isFeatured
                                  ? 'border-[#C13F69] bg-[#F7E9ED] text-[#9F3154]'
                                  : 'border-[#E6DCE0] text-[#6B5F66] hover:text-[#351923]'
                              }`}
                            >
                              <Star className={`w-3 h-3 ${p.isFeatured ? 'fill-[#C13F69] text-[#C13F69]' : ''}`} />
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
                            className="h-8 px-2.5 rounded-lg border border-[#E6DCE0] hover:border-[#9F3154] text-xs font-medium text-[#6B5F66] hover:text-[#9F3154]"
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
        <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#8D8187] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Search members by name, email, or area…"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E6DCE0] bg-[#FAF9FA] text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9] self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: `All (${clientsList.length})` },
                  { id: 'active', label: 'Active' },
                  { id: 'suspended', label: 'Suspended' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setClientFilter(tab.id)}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    clientFilter === tab.id
                      ? 'bg-white text-[#351923] shadow-xs'
                      : 'text-[#75686F] hover:text-[#351923]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEE6E9] bg-[#FAF7F8] text-xs text-[#75686F]">
                  <th className="py-3 px-5 font-medium">Client</th>
                  <th className="py-3 px-4 font-medium">Area</th>
                  <th className="py-3 px-4 font-medium">Joined</th>
                  <th className="py-3 px-4 font-medium text-right">Bookings</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAED] text-sm">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-[#75686F]">
                      No registered client accounts match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((c) => {
                    const bkCount = bookings.filter((b) => b.clientId === c.id).length;
                    return (
                      <tr key={c.id} className="hover:bg-[#FAF7F8]/80">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-[#351923] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                              {c.initials}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#351923] truncate">{c.displayName}</p>
                              <p className="text-xs text-[#75686F] truncate">{c.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#4A3B42] whitespace-nowrap">{c.neighborhood}</td>
                        <td className="py-3.5 px-4 text-xs text-[#75686F] whitespace-nowrap">{c.memberSince}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                          {bkCount}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold capitalize whitespace-nowrap">
                          <span className={c.accountStatus === 'active' ? 'text-[#047857]' : 'text-[#9F3154]'}>
                            {c.accountStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              void adminSetAccountStatus(
                                'client',
                                c.id,
                                c.accountStatus === 'active' ? 'suspended' : 'active'
                              )
                            }
                            className="h-8 px-2.5 rounded-lg border border-[#E6DCE0] hover:border-[#9F3154] text-xs font-medium text-[#6B5F66] hover:text-[#9F3154]"
                          >
                            {c.accountStatus === 'active' ? 'Suspend' : 'Reinstate'}
                          </button>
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
        <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#8D8187] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search reference code, client, or companion…"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E6DCE0] bg-[#FAF9FA] text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9]">
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'confirmed', label: 'Confirmed' },
                { id: 'in_progress', label: 'In progress' },
                { id: 'completed', label: 'Completed' },
                { id: 'cancelled', label: 'Cancelled' },
                { id: 'rejected', label: 'Declined' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setBookingStatusFilter(st.id)}
                  className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    bookingStatusFilter === st.id
                      ? 'bg-white text-[#351923] shadow-xs'
                      : 'text-[#75686F] hover:text-[#351923]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EEE6E9] bg-[#FAF7F8] text-xs text-[#75686F]">
                  <th className="py-3 px-5 font-medium">Reference</th>
                  <th className="py-3 px-4 font-medium">Client</th>
                  <th className="py-3 px-4 font-medium">Companion</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium text-right">Total ({currency})</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAED] text-sm">
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm text-[#75686F]">
                      No bookings match this filter yet.
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((bk) => (
                    <tr key={bk.id} className="hover:bg-[#FAF7F8]/80">
                      <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap text-[#351923]">
                        {bk.referenceCode}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#351923] whitespace-nowrap">
                        {bk.clientName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#4A3B42] whitespace-nowrap">
                        {bk.providerName}
                        {providers.some((provider) => provider.id === bk.providerId && provider.verificationStatus === 'verified') && (
                          <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#75686F] tabular-nums whitespace-nowrap">
                        {formatDate(bk.date)} · {bk.durationHours}h
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-[#351923]">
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
                            className="h-8 px-2.5 rounded-lg text-xs text-[#9F3154] hover:bg-[#F7E9ED] font-medium"
                          >
                            Cancel booking
                          </button>
                        ) : (
                          <span className="text-xs text-[#9B8D94]">—</span>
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
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: `Gross volume (${currency})`, value: formatCurrency(revenueMetrics.grossVolumeKes, currency) },
              { label: `Platform fees (${currency})`, value: formatCurrency(revenueMetrics.platformFeeKes, currency), accent: true },
              { label: `Held in escrow (${currency})`, value: formatCurrency(revenueMetrics.heldInEscrowKes, currency) },
              { label: `Released payouts (${currency})`, value: formatCurrency(revenueMetrics.releasedKes, currency) },
            ].map((card) => (
              <div key={card.label} className="bg-white border border-[#EEE6E9] rounded-2xl p-5">
                <p className="text-xs font-medium text-[#75686F] truncate">{card.label}</p>
                <p className={`font-mono text-xl sm:text-2xl font-semibold tabular-nums mt-2 ${card.accent ? 'text-[#C13F69]' : 'text-[#351923]'}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#351923]">
                  Escrow payment ledger ({filteredPayments.length})
                </h2>
                <p className="text-xs text-[#75686F] mt-0.5">
                  Track escrow holds and release funds when a client cannot confirm.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9] self-start sm:self-auto">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'held_in_escrow', label: 'Held' },
                    { id: 'released', label: 'Released' },
                    { id: 'requested', label: 'Requested' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEscrowFilter(tab.id)}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      escrowFilter === tab.id
                        ? 'bg-white text-[#351923] shadow-xs'
                        : 'text-[#75686F] hover:text-[#351923]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EEE6E9] bg-[#FAF7F8] text-xs text-[#75686F]">
                    <th className="py-3 px-5 font-medium">Description</th>
                    <th className="py-3 px-4 font-medium">Client</th>
                    <th className="py-3 px-4 font-medium">Companion</th>
                    <th className="py-3 px-4 font-medium text-right">Amount ({currency})</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EAED] text-sm">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-[#75686F]">
                        No payment requests match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((pr) => {
                      const isHeld = pr.status === 'held_in_escrow';
                      const isReleased = pr.status === 'released';
                      return (
                        <tr key={pr.id} className="hover:bg-[#FAF7F8]/80">
                          <td className="py-3.5 px-5 font-medium text-[#351923]">
                            {pr.description}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#4A3B42] whitespace-nowrap">
                            {pr.clientName}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#4A3B42] whitespace-nowrap">
                            {pr.providerName}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                            {formatCurrency(pr.amountKes, currency)}
                            <span className="block text-[10px] text-[#75686F] font-normal">
                              Fee: {formatCurrency(pr.platformFeeKes, currency)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                            <span
                              className={
                                isReleased
                                  ? 'text-[#047857]'
                                  : isHeld
                                  ? 'text-[#B45309]'
                                  : 'text-[#6B5F66] capitalize'
                              }
                            >
                              {isReleased ? 'Paid & Released' : isHeld ? 'Held in Escrow' : pr.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {isHeld ? (
                              <button
                                type="button"
                                onClick={() => void releaseEscrowPayment(pr.id)}
                                className="h-8 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> Release funds
                              </button>
                            ) : (
                              <span className="text-xs text-[#9B8D94]">—</span>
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
            <div className="bg-white border border-[#EEE6E9] rounded-2xl p-12 text-center">
              <p className="text-sm text-[#75686F]">No reports or disputes logged.</p>
            </div>
          ) : (
            reports.map((rpt) => {
              const isOpen = rpt.status === 'open' || rpt.status === 'reviewing';
              const inspected = inspectedChats[rpt.id];
              return (
                <article
                  key={rpt.id}
                  className="bg-white border border-[#EEE6E9] rounded-2xl p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <ShieldAlert
                        className={`w-5 h-5 mt-0.5 shrink-0 ${
                          isOpen ? 'text-[#C13F69]' : 'text-[#8D8187]'
                        }`}
                      />
                      <div>
                        <p className="text-xs text-[#75686F] tabular-nums">
                          <span
                            className={`font-semibold capitalize ${
                              rpt.status === 'resolved'
                                ? 'text-[#047857]'
                                : rpt.status === 'dismissed'
                                ? 'text-[#75686F]'
                                : 'text-[#C13F69]'
                            }`}
                          >
                            {rpt.status}
                          </span>
                          {' · '}
                          {rpt.targetType} · Submitted by {rpt.reporterName} ({rpt.reporterRole}) ·{' '}
                          {formatRelativeTime(rpt.createdAt)}
                        </p>
                        <h3 className="text-base font-semibold text-[#351923] mt-0.5">
                          {rpt.targetName} — {rpt.reason}
                        </h3>
                        <p className="text-sm text-[#4A3B42] mt-1 leading-relaxed">{rpt.details}</p>
                        {rpt.resolutionNote && (
                          <p className="text-xs text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2 mt-2">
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
                          className="h-8 px-3 rounded-lg border border-[#E6DCE0] hover:border-[#C13F69] text-xs font-medium text-[#351923] inline-flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#C13F69]" />
                          Inspect chat
                          {inspected?.open ? (
                            <ChevronUp className="w-3.5 h-3.5 text-[#75686F]" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-[#75686F]" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void adminDeleteReport(rpt.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6DCE0] hover:border-[#9F3154] hover:bg-[#F7E9ED] text-xs font-medium text-[#75686F] hover:text-[#9F3154] inline-flex items-center gap-1"
                        title="Delete report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {inspected?.open && (
                    <div className="rounded-xl border border-[#EEE6E9] bg-[#FAF9FA] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-[#75686F]">
                        <span className="font-semibold text-[#351923]">
                          Chat transcript
                          {inspected.participants ? ` · ${inspected.participants}` : ''}
                        </span>
                        <span className="font-mono text-[11px]">{rpt.targetId}</span>
                      </div>
                      {inspected.loading ? (
                        <p className="text-xs text-[#75686F]">Loading messages…</p>
                      ) : inspected.error ? (
                        <p className="text-xs text-[#9F3154]">{inspected.error}</p>
                      ) : inspected.messages.length === 0 ? (
                        <p className="text-xs text-[#75686F]">No messages found in this conversation.</p>
                      ) : (
                        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                          {inspected.messages.map((msg) => (
                            <div
                              key={msg.id}
                              className="rounded-lg bg-white border border-[#EEE6E9] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[#75686F]">
                                <span className="font-semibold text-[#351923]">
                                  {msg.senderLabel}{' '}
                                  <span className="font-normal capitalize">({msg.senderRole})</span>
                                </span>
                                <span className="tabular-nums">{formatRelativeTime(msg.timestamp)}</span>
                              </div>
                              <p className="text-[#4A3B42] mt-1 whitespace-pre-wrap break-words">
                                {msg.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {isOpen && (
                    <div className="pt-3 border-t border-[#F1EAED] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={resolutionDrafts[rpt.id] ?? ''}
                        onChange={(e) =>
                          setResolutionDrafts((prev) => ({ ...prev, [rpt.id]: e.target.value }))
                        }
                        placeholder="Add internal resolution note..."
                        className="flex-1 h-9 px-3 rounded-lg border border-[#E6DCE0] text-xs focus:border-[#C13F69] focus:outline-none"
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
                          className="h-9 px-3.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1"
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
                          className="h-9 px-3 rounded-lg border border-[#E6DCE0] text-xs font-medium text-[#6B5F66] inline-flex items-center gap-1"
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

      {/* SUSPENSION APPEALS TAB */}
      {adminRoute === 'appeals' && (
        <section className="space-y-4">
          {suspensionAppeals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6DCE0] bg-white p-12 text-center">
              <Mail className="mx-auto h-8 w-8 text-[#C13F69]/60" />
              <p className="mt-3 text-sm font-medium text-[#75686F]">No appeals have been submitted.</p>
            </div>
          ) : (
            suspensionAppeals.map((appeal) => {
              const draft = appealDrafts[appeal.id] ?? { status: appeal.status, response: appeal.adminResponse };
              return (
                <article
                  key={appeal.id}
                  className="rounded-2xl border border-[#EEE6E9] bg-white p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-[#351923]">{appeal.displayName}</h3>
                      <p className="mt-1 text-xs text-[#75686F]">
                        <span className="capitalize font-medium text-[#9F3154]">{appeal.role}</span>
                        {' · '}
                        <span className="capitalize font-medium">{appeal.status}</span>
                        {' · '}
                        {appeal.email}
                        {appeal.contactInfo ? ` · Alternate contact: ${appeal.contactInfo}` : ''}
                        {' · '}
                        {formatRelativeTime(appeal.createdAt)}
                      </p>
                    </div>
                    <select
                      value={draft.status}
                      onChange={(event) =>
                        setAppealDrafts((prev) => ({
                          ...prev,
                          [appeal.id]: { ...draft, status: event.target.value as SuspensionAppealStatus },
                        }))
                      }
                      aria-label={`Appeal status for ${appeal.displayName}`}
                      className="h-9 rounded-lg border border-[#E6DCE0] bg-white px-3 text-xs font-medium text-[#351923]"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                  </div>
                  <div className="rounded-xl bg-[#FAF9FA] border border-[#F1EAED] px-4 py-3 text-sm leading-relaxed text-[#4A3B42] whitespace-pre-wrap">
                    {appeal.message}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <textarea
                      value={draft.response}
                      onChange={(event) =>
                        setAppealDrafts((prev) => ({
                          ...prev,
                          [appeal.id]: { ...draft, response: event.target.value },
                        }))
                      }
                      placeholder="Optional response to the member…"
                      maxLength={2000}
                      rows={2}
                      className="min-h-[72px] flex-1 rounded-xl border border-[#E6DCE0] bg-white px-3 py-2.5 text-sm text-[#351923] placeholder:text-[#A3949A]"
                    />
                    <button
                      type="button"
                      onClick={() => void adminUpdateSuspensionAppeal(appeal.id, draft.status, draft.response)}
                      className="h-10 self-end rounded-lg bg-[#C13F69] hover:bg-[#9F3154] px-4 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Save review
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* ADMINISTRATORS ACCESS TAB */}
      {adminRoute === 'admins' && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
          <section className="rounded-2xl border border-[#EEE6E9] bg-white p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#351923]">Current administrators</h2>
              <p className="mt-1 text-xs text-[#75686F]">
                Accounts listed below can access the moderation and escrow console.
              </p>
            </div>
            {adminsLoading ? (
              <p className="py-5 text-sm text-[#75686F]">Loading administrator accounts…</p>
            ) : adminAccounts.length === 0 ? (
              <p className="py-5 text-sm text-[#75686F]">No administrator accounts were returned.</p>
            ) : (
              <ul className="divide-y divide-[#F1EAED]">
                {adminAccounts.map((account) => (
                  <li key={account.userId} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0 truncate text-sm font-medium text-[#351923]">{account.email}</span>
                    <span className="shrink-0 text-xs font-semibold capitalize text-[#C13F69]">{account.role}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[#EEE6E9] bg-white p-6">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7E9ED] text-[#C13F69]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="font-display text-lg font-semibold text-[#351923]">Add an administrator</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#75686F]">
              Enter the email address on their existing Cherry account. Admin access activates on their next sign-in.
            </p>
            <form onSubmit={(event) => void handleAddAdmin(event)} className="mt-5 space-y-3">
              <label htmlFor="new-admin-email" className="block text-xs font-semibold text-[#4A3B42]">
                Cherry account email
              </label>
              <input
                id="new-admin-email"
                type="email"
                required
                value={adminEmail}
                onChange={(event) => setAdminEmail(event.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                className="h-10 w-full rounded-lg border border-[#E6DCE0] px-3.5 text-sm outline-none transition focus:border-[#C13F69]"
              />
              <button
                type="submit"
                disabled={adminSaving}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#351923] hover:bg-[#25131F] px-4 text-sm font-semibold text-white transition disabled:cursor-wait disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {adminSaving ? 'Adding…' : 'Grant admin access'}
              </button>
            </form>
            <p className="mt-3 text-[11px] leading-relaxed text-[#8D8187]">
              Only existing administrators can grant console access. New signups default to standard client or companion accounts.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
