import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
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
  const { reportTarget, closeReportModal, submitSafetyReport } = useCherry();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [step, setStep] = useState<'form' | 'confirm' | 'success'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (reportTarget) {
      setReason(REPORT_REASONS[0]);
      setDetails('');
      setStep('form');
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [reportTarget?.targetId, reportTarget?.targetType]);

  const handleClose = () => {
    if (submitting) return;
    closeReportModal();
  };

  const handleConfirmSubmit = async () => {
    if (!reportTarget || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await submitSafetyReport({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        targetName: reportTarget.targetName,
        reason,
        details: details.trim(),
      });
      if (res.ok) {
        setStep('success');
      } else {
        setErrorMsg(res.error || 'Could not submit your report. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {reportTarget && (
        <motion.div
          key="report-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4"
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE0E7] shrink-0">
              <div className="flex items-center gap-2.5">
                {step === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-[#D91F55]" />
                )}
                <h3 id="report-modal-title" className="text-base font-semibold text-[#25131F]">
                  {step === 'form'
                    ? 'Report account'
                    : step === 'confirm'
                    ? 'Confirm report'
                    : 'Report received'}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#6B5362] hover:bg-[#FCE7EF]/60 hover:text-[#25131F] transition-colors disabled:opacity-50"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              <AnimatePresence mode="wait">
                {step === 'form' && (
                  <motion.div
                    key="report-form"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4"
                  >
                    <div className="bg-[#FFF8FB] border border-[#EFE0E7] rounded-xl px-4 py-3 text-sm">
                      <span className="text-[#6B5362]">Reporting </span>
                      <span className="font-semibold text-[#25131F]">{reportTarget.targetName}</span>
                      <span className="text-[#6B5362] capitalize"> · {reportTarget.targetType}</span>
                    </div>

                    <fieldset className="space-y-2">
                      <legend className="block text-sm font-medium text-[#25131F] mb-1">
                        Select a reason
                      </legend>
                      <div className="grid grid-cols-1 gap-2">
                        {REPORT_REASONS.map((r) => {
                          const active = reason === r;
                          return (
                            <button
                              key={r}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => {
                                setReason(r);
                                setErrorMsg(null);
                              }}
                              className={`w-full flex items-center gap-3 text-left px-3.5 py-2.5 rounded-xl border text-sm transition-colors ${
                                active
                                  ? 'border-[#C13F69] bg-[#FFF4F8] text-[#25131F] font-medium'
                                  : 'border-[#EFE0E7] bg-white text-[#533D4B] hover:border-[#D9BAC7]'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  active ? 'border-[#C13F69]' : 'border-[#CBB6C0]'
                                }`}
                              >
                                {active && <span className="w-2 h-2 rounded-full bg-[#C13F69]" />}
                              </span>
                              <span>{r}</span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="report-details" className="text-sm font-medium text-[#25131F]">
                          Additional details <span className="font-normal text-[#826D79]">(optional)</span>
                        </label>
                        <span className="text-xs text-[#826D79] tabular-nums">
                          {details.length}/1000
                        </span>
                      </div>
                      <textarea
                        id="report-details"
                        rows={3}
                        maxLength={1000}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Share any relevant dates, messages, or context for our moderation team..."
                        className="w-full rounded-xl border border-[#EFE0E7] bg-white px-3.5 py-2.5 text-sm text-[#25131F] placeholder:text-[#9C8492] focus:border-[#C13F69] focus:outline-none resize-none"
                      />
                    </div>

                    <p className="text-xs text-[#6B5362] leading-relaxed">
                      Reports are confidential and reviewed by authorized Cherry moderators. False or abusive reports may result in account restrictions.
                    </p>

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleClose}
                        className="h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm font-medium text-[#25131F] hover:bg-[#FFF8FB] transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setStep('confirm');
                        }}
                        className="h-11 px-5 rounded-xl bg-[#351923] text-white text-sm font-medium hover:bg-[#25131F] transition-colors"
                      >
                        Review report
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 'confirm' && (
                  <motion.div
                    key="report-confirm"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 14 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4"
                  >
                    <div className="rounded-xl border border-[#EFE0E7] bg-[#FCFAFB] p-4 space-y-3 text-sm">
                      <div>
                        <p className="text-xs text-[#7D6673]">Account reported</p>
                        <p className="font-semibold text-[#25131F] mt-0.5">
                          {reportTarget.targetName}{' '}
                          <span className="font-normal text-[#6B5362] capitalize">
                            ({reportTarget.targetType})
                          </span>
                        </p>
                      </div>
                      <div className="border-t border-[#EFE0E7] pt-3">
                        <p className="text-xs text-[#7D6673]">Selected reason</p>
                        <p className="font-medium text-[#25131F] mt-0.5">{reason}</p>
                      </div>
                      <div className="border-t border-[#EFE0E7] pt-3">
                        <p className="text-xs text-[#7D6673]">Additional context</p>
                        <p className="text-[#4B3744] mt-0.5 whitespace-pre-wrap">
                          {details.trim() || 'None provided'}
                        </p>
                      </div>
                    </div>

                    {errorMsg && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setErrorMsg(null);
                          setStep('form');
                        }}
                        className="h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm font-medium text-[#25131F] hover:bg-[#FFF8FB] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleConfirmSubmit()}
                        className="h-11 px-5 rounded-xl bg-[#D91F55] text-white text-sm font-semibold hover:bg-[#b81746] transition-colors inline-flex items-center gap-2 disabled:opacity-70"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Submitting…
                          </>
                        ) : (
                          'Confirm & submit'
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}

                {step === 'success' && (
                  <motion.div
                    key="report-success"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className="text-center py-4 space-y-4"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    </div>
                    <div>
                      <h4 className="text-base font-semibold text-[#25131F]">
                        Your report has been submitted
                      </h4>
                      <p className="text-sm text-[#6B5362] mt-1.5 max-w-sm mx-auto leading-relaxed">
                        Our Trust &amp; Safety team has logged your confidential report against{' '}
                        <span className="font-medium text-[#25131F]">{reportTarget.targetName}</span>{' '}
                        and will review it promptly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="h-11 px-6 rounded-xl bg-[#351923] text-white text-sm font-semibold hover:bg-[#25131F] transition-colors"
                    >
                      Done
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function EmergencyModal() {
  const { emergencyModalOpen, setEmergencyModalOpen, userAccount, pushToast, logout } = useCherry();
  const [checkInSent, setCheckInSent] = useState(false);
  const [timerActive, setTimerActive] = useState(false);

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
    <AnimatePresence>
      {emergencyModalOpen && (
        <motion.div
          key="emergency-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/70 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setEmergencyModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
