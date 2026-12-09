import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { CherryLogo } from '../../components/CherryLogo';
import { ASSET_IMAGES, NAIROBI_NEIGHBORHOODS } from '../../services/seedData';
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
  const [signingIn, setSigningIn] = useState(false);

  // Onboarding state (shown after Google Sign-In when user doc does not yet exist)
  const [setupRole, setSetupRole] = useState<'client' | 'provider'>('client');
  const [setupName, setSetupName] = useState('');
  const [setupNeighborhood, setSetupNeighborhood] = useState('Westlands');
  const [setupAge, setSetupAge] = useState('25');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupBio, setSetupBio] = useState('');
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (firebaseUser?.displayName && !setupName) {
      setSetupName(firebaseUser.displayName);
    }
  }, [firebaseUser?.displayName, setupName]);

  const handleGoogleSignIn = async () => {
    if (!ageConfirmedGate) {
      pushToast({
        title: '18+ confirmation required',
        description: 'Please confirm you are 18 years of age or older before continuing.',
        variant: 'warning',
      });
      return;
    }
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
    return (
      <div className="min-h-screen bg-[#FFF8FB] grid grid-cols-1 lg:grid-cols-12">
        <div className="hidden lg:flex lg:col-span-5 relative bg-[#25131F] text-white flex-col justify-between p-10 overflow-hidden">
          <div className="absolute inset-0">
            <SafeImage
              src={ASSET_IMAGES.heroSunset}
              alt="Nairobi dusk sunset terrace"
              className="w-full h-full object-cover"
              objectPosition="object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/92 via-[#25131F]/65 to-[#25131F]/45" />
          </div>
          <div className="relative z-10">
            <CherryLogo size="md" variant="light" />
          </div>
          <div className="relative z-10 space-y-4">
            <p className="font-display text-3xl leading-snug font-semibold text-balance">
              Finish creating your Nairobi profile.
            </p>
            <p className="text-sm text-white/75 leading-relaxed">
              Choose whether you are joining Cherry as a client seeking verified companionship or as a companion hosting curated evenings across Nairobi.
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
              <CherryLogo size="sm" variant="dark" />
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
              <p className="text-xs font-medium text-[#D91F55] mb-1">Nairobi · Profile Setup</p>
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
                  placeholder={setupRole === 'client' ? 'e.g. David Kamau' : 'e.g. Zuri Wanjiku'}
                  className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Nairobi neighborhood
                  </label>
                  <select
                    value={setupNeighborhood}
                    onChange={(e) => setSetupNeighborhood(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                  >
                    {NAIROBI_NEIGHBORHOODS.filter((n) => n !== 'All Nairobi').map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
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
                  placeholder="Favorite Nairobi dining spots, events, or interests..."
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
                  : `Enter Nairobi marketplace as ${setupRole === 'client' ? 'Client' : 'Companion'}`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Step 1: Glamorous Miami-inspired sunset hero & Google Sign-In/Sign-Up for Nairobi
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
      <header className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-5 flex items-center justify-between gap-4">
        <CherryLogo size="md" variant="light" />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#FF8DB7] font-medium">
            <MapPin className="w-3.5 h-3.5" />
            Nairobi, Kenya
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
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-6 lg:py-12 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center w-full">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm text-[#FF8DB7] font-medium tracking-wide">
              Nairobi · Verified 18+ companionship · KES &amp; USD
            </p>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.6rem] font-semibold leading-[1.08] tracking-[-0.02em] text-balance max-w-2xl">
              Curated company for unforgettable Nairobi evenings.
            </h1>

            <p className="text-sm sm:text-lg text-white/80 leading-relaxed max-w-xl">
              Cherry connects discerning adult clients with verified female social companions across Westlands, Riverside, Kilimani, and Karen — built around discretion, consent, and effortless discovery.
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

            {/* Sign-in / Sign-up CTA */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 max-w-xl">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleGoogleSignIn()}
                className="h-13 px-6 rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] disabled:opacity-60 text-white text-sm sm:text-base font-semibold transition-all shadow-xl shadow-[#F42E85]/25 inline-flex items-center justify-center gap-3"
              >
                <span className="w-6 h-6 rounded-full bg-white text-[#25131F] text-xs font-bold flex items-center justify-center shrink-0">
                  G
                </span>
                <span>{signingIn ? 'Opening Google Sign-In...' : 'Sign in or Sign up with Google'}</span>
                <ArrowRight className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 max-w-lg pt-2 text-xs text-white/75">
              <div className="rounded-xl bg-white/8 border border-white/12 p-3">
                <p className="font-semibold text-white">Nearby swipe</p>
                <p className="mt-0.5 text-[11px] text-white/65">Match across Nairobi</p>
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

          {/* Right column: Nairobi editorial portrait trio */}
          <div className="lg:col-span-5 hidden sm:grid grid-cols-2 gap-4 items-stretch">
            <div className="relative rounded-2xl overflow-hidden aspect-[3/4] shadow-2xl border border-white/15">
              <SafeImage
                src={ASSET_IMAGES.zuri}
                alt="Zuri Wanjiku — Westlands"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/85 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4">
                <p className="font-display text-xl font-semibold text-white">Zuri Wanjiku</p>
                <p className="text-xs text-white/80 mt-0.5">Westlands · 4.96 · Verified</p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="relative rounded-2xl overflow-hidden flex-1 shadow-2xl border border-white/15 min-h-[168px]">
                <SafeImage
                  src={ASSET_IMAGES.amani}
                  alt="Amani Muthoni — Riverside"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3.5 left-3.5 right-3.5">
                  <p className="font-display text-lg font-semibold text-white">Amani Muthoni</p>
                  <p className="text-[11px] text-white/80">Riverside · Art &amp; Galas</p>
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden flex-1 shadow-2xl border border-white/15 min-h-[168px]">
                <SafeImage
                  src={ASSET_IMAGES.sanaa}
                  alt="Sanaa Hassan — Karen"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3.5 left-3.5 right-3.5">
                  <p className="font-display text-lg font-semibold text-white">Sanaa Hassan</p>
                  <p className="text-[11px] text-white/80">Karen · Safari &amp; Sunset</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-10 py-4 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/65">
        <span>cherry · Strictly 18+ adults · Nairobi curated social companionship</span>
        <span>Sign in with Google · Choose Client or Companion profile</span>
      </footer>
    </div>
  );
}
