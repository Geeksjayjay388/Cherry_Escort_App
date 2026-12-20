import React, { useMemo } from 'react';
import {
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Calendar,
  CalendarCheck,
  Check,
  Clock,
  Inbox,
  MapPin,
  MessageCircle,
  Power,
  ShieldCheck,
  Star,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { useTimeGreeting } from '../../hooks/useTimeGreeting';
import { SafeImage } from '../../components/SafeImage';
import { CherryLoading } from '../../components/CherryLoading';
import { ASSET_IMAGES, getKenyaCityLabel } from '../../services/marketplaceData';
import {
  BOOKING_STATUS_META,
  calculateProfileCompletion,
  formatCurrency,
  formatDate,
  formatRelativeTime,
  formatTime12h,
  getPrimaryPhoto,
} from '../../utils/format';

export function ProviderDashboard() {
  const {
    firebaseUser,
    activeProvider,
    payoutAccount,
    bookings,
    notifications,
    currency,
    toggleCurrency,
    unreadProviderMessages,
    toggleProviderOnline,
    navigateProvider,
    navigateProviderProfileSection,
    activateCompanionProfile,
    acceptBookingRequest,
    rejectBookingRequest,
  } = useCherry();

  const uid = firebaseUser?.uid ?? '';
  const greeting = useTimeGreeting();

  const completion = useMemo(
    () =>
      activeProvider
        ? calculateProfileCompletion(activeProvider, { payoutAccount })
        : {
            percent: 0,
            isComplete: false,
            completedCount: 0,
            totalCount: 9,
            missing: [],
            missingChecks: [],
            checks: [],
            firstIncompleteSection: 'photos' as const,
          },
    [activeProvider, payoutAccount]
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

  const inProgressBookings = useMemo(
    () => myBookings.filter((booking) => booking.status === 'in_progress'),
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
    return <CherryLoading message="Loading companion profile" />;
  }

  const firstName = activeProvider.displayName.split(' ')[0];
  const primaryPhoto = getPrimaryPhoto(activeProvider);
  const locationText =
    activeProvider.city && activeProvider.city !== activeProvider.neighborhood
      ? `${activeProvider.neighborhood}, ${activeProvider.city}`
      : getKenyaCityLabel(activeProvider.neighborhood);

  const quickActions = [
    {
      id: 'requests' as const,
      label: 'Requests',
      sublabel: pendingRequests.length > 0 ? `${pendingRequests.length} waiting` : 'All caught up',
      badge: pendingRequests.length,
      icon: Inbox,
      tint: 'bg-[#FDF0F5] text-[#C13F69]',
    },
    {
      id: 'bookings' as const,
      label: 'Schedule',
      sublabel: `${upcomingBookings.length} upcoming`,
      badge: 0,
      icon: CalendarCheck,
      tint: 'bg-emerald-50 text-emerald-700',
    },
    {
      id: 'messages' as const,
      label: 'Messages',
      sublabel: unreadProviderMessages > 0 ? `${unreadProviderMessages} unread` : 'Client inbox',
      badge: unreadProviderMessages,
      icon: MessageCircle,
      tint: 'bg-rose-50 text-[#D91F55]',
    },
    {
      id: 'earnings' as const,
      label: 'Earnings',
      sublabel: formatCurrency(earnings.pendingKes, currency),
      badge: 0,
      icon: Wallet,
      tint: 'bg-amber-50 text-amber-700',
    },
    {
      id: 'profile' as const,
      label: 'Profile & Gallery',
      sublabel: `${completion.percent}% ready`,
      badge: 0,
      icon: UserCog,
      tint: 'bg-[#F6F0F3] text-[#43303C]',
    },
  ];

  return (
    <div data-cherry-provider-home="" className="space-y-8 sm:space-y-12">
      {/* Full-bleed Companion Studio Hero */}
      <section
        data-cherry-home-hero=""
        className="relative min-h-[390px] sm:min-h-[430px] flex flex-col justify-end overflow-hidden bg-[#1D0E16] text-white border border-white/10 shadow-[0_24px_64px_rgba(37,19,31,0.24)]"
      >
        <div className="absolute inset-0">
          <SafeImage
            src={ASSET_IMAGES.companionDashboardHero}
            alt="Evening rooftop lounge overlooking the Nairobi skyline"
            className="w-full h-full object-cover"
            objectPosition="object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#160A10]/96 via-[#23101B]/78 to-[#1B0D14]/45 sm:bg-gradient-to-r sm:from-[#160A10]/94 sm:via-[#24101B]/80 sm:to-[#24101B]/35" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_18%,rgba(244,46,133,0.18),transparent_42%)]" />
        </div>

        <div className="relative z-10 w-full px-4 pt-6 pb-5 sm:px-8 sm:py-8 lg:px-12 lg:py-10 flex flex-col justify-between gap-6">
          {/* Top identity & status bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl overflow-hidden ring-2 ring-white/25 bg-[#351923] shrink-0 shadow-md">
                <SafeImage
                  src={primaryPhoto}
                  alt={activeProvider.displayName}
                  fallbackName={activeProvider.displayName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium text-white/90">
                  <BadgeCheck
                    className={`w-4 h-4 shrink-0 ${
                      activeProvider.verificationStatus === 'verified'
                        ? 'text-[#1D9BF0]'
                        : completion.isComplete
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }`}
                  />
                  <span className="truncate">
                    {activeProvider.verificationStatus === 'verified'
                      ? 'Verified Companion'
                      : completion.isComplete
                      ? 'Active · 100% Complete'
                      : `Profile incomplete · ${completion.percent}%`}
                  </span>
                </div>
                <p className="text-[11px] text-white/70 flex items-center gap-1 truncate mt-0.5">
                  <MapPin className="w-3 h-3 text-[#FF8DB7] shrink-0" />
                  <span className="truncate">{locationText}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void toggleProviderOnline()}
              className={`min-h-[44px] px-4 rounded-2xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 border transition-all backdrop-blur-xl active:scale-[0.98] ${
                activeProvider.isOnline
                  ? 'bg-emerald-500/20 text-white border-emerald-300/40 hover:bg-emerald-500/30'
                  : 'bg-white/10 text-white/85 border-white/20 hover:bg-white/15'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  activeProvider.isOnline ? 'bg-emerald-400' : 'bg-white/45'
                }`}
              />
              <Power className="w-3.5 h-3.5 opacity-85" />
              <span>{activeProvider.isOnline ? 'Online · Accepting' : 'Offline · Paused'}</span>
            </button>
          </div>

          {/* Main editorial headline + actions */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#FFD1DE] font-semibold">
                {greeting} · Companion Studio
              </p>
              <h1 className="font-display text-[2rem] sm:text-5xl font-semibold leading-[1.06] tracking-[-0.04em] text-white">
                Welcome back, {firstName}.
              </h1>
              <p className="text-sm sm:text-base text-white/82 leading-relaxed max-w-xl">
                {pendingRequests.length > 0
                  ? `You have ${pendingRequests.length} incoming booking request${
                      pendingRequests.length > 1 ? 's' : ''
                    } awaiting review.`
                  : upcomingBookings.length > 0
                  ? `${upcomingBookings.length} scheduled appointment${
                      upcomingBookings.length > 1 ? 's' : ''
                    } lined up. Keep your availability and gallery fresh.`
                  : 'All incoming requests are caught up. Update your schedule, rates, or gallery anytime.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {pendingRequests.length > 0 ? (
                <button
                  type="button"
                  onClick={() => navigateProvider('requests')}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[0_12px_28px_rgba(244,46,133,0.35)] transition-all active:scale-[0.98]"
                >
                  <span>Review requests ({pendingRequests.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateProvider('messages')}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[0_12px_28px_rgba(244,46,133,0.35)] transition-all active:scale-[0.98]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    Open inbox
                    {unreadProviderMessages > 0 ? ` (${unreadProviderMessages})` : ''}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigateProvider('profile')}
                className="min-h-[44px] px-4 rounded-2xl border border-white/25 bg-white/10 hover:bg-white/18 text-sm font-medium text-white backdrop-blur-xl transition-all active:scale-[0.98]"
              >
                Edit profile & rates
              </button>
            </div>
          </div>

          {/* Glass Summary Bar */}
          <div className="grid grid-cols-3 divide-x divide-white/15 rounded-2xl bg-black/30 backdrop-blur-xl border border-white/15 py-3 px-2 sm:px-5">
            <div className="px-2 sm:px-4">
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-white/65">
                Settled net
              </p>
              <p className="font-mono text-sm sm:text-lg font-semibold text-white tabular-nums mt-0.5 truncate">
                {formatCurrency(earnings.weeklyKes, currency)}
              </p>
            </div>
            <div className="px-2 sm:px-4">
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-white/65">
                Upcoming
              </p>
              <p className="font-mono text-sm sm:text-lg font-semibold text-[#FFB3CA] tabular-nums mt-0.5 truncate">
                {formatCurrency(earnings.pendingKes, currency)}
              </p>
            </div>
            <div className="px-2 sm:px-4">
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-white/65">
                Rating
              </p>
              <p className="font-mono text-sm sm:text-lg font-semibold text-white tabular-nums mt-0.5 inline-flex items-center gap-1">
                <span>{activeProvider.rating.toFixed(1)}</span>
                <Star className="w-3.5 h-3.5 fill-[#FF8DB7] text-[#FF8DB7]" />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Studio Actions Dock */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F3154] font-semibold">
            Quick studio shortcuts
          </p>
          <button
            type="button"
            onClick={toggleCurrency}
            className="text-xs font-semibold text-[#6B5362] hover:text-[#25131F] transition-colors tabular-nums"
          >
            Display: {currency} · Switch
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateProvider(item.id)}
                className="group relative bg-white border border-[#EFE0E7] hover:border-[#E2B5C6] rounded-2xl p-3.5 sm:p-4 text-left flex items-center gap-3 shadow-[0_4px_14px_rgba(37,19,31,0.035)] hover:shadow-[0_10px_24px_rgba(159,49,84,0.08)] transition-all active:scale-[0.98]"
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tint}`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#25131F] truncate">
                      {item.label}
                    </p>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#A69BA0] group-hover:text-[#D91F55] transition-colors shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#6B5362] truncate tabular-nums mt-0.5">
                    {item.sublabel}
                  </p>
                </div>
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-sm tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Performance Bento Grid */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F3154] font-semibold">
              Business overview
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F] mt-0.5">
              Performance
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigateProvider('earnings')}
            className="text-xs font-semibold text-[#D91F55] hover:underline inline-flex items-center gap-1"
          >
            Earnings breakdown
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          <article className="relative min-h-[165px] overflow-hidden rounded-[22px] border border-[#F1DCE7] bg-gradient-to-br from-white via-[#FFFAFC] to-[#FFF0F6] p-3 shadow-[0_10px_30px_rgba(99,35,66,0.08)] sm:min-h-[262px] sm:rounded-[28px] sm:p-6 lg:min-h-[220px] lg:rounded-[24px] lg:p-5">
            <div className="flex items-center justify-between gap-1 sm:gap-3 lg:gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#FCE2ED] text-[#C13F69] shadow-inner shadow-white/70 sm:h-16 sm:w-16 sm:rounded-[22px] lg:h-14 lg:w-14 lg:rounded-[18px]">
                  <Calendar className="h-5 w-5 sm:h-7 sm:w-7 lg:h-6 lg:w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold leading-tight text-[#25131F] sm:text-xl lg:text-lg">Active today</h3>
                  <p className="mt-1 text-[10px] leading-tight text-[#756576] sm:text-sm lg:text-xs">In-progress bookings</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateProvider('bookings')}
                aria-label={`View ${inProgressBookings.length} active bookings`}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FCE2ED] text-[#C13F69] transition hover:bg-[#F8D1E1] sm:h-11 sm:w-11 lg:h-9 lg:w-9"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 lg:h-5 lg:w-5" />
              </button>
            </div>
            <p className="mt-4 font-sans text-[clamp(1.1rem,5vw,1.5rem)] font-extrabold tracking-[-0.06em] text-[#17141A] tabular-nums sm:mt-5 sm:text-5xl lg:mt-4 lg:text-4xl">
              {formatCurrency(earnings.todayKes, currency)}
            </p>
            <svg aria-hidden="true" viewBox="0 0 360 70" preserveAspectRatio="none" className="absolute inset-x-3 bottom-3 h-12 w-[calc(100%-1.5rem)] text-[#F28BB6] sm:inset-x-6 sm:bottom-4 sm:h-[68px] sm:w-[calc(100%-3rem)] lg:inset-x-5 lg:bottom-3 lg:h-14 lg:w-[calc(100%-2.5rem)]">
              <path d="M2 58 C34 38, 45 62, 76 48 S121 22, 146 37 S188 53, 216 31 S255 44, 281 26 S322 16, 350 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".72" />
              <circle cx="350" cy="5" r="6" fill="#D92F78" stroke="white" strokeWidth="3" />
            </svg>
          </article>

          <article className="relative min-h-[165px] overflow-hidden rounded-[22px] border border-[#D9EEE6] bg-gradient-to-br from-white via-[#FBFFFD] to-[#ECF9F3] p-3 shadow-[0_10px_30px_rgba(28,96,71,0.07)] sm:min-h-[262px] sm:rounded-[28px] sm:p-6 lg:min-h-[220px] lg:rounded-[24px] lg:p-5">
            <div className="flex items-center justify-between gap-1 sm:gap-3 lg:gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#D8F5E8] text-[#17664C] shadow-inner shadow-white/80 sm:h-16 sm:w-16 sm:rounded-[22px] lg:h-14 lg:w-14 lg:rounded-[18px]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#17664C] text-white shadow-sm sm:h-10 sm:w-10 lg:h-9 lg:w-9">
                    <Check className="h-4 w-4 sm:h-6 sm:w-6 lg:h-5 lg:w-5" />
                  </span>
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold leading-tight text-[#25131F] sm:text-xl lg:text-lg">Completed net</h3>
                  <p className="mt-1 text-[10px] leading-tight text-[#756576] sm:text-sm lg:text-xs">Settled payouts</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateProvider('earnings')}
                aria-label="View earnings"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D8F5E8] text-[#17664C] transition hover:bg-[#C3EEDB] sm:h-11 sm:w-11 lg:h-9 lg:w-9"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 lg:h-5 lg:w-5" />
              </button>
            </div>
            <p className="mt-4 font-sans text-[clamp(1.1rem,5vw,1.5rem)] font-extrabold tracking-[-0.06em] text-[#17141A] tabular-nums sm:mt-5 sm:text-5xl lg:mt-4 lg:text-4xl">
              {formatCurrency(earnings.weeklyKes, currency)}
            </p>
            <div aria-hidden="true" className="absolute bottom-4 right-3 flex h-14 items-end gap-1.5 sm:bottom-5 sm:right-6 sm:h-[76px] sm:gap-2 lg:bottom-4 lg:right-5 lg:h-16 lg:gap-1.5">
              {[16, 28, 42, 57, 72, 88, 100].map((height, index) => (
                <span
                  key={height}
                  className={`w-2 rounded-t-md sm:w-4 lg:w-3 ${index > 4 ? 'bg-[#BDEBD7]' : 'bg-[#D4F2E5]'}`}
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </article>

          <article className="relative min-h-[165px] overflow-hidden rounded-[22px] border border-[#F1DCE7] bg-gradient-to-br from-white via-[#FFFAFC] to-[#FFF0F6] p-3 shadow-[0_10px_30px_rgba(99,35,66,0.08)] sm:min-h-[262px] sm:rounded-[28px] sm:p-6 lg:min-h-[220px] lg:rounded-[24px] lg:p-5">
            <div className="flex items-center justify-between gap-1 sm:gap-3 lg:gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#FCE2ED] text-[#C13F69] shadow-inner shadow-white/70 sm:h-16 sm:w-16 sm:rounded-[22px] lg:h-14 lg:w-14 lg:rounded-[18px]">
                  <CalendarCheck className="h-5 w-5 sm:h-7 sm:w-7 lg:h-6 lg:w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold leading-tight text-[#25131F] sm:text-xl lg:text-lg">Scheduled value</h3>
                  <p className="mt-1 text-[10px] leading-tight text-[#756576] sm:text-sm lg:text-xs">Upcoming bookings</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateProvider('bookings')}
                aria-label="View scheduled bookings"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FCE2ED] text-[#C13F69] transition hover:bg-[#F8D1E1] sm:h-11 sm:w-11 lg:h-9 lg:w-9"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 lg:h-5 lg:w-5" />
              </button>
            </div>
            <p className="mt-4 font-sans text-[clamp(1.1rem,5vw,1.5rem)] font-extrabold tracking-[-0.06em] text-[#17141A] tabular-nums sm:mt-5 sm:text-5xl lg:mt-4 lg:text-4xl">
              {formatCurrency(earnings.pendingKes, currency)}
            </p>
            <p className="absolute bottom-4 left-3 inline-flex items-center gap-1.5 text-[10px] font-medium text-[#756576] sm:bottom-6 sm:left-6 sm:gap-2 sm:text-sm lg:bottom-5 lg:left-5 lg:text-xs">
              <Clock className="h-3.5 w-3.5 text-[#D92F78] sm:h-4 sm:w-4" />
              {upcomingBookings.length} scheduled
            </p>
            <CalendarCheck aria-hidden="true" className="absolute -bottom-4 right-1 h-20 w-20 rotate-12 text-[#F7C5DA]/50 sm:-bottom-5 sm:right-3 sm:h-32 sm:w-32 lg:h-24 lg:w-24" />
          </article>

          <article className="relative min-h-[165px] overflow-hidden rounded-[22px] border border-[#EADCF3] bg-gradient-to-br from-white via-[#FEFBFF] to-[#F7F0FC] p-3 shadow-[0_10px_30px_rgba(86,48,115,0.07)] sm:min-h-[262px] sm:rounded-[28px] sm:p-6 lg:min-h-[220px] lg:rounded-[24px] lg:p-5">
            <div className="flex items-center justify-between gap-1 sm:gap-3 lg:gap-2">
              <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-[#F0DDFB] text-[#754392] shadow-inner shadow-white/80 sm:h-16 sm:w-16 sm:rounded-[22px] lg:h-14 lg:w-14 lg:rounded-[18px]">
                  <Star className="h-5 w-5 fill-current sm:h-7 sm:w-7 lg:h-6 lg:w-6" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xs font-semibold leading-tight text-[#25131F] sm:text-xl lg:text-lg">Views &amp; rating</h3>
                  <p className="mt-1 text-[10px] leading-tight text-[#756576] sm:text-sm lg:text-xs">Your profile performance</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigateProvider('profile')}
                aria-label="View profile performance"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F0DDFB] text-[#754392] transition hover:bg-[#E7CDF7] sm:h-11 sm:w-11 lg:h-9 lg:w-9"
              >
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 lg:h-5 lg:w-5" />
              </button>
            </div>
            <div className="mt-4 flex items-center gap-2.5 sm:mt-5 sm:gap-4 lg:mt-4 lg:gap-3">
              <p className="font-sans text-2xl font-extrabold tracking-[-0.06em] text-[#17141A] tabular-nums sm:text-5xl lg:text-4xl">
                {activeProvider.profileViews.toLocaleString()}
              </p>
              <span className="h-8 w-px bg-[#DDC7E8] sm:h-10" />
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#17141A] tabular-nums sm:gap-1.5 sm:text-lg lg:text-base">
                <Star className="h-4 w-4 fill-[#E84D8A] text-[#E84D8A] sm:h-5 sm:w-5" />
                {activeProvider.rating.toFixed(1)}
              </span>
            </div>
            <p className="absolute bottom-4 left-3 inline-flex items-center gap-1.5 text-[10px] font-medium text-[#756576] sm:bottom-6 sm:left-6 sm:gap-2 sm:text-sm lg:bottom-5 lg:left-5 lg:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-[#754392] sm:h-4 sm:w-4" />
              {activeProvider.reviewCount} verified reviews
            </p>
            <div aria-hidden="true" className="absolute -bottom-8 -right-3 h-24 w-24 rounded-full bg-[#EBD9F7]/60" />
            <div aria-hidden="true" className="absolute -bottom-14 right-12 h-24 w-24 rounded-full bg-[#F1E5F8]/70" />
          </article>
        </div>
      </section>

      {/* Profile Completion & Visibility Activation Card */}
      <section
        className={`rounded-[24px] p-5 sm:p-6 border transition-all shadow-[0_6px_20px_rgba(37,19,31,0.035)] ${
          completion.isComplete
            ? 'bg-gradient-to-br from-emerald-50/70 via-white to-emerald-50/30 border-emerald-200'
            : 'bg-white border-[#EFE0E7]'
        }`}
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                    completion.isComplete
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-[#FCE7EF] text-[#D91F55]'
                  }`}
                >
                  {completion.isComplete ? '✓' : '!'}
                </span>
                <h3 className="text-sm sm:text-base font-semibold text-[#25131F]">
                  {completion.isComplete
                    ? 'Profile 100% complete · Account eligible for client visibility'
                    : 'Profile incomplete · 100% completion required for visibility'}
                </h3>
              </div>
              <p className="text-xs text-[#6B5362] mt-1.5 leading-relaxed max-w-2xl">
                {completion.isComplete
                  ? activeProvider.isOnline
                    ? 'Your companion account is active and publicly visible to clients across Kenya in search, nearby swipe, and listings.'
                    : 'Your profile is 100% complete and eligible to be visible. Turn online to make your account visible to clients.'
                  : 'A companion profile must reach 100% completion before becoming visible to clients. Outstanding details are listed below.'}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
              <span
                className={`font-mono text-base font-bold tabular-nums ${
                  completion.isComplete ? 'text-emerald-700' : 'text-[#D91F55]'
                }`}
              >
                {completion.percent}%
              </span>
              {completion.isComplete ? (
                !activeProvider.isOnline ? (
                  <button
                    type="button"
                    onClick={() => void activateCompanionProfile()}
                    className="min-h-[44px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    Activate Profile
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigateProvider('profile')}
                    className="min-h-[44px] px-5 rounded-2xl bg-[#F6F0F3] hover:bg-[#EFE4E9] text-[#25131F] text-xs font-semibold transition-colors"
                  >
                    Edit profile
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => navigateProviderProfileSection(completion.firstIncompleteSection)}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  Complete Profile
                </button>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="h-2 rounded-full bg-[#F2E8EC] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                completion.isComplete
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-[#9F3154] to-[#F42E85]'
              }`}
              style={{ width: `${completion.percent}%` }}
            />
          </div>

          {/* Outstanding information pills */}
          {!completion.isComplete && completion.missingChecks.length > 0 && (
            <div className="pt-1 space-y-2">
              <p className="text-[11px] font-semibold text-[#8F294E] uppercase tracking-wider">
                Outstanding information required ({completion.missingChecks.length}):
              </p>
              <div className="flex flex-wrap gap-2">
                {completion.missingChecks.map((check) => (
                  <button
                    key={check.id}
                    type="button"
                    onClick={() => navigateProviderProfileSection(check.section)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#F42E85]/25 bg-[#FFF4F8] hover:bg-[#FCE7EF] text-[#D91F55] text-xs font-medium transition-colors"
                    title={`Click to navigate to ${check.section}`}
                  >
                    <span>{check.label}</span>
                    <span className="text-[10px] text-[#8F294E]/70">→</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main 2-column Studio Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Incoming Requests + Upcoming Bookings */}
        <section className="lg:col-span-7 space-y-6">
          <div className="space-y-3.5">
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
              <div className="bg-white border border-[#EFE0E7] rounded-[22px] p-8 text-center space-y-3 shadow-[0_4px_16px_rgba(37,19,31,0.03)]">
                <div className="w-11 h-11 rounded-2xl bg-[#FDF0F5] text-[#C13F69] flex items-center justify-center mx-auto">
                  <Inbox className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#25131F]">No pending booking requests</p>
                  <p className="text-xs text-[#6B5362] max-w-sm mx-auto leading-relaxed">
                    New booking inquiries appear here in real time. Keep your status online and your gallery updated.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateProvider('profile')}
                  className="min-h-[40px] px-4 rounded-xl bg-[#FDF0F5] hover:bg-[#FCE7EF] text-[#9F3154] text-xs font-semibold transition-colors"
                >
                  Update availability
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingRequests.slice(0, 3).map((req) => (
                  <article
                    key={req.id}
                    className="bg-white border border-[#EFE0E7] rounded-[22px] p-4 sm:p-5 space-y-4 shadow-[0_6px_20px_rgba(37,19,31,0.035)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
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
                          <p className="text-sm text-[#43303C] mt-0.5 truncate">
                            {req.serviceTitle}
                          </p>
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

                    <p className="text-xs text-[#6B5362] bg-[#FAF6F8] border border-[#F1E6EB] rounded-xl px-3 py-2">
                      <strong className="text-[#25131F]">{req.meetingArrangement}:</strong>{' '}
                      {req.venueNotes || 'Details to be confirmed in chat'}
                    </p>

                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void acceptBookingRequest(req.id)}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
                      >
                        <Check className="w-4 h-4" />
                        Accept request
                      </button>
                      <button
                        type="button"
                        onClick={() => void rejectBookingRequest(req.id)}
                        className="min-h-[44px] px-4 rounded-xl border border-[#EFE0E7] hover:border-rose-300 hover:text-[#D91F55] text-xs font-semibold text-[#6B5362] inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98]"
                      >
                        <X className="w-4 h-4" />
                        Decline
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming confirmed bookings */}
          <div className="space-y-3.5">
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
              <div className="bg-white border border-[#EFE0E7] rounded-[22px] p-6 text-sm text-[#6B5362]">
                No upcoming confirmed bookings yet.
              </div>
            ) : (
              <div className="bg-white border border-[#EFE0E7] rounded-[22px] divide-y divide-[#EFE0E7] overflow-hidden shadow-[0_4px_16px_rgba(37,19,31,0.03)]">
                {upcomingBookings.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => navigateProvider('bookings')}
                    className="w-full p-4 flex items-center justify-between gap-4 text-left text-sm hover:bg-[#FFF9FB] transition-colors"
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
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="lg:col-span-5 space-y-3.5">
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
          <div className="bg-white border border-[#EFE0E7] rounded-[22px] divide-y divide-[#EFE0E7] overflow-hidden shadow-[0_4px_16px_rgba(37,19,31,0.03)]">
            {recentActivity.length === 0 ? (
              <p className="p-6 text-sm text-[#6B5362]">No recent notifications.</p>
            ) : (
              recentActivity.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateProvider('notifications')}
                  className="w-full p-4 text-left space-y-1 hover:bg-[#FFF9FB] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#25131F] leading-snug inline-flex items-center gap-1.5">
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
                      )}
                      <span>{item.title}</span>
                    </p>
                    <span className="text-[11px] text-[#6B5362] whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B5362] leading-relaxed">{item.body}</p>
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
