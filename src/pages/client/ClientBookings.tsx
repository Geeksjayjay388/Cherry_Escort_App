import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Calendar,
  Clock,
  Flag,
  MapPin,
  MessageCircle,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { Booking } from '../../types';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  formatTime12h,
} from '../../utils/format';
import { SafeImage } from '../../components/SafeImage';
import { BookingListSkeleton } from '../../components/CherrySkeletons';

type BookingTab = 'upcoming' | 'pending' | 'completed' | 'cancelled';

export function ClientBookings() {
  const {
    firebaseUser,
    bookings,
    bookingsLoaded,
    providers,
    currency,
    navigateClient,
    viewProviderProfile,
    startOrOpenConversation,
    cancelBooking,
    toggleLocationConsent,
    submitReview,
    openReportModal,
  } = useCherry();

  const [tab, setTab] = useState<BookingTab>('upcoming');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const clientBookings = useMemo(
    () => bookings.filter((b) => b.clientId === firebaseUser?.uid),
    [bookings, firebaseUser?.uid]
  );

  const grouped = useMemo(
    () => ({
      upcoming: clientBookings.filter((b) =>
        ['accepted', 'confirmed', 'in_progress'].includes(b.status)
      ),
      pending: clientBookings.filter((b) => b.status === 'pending'),
      completed: clientBookings.filter((b) => b.status === 'completed'),
      cancelled: clientBookings.filter((b) =>
        ['cancelled', 'rejected'].includes(b.status)
      ),
    }),
    [clientBookings]
  );

  const activeList = grouped[tab];
  const detailBooking = clientBookings.find((b) => b.id === selectedBookingId) ?? null;

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTargetId) return;
    await cancelBooking(cancelTargetId, cancelReason, 'client');
    setCancelTargetId(null);
    setCancelReason('');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !reviewComment.trim()) return;
    await submitReview(reviewTarget.id, reviewRating, reviewComment);
    setReviewTarget(null);
    setReviewComment('');
    setReviewRating(5);
  };

  return (
    <div className="mx-auto w-full space-y-8 sm:space-y-9 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F3154] font-semibold mb-1">Your plans</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#351923]">
            My bookings
          </h1>
          <p className="text-sm text-[#7D7177] mt-1.5">
            Your upcoming plans and past engagements, all in one place.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateClient('explore')}
          className="h-11 px-5 rounded-full bg-[#351923] hover:bg-[#5B2E40] text-white text-sm font-semibold transition-colors self-start sm:self-auto whitespace-nowrap shadow-[0_5px_14px_rgba(53,25,35,0.16)]"
        >
          New booking
        </button>
      </div>

      {/* Segmented tabs */}
      <div className="flex items-center gap-1 p-1.5 bg-[#F1EDEF] border border-[#EAE4E7] rounded-2xl overflow-x-auto no-scrollbar w-fit max-w-full">
        {[
          { id: 'upcoming' as const, label: 'Upcoming', count: grouped.upcoming.length },
          { id: 'pending' as const, label: 'Pending', count: grouped.pending.length },
          { id: 'completed' as const, label: 'Completed', count: grouped.completed.length },
          { id: 'cancelled' as const, label: 'Cancelled & declined', count: grouped.cancelled.length },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-10 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                active
                  ? 'bg-white text-[#351923] font-semibold shadow-[0_2px_7px_rgba(35,23,29,0.09)]'
                  : 'text-[#776A70] hover:text-[#351923]'
              }`}
            >
              {item.label} ({item.count})
            </button>
          );
        })}
      </div>

      {/* Bookings list */}
      {!bookingsLoaded && clientBookings.length === 0 ? (
        <BookingListSkeleton count={3} />
      ) : activeList.length === 0 ? (
        <div className="bg-white border border-[#EEE6E9] rounded-[24px] p-10 sm:p-14 text-center space-y-3 shadow-[0_8px_28px_rgba(53,25,35,0.045)]">
          <p className="font-display text-2xl font-semibold text-[#25131F]">
            No {tab} bookings
          </p>
          <p className="text-sm text-[#6B5362] max-w-sm mx-auto">
            {tab === 'pending'
              ? 'Submitted booking requests awaiting companion confirmation appear here.'
              : 'Explore companions across Kenya to schedule your next evening.'}
          </p>
          <button
            type="button"
            onClick={() => navigateClient('explore')}
            className="h-10 px-5 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold"
          >
            Discover companions
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {activeList.map((bk) => {
            const meta = BOOKING_STATUS_META[bk.status];
            const canCancel = ['pending', 'accepted', 'confirmed'].includes(bk.status);

            return (
              <article
                key={bk.id}
                className="bg-white border border-[#EBE5E8] rounded-[22px] p-4 sm:p-6 space-y-5 shadow-[0_6px_24px_rgba(53,25,35,0.045)] hover:shadow-[0_10px_30px_rgba(53,25,35,0.075)] transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => viewProviderProfile(bk.providerId)}
                      className="w-[68px] h-[68px] rounded-[18px] overflow-hidden shrink-0 ring-1 ring-black/5"
                    >
                      <SafeImage
                        src={bk.providerPhoto}
                        alt={bk.providerName}
                        fallbackName={bk.providerName}
                        className="w-full h-full"
                      />
                    </button>
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#81767B] tabular-nums">
                        <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                        {' · '}
                        {bk.referenceCode}
                      </p>
                      <h3 className="font-display text-xl font-semibold text-[#351923] mt-1 truncate">
                        {bk.providerName}
                        {providers.some((provider) => provider.id === bk.providerId && provider.verificationStatus === 'verified') && <BadgeCheck className="ml-1 inline h-4 w-4 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}
                      </h3>
                      <p className="text-sm text-[#43303C] truncate">{bk.serviceTitle}</p>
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
                          {bk.meetingArrangement} · {bk.providerNeighborhood}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0 rounded-2xl bg-[#FBF7F8] px-4 py-2.5 sm:bg-transparent sm:px-0 sm:py-0">
                    <p className="text-lg font-semibold text-[#351923] tabular-nums">
                      {formatCurrency(bk.totalAmountKes, currency)}
                    </p>
                    <p className="text-[11px] text-[#6B5362]">Total ({currency})</p>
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

                {bk.rejectionReason && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                    <strong>Companion note:</strong> {bk.rejectionReason}
                  </p>
                )}

                {bk.cancellationReason && (
                  <p className="text-xs text-[#6B5362] bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl px-3.5 py-2.5">
                    <strong>Cancellation note ({bk.cancelledBy}):</strong> {bk.cancellationReason}
                  </p>
                )}

                {['pending', 'accepted', 'confirmed', 'in_progress'].includes(bk.status) && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/60 border border-emerald-200 rounded-xl px-4 py-3 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Navigation className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                      <div>
                        <p className="font-semibold text-[#25131F]">
                          Live location active (Required after booking)
                        </p>
                        <p className="text-[#43303C] mt-0.5 tabular-nums">
                          {bk.locationSharing.clientLat && bk.locationSharing.clientLng
                            ? `Shared coordinates: ${bk.locationSharing.clientLat.toFixed(4)}, ${bk.locationSharing.clientLng.toFixed(4)} · ${bk.providerNeighborhood}`
                            : `Active for ${bk.providerNeighborhood} · Remains ON until booking ends`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleLocationConsent(bk.id, 'client')}
                      className="h-8 px-3 rounded-lg bg-white border border-emerald-200 hover:border-emerald-400 text-emerald-800 text-xs font-semibold transition-colors whitespace-nowrap self-start sm:self-auto inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Refresh GPS
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#F0EAED]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBookingId(bk.id)}
                      className="h-9 px-3.5 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#25131F] hover:bg-[#FFF8FB]"
                    >
                      View details
                    </button>
                    <button
                      type="button"
                      onClick={() => void startOrOpenConversation(bk.providerId)}
                      className="h-9 px-3.5 rounded-xl border border-[#EFE0E7] text-xs font-medium text-[#25131F] hover:bg-[#FFF8FB] inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#D91F55]" />
                      Message
                    </button>
                    {(bk.status === 'completed' || bk.escrowStatus === 'released') && !bk.reviewSubmitted && (
                      <button
                        type="button"
                        onClick={() => setReviewTarget(bk)}
                        className="h-9 px-3.5 rounded-xl bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55] inline-flex items-center gap-1.5"
                      >
                        <Star className="w-3.5 h-3.5" />
                        Leave review
                      </button>
                    )}
                    {(bk.status === 'completed' || bk.escrowStatus === 'released') && bk.reviewSubmitted && (
                      <span className="text-xs text-emerald-700 font-medium px-2">
                        Review submitted
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancelTargetId(bk.id)}
                        className="h-9 px-3 rounded-xl text-xs font-medium text-[#D91F55] hover:bg-rose-50"
                      >
                        Cancel request
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        openReportModal({
                          targetType: 'booking',
                          targetId: bk.id,
                          targetName: `Booking ${bk.referenceCode} (${bk.providerName})`,
                        })
                      }
                      className="h-9 px-2.5 rounded-xl text-xs text-[#6B5362] hover:text-[#D91F55] inline-flex items-center gap-1"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Dispute
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Booking Details Modal */}
      {detailBooking && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFE0E7] flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#25131F]">
                  Booking {detailBooking.referenceCode}
                </h3>
                <p className={`text-xs font-medium ${BOOKING_STATUS_META[detailBooking.status].textClass}`}>
                  {BOOKING_STATUS_META[detailBooking.status].label} — {BOOKING_STATUS_META[detailBooking.status].description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBookingId(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#6B5362] hover:bg-[#FCE7EF]/60"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="space-y-2.5">
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B5362]">Companion</span>
                  <span className="font-semibold text-[#25131F]">{detailBooking.providerName}{providers.some((provider) => provider.id === detailBooking.providerId && provider.verificationStatus === 'verified') && <BadgeCheck className="ml-1 inline h-4 w-4 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B5362]">Service</span>
                  <span className="font-medium text-[#25131F] text-right">{detailBooking.serviceTitle}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B5362]">Date &amp; time (EAT)</span>
                  <span className="font-medium text-[#25131F] tabular-nums">
                    {formatDate(detailBooking.date)} · {formatTime12h(detailBooking.time)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B5362]">Duration</span>
                  <span className="font-medium text-[#25131F] tabular-nums">{detailBooking.durationHours} hours</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B5362]">Setting</span>
                  <span className="font-medium text-[#25131F]">{detailBooking.meetingArrangement}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B5362]">Venue notes</span>
                  <span className="font-medium text-[#25131F] text-right max-w-[60%]">{detailBooking.venueNotes}</span>
                </div>
                {detailBooking.clientNotes && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#6B5362]">Your note</span>
                    <span className="text-[#43303C] text-right max-w-[60%]">{detailBooking.clientNotes}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-[#EFE0E7] pt-3 space-y-1.5 text-sm">
                <div className="flex justify-between text-[#6B5362]">
                  <span>
                    {formatCurrency(detailBooking.hourlyRateKes, currency)} × {detailBooking.durationHours} hrs
                  </span>
                  <span className="tabular-nums">{formatCurrency(detailBooking.subtotalKes, currency)}</span>
                </div>
                <div className="flex justify-between text-[#6B5362]">
                  <span>Service fee</span>
                  <span className="tabular-nums">{formatCurrency(detailBooking.platformFeeKes, currency)}</span>
                </div>
                <div className="flex justify-between font-semibold text-[#25131F] text-base pt-1">
                  <span>Total ({currency})</span>
                  <span className="tabular-nums">{formatCurrency(detailBooking.totalAmountKes, currency)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Booking Modal */}
      {cancelTargetId && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-[#25131F]">Cancel booking request</h3>
            <p className="text-xs text-[#6B5362] leading-relaxed">
              The companion will be notified immediately. Cancellations made more than 24 hours ahead carry no cancellation hold.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional note (e.g. flight rescheduled)..."
              className="w-full rounded-xl border border-[#EFE0E7] px-3.5 py-2.5 text-sm focus:border-[#F42E85] focus:outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="h-10 px-4 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#25131F]"
              >
                Keep booking
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#D91F55] text-white text-xs font-semibold hover:bg-[#b81746]"
              >
                Confirm cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Verified Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleReviewSubmit}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-2xl font-semibold text-[#25131F]">
              Review {reviewTarget.providerName}
            </h3>
            <p className="text-xs text-[#6B5362]">
              {reviewTarget.serviceTitle} · {formatDate(reviewTarget.date)}
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setReviewRating(n)}
                  className="p-1.5"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    className={`w-7 h-7 ${
                      n <= reviewRating
                        ? 'fill-[#F42E85] text-[#F42E85]'
                        : 'text-[#DFC9D4]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share polite, discreet feedback about your evening..."
              className="w-full rounded-xl border border-[#EFE0E7] px-3.5 py-2.5 text-sm focus:border-[#F42E85] focus:outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="h-10 px-4 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#25131F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#F42E85] text-white text-xs font-semibold hover:bg-[#D91F55]"
              >
                Publish review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
