import React, { useState } from 'react';
import { ExternalLink, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { CherryLogo } from './CherryLogo';

export type AgeGateStatus = 'pending' | 'verified' | 'denied';

interface AgeGateModalProps {
  status: AgeGateStatus;
  onConfirmAdult: () => void;
  onDenyUnder18: () => Promise<void>;
  onResetGate: () => void;
}

export function AgeGateModal({
  status,
  onConfirmAdult,
  onDenyUnder18,
  onResetGate,
}: AgeGateModalProps) {
  const [exiting, setExiting] = useState(false);

  if (status === 'verified') return null;

  const handleDeny = async () => {
    setExiting(true);
    try {
      await onDenyUnder18();
    } finally {
      setExiting(false);
    }
  };

  if (status === 'denied') {
    return (
      <div className="fixed inset-0 z-[220] bg-[#191316] text-white flex items-end sm:items-center justify-center p-3 pb-safe">
        <div className="w-full max-w-sm rounded-2xl bg-white text-[#25131F] border border-[#EFE0E7] shadow-2xl overflow-hidden">
          <div className="bg-[#351923] px-5 py-4 flex items-center justify-between border-b border-white/10">
            <CherryLogo size="md" variant="light" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D91F55]/20 border border-[#FF8DB7]/30 text-[11px] font-semibold text-[#FF8DB7] uppercase tracking-wider">
              18+ Restricted
            </span>
          </div>

          <div className="p-5 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#F7E9ED] text-[#9F3154] flex items-center justify-center mx-auto">
              <LogOut className="w-5 h-5" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-[#351923]">
                Access Restricted
              </h1>
              <p className="text-sm text-[#8D8187] leading-relaxed">
                Cherry is strictly for adults aged <strong className="text-[#351923]">18 years and older</strong>. Access to the application is restricted.
              </p>
            </div>

            <div className="pt-1 space-y-2">
              <a
                href="https://www.google.com"
                target="_top"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-xl bg-[#9F3154] hover:bg-[#842642] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>Leave Website</span>
                <ExternalLink className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={onResetGate}
                className="w-full py-2 text-xs font-medium text-[#8D8187] hover:text-[#351923] transition-colors"
              >
                Entered by mistake? Return to age check
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cherry-age-gate-title"
      className="fixed inset-0 z-[220] bg-[#191316]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-6 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div className="w-full max-w-[430px] rounded-[28px] bg-white/75 border border-white/70 shadow-[0_30px_100px_rgba(25,10,18,0.42)] overflow-hidden backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/20">
        <div className="relative px-6 pt-6 pb-5 flex items-start justify-between border-b border-white/20 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-[#351923]/95 via-[#54243A]/90 to-[#9F3154]/80" />
          <div className="absolute -right-10 -top-16 w-48 h-48 rounded-full bg-[#F4AFC4]/20 blur-3xl" />
          <div className="relative z-10">
          <CherryLogo size="md" variant="light" />
            <p className="mt-4 text-[10px] uppercase tracking-[0.22em] text-white/60">A private place for adults</p>
          </div>
          <div className="relative z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-[10px] font-semibold tracking-[0.12em] text-white/90 backdrop-blur-xl">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F2B8C8]" />
            18+ ONLY
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-6 bg-white/55">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/80 border border-[#EEE6E9] text-[#9F3154] flex items-center justify-center shrink-0 shadow-[0_6px_18px_rgba(53,25,35,0.08)]">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="cherry-age-gate-title"
                className="font-display text-[28px] sm:text-[30px] font-semibold text-[#351923] leading-tight tracking-[-0.04em]"
              >
                Confirm your age
              </h2>
              <p className="text-[13px] text-[#8D8187] mt-1.5">
                Before you continue to Cherry
              </p>
            </div>
          </div>

          <div className="rounded-[20px] bg-white/65 border border-white/90 p-5 space-y-3 text-sm text-[#493B41] leading-relaxed shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
            <p className="text-[15px] leading-6">
              Cherry is an adult companionship marketplace for people aged{' '}
              <strong className="font-semibold text-[#9F3154]">18 years or older</strong>.
            </p>
            <p className="text-[12px] leading-5 text-[#82777C]">
              By continuing, you confirm that you are legally an adult and agree to respect the consent and privacy of others.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={exiting}
              onClick={onConfirmAdult}
              className="w-full h-[52px] px-4 rounded-2xl bg-gradient-to-r from-[#A9335B] to-[#C14D72] hover:from-[#91284C] hover:to-[#A83A60] disabled:opacity-60 text-white text-sm font-semibold transition-all shadow-[0_10px_22px_rgba(159,49,84,0.26)] inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4.5 h-4.5" />
              <span>I am 18 or older — Enter</span>
            </button>

            <button
              type="button"
              disabled={exiting}
              onClick={() => void handleDeny()}
              className="w-full h-11 px-4 rounded-2xl bg-white/45 hover:bg-white/75 border border-white/80 hover:border-[#D8A8B7] text-sm font-medium text-[#786C71] hover:text-[#9F3154] transition-colors inline-flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>{exiting ? 'Signing out...' : 'I am under 18 — Exit'}</span>
            </button>
          </div>

          <p className="text-[11px] text-center text-[#92878C]">
            All members and companions on cherry must be 18+.
          </p>
        </div>
      </div>
    </div>
  );
}
