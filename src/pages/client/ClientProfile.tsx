import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Camera,
  Coins,
  HelpCircle,
  Lock,
  LogOut,
  Shield,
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
    openBookingModal,
    unblockAccount,
    setEmergencyModalOpen,
    logout,
    pushToast,
  } = useCherry();

  const [section, setSection] = useState<ProfileSection>('account');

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
  }, [userAccount]);

  if (!userAccount) return null;

  const savedProviders = providers.filter((p) =>
    userAccount.savedProviderIds.includes(p.id)
  );
  const bookingHistory = bookings.filter((b) => b.clientId === firebaseUser?.uid);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 480, 0.72);
      await updateClientProfile({ avatarUrl: dataUrl });
    } catch {
      pushToast({ title: 'Could not read image file', variant: 'error' });
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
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
  };

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            {userAccount.avatarUrl ? (
              <SafeImage
                src={userAccount.avatarUrl}
                alt={userAccount.displayName}
                fallbackName={userAccount.displayName}
                className="w-18 h-18 rounded-2xl"
              />
            ) : (
              <div className="w-18 h-18 rounded-2xl bg-[#25131F] text-white font-display text-2xl font-semibold flex items-center justify-center">
                {userAccount.initials}
              </div>
            )}
            <label className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#F42E85] hover:bg-[#D91F55] text-white flex items-center justify-center shadow-md cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="sr-only"
              />
            </label>
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#25131F]">
              {userAccount.displayName}
            </h1>
            <p className="text-xs text-[#6B5362] mt-1">
              {userAccount.city === `${userAccount.neighborhood}, Kenya`
                ? userAccount.city
                : `${userAccount.neighborhood}, ${userAccount.city}`} · Member since {userAccount.memberSince} · 18+ verified
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          className="h-10 px-4 rounded-xl border border-[#EFE0E7] hover:border-[#D91F55] text-xs font-semibold text-[#25131F] hover:text-[#D91F55] inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>

      {/* Section tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#EFE0E7] rounded-xl overflow-x-auto no-scrollbar">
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
              className={`h-10 px-4 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-[#25131F] text-white font-semibold' : 'text-[#6B5362] hover:text-[#25131F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Personal Info + Booking History */}
      {section === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveAccount}
            className="lg:col-span-7 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Personal information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Display name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  disabled
                  value={userAccount.email}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-[#FFF8FB] text-sm text-[#6B5362]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Phone / WhatsApp (private)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm tabular-nums focus:border-[#F42E85] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  City or area
                </label>
                <select
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm bg-white focus:border-[#F42E85] focus:outline-none"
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
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Short introduction (shown only to companions you inquire with)
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none resize-none"
              />
            </div>

            <div className="pt-3 border-t border-[#EFE0E7] space-y-3">
              <p className="text-xs font-semibold text-[#25131F]">
                Trusted safety check-in contact
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={trustedName}
                  onChange={(e) => setTrustedName(e.target.value)}
                  placeholder="Contact name"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
                />
                <input
                  type="tel"
                  value={trustedPhone}
                  onChange={(e) => setTrustedPhone(e.target.value)}
                  placeholder="+254 7XX XXX XXX"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm tabular-nums focus:border-[#F42E85] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="h-11 px-6 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
              >
                Save changes
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Booking history ({bookingHistory.length})
            </h2>
            {bookingHistory.length === 0 ? (
              <p className="text-xs text-[#6B5362]">No bookings recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#EFE0E7]">
                {bookingHistory.slice(0, 6).map((bk) => (
                  <div key={bk.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#25131F] truncate">{bk.providerName}</p>
                      <p className="text-[#6B5362] truncate">
                        {formatDate(bk.date)} · {bk.referenceCode}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-semibold text-[#25131F]">
                        {formatCurrency(bk.totalAmountKes, currency)}
                      </p>
                      <p className={BOOKING_STATUS_META[bk.status].textClass}>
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
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center">
            <p className="font-display text-xl font-semibold text-[#25131F]">No saved profiles yet</p>
            <p className="text-sm text-[#6B5362] mt-1">
              Bookmark or swipe right on companions you like while exploring Kenya.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedProviders.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                isSaved
                onToggleSave={(id) => void toggleSaveProvider(id)}
                onViewProfile={viewProviderProfile}
                onBookNow={openBookingModal}
              />
            ))}
          </div>
        ))}

      {/* Currency Preferences */}
      {section === 'currency' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5 max-w-xl">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Display currency
            </h2>
            <p className="text-xs text-[#6B5362] mt-1">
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
                  className={`p-4 rounded-xl border text-left transition-all ${
                    active
                      ? 'border-[#F42E85] bg-[#FCE7EF]/50'
                      : 'border-[#EFE0E7] hover:border-[#FF8DB7]'
                  }`}
                >
                  <p className="text-base font-semibold text-[#25131F]">
                    {code === 'KES' ? 'KES (KSh)' : 'USD ($)'}
                  </p>
                  <p className="text-xs text-[#6B5362] mt-0.5">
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
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Privacy preferences
            </h2>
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
                desc: 'Arrival sharing never activates unless both parties opt in on confirmed bookings.',
              },
              {
                key: 'allowProfilePreviewToProviders' as const,
                title: 'Share intro bio on booking requests',
                desc: 'Helps verified Nairobi companions review requests faster.',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 py-2.5 border-b border-[#EFE0E7] last:border-0 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-medium text-[#25131F]">{item.title}</p>
                  <p className="text-xs text-[#6B5362] mt-0.5">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={userAccount.privacy[item.key]}
                  onChange={(e) =>
                    void updateClientProfile({
                      privacy: { ...userAccount.privacy, [item.key]: e.target.checked },
                    })
                  }
                  className="mt-1 h-4.5 w-4.5 accent-[#F42E85] shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Security &amp; blocked accounts
            </h2>
            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 py-2 border-b border-[#EFE0E7] cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#25131F]">New device sign-in alerts</p>
                  <p className="text-xs text-[#6B5362]">Keep security notifications enabled.</p>
                </div>
                <input
                  type="checkbox"
                  checked={userAccount.security.loginAlerts}
                  onChange={(e) =>
                    void updateClientProfile({
                      security: { ...userAccount.security, loginAlerts: e.target.checked },
                    })
                  }
                  className="mt-1 h-4.5 w-4.5 accent-[#F42E85]"
                />
              </label>
            </div>

            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold text-[#25131F]">
                Blocked profiles ({userAccount.blockedIds.length})
              </p>
              {userAccount.blockedIds.length === 0 ? (
                <p className="text-xs text-[#6B5362]">You haven’t blocked any accounts.</p>
              ) : (
                <div className="space-y-2">
                  {userAccount.blockedIds.map((id) => {
                    const p = providers.find((pr) => pr.id === id);
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#FFF8FB] border border-[#EFE0E7]"
                      >
                        <span className="font-medium text-[#25131F]">
                          {p?.displayName ?? id}
                        </span>
                        <button
                          type="button"
                          onClick={() => void unblockAccount(id)}
                          className="text-[#D91F55] font-semibold hover:underline"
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
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5 max-w-2xl">
          <h2 className="font-display text-xl font-semibold text-[#25131F]">
            Nairobi safety &amp; assistance
          </h2>
          <div className="p-4 rounded-xl border border-[#EFE0E7] flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#25131F]">Emergency assistance interface</p>
              <p className="text-xs text-[#6B5362]">
                Trusted contact check-in, Kenya emergency lines (999 / 112), and 60-minute check-in timer.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEmergencyModalOpen(true)}
              className="h-9 px-3.5 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Shield className="w-3.5 h-3.5" />
              Open safety panel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
