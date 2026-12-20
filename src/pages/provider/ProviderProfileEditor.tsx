import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ImagePlus,
  Images,
  MapPin,
  LogOut,
  Pencil,
  ShieldCheck,
  Star,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  ASSET_IMAGES,
  KENYA_CITIES,
  KENYA_LOCATIONS,
  NAIROBI_HUB_COORDS,
  NAIROBI_NEIGHBORHOODS,
  getKenyaCityLabel,
} from '../../services/marketplaceData';
import { SafeImage } from '../../components/SafeImage';
import { CherryLoading } from '../../components/CherryLoading';
import {
  compressImageToDataUrl,
  generateId,
  getPrimaryPhoto,
  MAX_PROVIDER_PHOTOS,
  calculateProfileCompletion,
  normalizeWeeklyAvailability,
  type ProfileCompletionSection,
} from '../../utils/format';

type EditorTab = 'photos' | 'details' | 'boundaries' | 'schedule';

export function ProviderProfileEditor() {
  const {
    activeProvider,
    payoutAccount,
    updateClientProfile,
    updateProviderProfile,
    updateProviderAvailability,
    saveProviderPayoutAccount,
    removeProviderPhoto,
    setPrimaryProviderPhoto,
    pushToast,
    requestSignOut,
    providerEditorFocusSection,
    setProviderEditorFocusSection,
    activateCompanionProfile,
  } = useCherry();

  const [tab, setTab] = useState<EditorTab>('photos');
  const [isEditingHeaderBio, setIsEditingHeaderBio] = useState(false);
  const [savingHeaderBio, setSavingHeaderBio] = useState(false);

  const [displayName, setDisplayName] = useState(activeProvider?.displayName ?? '');
  const [age, setAge] = useState(String(activeProvider?.age ?? 18));
  const [rateKes, setRateKes] = useState(activeProvider?.startingPriceKes ? String(activeProvider.startingPriceKes) : '');
  const [shortBio, setShortBio] = useState(activeProvider?.shortBio ?? '');
  const [neighborhood, setNeighborhood] = useState(activeProvider?.neighborhood ?? 'Westlands');
  const [newLanguage, setNewLanguage] = useState('');
  const [newBoundary, setNewBoundary] = useState('');
  const [photoToRemove, setPhotoToRemove] = useState<{ id: string; caption: string } | null>(null);
  const [removingPhoto, setRemovingPhoto] = useState(false);

  const [payoutEditorOpen, setPayoutEditorOpen] = useState(false);
  const [mpesaPhone, setMpesaPhone] = useState(payoutAccount?.mpesaPhone ?? '');
  const [accountName, setAccountName] = useState(
    payoutAccount?.accountName ?? activeProvider?.displayName ?? ''
  );
  const [savingPayout, setSavingPayout] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadingPrimaryAvatar, setUploadingPrimaryAvatar] = useState(false);
  const primaryAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');

  useEffect(() => {
    if (!activeProvider) return;
    setDisplayName(activeProvider.displayName);
    setAge(String(activeProvider.age));
    setRateKes(activeProvider.startingPriceKes ? String(activeProvider.startingPriceKes) : '');
    setShortBio(activeProvider.shortBio);
    setNeighborhood(activeProvider.neighborhood);
  }, [
    activeProvider?.id,
    activeProvider?.displayName,
    activeProvider?.age,
    activeProvider?.startingPriceKes,
    activeProvider?.shortBio,
    activeProvider?.neighborhood,
  ]);

  useEffect(() => {
    setMpesaPhone(payoutAccount?.mpesaPhone ?? '');
    setAccountName(payoutAccount?.accountName ?? activeProvider?.displayName ?? '');
  }, [payoutAccount?.mpesaPhone, payoutAccount?.accountName, activeProvider?.displayName]);

  useEffect(() => {
    if (!providerEditorFocusSection) return;
    if (providerEditorFocusSection === 'payout') {
      setPayoutEditorOpen(true);
    } else if (
      providerEditorFocusSection === 'photos' ||
      providerEditorFocusSection === 'details' ||
      providerEditorFocusSection === 'boundaries' ||
      providerEditorFocusSection === 'schedule'
    ) {
      setTab(providerEditorFocusSection);
    }
    setProviderEditorFocusSection(null);
  }, [providerEditorFocusSection, setProviderEditorFocusSection]);

  if (!activeProvider) {
    return <CherryLoading message="Loading companion profile" />;
  }

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = mpesaPhone.trim();
    if (!cleanedPhone) {
      pushToast({
        title: 'M-Pesa number required',
        description: 'Enter your M-Pesa mobile number to receive escrow payouts.',
        variant: 'warning',
      });
      return;
    }
    setSavingPayout(true);
    try {
      await saveProviderPayoutAccount(
        cleanedPhone,
        accountName.trim() || activeProvider.displayName
      );
      setPayoutEditorOpen(false);
    } finally {
      setSavingPayout(false);
    }
  };

  const handlePrimaryAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

    setUploadingPrimaryAvatar(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 580, 0.76, 140000);
      const existingNonPrimary = activeProvider.photos
        .filter((ph) => !ph.isPrimary)
        .slice(0, MAX_PROVIDER_PHOTOS - 1)
        .map((ph) => ({ ...ph, isPrimary: false }));
      const nextPhotos = [
        {
          id: generateId('ph'),
          url: dataUrl,
          caption: 'Profile portrait',
          isPrimary: true,
        },
        ...existingNonPrimary,
      ];
      await updateProviderProfile({ photos: nextPhotos, isDiscreetPortfolio: false });
      await updateClientProfile({ avatarUrl: dataUrl });
    } catch (error) {
      pushToast({
        title: 'Profile photo update failed',
        description: error instanceof Error ? error.message : 'Please select a JPEG, PNG, or WebP photo.',
        variant: 'error',
      });
    } finally {
      setUploadingPrimaryAvatar(false);
      e.target.value = '';
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const availableSlots = Math.max(0, MAX_PROVIDER_PHOTOS - activeProvider.photos.length);
    const imageFiles = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (availableSlots === 0) {
      pushToast({
        title: 'Photo limit reached',
        description: `A profile can have up to ${MAX_PROVIDER_PHOTOS} photos, including the profile picture. Remove a photo before uploading another.`,
        variant: 'warning',
      });
      e.target.value = '';
      return;
    }

    const filesToUpload = imageFiles.slice(0, availableSlots);
    if (imageFiles.length > filesToUpload.length) {
      pushToast({
        title: 'Upload limit applied',
        description: `Only ${availableSlots} more photo${availableSlots === 1 ? '' : 's'} fit within the ${MAX_PROVIDER_PHOTOS}-photo profile limit.`,
        variant: 'warning',
      });
    }

    setUploading(true);
    try {
      const nextPhotos = activeProvider.photos.slice(0, MAX_PROVIDER_PHOTOS);
      for (const file of filesToUpload) {
        const dataUrl = await compressImageToDataUrl(file, 640, 0.74, 140000);
        nextPhotos.push({
          id: generateId('ph'),
          url: dataUrl,
          caption: photoCaption.trim() || file.name.replace(/\.[^/.]+$/, ''),
          isPrimary: nextPhotos.length === 0,
        });
      }
      if (filesToUpload.length > 0) {
        await updateProviderProfile({ photos: nextPhotos, isDiscreetPortfolio: false });
      }
      setPhotoCaption('');
    } catch {
      pushToast({
        title: 'Photo upload failed',
        description: 'Please select a standard JPEG, PNG, or WebP image.',
        variant: 'error',
      });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAge = Math.max(18, Math.min(85, Number(age) || activeProvider.age));
    const coords = NAIROBI_HUB_COORDS[neighborhood] ?? { lat: activeProvider.lat, lng: activeProvider.lng };
    await updateProviderProfile({
      displayName: displayName.trim() || activeProvider.displayName,
      age: numericAge,
      startingPriceKes: Math.max(0, Math.round(Number(rateKes) || 0)),
      shortBio: shortBio.trim(),
      neighborhood,
      city: getKenyaCityLabel(neighborhood),
      lat: coords.lat,
      lng: coords.lng,
    });
  };

  const confirmPhotoRemoval = async () => {
    if (!photoToRemove) return;
    setRemovingPhoto(true);
    try {
      await removeProviderPhoto(photoToRemove.id);
      setPhotoToRemove(null);
    } finally {
      setRemovingPhoto(false);
    }
  };

  const handleSaveHeaderBio = async () => {
    setSavingHeaderBio(true);
    try {
      await updateProviderProfile({ shortBio: shortBio.trim() });
      setIsEditingHeaderBio(false);
    } finally {
      setSavingHeaderBio(false);
    }
  };

  const handleAddLanguage = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newLanguage.trim();
    if (!cleaned || activeProvider.languages.includes(cleaned)) return;
    await updateProviderProfile({ languages: [...activeProvider.languages, cleaned] });
    setNewLanguage('');
  };

  const handleToggleArea = async (area: string) => {
    const exists = activeProvider.serviceAreas.includes(area);
    const next = exists
      ? activeProvider.serviceAreas.filter((a) => a !== area)
      : [...activeProvider.serviceAreas, area];
    if (next.length === 0) return;
    await updateProviderProfile({ serviceAreas: next });
  };

  const handleAddBoundary = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newBoundary.trim();
    if (!cleaned) return;
    await updateProviderProfile({ boundaries: [...activeProvider.boundaries, cleaned] });
    setNewBoundary('');
  };

  const primaryPortrait = getPrimaryPhoto(activeProvider);

  const completion = calculateProfileCompletion(activeProvider, { payoutAccount });

  const activeScheduleDays = normalizeWeeklyAvailability(activeProvider.availability).filter(
    (d) => d.enabled && d.slots.length > 0
  );

  const handleNavigateSection = (section: ProfileCompletionSection) => {
    if (section === 'payout') {
      setPayoutEditorOpen(true);
    } else {
      setTab(section);
    }
  };

  const checklistItems = [
    {
      id: 'photos',
      label: 'Cover & gallery photos',
      section: 'photos' as const,
      done: Boolean(
        completion.checks.find((c) => c.id === 'primary_photo')?.done &&
          completion.checks.find((c) => c.id === 'gallery_photos')?.done
      ),
      statusText:
        activeProvider.photos.length >= 2 && activeProvider.photos.some((p) => p.isPrimary && p.url.trim())
          ? `${activeProvider.photos.length} photos · Cover set`
          : activeProvider.photos.length === 0
          ? 'Add 2+ photos & set cover'
          : `${activeProvider.photos.length}/2 min · ${activeProvider.photos.some((p) => p.isPrimary && p.url.trim()) ? 'Add 1 more' : 'Set cover photo'}`,
      onClick: () => setTab('photos'),
      Icon: Images,
    },
    {
      id: 'details',
      label: 'Identity & starting rate',
      section: 'details' as const,
      done: Boolean(
        completion.checks.find((c) => c.id === 'identity_and_location')?.done &&
          completion.checks.find((c) => c.id === 'starting_rate')?.done
      ),
      statusText:
        activeProvider.startingPriceKes > 0
          ? `KSh ${activeProvider.startingPriceKes.toLocaleString()} · ${activeProvider.neighborhood}`
          : 'Set starting hourly rate & location',
      onClick: () => setTab('details'),
      Icon: UserRound,
    },
    {
      id: 'bio',
      label: 'Profile summary bio',
      section: 'details' as const,
      done: Boolean(completion.checks.find((c) => c.id === 'bio')?.done),
      statusText: activeProvider.shortBio.trim()
        ? 'Summary intro saved'
        : 'Add card & swipe summary',
      onClick: () => setTab('details'),
      Icon: Pencil,
    },
    {
      id: 'languages',
      label: 'Languages spoken',
      section: 'details' as const,
      done: Boolean(completion.checks.find((c) => c.id === 'languages')?.done),
      statusText:
        activeProvider.languages.length > 0
          ? `${activeProvider.languages.join(', ')}`
          : 'Add at least 1 language',
      onClick: () => setTab('details'),
      Icon: BadgeCheck,
    },
    {
      id: 'boundaries',
      label: 'Service boundaries',
      section: 'boundaries' as const,
      done: Boolean(completion.checks.find((c) => c.id === 'boundaries')?.done),
      statusText:
        activeProvider.boundaries.length > 0
          ? `${activeProvider.boundaries.length} boundary rule${activeProvider.boundaries.length === 1 ? '' : 's'}`
          : 'Add public venue boundaries',
      onClick: () => setTab('boundaries'),
      Icon: ShieldCheck,
    },
    {
      id: 'availability',
      label: 'Weekly schedule',
      section: 'schedule' as const,
      done: Boolean(completion.checks.find((c) => c.id === 'availability')?.done),
      statusText:
        activeScheduleDays.length > 0
          ? `${activeScheduleDays.length} active day${activeScheduleDays.length === 1 ? '' : 's'}`
          : 'Set available booking hours',
      onClick: () => setTab('schedule'),
      Icon: Clock,
    },
    {
      id: 'payout',
      label: 'M-Pesa payout number',
      section: 'payout' as const,
      done: Boolean(completion.checks.find((c) => c.id === 'payout_number')?.done),
      statusText: payoutAccount?.mpesaPhone?.trim() ? payoutAccount.mpesaPhone : 'Add M-Pesa mobile number',
      onClick: () => setPayoutEditorOpen((prev) => !prev),
      Icon: Wallet,
    },
  ];

  const completedChecklistCount = checklistItems.filter((item) => item.done).length;
  const readinessPercent = completion.percent;

  return (
    <div data-provider-profile="" className="space-y-7 sm:space-y-8 max-w-6xl">
      {/* Cover-photo profile header */}
      <section className="relative isolate min-h-[208px] overflow-hidden rounded-[24px] border border-[#EDE3E7] bg-[#351923] shadow-[0_14px_38px_-14px_rgba(53,25,35,0.2)] sm:min-h-[224px]">
        <div
          className="absolute inset-0 -z-10 bg-cover bg-center"
          style={{ backgroundImage: `url("${ASSET_IMAGES.companionDashboardHero}")` }}
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#25131F]/90 via-[#351923]/60 to-[#6D223D]/30" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-gradient-to-t from-[#25131F]/70 to-transparent" />

        <button
          type="button"
          onClick={() => setTab('details')}
          className="absolute right-4 top-4 z-20 inline-flex h-9 items-center gap-2 rounded-full border border-white/60 bg-white/95 px-4 text-xs font-semibold text-[#351923] shadow-lg transition hover:bg-white sm:right-6 sm:top-auto sm:bottom-6"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit profile
        </button>

        <div className="relative z-10 flex min-h-[208px] items-end gap-4 px-4 pb-5 pt-16 sm:min-h-[224px] sm:gap-5 sm:px-6 sm:pb-6">
          <div className="relative h-[76px] w-[76px] shrink-0 sm:h-[92px] sm:w-[92px]">
            <div className="h-full w-full overflow-hidden rounded-full border-[3px] border-white/90 bg-[#25131F] shadow-[0_8px_24px_rgba(37,19,31,0.38)]">
              <SafeImage
                src={primaryPortrait}
                alt={activeProvider.displayName}
                fallbackName={activeProvider.displayName}
                isDiscreet={activeProvider.isDiscreetPortfolio}
                className="h-full w-full object-cover"
              />
              {uploadingPrimaryAvatar && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 backdrop-blur-xs">
                  <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                </div>
              )}
            </div>

            <span
              className={`absolute bottom-1 right-0 h-3.5 w-3.5 rounded-full border-2 border-white ${activeProvider.isOnline ? 'bg-emerald-400' : 'bg-[#B8AAB1]'}`}
              title={activeProvider.isOnline ? 'Online' : 'Offline'}
            />

            <button
              type="button"
              disabled={uploadingPrimaryAvatar}
              onClick={() => primaryAvatarInputRef.current?.click()}
              className="absolute bottom-0 left-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#C13F69] text-white shadow-lg ring-2 ring-white transition-colors hover:bg-[#9F3154] disabled:opacity-50"
              aria-label="Change profile picture"
              title="Change profile picture"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>

            <input
              ref={primaryAvatarInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handlePrimaryAvatarUpload(e)}
              className="hidden"
              aria-label="Upload primary profile photo"
            />
          </div>

          <div className="min-w-0 flex-1 pb-0.5 pr-16 text-white sm:pr-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-semibold tracking-[-0.03em] text-white sm:text-2xl">
                {activeProvider.displayName}
              </h1>
              {activeProvider.verificationStatus === 'verified' && (
                <BadgeCheck className="h-5 w-5 text-[#1D9BF0]" aria-label="Verified companion" />
              )}
            </div>

            {isEditingHeaderBio ? (
              <div className="mt-1 max-w-xl">
                <textarea
                  autoFocus
                  rows={2}
                  maxLength={320}
                  value={shortBio}
                  onChange={(event) => setShortBio(event.target.value)}
                  aria-label="Short profile bio"
                  placeholder="Write a short introduction for your profile"
                  className="w-full resize-none rounded-xl border border-white/30 bg-[#25131F]/35 px-3 py-2 text-xs leading-relaxed text-white outline-none placeholder:text-white/60 focus:border-white/70 sm:text-sm"
                />
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="text-[10px] text-white/65">{shortBio.length}/320</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShortBio(activeProvider.shortBio);
                        setIsEditingHeaderBio(false);
                      }}
                      className="rounded-full px-2.5 py-1 text-[11px] font-medium text-white/85 hover:bg-white/10"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingHeaderBio}
                      onClick={() => void handleSaveHeaderBio()}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#541F36] transition hover:bg-[#FFE8F0] disabled:opacity-60"
                    >
                      <Check className="h-3 w-3" />
                      {savingHeaderBio ? 'Saving…' : 'Save bio'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-0.5 flex max-w-xl items-start gap-1.5">
                <p className="line-clamp-2 text-xs leading-relaxed text-white/90 sm:text-sm">
                  {shortBio || 'Add a short introduction to your profile.'}
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditingHeaderBio(true)}
                  aria-label="Edit profile bio"
                  title="Edit bio"
                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              </div>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-white/90 sm:text-xs">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#FFC2D7]" />
                {activeProvider.neighborhood}, {activeProvider.city}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-[#FFC2D7]" />
                {activeProvider.age} years
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Images className="h-3.5 w-3.5 text-[#FFC2D7]" />
                {activeProvider.photos.length} photos
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Companion profile completion & activation status */}
      <section className="rounded-[22px] border border-[#EFE0E7] bg-white/95 p-4 sm:p-5 shadow-[0_6px_22px_rgba(53,25,35,0.045)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#25131F]">
                Companion profile completion
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                  completion.isComplete
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#FFF1F6] text-[#8F294E] border border-[#F6D6E2]'
                }`}
              >
                {completion.percent}% Complete
              </span>
            </div>
            <p className="text-xs text-[#6B5362] mt-1 max-w-2xl">
              {completion.isComplete
                ? 'Your profile is 100% complete and eligible to be visible to clients on discovery, search, and maps.'
                : 'Your profile must reach 100% completion before becoming visible to clients. Outstanding sections are highlighted below.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!completion.isComplete ? (
              <button
                type="button"
                onClick={() => {
                  if (completion.firstIncompleteSection) {
                    handleNavigateSection(completion.firstIncompleteSection);
                  }
                }}
                className="h-9 px-4 rounded-xl bg-[#C13F69] hover:bg-[#9F3154] text-white text-xs font-semibold shadow-xs transition-colors inline-flex items-center gap-1.5"
              >
                Complete Profile
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Eligible for client discovery
                </span>
                {!activeProvider.isOnline && (
                  <button
                    type="button"
                    onClick={() => void activateCompanionProfile()}
                    className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                  >
                    Activate Profile
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Outstanding information required */}
        {!completion.isComplete && completion.missingChecks.length > 0 && (
          <div className="rounded-xl bg-[#FFF6F9] border border-[#FAD7E4] p-3 text-xs space-y-2">
            <p className="font-semibold text-[#8F294E] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Outstanding information required ({completion.missingChecks.length} remaining):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {completion.missingChecks.map((chk) => (
                <button
                  key={chk.id}
                  type="button"
                  onClick={() => handleNavigateSection(chk.section)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#F3C2D5] text-[#8F294E] text-[11px] font-medium hover:bg-[#FFEBF2] transition-colors"
                >
                  <span>{chk.label}</span>
                  <ChevronRight className="w-3 h-3 text-[#B3456D]" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F4EAEF]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              completion.isComplete ? 'bg-emerald-500' : 'bg-[#C13F69]'
            }`}
            style={{ width: `${completion.percent}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {checklistItems.map((item) => {
            const isAmber = !item.done && 'pendingTone' in item && item.pendingTone === 'amber';
            const isRose = !item.done && 'pendingTone' in item && item.pendingTone === 'rose';
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`group flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                  item.done
                    ? 'border-emerald-200/80 bg-emerald-50/45 hover:bg-emerald-50/75'
                    : isAmber
                    ? 'border-amber-200/90 bg-amber-50/50 hover:bg-amber-50/80'
                    : isRose
                    ? 'border-rose-200 bg-rose-50/60 hover:bg-rose-50'
                    : 'border-[#EFE0E7] bg-[#FFFAFC] hover:border-[#E5BACB] hover:bg-[#FFF4F8]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      item.done
                        ? 'bg-emerald-100 text-emerald-700'
                        : isAmber
                        ? 'bg-amber-100 text-amber-700'
                        : isRose
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-[#FCE7EF] text-[#9F3154]'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : isAmber || isRose ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <item.Icon className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#25131F] truncate">{item.label}</p>
                    <p
                      className={`text-[11px] truncate ${
                        item.done
                          ? 'text-emerald-700 font-medium'
                          : isAmber
                          ? 'text-amber-700 font-medium'
                          : isRose
                          ? 'text-rose-700 font-medium'
                          : 'text-[#6B5362]'
                      }`}
                    >
                      {item.statusText}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#9B8793] transition-transform group-hover:translate-x-0.5" />
              </button>
            );
          })}
        </div>

        {payoutEditorOpen && (
          <form
            onSubmit={handleSavePayout}
            className="mt-1 rounded-2xl border border-[#EFE0E7] bg-[#FFF8FB] p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#25131F]">M-Pesa payout account</p>
                <p className="text-[11px] text-[#6B5362]">
                  Used when releasing Cherry Escrow funds after completed bookings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayoutEditorOpen(false)}
                className="rounded-lg p-1 text-[#6B5362] hover:bg-white hover:text-[#25131F]"
                aria-label="Close payout editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="tel"
                value={mpesaPhone}
                onChange={(e) => setMpesaPhone(e.target.value)}
                placeholder="M-Pesa phone (e.g. 0712 345 678)"
                className="sm:col-span-5 h-10 rounded-xl border border-[#EFE0E7] bg-white px-3 text-xs text-[#25131F] focus:border-[#C13F69] focus:outline-none"
              />
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Account holder name"
                className="sm:col-span-4 h-10 rounded-xl border border-[#EFE0E7] bg-white px-3 text-xs text-[#25131F] focus:border-[#C13F69] focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPayout}
                className="sm:col-span-3 h-10 rounded-xl bg-[#C13F69] hover:bg-[#9F3154] disabled:opacity-60 px-4 text-xs font-semibold text-white transition-colors"
              >
                {savingPayout ? 'Saving…' : 'Save payout'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Profile editor tabs */}
      <div className="flex w-fit max-w-full items-center gap-1.5 overflow-x-auto rounded-full border border-[#F0E2E8] bg-white/90 p-1.5 shadow-[0_5px_18px_rgba(53,25,35,0.06)] no-scrollbar">
        {[
          { id: 'photos' as const, label: 'Gallery', count: activeProvider.photos.length, Icon: Images },
          { id: 'details' as const, label: 'About', Icon: UserRound },
          { id: 'boundaries' as const, label: 'Boundaries', Icon: ShieldCheck },
          { id: 'schedule' as const, label: 'Schedule', count: activeScheduleDays.length, Icon: Clock },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors ${
              tab === item.id
                ? 'bg-[#F7B5CD] text-[#541F36] shadow-sm'
                : 'text-[#6B5362] hover:bg-[#FFF4F8] hover:text-[#351923]'
            }`}
          >
            <item.Icon className="h-3.5 w-3.5" />
            {item.label}{'count' in item && <span className="opacity-70">{item.count}</span>}
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-3 rounded-[22px] border border-[#EFE0E7] bg-white/90 p-4 shadow-[0_5px_18px_rgba(53,25,35,0.045)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-[#351923]">Account</h2>
          <p className="mt-0.5 text-xs text-[#7D6976]">Manage your Cherry session.</p>
        </div>
        <button
          type="button"
          onClick={requestSignOut}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#E8DCE1] px-4 text-xs font-semibold text-[#7A2949] transition-colors hover:border-[#C13F69] hover:bg-[#FFF4F8]"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </section>

      {/* Photos Upload & Gallery */}
      {tab === 'photos' && (
        <div className="space-y-6">
          <div className="bg-white/80 backdrop-blur-xl border border-white rounded-[22px] p-5 sm:p-6 space-y-4 shadow-[0_8px_28px_rgba(53,25,35,0.055)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#25131F]">
                  Upload gallery photos
                </h2>
                <p className="text-xs text-[#6B5362] mt-0.5">
                  Upload up to {MAX_PROVIDER_PHOTOS} photos, including your profile picture. Photos are optimized and saved to your cloud gallery.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#FFF1F6] px-3 py-1.5 text-xs font-semibold text-[#8F294E] sm:self-center">
                <Camera className="h-3.5 w-3.5" />
                {activeProvider.photos.length}/{MAX_PROVIDER_PHOTOS}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <input
                type="text"
                value={photoCaption}
                onChange={(e) => setPhotoCaption(e.target.value)}
                placeholder="Optional photo caption (e.g. Evening terrace in Westlands)"
                className="sm:col-span-8 h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
              />
              <label className="sm:col-span-4 h-11 px-4 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <ImagePlus className="w-4 h-4" />
                <span>{uploading ? 'Processing...' : 'Choose image file(s)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  disabled={uploading || activeProvider.photos.length >= MAX_PROVIDER_PHOTOS}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {activeProvider.photos.length === 0 ? (
            <div className="bg-white border border-dashed border-[#DFC9D4] rounded-2xl p-12 text-center space-y-2">
              <p className="font-display text-xl font-semibold text-[#25131F]">
                No public photos uploaded yet
              </p>
              <p className="text-xs text-[#6B5362]">
                Select one or more tasteful portraits above to preview and set your primary cover.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5">
              {activeProvider.photos.map((ph) => (
                <div
                  key={ph.id}
                  className={`bg-white rounded-[20px] overflow-hidden border transition-all shadow-[0_6px_22px_rgba(53,25,35,0.06)] ${
                    ph.isPrimary ? 'border-[#C13F69] ring-1 ring-[#C13F69]/15' : 'border-[#EEE6E9]'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#F5F0F2]">
                    <SafeImage
                      src={ph.url}
                      alt={ph.caption}
                      fallbackName={activeProvider.displayName}
                      className="w-full h-full"
                    />
                    {ph.isPrimary && (
                      <span className="absolute top-3 left-3 bg-[#25131F]/90 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg inline-flex items-center gap-1">
                        <Star className="w-3 h-3 fill-[#FF8DB7] text-[#FF8DB7]" />
                        Primary photo
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 sm:p-3.5 space-y-2.5">
                    <p className="text-[11px] sm:text-xs text-[#43303C] truncate">{ph.caption || 'Gallery image'}</p>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      {!ph.isPrimary ? (
                        <button
                          type="button"
                          onClick={() => void setPrimaryProviderPhoto(ph.id)}
                          className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#F7E9ED] text-[#8F294E] text-[10px] sm:text-xs font-semibold hover:bg-[#F1DDE5]"
                        >
                          Set as primary
                        </button>
                      ) : (
                        <span className="text-[10px] sm:text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Active cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPhotoToRemove({ id: ph.id, caption: ph.caption || 'this photo' })}
                        className="h-8 px-2 rounded-lg text-[10px] sm:text-xs text-[#6B5362] hover:text-[#D91F55] hover:bg-rose-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bio, Languages & Service Areas */}
      {tab === 'details' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveDetails}
            className="lg:col-span-7 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Identity &amp; biography
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Age (18+)
                </label>
                <input
                  type="number"
                  min={18}
                  max={85}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm tabular-nums focus:border-[#F42E85] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Starting hourly rate (KES)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center text-sm font-semibold text-[#8A7280]">
                  KSh
                </span>
                <input
                  type="number"
                  required
                  min={1}
                  max={1000000}
                  step={1}
                  value={rateKes}
                  onChange={(event) => setRateKes(event.target.value)}
                  placeholder="e.g. 5,000"
                  className="h-11 w-full rounded-xl border border-[#EFE0E7] pl-14 pr-3.5 text-sm tabular-nums focus:border-[#F42E85] focus:outline-none"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#8A7280]">This hourly rate appears on your client-facing profile.</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Primary city or area
              </label>
              <select
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-sm focus:border-[#F42E85] focus:outline-none"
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

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Short card &amp; swipe summary
              </label>
              <textarea
                rows={2}
                value={shortBio}
                onChange={(e) => setShortBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none resize-none"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="h-11 px-6 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-sm font-semibold transition-colors"
              >
                Save profile details
              </button>
            </div>
          </form>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#25131F]">
                Service areas across Kenya
              </h2>
              <p className="text-xs text-[#6B5362]">
                Choose the cities and areas where you accept verified public venue bookings.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {KENYA_LOCATIONS.map((area) => {
                  const selected = activeProvider.serviceAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => void handleToggleArea(area)}
                      className={`h-9 px-3 rounded-lg border text-xs font-medium transition-colors ${
                        selected
                          ? 'bg-[#25131F] text-white border-[#25131F]'
                          : 'bg-white text-[#6B5362] border-[#EFE0E7] hover:border-[#F42E85]'
                      }`}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#25131F]">
                Languages spoken
              </h2>
              <div className="flex flex-wrap gap-2">
                {activeProvider.languages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      if (activeProvider.languages.length <= 1) return;
                      void updateProviderProfile({
                        languages: activeProvider.languages.filter((l) => l !== lang),
                      });
                    }}
                    className="h-9 px-3 rounded-lg bg-[#FCE7EF] text-[#D91F55] text-xs font-semibold inline-flex items-center gap-1.5"
                    title="Click to remove language"
                  >
                    {lang}
                    {activeProvider.languages.length > 1 && <X className="w-3 h-3" />}
                  </button>
                ))}
              </div>
              <form onSubmit={handleAddLanguage} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newLanguage}
                  onChange={(e) => setNewLanguage(e.target.value)}
                  placeholder="Add language (e.g. Swahili)"
                  className="flex-1 h-10 px-3 rounded-xl border border-[#EFE0E7] text-xs focus:border-[#F42E85] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-10 px-3.5 rounded-xl bg-[#25131F] text-white text-xs font-semibold"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Service Boundaries */}
      {tab === 'boundaries' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Service boundaries
            </h2>
            <p className="text-xs text-[#6B5362] mt-1">
              Clients must acknowledge your boundaries during booking review before submitting any request.
            </p>
          </div>

          <ul className="divide-y divide-[#EFE0E7] border border-[#EFE0E7] rounded-xl">
            {activeProvider.boundaries.map((b, idx) => (
              <li
                key={idx}
                className="px-4 py-3 flex items-center justify-between gap-3 text-sm text-[#43303C]"
              >
                <span>
                  <span className="text-xs font-semibold text-[#D91F55] mr-2 tabular-nums">
                    0{idx + 1}.
                  </span>
                  {b}
                </span>
                {activeProvider.boundaries.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      void updateProviderProfile({
                        boundaries: activeProvider.boundaries.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1.5 text-[#6B5362] hover:text-[#D91F55] shrink-0"
                    aria-label="Remove boundary"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <form onSubmit={handleAddBoundary} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newBoundary}
              onChange={(e) => setNewBoundary(e.target.value)}
              placeholder="Example: Public venues only; no private residences."
              className="flex-1 h-11 px-4 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
            />
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-[#25131F] text-white text-xs font-semibold whitespace-nowrap"
            >
              Add boundary
            </button>
          </form>
        </div>
      )}

      {/* Weekly availability schedule */}
      {tab === 'schedule' && (() => {
        const normalizedSchedule = normalizeWeeklyAvailability(activeProvider.availability);
        return (
          <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4 max-w-2xl">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#25131F]">
                Weekly availability hours
              </h2>
              <p className="text-xs text-[#6B5362] mt-1">
                Toggle the days and typical booking hours when clients can request engagements.
              </p>
            </div>

            <div className="divide-y divide-[#EFE0E7] border border-[#EFE0E7] rounded-xl">
              {normalizedSchedule.map((day, idx) => (
                <div
                  key={day.day}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#25131F]">{day.day}</p>
                    <p className="text-xs text-[#6B5362]">
                      {day.enabled
                        ? day.slots.length > 0
                          ? day.slots.join(', ')
                          : '18:00, 20:00'
                        : 'Unavailable'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {day.enabled && (
                      <div className="flex flex-wrap gap-1">
                        {['14:00', '18:00', '20:00', '22:00'].map((slot) => {
                          const activeSlot = day.slots.includes(slot);
                          return (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => {
                                const nextSlots = activeSlot
                                  ? day.slots.filter((s) => s !== slot)
                                  : [...day.slots, slot].sort();
                                const updated = normalizedSchedule.map((d, i) =>
                                  i === idx
                                    ? {
                                        ...d,
                                        enabled: nextSlots.length > 0,
                                        slots: nextSlots,
                                      }
                                    : d
                                );
                                void updateProviderAvailability(updated);
                              }}
                              className={`h-7 px-2 rounded-lg text-[11px] font-medium tabular-nums transition-colors ${
                                activeSlot
                                  ? 'bg-[#FCE7EF] text-[#9F3154] border border-[#F3C6D7]'
                                  : 'bg-[#FAF6F8] text-[#6B5362] border border-[#EFE0E7] hover:text-[#25131F]'
                              }`}
                            >
                              {slot}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={day.enabled}
                      aria-label={`Toggle ${day.day} availability`}
                      onClick={() => {
                        const updated = normalizedSchedule.map((d, i) =>
                          i === idx
                            ? {
                                ...d,
                                enabled: !d.enabled,
                                slots: d.slots.length > 0 ? d.slots : ['18:00', '20:00'],
                              }
                            : d
                        );
                        void updateProviderAvailability(updated);
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        day.enabled ? 'bg-[#C13F69]' : 'bg-[#DFD2D8]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          day.enabled ? 'translate-x-5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {photoToRemove && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#1D0B15]/45 p-4 backdrop-blur-sm"
          onClick={() => !removingPhoto && setPhotoToRemove(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-photo-title"
            className="w-full max-w-sm rounded-[28px] border border-white/80 bg-white p-6 text-center shadow-[0_24px_80px_rgba(37,19,31,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[#C13F69]">
              <Trash2 className="h-5 w-5" />
            </div>
            <h2 id="remove-photo-title" className="font-display text-xl font-semibold text-[#25131F]">
              Remove this photo?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B5362]">
              Are you sure you want to remove “{photoToRemove.caption}” from your profile?
              {activeProvider.photos.length > 1 && ' Another photo will become your profile picture if this is the current primary photo.'}
            </p>
            <div className="mt-6 flex justify-center gap-2.5">
              <button
                type="button"
                disabled={removingPhoto}
                onClick={() => setPhotoToRemove(null)}
                className="h-11 rounded-xl border border-[#EFE0E7] px-4 text-sm font-semibold text-[#6B5362] transition hover:bg-[#FAF6F8] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removingPhoto}
                onClick={() => void confirmPhotoRemoval()}
                className="h-11 rounded-xl bg-[#C13F69] px-4 text-sm font-semibold text-white transition hover:bg-[#9F3154] disabled:opacity-50"
              >
                {removingPhoto ? 'Removing…' : 'Remove photo'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
