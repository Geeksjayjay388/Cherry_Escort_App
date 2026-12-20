import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BadgeCheck,
  Bookmark,
  Camera,
  ChevronRight,
  Coins,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  Shield,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  getKenyaCityLabel,
  KENYA_CITIES,
  NAIROBI_NEIGHBORHOODS,
} from '../../services/marketplaceData';
import { ProviderCard } from '../../components/ProviderCard';
import { SafeImage } from '../../components/SafeImage';
import {
  BOOKING_STATUS_META,
  compressImageToDataUrl,
  formatCurrency,
  formatDate,
  KES_PER_USD,
} from '../../utils/format';

type ProfileSection = 'account' | 'saved' | 'currency' | 'privacy' | 'support';

function IosSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
        checked ? 'bg-[#C13F69]' : 'bg-[#DED3D8]'
      }`}
    >
      <span
        className={`inline-block h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export function ClientProfile() {
  const {
    firebaseUser,
    userAccount,
    providers,
    bookings,
    currency,
    setCurrency,
    updateClientProfile,
    toggleSaveProvider,
    viewProviderProfile,
    startOrOpenConversation,
    openBookingModal,
    unblockAccount,
    setEmergencyModalOpen,
    requestSignOut,
    pushToast,
  } = useCherry();

  const [section, setSection] = useState<ProfileSection>('account');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(userAccount?.displayName || '');
  const [phone, setPhone] = useState(userAccount?.phone || '');
  const [neighborhood, setNeighborhood] = useState(userAccount?.neighborhood || 'Westlands');
  const [bio, setBio] = useState(userAccount?.bio || '');
  const [trustedName, setTrustedName] = useState(userAccount?.trustedContact.name || '');
  const [trustedPhone, setTrustedPhone] = useState(userAccount?.trustedContact.phone || '');

  useEffect(() => {
    if (!userAccount) return;
    setName(userAccount.displayName);
    setPhone(userAccount.phone);
    setNeighborhood(userAccount.neighborhood);
    setBio(userAccount.bio);
    setTrustedName(userAccount.trustedContact.name);
    setTrustedPhone(userAccount.trustedContact.phone);
  }, [
    userAccount?.id,
    userAccount?.displayName,
    userAccount?.phone,
    userAccount?.neighborhood,
    userAccount?.bio,
    userAccount?.trustedContact.name,
    userAccount?.trustedContact.phone,
  ]);

  if (!userAccount) return null;

  const savedProviders = providers.filter((p) =>
    userAccount.savedProviderIds.includes(p.id)
  );
  const bookingHistory = bookings.filter((b) => b.clientId === firebaseUser?.uid);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast({
        title: 'Unsupported photo format',
        description: 'Please pick a JPEG, PNG, or WebP image.',
        variant: 'warning',
      });
      e.target.value = '';
      return;
    }

    setUploadingAvatar(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 540, 0.78, 175000);
      await updateClientProfile({ avatarUrl: dataUrl });
    } catch (error) {
      pushToast({
        title: 'Could not update profile photo',
        description: error instanceof Error ? error.message : 'Please try a smaller JPEG or PNG photo.',
        variant: 'error',
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (!userAccount.avatarUrl) return;
    setUploadingAvatar(true);
    try {
      await updateClientProfile({ avatarUrl: '' });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const initials = name
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0]?.toUpperCase())
        .slice(0, 2)
        .join('');
      await updateClientProfile({
        displayName: name.trim() || userAccount.displayName,
        phone: phone.trim(),
        neighborhood,
        city: getKenyaCityLabel(neighborhood),
        bio: bio.trim(),
        initials: initials || userAccount.initials,
        trustedContact: { name: trustedName.trim(), phone: trustedPhone.trim() },
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const locationDisplay =
    userAccount.city === `${userAccount.neighborhood}, Kenya`
      ? userAccount.city
      : `${userAccount.neighborhood}, ${userAccount.city}`;

  return (
    <div className="mx-auto space-y-6 w-full max-w-[1440px]">
      {/* iOS Profile Hero Card */}
      <section className="relative overflow-hidden rounded-[28px] bg-white border border-[#EDE3E7] shadow-[0_14px_38px_-14px_rgba(53,25,35,0.12)]">
        <div className="h-24 sm:h-28 bg-gradient-to-r from-[#351923] via-[#6D223D] to-[#9F3154] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,rgba(255,180,206,0.28),transparent_48%)]" />
          <svg aria-hidden="true" className="absolute inset-0 h-full w-full opacity-[0.17]" viewBox="0 0 1200 180" preserveAspectRatio="xMidYMid slice" fill="none">
            <g stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M70 38c-12-15-33-6-27 10 4 10 23 21 27 24 4-3 23-14 27-24 6-16-15-25-27-10Z" />
              <path d="M170 100c17-21 40-5 29 12-7 11-20 17-29 20-9-3-22-9-29-20-11-17 12-33 29-12Zm0 0v32" />
              <path d="M335 28c0 18-15 33-33 33s-33-15-33-33c18 0 33-12 33-27 0 15 15 27 33 27Z" />
              <path d="M438 118c9-20 38-20 47 0m-24-6v29m-13-7h26" />
              <path d="M580 43c-10-10-28-3-24 10 3 8 18 17 24 20 6-3 21-12 24-20 4-13-14-20-24-10Z" />
              <path d="M707 115c13-25 38-25 51 0m-42-7c-10-13-5-25 8-28 1 12 8 19 18 21m-13 14 4 16h18l4-16" />
              <path d="M858 35c15-15 38 1 25 17l-26 27-26-27c-13-16 10-32 25-17 1 1 1 1 2 0Z" />
              <path d="M1000 112c0-18 12-31 29-31s29 13 29 31v20h-58v-20Zm15-34c0-11 6-18 14-18s14 7 14 18m-26 33h24" />
              <path d="M1121 31c12 0 22 10 22 22s-10 22-22 22-22-10-22-22 10-22 22-22Zm-7 22 5 5 10-12" />
            </g>
            <g fill="white" opacity="0.8"><circle cx="220" cy="38" r="2"/><circle cx="386" cy="95" r="2"/><circle cx="640" cy="91" r="2"/><circle cx="926" cy="111" r="2"/><circle cx="1080" cy="35" r="2"/></g>
          </svg>
        </div>

        <div className="px-5 sm:px-7 pb-8 -mt-11 sm:-mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            {/* Avatar with direct upload button */}
            <div className="relative w-24 h-24 shrink-0">
              <div className="w-24 h-24 rounded-full ring-4 ring-white bg-[#25131F] overflow-hidden shadow-[0_10px_26px_rgba(37,19,31,0.25)]">
                {userAccount.avatarUrl ? (
                  <SafeImage
                    src={userAccount.avatarUrl}
                    alt={userAccount.displayName}
                    fallbackName={userAccount.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#351923] text-white font-display text-3xl font-semibold flex items-center justify-center">
                    {userAccount.initials}
                  </div>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 rounded-full bg-black/55 backdrop-blur-xs flex items-center justify-center">
                    <span className="w-6 h-6 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#C13F69] hover:bg-[#9F3154] text-white flex items-center justify-center shadow-lg ring-2 ring-white transition-colors disabled:opacity-50"
                aria-label="Change profile picture"
                title="Change profile picture"
              >
                <Camera className="w-4 h-4" />
              </button>

              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleAvatarUpload(e)}
                className="hidden"
                aria-label="Upload profile photo"
              />
            </div>

            <div className="pt-1 sm:pb-1 sm:translate-y-8 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#351923] tracking-[-0.03em]">
                  {userAccount.displayName}
                </h1>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  18+ Verified
                </span>
              </div>

              <p className="text-xs sm:text-sm text-[#7D6976] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 text-[#351923] font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#C13F69]" />
                  {locationDisplay}
                </span>
                <span aria-hidden="true">·</span>
                <span>Member since {userAccount.memberSince}</span>
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="h-8 px-3.5 rounded-full bg-[#F7E9ED] hover:bg-[#C13F69] text-[#8F294E] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingAvatar
                    ? 'Uploading photo...'
                    : userAccount.avatarUrl
                    ? 'Change profile photo'
                    : 'Upload profile photo'}
                </button>
                {userAccount.avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => void handleRemoveAvatar()}
                    className="h-8 px-3 rounded-full border border-[#E8DCE1] hover:border-rose-300 text-xs font-medium text-[#7D6976] hover:text-[#9F3154] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F2EAEF]">
            <div className="flex items-center gap-4 text-center">
              <div>
                <p className="font-display text-lg font-semibold text-[#351923] tabular-nums">
                  {savedProviders.length}
                </p>
                <p className="text-[11px] text-[#7D6976]">Saved</p>
              </div>
              <div className="w-px h-7 bg-[#EDE3E7]" />
              <div>
                <p className="font-display text-lg font-semibold text-[#351923] tabular-nums">
                  {bookingHistory.length}
                </p>
                <p className="text-[11px] text-[#7D6976]">Bookings</p>
              </div>
            </div>

            <button
              type="button"
              onClick={requestSignOut}
              className="h-10 px-4 rounded-full border border-[#E8DCE1] hover:border-[#9F3154] text-xs font-semibold text-[#351923] hover:text-[#9F3154] inline-flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign out
            </button>
          </div>
        </div>
      </section>

      {/* iOS Segmented Tab Bar */}
      <div className="flex items-center gap-1 p-1.5 bg-[#F3EAEE] border border-[#E8DCE1] rounded-[18px] overflow-x-auto no-scrollbar shadow-2xs">
        {[
          { id: 'account' as const, label: 'Personal info', icon: User },
          { id: 'saved' as const, label: `Saved (${savedProviders.length})`, icon: Bookmark },
          { id: 'currency' as const, label: `Currency (${currency})`, icon: Coins },
          { id: 'privacy' as const, label: 'Privacy & security', icon: Lock },
          { id: 'support' as const, label: 'Safety & support', icon: HelpCircle },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`relative h-10 px-4 rounded-[13px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                active ? 'text-white' : 'text-[#6B5362] hover:text-[#351923]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="clientProfileTab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[13px] bg-[#351923] shadow-sm"
                />
              )}
              <Icon className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={section}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
        >
          {/* Personal Info + Booking History */}
          {section === 'account' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveAccount}
                className="lg:col-span-8 bg-white border border-[#EDE3E7] rounded-[24px] p-5 sm:p-7 space-y-5 shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]"
              >
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#351923]">
                    Personal details
                  </h2>
                  <p className="text-xs text-[#7D6976] mt-0.5">
                    Used on private inquiries and discreet booking confirmations.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#351923] mb-1.5">
                      Display name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm text-[#351923] focus:bg-white focus:border-[#C13F69] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#351923] mb-1.5">
                      Email address
                    </label>
                    <input
                      type="email"
                      disabled
                      value={userAccount.email}
                      className="w-full h-11 px-3.5 rounded-[14px] border border-[#EDE3E7] bg-[#F5EFF2] text-sm text-[#7D6976]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#351923] mb-1.5">
                      Phone / WhatsApp (private)
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+254 7XX XXX XXX"
                      className="w-full h-11 px-3.5 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm tabular-nums text-[#351923] focus:bg-white focus:border-[#C13F69] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#351923] mb-1.5">
                      City or area
                    </label>
                    <select
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm text-[#351923] focus:bg-white focus:border-[#C13F69] focus:outline-none"
                    >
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
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#351923] mb-1.5">
                    Short introduction (shown only to companions you message)
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share a brief note about your etiquette, schedule preferences, or favorite Nairobi spots..."
                    className="w-full px-3.5 py-2.5 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm text-[#351923] focus:bg-white focus:border-[#C13F69] focus:outline-none resize-none"
                  />
                </div>

                <div className="pt-4 border-t border-[#F2EAEF] space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-[#351923]">
                      Trusted safety check-in contact
                    </p>
                    <p className="text-[11px] text-[#7D6976]">
                      Optional friend or contact reachable from your safety panel.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <input
                      type="text"
                      value={trustedName}
                      onChange={(e) => setTrustedName(e.target.value)}
                      placeholder="Contact name"
                      className="w-full h-11 px-3.5 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm focus:bg-white focus:border-[#C13F69] focus:outline-none"
                    />
                    <input
                      type="tel"
                      value={trustedPhone}
                      onChange={(e) => setTrustedPhone(e.target.value)}
                      placeholder="+254 7XX XXX XXX"
                      className="w-full h-11 px-3.5 rounded-[14px] bg-[#FAF6F8] border border-[#E8DCE1] text-sm tabular-nums focus:bg-white focus:border-[#C13F69] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingAccount}
                    className="h-11 px-6 rounded-full bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-55 text-white text-sm font-semibold transition-colors shadow-sm"
                  >
                    {savingAccount ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>

              <div className="lg:col-span-4 bg-white border border-[#EDE3E7] rounded-[24px] p-5 sm:p-6 space-y-4 shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]">
                <h2 className="font-display text-xl font-semibold text-[#351923]">
                  Booking history ({bookingHistory.length})
                </h2>
                {bookingHistory.length === 0 ? (
                  <div className="rounded-[18px] bg-[#FAF6F8] border border-dashed border-[#E2D4DA] p-6 text-center">
                    <p className="text-xs text-[#7D6976]">No bookings recorded yet.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#F2EAEF]">
                    {bookingHistory.slice(0, 6).map((bk) => (
                      <div key={bk.id} className="py-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#351923] truncate">{bk.providerName}{providers.some((provider) => provider.id === bk.providerId && provider.verificationStatus === 'verified') && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#1D9BF0] align-[-2px]" aria-label="Verified companion" />}</p>
                          <p className="text-[#7D6976] truncate mt-0.5">
                            {formatDate(bk.date)} · {bk.referenceCode}
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="font-semibold text-sm text-[#351923]">
                            {formatCurrency(bk.totalAmountKes, currency)}
                          </p>
                          <p className={`font-medium mt-0.5 ${BOOKING_STATUS_META[bk.status].textClass}`}>
                            {BOOKING_STATUS_META[bk.status].label}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Saved Providers */}
          {section === 'saved' &&
            (savedProviders.length === 0 ? (
              <div className="bg-white border border-[#EDE3E7] rounded-[24px] p-12 text-center shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]">
                <p className="font-display text-2xl font-semibold text-[#351923]">No saved profiles yet</p>
                <p className="text-sm text-[#7D6976] mt-1.5">
                  Tap the heart or swipe right on companions you like while exploring Kenya.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {savedProviders.map((p) => (
                  <ProviderCard
                    key={p.id}
                    provider={p}
                    isSaved
                    onToggleSave={(id) => void toggleSaveProvider(id)}
                    onViewProfile={viewProviderProfile}
                    onMessage={(id) => void startOrOpenConversation(id)}
                    onBookNow={openBookingModal}
                  />
                ))}
              </div>
            ))}

          {/* Currency Preferences */}
          {section === 'currency' && (
            <div className="bg-white border border-[#EDE3E7] rounded-[24px] p-6 space-y-5 max-w-xl shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#351923]">
                  Display currency
                </h2>
                <p className="text-xs text-[#7D6976] mt-1 leading-relaxed">
                  Switch rates across Kenya-wide profiles, swipes, and bookings between Kenyan Shillings (KES) and US Dollars (USD). Conversion reference: 1 USD = {KES_PER_USD} KES.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(['KES', 'USD'] as const).map((code) => {
                  const active = currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setCurrency(code)}
                      className={`p-4 rounded-[18px] border text-left transition-all ${
                        active
                          ? 'border-[#C13F69] bg-[#F7E9ED]/65 shadow-xs'
                          : 'border-[#E8DCE1] bg-[#FAF6F8] hover:border-[#D9A4B5]'
                      }`}
                    >
                      <p className="text-base font-semibold text-[#351923]">
                        {code === 'KES' ? 'KES (KSh)' : 'USD ($)'}
                      </p>
                      <p className="text-xs text-[#7D6976] mt-0.5">
                        {code === 'KES' ? 'Kenyan Shillings (Default)' : 'Converted to US Dollars'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Privacy & Security */}
          {section === 'privacy' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#EDE3E7] rounded-[24px] p-6 space-y-4 shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]">
                <h2 className="font-display text-xl font-semibold text-[#351923]">
                  Privacy preferences
                </h2>
                <div className="divide-y divide-[#F2EAEF]">
                  {[
                    {
                      key: 'discreetBillingDescriptor' as const,
                      title: 'Discreet reference labeling',
                      desc: 'Use neutral hospitality terminology on booking summaries.',
                    },
                    {
                      key: 'hideLastSeen' as const,
                      title: 'Hide active / last-seen timestamps',
                      desc: 'Keep your online status private inside chat threads.',
                    },
                    {
                      key: 'requireMutualLocationConsent' as const,
                      title: 'Mutual consent for arrival sharing',
                      desc: 'Arrival sharing activates strictly for confirmed engagements.',
                    },
                    {
                      key: 'allowProfilePreviewToProviders' as const,
                      title: 'Share intro bio on booking requests',
                      desc: 'Helps verified companions review requests faster.',
                    },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#351923]">{item.title}</p>
                        <p className="text-xs text-[#7D6976] mt-0.5 leading-relaxed">{item.desc}</p>
                      </div>
                      <IosSwitch
                        checked={userAccount.privacy[item.key]}
                        label={item.title}
                        onChange={(next) =>
                          void updateClientProfile({
                            privacy: { ...userAccount.privacy, [item.key]: next },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#EDE3E7] rounded-[24px] p-6 space-y-5 shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]">
                <h2 className="font-display text-xl font-semibold text-[#351923]">
                  Security &amp; blocked accounts
                </h2>
                <div className="flex items-center justify-between gap-4 py-3 border-b border-[#F2EAEF]">
                  <div>
                    <p className="text-sm font-semibold text-[#351923]">New device sign-in alerts</p>
                    <p className="text-xs text-[#7D6976] mt-0.5">Keep security notifications enabled.</p>
                  </div>
                  <IosSwitch
                    checked={userAccount.security.loginAlerts}
                    label="New device sign-in alerts"
                    onChange={(next) =>
                      void updateClientProfile({
                        security: { ...userAccount.security, loginAlerts: next },
                      })
                    }
                  />
                </div>

                <div className="pt-1 space-y-2.5">
                  <p className="text-xs font-semibold text-[#351923]">
                    Blocked profiles ({userAccount.blockedIds.length})
                  </p>
                  {userAccount.blockedIds.length === 0 ? (
                    <p className="text-xs text-[#7D6976]">You haven’t blocked any accounts.</p>
                  ) : (
                    <div className="space-y-2">
                      {userAccount.blockedIds.map((id) => {
                        const p = providers.find((pr) => pr.id === id);
                        return (
                          <div
                            key={id}
                            className="flex items-center justify-between text-xs p-3 rounded-[14px] bg-[#FAF6F8] border border-[#EDE3E7]"
                          >
                            <span className="font-semibold text-[#351923]">
                              {p?.displayName ?? id}
                            </span>
                            <button
                              type="button"
                              onClick={() => void unblockAccount(id)}
                              className="text-[#9F3154] font-semibold hover:underline"
                            >
                              Unblock
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Support & Safety */}
          {section === 'support' && (
            <div className="bg-white border border-[#EDE3E7] rounded-[24px] p-6 space-y-5 max-w-2xl shadow-[0_8px_26px_-14px_rgba(53,25,35,0.08)]">
              <h2 className="font-display text-xl font-semibold text-[#351923]">
                Kenya safety &amp; assistance
              </h2>
              <button
                type="button"
                onClick={() => setEmergencyModalOpen(true)}
                className="w-full p-4 rounded-[18px] bg-[#FAF6F8] hover:bg-[#F7E9ED]/70 border border-[#EDE3E7] hover:border-[#D9A4B5] flex items-center justify-between gap-4 text-left transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-[14px] bg-[#F7E9ED] text-[#9F3154] flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#351923]">Emergency assistance panel</p>
                    <p className="text-xs text-[#7D6976] mt-0.5">
                      Trusted contact check-in, Kenya emergency lines (999 / 112), and 60-minute timer.
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4.5 h-4.5 text-[#8D8187] shrink-0" />
              </button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
