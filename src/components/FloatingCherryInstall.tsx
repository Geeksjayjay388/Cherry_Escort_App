import React from 'react';
import { CherryLogo } from './CherryLogo';

export function FloatingCherryInstall() {
  return (
    <a
      href="/get-app"
      className="fixed bottom-20 right-4 sm:right-6 lg:bottom-7 lg:right-7 z-40 h-12 pl-2 pr-4 rounded-full bg-gradient-to-r from-[#351923] to-[#71304B] border border-white/25 shadow-[0_8px_28px_rgba(53,25,35,0.28)] backdrop-blur-xl flex items-center gap-2.5 text-white hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C13F69] focus-visible:ring-offset-2 transition-transform active:scale-95"
      aria-label="Get the Cherry app"
      title="Get the Cherry app"
    >
      <span className="w-8 h-8 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
        <CherryLogo size="sm" variant="light" iconOnly />
      </span>
      <span className="text-sm font-semibold">Get App</span>
    </a>
  );
}
