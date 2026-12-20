import React from 'react';

interface CherryLoadingProps {
  message?: string;
  compact?: boolean;
  fullScreen?: boolean;
}

export function CherryLoading({
  message = 'Refreshing your feed',
  compact = false,
  fullScreen = false,
}: CherryLoadingProps) {
  if (compact) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-4 py-12 px-6 text-center"
      >
        <div className="cherry-logo-breathe inline-flex items-center gap-3">
          <img
            src="/cherry.png"
            alt="Cherry"
            className="h-12 w-12 object-contain select-none"
          />
          <span className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#351923]">
            cherry
          </span>
        </div>
        <div className="h-[3px] w-32 overflow-hidden rounded-full bg-[#EEE6E9]">
          <div className="cherry-loading-bar h-full w-1/2 rounded-full bg-[#C13F69]" />
        </div>
        {message && (
          <p className="text-sm font-medium text-[#75686F] tracking-[-0.01em]">
            {message}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        fullScreen ? 'min-h-screen cherry-dotted-bg' : 'min-h-[360px]'
      } flex flex-col items-center justify-center px-6 py-10 text-center`}
    >
      <div className="flex w-full max-w-[320px] flex-col items-center gap-5">
        <div className="cherry-logo-breathe flex flex-col items-center">
          <img
            src="/Cherry-Brand-Dark-Aligned.png"
            alt="Cherry"
            className="h-16 sm:h-20 w-auto max-w-[230px] object-contain select-none"
          />
        </div>
        <div className="h-[3px] w-44 overflow-hidden rounded-full bg-[#ECE3E7]">
          <div className="cherry-loading-bar h-full w-1/2 rounded-full bg-[#C13F69]" />
        </div>
        {message && (
          <p className="text-sm font-medium text-[#6B5F66] tracking-[-0.01em]">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
