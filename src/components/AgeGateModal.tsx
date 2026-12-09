import React, { useState } from 'react';
import { ExternalLink, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { CherryLogo } from './CherryLogo';

export type AgeGateStatus = 'pending' | 'verified' | 'denied';

interface AgeGateModalProps {
  status: AgeGateStatus;
  hasSignedInUser: boolean;
  onConfirmAdult: () => void;
  onDenyUnder18: () => Promise<void>;
  onResetGate: () => void;
}

export function AgeGateModal({
  status,
  hasSignedInUser,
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
      <div className="fixed inset-0 z-[220] bg-[#25131F] text-white flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-3xl bg-white text-[#25131F] border border-[#EFE0E7] shadow-2xl overflow-hidden">
          <div className="bg-[#25131F] px-6 py-6 flex items-center justify-between border-b border-white/10">
            <CherryLogo size="md" variant="light" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D91F55]/20 border border-[#FF8DB7]/30 text-[11px] font-semibold text-[#FF8DB7] uppercase tracking-wider">
              18+ Restricted
            </span>
          </div>

          <div className="p-6 sm:p-7 space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#FCE7EF] text-[#D91F55] flex items-center justify-center mx-auto">
              <LogOut className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F]">
                Access Restricted
              </h1>
              <p className="text-sm text-[#6B5362] leading-relaxed">
                Cherry is strictly for adults aged <strong className="text-[#25131F]">18 years and older</strong>. You have been signed out and access to this application is blocked.
              </p>
            </div>

            <div className="pt-1 space-y-2.5">
              <a
                href="https://www.google.com"
                target="_top"
                rel="noopener noreferrer"
                className="w-full h-12 rounded-xl bg-[#D91F55] hover:bg-[#b71645] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>Leave Website</span>
                <ExternalLink className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={onResetGate}
                className="w-full py-2 text-xs font-medium text-[#6B5362] hover:text-[#25131F] transition-colors"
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
      className="fixed inset-0 z-[220] bg-[#25131F]/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
    >
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#EFE0E7] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-[#25131F] px-6 py-5 flex items-center justify-between border-b border-white/10">
          <CherryLogo size="md" variant="light" />
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F42E85]/20 border border-[#FF8DB7]/35 text-xs font-bold text-[#FF8DB7]">
            18+ ONLY
          </span>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FCE7EF] text-[#D91F55] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="cherry-age-gate-title"
                className="font-display text-2xl font-semibold text-[#25131F] leading-tight"
              >
                Confirm your age
              </h2>
              <p className="text-xs text-[#6B5362] mt-1">
                Nairobi Adult Companionship Marketplace
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF8FB] border border-[#EFE0E7] p-4 space-y-2 text-sm text-[#25131F] leading-relaxed">
            <p>
              This platform contains adult companionship profiles and services intended strictly for individuals aged{' '}
              <strong className="font-semibold text-[#D91F55]">18 years or older</strong>.
            </p>
            <p className="text-xs text-[#6B5362]">
              {hasSignedInUser
                ? 'If you select under 18, your active account will be signed out immediately and you will be removed from the app.'
                : 'By entering, you confirm you are legally an adult (18+) and accept our standards of consent and discretion.'}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={exiting}
              onClick={onConfirmAdult}
              className="w-full h-12 px-5 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-60 text-white text-sm font-semibold transition-colors shadow-lg shadow-[#F42E85]/20 inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4.5 h-4.5" />
              <span>I am 18 or older — Enter</span>
            </button>

            <button
              type="button"
              disabled={exiting}
              onClick={() => void handleDeny()}
              className="w-full h-11 px-5 rounded-xl bg-white hover:bg-[#FFF8FB] border border-[#EFE0E7] hover:border-[#D91F55]/40 text-sm font-medium text-[#6B5362] hover:text-[#D91F55] transition-colors inline-flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>{exiting ? 'Signing out...' : 'I am under 18 — Exit'}</span>
            </button>
          </div>

          <p className="text-[11px] text-center text-[#6B5362]">
            All members and companions on cherry must be 18+.
          </p>
        </div>
      </div>
    </div>
  );
}
