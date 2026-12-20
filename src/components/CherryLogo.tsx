import React from 'react';

interface CherryLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'dark' | 'light';
  iconOnly?: boolean;
  showTagline?: boolean;
  className?: string;
}

const ICON_SIZE_MAP = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-12 w-12',
};

const WORDMARK_SIZE_MAP = {
  sm: 'h-6 w-auto max-w-[100px]',
  md: 'h-8 w-auto max-w-[132px]',
  lg: 'h-10 w-auto max-w-[168px]',
  xl: 'h-12 w-auto max-w-[210px]',
};

export function CherryLogo({
  size = 'md',
  variant = 'dark',
  iconOnly = false,
  showTagline = false,
  className = '',
}: CherryLogoProps) {
  if (iconOnly) {
    return (
      <img
        src="/cherry.png"
        alt="Cherry"
        className={`${ICON_SIZE_MAP[size]} object-contain shrink-0 select-none ${className}`}
      />
    );
  }

  const wordmarkSrc =
    variant === 'light' ? '/Cherry-Brand-Aligned.png' : '/Cherry-Brand-Dark-Aligned.png';

  return (
    <span className={`inline-flex flex-col items-start select-none shrink-0 ${className}`}>
      <img
        src={wordmarkSrc}
        alt="Cherry"
        className={`${WORDMARK_SIZE_MAP[size]} object-contain`}
      />
      {showTagline && (
        <span
          className={`mt-1 text-[10px] font-medium tracking-[0.02em] leading-none ${
            variant === 'light' ? 'text-white/70' : 'text-[#8D8187]'
          }`}
        >
          Good company. Better moments.
        </span>
      )}
    </span>
  );
}
