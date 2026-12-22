import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Coins,
  FileText,
  History,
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
import {
  AdminAccount,
  AdminRoute,
  SafetyReport,
  SuspensionAppealStatus,
} from '../../types';

const PIE_COLORS = ['#C13F69', '#351923', '#9F3154', '#E6A4B8', '#8D8187'];
const PAGE_SIZE = 10;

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

interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  onConfirm: () => Promise<void> | void;
}

const REPORT_STATUS_META: Record<
  SafetyReport['status'],
  { label: string; textClass: string; bgClass: string }
> = {
  open: {
    label: 'Pending',
    textClass: 'text-[#B45309]',
    bgClass: 'bg-[#FFFBEB] border-[#FDE68A]',
  },
  reviewing: {
    label: 'Under Review',
    textClass: 'text-[#1D4ED8]',
    bgClass: 'bg-[#EFF6FF] border-[#BFDBFE]',
  },
  resolved: {
    label: 'Resolved',
    textClass: 'text-[#047857]',
    bgClass: 'bg-[#ECFDF5] border-[#A7F3D0]',
  },
  dismissed: {
    label: 'Dismissed',
    textClass: 'text-[#6B5F66]',
    bgClass: 'bg-[#F6F2F4] border-[#E4D9DE]',
  },
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  provider_verification_updated: 'Verification updated',
  provider_featured_toggled: 'Featured placement updated',
  account_status_updated: 'Account status updated',
  report_status_updated: 'Report status updated',
  report_deleted: 'Report deleted',
  appeal_status_updated: 'Appeal reviewed',
};

const SECTION_META: Record<AdminRoute, { label: string; subtitle: string }> = {
  overview: {
    label: 'Platform overview',
    subtitle: 'Live marketplace volume, moderation queue, and recent admin activity',
  },
  providers: {
    label: 'Companions',
    subtitle: 'Review companion applications, verification, and featured placement',
  },
  users: {
    label: 'Clients',
    subtitle: 'Manage registered member accounts and moderation status',
  },
  bookings: {
    label: 'Bookings',
    subtitle: 'Inspect active reservations, schedules, and cancellations',
  },
  revenue: {
    label: 'Revenue & escrow',
    subtitle: 'Monitor escrow holds, platform fees, and authorized fund releases',
  },
  reports: {
    label: 'Reports & moderation',
    subtitle: 'Investigate user reports, review chat transcripts, and track actions',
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

function PaginationFooter({
  page,
  totalPages,
  totalItems,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}) {
  if (totalItems === 0) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(totalItems, page * PAGE_SIZE);
  return (
    <div className="px-5 py-3 border-t border-[#EEE6E9] flex items-center justify-between gap-3 text-xs text-[#75686F] bg-[#FCFAFB]">
      <span className="tabular-nums">
        Showing <strong className="text-[#351923] font-semibold">{start}–{end}</strong> of{' '}
        <strong className="text-[#351923] font-semibold">{totalItems}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="h-8 px-2.5 rounded-lg border border-[#E6DCE0] bg-white hover:border-[#C13F69] text-[#351923] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>
        <span className="px-2 tabular-nums font-medium text-[#351923]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="h-8 px-2.5 rounded-lg border border-[#E6DCE0] bg-white hover:border-[#C13F69] text-[#351923] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const {
    allUsers,
    providers,
    bookings,
    paymentRequests,
    reports,
    adminAuditLogs,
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

  // Table filter, search, sort & pagination states
  const [providerFilter, setProviderFilter] = useState<'all' | 'pending' | 'verified' | 'suspended'>('all');
  const [providerSearch, setProviderSearch] = useState('');
  const [providerSort, setProviderSort] = useState<'name' | 'rate_desc' | 'rating_desc' | 'newest'>('newest');
  const [providerPage, setProviderPage] = useState(1);

  const [clientFilter, setClientFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [clientSearch, setClientSearch] = useState('');
  const [clientSort, setClientSort] = useState<'name' | 'bookings_desc' | 'joined_desc'>('joined_desc');
  const [clientPage, setClientPage] = useState(1);

  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingSort, setBookingSort] = useState<'newest' | 'amount_desc' | 'date_asc'>('newest');
  const [bookingPage, setBookingPage] = useState(1);

  const [escrowFilter, setEscrowFilter] = useState<'all' | 'held_in_escrow' | 'released' | 'requested'>('all');
  const [escrowPage, setEscrowPage] = useState(1);

  const [reportFilter, setReportFilter] = useState<'all' | SafetyReport['status']>('all');
  const [reportSearch, setReportSearch] = useState('');
  const [reportSort, setReportSort] = useState<'newest' | 'oldest' | 'status'>('newest');
  const [reportPage, setReportPage] = useState(1);
  const [reportStatusDrafts, setReportStatusDrafts] = useState<Record<string, SafetyReport['status']>>({});
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [savingReportId, setSavingReportId] = useState<string | null>(null);

  const [verificationBusyId, setVerificationBusyId] = useState<string | null>(null);
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([]);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [appealDrafts, setAppealDrafts] = useState<Record<string, { status: SuspensionAppealStatus; response: string }>>({});
  const [inspectedChats, setInspectedChats] = useState<Record<string, InspectedChatState>>({});
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Reset pagination when filters change
  useEffect(() => setProviderPage(1), [providerFilter, providerSearch, providerSort]);
  useEffect(() => setClientPage(1), [clientFilter, clientSearch, clientSort]);
  useEffect(() => setBookingPage(1), [bookingStatusFilter, bookingSearch, bookingSort]);
  useEffect(() => setEscrowPage(1), [escrowFilter]);
  useEffect(() => setReportPage(1), [reportFilter, reportSearch, reportSort]);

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

  const handleConfirmExecute = async () => {
    if (!confirmDialog || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmDialog.onConfirm();
      setConfirmDialog(null);
    } finally {
      setConfirmBusy(false);
    }
  };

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

  const bookingsByClient = useMemo(() => {
    const map = new Map<string, number>();
    bookings.forEach((b) => map.set(b.clientId, (map.get(b.clientId) ?? 0) + 1));
    return map;
  }, [bookings]);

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
    const pendingReports = reports.filter((r) => r.status === 'open').length;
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
      pendingReports,
      openAppeals,
    };
  }, [clientsList, providers, bookings, paymentRequests, reports, suspensionAppeals]);

  const reportCounts = useMemo(
    () => ({
      all: reports.length,
      open: reports.filter((r) => r.status === 'open').length,
      reviewing: reports.filter((r) => r.status === 'reviewing').length,
      resolved: reports.filter((r) => r.status === 'resolved').length,
      dismissed: reports.filter((r) => r.status === 'dismissed').length,
    }),
    [reports]
  );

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
    const list = providers.filter((p) => {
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
    return [...list].sort((a, b) => {
      if (providerSort === 'name') return a.displayName.localeCompare(b.displayName);
      if (providerSort === 'rate_desc') return b.startingPriceKes - a.startingPriceKes;
      if (providerSort === 'rating_desc') return b.rating - a.rating;
      return (b.joinedDate || '').localeCompare(a.joinedDate || '');
    });
  }, [providers, providerFilter, providerSearch, providerSort]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const list = clientsList.filter((c) => {
      if (clientFilter === 'active' && c.accountStatus !== 'active') return false;
      if (clientFilter === 'suspended' && c.accountStatus !== 'suspended') return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.neighborhood.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (clientSort === 'name') return a.displayName.localeCompare(b.displayName);
      if (clientSort === 'bookings_desc') {
        return (bookingsByClient.get(b.id) ?? 0) - (bookingsByClient.get(a.id) ?? 0);
      }
      return (b.memberSince || '').localeCompare(a.memberSince || '');
    });
  }, [clientsList, clientFilter, clientSearch, clientSort, bookingsByClient]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (!q) return true;
      return (
        b.referenceCode.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.providerName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (bookingSort === 'amount_desc') return b.totalAmountKes - a.totalAmountKes;
      if (bookingSort === 'date_asc') return a.date.localeCompare(b.date);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [bookings, bookingStatusFilter, bookingSearch, bookingSort]);

  const filteredPayments = useMemo(() => {
    if (escrowFilter === 'all') return paymentRequests;
    return paymentRequests.filter((pr) => pr.status === escrowFilter);
  }, [paymentRequests, escrowFilter]);

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    const statusOrder: Record<SafetyReport['status'], number> = {
      open: 0,
      reviewing: 1,
      resolved: 2,
      dismissed: 3,
    };
    const list = reports.filter((r) => {
      if (reportFilter !== 'all' && r.status !== reportFilter) return false;
      if (!q) return true;
      return (
        r.targetName.toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (r.details || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (reportSort === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (reportSort === 'status') return statusOrder[a.status] - statusOrder[b.status];
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [reports, reportFilter, reportSearch, reportSort]);

  const paginate = <T,>(items: T[], page: number) => {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return {
      rows: items.slice(start, start + PAGE_SIZE),
      totalPages,
      page: safePage,
      totalItems: items.length,
    };
  };

  const pagedProviders = paginate(filteredProviders, providerPage);
  const pagedClients = paginate(filteredClients, clientPage);
  const pagedBookings = paginate(filteredBookings, bookingPage);
  const pagedPayments = paginate(filteredPayments, escrowPage);
  const pagedReports = paginate(filteredReports, reportPage);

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

  const handleSaveReportStatus = async (rpt: SafetyReport) => {
    const nextStatus = reportStatusDrafts[rpt.id] ?? rpt.status;
    const note = resolutionDrafts[rpt.id] ?? rpt.resolutionNote ?? '';
    setSavingReportId(rpt.id);
    try {
      await adminUpdateReport(rpt.id, nextStatus, note);
    } finally {
      setSavingReportId(null);
    }
  };

  const totalActionItems =
    metrics.pendingVerifications + metrics.pendingReports + metrics.openAppeals;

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

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {adminRoute !== 'reports' && metrics.pendingReports > 0 && (
              <button
                type="button"
                onClick={() => navigateAdmin('reports')}
                className="h-9 px-3.5 rounded-lg bg-[#D91F55] hover:bg-[#b81746] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{metrics.pendingReports} pending reports</span>
              </button>
            )}
            {adminRoute !== 'providers' && metrics.pendingVerifications > 0 && (
              <button
                type="button"
                onClick={() => navigateAdmin('providers')}
                className="h-9 px-3.5 rounded-lg bg-[#351923] hover:bg-[#25131F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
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

        {/* Clean segmented route switcher with animated active highlight */}
        <nav
          aria-label="Admin sections"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#ECE4E7] bg-white/95 p-1 shadow-[0_2px_10px_rgba(53,25,35,0.03)]"
        >
          {quickTabs.map((tab) => {
            const active = adminRoute === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateAdmin(tab.id)}
                className={`relative h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-white' : 'text-[#6B5F66] hover:text-[#351923]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-active-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#351923]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {Boolean(tab.count && tab.count > 0) && (
                  <span
                    className={`relative z-10 px-1.5 rounded-md text-[10px] font-semibold tabular-nums ${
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

      <AnimatePresence mode="wait">
        <motion.div
          key={adminRoute}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="space-y-6"
        >
          {/* OVERVIEW TAB */}
          {adminRoute === 'overview' && (
            <div className="space-y-6">
              {totalActionItems > 0 && (
                <div className="rounded-2xl border border-[#F3D2DD] bg-[#FFF8FB] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-[#C13F69] shrink-0" />
                    <p className="text-xs sm:text-sm text-[#351923]">
                      <strong className="font-semibold tabular-nums">{totalActionItems}</strong>{' '}
                      item{totalActionItems === 1 ? '' : 's'} need attention:{' '}
                      <span className="text-[#6B5362]">
                        {metrics.pendingVerifications} verification
                        {metrics.pendingVerifications === 1 ? '' : 's'} · {metrics.pendingReports}{' '}
                        pending report{metrics.pendingReports === 1 ? '' : 's'} ·{' '}
                        {metrics.openAppeals} appeal{metrics.openAppeals === 1 ? '' : 's'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                    {metrics.pendingReports > 0 && (
                      <button
                        type="button"
                        onClick={() => navigateAdmin('reports')}
                        className="text-[#C13F69] hover:text-[#9F3154]"
                      >
                        Open reports →
                      </button>
                    )}
                    {metrics.pendingVerifications > 0 && (
                      <button
                        type="button"
                        onClick={() => navigateAdmin('providers')}
                        className="text-[#351923] hover:text-[#C13F69]"
                      >
                        Verify companions →
                      </button>
                    )}
                  </div>
                </div>
              )}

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
                  onClick={() => navigateAdmin('reports')}
                  className="text-left bg-white border border-[#EEE6E9] hover:border-[#C13F69] rounded-2xl p-5 transition-colors"
                >
                  <p className="text-xs font-medium text-[#75686F]">Clients &amp; safety</p>
                  <p className="font-mono text-2xl font-semibold text-[#351923] tabular-nums mt-2">
                    {metrics.totalClients}
                  </p>
                  <p className="text-xs text-[#8D8187] mt-1 tabular-nums">
                    {metrics.openReports} active reports · {metrics.openAppeals} appeals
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
                        .slice(0, 5)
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
                      Active safety reports ({metrics.openReports})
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
                    <p className="text-sm text-[#75686F]">No pending or under-review reports.</p>
                  ) : (
                    <div className="divide-y divide-[#F1EAED]">
                      {reports
                        .filter((r) => r.status === 'open' || r.status === 'reviewing')
                        .slice(0, 5)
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
                              <p className="text-xs text-[#75686F] mt-0.5 line-clamp-1">
                                Reported by {r.reporterName} · {formatRelativeTime(r.createdAt)}
                              </p>
                            </div>
                            <span
                              className={`text-xs font-semibold shrink-0 ${REPORT_STATUS_META[r.status].textClass}`}
                            >
                              {REPORT_STATUS_META[r.status].label}
                            </span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Administrative Activity (real immutable audit log) */}
              <div className="bg-white border border-[#EEE6E9] rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#C13F69]" />
                    <h2 className="font-display text-lg font-semibold text-[#351923]">
                      Recent administrative activity
                    </h2>
                  </div>
                  <span className="text-xs text-[#8D8187] tabular-nums">
                    {adminAuditLogs.length} logged event{adminAuditLogs.length === 1 ? '' : 's'}
                  </span>
                </div>
                {adminAuditLogs.length === 0 ? (
                  <p className="text-sm text-[#75686F]">
                    Administrative actions (verifications, suspensions, report updates, and appeals) will appear here once recorded.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1EAED]">
                    {adminAuditLogs.slice(0, 8).map((entry) => (
                      <div
                        key={entry.id}
                        className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#351923]">
                            {AUDIT_ACTION_LABELS[entry.action] || entry.action}
                          </span>
                          <span className="text-[#8D8187]"> · </span>
                          <span className="text-[#4A3B42]">{entry.details}</span>
                        </div>
                        <div className="text-[#8D8187] tabular-nums shrink-0 sm:text-right">
                          <span>{entry.adminName || 'Admin'}</span> ·{' '}
                          <span>{formatRelativeTime(entry.createdAt)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROVIDERS MANAGEMENT TAB */}
          {adminRoute === 'providers' && (
            <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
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
                  <div className="relative shrink-0">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#8D8187] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={providerSort}
                      onChange={(e) => setProviderSort(e.target.value as typeof providerSort)}
                      aria-label="Sort companions"
                      className="h-9 pl-8 pr-7 rounded-lg border border-[#E6DCE0] bg-white text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
                    >
                      <option value="newest">Newest joined</option>
                      <option value="name">Name (A–Z)</option>
                      <option value="rate_desc">Highest rate</option>
                      <option value="rating_desc">Highest rating</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9] self-start lg:self-auto">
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
                    {pagedProviders.rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-sm text-[#75686F]">
                          No companions match the current filter.
                        </td>
                      </tr>
                    ) : (
                      pagedProviders.rows.map((p) => (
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
                                onClick={() => {
                                  const nextStatus = p.accountStatus === 'active' ? 'suspended' : 'active';
                                  setConfirmDialog({
                                    title:
                                      nextStatus === 'suspended'
                                        ? `Suspend ${p.displayName}?`
                                        : `Reinstate ${p.displayName}?`,
                                    description:
                                      nextStatus === 'suspended'
                                        ? 'This companion will be hidden from clients and restricted from accepting bookings until reinstated.'
                                        : 'This companion account will become active again.',
                                    confirmLabel: nextStatus === 'suspended' ? 'Suspend account' : 'Reinstate account',
                                    tone: nextStatus === 'suspended' ? 'danger' : 'primary',
                                    onConfirm: () => adminSetAccountStatus('provider', p.id, nextStatus),
                                  });
                                }}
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
              <PaginationFooter
                page={pagedProviders.page}
                totalPages={pagedProviders.totalPages}
                totalItems={pagedProviders.totalItems}
                onPageChange={setProviderPage}
              />
            </div>
          )}

          {/* CLIENTS MANAGEMENT TAB */}
          {adminRoute === 'users' && (
            <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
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
                  <div className="relative shrink-0">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#8D8187] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={clientSort}
                      onChange={(e) => setClientSort(e.target.value as typeof clientSort)}
                      aria-label="Sort clients"
                      className="h-9 pl-8 pr-7 rounded-lg border border-[#E6DCE0] bg-white text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
                    >
                      <option value="joined_desc">Newest joined</option>
                      <option value="name">Name (A–Z)</option>
                      <option value="bookings_desc">Most bookings</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9] self-start lg:self-auto">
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
                    {pagedClients.rows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-sm text-[#75686F]">
                          No registered client accounts match this filter.
                        </td>
                      </tr>
                    ) : (
                      pagedClients.rows.map((c) => {
                        const bkCount = bookingsByClient.get(c.id) ?? 0;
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
                            <td className="py-3.5 px-4 text-xs text-[#75686F] whitespace-nowrap tabular-nums">{c.memberSince}</td>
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
                                onClick={() => {
                                  const nextStatus = c.accountStatus === 'active' ? 'suspended' : 'active';
                                  setConfirmDialog({
                                    title:
                                      nextStatus === 'suspended'
                                        ? `Suspend ${c.displayName}?`
                                        : `Reinstate ${c.displayName}?`,
                                    description:
                                      nextStatus === 'suspended'
                                        ? 'They will be unable to browse, message, or book until an administrator reinstates their account.'
                                        : 'This member will regain full access to Cherry.',
                                    confirmLabel: nextStatus === 'suspended' ? 'Suspend account' : 'Reinstate account',
                                    tone: nextStatus === 'suspended' ? 'danger' : 'primary',
                                    onConfirm: () => adminSetAccountStatus('client', c.id, nextStatus),
                                  });
                                }}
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
              <PaginationFooter
                page={pagedClients.page}
                totalPages={pagedClients.totalPages}
                totalItems={pagedClients.totalItems}
                onPageChange={setClientPage}
              />
            </div>
          )}

          {/* BOOKINGS OPERATIONS TAB */}
          {adminRoute === 'bookings' && (
            <div className="bg-white border border-[#EEE6E9] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EEE6E9] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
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
                  <div className="relative shrink-0">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#8D8187] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={bookingSort}
                      onChange={(e) => setBookingSort(e.target.value as typeof bookingSort)}
                      aria-label="Sort bookings"
                      className="h-9 pl-8 pr-7 rounded-lg border border-[#E6DCE0] bg-white text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
                    >
                      <option value="newest">Newest created</option>
                      <option value="amount_desc">Highest amount</option>
                      <option value="date_asc">Earliest date</option>
                    </select>
                  </div>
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
                    {pagedBookings.rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-sm text-[#75686F]">
                          No bookings match this filter yet.
                        </td>
                      </tr>
                    ) : (
                      pagedBookings.rows.map((bk) => (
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
                                  setConfirmDialog({
                                    title: `Cancel booking ${bk.referenceCode}?`,
                                    description: `This will cancel the reservation between ${bk.clientName} and ${bk.providerName} as an administrator action.`,
                                    confirmLabel: 'Cancel booking',
                                    tone: 'danger',
                                    onConfirm: () =>
                                      cancelBooking(bk.id, 'Cancelled by Trust & Safety admin.', 'admin'),
                                  })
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
              <PaginationFooter
                page={pagedBookings.page}
                totalPages={pagedBookings.totalPages}
                totalItems={pagedBookings.totalItems}
                onPageChange={setBookingPage}
              />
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
                      {pagedPayments.rows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-sm text-[#75686F]">
                            No payment requests match this filter.
                          </td>
                        </tr>
                      ) : (
                        pagedPayments.rows.map((pr) => {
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
                                    onClick={() =>
                                      setConfirmDialog({
                                        title: `Release ${formatCurrency(pr.amountKes, currency)} to ${pr.providerName}?`,
                                        description: `Confirm that the service requested by ${pr.clientName} was completed and escrow funds should be released.`,
                                        confirmLabel: 'Release funds',
                                        tone: 'primary',
                                        onConfirm: async () => {
                                          await releaseEscrowPayment(pr.id);
                                        },
                                      })
                                    }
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
                <PaginationFooter
                  page={pagedPayments.page}
                  totalPages={pagedPayments.totalPages}
                  totalItems={pagedPayments.totalItems}
                  onPageChange={setEscrowPage}
                />
              </div>
            </div>
          )}

          {/* REPORTS & MODERATION TAB */}
          {adminRoute === 'reports' && (
            <div className="space-y-4">
              {/* Filter, Search & Sort Bar */}
              <div className="bg-white border border-[#EEE6E9] rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-[#8D8187] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      placeholder="Search reported account, reporter, or reason…"
                      className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E6DCE0] bg-[#FAF9FA] text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
                    />
                  </div>
                  <div className="relative shrink-0">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#8D8187] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={reportSort}
                      onChange={(e) => setReportSort(e.target.value as typeof reportSort)}
                      aria-label="Sort reports"
                      className="h-9 pl-8 pr-7 rounded-lg border border-[#E6DCE0] bg-white text-xs text-[#351923] focus:outline-none focus:border-[#C13F69]"
                    >
                      <option value="newest">Newest first</option>
                      <option value="oldest">Oldest first</option>
                      <option value="status">Priority status</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-lg bg-[#FAF6F8] border border-[#EEE6E9]">
                  {(
                    [
                      { id: 'all', label: `All (${reportCounts.all})` },
                      { id: 'open', label: `Pending (${reportCounts.open})` },
                      { id: 'reviewing', label: `Under Review (${reportCounts.reviewing})` },
                      { id: 'resolved', label: `Resolved (${reportCounts.resolved})` },
                      { id: 'dismissed', label: `Dismissed (${reportCounts.dismissed})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReportFilter(tab.id)}
                      className={`h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                        reportFilter === tab.id
                          ? 'bg-white text-[#351923] shadow-xs'
                          : 'text-[#75686F] hover:text-[#351923]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {pagedReports.rows.length === 0 ? (
                <div className="bg-white border border-dashed border-[#E6DCE0] rounded-2xl p-12 text-center">
                  <FileText className="w-8 h-8 text-[#C13F69]/50 mx-auto" />
                  <p className="text-sm font-medium text-[#351923] mt-3">No reports found</p>
                  <p className="text-xs text-[#75686F] mt-1">
                    {reports.length === 0
                      ? 'Submitted user reports will appear here automatically for moderation review.'
                      : 'Adjust your search or status filter to view other reports.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pagedReports.rows.map((rpt) => {
                    const meta = REPORT_STATUS_META[rpt.status] || REPORT_STATUS_META.open;
                    const inspected = inspectedChats[rpt.id];
                    const selectedStatus = reportStatusDrafts[rpt.id] ?? rpt.status;
                    const draftNote = resolutionDrafts[rpt.id] ?? rpt.resolutionNote ?? '';
                    const reportAuditTrail = adminAuditLogs.filter(
                      (log) => log.entityType === 'report' && log.entityId === rpt.id
                    );

                    return (
                      <article
                        key={rpt.id}
                        className="bg-white border border-[#EEE6E9] rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.bgClass} ${meta.textClass}`}
                              >
                                {meta.label}
                              </span>
                              <span className="text-[#8D8187] tabular-nums">
                                {formatRelativeTime(rpt.createdAt)} · {new Date(rpt.createdAt).toLocaleString()}
                              </span>
                            </div>

                            <h3 className="text-base font-semibold text-[#351923]">
                              {rpt.reason}
                            </h3>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs pt-1">
                              <p className="text-[#6B5F66]">
                                Reported account:{' '}
                                <strong className="text-[#351923] font-semibold">{rpt.targetName}</strong>{' '}
                                <span className="capitalize text-[#8D8187]">({rpt.targetType})</span>
                              </p>
                              <p className="text-[#6B5F66]">
                                Submitted by:{' '}
                                <strong className="text-[#351923] font-semibold">{rpt.reporterName}</strong>{' '}
                                <span className="capitalize text-[#8D8187]">({rpt.reporterRole})</span>
                              </p>
                            </div>

                            <div className="rounded-xl bg-[#FAF9FA] border border-[#F1EAED] px-3.5 py-2.5 text-sm text-[#4A3B42] leading-relaxed mt-2">
                              {rpt.details?.trim() ? (
                                rpt.details
                              ) : (
                                <span className="italic text-[#8D8187]">
                                  No additional description provided.
                                </span>
                              )}
                            </div>

                            {rpt.resolutionNote && (
                              <p className="text-xs text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-3 py-2 mt-2">
                                <strong>Resolution note:</strong> {rpt.resolutionNote}
                              </p>
                            )}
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
                              onClick={() =>
                                setConfirmDialog({
                                  title: 'Delete this report?',
                                  description: `Remove the report submitted against ${rpt.targetName}. This action is recorded in the admin audit log and cannot be undone.`,
                                  confirmLabel: 'Delete report',
                                  tone: 'danger',
                                  onConfirm: () => adminDeleteReport(rpt.id),
                                })
                              }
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

                        {/* Status Management & Resolution Note Controls */}
                        <div className="pt-3 border-t border-[#F1EAED] flex flex-col md:flex-row items-stretch md:items-center gap-2">
                          <select
                            value={selectedStatus}
                            onChange={(e) =>
                              setReportStatusDrafts((prev) => ({
                                ...prev,
                                [rpt.id]: e.target.value as SafetyReport['status'],
                              }))
                            }
                            aria-label={`Report status for ${rpt.targetName}`}
                            className="h-9 px-3 rounded-lg border border-[#E6DCE0] bg-white text-xs font-medium text-[#351923] focus:border-[#C13F69] focus:outline-none shrink-0"
                          >
                            <option value="open">Pending</option>
                            <option value="reviewing">Under Review</option>
                            <option value="resolved">Resolved</option>
                            <option value="dismissed">Dismissed</option>
                          </select>
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) =>
                              setResolutionDrafts((prev) => ({ ...prev, [rpt.id]: e.target.value }))
                            }
                            placeholder="Add moderation / resolution note…"
                            className="flex-1 h-9 px-3 rounded-lg border border-[#E6DCE0] text-xs focus:border-[#C13F69] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingReportId === rpt.id}
                            onClick={() => void handleSaveReportStatus(rpt)}
                            className="h-9 px-4 rounded-lg bg-[#351923] hover:bg-[#25131F] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {savingReportId === rpt.id ? 'Saving…' : 'Update status'}
                          </button>
                        </div>

                        {reportAuditTrail.length > 0 && (
                          <div className="rounded-lg bg-[#FCFAFB] border border-[#F1EAED] px-3 py-2 space-y-1">
                            <p className="text-[11px] font-semibold text-[#75686F] flex items-center gap-1">
                              <History className="w-3 h-3" />
                              Action history
                            </p>
                            {reportAuditTrail.slice(0, 4).map((log) => (
                              <p key={log.id} className="text-[11px] text-[#6B5F66] tabular-nums">
                                <span className="font-medium text-[#351923]">{log.adminName || 'Admin'}</span>{' '}
                                — {log.details}{' '}
                                <span className="text-[#9B8D94]">({formatRelativeTime(log.createdAt)})</span>
                              </p>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}

                  <div className="rounded-2xl border border-[#EEE6E9] overflow-hidden">
                    <PaginationFooter
                      page={pagedReports.page}
                      totalPages={pagedReports.totalPages}
                      totalItems={pagedReports.totalItems}
                      onPageChange={setReportPage}
                    />
                  </div>
                </div>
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
        </motion.div>
      </AnimatePresence>

      {/* Reusable In-App Confirmation Dialog */}
      <AnimatePresence>
        {confirmDialog && (
          <motion.div
            key="admin-confirm-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !confirmBusy && setConfirmDialog(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#25131F]/55 backdrop-blur-xs p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-modal="true"
              className="w-full max-w-md rounded-2xl border border-[#EEE6E9] bg-white p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    confirmDialog.tone === 'danger'
                      ? 'bg-[#FDECEF] text-[#B4233C]'
                      : 'bg-[#ECFDF5] text-[#059669]'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#351923]">{confirmDialog.title}</h3>
                  <p className="text-sm text-[#6B5F66] mt-1 leading-relaxed">
                    {confirmDialog.description}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => setConfirmDialog(null)}
                  className="h-9 px-4 rounded-lg border border-[#E6DCE0] text-xs font-medium text-[#351923] hover:bg-[#FAF6F8] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={() => void handleConfirmExecute()}
                  className={`h-9 px-4 rounded-lg text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
                    confirmDialog.tone === 'danger'
                      ? 'bg-[#B4233C] hover:bg-[#961D32]'
                      : 'bg-[#059669] hover:bg-[#047857]'
                  }`}
                >
                  {confirmBusy ? 'Processing…' : confirmDialog.confirmLabel}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
