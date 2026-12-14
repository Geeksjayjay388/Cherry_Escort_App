import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, LogOut, Plus, Shield, ShieldAlert, Star, Trash2 } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { SERVICE_CATEGORIES } from '../../services/marketplaceData';
import { uploadMobileImageToBucket } from '../../lib/chatMedia';
import { generateId, MAX_PROVIDER_PHOTOS } from '../../utils/format';
import { useCherry } from '../../context/useCherry';
import { PrimaryButton } from '../../components/CherryUI';

export function ProviderProfileEditorScreen() {
  const {
    activeProvider,
    firebaseUser,
    isSystemAdmin,
    setAdminMode,
    updateProviderProfile,
    addProviderPhoto,
    removeProviderPhoto,
    setPrimaryProviderPhoto,
    upsertProviderService,
    removeProviderService,
    setEmergencyModalOpen,
    openLegalModal,
    logout,
    pushToast,
  } = useCherry();

  const [headline, setHeadline] = useState(activeProvider?.headline ?? '');
  const [shortBio, setShortBio] = useState(activeProvider?.shortBio ?? '');
  const [boundariesText, setBoundariesText] = useState(
    (activeProvider?.boundaries || []).join(', ')
  );
  const [languagesText, setLanguagesText] = useState(
    (activeProvider?.languages || []).join(', ')
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [srvTitle, setSrvTitle] = useState('');
  const [srvCategory, setSrvCategory] = useState<string>(SERVICE_CATEGORIES[0]);
  const [srvRate, setSrvRate] = useState('5000');
  const [srvMinHours, setSrvMinHours] = useState('2');

  if (!activeProvider) return null;

  const handlePickPhoto = async () => {
    if (activeProvider.photos.length >= MAX_PROVIDER_PHOTOS) {
      pushToast({ title: `Maximum ${MAX_PROVIDER_PHOTOS} photos allowed`, variant: 'warning' });
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      pushToast({ title: 'Photo library permission needed', variant: 'warning' });
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0] || !firebaseUser?.uid) return;

    setUploadingPhoto(true);
    try {
      const asset = res.assets[0];
      const photoId = generateId('ph');
      const { publicUrl } = await uploadMobileImageToBucket({
        bucket: 'provider-photos',
        storagePath: `${firebaseUser.uid}/${photoId}.jpg`,
        asset: {
          uri: asset.uri,
          mimeType: asset.mimeType,
          fileName: asset.fileName,
        },
      });
      if (publicUrl) {
        await addProviderPhoto({
          url: publicUrl,
          caption: `${activeProvider.displayName} photo`,
          isPrimary: activeProvider.photos.length === 0,
        });
      }
    } catch (err: unknown) {
      pushToast({
        title: 'Photo upload failed',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async () => {
    await updateProviderProfile({
      headline: headline.trim(),
      shortBio: shortBio.trim(),
      fullBio: shortBio.trim(),
      boundaries: boundariesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      languages: languagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
  };

  const handleAddService = async () => {
    const rate = Math.max(500, Math.round(Number(srvRate) || 0));
    const minH = Math.max(1, Math.round(Number(srvMinHours) || 1));
    if (!srvTitle.trim()) {
      pushToast({ title: 'Enter a service title', variant: 'warning' });
      return;
    }
    await upsertProviderService({
      title: srvTitle.trim(),
      category: srvCategory,
      description: `${srvCategory} hospitality experience`,
      hourlyRateKes: rate,
      minHours: minH,
    });
    setSrvTitle('');
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {isSystemAdmin && (
        <Pressable onPress={() => setAdminMode(true)} style={styles.adminBtn}>
          <Shield size={16} color={COLORS.white} />
          <Text style={styles.adminBtnText}>Open Trust & Safety Admin Console</Text>
        </Pressable>
      )}

      {/* Gallery */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>
            Portfolio Photos ({activeProvider.photos.length}/{MAX_PROVIDER_PHOTOS})
          </Text>
          <Pressable
            onPress={() => void handlePickPhoto()}
            disabled={uploadingPhoto}
            style={styles.addBtn}
          >
            <Camera size={14} color={COLORS.white} />
            <Text style={styles.addBtnText}>{uploadingPhoto ? 'Uploading...' : 'Add Photo'}</Text>
          </Pressable>
        </View>

        <View style={styles.photoGrid}>
          {activeProvider.photos.map((ph) => (
            <View key={ph.id} style={styles.photoBox}>
              <Image source={{ uri: ph.url }} style={styles.photoImg} resizeMode="cover" />
              <View style={styles.photoActions}>
                <Pressable onPress={() => void setPrimaryProviderPhoto(ph.id)}>
                  <Star
                    size={16}
                    color={ph.isPrimary ? '#F59E0B' : COLORS.white}
                    fill={ph.isPrimary ? '#F59E0B' : 'transparent'}
                  />
                </Pressable>
                <Pressable onPress={() => void removeProviderPhoto(ph.id)}>
                  <Trash2 size={16} color="#FDA4AF" />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      </View>

      {/* Bio & Boundaries */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Profile Details</Text>
        <Text style={styles.label}>Headline</Text>
        <TextInput value={headline} onChangeText={setHeadline} style={styles.input} />

        <Text style={styles.label}>Bio</Text>
        <TextInput
          value={shortBio}
          onChangeText={setShortBio}
          multiline
          style={[styles.input, { height: 84, textAlignVertical: 'top', paddingTop: 10 }]}
        />

        <Text style={styles.label}>Languages (comma separated)</Text>
        <TextInput
          value={languagesText}
          onChangeText={setLanguagesText}
          placeholder="English, Swahili"
          placeholderTextColor={COLORS.mutedSoft}
          style={styles.input}
        />

        <Text style={styles.label}>Boundaries (comma separated)</Text>
        <TextInput
          value={boundariesText}
          onChangeText={setBoundariesText}
          placeholder="Public venues first, Mutual respect"
          placeholderTextColor={COLORS.mutedSoft}
          style={styles.input}
        />

        <PrimaryButton title="Save Profile" onPress={() => void handleSaveProfile()} style={{ marginTop: 10 }} />
      </View>

      {/* Services CRUD */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Services & Rates</Text>
        {activeProvider.services.map((srv) => (
          <View key={srv.id} style={styles.srvRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.srvTitle}>{srv.title}</Text>
              <Text style={styles.srvMeta}>
                {srv.category} · KSh {srv.hourlyRateKes.toLocaleString()}/hr (min {srv.minHours}h)
              </Text>
            </View>
            <Pressable onPress={() => void removeProviderService(srv.id)}>
              <Trash2 size={16} color={COLORS.rose} />
            </Pressable>
          </View>
        ))}

        <Text style={styles.label}>Add Service</Text>
        <TextInput
          value={srvTitle}
          onChangeText={setSrvTitle}
          placeholder="e.g. Fine Dining & Art Evening"
          placeholderTextColor={COLORS.mutedSoft}
          style={styles.input}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginVertical: 4 }}>
          {SERVICE_CATEGORIES.map((c) => (
            <Pressable
              key={c}
              onPress={() => setSrvCategory(c)}
              style={[styles.catChip, srvCategory === c && styles.catChipActive]}
            >
              <Text style={[styles.catChipText, srvCategory === c && { color: COLORS.white }]}>
                {c}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={srvRate}
            onChangeText={setSrvRate}
            keyboardType="number-pad"
            placeholder="Rate KES"
            style={[styles.input, { flex: 1 }]}
          />
          <TextInput
            value={srvMinHours}
            onChangeText={setSrvMinHours}
            keyboardType="number-pad"
            placeholder="Min hrs"
            style={[styles.input, { width: 90 }]}
          />
        </View>

        <Pressable onPress={() => void handleAddService()} style={styles.addSrvBtn}>
          <Plus size={15} color={COLORS.cherryDark} />
          <Text style={styles.addSrvText}>Add Service</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Pressable onPress={() => setEmergencyModalOpen(true)} style={styles.sosBtn}>
          <ShieldAlert size={16} color={COLORS.rose} />
          <Text style={styles.sosText}>Safety & Emergency Help</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={() => openLegalModal('terms')} style={styles.legalBtn}>
            <Text style={styles.legalText}>Terms</Text>
          </Pressable>
          <Pressable onPress={() => openLegalModal('guidelines')} style={styles.legalBtn}>
            <Text style={styles.legalText}>Guidelines</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => void logout()} style={styles.logoutBtn}>
          <LogOut size={16} color={COLORS.rose} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  adminBtn: {
    height: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.ink,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  adminBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cherry,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  addBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  photoBox: { width: 96, height: 112, borderRadius: RADII.md, overflow: 'hidden', position: 'relative' },
  photoImg: { width: '100%', height: '100%' },
  photoActions: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(25,19,22,0.65)',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 6,
  },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.ink, marginTop: 4 },
  input: {
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.ink,
    backgroundColor: '#FFFCFD',
  },
  srvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgSoft,
    padding: 10,
    borderRadius: RADII.md,
  },
  srvTitle: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  srvMeta: { fontSize: 11, color: COLORS.muted },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
    backgroundColor: COLORS.bgSoft,
  },
  catChipActive: { backgroundColor: COLORS.cherry },
  catChipText: { fontSize: 11, fontWeight: '600', color: COLORS.ink },
  addSrvBtn: {
    height: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cherrySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addSrvText: { fontSize: 13, fontWeight: '700', color: COLORS.cherryDark },
  sosBtn: {
    height: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.roseSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sosText: { fontSize: 13, fontWeight: '700', color: COLORS.rose },
  legalBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
  },
  legalText: { fontSize: 12, fontWeight: '700', color: COLORS.cherryDark },
  logoutBtn: {
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.roseSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { fontSize: 13, fontWeight: '700', color: COLORS.rose },
});
