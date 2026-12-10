import React, { useState } from 'react';
import { ExternalLink, Info, Lock, LogOut, ShieldCheck } from 'lucide-react';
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
      className="fixed inset-0 z-[220] bg-[#10090D]/75 backdrop-blur-md flex items-end sm:items-center justify-center p-3 sm:p-6 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div className="w-full max-w-[560px] rounded-[30px] bg-gradient-to-br from-[#26131E]/95 via-[#1D1018]/96 to-[#321522]/95 border border-[#C8587B]/55 shadow-[0_30px_100px_rgba(0,0,0,0.58)] overflow-hidden backdrop-blur-2xl animate-in fade-in zoom-in-95 duration-200 ring-1 ring-white/10">
        <div className="relative px-6 sm:px-8 pt-6 pb-5 flex items-start justify-between border-b border-white/10 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(213,63,112,0.16),transparent_55%)]" />
          <div className="absolute -right-10 -top-16 w-48 h-48 rounded-full bg-[#C13F69]/15 blur-3xl" />
          <div className="relative z-10">
            <CherryLogo size="md" variant="light" />
          </div>
          <div className="relative z-10 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#B51F56]/15 border border-[#D93F77]/35 text-[11px] font-semibold tracking-[0.08em] text-white/90 backdrop-blur-xl">
            <ShieldCheck className="w-4 h-4 text-[#F04485]" />
            18+ ONLY
          </div>
        </div>

        <div className="p-5 sm:p-7 space-y-6 bg-transparent text-white">
          <div className="flex items-start gap-4">
            <div className="w-[82px] h-[82px] rounded-[22px] bg-gradient-to-br from-[#9D2859]/80 to-[#4A1E37]/90 border border-[#EC5B98]/35 text-[#FF6BA9] flex items-center justify-center shrink-0 shadow-[0_8px_24px_rgba(180,31,91,0.24)]">
              <ShieldCheck className="w-10 h-10 fill-[#F04485]/25" strokeWidth={2.2} />
            </div>
            <div>
              <h2
                id="cherry-age-gate-title"
                className="font-display text-[25px] sm:text-[32px] font-semibold text-white leading-tight tracking-[-0.04em] mt-1"
              >
                Confirm your age
              </h2>
              <p className="text-[13px] sm:text-[15px] text-[#D4A9BE] mt-1.5">
                Cherry Adult Companionship Marketplace
              </p>
            </div>
          </div>

          <div className="rounded-[24px] bg-white/[0.045] border border-white/[0.09] p-5 sm:p-6 space-y-4 text-sm text-[#D5B6C5] leading-relaxed shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <p className="flex items-start gap-4 text-[15px] sm:text-[17px] leading-[1.65]">
              <Info className="w-6 h-6 mt-0.5 shrink-0 text-[#D9A5BE]" />
              <span>
              This platform contains adult companionship profiles and services intended strictly for individuals aged{' '}
              <strong className="font-semibold text-[#F43F87]">18 years or older.</strong>
              </span>
            </p>
            <div className="border-t border-white/10" />
            <p className="text-[13px] sm:text-[15px] leading-[1.55] text-[#C29CAF]">
              By entering, you confirm you are legally an adult (18+) and accept our terms of service and consent to age verification.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={exiting}
              onClick={onConfirmAdult}
              className="w-full h-[62px] px-4 rounded-[22px] bg-gradient-to-r from-[#F04484] via-[#E62970] to-[#D7195D] hover:from-[#F65391] hover:via-[#EC397D] hover:to-[#E02267] disabled:opacity-60 text-white text-base sm:text-lg font-semibold transition-all shadow-[0_12px_28px_rgba(216,25,93,0.32)] inline-flex items-center justify-center gap-3"
            >
              <ShieldCheck className="w-4.5 h-4.5" />
              <span>I am 18 or older — Enter</span>
            </button>

            <button
              type="button"
              disabled={exiting}
              onClick={() => void handleDeny()}
              className="w-full h-14 px-4 rounded-[22px] bg-transparent hover:bg-white/[0.04] border border-[#DB2B70]/80 hover:border-[#F04484] text-sm sm:text-base font-medium text-white/90 transition-colors inline-flex items-center justify-center gap-3"
            >
              <LogOut className="w-4 h-4" />
              <span>{exiting ? 'Signing out...' : 'I am under 18 — Exit'}</span>
            </button>
          </div>

          <p className="text-[11px] text-center text-[#B99AAC]">
            <Lock className="w-3.5 h-3.5 inline-block align-[-2px] mr-2 text-[#C78EAA]" />
            All members and companions on cherry must be 18+.
          </p>
        </div>
      </div>
    </div>
  );
}
