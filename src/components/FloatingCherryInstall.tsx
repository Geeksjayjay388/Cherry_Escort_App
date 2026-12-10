import React from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CherryLogo } from './CherryLogo';

export function FloatingCherryInstall() {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  if (isInstalled) {
    return null;
  }

  const handleFloatingClick = async () => {
    if (!isInstallable) return;
    await install();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleFloatingClick()}
        className="fixed bottom-20 right-4 sm:right-6 lg:bottom-7 lg:right-7 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-[#351923] to-[#9F3154] border border-white/70 shadow-[0_8px_28px_rgba(53,25,35,0.28)] backdrop-blur-xl flex items-center justify-center hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C13F69] focus-visible:ring-offset-2 transition-transform active:scale-95"
        aria-label="Install Cherry app"
        title="Install Cherry app"
        disabled={!isInstallable}
      >
        <span className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
          <CherryLogo size="sm" variant="light" iconOnly />
        </span>
      </button>
    </>
  );
}
