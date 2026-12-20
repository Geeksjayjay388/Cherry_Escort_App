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
        className="flex flex-col items-center justify-center gap-3 py-10 px-4 text-center"
      >
        <div className="cherry-logo-breathe flex items-center gap-2.5">
          <img
            src="/cherry.png"
            alt="Cherry"
            className="h-9 w-9 object-contain select-none"
          />
          <span className="font-display text-lg font-semibold tracking-[-0.03em] text-[#351923]">
            cherry
          </span>
        </div>
        <div className="h-[2px] w-20 overflow-hidden rounded-full bg-[#EEE6E9]">
          <div className="cherry-loading-bar h-full w-1/2 rounded-full bg-[#C13F69]" />
        </div>
        {message && (
          <p className="text-[13px] font-medium text-[#75686F] tracking-[-0.01em]">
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
        fullScreen ? 'min-h-screen' : 'min-h-[320px] rounded-2xl border border-[#EEE6E9] bg-white'
      } flex flex-col items-center justify-center gap-5 px-6 bg-[#FFF9FA] text-center`}
    >
      <div className="cherry-logo-breathe flex flex-col items-center gap-3">
        <img
          src="/Cherry-Brand-Dark-Aligned.png"
          alt="Cherry"
          className="h-11 w-auto max-w-[180px] object-contain select-none"
        />
      </div>
      <div className="h-[2px] w-28 overflow-hidden rounded-full bg-[#ECE3E7]">
        <div className="cherry-loading-bar h-full w-1/2 rounded-full bg-[#C13F69]" />
      </div>
      {message && (
        <p className="text-[13px] font-medium text-[#75686F] tracking-[-0.01em]">
          {message}
        </p>
      )}
    </div>
  );
}
