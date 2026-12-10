import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CherryLogo } from './CherryLogo';

const INSTALL_DISMISSED_KEY = 'cherry_get_app_dismissed_v1';

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(INSTALL_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function FloatingCherryInstall() {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vv = window.visualViewport;
    const baselineHeight = window.innerHeight;

    const checkViewport = () => {
      const currentHeight = vv ? vv.height : window.innerHeight;
      const activeTag = document.activeElement?.tagName;
      const isInputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      setKeyboardOpen(isInputFocused && baselineHeight - currentHeight > 120);
    };

    vv?.addEventListener('resize', checkViewport);
    window.addEventListener('focusin', checkViewport);
    window.addEventListener('focusout', checkViewport);
    return () => {
      vv?.removeEventListener('resize', checkViewport);
      window.removeEventListener('focusin', checkViewport);
      window.removeEventListener('focusout', checkViewport);
    };
  }, []);

  const handleDismiss = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      sessionStorage.setItem(INSTALL_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors in private browsing
    }
    setDismissed(true);
  };

  if (dismissed || keyboardOpen) return null;

  return (
    <div
      data-cherry-get-app=""
      className="fixed bottom-20 right-3 sm:right-6 lg:bottom-7 lg:right-7 z-40 inline-flex items-center rounded-full bg-gradient-to-r from-[#351923] to-[#71304B] border border-white/25 shadow-[0_8px_28px_rgba(53,25,35,0.32)] backdrop-blur-xl text-white"
    >
      <a
        href="/get-app"
        className="h-11 sm:h-12 pl-2 pr-3 rounded-l-full flex items-center gap-2 text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C13F69] transition-colors active:scale-95"
        aria-label="Get the Cherry app"
        title="Get the Cherry app"
      >
        <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
          <CherryLogo size="sm" variant="light" iconOnly />
        </span>
        <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">Get App</span>
      </a>
      <span className="w-px h-5 bg-white/20 shrink-0" aria-hidden="true" />
      <button
        type="button"
        onClick={handleDismiss}
        className="w-10 h-11 sm:w-10 sm:h-12 pr-1 rounded-r-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 active:scale-95 transition-colors"
        aria-label="Close Get App"
        title="Close"
      >
        <X className="w-4 h-4 stroke-[2.5]" />
      </button>
    </div>
  );
}
