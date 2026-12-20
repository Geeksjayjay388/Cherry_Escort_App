import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  MessageCircle,
  Navigation,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { BookingListSkeleton } from '../../components/CherrySkeletons';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatTime12h,
} from '../../utils/format';

type ManageTab = 'pending' | 'upcoming' | 'active' | 'completed' | 'cancelled';

export function ProviderBookings() {
  const {
    firebaseUser,
    activeProvider,
    bookings,
    bookingsLoaded,
    conversations,
    currency,
    acceptBookingRequest,
    rejectBookingRequest,
    updateBookingStatus,
    cancelBooking,
    toggleLocationConsent,
    navigateProvider,
    openReportModal,
  } = useCherry();

  const [tab, setTab] = useState<ManageTab>('upcoming');
  const uid = firebaseUser?.uid ?? '';

  const myBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.providerOwnerUid === uid || (activeProvider ? b.providerId === activeProvider.id : false)
      ),
    [bookings, uid, activeProvider]
  );

  const grouped = useMemo(
    () => ({
      pending: myBookings.filter((b) => b.status === 'pending'),
      upcoming: myBookings.filter((b) => ['accepted', 'confirmed'].includes(b.status)),
      active: myBookings.filter((b) => b.status === 'in_progress'),
      completed: myBookings.filter((b) => b.status === 'completed'),
      cancelled: myBookings.filter((b) => ['cancelled', 'rejected'].includes(b.status)),
    }),
    [myBookings]
  );

  const activeList = grouped[tab];

  const openChat = (clientId: string) => {
    const conv = conversations.find(
      (c) =>
        c.clientId === clientId &&
        (c.providerOwnerUid === uid || (activeProvider ? c.providerId === activeProvider.id : false))
    );
    navigateProvider('messages', { conversationId: conv?.id });
  };

  return (
    <div className="mx-auto w-full space-y-8 sm:space-y-9 max-w-6xl">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F3154] font-semibold mb-1">Schedule</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#351923]">
          Booking management
        </h1>
        <p className="text-sm text-[#7D7177] mt-1.5">
          Manage requests and engagements for {activeProvider?.displayName || 'your profile'}.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1.5 bg-[#F1EDEF] border border-[#EAE4E7] rounded-2xl overflow-x-auto no-scrollbar w-fit max-w-full">
        {[
          { id: 'pending' as const, label: 'Pending', count: grouped.pending.length },
          { id: 'upcoming' as const, label: 'Upcoming', count: grouped.upcoming.length },
          { id: 'active' as const, label: 'In progress', count: grouped.active.length },
          { id: 'completed' as const, label: 'Completed', count: grouped.completed.length },
          { id: 'cancelled' as const, label: 'Cancelled', count: grouped.cancelled.length },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-10 px-4 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              tab === item.id
                ? 'bg-white text-[#351923] font-semibold shadow-[0_2px_7px_rgba(35,23,29,0.09)]'
                : 'text-[#776A70] hover:text-[#351923]'
            }`}
          >
            {item.label} ({item.count})
          </button>
        ))}
      </div>

      {!bookingsLoaded && activeList.length === 0 ? (
        <BookingListSkeleton count={3} />
      ) : activeList.length === 0 ? (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center">
          <p className="font-display text-2xl font-semibold text-[#25131F]">
            No {tab} bookings
          </p>
          <p className="text-sm text-[#6B5362] mt-1">
            Bookings in this stage will appear here automatically as statuses change.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeList.map((bk) => {
            const meta = BOOKING_STATUS_META[bk.status];

            return (
              <article
                key={bk.id}
                className="bg-white border border-[#EBE5E8] rounded-[22px] p-4 sm:p-6 space-y-5 shadow-[0_6px_24px_rgba(53,25,35,0.045)] hover:shadow-[0_10px_30px_rgba(53,25,35,0.075)] transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-[52px] h-[52px] rounded-[17px] bg-[#F1EDEF] text-[#51464B] text-sm font-semibold flex items-center justify-center shrink-0">
                      {bk.clientInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#81767B] tabular-nums">
                        <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                        {' · '}
                        {bk.referenceCode}
                      </p>
                      <h3 className="font-display text-xl font-semibold text-[#351923] mt-1">
                        {bk.clientName}
                      </h3>
                      <p className="text-sm text-[#43303C]">{bk.serviceTitle}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B5362] mt-1.5 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(bk.date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTime12h(bk.time)} ({bk.durationHours} hrs)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {bk.meetingArrangement} — {bk.venueNotes}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0 rounded-2xl bg-[#FBF7F8] px-4 py-2.5 sm:bg-transparent sm:px-0 sm:py-0">
                    <p className="font-mono text-lg font-semibold text-[#351923] tabular-nums">
                      {formatCurrency(bk.providerPayoutKes, currency)}
                    </p>
                    <p className="text-[11px] text-[#6B5362]">Net payout ({currency})</p>
                    {bk.escrowStatus && bk.escrowStatus !== 'unpaid' && (
                      <span
                        className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                          bk.escrowStatus === 'released'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        {bk.escrowStatus === 'held_in_escrow'
                          ? 'Held in Escrow'
                          : bk.escrowStatus === 'released'
                          ? 'Escrow Released'
                          : 'Refunded'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Forced post-booking live location sharing */}
                {['pending', 'accepted', 'confirmed', 'in_progress'].includes(bk.status) && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/60 border border-emerald-200 rounded-xl px-4 py-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Navigation className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
                      <div>
                        <p className="font-semibold text-[#25131F]">
                          Live location active (Force-enabled on booking)
                        </p>
                        <p className="text-[#43303C] tabular-nums">
                          {bk.locationSharing.clientLat && bk.locationSharing.clientLng
                            ? `Client GPS: ${bk.locationSharing.clientLat.toFixed(4)}, ${bk.locationSharing.clientLng.toFixed(4)} · ${bk.providerNeighborhood}`
                            : `Active for ${bk.providerNeighborhood} · Required until booking completes`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleLocationConsent(bk.id, 'provider')}
                      className="h-8 px-3 rounded-lg bg-white border border-emerald-200 hover:border-emerald-400 text-emerald-800 text-xs font-semibold whitespace-nowrap self-start sm:self-auto inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Refresh GPS
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EFE0E7]">
                  <div className="flex flex-wrap items-center gap-2">
                    {bk.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void acceptBookingRequest(bk.id)}
                          className="h-9 px-4 rounded-xl bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55]"
                        >
                          Accept &amp; confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => void rejectBookingRequest(bk.id)}
                          className="h-9 px-3.5 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#D91F55] hover:bg-rose-50"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {bk.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={() => void updateBookingStatus(bk.id, 'confirmed')}
                        className="h-9 px-4 rounded-xl bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55]"
                      >
                        Mark confirmed
                      </button>
                    )}
                    {bk.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => void updateBookingStatus(bk.id, 'in_progress')}
                        className="h-9 px-4 rounded-xl bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55] inline-flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start booking
                      </button>
                    )}
                    {bk.status === 'in_progress' && (
                      <button
                        type="button"
                        onClick={() => void updateBookingStatus(bk.id, 'completed')}
                        className="h-9 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark completed
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openChat(bk.clientId)}
                      className="h-9 px-3.5 rounded-xl border border-[#EFE0E7] text-xs font-medium text-[#25131F] hover:bg-[#FFF8FB] inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#D91F55]" />
                      Message
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {['accepted', 'confirmed'].includes(bk.status) && (
                      <button
                        type="button"
                        onClick={() =>
                          void cancelBooking(bk.id, 'Cancelled by companion.', 'provider')
                        }
                        className="h-9 px-3 rounded-xl text-xs font-medium text-[#D91F55] hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        openReportModal({
                          targetType: 'booking',
                          targetId: bk.id,
                          targetName: `Booking ${bk.referenceCode} (${bk.clientName})`,
                        })
                      }
                      className="h-9 px-2.5 rounded-xl text-xs text-[#6B5362] hover:text-[#D91F55] inline-flex items-center gap-1"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Report
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
