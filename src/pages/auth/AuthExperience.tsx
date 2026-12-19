import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  ASSET_IMAGES,
  KENYA_CITIES,
  NAIROBI_NEIGHBORHOODS,
} from '../../services/marketplaceData';
import { SafeImage } from '../../components/SafeImage';

export function AuthExperience() {
  const {
    firebaseUser,
    needsOnboarding,
    signInWithGoogle,
    completeOnboarding,
    logout,
    pushToast,
  } = useCherry();

  const [ageConfirmedGate, setAgeConfirmedGate] = useState(true);
  const [legalAccepted, setLegalAccepted] = useState(() => {
    try { return sessionStorage.getItem('cherry_legal_acceptance_v1') === 'accepted'; } catch { return false; }
  });
  const [signingIn, setSigningIn] = useState(false);

  // Onboarding state (shown after Google Sign-In when user doc does not yet exist)
  const [setupRole, setSetupRole] = useState<'client' | 'provider'>('client');
  const [setupName, setSetupName] = useState('');
  const [setupNeighborhood, setSetupNeighborhood] = useState('');
  const [setupAge, setSetupAge] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupBio, setSetupBio] = useState('');
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [formError, setFormError] = useState('');

  const prefilledNameUidRef = useRef<string | null>(null);

  useEffect(() => {
    const uid = firebaseUser?.uid ?? null;
    if (!uid || !firebaseUser?.displayName) return;
    if (prefilledNameUidRef.current === uid) return;
    prefilledNameUidRef.current = uid;
    setSetupName((prev) => (prev ? prev : firebaseUser.displayName || ''));
  }, [firebaseUser?.uid, firebaseUser?.displayName]);

  const handleGoogleSignIn = async () => {
    if (!ageConfirmedGate) {
      pushToast({
        title: '18+ confirmation required',
        description: 'Please confirm you are 18 years of age or older before continuing.',
        variant: 'warning',
      });
      return;
    }
    if (!legalAccepted) {
      pushToast({
        title: 'Terms and guidelines required',
        description: 'Please accept the Terms & Conditions and Community Guidelines before continuing.',
        variant: 'warning',
      });
      return;
    }
    try { sessionStorage.setItem('cherry_legal_acceptance_v1', 'accepted'); } catch { /* OAuth can continue without storage. */ }
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!legalAccepted) {
      setFormError('Please accept the Terms & Conditions and Community Guidelines first.');
      return;
    }
    const ageNum = Number(setupAge);
    if (!setupName.trim()) {
      setFormError('Please enter a display name.');
      return;
    }
    if (Number.isNaN(ageNum) || ageNum < 18 || ageNum > 99) {
      setFormError('All Cherry members must be at least 18 years old.');
      return;
    }
    setSavingOnboarding(true);
    try {
      await completeOnboarding({
        role: setupRole,
        displayName: setupName.trim(),
        neighborhood: setupNeighborhood,
        age: ageNum,
        phone: setupPhone.trim(),
        bio: setupBio.trim(),
      });
    } finally {
      setSavingOnboarding(false);
    }
  };

  // Step 2: Authenticated via Google, create Cherry Client or Companion profile
  if (firebaseUser && needsOnboarding) {
    if (savingOnboarding) {
      return (
        <div className="min-h-screen bg-[#FFF9FA] flex flex-col items-center justify-center gap-4 px-4">
          <div className="relative flex h-32 w-32 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-[3px] border-[#FCE7EF]/55 border-t-[#F42E85] animate-spin" />
            <img src="/cherry.png" alt="Cherry" className="h-20 w-20 object-contain" />
          </div>
          <p className="text-sm font-medium text-[#6B5362]">Creating your Cherry profile…</p>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#FFF8FB] grid grid-cols-1 lg:grid-cols-12">
        <div className="hidden lg:flex lg:col-span-5 relative bg-[#25131F] text-white flex-col justify-between p-10 overflow-hidden">
          <div className="absolute inset-0">
            <SafeImage
              src={ASSET_IMAGES.heroSunset}
              alt="Kenyan coast at dusk"
              className="w-full h-full object-cover"
              objectPosition="object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/92 via-[#25131F]/65 to-[#25131F]/45" />
          </div>
          <div className="relative z-10">
            <img src="/Cherry-Brand-Aligned.png" alt="Cherry — Good company. Better moments." className="h-auto w-[10.5rem] max-w-full object-contain" />
          </div>
          <div className="relative z-10 space-y-4">
            <p className="font-display text-3xl leading-snug font-semibold text-balance">
              Finish creating your Kenya profile.
            </p>
            <p className="text-sm text-white/75 leading-relaxed">
              Choose whether you are joining Cherry as a client seeking verified companionship or as a companion hosting curated evenings across Kenya.
            </p>
            <div className="pt-2 flex items-center gap-3 text-xs text-[#FF8DB7]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Adults 18+ only · Signed in as {firebaseUser.email}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-center px-5 py-8 sm:px-12 lg:px-16">
          <div className="w-full max-w-md mx-auto space-y-6">
            <div className="flex items-center justify-between">
              <img src="/Cherry-Brand-Aligned.png" alt="Cherry — Good company. Better moments." className="h-auto w-[7.5rem] object-contain" />
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B5362] hover:text-[#D91F55] min-h-[40px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Switch account
              </button>
            </div>

            <div>
              <p className="text-xs font-medium text-[#D91F55] mb-1">Kenya · Profile Setup</p>
              <h1 className="font-display text-3xl font-semibold text-[#25131F]">
                Join Cherry as
              </h1>
              <p className="text-sm text-[#6B5362] mt-1">
                Select your account type. Your account will be saved securely to your profile.
              </p>
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-[#D91F55] font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleOnboardingSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSetupRole('client')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    setupRole === 'client'
                      ? 'border-[#F42E85] bg-[#FCE7EF]/50 shadow-xs'
                      : 'border-[#EFE0E7] bg-white hover:border-[#FF8DB7]'
                  }`}
                >
                  <User className="w-5 h-5 text-[#D91F55] mb-2" />
                  <p className="text-sm font-semibold text-[#25131F]">Client</p>
                  <p className="text-xs text-[#6B5362] mt-0.5">Swipe nearby &amp; book</p>
                </button>
                <button
                  type="button"
                  onClick={() => setSetupRole('provider')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    setupRole === 'provider'
                      ? 'border-[#F42E85] bg-[#FCE7EF]/50 shadow-xs'
                      : 'border-[#EFE0E7] bg-white hover:border-[#FF8DB7]'
                  }`}
                >
                  <UserCheck className="w-5 h-5 text-[#D91F55] mb-2" />
                  <p className="text-sm font-semibold text-[#25131F]">Companion</p>
                  <p className="text-xs text-[#6B5362] mt-0.5">Host &amp; manage bookings</p>
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="Your display name"
                  className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    City or area
                  </label>
                  <select
                    required
                    value={setupNeighborhood}
                    onChange={(e) => setSetupNeighborhood(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                  >
                    <option value="" disabled>
                      Select a city or area
                    </option>
                    <optgroup label="Nairobi">
                      {NAIROBI_NEIGHBORHOODS.filter((location) => location !== 'All Nairobi').map((location) => (
                        <option key={location} value={location}>
                          {location}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Across Kenya">
                      {KENYA_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Age (18+)
                  </label>
                  <input
                    type="number"
                    min={18}
                    max={99}
                    required
                    value={setupAge}
                    onChange={(e) => setSetupAge(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] tabular-nums focus:border-[#F42E85] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                  Phone / WhatsApp contact (optional)
                </label>
                <input
                  type="tel"
                  value={setupPhone}
                  onChange={(e) => setSetupPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                  Short bio (optional)
                </label>
                <textarea
                  rows={3}
                  value={setupBio}
                  onChange={(e) => setSetupBio(e.target.value)}
                  placeholder="Favorite local dining spots, events, or interests..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingOnboarding}
                className="w-full h-12 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                {savingOnboarding
                  ? 'Creating profile...'
                  : `Enter Kenya marketplace as ${setupRole === 'client' ? 'Client' : 'Companion'}`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Step 1: Kenya-wide hero and Google Sign-In/Sign-Up
  return (
    <div className="min-h-screen bg-[#25131F] text-white flex flex-col relative overflow-hidden">
      <div className="absolute inset-0">
        <SafeImage
          src={ASSET_IMAGES.heroSunset}
          alt="Glamorous palm-lined dusk terrace ambiance"
          className="w-full h-full object-cover object-center"
          objectPosition="object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#25131F]/94 via-[#25131F]/78 to-[#25131F]/52" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#25131F] via-transparent to-[#25131F]/35" />
      </div>

      {/* Top bar */}
      <header className="relative z-10 w-full max-w-7xl mx-auto pl-3 pr-5 sm:pl-5 sm:pr-7 lg:pl-8 lg:pr-10 py-5 flex items-center justify-between gap-4">
        <img src="/Cherry-Brand-Aligned.png" alt="Cherry — Good company. Better moments." className="h-auto w-48 sm:w-[13.5rem] lg:w-60 object-contain object-left" />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#FF8DB7] font-medium">
            <MapPin className="w-3.5 h-3.5" />
            Across Kenya
          </span>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="h-10 px-4 sm:px-5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-xs sm:text-sm font-medium text-white backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Connecting...' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto pl-4 pr-6 sm:pl-6 sm:pr-8 lg:pl-10 lg:pr-12 py-6 lg:py-12 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
          <div className="lg:col-span-10 space-y-6">
            <p className="text-xs sm:text-sm text-[#FF8DB7] font-medium tracking-wide">
              Kenya · Verified 18+ companionship · KES &amp; USD
            </p>

            <h1 className="font-display text-[2.65rem] sm:text-5xl lg:text-[3.6rem] font-semibold leading-[1.04] tracking-[-0.045em] text-balance max-w-2xl">
              Curated company for unforgettable evenings across{' '}
              <span className="font-serif italic font-medium text-[#FF8DB7] tracking-[-0.035em]">Kenya.</span>
            </h1>

            <p className="text-sm sm:text-lg text-white/80 leading-relaxed max-w-xl">
              Cherry connects discerning adult clients with verified social companions across Kenya, built around discretion, consent, and effortless discovery.
            </p>

            {/* 18+ Confirmation */}
            <label className="inline-flex items-start gap-3 cursor-pointer select-none max-w-lg">
              <input
                type="checkbox"
                checked={ageConfirmedGate}
                onChange={(e) => setAgeConfirmedGate(e.target.checked)}
                className="mt-1 h-4.5 w-4.5 rounded border-white/40 accent-[#F42E85]"
              />
              <span className="text-xs sm:text-sm text-white/80 leading-relaxed">
                I confirm I am <strong className="text-white font-semibold">18 years of age or older</strong> and agree to Cherry’s community standards of mutual respect and discretion.
              </span>
            </label>

            <label className="inline-flex items-start gap-3 cursor-pointer select-none max-w-xl">
              <input
                type="checkbox"
                checked={legalAccepted}
                onChange={(e) => {
                  setLegalAccepted(e.target.checked);
                  if (!e.target.checked) {
                    try { sessionStorage.removeItem('cherry_legal_acceptance_v1'); } catch { /* Ignore storage restrictions. */ }
                  }
                }}
                className="mt-1 h-4.5 w-4.5 rounded border-white/40 accent-[#F42E85]"
              />
              <span className="text-xs sm:text-sm text-white/80 leading-relaxed">
                I agree to Cherry’s{' '}
                <a href="/terms" target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold text-white underline underline-offset-2">Terms &amp; Conditions</a>
                {' '}and{' '}
                <a href="/guidelines" target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold text-white underline underline-offset-2">Community Guidelines</a>.
              </span>
            </label>

            {/* Sign-in / Sign-up CTA */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 max-w-xl">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleGoogleSignIn()}
                className="h-13 px-6 rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-60 text-white text-sm sm:text-base font-semibold transition-all shadow-xl shadow-[#F42E85]/25 inline-flex items-center justify-center gap-3"
              >
                <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="w-[18px] h-[18px]"
                  >
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.31v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.09Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88l3.69-2.84Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.36c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0a11 11 0 0 0-9.85 7.06L5.84 9.9C6.71 7.29 9.14 4.36 12 4.36Z"
                    />
                  </svg>
                </span>
                <span>{signingIn ? 'Opening Google Sign-In...' : 'Sign in or Sign up with Google'}</span>
                <ArrowRight className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-lg pt-2 text-xs text-white/75">
              <div className="rounded-xl bg-white/8 border border-white/12 p-3">
                <p className="font-semibold text-white">Nearby swipe</p>
                <p className="mt-0.5 text-[11px] text-white/65">Discover across Kenya</p>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/12 p-3">
                <p className="font-semibold text-white">Direct chat</p>
                <p className="mt-0.5 text-[11px] text-white/65">Real-time messaging</p>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/12 p-3">
                <p className="font-semibold text-white">KES &amp; USD</p>
                <p className="mt-0.5 text-[11px] text-white/65">Instant currency toggle</p>
              </div>
            </div>
          </div>

        </div>
      </main>

      <footer className="relative z-10 w-full max-w-7xl mx-auto pl-4 pr-6 sm:pl-6 sm:pr-8 lg:pl-10 lg:pr-12 py-4 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/65">
        <span>cherry · Strictly 18+ adults · Kenya-wide curated companionship</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <a href="/terms" className="underline underline-offset-2 hover:text-white">Terms &amp; Conditions</a>
          <a href="/guidelines" className="underline underline-offset-2 hover:text-white">Community Guidelines</a>
          <span>Sign in with Google</span>
        </span>
      </footer>
    </div>
  );
}
