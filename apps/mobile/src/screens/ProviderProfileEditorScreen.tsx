import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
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
  LogOut,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UserRound,
  Wallet,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { CherryDoodleBackdrop } from '../components/CherryDoodleBackdrop';
import { uploadMobileImageToBucket } from '../lib/chatMedia';
import {
  getKenyaCityLabel,
  KENYA_CITIES,
  KENYA_LOCATIONS,
  NAIROBI_HUB_COORDS,
  NAIROBI_NEIGHBORHOODS,
  SERVICE_CATEGORIES,
} from '../services/marketplaceData';
import {
  formatCurrency,
  generateId,
  getPrimaryPhoto,
  MAX_PROVIDER_PHOTOS,
  calculateProfileCompletion,
  normalizeWeeklyAvailability,
  type ProfileCompletionSection,
} from '../utils/format';
import { C, CherryAvatar, CherryLoadingScreen, IosSwitch, VerifiedCheck, triggerSelectionHaptic } from '../components/CherryUI';

type EditorTab = 'photos' | 'details' | 'boundaries' | 'services' | 'reviews' | 'schedule';

export function ProviderProfileEditorScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const {
    activeProvider,
    payoutAccount,
    providerReviews,
    currency,
    updateClientProfile,
    updateProviderProfile,
    saveProviderPayoutAccount,
    removeProviderPhoto,
    setPrimaryProviderPhoto,
    upsertProviderService,
    removeProviderService,
    updateProviderAvailability,
    pushToast,
    requestSignOut,
    providerEditorFocusSection,
    setProviderEditorFocusSection,
    activateCompanionProfile,
  } = useCherry();

  const [tab, setTab] = useState<EditorTab>('photos');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isEditingHeaderBio, setIsEditingHeaderBio] = useState(false);
  const [savingHeaderBio, setSavingHeaderBio] = useState(false);

  const [displayName, setDisplayName] = useState(activeProvider?.displayName ?? '');
  const [age, setAge] = useState(String(activeProvider?.age ?? 18));
  const [rateKes, setRateKes] = useState(
    activeProvider?.startingPriceKes ? String(activeProvider.startingPriceKes) : ''
  );
  const [shortBio, setShortBio] = useState(activeProvider?.shortBio ?? '');
  const [neighborhood, setNeighborhood] = useState(activeProvider?.neighborhood ?? 'Westlands');
  const [newLanguage, setNewLanguage] = useState('');
  const [newBoundary, setNewBoundary] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoToRemove, setPhotoToRemove] = useState<{ id: string; caption: string } | null>(null);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingPrimaryAvatar, setUploadingPrimaryAvatar] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);

  // Add service modal state
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [srvTitle, setSrvTitle] = useState('');
  const [srvCategory, setSrvCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [srvRate, setSrvRate] = useState('15000');
  const [srvMinHours, setSrvMinHours] = useState('2');
  const [srvDesc, setSrvDesc] = useState('');

  // Onboarding payout editor state
  const [payoutEditorOpen, setPayoutEditorOpen] = useState(false);
  const [mpesaPhone, setMpesaPhone] = useState(payoutAccount?.mpesaPhone ?? '');
  const [accountName, setAccountName] = useState(
    payoutAccount?.accountName ?? activeProvider?.displayName ?? ''
  );
  const [savingPayout, setSavingPayout] = useState(false);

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

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvt, (e) => {
      setKeyboardHeight(e.endCoordinates?.height ?? 260);
    });
    const subHide = Keyboard.addListener(hideEvt, () => {
      setKeyboardHeight(0);
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  const myReviews = useMemo(
    () => (activeProvider ? providerReviews.filter((r) => r.providerId === activeProvider.id) : []),
    [providerReviews, activeProvider]
  );

  const nudgeScrollDown = (yOffset = 220) => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: yOffset, animated: true });
    }, 120);
  };

  if (!activeProvider) {
    return <CherryLoadingScreen message="Loading companion profile" />;
  }

  const handlePrimaryAvatarUpload = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      pushToast({
        title: 'Photo permission required',
        description: 'Allow photo access to update your primary profile picture.',
        variant: 'warning',
      });
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.78,
    });
    if (res.canceled || !res.assets?.[0]) return;

    const asset = res.assets[0];
    setUploadingPrimaryAvatar(true);
    try {
      const storagePath = `providers/${activeProvider.id}/avatar_${Date.now()}.jpg`;
      const { publicUrl } = await uploadMobileImageToBucket({
        bucket: 'provider-photos',
        storagePath,
        asset: {
          uri: asset.uri,
          mimeType: asset.mimeType,
          fileName: asset.fileName,
          fileSize: asset.fileSize,
        },
      });
      if (!publicUrl) throw new Error('Could not obtain photo URL.');
      const existingNonPrimary = activeProvider.photos
        .filter((ph) => !ph.isPrimary)
        .slice(0, MAX_PROVIDER_PHOTOS - 1)
        .map((ph) => ({ ...ph, isPrimary: false }));
      const nextPhotos = [
        {
          id: generateId('ph'),
          url: publicUrl,
          caption: 'Profile portrait',
          isPrimary: true,
        },
        ...existingNonPrimary,
      ];
      await updateProviderProfile({ photos: nextPhotos, isDiscreetPortfolio: false });
      await updateClientProfile({ avatarUrl: publicUrl });
    } catch (error) {
      pushToast({
        title: 'Profile photo update failed',
        description: error instanceof Error ? error.message : 'Please select another photo.',
        variant: 'error',
      });
    } finally {
      setUploadingPrimaryAvatar(false);
    }
  };

  const handlePhotoUpload = async () => {
    const availableSlots = Math.max(0, MAX_PROVIDER_PHOTOS - activeProvider.photos.length);
    if (availableSlots === 0) {
      pushToast({
        title: 'Photo limit reached',
        description: `A profile can have up to ${MAX_PROVIDER_PHOTOS} photos. Remove a photo before uploading another.`,
        variant: 'warning',
      });
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      pushToast({
        title: 'Photo permission required',
        description: 'Allow photo access to upload gallery images.',
        variant: 'warning',
      });
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: availableSlots,
      quality: 0.76,
    });
    if (res.canceled || !res.assets?.length) return;

    const filesToUpload = res.assets.slice(0, availableSlots);
    setUploading(true);
    try {
      const nextPhotos = activeProvider.photos.slice(0, MAX_PROVIDER_PHOTOS);
      for (const asset of filesToUpload) {
        const storagePath = `providers/${activeProvider.id}/${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 6)}.jpg`;
        const { publicUrl } = await uploadMobileImageToBucket({
          bucket: 'provider-photos',
          storagePath,
          asset: {
            uri: asset.uri,
            mimeType: asset.mimeType,
            fileName: asset.fileName,
            fileSize: asset.fileSize,
          },
        });
        if (publicUrl) {
          nextPhotos.push({
            id: generateId('ph'),
            url: publicUrl,
            caption: photoCaption.trim() || asset.fileName?.replace(/\.[^/.]+$/, '') || 'Gallery photo',
            isPrimary: nextPhotos.length === 0,
          });
        }
      }
      await updateProviderProfile({ photos: nextPhotos, isDiscreetPortfolio: false });
      setPhotoCaption('');
    } catch (error) {
      pushToast({
        title: 'Photo upload failed',
        description: error instanceof Error ? error.message : 'Please select a JPEG, PNG, or WebP photo.',
        variant: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSaveDetails = async () => {
    const numericAge = Math.max(18, Math.min(85, Number(age) || activeProvider.age));
    const coords = NAIROBI_HUB_COORDS[neighborhood] ?? {
      lat: activeProvider.lat,
      lng: activeProvider.lng,
    };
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

  const handleSaveHeaderBio = async () => {
    setSavingHeaderBio(true);
    try {
      await updateProviderProfile({ shortBio: shortBio.trim() });
      setIsEditingHeaderBio(false);
    } finally {
      setSavingHeaderBio(false);
    }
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

  const handleAddLanguage = async () => {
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

  const handleAddBoundary = async () => {
    const cleaned = newBoundary.trim();
    if (!cleaned) return;
    await updateProviderProfile({ boundaries: [...activeProvider.boundaries, cleaned] });
    setNewBoundary('');
  };

  const handleCreateService = async () => {
    if (!srvTitle.trim()) return;
    await upsertProviderService({
      title: srvTitle.trim(),
      category: srvCategory,
      hourlyRateKes: Math.max(1000, Math.round(Number(srvRate) || 15000)),
      minHours: Math.max(1, Math.round(Number(srvMinHours) || 2)),
      description: srvDesc.trim() || 'Curated companion engagement.',
    });
    setSrvTitle('');
    setSrvDesc('');
    setServiceModalOpen(false);
  };

  const handleSavePayout = async () => {
    const cleanedPhone = mpesaPhone.trim();
    if (!cleanedPhone) {
      pushToast({
        title: 'M-Pesa number required',
        description: 'Enter your M-Pesa phone number to receive escrow payouts.',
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

  const primaryPortrait = getPrimaryPhoto(activeProvider);

  const completion = calculateProfileCompletion(activeProvider, { payoutAccount });

  const activeScheduleDays = normalizeWeeklyAvailability(activeProvider.availability).filter(
    (d) => d.enabled && d.slots.length > 0
  );

  const handleNavigateSection = (section: ProfileCompletionSection) => {
    triggerSelectionHaptic();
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
      onPress: () => handleNavigateSection('photos'),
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
      onPress: () => handleNavigateSection('details'),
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
      onPress: () => handleNavigateSection('details'),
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
      onPress: () => handleNavigateSection('details'),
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
      onPress: () => handleNavigateSection('boundaries'),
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
      onPress: () => handleNavigateSection('schedule'),
      Icon: Clock,
    },
    {
      id: 'payout',
      label: 'M-Pesa payout number',
      section: 'payout' as const,
      done: Boolean(completion.checks.find((c) => c.id === 'payout_number')?.done),
      statusText: payoutAccount?.mpesaPhone?.trim() ? payoutAccount.mpesaPhone : 'Add M-Pesa mobile number',
      onPress: () => handleNavigateSection('payout'),
      Icon: Wallet,
    },
  ];

  const completedChecklistCount = checklistItems.filter((item) => item.done).length;
  const readinessPercent = completion.percent;

  return (
    <KeyboardAvoidingView
      style={styles.scroll}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 56 : 0}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(112, keyboardHeight + 32) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
      >
      {/* Cover-Photo Profile Header */}
      <View style={styles.profileHeroFrame}>
      <CherryDoodleBackdrop variant="call" />
      <View style={styles.coverCard}>
        <Image
          source={require('../../assets/companion-hero.jpg')}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(37,19,31,0.55)', 'rgba(53,25,35,0.72)', 'rgba(37,19,31,0.92)']}
          style={StyleSheet.absoluteFill}
        />

        <Pressable onPress={() => setTab('details')} style={styles.editProfilePill}>
          <Pencil size={12} color={C.ink} />
          <Text style={styles.editProfileText}>Edit profile</Text>
        </Pressable>

        <View style={styles.coverContent}>
          <View style={styles.avatarWrap}>
            <CherryAvatar
              uri={primaryPortrait}
              initials={activeProvider.displayName.slice(0, 2)}
              size={82}
              borderColor="rgba(255,255,255,0.92)"
            />
            {uploadingPrimaryAvatar && (
              <View style={styles.avatarLoader}>
                <ActivityIndicator color="#FFFFFF" />
              </View>
            )}
            <View
              style={[
                styles.onlineBadgeDot,
                { backgroundColor: activeProvider.isOnline ? '#34D399' : '#B8AAB1' },
              ]}
            />
            <Pressable
              disabled={uploadingPrimaryAvatar}
              onPress={() => void handlePrimaryAvatarUpload()}
              style={styles.avatarCamBtn}
            >
              <Camera size={13} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.nameRow}>
              <Text style={styles.coverName}>{activeProvider.displayName}</Text>
              {activeProvider.verificationStatus === 'verified' && <VerifiedCheck size={17} />}
            </View>

            {isEditingHeaderBio ? (
              <View style={{ gap: 6 }}>
                <TextInput
                  value={shortBio}
                  onChangeText={setShortBio}
                  multiline
                  maxLength={320}
                  placeholder="Write a short introduction..."
                  placeholderTextColor="rgba(255,255,255,0.6)"
                  style={styles.headerBioInput}
                />
                <View style={styles.headerBioBtns}>
                  <Pressable
                    onPress={() => {
                      setShortBio(activeProvider.shortBio);
                      setIsEditingHeaderBio(false);
                    }}
                  >
                    <Text style={styles.bioCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    disabled={savingHeaderBio}
                    onPress={() => void handleSaveHeaderBio()}
                    style={styles.bioSavePill}
                  >
                    <Check size={12} color="#541F36" />
                    <Text style={styles.bioSaveText}>
                      {savingHeaderBio ? 'Saving…' : 'Save bio'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.bioPreviewRow}>
                <Text style={styles.bioPreviewText} numberOfLines={2}>
                  {shortBio || 'Add a short introduction to your profile.'}
                </Text>
                <Pressable onPress={() => setIsEditingHeaderBio(true)} style={styles.bioPencilBtn}>
                  <Pencil size={11} color="#FFFFFF" />
                </Pressable>
              </View>
            )}

            <View style={styles.coverMetaRow}>
              <View style={styles.coverMetaItem}>
                <MapPin size={12} color="#FFC2D7" />
                <Text style={styles.coverMetaText}>
                  {activeProvider.neighborhood}, {activeProvider.city}
                </Text>
              </View>
              <View style={styles.coverMetaItem}>
                <UserRound size={12} color="#FFC2D7" />
                <Text style={styles.coverMetaText}>{activeProvider.age} years</Text>
              </View>
              <View style={styles.coverMetaItem}>
                <Images size={12} color="#FFC2D7" />
                <Text style={styles.coverMetaText}>{activeProvider.photos.length} photos</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
      </View>

      {/* Companion Profile Completion & Activation Status — hidden once 100% complete */}
      <View style={styles.checklistCard}>
        {!completion.isComplete && (
          <>
            <View style={styles.checklistTopRow}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.checklistTitle}>Companion profile completion</Text>
                  <View style={styles.checklistBadge}>
                    <Text style={styles.checklistBadgeText}>
                      {completion.percent}% Complete
                    </Text>
                  </View>
                </View>
                <Text style={styles.checklistSub}>
                  Your profile must reach 100% completion before becoming visible to clients.
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                if (completion.firstIncompleteSection) {
                  handleNavigateSection(completion.firstIncompleteSection);
                }
              }}
              style={{
                backgroundColor: C.roseButton,
                borderRadius: 12,
                paddingVertical: 10,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                marginTop: 4,
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
                Complete Profile
              </Text>
              <ChevronRight size={14} color="#FFFFFF" />
            </Pressable>

            {completion.missingChecks.length > 0 && (
              <View style={{ gap: 6, marginTop: 4 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#9F3154' }}>
                  Outstanding information ({completion.missingChecks.length} remaining):
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {completion.missingChecks.map((chk) => (
                    <Pressable
                      key={chk.id}
                      onPress={() => handleNavigateSection(chk.section)}
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#F3C2D5',
                        borderWidth: 1,
                        borderRadius: 8,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '600', color: '#9F3154' }}>
                        {chk.label}
                      </Text>
                      <ChevronRight size={12} color="#9F3154" />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${completion.percent}%`,
                    backgroundColor: C.roseButton,
                  },
                ]}
              />
            </View>
          </>
        )}

        {completion.isComplete && !activeProvider.isOnline && (
          <View style={{ gap: 8 }}>
            <Text style={styles.checklistTitle}>Your profile is currently hidden</Text>
            <Text style={styles.checklistSub}>
              Activate your profile whenever you want to appear to clients on discovery and search.
            </Text>
            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                void activateCompanionProfile();
              }}
              style={{
                backgroundColor: '#059669',
                borderRadius: 12,
                paddingVertical: 10,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <CheckCircle2 size={15} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
                Activate Profile
              </Text>
            </Pressable>
          </View>
        )}

        <View style={styles.checklistGrid}>
          {checklistItems.map((item) => (
            <Pressable
              key={item.id}
              onPress={item.onPress}
              style={({ pressed }) => [
                styles.checklistRow,
                item.done && styles.checklistRowDone,
                pressed && { opacity: 0.85 },
              ]}
            >
              <View
                style={[
                  styles.checklistIconCircle,
                  item.done && { backgroundColor: '#D1FAE5' },
                ]}
              >
                {item.done ? (
                  <CheckCircle2 size={15} color="#047857" />
                ) : (
                  <item.Icon size={14} color="#9F3154" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.checklistItemLabel} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text
                  style={[
                    styles.checklistItemStatus,
                    item.done && { color: '#047857', fontWeight: '600' },
                  ]}
                  numberOfLines={1}
                >
                  {item.statusText}
                </Text>
              </View>
              <ChevronRight size={14} color="#9B8793" />
            </Pressable>
          ))}
        </View>

        {payoutEditorOpen && (
          <View style={styles.payoutInlineBox}>
            <View style={styles.galleryHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.payoutBoxTitle}>M-Pesa payout account</Text>
                <Text style={styles.payoutBoxSub}>
                  Used to release Cherry Escrow earnings after completed bookings.
                </Text>
              </View>
              <Pressable onPress={() => setPayoutEditorOpen(false)} hitSlop={8}>
                <X size={16} color="#6B5362" />
              </Pressable>
            </View>
            <TextInput
              value={mpesaPhone}
              onChangeText={setMpesaPhone}
              keyboardType="phone-pad"
              placeholder="M-Pesa phone (e.g. 0712 345 678)"
              placeholderTextColor="#8A7280"
              onFocus={() => nudgeScrollDown(220)}
              style={styles.input}
            />
            <TextInput
              value={accountName}
              onChangeText={setAccountName}
              placeholder="Registered M-Pesa name"
              placeholderTextColor="#8A7280"
              onFocus={() => nudgeScrollDown(260)}
              style={styles.input}
            />
            <Pressable
              disabled={savingPayout}
              onPress={() => void handleSavePayout()}
              style={[styles.uploadBtn, savingPayout && { opacity: 0.6 }]}
            >
              <Text style={styles.uploadBtnText}>
                {savingPayout ? 'Saving payout…' : 'Save M-Pesa payout'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Editor Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.editorTabsTrack}
      >
        {[
          { id: 'photos' as const, label: `Gallery (${activeProvider.photos.length})`, Icon: Images },
          { id: 'details' as const, label: 'About & Rate', Icon: UserRound },
          { id: 'boundaries' as const, label: 'Boundaries', Icon: ShieldCheck },
          { id: 'services' as const, label: `Services (${activeProvider.services.length})`, Icon: Sparkles },
          { id: 'reviews' as const, label: `Reviews (${Math.max(activeProvider.reviewCount, myReviews.length)})`, Icon: Star },
          { id: 'schedule' as const, label: 'Schedule', Icon: Clock },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                triggerSelectionHaptic();
                setTab(item.id);
              }}
              style={[styles.editorTabPill, active && styles.editorTabActive]}
            >
              <item.Icon size={13} color={active ? '#541F36' : '#6B5362'} />
              <Text style={[styles.editorTabText, active && styles.editorTabTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Account Sign Out Bar */}
      <View style={styles.accountBar}>
        <View>
          <Text style={styles.accountTitle}>Account</Text>
          <Text style={styles.accountSub}>Manage your Cherry session.</Text>
        </View>
        <Pressable onPress={requestSignOut} style={styles.logoutBtn}>
          <LogOut size={14} color="#7A2949" />
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </View>

      {/* TAB 1: Photos */}
      {tab === 'photos' && (
        <View style={{ gap: 14 }}>
          <View style={styles.card}>
            <View style={styles.galleryHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Upload gallery photos</Text>
                <Text style={styles.cardSub}>
                  Upload up to {MAX_PROVIDER_PHOTOS} photos, including your profile picture.
                </Text>
              </View>
              <View style={styles.countChip}>
                <Camera size={12} color="#8F294E" />
                <Text style={styles.countChipText}>
                  {activeProvider.photos.length}/{MAX_PROVIDER_PHOTOS}
                </Text>
              </View>
            </View>

            <TextInput
              value={photoCaption}
              onChangeText={setPhotoCaption}
              placeholder="Optional photo caption (e.g. Evening terrace in Westlands)"
              placeholderTextColor="#8A7280"
              style={styles.input}
            />

            <Pressable
              disabled={uploading || activeProvider.photos.length >= MAX_PROVIDER_PHOTOS}
              onPress={() => void handlePhotoUpload()}
              style={[
                styles.uploadBtn,
                (uploading || activeProvider.photos.length >= MAX_PROVIDER_PHOTOS) && {
                  opacity: 0.55,
                },
              ]}
            >
              <ImagePlus size={16} color="#FFFFFF" />
              <Text style={styles.uploadBtnText}>
                {uploading ? 'Processing & uploading...' : 'Choose image file(s)'}
              </Text>
            </Pressable>
          </View>

          {activeProvider.photos.length === 0 ? (
            <View style={styles.emptyDashed}>
              <Text style={styles.cardTitle}>No public photos uploaded yet</Text>
              <Text style={styles.cardSub}>
                Select tasteful portraits above to preview and set your primary cover.
              </Text>
            </View>
          ) : (
            <View style={styles.galleryGrid}>
              {activeProvider.photos.map((ph) => (
                <View
                  key={ph.id}
                  style={[styles.photoTile, ph.isPrimary && styles.photoTilePrimary]}
                >
                  <View style={styles.photoImgWrap}>
                    <Image source={{ uri: ph.url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    {ph.isPrimary && (
                      <View style={styles.primaryTag}>
                        <Star size={11} color="#FF8DB7" fill="#FF8DB7" />
                        <Text style={styles.primaryTagText}>Primary</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.photoBody}>
                    <Text style={styles.photoCaption} numberOfLines={1}>
                      {ph.caption || 'Gallery image'}
                    </Text>
                    <View style={styles.photoActions}>
                      {!ph.isPrimary ? (
                        <Pressable
                          onPress={() => void setPrimaryProviderPhoto(ph.id)}
                          style={styles.setPrimaryBtn}
                        >
                          <Text style={styles.setPrimaryText}>Set primary</Text>
                        </Pressable>
                      ) : (
                        <View style={styles.activeCoverTag}>
                          <Check size={12} color="#047857" />
                          <Text style={styles.activeCoverText}>Active</Text>
                        </View>
                      )}
                      <Pressable
                        onPress={() =>
                          setPhotoToRemove({ id: ph.id, caption: ph.caption || 'this photo' })
                        }
                        style={styles.trashBtn}
                      >
                        <Trash2 size={14} color={C.roseDark} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* TAB 2: Details */}
      {tab === 'details' && (
        <View style={{ gap: 14 }}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Identity &amp; biography</Text>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Display name</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                onFocus={() => nudgeScrollDown(220)}
                style={styles.input}
              />
            </View>

            <View style={styles.twoColRow}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Age (18+)</Text>
                <TextInput
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                  onFocus={() => nudgeScrollDown(270)}
                  style={styles.input}
                />
              </View>
              <View style={[styles.fieldGroup, { flex: 1.5 }]}>
                <Text style={styles.fieldLabel}>Hourly rate (KES)</Text>
                <TextInput
                  value={rateKes}
                  onChangeText={setRateKes}
                  keyboardType="number-pad"
                  placeholder="e.g. 5000"
                  onFocus={() => nudgeScrollDown(270)}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Primary city or area</Text>
              <Pressable onPress={() => setCityPickerOpen(true)} style={styles.pickerTrigger}>
                <Text style={styles.pickerText}>{neighborhood}</Text>
                <ChevronRight size={16} color={C.muted} />
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Short card &amp; swipe summary</Text>
              <TextInput
                value={shortBio}
                onChangeText={setShortBio}
                multiline
                numberOfLines={3}
                onFocus={() => nudgeScrollDown(360)}
                style={styles.textArea}
              />
            </View>

            <Pressable onPress={() => void handleSaveDetails()} style={styles.uploadBtn}>
              <Text style={styles.uploadBtnText}>Save profile details</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Service areas across Kenya</Text>
            <Text style={styles.cardSub}>
              Choose the cities and areas where you accept verified public venue bookings.
            </Text>
            <View style={styles.chipsWrap}>
              {KENYA_LOCATIONS.map((area) => {
                const selected = activeProvider.serviceAreas.includes(area);
                return (
                  <Pressable
                    key={area}
                    onPress={() => void handleToggleArea(area)}
                    style={[styles.areaChip, selected && styles.areaChipActive]}
                  >
                    <Text style={[styles.areaChipText, selected && styles.areaChipTextActive]}>
                      {area}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Languages spoken</Text>
            <View style={styles.chipsWrap}>
              {activeProvider.languages.map((lang) => (
                <Pressable
                  key={lang}
                  onPress={() => {
                    if (activeProvider.languages.length <= 1) return;
                    void updateProviderProfile({
                      languages: activeProvider.languages.filter((l) => l !== lang),
                    });
                  }}
                  style={styles.langChip}
                >
                  <Text style={styles.langChipText}>{lang}</Text>
                  {activeProvider.languages.length > 1 && <X size={12} color={C.roseDark} />}
                </Pressable>
              ))}
            </View>
            <View style={styles.inlineAddRow}>
              <TextInput
                value={newLanguage}
                onChangeText={setNewLanguage}
                onFocus={() => nudgeScrollDown(760)}
                placeholder="Add language (e.g. Swahili)"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable onPress={() => void handleAddLanguage()} style={styles.darkAddBtn}>
                <Text style={styles.darkAddText}>Add</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* TAB 3: Boundaries */}
      {tab === 'boundaries' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Service boundaries</Text>
          <Text style={styles.cardSub}>
            Clients must acknowledge your boundaries during booking review before submitting any request.
          </Text>
          <View style={styles.boundaryListBox}>
            {activeProvider.boundaries.map((b, idx) => (
              <View
                key={idx}
                style={[
                  styles.boundaryItem,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: C.border },
                ]}
              >
                <Text style={styles.boundaryText}>
                  <Text style={{ color: C.roseDark, fontWeight: '700' }}>0{idx + 1}. </Text>
                  {b}
                </Text>
                {activeProvider.boundaries.length > 1 && (
                  <Pressable
                    onPress={() =>
                      void updateProviderProfile({
                        boundaries: activeProvider.boundaries.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <X size={16} color="#6B5362" />
                  </Pressable>
                )}
              </View>
            ))}
          </View>

          <TextInput
            value={newBoundary}
            onChangeText={setNewBoundary}
            onFocus={() => nudgeScrollDown(300)}
            placeholder="Example: Public venues only; no private residences."
            style={styles.input}
          />
          <Pressable onPress={() => void handleAddBoundary()} style={styles.darkAddFullBtn}>
            <Text style={styles.darkAddText}>Add boundary</Text>
          </Pressable>
        </View>
      )}

      {/* TAB 4: Services */}
      {tab === 'services' && (
        <View style={styles.card}>
          <View style={styles.galleryHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Rates &amp; services</Text>
              <Text style={styles.cardSub}>Define custom engagements shown on your detail page.</Text>
            </View>
            <Pressable onPress={() => setServiceModalOpen(true)} style={styles.addServiceBtn}>
              <Plus size={14} color="#FFFFFF" />
              <Text style={styles.addServiceText}>Add</Text>
            </Pressable>
          </View>

          {activeProvider.services.length === 0 ? (
            <Text style={styles.cardSub}>
              No custom services listed yet. Clients can still book at your starting hourly rate.
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {activeProvider.services.map((srv) => (
                <View key={srv.id} style={styles.serviceCardItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.serviceItemTitle}>{srv.title}</Text>
                    <Text style={styles.serviceItemMeta}>
                      {srv.category} · Min {srv.minHours}h ·{' '}
                      {formatCurrency(srv.hourlyRateKes, currency)}/hr
                    </Text>
                  </View>
                  <Pressable onPress={() => void removeProviderService(srv.id)}>
                    <Trash2 size={16} color={C.roseDark} />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* TAB 5: Reviews & Ratings */}
      {tab === 'reviews' && (
        <View style={{ gap: 14 }}>
          <View style={styles.card}>
            <View style={styles.galleryHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Client ratings &amp; reviews</Text>
                <Text style={styles.cardSub}>
                  Feedback published by verified clients after completed bookings.
                </Text>
              </View>
              <View style={styles.countChip}>
                <Star size={13} color="#F59E0B" fill="#F59E0B" />
                <Text style={styles.countChipText}>
                  {activeProvider.rating.toFixed(1)} · {Math.max(activeProvider.reviewCount, myReviews.length)}
                </Text>
              </View>
            </View>

            {myReviews.length === 0 ? (
              <View style={styles.emptyDashed}>
                <Star size={24} color="#D8B8C6" />
                <Text style={[styles.cardTitle, { fontSize: 15.5, marginTop: 4 }]}>No client reviews yet</Text>
                <Text style={[styles.cardSub, { textAlign: 'center' }]}>
                  Completed engagements allow clients to rate their experience and share a verified review on your profile.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {myReviews.map((rev) => (
                  <View key={rev.id} style={styles.reviewCardItem}>
                    <View style={styles.galleryHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.serviceItemTitle}>{rev.clientName}</Text>
                        <Text style={styles.serviceItemMeta}>
                          {rev.date} · {rev.serviceTitle}
                        </Text>
                      </View>
                      <View style={styles.reviewStarsPill}>
                        <Star size={12} color="#F59E0B" fill="#F59E0B" />
                        <Text style={styles.reviewScoreText}>{rev.rating}.0</Text>
                      </View>
                    </View>
                    <Text style={styles.reviewCommentText}>{rev.comment}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* TAB 6: Schedule */}
      {tab === 'schedule' && (() => {
        const normalizedSchedule = normalizeWeeklyAvailability(activeProvider.availability);
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Weekly availability</Text>
            <Text style={styles.cardSub}>Toggle which days clients can book you across Kenya.</Text>
            <View style={{ gap: 8 }}>
              {normalizedSchedule.map((day, idx) => (
                <View key={day.day} style={styles.availRow}>
                  <View>
                    <Text style={styles.availDay}>{day.day}</Text>
                    <Text style={styles.availSlots}>
                      {day.enabled
                        ? day.slots.length > 0
                          ? day.slots.join(', ')
                          : '18:00, 20:00'
                        : 'Unavailable'}
                    </Text>
                  </View>
                  <IosSwitch
                    value={day.enabled}
                    activeColor={C.roseButton}
                    onValueChange={(next) => {
                      const updated = normalizedSchedule.map((d, i) =>
                        i === idx
                          ? {
                              ...d,
                              enabled: next,
                              slots: d.slots.length > 0 ? d.slots : ['18:00', '20:00'],
                            }
                          : d
                      );
                      void updateProviderAvailability(updated);
                    }}
                  />
                </View>
              ))}
            </View>
          </View>
        );
      })()}

      {/* Remove Photo Confirmation Modal */}
      <Modal
        visible={Boolean(photoToRemove)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!removingPhoto) setPhotoToRemove(null);
        }}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmTrashCircle}>
              <Trash2 size={20} color={C.roseButton} />
            </View>
            <Text style={styles.confirmTitle}>Remove this photo?</Text>
            <Text style={styles.confirmSub}>
              Are you sure you want to remove “{photoToRemove?.caption}” from your profile?
            </Text>
            <View style={styles.confirmBtnRow}>
              <Pressable
                disabled={removingPhoto}
                onPress={() => setPhotoToRemove(null)}
                style={styles.confirmSecBtn}
              >
                <Text style={styles.confirmSecText}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={removingPhoto}
                onPress={() => void confirmPhotoRemoval()}
                style={styles.confirmPrimaryBtn}
              >
                <Text style={styles.confirmPrimaryText}>
                  {removingPhoto ? 'Removing…' : 'Remove photo'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* City Picker Modal */}
      <Modal
        visible={cityPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCityPickerOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCityPickerOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select City or Area</Text>
              <Pressable onPress={() => setCityPickerOpen(false)}>
                <X size={18} color={C.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {[
                ...NAIROBI_NEIGHBORHOODS.filter((n) => n !== 'All Nairobi'),
                ...KENYA_CITIES,
              ].map((loc) => (
                  <Pressable
                    key={loc}
                    onPress={() => {
                      setNeighborhood(loc);
                      setCityPickerOpen(false);
                    }}
                    style={[styles.locOption, neighborhood === loc && styles.locOptionActive]}
                  >
                    <Text style={[styles.locText, neighborhood === loc && { color: C.roseDark, fontWeight: '700' }]}>
                      {loc}
                    </Text>
                    {neighborhood === loc && <Check size={16} color={C.roseButton} />}
                  </Pressable>
                ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Add Service Modal */}
      <Modal
        visible={serviceModalOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setServiceModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setServiceModalOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 22), maxHeight: '88%' }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Add Engagement Service</Text>
              <Pressable onPress={() => setServiceModalOpen(false)}>
                <X size={18} color={C.ink} />
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 12 }}
            >
              <TextInput
                value={srvTitle}
                onChangeText={setSrvTitle}
                placeholder="Service title (e.g. Fine Dining Evening)"
                style={styles.input}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {SERVICE_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setSrvCategory(cat)}
                    style={[styles.areaChip, srvCategory === cat && styles.areaChipActive]}
                  >
                    <Text style={[styles.areaChipText, srvCategory === cat && styles.areaChipTextActive]}>
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.twoColRow}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Hourly rate (KES)</Text>
                  <TextInput
                    value={srvRate}
                    onChangeText={setSrvRate}
                    keyboardType="number-pad"
                    placeholder="Hourly KES"
                    style={styles.input}
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>Min hours</Text>
                  <TextInput
                    value={srvMinHours}
                    onChangeText={setSrvMinHours}
                    keyboardType="number-pad"
                    placeholder="Min hrs"
                    style={styles.input}
                  />
                </View>
              </View>
              <TextInput
                value={srvDesc}
                onChangeText={setSrvDesc}
                multiline
                placeholder="Description..."
                style={styles.textArea}
              />
              <Pressable onPress={() => void handleCreateService()} style={styles.uploadBtn}>
                <Text style={styles.uploadBtnText}>Save service</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 15 },
  profileHeroFrame: {
    position: 'relative',
    borderRadius: 30,
    padding: 6,
    overflow: 'hidden',
    backgroundColor: '#260F1D',
  },
  loadingCard: {
    margin: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
  },
  loadingTitle: { fontSize: 18, fontWeight: '700', color: C.inkDark },
  coverCard: {
    minHeight: 206,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#351923',
    borderWidth: 1,
    borderColor: '#EDE3E7',
    justifyContent: 'flex-end',
    padding: 16,
  },
  editProfilePill: {
    position: 'absolute',
    top: 14,
    right: 14,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.95)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 10,
  },
  editProfileText: { fontSize: 12, fontWeight: '700', color: C.ink },
  coverContent: { flexDirection: 'row', alignItems: 'flex-end', gap: 13, paddingTop: 40 },
  avatarWrap: { position: 'relative', width: 82, height: 82 },
  avatarLoader: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 41,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineBadgeDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarCamBtn: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.roseButton,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  coverName: { fontSize: 21, fontWeight: '700', color: '#FFFFFF' },
  bioPreviewRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  bioPreviewText: { flex: 1, fontSize: 12.5, color: 'rgba(255,255,255,0.88)', lineHeight: 18 },
  bioPencilBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBioInput: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(37,19,31,0.5)',
    padding: 8,
    color: '#FFFFFF',
    fontSize: 12.5,
  },
  headerBioBtns: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10 },
  bioCancelText: { fontSize: 11.5, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  bioSavePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  bioSaveText: { fontSize: 11.5, fontWeight: '700', color: '#541F36' },
  coverMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 3 },
  coverMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  coverMetaText: { fontSize: 11, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  editorTabsTrack: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#F0E2E8',
    padding: 5,
    gap: 5,
  },
  editorTabPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 99,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  editorTabActive: { backgroundColor: '#F7B5CD' },
  editorTabText: { fontSize: 12, fontWeight: '600', color: '#6B5362' },
  editorTabTextActive: { color: '#541F36', fontWeight: '700' },
  accountBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
  },
  accountTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  accountSub: { fontSize: 12, color: C.muted },
  logoutBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E8DCE1',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoutText: { fontSize: 12.5, fontWeight: '700', color: '#7A2949' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  galleryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: C.inkDark },
  cardSub: { fontSize: 12, color: '#6B5362', marginTop: 2, lineHeight: 17 },
  countChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF1F6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  countChipText: { fontSize: 12, fontWeight: '700', color: '#8F294E' },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    fontSize: 14,
    color: C.inkDark,
    backgroundColor: '#FFFFFF',
  },
  uploadBtn: {
    height: 44,
    borderRadius: 13,
    backgroundColor: C.roseBright,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  emptyDashed: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DFC9D4',
    padding: 28,
    alignItems: 'center',
    gap: 6,
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  photoTile: {
    width: '48.4%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EEE6E9',
    overflow: 'hidden',
  },
  photoTilePrimary: { borderColor: C.roseButton, borderWidth: 1.5 },
  photoImgWrap: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#F5F0F2' },
  primaryTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(37,19,31,0.9)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  primaryTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  photoBody: { padding: 10, gap: 8 },
  photoCaption: { fontSize: 12, color: C.ink2 },
  photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  setPrimaryBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F7E9ED',
  },
  setPrimaryText: { fontSize: 11, fontWeight: '700', color: '#8F294E' },
  activeCoverTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  activeCoverText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  trashBtn: { padding: 5 },
  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.inkDark },
  twoColRow: { flexDirection: 'row', gap: 10 },
  pickerTrigger: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerText: { fontSize: 14, color: C.inkDark },
  textArea: {
    minHeight: 80,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    fontSize: 14,
    color: C.inkDark,
    textAlignVertical: 'top',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  areaChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
  },
  areaChipActive: { backgroundColor: C.inkDark, borderColor: C.inkDark },
  areaChipText: { fontSize: 12, fontWeight: '600', color: '#6B5362' },
  areaChipTextActive: { color: '#FFFFFF' },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#FCE7EF',
  },
  langChipText: { fontSize: 12, fontWeight: '700', color: C.roseDark },
  inlineAddRow: { flexDirection: 'row', gap: 8 },
  darkAddBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: C.inkDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkAddFullBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: C.inkDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkAddText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  boundaryListBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  boundaryItem: {
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  boundaryText: { flex: 1, fontSize: 13, color: C.ink2 },
  addServiceBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.roseButton,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addServiceText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  serviceCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF9FB',
  },
  serviceItemTitle: { fontSize: 14, fontWeight: '700', color: C.inkDark },
  serviceItemMeta: { fontSize: 12, color: '#6B5362', marginTop: 2 },
  reviewCardItem: {
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF9FB',
    gap: 8,
  },
  reviewStarsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  reviewScoreText: { fontSize: 12, fontWeight: '700', color: '#92400E' },
  reviewCommentText: { fontSize: 13.5, color: C.ink2, lineHeight: 19 },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EAEF',
  },
  availDay: { fontSize: 14, fontWeight: '700', color: C.inkDark },
  availSlots: { fontSize: 12, color: '#6B5362', marginTop: 1 },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(29,11,21,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  confirmTrashCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: { fontSize: 19, fontWeight: '700', color: C.inkDark },
  confirmSub: { fontSize: 13, color: '#6B5362', textAlign: 'center', lineHeight: 19 },
  confirmBtnRow: { flexDirection: 'row', gap: 10, marginTop: 6, width: '100%' },
  confirmSecBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSecText: { fontSize: 13, fontWeight: '700', color: '#6B5362' },
  confirmPrimaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPrimaryText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(37,19,31,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 30,
    gap: 12,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.inkDark },
  locOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  locOptionActive: { backgroundColor: '#FCE7EF' },
  locText: { fontSize: 14.5, color: C.inkDark },
  checklistCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#EFE0E7',
    padding: 15,
    gap: 11,
  },
  checklistTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  checklistTitle: { fontSize: 14, fontWeight: '700', color: C.inkDark },
  checklistSub: { fontSize: 11.5, color: '#6B5362', marginTop: 2 },
  checklistBadge: {
    backgroundColor: '#FFF1F6',
    borderWidth: 1,
    borderColor: '#F6D6E2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  checklistBadgeDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  checklistBadgeText: { fontSize: 11.5, fontWeight: '700', color: '#8F294E' },
  checklistBadgeTextDone: { color: '#047857' },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#F4EAEF',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  checklistGrid: { gap: 8 },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#EFE0E7',
    backgroundColor: '#FFFAFC',
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  checklistRowDone: {
    borderColor: 'rgba(167,243,208,0.9)',
    backgroundColor: 'rgba(236,253,245,0.55)',
  },
  checklistRowAmber: {
    borderColor: 'rgba(253,230,138,0.95)',
    backgroundColor: 'rgba(255,251,235,0.65)',
  },
  checklistRowRose: {
    borderColor: 'rgba(254,205,211,0.95)',
    backgroundColor: 'rgba(255,241,242,0.7)',
  },
  checklistIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FCE7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistItemLabel: { fontSize: 12.5, fontWeight: '700', color: C.inkDark },
  checklistItemStatus: { fontSize: 11, color: '#6B5362', marginTop: 1 },
  payoutInlineBox: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EFE0E7',
    backgroundColor: '#FFF8FB',
    padding: 12,
    gap: 9,
  },
  payoutBoxTitle: { fontSize: 12.5, fontWeight: '700', color: C.inkDark },
  payoutBoxSub: { fontSize: 11, color: '#6B5362', marginTop: 1 },
});
