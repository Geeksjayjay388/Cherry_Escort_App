import React from 'react';

interface CherryLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'dark' | 'light';
  iconOnly?: boolean;
  showTagline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 22, text: 'text-xl', gap: 'gap-2' },
  md: { icon: 28, text: 'text-2xl', gap: 'gap-2.5' },
  lg: { icon: 36, text: 'text-3xl', gap: 'gap-3' },
  xl: { icon: 46, text: 'text-5xl', gap: 'gap-3.5' },
};

export function CherryLogo({
  size = 'md',
  variant = 'dark',
  iconOnly = false,
  showTagline = false,
  className = '',
}: CherryLogoProps) {
  const dims = SIZE_MAP[size];
  const stemColor = variant === 'light' ? '#FF8DB7' : '#25131F';
  const leafColor = variant === 'light' ? '#FF8DB7' : '#D91F55';
  const textColor = variant === 'light' ? 'text-white' : 'text-[#25131F]';

  return (
    <span className={`inline-flex items-center ${dims.gap} select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width={dims.icon}
        height={dims.icon}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Curved stems meeting gracefully at top knot */}
        <path
          d="M15.5 29.5C15.5 20.5 20.5 13 27 7.5"
          stroke={stemColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M33.5 31C32.5 21.5 30.2 14.5 27 7.5"
          stroke={stemColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Delicate leaf detail */}
        <path
          d="M27.4 8.2C31.5 5.4 37.8 5.8 40.5 9.2C36.8 12.6 30.8 12.5 27.4 8.2Z"
          fill={leafColor}
        />
        <path
          d="M28.2 8.4C31.8 8.3 35.3 8.8 38.4 9.5"
          stroke={variant === 'light' ? '#25131F' : '#FFF8FB'}
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        {/* Left cherry — primary Cherry pink to red depth */}
        <circle cx="15" cy="33" r="9.5" fill="url(#cherryLeftGrad)" />
        {/* Right cherry — richer cherry red */}
        <circle cx="33" cy="34.5" r="9" fill="url(#cherryRightGrad)" />
        {/* Soft crescent specular highlights */}
        <path
          d="M10.4 29.8C11.4 27.8 13.4 26.8 15.3 26.8"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
        <path
          d="M28.8 31.4C29.7 29.7 31.4 28.8 33.1 28.8"
          stroke="#FFFFFF"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />
        <defs>
          <radialGradient id="cherryLeftGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(11.5 29) rotate(48) scale(16.5)">
            <stop stopColor="#FF7BB0" />
            <stop offset="0.45" stopColor="#F42E85" />
            <stop offset="1" stopColor="#C1164B" />
          </radialGradient>
          <radialGradient id="cherryRightGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(29.5 30.5) rotate(50) scale(16)">
            <stop stopColor="#FF6AA2" />
            <stop offset="0.48" stopColor="#D91F55" />
            <stop offset="1" stopColor="#8F0E37" />
          </radialGradient>
        </defs>
      </svg>
      {!iconOnly && (
        <span className="flex flex-col items-start gap-1">
          <span
            className={`font-display font-semibold lowercase tracking-[-0.03em] leading-none ${dims.text} ${textColor}`}
          >
            cherry
          </span>
          {showTagline && (
            <span className={`text-[7px] sm:text-[9px] font-semibold tracking-[0.02em] sm:tracking-[0.06em] uppercase leading-none ${variant === 'light' ? 'text-white/70' : 'text-[#8D8187]'}`}>
              Good company. Better moments.
            </span>
          )}
        </span>
      )}
    </span>
  );
}
