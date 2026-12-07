import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PhoneCall,
  Shield,
  ShieldAlert,
  Sparkles,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useCherry } from '../hooks/useCherry';
import { SafeImage } from './SafeImage';
import { getPrimaryPhoto } from '../utils/format';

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

  if (!reportTarget) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSafetyReport({
      targetType: reportTarget.targetType,
      targetId: reportTarget.targetId,
      targetName: reportTarget.targetName,
      reason,
      details: details.trim() || 'Submitted via Cherry Trust & Safety form.',
    });
    setDetails('');
    setReason(REPORT_REASONS[0]);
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
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe what happened, including any relevant date, venue, or message details..."
              className="w-full rounded-xl border border-[#EFE0E7] bg-white px-3.5 py-2.5 text-sm text-[#25131F] placeholder:text-[#9C8492] focus:border-[#F42E85] focus:outline-none resize-none"
            />
          </div>

          <p className="text-xs text-[#6B5362] leading-relaxed">
            Your report is private and immediately logged into the Admin Trust &amp; Safety queue in this prototype. Cherry strictly prohibits coercion, non-consensual activity, or illegal services.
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
  const { emergencyModalOpen, setEmergencyModalOpen, activeClient, pushToast, logout } = useCherry();
  const [checkInSent, setCheckInSent] = useState(false);
  const [timerActive, setTimerActive] = useState(false);

  if (!emergencyModalOpen) return null;

  const handleCheckIn = () => {
    setCheckInSent(true);
    pushToast({
      title: 'Simulated safety check-in sent',
      description: activeClient.trustedContact.name
        ? `Notified ${activeClient.trustedContact.name} (prototype demonstration).`
        : 'Logged discreet safety check-in (add a trusted contact in Profile settings).',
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
                <p className="text-sm font-semibold text-[#25131F]">Immediate danger?</p>
                <p className="text-xs text-[#6B5362] mt-1 leading-relaxed">
                  Call your local emergency dispatch directly (911 in the US). Prototype controls below simulate in-app check-in workflows and do not place live emergency calls.
                </p>
                <a
                  href="tel:911"
                  className="mt-3 inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#D91F55] text-white text-xs font-semibold hover:bg-[#b81746] transition-colors"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  Dial 911 (device dialer)
                </a>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#EFE0E7] border border-[#EFE0E7] rounded-xl overflow-hidden">
            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#25131F]">Notify trusted contact</p>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  {activeClient.trustedContact.name
                    ? `${activeClient.trustedContact.name} · ${activeClient.trustedContact.phone}`
                    : 'No contact configured yet'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCheckIn}
                className="h-10 px-3.5 rounded-lg bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold hover:bg-[#f9d6e4] transition-colors whitespace-nowrap shrink-0"
              >
                {checkInSent ? (
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Sent
                  </span>
                ) : (
                  'Send check-in'
                )}
              </button>
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#25131F]">60-minute safety timer</p>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  {timerActive
                    ? 'Active (simulated) · Prompts check-in in 60 min'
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
                  Immediately sign out to the welcome screen
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmergencyModalOpen(false);
                  logout();
                }}
                className="h-10 px-3.5 rounded-lg border border-[#EFE0E7] text-xs font-semibold text-[#25131F] hover:bg-[#FFF8FB] transition-colors whitespace-nowrap shrink-0"
              >
                Lock now
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#6B5362] text-center">
            24/7 Trust &amp; Safety prototype line · Adult 18+ consent-first guidelines
          </p>
        </div>
      </div>
    </div>
  );
}

export function RoleSwitcherModal() {
  const {
    state,
    roleSwitcherOpen,
    setRoleSwitcherOpen,
    switchRole,
    activeClient,
    activeProvider,
    pendingAdminVerificationsCount,
    openAdminReportsCount,
  } = useCherry();

  if (!roleSwitcherOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/60 backdrop-blur-xs p-0 sm:p-4">
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-switcher-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE0E7]">
          <div>
            <h3 id="role-switcher-title" className="text-base font-semibold text-[#25131F]">
              Switch demo experience
            </h3>
            <p className="text-xs text-[#6B5362] mt-0.5">
              All bookings, messages, and notifications stay synchronized locally.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRoleSwitcherOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#6B5362] hover:bg-[#FCE7EF]/60 hover:text-[#25131F] transition-colors"
            aria-label="Close switcher"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {/* Client Role */}
          <button
            type="button"
            onClick={() => switchRole('client')}
            className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 ${
              state.activeRole === 'client'
                ? 'border-[#F42E85] bg-[#FFF8FB]'
                : 'border-[#EFE0E7] hover:border-[#FF8DB7]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#25131F] text-white flex items-center justify-center font-semibold text-sm shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#25131F]">
                  Client experience · {activeClient.displayName}
                </p>
                <p className="text-xs text-[#6B5362] mt-0.5 truncate">
                  Discover companions, explore Miami map, book, and message
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#F42E85] shrink-0" />
          </button>

          {/* Provider Role */}
          <div
            className={`rounded-xl border p-4 space-y-3 ${
              state.activeRole === 'provider'
                ? 'border-[#F42E85] bg-[#FFF8FB]'
                : 'border-[#EFE0E7]'
            }`}
          >
            <button
              type="button"
              onClick={() => switchRole('provider', activeProvider.id)}
              className="w-full text-left flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#FCE7EF] text-[#D91F55] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#25131F]">
                    Service provider portal
                  </p>
                  <p className="text-xs text-[#6B5362] mt-0.5">
                    Manage requests, edit photos &amp; services, review simulated earnings
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#F42E85] shrink-0" />
            </button>

            <div className="pt-2 border-t border-[#EFE0E7]">
              <p className="text-xs text-[#6B5362] mb-2">
                Select which companion account to manage:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {state.providers.map((p) => {
                  const pendingCount = state.bookings.filter(
                    (b) => b.providerId === p.id && b.status === 'pending'
                  ).length;
                  const isCurrent =
                    state.activeRole === 'provider' && state.activeProviderId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => switchRole('provider', p.id)}
                      className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors ${
                        isCurrent
                          ? 'border-[#F42E85] bg-white'
                          : 'border-[#EFE0E7] bg-white hover:border-[#FF8DB7]'
                      }`}
                    >
                      <SafeImage
                        src={getPrimaryPhoto(p)}
                        alt={p.displayName}
                        fallbackName={p.displayName}
                        className="w-8 h-8 rounded-full shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#25131F] truncate">
                          {p.displayName}
                        </p>
                        <p className="text-[11px] text-[#6B5362] truncate">
                          {pendingCount > 0 ? (
                            <span className="text-[#D91F55] font-medium">
                              {pendingCount} pending request{pendingCount > 1 ? 's' : ''}
                            </span>
                          ) : (
                            p.neighborhood
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Admin Role */}
          <button
            type="button"
            onClick={() => switchRole('admin')}
            className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 ${
              state.activeRole === 'admin'
                ? 'border-[#F42E85] bg-[#FFF8FB]'
                : 'border-[#EFE0E7] hover:border-[#FF8DB7]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#25131F] text-[#FF8DB7] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#25131F]">
                  Admin dashboard (desktop-first)
                </p>
                <p className="text-xs text-[#6B5362] mt-0.5 truncate">
                  {pendingAdminVerificationsCount} pending verification · {openAdminReportsCount} open reports
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#F42E85] shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
