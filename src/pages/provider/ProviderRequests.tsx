import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  formatCurrency,
  formatDate,
  formatRelativeTime,
  formatTime12h,
} from '../../utils/format';
import { SafeImage } from '../../components/SafeImage';

const QUICK_DECLINE_REASONS = [
  'Unavailable for the requested date and time.',
  'Prefer a longer advance notice window for this engagement.',
  'Outside my listed Miami service areas.',
  'Schedule already fully booked this week.',
];

export function ProviderRequests() {
  const {
    state,
    activeProvider,
    acceptBookingRequest,
    rejectBookingRequest,
    navigateProvider,
    switchRole,
  } = useCherry();

  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const pendingRequests = useMemo(
    () =>
      state.bookings.filter(
        (b) => b.providerId === activeProvider.id && b.status === 'pending'
      ),
    [state.bookings, activeProvider.id]
  );

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalId) return;
    rejectBookingRequest(rejectModalId, rejectReason);
    setRejectModalId(null);
    setRejectReason('');
  };

  const openChatForClient = (clientId: string) => {
    const conv = state.conversations.find(
      (c) => c.clientId === clientId && c.providerId === activeProvider.id
    );
    navigateProvider('messages', { conversationId: conv?.id });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F]">
            Incoming requests
          </h1>
          <p className="text-sm text-[#6B5362] mt-1">
            Reviewing requests for <strong className="text-[#25131F]">{activeProvider.displayName}</strong> · Accepting or declining updates the client’s dashboard and notifications immediately.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#D91F55] tabular-nums">
          {pendingRequests.length} awaiting review
        </span>
      </div>

      {pendingRequests.length === 0 ? (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#25131F]">
            Queue is clear
          </h2>
          <p className="text-sm text-[#6B5362] max-w-md mx-auto">
            No pending requests right now for {activeProvider.displayName}. Want to test the synchronized booking workflow? Switch to Client view and submit a booking request.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => switchRole('client')}
              className="h-11 px-5 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
            >
              Switch to Client view
            </button>
            <button
              type="button"
              onClick={() => navigateProvider('bookings')}
              className="h-11 px-5 rounded-xl border border-[#EFE0E7] text-sm font-medium text-[#25131F] hover:bg-[#FFF8FB]"
            >
              View upcoming bookings
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {pendingRequests.map((req) => (
            <article
              key={req.id}
              className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  {req.clientAvatar ? (
                    <SafeImage
                      src={req.clientAvatar}
                      alt={req.clientName}
                      fallbackName={req.clientName}
                      className="w-14 h-14 rounded-2xl shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-[#25131F] text-white font-display text-xl font-semibold flex items-center justify-center shrink-0">
                      {req.clientInitials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-[#6B5362] tabular-nums">
                      <span className="font-semibold text-amber-700">Pending</span> ·{' '}
                      {req.referenceCode} · Received {formatRelativeTime(req.createdAt)}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#25131F] mt-0.5">
                      {req.clientName}
                    </h2>
                    <p className="text-sm font-medium text-[#43303C] mt-0.5">
                      {req.serviceTitle}
                    </p>
                  </div>
                </div>

                <div className="sm:text-right shrink-0 bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl px-4 py-3">
                  <p className="text-[11px] text-[#6B5362]">Expected net earnings</p>
                  <p className="font-mono text-2xl font-semibold text-[#25131F] tabular-nums">
                    {formatCurrency(req.providerPayout)}
                  </p>
                  <p className="text-[11px] text-[#6B5362] tabular-nums">
                    Gross {formatCurrency(req.subtotal)} · Simulated
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-[#EFE0E7] text-sm">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#F42E85] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#6B5362]">Date</p>
                    <p className="font-medium text-[#25131F] tabular-nums">
                      {formatDate(req.date)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#F42E85] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#6B5362]">Time &amp; duration</p>
                    <p className="font-medium text-[#25131F] tabular-nums">
                      {formatTime12h(req.time)} · {req.durationHours} hours
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#F42E85] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-[#6B5362]">Meeting arrangement</p>
                    <p className="font-medium text-[#25131F]">{req.meetingArrangement}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <p className="text-[#43303C]">
                  <span className="text-xs font-semibold text-[#6B5362] mr-2">Proposed venue:</span>
                  {req.venueNotes}
                </p>
                {req.clientNotes && (
                  <p className="text-[#43303C] bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl px-4 py-3 text-xs leading-relaxed">
                    <strong className="text-[#25131F]">Client note:</strong> “{req.clientNotes}”
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openChatForClient(req.clientId)}
                  className="h-11 px-4 rounded-xl border border-[#EFE0E7] hover:border-[#F42E85] text-xs font-semibold text-[#25131F] inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4 text-[#D91F55]" />
                  Message {req.clientName.split(' ')[0]}
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setRejectModalId(req.id)}
                    className="flex-1 sm:flex-none h-11 px-5 rounded-xl border border-[#EFE0E7] hover:border-rose-300 text-xs font-semibold text-[#D91F55] inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <X className="w-4 h-4" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => acceptBookingRequest(req.id)}
                    className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    Accept &amp; confirm
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Optional Rejection Reason Modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-semibold text-[#25131F]">Decline booking request</h3>
            <p className="text-xs text-[#6B5362]">
              Share an optional courteous note. The client will be notified immediately.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DECLINE_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRejectReason(r)}
                  className="text-left text-[11px] px-2.5 py-1.5 rounded-lg border border-[#EFE0E7] hover:border-[#F42E85] text-[#43303C] bg-[#FFF8FB]"
                >
                  {r}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Optional custom note..."
              className="w-full rounded-xl border border-[#EFE0E7] px-3.5 py-2.5 text-sm focus:border-[#F42E85] focus:outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalId(null)}
                className="h-10 px-4 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#25131F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-[#D91F55] text-white text-xs font-semibold hover:bg-[#b81746]"
              >
                Confirm decline
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
