import React from 'react';

interface PaymentSuccessCheckProps {
  title?: string;
  subtitle?: string;
  amountLabel?: string;
}

export function PaymentSuccessCheck({
  title = 'Payment confirmed',
  subtitle = 'Funds are secured in Cherry escrow.',
  amountLabel,
}: PaymentSuccessCheckProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 py-6 px-4 text-center"
    >
      <div className="cherry-check-pop flex h-20 w-20 items-center justify-center rounded-full bg-[#ECFDF5]">
        <svg
          width="52"
          height="52"
          viewBox="0 0 52 52"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="26"
            cy="26"
            r="23"
            stroke="#059669"
            strokeWidth="2.75"
            className="cherry-check-circle"
          />
          <path
            d="M15.5 26.8L22.6 33.9L36.8 19.2"
            stroke="#059669"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="cherry-check-path"
          />
        </svg>
      </div>
      <div className="space-y-1">
        <p className="text-base font-semibold tracking-[-0.02em] text-[#351923]">
          {title}
        </p>
        {amountLabel && (
          <p className="text-xl font-semibold tracking-[-0.02em] text-[#059669] tabular-nums">
            {amountLabel}
          </p>
        )}
        <p className="text-[13px] text-[#75686F] max-w-[260px] mx-auto leading-relaxed">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
