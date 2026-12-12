import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCherry } from '../hooks/useCherry';
import { Booking, ProviderService } from '../types';
import {
  formatCurrency,
  formatCurrencyDual,
  formatDate,
  formatTime12h,
  getPrimaryPhoto,
  getUpcomingDates,
} from '../utils/format';
import { SafeImage } from './SafeImage';

const ARRANGEMENTS: Booking['meetingArrangement'][] = [
  'Fine Dining',
  'Public Venue',
  'Private Event / Gala',
  'Hotel Lounge',
  'Safari / Excursion',
];

const STEPS = ['Service', 'Date', 'Time', 'Duration', 'Review', 'Submitted'];

export function BookingWizardModal() {
  const {
    providers,
    currency,
    bookingModalProviderId,
    closeBookingModal,
    submitBookingRequest,
    navigateClient,
    startOrOpenConversation,
  } = useCherry();

  const provider = providers.find((p) => p.id === bookingModalProviderId) ?? null;

  const upcomingDates = useMemo(() => getUpcomingDates(14), []);

  const [step, setStep] = useState(0);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDates[1]?.iso ?? '');
  const [selectedTime, setSelectedTime] = useState<string>('19:30');
  const [durationHours, setDurationHours] = useState<number>(2);
  const [arrangement, setArrangement] = useState<Booking['meetingArrangement']>('Fine Dining');
  const [venueNotes, setVenueNotes] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [policyAccepted, setPolicyAccepted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  if (!provider) return null;

  const fallbackService: ProviderService | undefined = provider.startingPriceKes > 0
    ? {
        id: `companion-session-${provider.id}`,
        title: 'Companion session',
        category: 'Companionship',
        description: 'A companion session at the listed hourly rate.',
        hourlyRateKes: provider.startingPriceKes,
        minHours: 1,
      }
    : undefined;
  const activeService =
    provider.services.find((s) => s.id === selectedServiceId) ?? provider.services[0] ?? fallbackService;

  const effectiveDuration = Math.max(durationHours, activeService?.minHours ?? 2);
  const hourlyRateKes = activeService?.hourlyRateKes ?? provider.startingPriceKes;
  const subtotalKes = hourlyRateKes * effectiveDuration;
  const platformFeeKes = Math.round(subtotalKes * 0.12);
  const totalAmountKes = subtotalKes + platformFeeKes;

  const selectedDayShort =
    upcomingDates.find((d) => d.iso === selectedDate)?.dayShort ?? 'Fri';
  const dayAvail = provider.availability.find((a) => a.day === selectedDayShort);
  const timeSlots =
    dayAvail && dayAvail.enabled && dayAvail.slots.length > 0
      ? dayAvail.slots
      : ['13:00', '17:00', '18:30', '19:30', '20:30'];

  const handleResetAndClose = (skipHistoryBack = false) => {
    setStep(0);
    setSelectedServiceId('');
    setVenueNotes('');
    setClientNotes('');
    setCreatedBooking(null);
    closeBookingModal(skipHistoryBack);
  };

  const handleSubmit = async () => {
    if (!activeService || !policyAccepted || submitting) return;
    setSubmitting(true);
    try {
      const booking = await submitBookingRequest({
        providerId: provider.id,
        serviceId: activeService.id,
        date: selectedDate,
        time: selectedTime,
        durationHours: effectiveDuration,
        meetingArrangement: arrangement,
        venueNotes,
        clientNotes,
      });
      if (booking) {
        setCreatedBooking(booking);
        setStep(5);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/65 backdrop-blur-xs p-0 sm:p-4">
      <div
        className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-wizard-title"
      >
        <div className="px-6 py-4 border-b border-[#EFE0E7] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={getPrimaryPhoto(provider)}
              alt={provider.displayName}
              fallbackName={provider.displayName}
              className="w-10 h-10 rounded-full shrink-0"
            />
            <div className="min-w-0">
              <h3
                id="booking-wizard-title"
                className="text-sm font-semibold text-[#25131F] truncate inline-flex items-center gap-1"
              >
                Request booking · {provider.displayName}
                {provider.verificationStatus === 'verified' && (
                  <BadgeCheck className="w-4 h-4 text-[#1D9BF0] shrink-0" aria-label="Verified companion" />
                )}
              </h3>
              <p className="text-xs text-[#6B5362]">
                Step {step + 1} of 6 · {STEPS[step]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleResetAndClose()}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#6B5362] hover:bg-[#FCE7EF]/60 hover:text-[#25131F]"
            aria-label="Close booking wizard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="h-1 bg-[#FCE7EF] w-full shrink-0">
          <div
            className="h-full bg-[#F42E85] transition-all duration-300"
            style={{ width: `${((step + 1) / 6) * 100}%` }}
          />
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h4 className="font-display text-2xl font-semibold text-[#25131F]">
                  Choose a service
                </h4>
                <p className="text-sm text-[#6B5362] mt-1">
                  All offerings reflect platonic social companionship and event hosting across Kenya.
                </p>
              </div>
              <div className="space-y-3">
                {provider.services.length > 0 ? provider.services.map((srv) => {
                  const selected = activeService?.id === srv.id;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(srv.id);
                        setDurationHours((prev) => Math.max(prev, srv.minHours));
                      }}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        selected
                          ? 'border-[#F42E85] bg-[#FFF8FB]'
                          : 'border-[#EFE0E7] bg-white hover:border-[#FF8DB7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-[#25131F]">{srv.title}</p>
                          <p className="text-xs text-[#6B5362] mt-0.5">
                            {srv.category} · Minimum {srv.minHours} hrs
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-[#25131F] tabular-nums whitespace-nowrap">
                          {formatCurrency(srv.hourlyRateKes, currency)}/hr
                        </p>
                      </div>
                      <p className="text-xs text-[#6B5362] mt-2 leading-relaxed">
                        {srv.description}
                      </p>
                    </button>
                  );
                }) : activeService ? (
                  <button
                    type="button"
                    onClick={() => setSelectedServiceId(activeService.id)}
                    className="w-full rounded-xl border border-[#F42E85] bg-[#FFF8FB] p-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#25131F]">{activeService.title}</p>
                        <p className="mt-1 text-xs text-[#6B5362]">Hourly rate set by this companion</p>
                      </div>
                      <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-[#25131F]">
                        {formatCurrency(activeService.hourlyRateKes, currency)}/hr
                      </p>
                    </div>
                  </button>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    This companion has not set an hourly rate yet, so booking is unavailable.
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h4 className="font-display text-2xl font-semibold text-[#25131F]">
                  Select a date
                </h4>
                <p className="text-sm text-[#6B5362] mt-1">
                  Highlighted days match {provider.displayName}’s weekly availability.
                </p>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {upcomingDates.map((d) => {
                  const avail = provider.availability.find((a) => a.day === d.dayShort);
                  const isOpen = avail ? avail.enabled : true;
                  const isSelected = selectedDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setSelectedDate(d.iso)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        isSelected
                          ? 'border-[#F42E85] bg-[#F42E85] text-white'
                          : isOpen
                          ? 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#F42E85]'
                          : 'border-[#EFE0E7] bg-[#F7F1F4] text-[#9C8492]'
                      }`}
                    >
                      <p className="text-[11px] font-medium opacity-85">{d.dayShort}</p>
                      <p className="text-lg font-semibold tabular-nums mt-0.5">{d.dayNum}</p>
                      <p className="text-[10px] opacity-80">{d.monthShort}</p>
                      {!isOpen && !isSelected && (
                        <p className="text-[9px] mt-0.5">By request</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h4 className="font-display text-2xl font-semibold text-[#25131F]">
                  Choose start time
                </h4>
                <p className="text-sm text-[#6B5362] mt-1">
                  {formatDate(selectedDate)} · Nairobi East Africa Time (EAT)
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {timeSlots.map((slot) => {
                  const isSelected = selectedTime === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedTime(slot)}
                      className={`h-12 px-4 rounded-xl border text-sm font-medium tabular-nums inline-flex items-center justify-center gap-2 transition-colors ${
                        isSelected
                          ? 'border-[#F42E85] bg-[#FCE7EF] text-[#D91F55] font-semibold'
                          : 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#FF8DB7]'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                      {formatTime12h(slot)}
                    </button>
                  );
                })}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6B5362] mb-1.5">
                  Or request a custom start time
                </label>
                <input
                  type="time"
                  value={selectedTime}
                  onChange={(e) => setSelectedTime(e.target.value)}
                  className="h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm text-[#25131F] tabular-nums focus:border-[#F42E85] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h4 className="font-display text-2xl font-semibold text-[#25131F]">
                  Duration &amp; arrangement
                </h4>
                <p className="text-sm text-[#6B5362] mt-1">
                  Select engagement length and proposed public hospitality venue.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-2">
                  Duration (min {activeService?.minHours ?? 2} hrs)
                </label>
                <div className="flex flex-wrap gap-2">
                  {provider.durations.map((hrs) => {
                    const disabled = hrs < (activeService?.minHours ?? 2);
                    const isSelected = effectiveDuration === hrs;
                    return (
                      <button
                        key={hrs}
                        type="button"
                        disabled={disabled}
                        onClick={() => setDurationHours(hrs)}
                        className={`h-11 px-4 rounded-xl border text-sm font-medium tabular-nums transition-colors ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed border-[#EFE0E7] bg-[#F7F1F4]'
                            : isSelected
                            ? 'border-[#F42E85] bg-[#F42E85] text-white'
                            : 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#FF8DB7]'
                        }`}
                      >
                        {hrs} hours
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-2">
                  Meeting setting
                </label>
                <div className="flex flex-wrap gap-2">
                  {ARRANGEMENTS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setArrangement(item)}
                      className={`h-10 px-3.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                        arrangement === item
                          ? 'border-[#25131F] bg-[#25131F] text-white'
                          : 'border-[#EFE0E7] bg-white text-[#25131F] hover:border-[#FF8DB7]'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                  Proposed venue or area notes
                </label>
                <input
                  type="text"
                  value={venueNotes}
                  onChange={(e) => setVenueNotes(e.target.value)}
                  placeholder={`e.g. Rooftop terrace restaurant in ${provider.neighborhood}`}
                  className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                  Personal introduction / dress code note (optional)
                </label>
                <textarea
                  rows={3}
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  placeholder="Share dress code, reservation name, or any helpful context..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none resize-none"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h4 className="font-display text-2xl font-semibold text-[#25131F]">
                  Review booking request
                </h4>
                <p className="text-sm text-[#6B5362] mt-1">
                  Rates shown in {currency} ({formatCurrencyDual(totalAmountKes, currency)}).
                </p>
              </div>

              <div className="rounded-2xl border border-[#EFE0E7] bg-[#FFF8FB] p-5 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B5362]">Companion</span>
                  <span className="font-semibold text-[#25131F] text-right">
                    {provider.displayName} · {provider.neighborhood}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B5362]">Service</span>
                  <span className="font-semibold text-[#25131F] text-right">
                    {activeService?.title}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B5362] inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Date &amp; time
                  </span>
                  <span className="font-medium text-[#25131F] text-right tabular-nums">
                    {formatDate(selectedDate)} · {formatTime12h(selectedTime)}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B5362] inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Duration
                  </span>
                  <span className="font-medium text-[#25131F] tabular-nums">
                    {effectiveDuration} hours
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B5362] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Arrangement
                  </span>
                  <span className="font-medium text-[#25131F] text-right">
                    {arrangement}
                    {venueNotes ? ` — ${venueNotes}` : ''}
                  </span>
                </div>

                <div className="border-t border-[#EFE0E7] pt-3 mt-3 space-y-2">
                  <div className="flex justify-between text-[#6B5362]">
                    <span>
                      {formatCurrency(hourlyRateKes, currency)} × {effectiveDuration} hrs
                    </span>
                    <span className="tabular-nums">{formatCurrency(subtotalKes, currency)}</span>
                  </div>
                  <div className="flex justify-between text-[#6B5362]">
                    <span>Concierge service fee (12%)</span>
                    <span className="tabular-nums">{formatCurrency(platformFeeKes, currency)}</span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-[#25131F] pt-1">
                    <span>Estimated total</span>
                    <span className="tabular-nums">{formatCurrency(totalAmountKes, currency)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#EFE0E7] p-4 space-y-2 text-xs text-[#6B5362]">
                <p className="font-semibold text-[#25131F] inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#F42E85]" />
                  Cancellation, location &amp; escrow safety
                </p>
                <p className="leading-relaxed">{provider.cancellationPolicy}</p>
                <p className="leading-relaxed text-[#25131F] font-medium">
                  Live location sharing is automatically force-enabled as soon as your booking is submitted, and any agreed payment is held safely by Cherry until the service is completed.
                </p>
              </div>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 h-4.5 w-4.5 accent-[#F42E85]"
                />
                <span className="text-xs text-[#6B5362] leading-relaxed">
                  I agree to respect {provider.displayName}’s stated service boundaries, automatic post-booking location sharing, and Cherry’s adult 18+ consent standards.
                </span>
              </label>
            </div>
          )}

          {step === 5 && createdBooking && (
            <div className="py-6 text-center space-y-5 max-w-md mx-auto">
              <div className="w-14 h-14 rounded-full bg-[#FCE7EF] text-[#D91F55] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-700 mb-1">
                  Status: Pending review · Live location active · {createdBooking.referenceCode}
                </p>
                <h4 className="font-display text-3xl font-semibold text-[#25131F]">
                  Booking &amp; location active
                </h4>
                <p className="text-sm text-[#6B5362] mt-2 leading-relaxed">
                  Your booking request for <strong className="text-[#25131F]">{createdBooking.serviceTitle}</strong> has been sent to {provider.displayName}. Live location sharing is now enabled. Text directly in chat to agree on details and handle protected escrow payment.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleResetAndClose(true);
                    navigateClient('bookings');
                  }}
                  className="flex-1 h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm font-medium text-[#25131F] hover:bg-[#FFF8FB]"
                >
                  View my bookings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pid = provider.id;
                    handleResetAndClose(true);
                    void startOrOpenConversation(
                      pid,
                      `Hi ${provider.displayName.split(' ')[0]}, I just sent booking request ${createdBooking.referenceCode}.`
                    );
                  }}
                  className="flex-1 h-11 px-4 rounded-xl bg-[#25131F] text-white text-sm font-medium hover:bg-[#3a1f31]"
                >
                  Message {provider.displayName.split(' ')[0]}
                </button>
              </div>
            </div>
          )}
        </div>

        {step < 5 && (
          <div className="px-6 py-4 border-t border-[#EFE0E7] bg-white flex items-center justify-between gap-4 shrink-0">
            <div>
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm font-medium text-[#25131F] hover:bg-[#FFF8FB] inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <div className="text-xs text-[#6B5362] tabular-nums">
                  From{' '}
                  <span className="font-semibold text-[#25131F]">
                    {formatCurrency(subtotalKes, currency)}
                  </span>
                </div>
              )}
            </div>

            {step < 4 ? (
              <button
                type="button"
                disabled={step === 0 && !activeService}
                onClick={() => setStep((s) => s + 1)}
                className="h-11 px-6 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!policyAccepted || submitting}
                onClick={handleSubmit}
                className="h-11 px-6 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-45 text-white text-sm font-semibold transition-colors"
              >
                {submitting ? 'Submitting...' : 'Submit booking request'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
