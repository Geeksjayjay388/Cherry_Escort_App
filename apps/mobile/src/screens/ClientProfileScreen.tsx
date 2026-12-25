import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Coins,
  FileText,
  HelpCircle,
  Lock,
  LogOut,
  MapPin,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { CherryDoodleBackdrop } from '../components/CherryDoodleBackdrop';
import { uploadMobileImageToBucket } from '../lib/chatMedia';
import {
  getKenyaCityLabel,
  KENYA_CITIES,
  NAIROBI_NEIGHBORHOODS,
} from '../services/marketplaceData';
import {
  BOOKING_STATUS_META,
  formatCurrency,
  formatDate,
  KES_PER_USD,
} from '../utils/format';
import { C, CherryAvatar, IosSwitch, triggerSelectionHaptic } from '../components/CherryUI';
import { ProviderCard } from '../components/ProviderCard';

type ProfileSection = 'account' | 'saved' | 'currency' | 'privacy' | 'support';

export function ClientProfileScreen() {
  const insets = useSafeAreaInsets();
  const {
    firebaseUser,
    userAccount,
    providers,
    bookings,
    currency,
    setCurrency,
    updateClientProfile,
    unblockAccount,
    setEmergencyModalOpen,
    openLegalModal,
    requestSignOut,
    pushToast,
  } = useCherry();

  const [section, setSection] = useState<ProfileSection>('account');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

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

  if (!userAccount) return null;

  const savedProviders = providers.filter((p) => userAccount.savedProviderIds.includes(p.id));
  const bookingHistory = bookings.filter((b) => b.clientId === firebaseUser?.uid);

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      pushToast({
        title: 'Photo permission required',
        description: 'Allow photo library access to upload your profile picture.',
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
    setUploadingAvatar(true);
    try {
      const storagePath = `avatars/${userAccount.uid}/${Date.now()}.jpg`;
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
        await updateClientProfile({ avatarUrl: publicUrl });
      }
    } catch (error) {
      pushToast({
        title: 'Could not update profile photo',
        description: error instanceof Error ? error.message : 'Please try another image.',
        variant: 'error',
      });
    } finally {
      setUploadingAvatar(false);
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

  const handleSaveAccount = async () => {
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
    <KeyboardAvoidingView
      style={styles.scroll}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 56 : 0}
    >
      <ScrollView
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
      {/* iOS Profile Hero Card */}
      <View style={styles.profileHeroFrame}>
      <CherryDoodleBackdrop variant="call" />
      <View style={styles.heroCard}>
        <LinearGradient
          colors={['#351923', '#6D223D', '#9F3154']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.coverBanner}
        />

        <View style={styles.heroBody}>
          <View style={styles.avatarRow}>
            <View style={styles.avatarOuter}>
              <CherryAvatar
                uri={userAccount.avatarUrl}
                initials={userAccount.initials || 'CH'}
                size={88}
                borderColor="#FFFFFF"
              />
              {uploadingAvatar && (
                <View style={styles.avatarLoader}>
                  <ActivityIndicator color="#FFFFFF" />
                </View>
              )}
              <Pressable
                disabled={uploadingAvatar}
                onPress={() => void handlePickAvatar()}
                style={styles.cameraFab}
              >
                <Camera size={15} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.countsRow}>
              <View style={styles.countBox}>
                <Text style={styles.countNum}>{savedProviders.length}</Text>
                <Text style={styles.countLabel}>Saved</Text>
              </View>
              <View style={styles.countDivider} />
              <View style={styles.countBox}>
                <Text style={styles.countNum}>{bookingHistory.length}</Text>
                <Text style={styles.countLabel}>Bookings</Text>
              </View>
            </View>
          </View>

          <View style={styles.nameBadgeRow}>
            <Text style={styles.displayName}>{userAccount.displayName}</Text>
            <View style={styles.verified18Pill}>
              <ShieldCheck size={12} color="#047857" />
              <Text style={styles.verified18Text}>18+ Verified</Text>
            </View>
          </View>

          <View style={styles.locRow}>
            <MapPin size={13} color={C.roseButton} />
            <Text style={styles.locText}>{locationDisplay}</Text>
            <Text style={styles.locMuted}>· Member since {userAccount.memberSince}</Text>
          </View>

          <View style={styles.photoActionRow}>
            <Pressable
              disabled={uploadingAvatar}
              onPress={() => void handlePickAvatar()}
              style={styles.changePhotoBtn}
            >
              <Camera size={13} color="#8F294E" />
              <Text style={styles.changePhotoText}>
                {uploadingAvatar
                  ? 'Uploading photo...'
                  : userAccount.avatarUrl
                  ? 'Change profile photo'
                  : 'Upload profile photo'}
              </Text>
            </Pressable>

            {userAccount.avatarUrl ? (
              <Pressable
                disabled={uploadingAvatar}
                onPress={() => void handleRemoveAvatar()}
                style={styles.removePhotoBtn}
              >
                <Trash2 size={12} color={C.muted} />
                <Text style={styles.removePhotoText}>Remove</Text>
              </Pressable>
            ) : null}

            <Pressable onPress={requestSignOut} style={styles.signOutBtn}>
              <LogOut size={13} color={C.ink} />
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>
        </View>
      </View>
      </View>

      {/* Segmented Section Switcher */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsTrack}
      >
        {[
          { id: 'account' as const, label: 'Personal info', Icon: User },
          { id: 'saved' as const, label: `Saved (${savedProviders.length})`, Icon: Bookmark },
          { id: 'currency' as const, label: `Currency (${currency})`, Icon: Coins },
          { id: 'privacy' as const, label: 'Privacy & security', Icon: Lock },
          { id: 'support' as const, label: 'Safety & support', Icon: HelpCircle },
        ].map((t) => {
          const active = section === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                triggerSelectionHaptic();
                setSection(t.id);
              }}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <t.Icon size={13} color={active ? '#FFFFFF' : '#6B5362'} />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Personal Info & Booking History */}
      {section === 'account' && (
        <View style={{ gap: 16 }}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Personal details</Text>
            <Text style={styles.cardSub}>
              Used on private inquiries and discreet booking confirmations.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Display name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={styles.input}
                placeholder="Display name"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email address</Text>
              <TextInput
                value={userAccount.email}
                editable={false}
                style={[styles.input, styles.inputDisabled]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Phone / WhatsApp (private)</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="+254 7XX XXX XXX"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>City or area</Text>
              <Pressable onPress={() => setCityPickerOpen(true)} style={styles.pickerTrigger}>
                <Text style={styles.pickerTriggerText}>{neighborhood}</Text>
                <ChevronRight size={16} color={C.muted} />
              </Pressable>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>
                Short introduction (shown only to companions you message)
              </Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={3}
                placeholder="Share a brief note about your etiquette, schedule preferences, or favorite Nairobi spots..."
                style={styles.textArea}
              />
            </View>

            <View style={styles.trustedDivider}>
              <Text style={styles.fieldLabel}>Trusted safety check-in contact</Text>
              <Text style={styles.cardSub}>
                Optional friend or contact reachable from your safety panel.
              </Text>
              <TextInput
                value={trustedName}
                onChangeText={setTrustedName}
                placeholder="Contact name"
                style={[styles.input, { marginTop: 8 }]}
              />
              <TextInput
                value={trustedPhone}
                onChangeText={setTrustedPhone}
                keyboardType="phone-pad"
                placeholder="+254 7XX XXX XXX"
                style={[styles.input, { marginTop: 8 }]}
              />
            </View>

            <Pressable
              disabled={savingAccount}
              onPress={() => void handleSaveAccount()}
              style={[styles.savePrimaryBtn, savingAccount && { opacity: 0.6 }]}
            >
              <Text style={styles.savePrimaryText}>
                {savingAccount ? 'Saving...' : 'Save changes'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Booking history ({bookingHistory.length})</Text>
            {bookingHistory.length === 0 ? (
              <View style={styles.emptyDashed}>
                <Text style={styles.cardSub}>No bookings recorded yet.</Text>
              </View>
            ) : (
              <View>
                {bookingHistory.slice(0, 6).map((bk, idx) => (
                  <View
                    key={bk.id}
                    style={[
                      styles.historyRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: '#F2EAEF' },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName}>{bk.providerName}</Text>
                      <Text style={styles.historySub}>
                        {formatDate(bk.date)} · {bk.referenceCode}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.historyAmount}>
                        {formatCurrency(bk.totalAmountKes, currency)}
                      </Text>
                      <Text
                        style={[
                          styles.historyStatus,
                          { color: (BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.pending).color },
                        ]}
                      >
                        {(BOOKING_STATUS_META[bk.status] ?? BOOKING_STATUS_META.pending).label}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* Saved Companions */}
      {section === 'saved' &&
        (savedProviders.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>No saved profiles yet</Text>
            <Text style={styles.cardSub}>
              Tap the heart or swipe right on companions you like while exploring Kenya.
            </Text>
          </View>
        ) : (
          <View style={styles.gridTwoCol}>
            {savedProviders.map((p) => (
              <View key={p.id} style={styles.gridItem}>
                <ProviderCard provider={p} compact />
              </View>
            ))}
          </View>
        ))}

      {/* Currency Preferences */}
      {section === 'currency' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Display currency</Text>
          <Text style={styles.cardSub}>
            Switch rates across Kenya-wide profiles, swipes, and bookings between Kenyan Shillings (KES) and US Dollars (USD). Conversion reference: 1 USD = {KES_PER_USD} KES.
          </Text>
          <View style={styles.currencyGrid}>
            {(['KES', 'USD'] as const).map((code) => {
              const active = currency === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setCurrency(code);
                  }}
                  style={[styles.currencyCard, active && styles.currencyCardActive]}
                >
                  <Text style={styles.currencyCode}>
                    {code === 'KES' ? 'KES (KSh)' : 'USD ($)'}
                  </Text>
                  <Text style={styles.currencyLabel}>
                    {code === 'KES' ? 'Kenyan Shillings (Default)' : 'Converted to US Dollars'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Privacy & Security */}
      {section === 'privacy' && (
        <View style={{ gap: 16 }}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Privacy preferences</Text>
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
            ].map((item, idx) => (
              <View
                key={item.key}
                style={[
                  styles.privacyRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: '#F2EAEF' },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.privacyTitle}>{item.title}</Text>
                  <Text style={styles.privacyDesc}>{item.desc}</Text>
                </View>
                <IosSwitch
                  value={userAccount.privacy[item.key]}
                  activeColor={C.roseButton}
                  onValueChange={(next) =>
                    void updateClientProfile({
                      privacy: { ...userAccount.privacy, [item.key]: next },
                    })
                  }
                />
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Security &amp; blocked accounts</Text>
            <View style={styles.privacyRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.privacyTitle}>New device sign-in alerts</Text>
                <Text style={styles.privacyDesc}>Keep security notifications enabled.</Text>
              </View>
              <IosSwitch
                value={userAccount.security.loginAlerts}
                activeColor={C.roseButton}
                onValueChange={(next) =>
                  void updateClientProfile({
                    security: { ...userAccount.security, loginAlerts: next },
                  })
                }
              />
            </View>

            <View style={styles.trustedDivider}>
              <Text style={styles.fieldLabel}>
                Blocked profiles ({userAccount.blockedIds.length})
              </Text>
              {userAccount.blockedIds.length === 0 ? (
                <Text style={[styles.cardSub, { marginTop: 4 }]}>
                  You haven’t blocked any accounts.
                </Text>
              ) : (
                <View style={{ gap: 8, marginTop: 8 }}>
                  {userAccount.blockedIds.map((id) => {
                    const p = providers.find((pr) => pr.id === id);
                    return (
                      <View key={id} style={styles.blockedRow}>
                        <Text style={styles.blockedName}>{p?.displayName ?? id}</Text>
                        <Pressable onPress={() => void unblockAccount(id)}>
                          <Text style={styles.unblockText}>Unblock</Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      {/* Safety & Support */}
      {section === 'support' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Kenya safety &amp; assistance</Text>
          <Pressable
            onPress={() => {
              triggerSelectionHaptic();
              setEmergencyModalOpen(true);
            }}
            style={styles.safetyTile}
          >
            <View style={styles.safetyTileIcon}>
              <Shield size={19} color="#9F3154" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.privacyTitle}>Emergency assistance panel</Text>
              <Text style={styles.privacyDesc}>
                Trusted contact check-in, Kenya emergency lines (999 / 112), and 60-minute timer.
              </Text>
            </View>
            <ChevronRight size={17} color="#8D8187" />
          </Pressable>

          <Pressable onPress={() => openLegalModal('terms')} style={styles.safetyTile}>
            <View style={styles.safetyTileIcon}>
              <FileText size={19} color="#9F3154" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.privacyTitle}>Terms &amp; Conditions</Text>
              <Text style={styles.privacyDesc}>
                Review marketplace platform rules, escrow release policy &amp; 18+ compliance.
              </Text>
            </View>
            <ChevronRight size={17} color="#8D8187" />
          </Pressable>

          <Pressable onPress={() => openLegalModal('guidelines')} style={styles.safetyTile}>
            <View style={styles.safetyTileIcon}>
              <ShieldCheck size={19} color="#9F3154" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.privacyTitle}>Community &amp; Safety Guidelines</Text>
              <Text style={styles.privacyDesc}>
                Public venue safety standards, consent expectations &amp; anti-harassment rules.
              </Text>
            </View>
            <ChevronRight size={17} color="#8D8187" />
          </Pressable>
        </View>
      )}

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
              <Pressable onPress={() => setCityPickerOpen(false)} style={styles.closeBtn}>
                <X size={18} color={C.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              <Text style={styles.groupTitle}>NAIROBI</Text>
              {NAIROBI_NEIGHBORHOODS.filter((n) => n !== 'All Nairobi').map((loc) => (
                <Pressable
                  key={loc}
                  onPress={() => {
                    setNeighborhood(loc);
                    setCityPickerOpen(false);
                  }}
                  style={[styles.locOption, neighborhood === loc && styles.locOptionActive]}
                >
                  <Text style={[styles.locOptionText, neighborhood === loc && styles.locOptionTextActive]}>
                    {loc}
                  </Text>
                  {neighborhood === loc && <Check size={16} color={C.roseButton} />}
                </Pressable>
              ))}
              <Text style={styles.groupTitle}>ACROSS KENYA</Text>
              {KENYA_CITIES.map((city) => (
                <Pressable
                  key={city}
                  onPress={() => {
                    setNeighborhood(city);
                    setCityPickerOpen(false);
                  }}
                  style={[styles.locOption, neighborhood === city && styles.locOptionActive]}
                >
                  <Text style={[styles.locOptionText, neighborhood === city && styles.locOptionTextActive]}>
                    {city}
                  </Text>
                  {neighborhood === city && <Check size={16} color={C.roseButton} />}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  content: { padding: 14, paddingBottom: 112, gap: 16 },
  profileHeroFrame: {
    position: 'relative',
    borderRadius: 34,
    padding: 6,
    overflow: 'hidden',
    backgroundColor: '#260F1D',
  },
  heroCard: {
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3E7',
    overflow: 'hidden',
  },
  coverBanner: { height: 92 },
  heroBody: { paddingHorizontal: 18, paddingBottom: 18, marginTop: -44, gap: 10 },
  avatarRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  avatarOuter: { position: 'relative', width: 88, height: 88 },
  avatarLoader: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 44,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraFab: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.roseButton,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countsRow: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingBottom: 4 },
  countBox: { alignItems: 'center' },
  countNum: { fontSize: 18, fontWeight: '700', color: C.ink },
  countLabel: { fontSize: 11, color: C.muted },
  countDivider: { width: 1, height: 26, backgroundColor: '#EDE3E7' },
  nameBadgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  displayName: { fontSize: 24, fontWeight: '700', color: C.ink },
  verified18Pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99,
  },
  verified18Text: { fontSize: 11, fontWeight: '700', color: '#047857' },
  locRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  locText: { fontSize: 12.5, fontWeight: '600', color: C.ink },
  locMuted: { fontSize: 12.5, color: C.muted },
  photoActionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  changePhotoBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: '#F7E9ED',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  changePhotoText: { fontSize: 12, fontWeight: '700', color: '#8F294E' },
  removePhotoBtn: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E8DCE1',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  removePhotoText: { fontSize: 12, fontWeight: '600', color: C.muted },
  signOutBtn: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: '#E8DCE1',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  signOutText: { fontSize: 12, fontWeight: '700', color: C.ink },
  tabsTrack: {
    backgroundColor: '#F3EAEE',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    borderRadius: 18,
    padding: 5,
    gap: 5,
  },
  tabPill: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabPillActive: { backgroundColor: C.ink },
  tabText: { fontSize: 12, fontWeight: '600', color: '#6B5362' },
  tabTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EDE3E7',
    padding: 18,
    gap: 12,
  },
  cardTitle: { fontSize: 19, fontWeight: '700', color: C.ink },
  cardSub: { fontSize: 12.5, color: C.muted, lineHeight: 18 },
  fieldGroup: { gap: 5 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.ink },
  input: {
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    paddingHorizontal: 13,
    fontSize: 14,
    color: C.ink,
  },
  inputDisabled: { backgroundColor: '#F5EFF2', color: C.muted },
  pickerTrigger: {
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTriggerText: { fontSize: 14, color: C.ink, fontWeight: '500' },
  textArea: {
    minHeight: 84,
    borderRadius: 14,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#E8DCE1',
    padding: 12,
    fontSize: 14,
    color: C.ink,
    textAlignVertical: 'top',
  },
  trustedDivider: { paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F2EAEF' },
  savePrimaryBtn: {
    height: 46,
    borderRadius: 99,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  savePrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  emptyDashed: {
    borderRadius: 16,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#E2D4DA',
    padding: 20,
    alignItems: 'center',
  },
  historyRow: {
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyName: { fontSize: 14, fontWeight: '700', color: C.ink },
  historySub: { fontSize: 12, color: C.muted, marginTop: 2 },
  historyAmount: { fontSize: 14, fontWeight: '700', color: C.ink },
  historyStatus: { fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EDE3E7',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  gridItem: { width: '48.4%' },
  currencyGrid: { flexDirection: 'row', gap: 10 },
  currencyCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E8DCE1',
    backgroundColor: '#FAF6F8',
    padding: 14,
    gap: 4,
  },
  currencyCardActive: { borderColor: C.roseButton, backgroundColor: '#F7E9ED' },
  currencyCode: { fontSize: 15, fontWeight: '700', color: C.ink },
  currencyLabel: { fontSize: 11.5, color: C.muted },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
  },
  privacyTitle: { fontSize: 13.5, fontWeight: '700', color: C.ink },
  privacyDesc: { fontSize: 11.5, color: C.muted, marginTop: 2, lineHeight: 16 },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 13,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#EDE3E7',
  },
  blockedName: { fontSize: 13, fontWeight: '700', color: C.ink },
  unblockText: { fontSize: 12.5, fontWeight: '700', color: '#9F3154' },
  safetyTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#FAF6F8',
    borderWidth: 1,
    borderColor: '#EDE3E7',
  },
  safetyTileIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#F7E9ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(37,19,31,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    paddingBottom: 28,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.inkDark },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: '#9F3154',
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  locOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
  },
  locOptionActive: { backgroundColor: '#FCE7EF' },
  locOptionText: { fontSize: 14.5, fontWeight: '500', color: C.inkDark },
  locOptionTextActive: { color: C.roseDark, fontWeight: '700' },
});
