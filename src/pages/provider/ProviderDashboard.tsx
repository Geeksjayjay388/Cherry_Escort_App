import React, { useMemo } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  Eye,
  Power,
  Star,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  BOOKING_STATUS_META,
  calculateProfileCompletion,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  formatTime12h,
} from '../../utils/format';

export function ProviderDashboard() {
  const {
    state,
    activeProvider,
    setActiveProviderAccount,
    toggleProviderOnline,
    navigateProvider,
    acceptBookingRequest,
    rejectBookingRequest,
    switchRole,
  } = useCherry();

  const completion = useMemo(
    () => calculateProfileCompletion(activeProvider),
    [activeProvider]
  );

  const myBookings = useMemo(
    () => state.bookings.filter((b) => b.providerId === activeProvider.id),
    [state.bookings, activeProvider.id]
  );

  const pendingRequests = useMemo(
    () => myBookings.filter((b) => b.status === 'pending'),
    [myBookings]
  );

  const upcomingBookings = useMemo(
    () =>
      myBookings.filter((b) =>
        ['accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
    [myBookings]
  );

  const myTransactions = useMemo(
    () => state.transactions.filter((t) => t.providerId === activeProvider.id),
    [state.transactions, activeProvider.id]
  );

  const earnings = useMemo(() => {
    const completed = myTransactions.filter((t) => t.status === 'completed');
    const total = completed.reduce((s, t) => s + t.netPayout, 0);
    const pending = myTransactions
      .filter((t) => t.status === 'pending')
      .reduce((s, t) => s + t.netPayout, 0);
    const today = myBookings
      .filter((b) => b.status === 'completed' || b.status === 'in_progress')
      .slice(0, 1)
      .reduce((s, b) => s + (b.status === 'in_progress' ? b.providerPayout : 0), 0);
    const weekly = completed.slice(0, 2).reduce((s, t) => s + t.netPayout, 0);
    return { today, weekly, monthly: total, pending };
  }, [myTransactions, myBookings]);

  const recentActivity = useMemo(
    () =>
      state.notifications
        .filter((n) => n.recipientRole === 'provider' && n.recipientId === activeProvider.id)
        .slice(0, 5),
    [state.notifications, activeProvider.id]
  );

  const firstName = activeProvider.displayName.split(' ')[0];

  return (
    <div className="space-y-8">
      {/* Top greeting + Online/Offline toggle */}
      <section className="bg-white border border-[#EFE0E7] rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B5362]">
            <span className="inline-flex items-center gap-1">
              <BadgeCheck
                className={`w-3.5 h-3.5 ${
                  activeProvider.verificationStatus === 'verified'
                    ? 'text-[#F42E85]'
                    : 'text-[#8A7280]'
                }`}
              />
              {activeProvider.verificationStatus === 'verified'
                ? 'Verified companion'
                : `Verification ${activeProvider.verificationStatus}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeProvider.neighborhood}, Miami</span>
            <span aria-hidden="true">·</span>
            <label className="inline-flex items-center gap-1">
              <span>Account:</span>
              <select
                value={activeProvider.id}
                onChange={(e) => setActiveProviderAccount(e.target.value)}
                className="font-semibold text-[#25131F] bg-transparent focus:outline-none cursor-pointer"
              >
                {state.providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F]">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[#6B5362]">
            {pendingRequests.length > 0
              ? `You have ${pendingRequests.length} incoming booking request${pendingRequests.length > 1 ? 's' : ''} awaiting review.`
              : 'All incoming requests are caught up. Update your schedule or gallery anytime.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => toggleProviderOnline()}
            className={`h-12 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2.5 border transition-all whitespace-nowrap ${
              activeProvider.isOnline
                ? 'bg-[#25131F] text-white border-[#25131F] hover:bg-[#3a1f31]'
                : 'bg-[#FFF8FB] text-[#6B5362] border-[#EFE0E7] hover:border-[#F42E85] hover:text-[#25131F]'
            }`}
          >
            <Power
              className={`w-4 h-4 ${
                activeProvider.isOnline ? 'text-[#FF8DB7]' : 'text-[#8A7280]'
              }`}
            />
            <span>{activeProvider.isOnline ? 'Online · Accepting' : 'Offline · Paused'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateProvider('profile')}
            className="h-12 px-4 rounded-xl border border-[#EFE0E7] hover:border-[#F42E85] text-sm font-medium text-[#25131F] transition-colors whitespace-nowrap"
          >
            Edit profile
          </button>
        </div>
      </section>

      {/* KPI Metrics Row — Tabular numerals, clearly labeled simulated */}
      <section className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#6B5362]">
          <span>Performance snapshot</span>
          <span>Financial figures are simulated prototype data</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-5">
            <p className="text-xs text-[#6B5362]">Today’s earnings</p>
            <p className="font-mono text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {formatCurrency(earnings.today)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">Simulated · Active day</p>
          </div>

          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-5">
            <p className="text-xs text-[#6B5362]">Weekly earnings</p>
            <p className="font-mono text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {formatCurrency(earnings.weekly)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">Simulated · Last 7d</p>
          </div>

          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-5">
            <p className="text-xs text-[#6B5362]">Monthly earnings</p>
            <p className="font-mono text-2xl font-semibold text-[#D91F55] tabular-nums mt-2">
              {formatCurrency(earnings.monthly)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1 tabular-nums">
              {formatCurrency(earnings.pending)} pending
            </p>
          </div>

          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-5">
            <p className="text-xs text-[#6B5362] inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> Profile views
            </p>
            <p className="font-mono text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {activeProvider.profileViews.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">Updates on client view</p>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white border border-[#EFE0E7] rounded-2xl p-5">
            <p className="text-xs text-[#6B5362] inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-[#F42E85] text-[#F42E85]" /> Average rating
            </p>
            <p className="font-mono text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {activeProvider.rating.toFixed(2)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1 tabular-nums">
              {activeProvider.reviewCount} verified reviews
            </p>
          </div>
        </div>
      </section>

      {/* Profile completion indicator */}
      <section className="bg-white border border-[#EFE0E7] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-semibold text-[#25131F]">Profile completion</span>
            <span className="font-mono text-xs font-semibold text-[#D91F55] tabular-nums">
              {completion.percent}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#FCE7EF] overflow-hidden">
            <div
              className="h-full bg-[#F42E85] rounded-full transition-all duration-300"
              style={{ width: `${completion.percent}%` }}
            />
          </div>
          <p className="text-xs text-[#6B5362] truncate">
            {completion.missing.length === 0
              ? 'Your profile is complete and optimized for Miami discovery.'
              : `Next to complete: ${completion.missing.slice(0, 3).join(' · ')}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateProvider('profile')}
          className="h-10 px-4 rounded-xl bg-[#FCE7EF] hover:bg-[#F42E85] text-[#D91F55] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          {completion.percent === 100 ? 'Manage gallery' : 'Complete profile'}
        </button>
      </section>

      {/* Main 2-column grid: Incoming Requests + Upcoming & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Incoming Requests */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#25131F]">
              Incoming requests ({pendingRequests.length})
            </h2>
            <button
              type="button"
              onClick={() => navigateProvider('requests')}
              className="text-xs font-semibold text-[#D91F55] hover:underline inline-flex items-center gap-1"
            >
              View queue
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm font-medium text-[#25131F]">No pending booking requests</p>
              <p className="text-xs text-[#6B5362] max-w-sm mx-auto">
                Switch to the Client view and submit a booking request for {activeProvider.displayName} to see it appear here instantly.
              </p>
              <button
                type="button"
                onClick={() => switchRole('client')}
                className="h-9 px-4 rounded-xl border border-[#EFE0E7] hover:border-[#F42E85] text-xs font-semibold text-[#25131F]"
              >
                Switch to Client view
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRequests.slice(0, 3).map((req) => (
                <article
                  key={req.id}
                  className="bg-white border border-[#EFE0E7] rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {req.clientInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#25131F] truncate">
                          {req.clientName}
                          <span className="text-xs font-normal text-[#6B5362]">
                            {' '}
                            · {req.referenceCode}
                          </span>
                        </p>
                        <p className="text-sm text-[#43303C] mt-0.5 truncate">{req.serviceTitle}</p>
                        <p className="text-xs text-[#6B5362] mt-1 tabular-nums flex flex-wrap gap-x-3 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(req.date)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatTime12h(req.time)} ({req.durationHours} hrs)
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-base font-semibold text-[#25131F] tabular-nums">
                        {formatCurrency(req.providerPayout)}
                      </p>
                      <p className="text-[11px] text-[#6B5362]">Est. net</p>
                    </div>
                  </div>

                  <p className="text-xs text-[#6B5362]">
                    <strong className="text-[#25131F]">{req.meetingArrangement}:</strong> {req.venueNotes}
                  </p>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#EFE0E7]">
                    <button
                      type="button"
                      onClick={() => acceptBookingRequest(req.id)}
                      className="flex-1 h-10 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      Accept request
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectBookingRequest(req.id)}
                      className="h-10 px-4 rounded-xl border border-[#EFE0E7] hover:border-rose-300 hover:text-[#D91F55] text-xs font-semibold text-[#6B5362] inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <X className="w-4 h-4" />
                      Decline
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Upcoming confirmed bookings */}
          <div className="pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-[#25131F]">
                Upcoming bookings ({upcomingBookings.length})
              </h2>
              <button
                type="button"
                onClick={() => navigateProvider('bookings')}
                className="text-xs font-semibold text-[#D91F55] hover:underline"
              >
                Manage all
              </button>
            </div>

            {upcomingBookings.length === 0 ? (
              <p className="text-sm text-[#6B5362] bg-white border border-[#EFE0E7] rounded-2xl p-6">
                No upcoming confirmed bookings yet.
              </p>
            ) : (
              <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
                {upcomingBookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="p-4 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#25131F] truncate">
                        {bk.clientName} · {bk.serviceTitle}
                      </p>
                      <p className="text-xs text-[#6B5362] mt-0.5 tabular-nums">
                        {formatDate(bk.date)} · {formatTime12h(bk.time)} · {bk.durationHours} hrs ·{' '}
                        <span className={BOOKING_STATUS_META[bk.status].textClass}>
                          {BOOKING_STATUS_META[bk.status].label}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#25131F] tabular-nums shrink-0">
                      {formatCurrency(bk.providerPayout)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#25131F]">
              Recent activity
            </h2>
            <button
              type="button"
              onClick={() => navigateProvider('notifications')}
              className="text-xs font-semibold text-[#D91F55] hover:underline"
            >
              All alerts
            </button>
          </div>
          <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
            {recentActivity.length === 0 ? (
              <p className="p-6 text-sm text-[#6B5362]">No recent notifications.</p>
            ) : (
              recentActivity.map((item) => (
                <div key={item.id} className="p-4 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#25131F] leading-snug">
                      {item.title}
                    </p>
                    <span className="text-[11px] text-[#6B5362] whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B5362] leading-relaxed">{item.body}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
