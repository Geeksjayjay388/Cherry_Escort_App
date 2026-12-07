import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { AuthScreen } from '../../types';
import { useCherry } from '../../hooks/useCherry';
import { CherryLogo } from '../../components/CherryLogo';
import { ASSET_IMAGES, MIAMI_NEIGHBORHOODS } from '../../services/seedData';
import { SafeImage } from '../../components/SafeImage';

export function AuthExperience() {
  const { enterDemoRole, loginWithCredentials, registerAccount, pushToast } = useCherry();
  const [screen, setScreen] = useState<AuthScreen>('welcome');
  const [ageConfirmedGate, setAgeConfirmedGate] = useState(true);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('client@cherry.demo');
  const [loginPassword, setLoginPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);

  // Registration & profile setup state
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regBirthYear, setRegBirthYear] = useState('1996');
  const [regAgeChecked, setRegAgeChecked] = useState(false);
  const [regError, setRegError] = useState('');

  const [setupRole, setSetupRole] = useState<'client' | 'provider'>('client');
  const [setupName, setSetupName] = useState('');
  const [setupNeighborhood, setSetupNeighborhood] = useState('Brickell');
  const [setupBio, setSetupBio] = useState('');

  // Forgot password state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoverySent, setRecoverySent] = useState(false);

  const handleQuickEnter = (role: 'client' | 'provider' | 'admin') => {
    if (!ageConfirmedGate) {
      pushToast({
        title: '18+ confirmation required',
        description: 'Please confirm you are 18 years of age or older to enter.',
        variant: 'warning',
      });
      return;
    }
    enterDemoRole(role);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim()) return;
    loginWithCredentials(loginEmail);
  };

  const handleRegisterStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    const currentYear = new Date().getFullYear();
    const age = currentYear - Number(regBirthYear);
    if (!regEmail.includes('@')) {
      setRegError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters.');
      return;
    }
    if (Number.isNaN(age) || age < 18 || age > 100) {
      setRegError('You must be at least 18 years old to register on cherry.');
      return;
    }
    if (!regAgeChecked) {
      setRegError('Please confirm the 18+ adult eligibility and community consent standards.');
      return;
    }
    setScreen('role-setup');
  };

  const handleCompleteSetup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupName.trim()) {
      setRegError('Please choose a display name.');
      return;
    }
    const age = Math.max(18, new Date().getFullYear() - Number(regBirthYear));
    registerAccount({
      displayName: setupName,
      email: regEmail,
      role: setupRole,
      neighborhood: setupNeighborhood,
      age,
      bio: setupBio,
    });
  };

  const handleRecoverySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.includes('@')) return;
    setRecoverySent(true);
    pushToast({
      title: 'Recovery link simulated',
      description: `Demo instructions prepared for ${recoveryEmail}.`,
      variant: 'info',
    });
  };

  // Welcome full-viewport Miami dusk hero
  if (screen === 'welcome') {
    return (
      <div className="min-h-screen bg-[#25131F] text-white flex flex-col relative overflow-hidden">
        {/* Background photography + measured contrast scrim */}
        <div className="absolute inset-0">
          <SafeImage
            src={ASSET_IMAGES.heroMiami}
            alt="Miami South Beach art deco terrace overlooking Biscayne Bay at golden hour dusk"
            className="w-full h-full object-cover object-center"
            objectPosition="object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#25131F]/92 via-[#25131F]/76 to-[#25131F]/48" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#25131F] via-transparent to-[#25131F]/35" />
        </div>

        {/* Clean 3-zone top bar */}
        <header className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-10 py-6 flex items-center justify-between gap-8">
          <CherryLogo size="md" variant="light" />
          <nav className="hidden md:flex items-center gap-7 text-sm text-white/80">
            <button
              type="button"
              onClick={() => handleQuickEnter('client')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Client access
            </button>
            <button
              type="button"
              onClick={() => handleQuickEnter('provider')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Provider portal
            </button>
            <button
              type="button"
              onClick={() => handleQuickEnter('admin')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Admin console
            </button>
            <button
              type="button"
              onClick={() => setScreen('register')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Create account
            </button>
          </nav>
          <button
            type="button"
            onClick={() => setScreen('login')}
            className="h-10 px-5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-sm font-medium text-white backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
          >
            Sign in
          </button>
        </header>

        {/* Main 2-column balanced content */}
        <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-6 lg:px-10 py-8 lg:py-14 flex items-center">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center w-full">
            {/* Left column: Editorial headline & role entry */}
            <div className="lg:col-span-7 space-y-7">
              <p className="text-sm text-[#FF8DB7] font-medium tracking-wide">
                Miami · Verified 18+ companionship · Interactive prototype
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold leading-[1.07] tracking-[-0.02em] text-balance max-w-2xl">
                Curated company for unforgettable Miami evenings.
              </h1>

              <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
                Cherry connects discerning adult clients with verified female social companions for fine dining, private galas, art previews, and coastal soirées — built around discretion, mutual respect, and consent.
              </p>

              {/* 18+ Confirmation check */}
              <label className="inline-flex items-start gap-3 cursor-pointer select-none max-w-lg">
                <input
                  type="checkbox"
                  checked={ageConfirmedGate}
                  onChange={(e) => setAgeConfirmedGate(e.target.checked)}
                  className="mt-1 h-4.5 w-4.5 rounded border-white/40 accent-[#F42E85]"
                />
                <span className="text-xs sm:text-sm text-white/80 leading-relaxed">
                  I confirm I am <strong className="text-white font-semibold">18 years of age or older</strong> and understand this is a local prototype using fictional adult profiles and simulated payments.
                </span>
              </label>

              {/* Primary Role Entry Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl pt-1">
                <button
                  type="button"
                  onClick={() => handleQuickEnter('client')}
                  className="group text-left p-5 rounded-2xl bg-[#F42E85] hover:bg-[#D91F55] text-white transition-all shadow-xl shadow-[#F42E85]/20 flex flex-col justify-between min-h-[124px]"
                >
                  <div className="flex items-center justify-between w-full">
                    <User className="w-5 h-5 text-white/90" />
                    <ArrowRight className="w-4.5 h-4.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <div className="mt-4">
                    <p className="text-base font-semibold">Enter as Client</p>
                    <p className="text-xs text-white/85 mt-0.5">
                      Browse verified profiles, Miami map &amp; book
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickEnter('provider')}
                  className="group text-left p-5 rounded-2xl bg-white text-[#25131F] hover:bg-[#FFF8FB] transition-all shadow-xl shadow-black/15 flex flex-col justify-between min-h-[124px]"
                >
                  <div className="flex items-center justify-between w-full">
                    <UserCheck className="w-5 h-5 text-[#D91F55]" />
                    <ArrowRight className="w-4.5 h-4.5 text-[#D91F55] transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <div className="mt-4">
                    <p className="text-base font-semibold">Enter as Provider</p>
                    <p className="text-xs text-[#6B5362] mt-0.5">
                      Manage requests, upload photos &amp; earnings
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/75 pt-1">
                <button
                  type="button"
                  onClick={() => setScreen('register')}
                  className="underline underline-offset-4 hover:text-white transition-colors"
                >
                  Create a new demo account
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => handleQuickEnter('admin')}
                  className="underline underline-offset-4 hover:text-white transition-colors"
                >
                  Open Admin dashboard
                </button>
                <span aria-hidden="true">·</span>
                <span>Role switching available anytime</span>
              </div>
            </div>

            {/* Right column: Editorial portrait preview trio (desktop & tablet) */}
            <div className="lg:col-span-5 hidden sm:grid grid-cols-2 gap-4 items-stretch">
              <button
                type="button"
                onClick={() => handleQuickEnter('client')}
                className="group relative rounded-2xl overflow-hidden aspect-[3/4] text-left shadow-2xl border border-white/15"
              >
                <SafeImage
                  src={ASSET_IMAGES.valeria}
                  alt="Valeria Cruz — South Beach"
                  className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/85 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="font-display text-xl font-semibold text-white">Valeria Cruz</p>
                  <p className="text-xs text-white/80 mt-0.5">South Beach · 4.96 · Verified</p>
                </div>
              </button>

              <div className="flex flex-col gap-4">
                <button
                  type="button"
                  onClick={() => handleQuickEnter('client')}
                  className="group relative rounded-2xl overflow-hidden flex-1 text-left shadow-2xl border border-white/15 min-h-[168px]"
                >
                  <SafeImage
                    src={ASSET_IMAGES.camille}
                    alt="Camille Laurent — Design District"
                    className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-3.5 left-3.5 right-3.5">
                    <p className="font-display text-lg font-semibold text-white">Camille Laurent</p>
                    <p className="text-[11px] text-white/80">Design District · Art &amp; Galas</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickEnter('client')}
                  className="group relative rounded-2xl overflow-hidden flex-1 text-left shadow-2xl border border-white/15 min-h-[168px]"
                >
                  <SafeImage
                    src={ASSET_IMAGES.amara}
                    alt="Amara Santos — Key Biscayne"
                    className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-3.5 left-3.5 right-3.5">
                    <p className="font-display text-lg font-semibold text-white">Amara Santos</p>
                    <p className="text-[11px] text-white/80">Key Biscayne · Yacht &amp; Sunset</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Quiet footer */}
        <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-10 py-5 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/65">
          <span>cherry · Strictly 18+ adults · Platonic social companionship &amp; event hosting</span>
          <span>Local browser prototype · Client &amp; provider data synchronized in real time</span>
        </footer>
      </div>
    );
  }

  // Secondary Auth Screens (Login / Register / Forgot Password / Role Setup)
  return (
    <div className="min-h-screen bg-[#FFF8FB] grid grid-cols-1 lg:grid-cols-12">
      {/* Left atmospheric panel on desktop */}
      <div className="hidden lg:flex lg:col-span-5 relative bg-[#25131F] text-white flex-col justify-between p-10 overflow-hidden">
        <div className="absolute inset-0">
          <SafeImage
            src={ASSET_IMAGES.heroMiami}
            alt="Miami golden hour terrace"
            className="w-full h-full object-cover"
            objectPosition="object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#25131F]/92 via-[#25131F]/65 to-[#25131F]/45" />
        </div>
        <div className="relative z-10">
          <button type="button" onClick={() => setScreen('welcome')}>
            <CherryLogo size="md" variant="light" />
          </button>
        </div>
        <div className="relative z-10 space-y-4">
          <p className="font-display text-3xl leading-snug font-semibold text-balance">
            Discretion, verification, and mutual respect in every booking.
          </p>
          <p className="text-sm text-white/75 leading-relaxed">
            Every companion on Cherry defines clear boundaries, public-venue first meetings, and consent-based arrival sharing.
          </p>
          <div className="pt-2 flex items-center gap-3 text-xs text-[#FF8DB7]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Adults 18+ only · Fictional prototype accounts</span>
          </div>
        </div>
      </div>

      {/* Right form column */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-20">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center justify-between mb-8">
            <button
              type="button"
              onClick={() => setScreen(screen === 'role-setup' ? 'register' : 'welcome')}
              className="inline-flex items-center gap-2 text-sm text-[#6B5362] hover:text-[#25131F] transition-colors min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div className="lg:hidden">
              <CherryLogo size="sm" variant="dark" />
            </div>
          </div>

          {screen === 'login' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl font-semibold text-[#25131F]">Welcome back</h1>
                <p className="text-sm text-[#6B5362] mt-1.5">
                  Sign in with a local demo account or enter any email to continue.
                </p>
              </div>

              {/* One-click demo credential fills */}
              <div className="grid grid-cols-3 gap-2 p-1 bg-[#FCE7EF]/60 rounded-xl">
                {[
                  { label: 'Client demo', email: 'client@cherry.demo' },
                  { label: 'Provider demo', email: 'provider@cherry.demo' },
                  { label: 'Admin demo', email: 'admin@cherry.demo' },
                ].map((preset) => (
                  <button
                    key={preset.email}
                    type="button"
                    onClick={() => setLoginEmail(preset.email)}
                    className={`py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      loginEmail === preset.email
                        ? 'bg-white text-[#25131F] shadow-xs'
                        : 'text-[#6B5362] hover:text-[#25131F]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#6B5362] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-sm font-medium text-[#25131F]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoverySent(false);
                        setRecoveryEmail(loginEmail);
                        setScreen('forgot-password');
                      }}
                      className="text-xs font-medium text-[#D91F55] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6B5362] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full h-11 pl-10 pr-11 rounded-xl border border-[#EFE0E7] bg-white text-sm text-[#25131F] focus:border-[#F42E85] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#6B5362] hover:text-[#25131F]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-12 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
                >
                  Sign in
                </button>
              </form>

              <p className="text-center text-sm text-[#6B5362]">
                New to cherry?{' '}
                <button
                  type="button"
                  onClick={() => setScreen('register')}
                  className="font-semibold text-[#D91F55] hover:underline"
                >
                  Create an account
                </button>
              </p>
            </div>
          )}

          {screen === 'register' && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-medium text-[#D91F55] mb-1">Step 1 of 2 · Eligibility</p>
                <h1 className="font-display text-3xl font-semibold text-[#25131F]">
                  Create your account
                </h1>
                <p className="text-sm text-[#6B5362] mt-1.5">
                  All Cherry members must be verified adults aged 18 or above.
                </p>
              </div>

              {regError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-[#D91F55] font-medium">
                  {regError}
                </div>
              )}

              <form onSubmit={handleRegisterStep1} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Birth year (18+ verification)
                  </label>
                  <input
                    type="number"
                    min={1925}
                    max={new Date().getFullYear()}
                    required
                    value={regBirthYear}
                    onChange={(e) => setRegBirthYear(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm tabular-nums focus:border-[#F42E85] focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-white border border-[#EFE0E7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regAgeChecked}
                    onChange={(e) => setRegAgeChecked(e.target.checked)}
                    className="mt-0.5 h-4.5 w-4.5 accent-[#F42E85]"
                  />
                  <span className="text-xs text-[#6B5362] leading-relaxed">
                    I confirm I am <strong className="text-[#25131F]">18 years of age or older</strong> and agree to Cherry’s safety guidelines prohibiting coercion, harassment, or illegal activity.
                  </span>
                </label>

                <button
                  type="submit"
                  className="w-full h-12 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
                >
                  Continue to role setup
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <p className="text-center text-sm text-[#6B5362]">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => setScreen('login')}
                  className="font-semibold text-[#D91F55] hover:underline"
                >
                  Sign in
                </button>
              </p>
            </div>
          )}

          {screen === 'role-setup' && (
            <div className="space-y-6">
              <div>
                <p className="text-xs font-medium text-[#D91F55] mb-1">Step 2 of 2 · Profile setup</p>
                <h1 className="font-display text-3xl font-semibold text-[#25131F]">
                  Choose your experience
                </h1>
                <p className="text-sm text-[#6B5362] mt-1.5">
                  Personalize your local prototype account. You can switch roles at any time.
                </p>
              </div>

              {regError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-[#D91F55] font-medium">
                  {regError}
                </div>
              )}

              <form onSubmit={handleCompleteSetup} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSetupRole('client')}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      setupRole === 'client'
                        ? 'border-[#F42E85] bg-[#FCE7EF]/45'
                        : 'border-[#EFE0E7] bg-white hover:border-[#FF8DB7]'
                    }`}
                  >
                    <User className="w-5 h-5 text-[#D91F55] mb-2" />
                    <p className="text-sm font-semibold text-[#25131F]">Client</p>
                    <p className="text-xs text-[#6B5362] mt-0.5">Book curated company</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupRole('provider')}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      setupRole === 'provider'
                        ? 'border-[#F42E85] bg-[#FCE7EF]/45'
                        : 'border-[#EFE0E7] bg-white hover:border-[#FF8DB7]'
                    }`}
                  >
                    <UserCheck className="w-5 h-5 text-[#D91F55] mb-2" />
                    <p className="text-sm font-semibold text-[#25131F]">Service provider</p>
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
                    placeholder={setupRole === 'client' ? 'e.g. Alexander Cole' : 'e.g. Isabella Vega'}
                    className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Primary Miami neighborhood
                  </label>
                  <select
                    value={setupNeighborhood}
                    onChange={(e) => setSetupNeighborhood(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none"
                  >
                    {MIAMI_NEIGHBORHOODS.filter((n) => n !== 'All Miami').map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                    Short introduction (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={setupBio}
                    onChange={(e) => setSetupBio(e.target.value)}
                    placeholder="Share your dining interests, languages, or event style..."
                    className="w-full px-4 py-2.5 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-12 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
                >
                  Enter cherry as {setupRole === 'client' ? 'Client' : 'Provider'}
                </button>
              </form>
            </div>
          )}

          {screen === 'forgot-password' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl font-semibold text-[#25131F]">
                  Password recovery
                </h1>
                <p className="text-sm text-[#6B5362] mt-1.5">
                  Enter your account email to receive a simulated recovery link.
                </p>
              </div>

              {recoverySent ? (
                <div className="rounded-2xl bg-white border border-[#EFE0E7] p-6 space-y-4">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                  <div>
                    <p className="text-base font-semibold text-[#25131F]">
                      Recovery link generated (demo)
                    </p>
                    <p className="text-sm text-[#6B5362] mt-1 leading-relaxed">
                      In a production deployment, reset instructions would be emailed to{' '}
                      <span className="font-medium text-[#25131F]">{recoveryEmail}</span>. For this prototype, you can sign straight back in with any password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen('login')}
                    className="w-full h-11 rounded-xl bg-[#25131F] text-white text-sm font-medium hover:bg-[#3a1f31] transition-colors"
                  >
                    Return to sign in
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRecoverySubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#25131F] mb-1.5">
                      Email address
                    </label>
                    <input
                      type="email"
                      required
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-4 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-12 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
                  >
                    Send reset instructions
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
