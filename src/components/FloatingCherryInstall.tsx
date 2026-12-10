import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CherryLogo } from './CherryLogo';

export function FloatingCherryInstall() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleFloatingClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleFloatingClick()}
        className="fixed bottom-20 right-3.5 sm:right-5 lg:bottom-6 lg:right-6 z-40 w-14 h-14 rounded-full bg-[#25131F] text-white border border-[#FF8DB7]/50 shadow-xl shadow-[#25131F]/30 flex items-center justify-center motion-safe:animate-bounce hover:bg-[#381C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F42E85] focus-visible:ring-offset-2 transition-colors"
        aria-label={isInstallable ? 'Install Cherry app' : 'Add Cherry to your home screen'}
        title={isInstallable ? 'Install Cherry app' : 'Add Cherry to your home screen'}
      >
        <span className="w-10 h-10 rounded-full bg-[#381C2E] border border-[#FF8DB7]/35 flex items-center justify-center">
          <CherryLogo size="sm" variant="light" iconOnly />
        </span>
        <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#F42E85] border-2 border-[#25131F] flex items-center justify-center">
          <Download className="w-3 h-3 text-white" />
        </span>
      </button>

      {/* Guided Install Modal (for iOS Safari or when browser native prompt isn't triggered yet) */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#25131F]/65 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-[#EFE0E7] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#25131F] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#381C2E] border border-[#FF8DB7]/30 flex items-center justify-center">
                  <CherryLogo size="sm" variant="light" iconOnly />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">Install cherry App</h3>
                  <p className="text-[11px] text-[#FF8DB7]">Fast home-screen access</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-8 h-8 rounded-lg text-white/70 hover:text-white flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-[#25131F]">
              {isIOS ? (
                <div className="space-y-3">
                  <p className="text-xs text-[#6B5362] leading-relaxed">
                    Add <strong>cherry</strong> to your iPhone or iPad home screen in two quick steps:
                  </p>
                  <div className="rounded-xl bg-[#FFF8FB] border border-[#EFE0E7] p-3.5 space-y-2 text-xs">
                    <p className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#FCE7EF] text-[#D91F55] font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#D91F55]" />{' '}
                        <strong>Share</strong> button in Safari.
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-[#FCE7EF] text-[#D91F55] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Scroll down and tap <strong>Add to Home Screen</strong>.
                      </span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#6B5362] leading-relaxed">
                    Install <strong>cherry</strong> directly to your device for instant full-screen access:
                  </p>
                  <div className="rounded-xl bg-[#FFF8FB] border border-[#EFE0E7] p-3.5 space-y-2 text-xs">
                    <p className="flex items-start gap-2">
                      <Smartphone className="w-4 h-4 text-[#F42E85] shrink-0 mt-0.5" />
                      <span>
                        Open your browser menu (<strong>⋮</strong>) or address-bar install icon and choose{' '}
                        <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                      </span>
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full h-11 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
