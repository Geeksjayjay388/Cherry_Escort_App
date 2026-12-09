import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CherryLogo } from './CherryLogo';

export function FloatingCherryInstall() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled || dismissed) {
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
      {/* Floating Cherry App Download Div */}
      <div className="fixed bottom-20 right-3.5 sm:right-5 lg:bottom-6 lg:right-6 z-40 flex items-center gap-1.5 rounded-2xl bg-[#25131F] text-white border border-[#FF8DB7]/35 shadow-xl shadow-[#25131F]/30 pl-3 pr-2 py-2 backdrop-blur-md">
        <button
          type="button"
          onClick={() => void handleFloatingClick()}
          className="flex items-center gap-2.5 text-left group focus:outline-none"
          aria-label="Download Cherry app"
        >
          <span className="w-9 h-9 rounded-xl bg-[#381C2E] border border-[#FF8DB7]/30 flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            <CherryLogo size="sm" variant="light" iconOnly />
          </span>
          <span className="leading-tight pr-1">
            <span className="block text-xs font-semibold text-white">
              Get cherry app
            </span>
            <span className="block text-[10px] text-[#FF8DB7]">
              {isInstallable ? 'Tap to install' : 'Download PWA'}
            </span>
          </span>
          <span className="w-7 h-7 rounded-xl bg-white/12 group-hover:bg-[#F42E85] flex items-center justify-center transition-colors shrink-0">
            <Download className="w-3.5 h-3.5 text-white" />
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setDismissed(true);
          }}
          className="w-6 h-6 rounded-lg text-white/55 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors shrink-0"
          aria-label="Dismiss download prompt"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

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
