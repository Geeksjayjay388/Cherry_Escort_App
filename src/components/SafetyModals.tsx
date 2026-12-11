import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCherry } from '../hooks/useCherry';

const REPORT_REASONS = [
  'Boundary violation or disrespectful conduct',
  'Misleading profile details or photos',
  'Suspected solicitation of prohibited services',
  'Payment or cancellation dispute',
  'Off-platform pressure or spam',
  'Other safety concern',
];

export function ReportModal() {
  const { reportTarget, closeReportModal, submitSafetyReport, pushToast } = useCherry();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');

  if (!reportTarget) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = details.trim();
    if (trimmed.length < 5) {
      pushToast({
        title: 'Add report details',
        description: 'Please describe what happened so Trust & Safety can review accurate facts.',
        variant: 'warning',
      });
      return;
    }
    await submitSafetyReport({
      targetType: reportTarget.targetType,
      targetId: reportTarget.targetId,
      targetName: reportTarget.targetName,
      reason,
      details: trimmed,
    });
    setDetails('');
    setReason(REPORT_REASONS[0]);
    closeReportModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE0E7]">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-[#D91F55]" />
            <h3 id="report-modal-title" className="text-base font-semibold text-[#25131F]">
              Report or raise a dispute
            </h3>
          </div>
          <button
            type="button"
            onClick={closeReportModal}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#6B5362] hover:bg-[#FCE7EF]/60 hover:text-[#25131F] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl px-4 py-3 text-sm">
            <span className="text-[#6B5362]">Regarding: </span>
            <span className="font-semibold text-[#25131F]">{reportTarget.targetName}</span>
            <span className="text-[#6B5362]"> · {reportTarget.targetType}</span>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#25131F] mb-1.5">
              Reason for report
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#EFE0E7] bg-white px-3.5 text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#25131F] mb-1.5">
              Additional context (confidential)
            </label>
            <textarea
              rows={4}
              required
              minLength={5}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe what happened, including any relevant date, venue, or message details..."
              className="w-full rounded-xl border border-[#EFE0E7] bg-white px-3.5 py-2.5 text-sm text-[#25131F] placeholder:text-[#9C8492] focus:border-[#F42E85] focus:outline-none resize-none"
            />
          </div>

          <p className="text-xs text-[#6B5362] leading-relaxed">
            Your report is private and immediately logged with Cherry Trust &amp; Safety. Cherry strictly prohibits coercion, non-consensual activity, or illegal services.
          </p>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeReportModal}
              className="h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm font-medium text-[#25131F] hover:bg-[#FFF8FB] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-[#D91F55] text-white text-sm font-medium hover:bg-[#b81746] transition-colors"
            >
              Submit report
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EmergencyModal() {
  const { emergencyModalOpen, setEmergencyModalOpen, userAccount, pushToast, logout } = useCherry();
  const [checkInSent, setCheckInSent] = useState(false);
  const [timerActive, setTimerActive] = useState(false);

  if (!emergencyModalOpen) return null;

  const trustedName = userAccount?.trustedContact?.name || '';
  const trustedPhone = userAccount?.trustedContact?.phone || '';

  const handleCheckIn = () => {
    setCheckInSent(true);
    pushToast({
      title: 'Safety check-in logged',
      description: trustedName
        ? `Prepared alert for ${trustedName} (${trustedPhone}).`
        : 'Logged discreet safety check-in. Add a trusted contact anytime in Profile settings.',
      variant: 'success',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/70 backdrop-blur-xs p-0 sm:p-4">
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="safety-modal-title"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#25131F] text-white">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-[#FF8DB7]" />
            <h3 id="safety-modal-title" className="text-base font-semibold">
              Safety &amp; emergency assistance
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setEmergencyModalOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Close safety panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#D91F55] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#25131F]">Immediate danger in Kenya?</p>
                <p className="text-xs text-[#6B5362] mt-1 leading-relaxed">
                  Call Kenya Police / Emergency dispatch directly at 999 or 112.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href="tel:999"
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#D91F55] text-white text-xs font-semibold hover:bg-[#b81746] transition-colors"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Call 999
                  </a>
                  <a
                    href="tel:112"
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-rose-300 bg-white text-[#D91F55] text-xs font-semibold hover:bg-rose-50 transition-colors"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Call 112
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#EFE0E7] border border-[#EFE0E7] rounded-xl overflow-hidden">
            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#25131F]">Notify trusted contact</p>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  {trustedName ? `${trustedName} · ${trustedPhone}` : 'No contact configured yet'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCheckIn}
                className="h-10 px-3.5 rounded-lg bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold hover:bg-[#f9d6e4] transition-colors whitespace-nowrap shrink-0"
              >
                {checkInSent ? (
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Logged
                  </span>
                ) : (
                  'Check-in'
                )}
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#25131F]">60-minute safety timer</p>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  {timerActive
                    ? 'Active · Prompts check-in in 60 min'
                    : 'Prompts a discreet status confirmation'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTimerActive((v) => !v);
                  pushToast({
                    title: !timerActive ? 'Safety timer armed' : 'Safety timer cancelled',
                    variant: 'info',
                  });
                }}
                className={`h-10 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  timerActive
                    ? 'bg-[#25131F] text-white'
                    : 'border border-[#EFE0E7] text-[#25131F] hover:bg-[#FFF8FB]'
                }`}
              >
                {timerActive ? 'Active' : 'Start timer'}
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#25131F]">Discreet quick lock</p>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  Immediately sign out of this session
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmergencyModalOpen(false);
                  void logout();
                }}
                className="h-10 px-3.5 rounded-lg border border-[#EFE0E7] text-xs font-semibold text-[#25131F] hover:bg-[#FFF8FB] transition-colors whitespace-nowrap shrink-0"
              >
                Lock now
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#6B5362] text-center">
            cherry Kenya · 18+ adults · Consent &amp; mutual respect standards
          </p>
        </div>
      </div>
    </div>
  );
}
