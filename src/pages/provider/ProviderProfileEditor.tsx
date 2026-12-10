import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  Check,
  ImagePlus,
  MapPin,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import {
  KENYA_CITIES,
  KENYA_LOCATIONS,
  NAIROBI_HUB_COORDS,
  NAIROBI_NEIGHBORHOODS,
  SERVICE_CATEGORIES,
  getKenyaCityLabel,
} from '../../services/marketplaceData';
import { SafeImage } from '../../components/SafeImage';
import {
  compressImageToDataUrl,
  formatCurrency,
  formatTime12h,
  generateId,
  getPrimaryPhoto,
} from '../../utils/format';

type EditorTab = 'photos' | 'details' | 'services' | 'availability' | 'boundaries';

const ALL_DURATIONS = [1, 2, 3, 4, 6, 8, 12];
const COMMON_SLOTS = ['11:00', '13:00', '15:00', '17:00', '18:30', '19:30', '20:30', '21:30'];

export function ProviderProfileEditor() {
  const {
    activeProvider,
    currency,
    updateClientProfile,
    updateProviderProfile,
    addProviderPhoto,
    removeProviderPhoto,
    setPrimaryProviderPhoto,
    upsertProviderService,
    removeProviderService,
    updateProviderAvailability,
    pushToast,
  } = useCherry();

  const [tab, setTab] = useState<EditorTab>('photos');

  const [displayName, setDisplayName] = useState(activeProvider?.displayName ?? '');
  const [age, setAge] = useState(String(activeProvider?.age ?? 18));
  const [headline, setHeadline] = useState(activeProvider?.headline ?? '');
  const [shortBio, setShortBio] = useState(activeProvider?.shortBio ?? '');
  const [fullBio, setFullBio] = useState(activeProvider?.fullBio ?? '');
  const [neighborhood, setNeighborhood] = useState(activeProvider?.neighborhood ?? 'Westlands');
  const [cancellationPolicy, setCancellationPolicy] = useState(
    activeProvider?.cancellationPolicy ?? ''
  );
  const [newLanguage, setNewLanguage] = useState('');
  const [newBoundary, setNewBoundary] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadingPrimaryAvatar, setUploadingPrimaryAvatar] = useState(false);
  const primaryAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');

  const [srvTitle, setSrvTitle] = useState('');
  const [srvCategory, setSrvCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [srvRateKes, setSrvRateKes] = useState('');
  const [srvMinHours, setSrvMinHours] = useState('');
  const [srvDesc, setSrvDesc] = useState('');

  useEffect(() => {
    if (!activeProvider) return;
    setDisplayName(activeProvider.displayName);
    setAge(String(activeProvider.age));
    setHeadline(activeProvider.headline);
    setShortBio(activeProvider.shortBio);
    setFullBio(activeProvider.fullBio);
    setNeighborhood(activeProvider.neighborhood);
    setCancellationPolicy(activeProvider.cancellationPolicy);
  }, [activeProvider]);

  if (!activeProvider) {
    return (
      <div className="bg-white border border-[#EFE0E7] rounded-2xl p-10 text-center">
        <p className="font-display text-2xl font-semibold text-[#25131F]">
          Loading companion profile...
        </p>
      </div>
    );
  }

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
        .slice(0, 5)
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
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageToDataUrl(file, 640, 0.74, 140000);
        await addProviderPhoto({
          url: dataUrl,
          caption: photoCaption.trim() || file.name.replace(/\.[^/.]+$/, ''),
          isPrimary: activeProvider.photos.length === 0,
        });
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
      headline: headline.trim(),
      shortBio: shortBio.trim(),
      fullBio: fullBio.trim(),
      neighborhood,
      city: getKenyaCityLabel(neighborhood),
      lat: coords.lat,
      lng: coords.lng,
      cancellationPolicy: cancellationPolicy.trim(),
    });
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

  const handleToggleDuration = async (hrs: number) => {
    const exists = activeProvider.durations.includes(hrs);
    const next = exists
      ? activeProvider.durations.filter((d) => d !== hrs)
      : [...activeProvider.durations, hrs].sort((a, b) => a - b);
    if (next.length === 0) return;
    await updateProviderProfile({ durations: next });
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvTitle.trim() || Number(srvRateKes) < 3000 || Number(srvMinHours) < 1) return;
    await upsertProviderService({
      title: srvTitle.trim(),
      category: srvCategory,
      hourlyRateKes: Math.round(Number(srvRateKes)),
      minHours: Math.round(Number(srvMinHours)),
      description: srvDesc.trim(),
    });
    setSrvTitle('');
    setSrvRateKes('');
    setSrvMinHours('');
    setSrvDesc('');
  };

  const handleToggleDay = async (dayName: string) => {
    const next = activeProvider.availability.map((a) =>
      a.day === dayName
        ? {
            ...a,
            enabled: !a.enabled,
            slots: !a.enabled && a.slots.length === 0 ? ['18:30', '20:30'] : a.slots,
          }
        : a
    );
    await updateProviderAvailability(next);
  };

  const handleToggleSlot = async (dayName: string, slot: string) => {
    const next = activeProvider.availability.map((a) => {
      if (a.day !== dayName) return a;
      const exists = a.slots.includes(slot);
      const nextSlots = exists
        ? a.slots.filter((s) => s !== slot)
        : [...a.slots, slot].sort();
      return { ...a, enabled: nextSlots.length > 0 ? true : a.enabled, slots: nextSlots };
    });
    await updateProviderAvailability(next);
  };

  const handleAddBoundary = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newBoundary.trim();
    if (!cleaned) return;
    await updateProviderProfile({ boundaries: [...activeProvider.boundaries, cleaned] });
    setNewBoundary('');
  };

  const primaryPortrait = getPrimaryPhoto(activeProvider);

  return (
    <div data-provider-profile="" className="space-y-7 sm:space-y-8 max-w-6xl">
      {/* iOS Companion Profile Hero Card */}
      <section className="relative overflow-hidden rounded-[28px] bg-white border border-[#EDE3E7] shadow-[0_14px_38px_-14px_rgba(53,25,35,0.12)]">
        <div className="h-24 sm:h-28 bg-gradient-to-r from-[#351923] via-[#6D223D] to-[#9F3154] relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_20%,rgba(255,180,206,0.28),transparent_48%)]" />
        </div>

        <div className="px-5 sm:px-7 pb-6 -mt-11 sm:-mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="relative w-24 h-24 shrink-0">
              <div className="w-24 h-24 rounded-full ring-4 ring-white bg-[#25131F] overflow-hidden shadow-[0_10px_26px_rgba(37,19,31,0.25)]">
                <SafeImage
                  src={primaryPortrait}
                  alt={activeProvider.displayName}
                  fallbackName={activeProvider.displayName}
                  isDiscreet={activeProvider.isDiscreetPortfolio}
                  className="w-full h-full object-cover"
                />
                {uploadingPrimaryAvatar && (
                  <div className="absolute inset-0 rounded-full bg-black/55 backdrop-blur-xs flex items-center justify-center">
                    <span className="w-6 h-6 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={uploadingPrimaryAvatar}
                onClick={() => primaryAvatarInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#C13F69] hover:bg-[#9F3154] text-white flex items-center justify-center shadow-lg ring-2 ring-white transition-colors disabled:opacity-50"
                aria-label="Change profile picture"
                title="Change profile picture"
              >
                <Camera className="w-4 h-4" />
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

            <div className="pt-1 sm:pb-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[#351923] inline-flex items-center gap-1.5">
                  <span>{activeProvider.displayName}, {activeProvider.age}</span>
                  {activeProvider.verificationStatus === 'verified' && (
                    <BadgeCheck className="w-5 h-5 text-[#C13F69]" />
                  )}
                </h1>
              </div>

              <p className="text-xs sm:text-sm text-[#7D6976] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 text-[#351923] font-medium">
                  <MapPin className="w-3.5 h-3.5 text-[#C13F69]" />
                  {activeProvider.neighborhood}, {activeProvider.city}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeProvider.photos.length} gallery photos</span>
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  disabled={uploadingPrimaryAvatar}
                  onClick={() => primaryAvatarInputRef.current?.click()}
                  className="h-8 px-3.5 rounded-full bg-[#F7E9ED] hover:bg-[#C13F69] text-[#8F294E] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingPrimaryAvatar ? 'Updating photo...' : 'Change profile photo'}
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#7D6976] sm:text-right max-w-xs">
            Shape how clients discover you across Kenya. Your updates save automatically.
          </p>
        </div>
      </section>

      {/* Section tabs */}
      <div className="flex items-center gap-1 p-1.5 bg-[#F3EAEE] border border-[#E8DCE1] rounded-[18px] overflow-x-auto no-scrollbar w-fit max-w-full">
        {[
          { id: 'photos' as const, label: `Photos (${activeProvider.photos.length})` },
          { id: 'details' as const, label: 'Bio & areas' },
          { id: 'services' as const, label: `Services (${activeProvider.services.length})` },
          { id: 'availability' as const, label: 'Availability' },
          { id: 'boundaries' as const, label: 'Boundaries' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-10 px-4 rounded-[13px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === item.id
                ? 'bg-[#351923] text-white shadow-sm'
                : 'text-[#6B5362] hover:text-[#351923]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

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
                  Upload portraits from your phone or laptop. Photos are optimized and saved to your cloud gallery.
                </p>
              </div>
              <Camera className="w-5 h-5 text-[#F42E85] hidden sm:block shrink-0" />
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
                  disabled={uploading}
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
                        onClick={() => void removeProviderPhoto(ph.id)}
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
                Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
              />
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

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Full biography
              </label>
              <textarea
                rows={5}
                value={fullBio}
                onChange={(e) => setFullBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Cancellation policy
              </label>
              <input
                type="text"
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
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

      {/* Services, Rates & Durations */}
      {tab === 'services' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#25131F]">
                Booking durations offered
              </h2>
              <div className="flex flex-wrap gap-2">
                {ALL_DURATIONS.map((hrs) => {
                  const selected = activeProvider.durations.includes(hrs);
                  return (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => void handleToggleDuration(hrs)}
                      className={`h-10 px-4 rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                        selected
                          ? 'bg-[#F42E85] text-white border-[#F42E85]'
                          : 'bg-white text-[#6B5362] border-[#EFE0E7] hover:border-[#F42E85]'
                      }`}
                    >
                      {hrs}h
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
              {activeProvider.services.map((srv) => (
                <div key={srv.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#25131F]">{srv.title}</p>
                    <p className="text-xs text-[#6B5362]">
                      {srv.category} · Min {srv.minHours} hrs ·{' '}
                      <span className="font-mono font-semibold text-[#25131F] tabular-nums">
                        {formatCurrency(srv.hourlyRateKes, currency)}/hr
                      </span>
                    </p>
                    <p className="text-xs text-[#6B5362] leading-relaxed pt-1">{srv.description}</p>
                  </div>
                  {activeProvider.services.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void removeProviderService(srv.id)}
                      className="p-2 text-[#6B5362] hover:text-[#D91F55] shrink-0"
                      aria-label={`Remove ${srv.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAddService}
            className="lg:col-span-5 bg-white border border-[#EFE0E7] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-[#25131F]">
              Add a new service
            </h2>
            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Service title
              </label>
              <input
                type="text"
                required
                value={srvTitle}
                onChange={(e) => setSrvTitle(e.target.value)}
                placeholder="e.g. Westlands Rooftop Dinner"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm focus:border-[#F42E85] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Category
              </label>
              <select
                value={srvCategory}
                onChange={(e) => setSrvCategory(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] bg-white text-sm"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Hourly rate (KES)
                </label>
                <input
                  type="number"
                  min={3000}
                  max={100000}
                  step={500}
                  required
                  value={srvRateKes}
                  onChange={(e) => setSrvRateKes(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                  Min hours
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={srvMinHours}
                  onChange={(e) => setSrvMinHours(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#EFE0E7] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#25131F] mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
                placeholder="Describe the setting, etiquette, and experience..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFE0E7] text-sm resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#F42E85] hover:bg-[#D91F55] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add service
            </button>
          </form>
        </div>
      )}

      {/* Weekly Availability */}
      {tab === 'availability' && (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
          {activeProvider.availability.map((day) => (
            <div
              key={day.day}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <label className="inline-flex items-center gap-3 min-w-[130px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={() => void handleToggleDay(day.day)}
                  className="h-4.5 w-4.5 accent-[#F42E85]"
                />
                <span className="text-sm font-semibold text-[#25131F]">{day.day}</span>
                <span className="text-xs text-[#6B5362]">
                  {day.enabled ? 'Open' : 'Off'}
                </span>
              </label>

              <div className="flex flex-wrap gap-1.5">
                {COMMON_SLOTS.map((slot) => {
                  const active = day.enabled && day.slots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => void handleToggleSlot(day.day, slot)}
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium tabular-nums transition-colors ${
                        active
                          ? 'bg-[#FCE7EF] border-[#F42E85] text-[#D91F55] font-semibold'
                          : 'bg-white border-[#EFE0E7] text-[#6B5362] hover:border-[#FF8DB7]'
                      }`}
                    >
                      {formatTime12h(slot)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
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
              placeholder="Add a clear expectation or meeting requirement..."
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
    </div>
  );
}
