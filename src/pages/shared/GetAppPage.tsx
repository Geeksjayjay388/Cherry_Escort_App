import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, ExternalLink, Smartphone, Share, ShieldCheck, X } from 'lucide-react';
import { CherryLogo } from '../../components/CherryLogo';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function GetAppPage() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [apkAvailable, setApkAvailable] = useState(false);
  const [showPwaHelp, setShowPwaHelp] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/cherry.apk', { method: 'HEAD', cache: 'no-store' })
      .then((response) => {
        if (!cancelled) setApkAvailable(response.ok);
      })
      .catch(() => {
        if (!cancelled) setApkAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePwaInstall = async () => {
    if (!isInstallable) {
      setShowPwaHelp(true);
      return;
    }
    setInstalling(true);
    try {
      await install();
    } finally {
      setInstalling(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8F4F6] px-4 py-6 sm:px-6 sm:py-12 text-[#351923]">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-3">
          <a href="/" className="inline-flex items-center gap-2 text-sm font-medium text-[#776A70] hover:text-[#351923]">
            <ArrowLeft className="w-4 h-4" />
            Back to Cherry
          </a>
          <a
            href="/"
            aria-label="Close Get App"
            title="Close"
            className="w-10 h-10 rounded-full bg-white border border-[#E8DFE3] shadow-xs flex items-center justify-center text-[#5F4A52] hover:text-[#351923] hover:bg-[#F7E9ED] transition-colors"
          >
            <X className="w-4.5 h-4.5" />
          </a>
        </div>

        <section className="relative mt-6 sm:mt-8 overflow-hidden rounded-[30px] bg-gradient-to-br from-[#281721] via-[#3A1C2C] to-[#64223F] px-6 py-8 sm:px-10 sm:py-11 text-white shadow-[0_22px_60px_rgba(53,25,35,0.2)]">
          <div className="pointer-events-none absolute -right-12 -top-24 h-80 w-80 rounded-full bg-[#E05285]/20 blur-3xl" />
          <div className="relative max-w-2xl">
            <CherryLogo size="md" variant="light" showTagline />
            <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2B4C9]">Cherry for your device</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">Take Cherry with you.</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
              Install the Cherry web app for a focused, full-screen experience. Choose the option available for your device.
            </p>
          </div>
        </section>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <section className="rounded-[24px] border border-white bg-white/80 p-6 shadow-[0_10px_30px_rgba(53,25,35,0.07)] backdrop-blur-xl sm:p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7E9ED] text-[#9F3154]">
              <Smartphone className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold">Install the PWA</h2>
            <p className="mt-2 min-h-12 text-sm leading-relaxed text-[#776A70]">
              Add Cherry to your home screen. Your browser installs it directly without an app store download.
            </p>
            <button
              type="button"
              onClick={() => void handlePwaInstall()}
              disabled={installing || isInstalled}
              className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#B93A68] to-[#D94C7D] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(159,49,84,0.2)] transition hover:brightness-105 disabled:cursor-default disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {isInstalled ? 'Cherry is installed' : installing ? 'Opening install prompt…' : 'Install Cherry'}
            </button>
            {showPwaHelp && (
              <div className="mt-4 rounded-2xl border border-[#EEE6E9] bg-[#FBF7F8] p-4 text-sm text-[#62545B]">
                {isIOS ? (
                  <p className="leading-relaxed">
                    In Safari, tap <Share className="mx-0.5 inline h-4 w-4 text-[#9F3154]" /> <strong>Share</strong>, then choose <strong>Add to Home Screen</strong>.
                  </p>
                ) : (
                  <p className="leading-relaxed">
                    Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="rounded-[24px] border border-white bg-white/80 p-6 shadow-[0_10px_30px_rgba(53,25,35,0.07)] backdrop-blur-xl sm:p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7E9ED] text-[#9F3154]">
              <Download className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold">Android APK</h2>
            <p className="mt-2 min-h-12 text-sm leading-relaxed text-[#776A70]">
              Download the Android installer directly to your device.
            </p>
            {apkAvailable ? (
              <a
                href="/cherry.apk"
                download
                className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#D9C5CE] bg-white px-5 text-sm font-semibold text-[#5F3448] transition hover:border-[#C13F69] hover:bg-[#FBF7F8]"
              >
                <Download className="h-4 w-4" />
                Download APK
              </a>
            ) : (
              <div className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D8C9CF] bg-[#F8F5F6] px-5 text-sm font-medium text-[#8B7F84]">
                <ExternalLink className="h-4 w-4" />
                Android APK not available yet
              </div>
            )}
            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-[#91858A]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9F3154]" />
              {apkAvailable
                ? 'Only install APK files you trust. Cherry does not request unnecessary device permissions.'
                : 'The Android installer will appear here when a signed APK is published.'}
            </p>
          </section>
        </div>

        <p className="mt-7 text-center text-xs text-[#93878C]">Cherry · Kenya · 18+ adults</p>
      </div>
    </main>
  );
}
