import React, { useState } from 'react';
import { Lock } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackName?: string;
  isDiscreet?: boolean;
  subtleLabel?: string;
  objectPosition?: string;
  fit?: 'cover' | 'contain';
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackName = 'C',
  isDiscreet = false,
  subtleLabel,
  objectPosition = 'object-top',
  fit = 'cover',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (isDiscreet && (!src || failed)) {
    const initials = fallbackName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0]?.toUpperCase())
      .slice(0, 2)
      .join('');
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#25131F] via-[#3F1B31] to-[#6E1F42] text-white ${className}`}
        role="img"
        aria-label={alt}
      >
        {/* Subtle art-deco architectural arches */}
        <svg
          className="absolute inset-0 w-full h-full opacity-20"
          viewBox="0 0 300 400"
          fill="none"
          aria-hidden="true"
        >
          <path d="M40 400V160C40 99.2 89.2 50 150 50C210.8 50 260 99.2 260 160V400" stroke="#FF8DB7" strokeWidth="1" />
          <path d="M70 400V170C70 125.8 105.8 90 150 90C194.2 90 230 125.8 230 170V400" stroke="#FF8DB7" strokeWidth="0.75" />
          <line x1="150" y1="50" x2="150" y2="10" stroke="#FF8DB7" strokeWidth="0.75" />
        </svg>
        <div className="relative z-10 flex flex-col items-center text-center px-6">
          <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mb-3 backdrop-blur-sm">
            <Lock className="w-5 h-5 text-[#FF8DB7]" />
          </div>
          <span className="font-display text-3xl tracking-tight text-white/95 mb-1">
            {initials}
          </span>
          <span className="text-xs text-white/75 leading-relaxed max-w-[180px]">
            {subtleLabel ?? 'Private atelier gallery · Shared upon verified inquiry'}
          </span>
        </div>
      </div>
    );
  }

  if (!src || failed) {
    const initials = fallbackName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0]?.toUpperCase())
      .slice(0, 2)
      .join('');
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FCE7EF] via-[#F9D5E4] to-[#F3BFD5] text-[#25131F] ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-display text-2xl font-semibold tracking-tight">{initials || 'C'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-${fit} ${objectPosition} ${className}`}
    />
  );
}
