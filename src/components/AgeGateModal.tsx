import React, { useState } from 'react';
import { ExternalLink, LogOut } from 'lucide-react';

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
      <div className="fixed inset-0 z-[220] cherry-dotted-bg text-[#351923] flex items-center justify-center px-6 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <main className="w-full max-w-sm text-center space-y-6">
          <div className="flex justify-center">
            <img
              src="/Cherry-Brand-Dark-Aligned.png"
              alt="Cherry"
              className="h-10 w-auto max-w-[160px] object-contain"
            />
          </div>

          <div className="border-t border-[#EAE4E7] pt-6 space-y-2.5">
            <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#351923]">
              Access restricted
            </h1>
            <p className="text-[14px] leading-relaxed text-[#6E6268]">
              Cherry is strictly for adults aged 18 years and older. You cannot continue to this website.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <a
              href="https://www.google.com"
              target="_top"
              rel="noopener noreferrer"
              className="w-full h-11 rounded-lg bg-[#351923] hover:bg-[#25131F] text-white text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>Leave website</span>
              <ExternalLink className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={onResetGate}
              className="w-full py-2 text-[13px] font-medium text-[#75686F] hover:text-[#351923] transition-colors"
            >
              Entered by mistake? Return to age confirmation
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cherry-age-gate-title"
      className="fixed inset-0 z-[220] cherry-dotted-bg text-[#351923] flex items-center justify-center px-6 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
    >
      <div className="w-full max-w-[400px] text-center space-y-7 cherry-view-enter">
        <div className="flex flex-col items-center gap-2">
          <img
            src="/Cherry-Brand-Dark-Aligned.png"
            alt="Cherry"
            className="h-11 w-auto max-w-[180px] object-contain select-none"
          />
        </div>

        <div className="border-t border-b border-[#EAE4E7] py-7 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8D8187]">
            Adults 18+ only
          </p>
          <h1
            id="cherry-age-gate-title"
            className="font-display text-[28px] font-semibold tracking-[-0.03em] leading-tight text-[#351923]"
          >
            Confirm your age
          </h1>
          <p className="text-[14px] leading-[1.6] text-[#6E6268]">
            This website is intended strictly for individuals aged 18 years or older. By entering, you confirm that you meet the minimum legal age requirement and agree to our terms.
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={exiting}
            onClick={onConfirmAdult}
            className="w-full h-12 rounded-lg bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-60 text-white text-[14px] font-semibold tracking-[-0.01em] transition-colors inline-flex items-center justify-center"
          >
            I am 18 or older — Enter
          </button>

          <button
            type="button"
            disabled={exiting}
            onClick={() => void handleDeny()}
            className="w-full h-11 rounded-lg bg-white hover:bg-[#F5F2F3] border border-[#DDD6D9] text-[14px] font-medium text-[#52464C] transition-colors inline-flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4 text-[#75686F]" />
            <span>{exiting ? 'Signing out...' : 'I am under 18 — Exit'}</span>
          </button>
        </div>

        <p className="text-[12px] text-[#8D8187]">
          All members and companions on Cherry must be 18+.
        </p>
      </div>
    </div>
  );
}
