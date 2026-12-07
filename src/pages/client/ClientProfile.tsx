import React, { useState } from 'react';
import {
  Bookmark,
  Camera,
  CreditCard,
  HelpCircle,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  User,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { MIAMI_NEIGHBORHOODS } from '../../services/seedData';
import { ProviderCard } from '../../components/ProviderCard';
import { SafeImage } from '../../components/SafeImage';
import {
  BOOKING_STATUS_META,
  compressImageToDataUrl,
  formatCurrency,
  formatDate,
} from '../../utils/format';

type ProfileSection = 'account' | 'saved' | 'payments' | 'privacy' | 'support';

export function ClientProfile() {
  const {
    state,
    activeClient,
    updateClientProfile,
    addPaymentMethod,
    removePaymentMethod,
    setDefaultPaymentMethod,
    toggleSaveProvider,
    viewProviderProfile,
    openBookingModal,
    unblockAccount,
    setEmergencyModalOpen,
    resetDemoData,
    logout,
    pushToast,
  } = useCherry();

  const [section, setSection] = useState<ProfileSection>('account');

  // Form states
  const [name, setName] = useState(activeClient.displayName);
  const [email, setEmail] = useState(activeClient.email);
  const [phone, setPhone] = useState(activeClient.phone);
  const [neighborhood, setNeighborhood] = useState(activeClient.neighborhood);
  const [bio, setBio] = useState(activeClient.bio);
  const [trustedName, setTrustedName] = useState(activeClient.trustedContact.name);
  const [trustedPhone, setTrustedPhone] = useState(activeClient.trustedContact.phone);

  // Add simulated card modal inline
  const [showAddCard, setShowAddCard] = useState(false);
  const [cardBrand, setCardBrand] = useState<'Visa' | 'Mastercard' | 'Amex'>('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [cardExpiry, setCardExpiry] = useState('09/29');

  const savedProviders = state.providers.filter((p) =>
    activeClient.savedProviderIds.includes(p.id)
  );
  const bookingHistory = state.bookings.filter((b) => b.clientId === activeClient.id);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 480, 0.82);
      updateClientProfile({ avatarUrl: dataUrl });
    } catch {
      pushToast({ title: 'Could not read image file', variant: 'error' });
    }
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const initials = name
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0]?.toUpperCase())
      .slice(0, 2)
      .join('');
    updateClientProfile({
      displayName: name.trim() || activeClient.displayName,
      email: email.trim(),
      phone: phone.trim(),
      neighborhood,
      bio: bio.trim(),
      initials: initials || activeClient.initials,
      trustedContact: { name: trustedName.trim(), phone: trustedPhone.trim() },
    });
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cardLast4.replace(/\D/g, '').slice(-4).padStart(4, '0');
    addPaymentMethod({
      brand: cardBrand,
      last4: cleaned,
      expiry: cardExpiry || '12/29',
      holderName: activeClient.displayName,
      isDefault: activeClient.paymentMethods.length === 0,
    });
    setCardLast4('');
    setShowAddCard(false);
  };

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            {activeClient.avatarUrl ? (
              <SafeImage
                src={activeClient.avatarUrl}
                alt={activeClient.displayName}
                fallbackName={activeClient.displayName}
                className="w-18 h-18 rounded-2xl"
              />
            ) : (
              <div className="w-18 h-18 rounded-2xl bg-[#25131F] text-white font-display text-2xl font-semibold flex items-center justify-center">
                {activeClient.initials}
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
              {activeClient.displayName}
            </h1>
            <p className="text-xs text-[#6B5362] mt-1">
              {activeClient.neighborhood}, {activeClient.city} · Member since {activeClient.memberSince} · 18+ verified
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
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
          { id: 'payments' as const, label: 'Payments', icon: CreditCard },
          { id: 'privacy' as const, label: 'Privacy & security', icon: Lock },
          { id: 'support' as const, label: 'Support & safety', icon: HelpCircle },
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

      {/* Personal Info + Compact Booking History */}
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
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Phone (private)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm tabular-nums focus:border-[#F42E85] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Primary neighborhood
                </label>
                <select
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm bg-white focus:border-[#F42E85] focus:outline-none"
                >
                  {MIAMI_NEIGHBORHOODS.filter((n) => n !== 'All Miami').map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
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
                  placeholder="Contact phone"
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
                    <p className="font-semibold text-[#25131F]">{formatCurrency(bk.totalAmount)}</p>
                    <p className={BOOKING_STATUS_META[bk.status].textClass}>
                      {BOOKING_STATUS_META[bk.status].label}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Saved Providers */}
      {section === 'saved' && (
        savedProviders.length === 0 ? (
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center">
            <p className="font-display text-xl font-semibold text-[#25131F]">No saved profiles yet</p>
            <p className="text-sm text-[#6B5362] mt-1">
              Bookmark companions you admire while exploring Miami.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedProviders.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                isSaved
                onToggleSave={toggleSaveProvider}
                onViewProfile={viewProviderProfile}
                onBookNow={openBookingModal}
              />
            ))}
          </div>
        )
      )}

      {/* Simulated Payment Methods */}
      {section === 'payments' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5 max-w-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#25131F]">
                Payment methods (simulated)
              </h2>
              <p className="text-xs text-[#6B5362] mt-1">
                Prototype interface only — do not enter real card numbers. No real charges are ever processed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddCard((v) => !v)}
              className="h-9 px-3.5 rounded-xl bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add demo card
            </button>
          </div>

          {showAddCard && (
            <form
              onSubmit={handleAddCard}
              className="p-4 rounded-xl bg-[#FFF8FB] border border-[#EFE0E7] space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={cardBrand}
                  onChange={(e) => setCardBrand(e.target.value as typeof cardBrand)}
                  className="h-10 px-3 rounded-lg border border-[#EFE0E7] bg-white text-sm"
                >
                  <option value="Visa">Visa</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="Amex">Amex</option>
                </select>
                <input
                  type="text"
                  maxLength={4}
                  required
                  value={cardLast4}
                  onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                  placeholder="Demo last 4 digits"
                  className="h-10 px-3 rounded-lg border border-[#EFE0E7] bg-white text-sm tabular-nums"
                />
                <input
                  type="text"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  placeholder="MM/YY"
                  className="h-10 px-3 rounded-lg border border-[#EFE0E7] bg-white text-sm tabular-nums"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddCard(false)}
                  className="h-9 px-3 rounded-lg text-xs text-[#6B5362]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#25131F] text-white text-xs font-semibold"
                >
                  Save simulated card
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#EFE0E7] border border-[#EFE0E7] rounded-xl">
            {activeClient.paymentMethods.length === 0 ? (
              <p className="p-5 text-sm text-[#6B5362]">No demo payment methods saved.</p>
            ) : (
              activeClient.paymentMethods.map((pm) => (
                <div key={pm.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-5 h-5 text-[#D91F55]" />
                    <div>
                      <p className="text-sm font-semibold text-[#25131F] tabular-nums">
                        {pm.brand} •••• {pm.last4}
                        {pm.isDefault && (
                          <span className="text-xs font-medium text-[#D91F55] ml-2">Default</span>
                        )}
                      </p>
                      <p className="text-xs text-[#6B5362] tabular-nums">
                        Expires {pm.expiry} · Simulated descriptor: “CHRY CONCIERGE”
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!pm.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultPaymentMethod(pm.id)}
                        className="text-xs font-medium text-[#25131F] hover:text-[#D91F55] px-2 py-1"
                      >
                        Set default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePaymentMethod(pm.id)}
                      className="p-2 text-[#6B5362] hover:text-[#D91F55]"
                      aria-label="Remove payment method"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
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
                title: 'Discreet billing descriptor',
                desc: 'Show neutral hospitality wording on simulated statements.',
              },
              {
                key: 'hideLastSeen' as const,
                title: 'Hide active / last-seen timestamps',
                desc: 'Keep your online status private inside chat threads.',
              },
              {
                key: 'requireMutualLocationConsent' as const,
                title: 'Mutual consent for arrival sharing',
                desc: 'Live pins never activate unless both parties opt in on confirmed bookings.',
              },
              {
                key: 'allowProfilePreviewToProviders' as const,
                title: 'Share intro bio on booking requests',
                desc: 'Helps verified companions review requests faster.',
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
                  checked={activeClient.privacy[item.key]}
                  onChange={(e) =>
                    updateClientProfile({
                      privacy: { ...activeClient.privacy, [item.key]: e.target.checked },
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
                  <p className="text-sm font-medium text-[#25131F]">Two-factor authentication</p>
                  <p className="text-xs text-[#6B5362]">Require verification code on new sign-ins (simulated).</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeClient.security.twoFactorEnabled}
                  onChange={(e) =>
                    updateClientProfile({
                      security: { ...activeClient.security, twoFactorEnabled: e.target.checked },
                    })
                  }
                  className="mt-1 h-4.5 w-4.5 accent-[#F42E85]"
                />
              </label>
              <label className="flex items-start justify-between gap-4 py-2 border-b border-[#EFE0E7] cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#25131F]">New device sign-in alerts</p>
                  <p className="text-xs text-[#6B5362]">Send a notification whenever a session opens.</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeClient.security.loginAlerts}
                  onChange={(e) =>
                    updateClientProfile({
                      security: { ...activeClient.security, loginAlerts: e.target.checked },
                    })
                  }
                  className="mt-1 h-4.5 w-4.5 accent-[#F42E85]"
                />
              </label>
            </div>

            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold text-[#25131F]">
                Blocked profiles ({activeClient.blockedIds.length})
              </p>
              {activeClient.blockedIds.length === 0 ? (
                <p className="text-xs text-[#6B5362]">You haven’t blocked any accounts.</p>
              ) : (
                <div className="space-y-2">
                  {activeClient.blockedIds.map((id) => {
                    const p = state.providers.find((pr) => pr.id === id);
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
                          onClick={() => unblockAccount(id)}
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
            Support, safety &amp; prototype controls
          </h2>
          <div className="divide-y divide-[#EFE0E7] border border-[#EFE0E7] rounded-xl">
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#25131F]">Emergency assistance interface</p>
                <p className="text-xs text-[#6B5362]">
                  Trusted contact check-in, 60-minute timer, and discreet quick lock.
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
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#25131F]">Reset prototype demo data</p>
                <p className="text-xs text-[#6B5362]">
                  Clears localStorage changes and restores the original Miami demo accounts and bookings.
                </p>
              </div>
              <button
                type="button"
                onClick={resetDemoData}
                className="h-9 px-3.5 rounded-xl border border-[#EFE0E7] text-xs font-semibold text-[#25131F] hover:border-[#F42E85] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset data
              </button>
            </div>
          </div>
          <p className="text-xs text-[#6B5362] leading-relaxed">
            <strong>Prototype vs. production notice:</strong> This demonstration stores data locally in your browser using <code className="font-mono text-[11px]">localStorage</code>. Production integration with Firebase or Supabase adds encrypted server-side identity checks, real-time push notifications, and regulated payment escrow.
          </p>
        </div>
      )}
    </div>
  );
}
