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
    firebaseUser,
    activeProvider,
    bookings,
    notifications,
    currency,
    toggleProviderOnline,
    navigateProvider,
    acceptBookingRequest,
    rejectBookingRequest,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';

  const completion = useMemo(
    () => (activeProvider ? calculateProfileCompletion(activeProvider) : { percent: 0, missing: [] }),
    [activeProvider]
  );

  const myBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.providerOwnerUid === uid || (activeProvider ? b.providerId === activeProvider.id : false)
      ),
    [bookings, uid, activeProvider]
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

  const earnings = useMemo(() => {
    const completed = myBookings.filter((b) => b.status === 'completed');
    const pending = myBookings.filter((b) =>
      ['accepted', 'confirmed', 'in_progress'].includes(b.status)
    );
    const completedKes = completed.reduce((s, b) => s + b.providerPayoutKes, 0);
    const pendingKes = pending.reduce((s, b) => s + b.providerPayoutKes, 0);
    const todayKes = myBookings
      .filter((b) => b.status === 'in_progress')
      .reduce((s, b) => s + b.providerPayoutKes, 0);
    return {
      todayKes,
      weeklyKes: completedKes,
      monthlyKes: completedKes,
      pendingKes,
    };
  }, [myBookings]);

  const recentActivity = useMemo(
    () => notifications.filter((n) => n.recipientId === uid).slice(0, 5),
    [notifications, uid]
  );

  if (!activeProvider) {
    return (
      <div className="bg-white border border-[#EFE0E7] rounded-2xl p-10 text-center space-y-3">
        <p className="font-display text-2xl font-semibold text-[#25131F]">
          Setting up your companion profile...
        </p>
        <p className="text-sm text-[#6B5362]">
          Your Nairobi companion profile is syncing with Firestore.
        </p>
      </div>
    );
  }

  const firstName = activeProvider.displayName.split(' ')[0];

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Top greeting + Online/Offline toggle */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#281721] via-[#3A1C2C] to-[#64223F] border border-white/10 rounded-[28px] p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-7 shadow-[0_18px_48px_rgba(53,25,35,0.2)]">
        <div className="pointer-events-none absolute -right-12 -top-24 w-80 h-80 rounded-full bg-[#E05285]/20 blur-3xl" />
        <div className="pointer-events-none absolute right-24 -bottom-32 w-64 h-64 rounded-full bg-[#F1B7CB]/10 blur-3xl" />
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/75">
            <span className="inline-flex items-center gap-1">
              <BadgeCheck
                className={`w-3.5 h-3.5 ${
                  activeProvider.verificationStatus === 'verified'
                    ? 'text-[#FF9AB9]'
                    : 'text-white/50'
                }`}
              />
              {activeProvider.verificationStatus === 'verified'
                ? 'Verified companion'
                : `Verification ${activeProvider.verificationStatus}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeProvider.neighborhood}, Nairobi</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-white">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm sm:text-base text-white/70 max-w-xl">
            {pendingRequests.length > 0
              ? `You have ${pendingRequests.length} incoming booking request${pendingRequests.length > 1 ? 's' : ''} awaiting review.`
              : 'All incoming requests are caught up. Update your schedule or gallery anytime.'}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => void toggleProviderOnline()}
            className={`h-12 px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2.5 border transition-all whitespace-nowrap ${
              activeProvider.isOnline
                ? 'bg-white/15 text-white border-white/25 hover:bg-white/20 backdrop-blur-xl'
                : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/15 hover:text-white backdrop-blur-xl'
            }`}
          >
            <Power
              className={`w-4 h-4 ${
                activeProvider.isOnline ? 'text-emerald-300' : 'text-white/55'
              }`}
            />
            <span>{activeProvider.isOnline ? 'Online · Accepting' : 'Offline · Paused'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateProvider('profile')}
            className="h-12 px-4 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-sm font-medium text-white transition-colors whitespace-nowrap backdrop-blur-xl"
          >
            Edit profile
          </button>
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F3154] font-semibold">Your business at a glance</p>
            <h2 className="font-display text-2xl font-semibold text-[#351923] mt-1">Performance</h2>
          </div>
          <span className="text-xs text-[#81767B] bg-white border border-[#EEE6E9] rounded-full px-3 py-1.5">{currency}</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-[#EEE6E9] rounded-[20px] p-4 sm:p-5 shadow-[0_5px_18px_rgba(53,25,35,0.045)]">
            <p className="text-xs text-[#6B5362]">Active today</p>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {formatCurrency(earnings.todayKes, currency)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">In-progress bookings</p>
          </div>

          <div className="bg-white border border-[#EEE6E9] rounded-[20px] p-4 sm:p-5 shadow-[0_5px_18px_rgba(53,25,35,0.045)]">
            <p className="text-xs text-[#6B5362]">Completed net</p>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {formatCurrency(earnings.weeklyKes, currency)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">Settled bookings</p>
          </div>

          <div className="bg-white border border-[#EEE6E9] rounded-[20px] p-4 sm:p-5 shadow-[0_5px_18px_rgba(53,25,35,0.045)]">
            <p className="text-xs text-[#6B5362]">Upcoming payouts</p>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[#D91F55] tabular-nums mt-2">
              {formatCurrency(earnings.pendingKes, currency)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1 tabular-nums">
              {upcomingBookings.length} scheduled
            </p>
          </div>

          <div className="bg-white border border-[#EEE6E9] rounded-[20px] p-4 sm:p-5 shadow-[0_5px_18px_rgba(53,25,35,0.045)]">
            <p className="text-xs text-[#6B5362] inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> Profile views
            </p>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {activeProvider.profileViews.toLocaleString()}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1">Nairobi views</p>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-white border border-[#EEE6E9] rounded-[20px] p-4 sm:p-5 shadow-[0_5px_18px_rgba(53,25,35,0.045)]">
            <p className="text-xs text-[#6B5362] inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-[#F42E85] text-[#F42E85]" /> Average rating
            </p>
            <p className="font-mono text-xl sm:text-2xl font-semibold text-[#25131F] tabular-nums mt-2">
              {activeProvider.rating.toFixed(2)}
            </p>
            <p className="text-[11px] text-[#6B5362] mt-1 tabular-nums">
              {activeProvider.reviewCount} verified reviews
            </p>
          </div>
        </div>
      </section>

      {/* Profile completion indicator */}
      <section className="bg-white border border-[#EEE6E9] rounded-[22px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_5px_18px_rgba(53,25,35,0.04)]">
        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="font-semibold text-[#25131F]">Profile completion</span>
            <span className="font-mono text-xs font-semibold text-[#D91F55] tabular-nums">
              {completion.percent}%
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[#F2E8EC] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#9F3154] to-[#E15A87] rounded-full transition-all duration-300"
              style={{ width: `${completion.percent}%` }}
            />
          </div>
          <p className="text-xs text-[#6B5362] truncate">
            {completion.missing.length === 0
              ? 'Your profile is complete and optimized for Nairobi discovery.'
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

      {/* Main 2-column grid */}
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
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-medium text-[#25131F]">No pending booking requests</p>
              <p className="text-xs text-[#6B5362] max-w-sm mx-auto">
                New Nairobi client requests appear here in real time. Keep your gallery and weekly hours updated.
              </p>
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
                        {formatCurrency(req.providerPayoutKes, currency)}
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
                      onClick={() => void acceptBookingRequest(req.id)}
                      className="flex-1 h-10 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      Accept request
                    </button>
                    <button
                      type="button"
                      onClick={() => void rejectBookingRequest(req.id)}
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
                      {formatCurrency(bk.providerPayoutKes, currency)}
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
