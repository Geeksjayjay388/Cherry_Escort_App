import React, { useMemo, useState } from 'react';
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
  Info,
  ShieldAlert,
  Star,
  X,
} from 'lucide-react';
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

const BASE_REVENUE_SERIES_KES = [
  { month: 'Jul', grossKes: 840000, feeKes: 184800 },
  { month: 'Aug', grossKes: 1020000, feeKes: 224400 },
  { month: 'Sep', grossKes: 930000, feeKes: 204600 },
  { month: 'Oct', grossKes: 1280000, feeKes: 281600 },
  { month: 'Nov', grossKes: 1540000, feeKes: 338800 },
  { month: 'Dec', grossKes: 1180000, feeKes: 259600 },
];

const PIE_COLORS = ['#F42E85', '#25131F', '#FF8DB7', '#D91F55', '#9C6B84'];

export function AdminDashboard() {
  const {
    allUsers,
    providers,
    bookings,
    reports,
    currency,
    adminRoute,
    navigateAdmin,
    adminSetProviderVerification,
    adminToggleProviderFeatured,
    adminSetAccountStatus,
    adminUpdateReport,
    cancelBooking,
  } = useCherry();

  const [bookingStatusFilter, setBookingStatusFilter] = useState<string>('all');
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});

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
    const grossVolumeKes = bookings
      .filter((b) => !['cancelled', 'rejected'].includes(b.status))
      .reduce((acc, b) => acc + b.totalAmountKes, 0);
    const feeRevenueKes = bookings
      .filter((b) => !['cancelled', 'rejected'].includes(b.status))
      .reduce((acc, b) => acc + b.platformFeeKes + (b.subtotalKes - b.providerPayoutKes), 0);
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
  }, [clientsList, providers, bookings, reports]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    providers.forEach((p) => {
      p.categories.forEach((cat) => counts.set(cat, (counts.get(cat) ?? 0) + 1));
    });
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name, value }))
      .slice(0, 5);
  }, [providers]);

  const revenueChartSeries = useMemo(
    () =>
      BASE_REVENUE_SERIES_KES.map((row) => ({
        month: row.month,
        gross: currency === 'USD' ? Math.round(row.grossKes / KES_PER_USD) : row.grossKes,
        fee: currency === 'USD' ? Math.round(row.feeKes / KES_PER_USD) : row.feeKes,
      })),
    [currency]
  );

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
            {adminRoute === 'reports' && 'Reports & disputes'}
          </h1>
        </div>
      </div>

      <div className="bg-white border border-[#EFE0E7] rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#6B5362]">
        <Info className="w-4 h-4 text-[#F42E85] shrink-0" />
        <span>
          Moderation actions (verifications, account suspensions, dispute resolution) synchronize live with Firestore across all connected Nairobi sessions.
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
                action: () => navigateAdmin('bookings'),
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
                  Gross booking value vs. platform commission overview
                </p>
              </div>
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
                          ? `$${Math.round(Number(v) / 1000)}k`
                          : `${Math.round(Number(v) / 1000)}k`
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
            </div>

            <div className="lg:col-span-4 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#25131F]">
                  Category supply mix
                </h2>
                <p className="text-xs text-[#6B5362]">Active companion offerings by occasion</p>
              </div>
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
                        <p className="text-sm font-semibold text-[#25131F] truncate">
                          {p.displayName}, {p.age}
                        </p>
                        <p className="text-xs text-[#6B5362]">
                          {p.neighborhood} · Joined {p.joinedDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void adminSetProviderVerification(p.id, 'verified')}
                          className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void adminSetProviderVerification(p.id, 'rejected')}
                          className="h-8 px-3 rounded-lg border border-[#EFE0E7] text-xs font-semibold text-[#D91F55]"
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
                {providers.map((p) => (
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
                          <p className="font-semibold text-[#25131F] inline-flex items-center gap-1">
                            {p.displayName}
                            {p.verificationStatus === 'verified' && (
                              <BadgeCheck className="w-4 h-4 text-[#F42E85]" />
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
                            onClick={() => void adminSetProviderVerification(p.id, 'verified')}
                            className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Verify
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
                ))}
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
                  <th className="py-3.5 px-4 font-medium">18+ &amp; ID</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE0E7] text-sm">
                {clientsList.map((c) => {
                  const bkCount = bookings.filter((b) => b.clientId === c.id).length;
                  return (
                    <tr key={c.id} className="hover:bg-[#FFF8FB]/70">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                            {c.initials}
                          </div>
                          <div>
                            <p className="font-semibold text-[#25131F]">{c.displayName}</p>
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
                        {c.isVerified ? (
                          <span className="text-emerald-700 font-medium">18+ verified</span>
                        ) : (
                          <span className="text-amber-700 font-medium">18+ attested</span>
                        )}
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
                        <button
                          type="button"
                          onClick={() =>
                            void adminSetAccountStatus(
                              'client',
                              c.id,
                              c.accountStatus === 'active' ? 'suspended' : 'active'
                            )
                          }
                          className="h-8 px-3 rounded-lg border border-[#EFE0E7] hover:border-[#D91F55] text-xs font-medium text-[#6B5362] hover:text-[#D91F55]"
                        >
                          {c.accountStatus === 'active' ? 'Suspend' : 'Reinstate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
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
                {filteredBookings.map((bk) => (
                  <tr key={bk.id} className="hover:bg-[#FFF8FB]/70">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap">
                      {bk.referenceCode}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-[#25131F] whitespace-nowrap">
                      {bk.clientName}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#43303C] whitespace-nowrap">
                      {bk.providerName}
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
                ))}
              </tbody>
            </table>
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
                  </div>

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
    </div>
  );
}
